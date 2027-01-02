import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from "react";
import type { Rating } from "../../shared/schemas";

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

/**
 * Lets elements marked data-flip travel to their new place. Call capture() right before the change:
 * it reads where everything is on screen, even mid-flight or under a finger.
 */
export function useFlip(root: RefObject<HTMLElement | null>) {
  const before = useRef<Map<string, DOMRect>>(undefined);
  const capture = () => {
    before.current = new Map([...root.current!.querySelectorAll<HTMLElement>("[data-flip]")].map((el) => [el.dataset.flip!, el.getBoundingClientRect()]));
  };
  useLayoutEffect(() => {
    const old = before.current;
    before.current = undefined;
    if (!old || calm()) return;
    const els = [...root.current!.querySelectorAll<HTMLElement>("[data-flip]")];
    els.forEach((el) => el.getAnimations().forEach((a) => { if (a.id === "flip") a.cancel(); }));
    const places = els.map((el) => el.getBoundingClientRect());
    els.forEach((el, i) => {
      const from = old.get(el.dataset.flip!);
      const to = places[i]!;
      if (!from || (Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1)) return;
      el.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, zIndex: 3 }, { transform: "none", zIndex: 3 }], { id: "flip", duration: 280, easing: OUT });
    });
  });
  return capture;
}

/** A copy of the card drops into a compartment, so the next card is ready at once. */
export function dropInto(card: HTMLElement, tray: HTMLElement) {
  if (calm()) return;
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  const at = card.getBoundingClientRect();
  const to = tray.getBoundingClientRect();
  const copy = card.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.removeAttribute("data-pos");
  const x = at.x + at.width / 2 - width / 2;
  const y = at.y + at.height / 2 - height / 2;
  Object.assign(copy.style, { position: "fixed", inset: "auto", left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, margin: "0", zIndex: "40", pointerEvents: "none", transition: "none", translate: "none", transform: "none", scale: "none", transformOrigin: "center" });
  document.body.appendChild(copy);
  const dx = to.x + to.width / 2 - (x + width / 2);
  const dy = to.y + to.height * 0.35 - (y + height / 2);
  const m = new DOMMatrix(getComputedStyle(card).transform);
  const turn = Math.atan2(m.b, m.a);
  const size = Number(getComputedStyle(card).scale) || 1;
  const small = (to.width * 0.72) / width;
  copy.animate([
    { transform: `rotate(${turn}rad) scale(${size})`, opacity: 1 },
    { opacity: 1, offset: 0.7 },
    { transform: `translate(${dx}px, ${dy}px) scale(${small})`, opacity: 0 },
  ], { duration: 340, easing: IN_OUT, fill: "forwards" }).finished.then(() => copy.remove(), () => copy.remove());
}

const HOLD = 250;

type Drag = {
  id: number; card: HTMLElement; over?: HTMLElement; release: AbortController; on: boolean; free: boolean; hold?: number;
  x: number; y: number; vx: number; vy: number; lastX: number; lastY: number; t: number; scrollX: number; scrollY: number;
};

/** Set from the press until after the drop. Text can then only be selected in fields, and the keys do not sort. */
const lockText = (on: boolean) => document.documentElement.toggleAttribute("data-sorting", on);

/**
 * Drag that follows the finger. `targets` are the places a card can land; a flick counts for where it was heading.
 * A card dropped anywhere else glides back. Styles go straight onto the element, so React does not render during a drag.
 *
 * A mouse picks a card up at once, and so does a finger where CSS sets touch-action: none. On other cards a swipe up or
 * down scrolls the page; pulling the card sideways or holding it still picks it up.
 * `onStart` and `onEnd` frame every drag that picked a card up; `onEnd` comes after `onDrop`.
 */
export function useDrag({ targets, onDrop, onStart, onEnd, tilt = 0 }: {
  targets: () => HTMLElement[]; onDrop: (target: HTMLElement, card: HTMLElement) => void;
  onStart?: () => void; onEnd?: () => void; tilt?: number;
}) {
  const drag = useRef<Drag>(undefined);

  // Where a finger may scroll the page, only this keeps it still once a card is picked up.
  useEffect(() => {
    const still = (e: TouchEvent) => { if (drag.current?.on && e.cancelable) e.preventDefault(); };
    document.addEventListener("touchmove", still, { passive: false });
    return () => {
      document.removeEventListener("touchmove", still);
      // The page can change while a card is held or dragged.
      const d = drag.current;
      if (!d) return;
      drag.current = undefined;
      clearTimeout(d.hold);
      d.release.abort();
      lockText(false);
    };
  }, []);

  /** The nearest place, if it is at most 24px away. */
  const hit = (x: number, y: number) => {
    let best: { el: HTMLElement; gap: number } | undefined;
    for (const el of targets()) {
      const r = el.getBoundingClientRect();
      const gap = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (gap <= 24 && (!best || gap < best.gap)) best = { el, gap };
    }
    return best?.el;
  };
  const highlight = (d: Drag, over?: HTMLElement) => {
    if (d.over === over) return;
    d.over?.removeAttribute("data-over");
    over?.setAttribute("data-over", "");
    d.over = over;
  };
  /** Puts the card under the pointer, also when the page was scrolled since it was picked up. */
  const follow = (d: Drag) => {
    const dx = d.lastX - d.x + scrollX - d.scrollX;
    // Its own property: inside transform, a card that shrinks would shrink the distance too and trail the finger.
    d.card.style.translate = `${dx}px ${d.lastY - d.y + scrollY - d.scrollY}px`;
    d.card.style.transform = `rotate(${Math.max(-6, Math.min(6, dx * tilt))}deg)`;
    highlight(d, hit(d.lastX, d.lastY));
  };
  const pickUp = (d: Drag) => {
    clearTimeout(d.hold);
    d.on = true;
    // A card still on its way is measured where it belongs, and comes to the finger if that is not there.
    d.card.getAnimations().forEach((a) => a.finish());
    const r = d.card.getBoundingClientRect();
    d.scrollX = scrollX;
    d.scrollY = scrollY;
    d.x = Math.max(r.left, Math.min(r.right, d.x));
    d.y = Math.max(r.top, Math.min(r.bottom, d.y));
    // Shrinking and tilting happen around the spot that was grabbed.
    d.card.style.transformOrigin = `${d.x - r.left}px ${d.y - r.top}px`;
    // Text marked earlier would show up again after the drop.
    getSelection()?.removeAllRanges();
    d.card.setAttribute("data-dragging", "");
    onStart?.();
    window.addEventListener("scroll", () => follow(d), { signal: d.release.signal });
  };
  const settle = (d: Drag) => {
    drag.current = undefined;
    clearTimeout(d.hold);
    d.release.abort();
    highlight(d);
    d.card.removeAttribute("data-dragging");
    d.card.style.translate = "";
    d.card.style.transform = "";
    if (d.on) onEnd?.();
    // The browser may still extend a selection while it handles the release.
    setTimeout(() => { if (!drag.current) lockText(false); });
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (drag.current || e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button")) return;
      const card = e.currentTarget;
      const d: Drag = {
        id: e.pointerId, card, release: new AbortController(), on: false,
        free: e.pointerType !== "touch" || getComputedStyle(card).touchAction === "none",
        x: e.clientX, y: e.clientY, vx: 0, vy: 0, lastX: e.clientX, lastY: e.clientY, t: e.timeStamp, scrollX, scrollY,
      };
      drag.current = d;
      if (!d.free) d.hold = window.setTimeout(() => pickUp(d), HOLD);
      card.setPointerCapture(e.pointerId);
      lockText(true);
      // On window, because a card that leaves the page during a drag no longer hears the release itself.
      for (const type of ["pointerup", "pointercancel"] as const) {
        window.addEventListener(type, (end) => { if (end.pointerId === d.id) settle(d); }, { signal: d.release.signal });
      }
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (!d.on) {
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.hypot(dx, dy) < (d.free ? 5 : 8)) return;
        // A swipe up or down belongs to the page.
        if (!d.free && Math.abs(dx) < Math.abs(dy) * 1.2) return settle(d);
        pickUp(d);
      }
      const dt = Math.max(1, e.timeStamp - d.t);
      d.vx = 0.6 * ((e.clientX - d.lastX) / dt) + 0.4 * d.vx;
      d.vy = 0.6 * ((e.clientY - d.lastY) / dt) + 0.4 * d.vy;
      Object.assign(d, { lastX: e.clientX, lastY: e.clientY, t: e.timeStamp });
      follow(d);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      if (d.on) {
        let target = hit(e.clientX, e.clientY);
        // A flick goes on for 160 ms. If that overshoots, the last place on its way counts.
        const flicked = e.timeStamp - d.t <= 80;
        for (let ms = 160; flicked && !target && ms > 0; ms -= 20) target = hit(e.clientX + d.vx * ms, e.clientY + d.vy * ms);
        if (target) onDrop(target, d.card);
      }
      settle(d);
    },
    /** Holding a card must not open the browser's own menu. */
    onContextMenu(e: MouseEvent<HTMLElement>) {
      if (drag.current) e.preventDefault();
    },
  };
}

/** The rating for key 1, 2 or 3, but only while the card itself has focus and no card is held. Holding the key down counts once. */
export function keyRating(e: KeyboardEvent<HTMLElement>): Rating | undefined {
  if (e.target !== e.currentTarget || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !/^[123]$/.test(e.key)) return;
  if (document.documentElement.hasAttribute("data-sorting")) return;
  e.preventDefault();
  return Number(e.key) as Rating;
}
