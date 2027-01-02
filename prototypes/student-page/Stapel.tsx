// PROTOTYPE, variant 1: one card at a time. Start is a stage, the compartments stand beside the card.
import { useLayoutEffect, useRef, useState } from "react";
import { RATING_LABELS, type Rating } from "../../src/shared/schemas";
import { dropInto } from "../../src/app/student/motion";
import { plural } from "../../src/app/ui/format";
import { Rich } from "../../src/app/ui/kit";
import { keyRating, useBoard, useSortDrag } from "./drag";
import { RATINGS, useProto, type Proto } from "./model";
import { Arrows, Dock, Exams, Hint, Pair, Shell, Tray, Tutor, useAdd, Weeks, Wish } from "./parts";

const TABS = [["start", "Start"], ["themen", "Themen"], ["stunden", "Stunden"]] as const;

export function Stapel() {
  const p = useProto();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("start");
  return (
    <Shell p={p} tabs={TABS} tab={tab} onTab={setTab}>
      {tab === "start" ? (
        <div className="p-stack">
          <Stage p={p} onTopics={() => { setTab("themen"); scrollTo(0, 0); }} />
          <Pair><Wish p={p} /><Exams p={p} /></Pair>
          <Weeks p={p} />
        </div>
      ) : <Topics p={p} />}
    </Shell>
  );
}

function Stage({ p, onTopics }: { p: Proto; onTopics: () => void }) {
  const root = useRef<HTMLElement>(null);
  const refocus = useRef(false);
  const { queue, home } = p;
  const top = queue[0];
  const trays = () => [...root.current!.querySelectorAll<HTMLElement>("[data-slot]")];
  const front = () => root.current!.querySelector<HTMLElement>('.k-front[data-pos="0"]');
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    (front() ?? root.current!.querySelector<HTMLElement>(".k-done button"))?.focus();
  });
  function put(rating: Rating) {
    if (!top) return;
    dropInto(front()!, trays()[rating - 1]!);
    p.rate(top, rating);
  }
  const drag = useSortDrag({ targets: trays, tilt: 0.02, onDrop: (tray) => put(Number(tray.dataset.rating) as Rating) });
  return (
    <section ref={root}>
      <div className="p-head"><h2 className="k-h2">Wie sicher bist du gerade?</h2>{top && <p className="text-soft">{queue.length === 1 ? "letzte Karte" : `noch ${plural(queue.length, "Karte", "Karten")}`}</p>}</div>
      <div className="p-stage">
        <div className="k-deck">
          {queue.slice(0, 3).map((t, i) => (
            <article
              key={t.id} className="k-front" data-pos={i} aria-hidden={i > 0}
              {...(i === 0 ? { ...drag, tabIndex: 0, "aria-describedby": "keys", onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { const r = keyRating(e); if (r) { refocus.current = true; put(r); } } } : {})}
            >
              <p>{home.subjects.find((s) => s.id === t.subjectId)?.name}</p>
              <h3><Rich text={t.title} /></h3>
            </article>
          ))}
          {!top && (
            <div className="k-front k-done">
              <h3>{home.topics.length ? "Alle Karten sind einsortiert" : "Noch keine Karten"}</h3>
              <p>{home.topics.length ? "Wir schauen uns an, was noch wackelt." : "Leg ein Thema an, das ihr übt."}</p>
              <button type="button" className="btn btn-quiet" onClick={onTopics}>{home.topics.length ? "Kartei ansehen" : "Thema anlegen"}</button>
            </div>
          )}
        </div>
        <div className="k-trays">{RATINGS.map((r) => <Tray key={r} rating={r} count={home.topics.filter((t) => t.studentRating === r).length} />)}</div>
      </div>
      <p className="p-hint">{top ? "Zieh die Karte in ein Fach." : "\u00a0"}</p>
    </section>
  );
}

function Topics({ p }: { p: Proto }) {
  const [subjectId, setSubjectId] = useState(p.home.subjects[0]!.id);
  const { root, card, step } = useBoard(p);
  const topics = p.home.topics.filter((t) => t.subjectId === subjectId);
  const fresh = topics.filter((t) => t.studentRating === null);
  return (
    <div ref={root}>
      {p.home.subjects.length > 1 && (
        <div role="group" aria-label="Fach" className="mb-6 flex flex-wrap gap-2">
          {p.home.subjects.map((s) => <button key={s.id} type="button" className="k-chip" aria-pressed={s.id === subjectId} onClick={() => setSubjectId(s.id)}>{s.name}</button>)}
        </div>
      )}
      <section className="p-fresh">
        <h2 className="k-h2">{fresh.length ? "Noch nicht einsortiert" : "Alles einsortiert"}</h2>
        {fresh.length > 0 && <Hint mouse="Zieh die Karte in ein Fach." touch="Halt die Karte kurz fest und zieh sie in ein Fach." />}
        <ul>
          {fresh.map((t) => <li key={t.id} className="k-card" {...card(t)}><p><Rich text={t.title} /></p><Tutor topic={t} /></li>)}
          <li key="add"><BlankCard key={subjectId} p={p} subjectId={subjectId} /></li>
        </ul>
      </section>
      <div className="k-box">
        {RATINGS.map((r) => {
          const here = topics.filter((t) => t.studentRating === r);
          return (
            <section key={r} data-rating={r} data-slot>
              <h3>{RATING_LABELS[r]} <span>{here.length}</span></h3>
              <ul>
                {here.map((t) => <li key={t.id} className="k-card" {...card(t)}><p><Rich text={t.title} /></p><div className="k-foot"><Tutor topic={t} /><Arrows topic={t} onStep={step} /></div></li>)}
                {!here.length && <li className="k-none">Noch keine Karte</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <Dock />
    </div>
  );
}

/** The last card of the row is still empty. Writing on it makes it a topic. */
function BlankCard({ p, subjectId }: { p: Proto; subjectId: string }) {
  const add = useAdd(p, subjectId);
  const name = p.home.subjects.find((s) => s.id === subjectId)!.name;
  return (
    <form className="p-blankcard" onSubmit={add.submit}>
      <input aria-label={`Neues Thema in ${name}`} placeholder={`Neues Thema in ${name}`} {...add.input} />
      <button className="btn btn-quiet" disabled={add.empty}>Hinzufügen</button>
    </form>
  );
}
