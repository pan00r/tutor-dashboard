import { useRef, useState, type FormEvent } from "react";
import { RATING_LABELS, type Rating, type StudentHome, type Subject, type Topic } from "../../shared/schemas";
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
      {home.subjects.length > 1 && (
        <div role="group" aria-label="Fach" className="mb-6 flex flex-wrap gap-2">
          {home.subjects.map((s) => (
            <button key={s.id} type="button" className="k-chip" aria-pressed={s === subject} onClick={() => setPicked(s.id)}>{s.name}</button>
          ))}
        </div>
      )}
      <Box key={subject.id} subject={subject} reload={reload} topics={home.topics.filter((t) => t.subjectId === subject.id)} ratings={ratings} />
    </>
  );
}

function Box({ subject, topics, ratings, reload }: { subject: Subject; topics: Topic[] } & Omit<Props, "home">) {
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
      <section className="k-fresh">
        <h2 className="k-h2">{fresh.length ? "Noch nicht einsortiert" : topics.length ? "Alles einsortiert" : "Leg hier dein erstes Thema an"}</h2>
        {fresh.length > 0 && <p>Tipp an, wie sicher du bist<span>, oder zieh die Karte in ein Fach</span>.</p>}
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
          <li><BlankCard subject={subject} reload={reload} /></li>
        </ul>
      </section>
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

/** The last place among the unsorted cards is an empty card. What is written on it becomes a topic. */
function BlankCard({ subject, reload }: { subject: Subject; reload: () => Promise<void> }) {
  const { title, setTitle, busy, add } = useNewTopic(subject.id, "/student/topics", reload);
  const label = `Neues Thema in ${subject.name}`;
  return (
    <form className="k-new" onSubmit={add}>
      <input aria-label={label} placeholder={label} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn btn-quiet" disabled={busy || !title.trim()}>Hinzufügen</button>
    </form>
  );
}

/** The tutor's form, at the end of each subject's list. */
export function AddTopic({ subjectId, path, reload }: { subjectId: string; path: string; reload: () => Promise<void> }) {
  const { title, setTitle, busy, add } = useNewTopic(subjectId, path, reload);
  return (
    <form className="flex gap-2" onSubmit={add}>
      <input aria-label="Neues Thema" placeholder="Neues Thema" className="field min-w-0" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      <button className="btn btn-line shrink-0" disabled={busy || !title.trim()}>Hinzufügen</button>
    </form>
  );
}

function useNewTopic(subjectId: string, path: string, reload: () => Promise<void>) {
  const [title, setTitle] = useState("");
  const { busy, run } = useAction();
  const add = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => { await api("POST", path, { subjectId, title }); setTitle(""); await reload(); });
  };
  return { title, setTitle, busy, add };
}
