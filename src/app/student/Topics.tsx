import { useRef, useState } from "react";
import { RATING_LABELS, type Rating, type StudentHome, type Topic } from "../../shared/schemas";
import { api, useAction } from "../ui/api";
import { Rich } from "../ui/kit";
import { useDrag, useFlip } from "./motion";
import type { Ratings } from "./ratings";

type Props = { home: StudentHome; reload: () => Promise<void>; ratings: Ratings };
const RATINGS = [1, 2, 3] as const;

export function Topics({ home, reload, ratings }: Props) {
  const [picked, setPicked] = useState(home.subjects[0]?.id);
  const subject = home.subjects.find((s) => s.id === picked) ?? home.subjects[0];
  if (!subject) return <p className="k-empty-page">Hier stehen bald deine Themen.</p>;
  return (
    <>
      <div className="k-bar">
        {home.subjects.length > 1 ? (
          <div role="group" aria-label="Fach" className="flex flex-wrap gap-2">
            {home.subjects.map((s) => (
              <button key={s.id} type="button" className="k-chip" aria-pressed={s === subject} onClick={() => setPicked(s.id)}>{s.name}</button>
            ))}
          </div>
        ) : <h2 className="title min-w-0 text-2xl [overflow-wrap:anywhere]">{subject.name}</h2>}
        <AddTopic key={subject.id} subjectId={subject.id} path="/student/topics" reload={reload} />
      </div>
      <Box key={subject.id} topics={home.topics.filter((t) => t.subjectId === subject.id)} ratings={ratings} />
    </>
  );
}

function Box({ topics, ratings }: { topics: Topic[]; ratings: Ratings }) {
  const root = useRef<HTMLDivElement>(null);
  const capture = useFlip(root);
  const slots = () => [...root.current!.querySelectorAll<HTMLElement>("[data-slot]")];
  const move = (topic: Topic, rating: Rating) => {
    if (ratings.get(topic) === rating) return;
    capture();
    ratings.rate(topic, rating);
  };
  const drag = useDrag({
    targets: slots,
    onDrop: (slot, card) => {
      const topic = topics.find((t) => t.id === card.dataset.flip);
      if (topic) move(topic, Number(slot.dataset.rating) as Rating);
    },
    // Stacked compartments scroll with the finger instead; the arrows still work there.
    enabled: () => { const [a, b] = slots(); return a!.offsetTop === b!.offsetTop; },
  });
  const fresh = topics.filter((t) => ratings.get(t) === null);

  return (
    <div ref={root}>
      {fresh.length > 0 && (
        <section className="k-fresh">
          <h3>Noch nicht einsortiert</h3>
          <p>Tipp an, wie sicher du bist<span>, oder zieh die Karte in ein Fach</span>.</p>
          <ul>
            {fresh.map((t) => (
              <li key={t.id} data-flip={t.id} className="k-card" {...drag}>
                <p><Rich text={t.title} /></p>
                <Tutor topic={t} />
                <div role="group" aria-label={`Deine Einschätzung zu ${t.title}`} className="k-sort">
                  {RATINGS.map((r) => <button key={r} type="button" data-rating={r} onClick={() => move(t, r)}>{RATING_LABELS[r]}</button>)}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="k-box">
        {RATINGS.map((r) => {
          const here = topics.filter((t) => ratings.get(t) === r);
          return (
            <section key={r} data-rating={r} data-slot>
              <h3>{RATING_LABELS[r]} <span>{here.length}</span></h3>
              <ul>
                {here.map((t) => (
                  <li key={t.id} data-flip={t.id} className="k-card" {...drag}>
                    <p><Rich text={t.title} /></p>
                    <div className="k-foot">
                      <Tutor topic={t} />
                      <div className="ml-auto flex">
                        <Step topic={t} back to={r - 1} onMove={move} />
                        <Step topic={t} to={r + 1} onMove={move} />
                      </div>
                    </div>
                  </li>
                ))}
                {here.length === 0 && <li className="k-none">Noch keine Karte</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

const Tutor = ({ topic }: { topic: Topic }) => topic.tutorRating && <small data-rating={topic.tutorRating}>Nachhilfe: {RATING_LABELS[topic.tutorRating]}</small>;

function Step({ topic, to, back = false, onMove }: { topic: Topic; to: number; back?: boolean; onMove: (t: Topic, r: Rating) => void }) {
  const target = RATINGS.find((r) => r === to);
  return (
    <button type="button" className="k-step" disabled={!target} aria-label={target ? `${topic.title} auf ${RATING_LABELS[target]}` : "Weiter geht es nicht"} onClick={() => target && onMove(topic, target)}>
      <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d={back ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} /></svg>
    </button>
  );
}

export function AddTopic({ subjectId, path, reload }: { subjectId: string; path: string; reload: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const { busy, run } = useAction();
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => { await api("POST", path, { subjectId, title }); setTitle(""); await reload(); });
      }}
    >
      <input aria-label="Neues Thema" placeholder="Neues Thema" className="field min-w-0" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn btn-line shrink-0" disabled={busy || !title.trim()}>Hinzufügen</button>
    </form>
  );
}
