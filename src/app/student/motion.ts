import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";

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
  Object.assign(copy.style, { position: "fixed", inset: "auto", left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, margin: "0", zIndex: "40", pointerEvents: "none", transition: "none", transform: "none", scale: "none", transformOrigin: "center" });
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

/**
 * Drag that follows the finger. `targets` are the places a card can land; a flick counts for where it was heading.
 * Transforms go straight onto the element, so React does not render during a drag.
 */
export function useDrag({ targets, onDrop, tilt = 0, enabled = () => true }: {
  targets: () => HTMLElement[]; onDrop: (target: HTMLElement, card: HTMLElement) => void; tilt?: number; enabled?: () => boolean;
}) {
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; vx: number; vy: number; lastX: number; lastY: number; t: number }>(undefined);

  const hit = (x: number, y: number) => targets().find((el) => {
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top - 16 && y <= r.bottom + 40;
  });
  const highlight = (over?: HTMLElement) => targets().forEach((el) => el.toggleAttribute("data-over", el === over));
  const settle = (card: HTMLElement) => {
    drag.current = undefined;
    highlight();
    card.removeAttribute("data-dragging");
    card.style.transform = "";
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (drag.current || e.button !== 0 || !e.isPrimary || (e.target as HTMLElement).closest("button") || !enabled()) return;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, vx: 0, vy: 0, lastX: e.clientX, lastY: e.clientY, t: e.timeStamp };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      const card = e.currentTarget;
      if (!d.on) {
        if (Math.hypot(dx, dy) < 5) return;
        d.on = true;
        // Shrinking and tilting happen around the spot that was grabbed.
        const r = card.getBoundingClientRect();
        card.style.transformOrigin = `${d.x - r.left}px ${d.y - r.top}px`;
        card.setPointerCapture(e.pointerId);
        card.setAttribute("data-dragging", "");
      }
      const dt = Math.max(1, e.timeStamp - d.t);
      d.vx = 0.6 * ((e.clientX - d.lastX) / dt) + 0.4 * d.vx;
      d.vy = 0.6 * ((e.clientY - d.lastY) / dt) + 0.4 * d.vy;
      Object.assign(d, { lastX: e.clientX, lastY: e.clientY, t: e.timeStamp });
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-6, Math.min(6, dx * tilt))}deg)`;
      highlight(hit(e.clientX, e.clientY));
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const card = e.currentTarget;
      if (!d.on) { drag.current = undefined; return; }
      const idle = e.timeStamp - d.t > 80;
      const target = hit(e.clientX, e.clientY) ?? (idle ? undefined : hit(e.clientX + d.vx * 160, e.clientY + d.vy * 160));
      if (target) onDrop(target, card);
      settle(card);
    },
    onPointerCancel(e: PointerEvent<HTMLElement>) {
      if (drag.current?.id === e.pointerId) settle(e.currentTarget);
    },
  };
}
