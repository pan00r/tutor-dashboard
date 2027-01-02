import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { RATING_LABELS, type Rating, type StudentHome } from "../../shared/schemas";
import { plural } from "../ui/format";
import { Rich } from "../ui/kit";
import { dropInto, keyRating, useDrag } from "./motion";
import type { Ratings } from "./ratings";
import { useSorting } from "./sorting";

const RATINGS = [1, 2, 3] as const;

/** A stack of topic cards beside the three compartments, or above them on phones. Drag the top card into one, or focus it and press 1, 2 or 3. */
export function Deck({ home, ratings, onTopics }: { home: StudentHome; ratings: Ratings; onTopics: () => void }) {
  const root = useRef<HTMLElement>(null);
  const refocus = useRef(false);
  const { card, keysHint, sayMoved, sayReturned, said } = useSorting();
  const { get, rate, askedCount } = ratings;
  // A dragged card stays on top, even if an earlier one comes back because it was not saved.
  const [dragged, setDragged] = useState<string>();
  const queue = [...ratings.queue].sort((a, b) => Number(b.id === dragged) - Number(a.id === dragged));
  const top = queue[0];
  const trays = () => [...root.current!.querySelectorAll<HTMLElement>(".k-tray")];
  const front = () => root.current!.querySelector<HTMLElement>('.k-front[data-pos="0"]');

  // Sorting by key goes on with the next card, and ends on the button that replaces the last one. If a card comes back,
  // whatever had focus here may no longer take it, so focus moves to the card that is then on top.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    (front() ?? root.current!.querySelector<HTMLElement>(".k-done button"))?.focus();
  });

  function put(rating: Rating) {
    if (!top) return;
    const el = front();
    if (el) dropInto(el, trays()[rating - 1]!);
    sayMoved(top, rating);
    rate(top, rating, () => {
      if (root.current?.querySelector(".k-deck")!.contains(document.activeElement)) refocus.current = true;
      sayReturned(top);
    });
  }
  const drag = useDrag({
    targets: trays, tilt: 0.03,
    onStart: () => setDragged(top?.id),
    onEnd: () => setDragged(undefined),
    onDrop: (tray) => put(Number(tray.dataset.rating) as Rating),
  });
  const sortable = (label: string) => ({
    ...drag, ...card(label),
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const rating = keyRating(e);
      if (!rating) return;
      refocus.current = true;
      put(rating);
    },
  });

  return (
    <section className="k-ask" ref={root}>
      <div className="k-head">
        <h2 className="k-h2">Wie sicher bist du gerade?</h2>
        {top && <p>{queue.length === 1 ? "letzte Karte" : `noch ${plural(queue.length, "Karte", "Karten")}`}</p>}
      </div>
      <div className="k-deck">
        {queue.slice(0, 3).map((t, i) => {
          const subject = home.subjects.find((s) => s.id === t.subjectId)?.name;
          return (
            <article key={t.id} className="k-front" data-pos={i} aria-hidden={i > 0} {...(i === 0 ? sortable(`${subject}: ${t.title}`) : {})}>
              <p>{subject}</p>
              <h3><Rich text={t.title} /></h3>
            </article>
          );
        })}
        {!top && (
          <div className="k-front k-done">
            <h3>{home.topics.length ? "Alle Karten sind einsortiert" : "Noch keine Karten"}</h3>
            <p>{!home.topics.length ? "Leg ein Thema an, das ihr übt." : askedCount ? "Wir schauen uns an, was noch wackelt." : "Gerade sitzt alles."}</p>
            <button type="button" className="btn btn-quiet" onClick={onTopics}>{home.topics.length ? "Kartei ansehen" : "Thema anlegen"}</button>
          </div>
        )}
      </div>
      <ul className="k-trays" aria-label="Deine Kartei">
        {RATINGS.map((r) => {
          const n = home.topics.filter((t) => get(t) === r).length;
          return (
            <li key={r} className="k-tray" data-rating={r}>
              {RATINGS.map((edge) => <i key={edge} aria-hidden data-in={n >= edge ? "" : undefined} />)}
              <span><strong>{RATING_LABELS[r]}</strong><small><span aria-hidden>{n}</span><span className="sr-only">{plural(n, "Karte", "Karten")}</span></small></span>
            </li>
          );
        })}
      </ul>
      <p className="k-hint">{top ? "Zieh die Karte in ein Fach." : "\u00a0"}</p>
      {keysHint}
      <div className="sr-only" aria-live="polite" aria-atomic>{said}<p>{top ? `Nächste Karte: ${top.title}` : home.topics.length ? "Alle Karten sind einsortiert." : "Noch keine Karten."}</p></div>
    </section>
  );
}
