import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Rating, Topic } from "../../src/shared/schemas";
import { calm, dropInto, useFlip } from "../../src/app/student/motion";
import type { Proto } from "./model";

const HOLD = 250;
/** No text can be selected anywhere but in fields from the press until after the drop. */
const lock = (on: boolean) => document.documentElement.toggleAttribute("data-sorting", on);

/**
 * The drag from motion.ts plus touch on scrolling lists. Where CSS sets touch-action: none a card follows at once.
 * Elsewhere a swipe up or down scrolls, a sideways pull picks the card up, and so does holding it still.
 */
export function useSortDrag({ targets, onDrop, onStart, onEnd, tilt = 0 }: {
  targets: () => HTMLElement[]; onDrop: (target: HTMLElement, card: HTMLElement) => void; onStart?: () => void; onEnd?: () => void; tilt?: number;
}) {
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; free: boolean; hold?: number; vx: number; vy: number; lastX: number; lastY: number; t: number }>(undefined);

  useEffect(() => {
    const still = (e: TouchEvent) => { if (drag.current?.on && e.cancelable) e.preventDefault(); };
    document.addEventListener("touchmove", still, { passive: false });
    return () => { document.removeEventListener("touchmove", still); clearTimeout(drag.current?.hold); lock(false); };
  }, []);

  const hit = (x: number, y: number) => {
    const near = targets().map((el) => {
      const r = el.getBoundingClientRect();
      return { el, d: Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) };
    }).sort((a, b) => a.d - b.d)[0];
    return near && near.d <= 24 ? near.el : undefined;
  };
  const highlight = (over?: HTMLElement) => targets().forEach((el) => el.toggleAttribute("data-over", el === over));

  const start = (card: HTMLElement) => {
    const d = drag.current!;
    clearTimeout(d.hold);
    d.on = true;
    const r = card.getBoundingClientRect();
    card.style.transformOrigin = `${d.x - r.left}px ${d.y - r.top}px`;
    card.setAttribute("data-dragging", "");
    onStart?.();
  };
  const settle = (card: HTMLElement, dropped = false) => {
    clearTimeout(drag.current?.hold);
    if (drag.current?.on) { highlight(); onEnd?.(); }
    drag.current = undefined;
    card.removeAttribute("data-dragging");
    const from = card.style.translate;
    card.style.translate = "";
    card.style.transform = "";
    if (from && !dropped && !calm()) card.animate([{ translate: from }, { translate: "0 0" }], { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    setTimeout(() => { if (!drag.current) lock(false); });
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (drag.current || e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button")) return;
      const card = e.currentTarget;
      const free = e.pointerType !== "touch" || getComputedStyle(card).touchAction === "none";
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, free, vx: 0, vy: 0, lastX: e.clientX, lastY: e.clientY, t: e.timeStamp };
      if (!free) drag.current.hold = window.setTimeout(() => start(card), HOLD);
      card.setPointerCapture(e.pointerId);
      lock(true);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const card = e.currentTarget;
      if (!d.on) {
        const far = Math.hypot(dx, dy);
        if (far < (d.free ? 5 : 8)) return;
        // A swipe up or down belongs to the page.
        if (!d.free && Math.abs(dx) < Math.abs(dy) * 1.2) return settle(card);
        start(card);
      }
      const dt = Math.max(1, e.timeStamp - d.t);
      d.vx = 0.6 * ((e.clientX - d.lastX) / dt) + 0.4 * d.vx;
      d.vy = 0.6 * ((e.clientY - d.lastY) / dt) + 0.4 * d.vy;
      Object.assign(d, { lastX: e.clientX, lastY: e.clientY, t: e.timeStamp });
      // As its own property: inside transform the shrinking would scale the distance too, and the card would trail the finger.
      card.style.translate = `${dx}px ${dy}px`;
      card.style.transform = `rotate(${Math.max(-6, Math.min(6, dx * tilt))}deg)`;
      highlight(hit(e.clientX, e.clientY));
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const card = e.currentTarget;
      let dropped = false;
      if (d.on) {
        const idle = e.timeStamp - d.t > 80;
        const target = hit(e.clientX, e.clientY) ?? (idle ? undefined : hit(e.clientX + d.vx * 160, e.clientY + d.vy * 160));
        if (target) { onDrop(target, card); dropped = true; }
      }
      settle(card, dropped);
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      if (drag.current?.id === e.pointerId) settle(e.currentTarget);
    },
    // Holding a card must not open the browser's own menu.
    onContextMenu(e: { preventDefault(): void }) { if (drag.current) e.preventDefault(); },
  };
}

export const keyRating = (e: KeyboardEvent): Rating | undefined => {
  if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey || !/^[123]$/.test(e.key)) return;
  e.preventDefault();
  e.stopPropagation(); // The picker uses the same digits when no card has focus.
  return Number(e.key) as Rating;
};

/**
 * Lists of cards and the compartments they go to. `[data-slot]` marks a compartment.
 * A `[data-dock]` inside comes up during a drag whenever the compartments are not all in reach.
 */
export function useBoard(p: Proto) {
  const root = useRef<HTMLDivElement>(null);
  const capture = useFlip(root);
  const after = useRef<{ focus?: string; fade?: string }>({});
  const dock = () => root.current!.querySelector<HTMLElement>("[data-dock]");
  const slots = () => [...root.current!.querySelectorAll<HTMLElement>("[data-slot]")].filter((el) => !el.closest("[data-dock]"));
  const docked = () => dock()?.hasAttribute("data-on") ?? false;
  const targets = () => (docked() ? [...dock()!.querySelectorAll<HTMLElement>("[data-slot]")] : slots());

  useLayoutEffect(() => {
    const { focus, fade } = after.current;
    after.current = {};
    const find = (id: string) => root.current!.querySelector<HTMLElement>(`[data-flip="${id}"]`);
    if (fade && !calm()) find(fade)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });
    if (focus) (find(focus) ?? root.current!.querySelector<HTMLElement>("[data-rest]"))?.focus();
  });

  function move(topic: Topic, rating: Rating, how: { by: "key" | "step" } | { by: "drop"; card: HTMLElement; into?: HTMLElement }) {
    if (topic.studentRating === rating && !root.current!.querySelector("[data-asking]")) return;
    if (how.by === "drop" && how.into) {
      dropInto(how.card, how.into);
      // The copy travels into the compartment, so the card itself only fades in at its new place.
      how.card.removeAttribute("data-flip");
      capture();
      how.card.dataset.flip = topic.id;
      after.current.fade = topic.id;
    } else capture();
    if (how.by === "step") after.current.focus = topic.id;
    if (how.by === "key") {
      const fresh = [...root.current!.querySelectorAll<HTMLElement>("[data-new]")].map((el) => el.dataset.flip!);
      const at = fresh.indexOf(topic.id);
      after.current.focus = (at < 0 ? undefined : fresh[at + 1] ?? fresh.find((id) => id !== topic.id)) ?? topic.id;
    }
    p.rate(topic, rating);
  }

  const drag = useSortDrag({
    targets,
    onStart() {
      const all = slots().map((el) => el.getBoundingClientRect());
      const reach = all.every((r) => Math.abs(r.top - all[0]!.top) < 2 && r.top < innerHeight - 90 && r.bottom > 90);
      if (!reach) dock()?.setAttribute("data-on", "");
    },
    onEnd: () => dock()?.removeAttribute("data-on"),
    onDrop(slot, card) {
      const topic = p.home.topics.find((t) => t.id === card.dataset.flip);
      if (topic) move(topic, Number(slot.dataset.rating) as Rating, { by: "drop", card, into: slot.closest("[data-dock], .p-rail") ? slot : undefined });
    },
  });
  const card = (topic: Topic, fresh = topic.studentRating === null) => ({
    ...drag, tabIndex: 0, "data-flip": topic.id, "data-new": fresh ? "" : undefined, "aria-describedby": "keys",
    onKeyDown(e: KeyboardEvent<HTMLElement>) { const r = keyRating(e); if (r) move(topic, r, { by: "key" }); },
  });
  return { root, card, step: (t: Topic, r: Rating) => move(t, r, { by: "step" }) };
}
