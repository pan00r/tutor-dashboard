import { useRef } from "react";
import { RATING_LABELS, type Rating, type StudentHome } from "../../shared/schemas";
import { plural } from "../ui/format";
import { Rich } from "../ui/kit";
import { dropInto, useDrag } from "./motion";
import type { Ratings } from "./ratings";

const RATINGS = [1, 2, 3] as const;

/** A stack of topic cards above the three compartments. Drag the top card into one, or tap one. */
export function Deck({ home, ratings, onTopics }: { home: StudentHome; ratings: Ratings; onTopics: () => void }) {
  const root = useRef<HTMLElement>(null);
  const { queue, get, rate, askedCount } = ratings;
  const top = queue[0];
  const trays = () => [...root.current!.querySelectorAll<HTMLElement>(".k-tray")];

  function put(rating: Rating) {
    if (!top) return;
    const card = root.current!.querySelector<HTMLElement>('.k-front[data-pos="0"]');
    if (card) dropInto(card, trays()[rating - 1]!);
    rate(top, rating);
  }
  const drag = useDrag({ targets: trays, tilt: 0.03, onDrop: (tray) => put(Number(tray.dataset.rating) as Rating) });

  return (
    <section className="k-ask" ref={root}>
      <div className="k-ask-head">
        <h2 className="k-h2">Wie sicher bist du gerade?</h2>
        {top && <p>{queue.length === 1 ? "letzte Karte" : `noch ${plural(queue.length, "Karte", "Karten")}`}</p>}
      </div>
      <div className="k-deck">
        {queue.slice(0, 3).map((t, i) => (
          <article key={t.id} className="k-front" data-pos={i} aria-hidden={i > 0} {...(i === 0 ? drag : {})}>
            <p>{home.subjects.find((s) => s.id === t.subjectId)?.name}</p>
            <h3><Rich text={t.title} /></h3>
          </article>
        ))}
        {!top && (
          <div className="k-front k-done">
            <h3>{home.topics.length ? "Alle Karten sind einsortiert" : "Noch keine Karten"}</h3>
            <p>{!home.topics.length ? "Leg ein Thema an, das ihr übt." : askedCount ? "Wir schauen uns an, was noch wackelt." : "Gerade sitzt alles."}</p>
            <button type="button" className="btn btn-quiet" onClick={onTopics}>{home.topics.length ? "Kartei ansehen" : "Thema anlegen"}</button>
          </div>
        )}
      </div>
      <div className="k-trays" role="group" aria-label={top ? `Deine Einschätzung zu ${top.title}` : "Deine Kartei"}>
        {RATINGS.map((r) => {
          const n = home.topics.filter((t) => get(t) === r).length;
          return (
            <button key={r} type="button" className="k-tray" data-rating={r} aria-disabled={!top} onClick={() => put(r)}>
              {RATINGS.map((edge) => <i key={edge} aria-hidden data-in={n >= edge ? "" : undefined} />)}
              <span><strong>{RATING_LABELS[r]}</strong><small aria-label={plural(n, "Karte", "Karten")}>{n}</small></span>
            </button>
          );
        })}
      </div>
      <p className="k-hint">{top ? "Zieh die Karte in ein Fach oder tipp auf das Fach." : "\u00a0"}</p>
      <p className="sr-only" aria-live="polite">{top ? `Nächste Karte: ${top.title}` : "Alle Karten sind einsortiert."}</p>
    </section>
  );
}
