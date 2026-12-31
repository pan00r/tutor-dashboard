import { useSyncExternalStore } from "react";

export type Mode = "light" | "dark";
const KEY = "mode";
const root = document.documentElement;
const system = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

const current = (): Mode => (root.dataset.mode === "dark" ? "dark" : "light");
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function show(mode: Mode) {
  // Everything changes in one step. Buttons would otherwise fade behind the page and be unreadable meanwhile.
  root.dataset.still = "";
  root.dataset.mode = mode;
  requestAnimationFrame(() => requestAnimationFrame(() => { delete root.dataset.still; }));
  // The browser's own bars take the page colour.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(root).getPropertyValue("--color-desk").trim());
  listeners.forEach((l) => l());
}

export function setMode(mode: Mode) {
  try { localStorage.setItem(KEY, mode); } catch { /* it still applies until the page closes */ }
  show(mode);
}

// Until someone chooses, the page follows the device.
system.addEventListener("change", () => { if (!saved()) show(system.matches ? "dark" : "light"); });
show(current());

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useMode = () => useSyncExternalStore(subscribe, current);

export function ModeSwitch() {
  const dark = useMode() === "dark";
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dunkles Design" title={dark ? "Helles Design" : "Dunkles Design"} className="btn btn-quiet btn-icon" onClick={() => setMode(dark ? "light" : "dark")}>
      {dark
        ? <svg viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="10" r="3.4" /><path d="M10 2v1.8M10 16.200V18M2 10h1.800M16.200 10H18M4.350 4.350l1.250 1.250M14.400 14.400l1.250 1.250M4.350 15.650l1.250-1.250M14.400 5.600l1.250-1.250" /></svg>
        : <svg viewBox="0 0 20 20" aria-hidden><path d="M16.500 11.800A7 7 0 0 1 8.200 3.500a7 7 0 1 0 8.300 8.300z" /></svg>}
    </button>
  );
}
