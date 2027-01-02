// PROTOTYPE for issue #1: three layouts of the student page (Start and Themen). Run `pnpm prototype`, open /prototypes/student-page/?v=1.
import { StrictMode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import "../../src/app/ui/styles.css";
import "../../src/app/ui/mode";
import "../../src/app/student/kartei.css";
import "./picker.css";
import "./proto.css";
import { Kasten } from "./Kasten";
import { Leiste } from "./Leiste";
import { Stapel } from "./Stapel";

const VARIANTS = [["Stapel", Stapel], ["Kasten", Kasten], ["Leiste", Leiste]] as const;
const asked = Number(new URLSearchParams(location.search).get("v"));

function Harness() {
  const [current, setCurrent] = useState(asked >= 1 && asked <= VARIANTS.length ? asked - 1 : 0);
  const [round, setRound] = useState(0);
  const nav = useRef<HTMLElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);
  const Variant = VARIANTS[current]![1];

  useLayoutEffect(() => {
    const place = () => {
      const el = nav.current!.querySelector<HTMLElement>("[data-active]")!;
      highlight.current!.style.width = `${el.offsetWidth}px`;
      highlight.current!.style.transform = `translateX(${el.offsetLeft}px)`;
    };
    place();
    const url = new URL(location.href);
    url.searchParams.set("v", String(current + 1));
    history.replaceState(null, "", url);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [current]);
  useEffect(() => { requestAnimationFrame(() => requestAnimationFrame(() => nav.current?.setAttribute("data-ready", ""))); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= VARIANTS.length) setCurrent(n - 1);
      else if (e.key === "ArrowRight") setCurrent((c) => (c + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") setCurrent((c) => (c - 1 + VARIANTS.length) % VARIANTS.length);
      else if (e.key === "r" || e.key === "R") setRound((r) => r + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <Variant key={`${current}-${round}`} />
      {/* On top, because cards are dropped at the bottom edge. */}
      <nav ref={nav} className="proto-picker" data-position="top" aria-label="Prototype variants">
        <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
        {VARIANTS.map(([name], i) => <button key={name} className="proto-picker-item" data-active={i === current ? "" : undefined} aria-current={i === current ? "true" : undefined} onClick={() => setCurrent(i)}>{name}</button>)}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button className="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)" onClick={() => setRound((r) => r + 1)}>↻</button>
      </nav>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Harness />
    <Toaster position="top-center" offset={72} mobileOffset={72} toastOptions={{ style: { fontFamily: "var(--font-sans)", fontSize: "1rem", background: "var(--color-sheet)", color: "var(--color-ink)", borderRadius: "10px", border: "1px solid var(--color-rule)" } }} />
  </StrictMode>,
);
