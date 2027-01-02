import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { RATING_LABELS, type Rating, type StudentHome, type Subject, type Topic } from "../../shared/schemas";
import { api, useAction } from "../ui/api";
import { Rich } from "../ui/kit";
import { calm, dropInto, keyRating, useDrag, useFlip } from "./motion";
import type { Ratings } from "./ratings";
import { useSorting } from "./sorting";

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

/** Cards of one subject and the compartments they go into: by dragging, with keys 1 to 3, or with the arrows. */
function Box({ subject, topics, ratings, reload }: { subject: Subject; topics: Topic[] } & Omit<Props, "home">) {
  const root = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const capture = useFlip(root);
  /** What to do once a moved card is in its new place: the ids of the cards to focus and to fade in, and whether to stay put instead of scrolling to the focused one. */
  const after = useRef<{ focus?: string; fade?: string; stay?: boolean }>({});
  const { card, keysHint, sayMoved, sayReturned, said } = useSorting();
  const fresh = topics.filter((t) => ratings.get(t) === null);
  const slots = () => [...root.current!.querySelectorAll<HTMLElement>("[data-slot]")];
  const docked = () => dock.current!.hasAttribute("data-on");

  useLayoutEffect(() => {
    const { focus, fade, stay } = after.current;
    after.current = {};
    const find = (id: string) => root.current!.querySelector<HTMLElement>(`[data-flip="${id}"]`);
    if (fade && !calm()) find(fade)?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });
    if (focus) find(focus)?.focus({ preventScroll: stay });
  });

  const move = (topic: Topic, rating: Rating, then: typeof after.current = {}) => {
    if (ratings.get(topic) === rating) return;
    capture();
    after.current = then;
    ratings.rate(topic, rating, () => {
      // The card goes back to another list and would lose focus on the way.
      if (document.activeElement?.closest(`[data-flip="${topic.id}"]`)) after.current = { focus: topic.id, stay: then.stay };
      sayReturned(topic);
    });
    sayMoved(topic, rating);
  };
  const drag = useDrag({
    targets: () => (docked() ? [...dock.current!.children] as HTMLElement[] : slots()),
    onStart() {
      const all = slots().map((el) => el.getBoundingClientRect());
      const inReach = all.every((r) => Math.abs(r.top - all[0]!.top) < 2 && r.top < innerHeight - 90 && r.bottom > 90);
      dock.current!.toggleAttribute("data-on", !inReach);
    },
    onEnd: () => dock.current?.removeAttribute("data-on"),
    onDrop(slot, el) {
      const topic = topics.find((t) => t.id === el.dataset.flip);
      const rating = Number(slot.dataset.rating) as Rating;
      if (!topic || ratings.get(topic) === rating) return;
      if (!docked()) return move(topic, rating);
      // A copy drops into the bar. The card itself does not travel, it fades in at its new place.
      dropInto(el, slot);
      delete el.dataset.flip;
      move(topic, rating, { fade: topic.id });
    },
  });
  const sortable = (topic: Topic) => ({
    ...drag, className: "k-card", "data-flip": topic.id,
    ...card(topic.tutorRating ? `${topic.title}, Nachhilfe: ${RATING_LABELS[topic.tutorRating]}` : topic.title),
    onKeyDown(e: KeyboardEvent<HTMLElement>) {
      const rating = keyRating(e);
      if (!rating) return;
      const at = fresh.indexOf(topic);
      const next = at < 0 ? undefined : fresh[at + 1] ?? fresh.find((t) => t !== topic);
      move(topic, rating, { focus: (next ?? topic).id });
    },
  });
  // A tap must not scroll the page to the card, a key press may.
  const step = (topic: Topic, rating: Rating, tapped: boolean) => move(topic, rating, { focus: topic.id, stay: tapped });

  return (
    <div ref={root}>
      <section className="k-fresh">
        <h2 className="k-h2">{fresh.length ? "Noch nicht einsortiert" : topics.length ? "Alles einsortiert" : "Leg hier dein erstes Thema an"}</h2>
        {fresh.length > 0 && <p><span>Zieh die Karte in ein Fach.</span><span>Halt die Karte kurz fest und zieh sie in ein Fach.</span></p>}
        <ul>
          {fresh.map((t) => (
            <li key={t.id}>
              <div {...sortable(t)}>
                <p><Rich text={t.title} /></p>
                <Tutor topic={t} />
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
                  <li key={t.id}>
                    <div {...sortable(t)}>
                      <p><Rich text={t.title} /></p>
                      <div className="k-foot">
                        <Tutor topic={t} />
                        <div className="ml-auto flex">
                          <Step topic={t} back to={r - 1} onMove={step} />
                          <Step topic={t} to={r + 1} onMove={step} />
                        </div>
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
      {/* Comes up at the bottom edge during a drag, unless all three compartments are in reach. */}
      <div ref={dock} className="k-dock" aria-hidden>{RATINGS.map((r) => <div key={r} data-rating={r}>{RATING_LABELS[r]}</div>)}</div>
      {keysHint}
      <div className="sr-only" aria-live="polite">{said}</div>
    </div>
  );
}

const Tutor = ({ topic }: { topic: Topic }) => topic.tutorRating && <small data-rating={topic.tutorRating}>Nachhilfe: {RATING_LABELS[topic.tutorRating]}</small>;

function Step({ topic, to, back = false, onMove }: { topic: Topic; to: number; back?: boolean; onMove: (t: Topic, r: Rating, tapped: boolean) => void }) {
  const target = RATINGS.find((r) => r === to);
  return (
    <button type="button" className="k-step" disabled={!target} aria-label={target ? `${topic.title} auf ${RATING_LABELS[target]}` : "Weiter geht es nicht"} onClick={(e) => target && onMove(topic, target, e.detail > 0)}>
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
    void run(async () => { await api("POST", path, { subjectId, title }); setTitle((now) => (now === title ? "" : now)); await reload(); });
  };
  return { title, setTitle, busy, add };
}
