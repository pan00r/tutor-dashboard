import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { LIMITS, RATING_LABELS, type Rating, type Topic } from "../../src/shared/schemas";
import { Lessons } from "../../src/app/student/Lessons";
import { Look } from "../../src/app/student/Look";
import { cleanPhoto } from "../../src/app/student/photo";
import { formatDay, monthOf, plural, relativeDay } from "../../src/app/ui/format";
import { Confirm, Field, Marked, Modal, Rich } from "../../src/app/ui/kit";
import { DateField } from "../../src/app/ui/pickers";
import { RATINGS, type Proto } from "./model";

/** Greeting, tabs and the Stunden page, which no variant changes. */
export function Shell<T extends string>({ p, tabs, tab, onTab, children }: { p: Proto; tabs: readonly (readonly [T, string])[]; tab: T; onTab: (t: T) => void; children: ReactNode }) {
  const [styling, setStyling] = useState(false);
  const { home } = p;
  useEffect(() => { document.documentElement.dataset.theme = home.theme; }, [home.theme]);
  return (
    <div className="k-shell p-shell">
      <header className="k-hello">
        <div className="flex items-center gap-4">
          <span className="avatar max-sm:hidden" aria-hidden>{home.nickname.slice(0, 1)}</span>
          <div className="min-w-0">
            <h1>Hallo {home.nickname}</h1>
            <p>Wir sehen uns <strong>{relativeDay(home.nextLesson!.date, home.today)}</strong> · {formatDay(home.nextLesson!.date, home.today, home.nextLesson!.time)}</p>
          </div>
        </div>
        <div className="flex shrink-0">
          <button type="button" className="btn btn-quiet" onClick={() => setStyling(true)}><i aria-hidden className="size-4 rounded-full bg-accent" />Aussehen</button>
          <button type="button" className="btn btn-quiet" onClick={() => toast("Im Prototyp bist du immer angemeldet.")}>Abmelden</button>
        </div>
      </header>
      <nav aria-label="Bereiche" className="k-tabs seg">
        {tabs.map(([key, label]) => (
          <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => { onTab(key); scrollTo(0, 0); }}>{label}</button>
        ))}
      </nav>
      <main className="k-main"><div key={tab} className="k-view">{tab === "stunden" ? <Lessons home={home} /> : children}</div></main>
      <p id="keys" hidden>Zum Einsortieren: Taste 1 für wackelig, 2 für okay, 3 für sitzt.</p>
      <p className="sr-only" aria-live="polite">{p.said}</p>
      {styling && <Look theme={home.theme} onTheme={p.setTheme} onClose={() => setStyling(false)} />}
    </div>
  );
}

/** Two sections whose headings share one line and whose boxes share another. */
export const Pair = ({ children }: { children: ReactNode }) => <div className="p-pair">{children}</div>;
export const Section = ({ head, aside, children }: { head: ReactNode; aside?: ReactNode; children: ReactNode }) => (
  <section className="p-sec"><div className="p-head"><h2 className="k-h2">{head}</h2>{aside}</div><div className="p-body">{children}</div></section>
);

/** One of the three compartments with card edges behind it. A place, not a button. */
export function Tray({ rating, count }: { rating: Rating; count: number }) {
  return (
    <div className="k-tray" data-rating={rating} data-slot>
      {RATINGS.map((edge) => <i key={edge} aria-hidden data-in={count >= edge ? "" : undefined} />)}
      <span><strong>{RATING_LABELS[rating]}</strong><small aria-label={plural(count, "Karte", "Karten")}>{count}</small></span>
    </div>
  );
}

/** Comes up at the bottom while dragging, whenever the real compartments are not all in reach. */
export const Dock = () => (
  <div className="p-dock" data-dock aria-hidden>{RATINGS.map((r) => <div key={r} data-slot data-rating={r}>{RATING_LABELS[r]}</div>)}</div>
);

export const Tutor = ({ topic }: { topic: Topic }) => topic.tutorRating && <small data-rating={topic.tutorRating}>Nachhilfe: {RATING_LABELS[topic.tutorRating]}</small>;

export function Arrows({ topic, onStep }: { topic: Topic; onStep: (t: Topic, r: Rating) => void }) {
  return (
    <div className="ml-auto flex">
      {([-1, 1] as const).map((by) => {
        const to = RATINGS.find((r) => r === (topic.studentRating ?? 0) + by);
        return (
          <button key={by} type="button" className="k-step" disabled={!to} aria-label={to ? `${topic.title} auf ${RATING_LABELS[to]}` : "Weiter geht es nicht"} onClick={() => to && onStep(topic, to)}>
            <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d={by < 0 ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} /></svg>
          </button>
        );
      })}
    </div>
  );
}

/** What adding does. Where it sits and how it looks is up to each variant. */
export function useAdd(p: Proto, subjectId: string) {
  const [title, setTitle] = useState("");
  return {
    input: { value: title, maxLength: 120, onChange: (e: { target: { value: string } }) => setTitle(e.target.value) },
    empty: !title.trim(),
    submit(e: { preventDefault(): void }) {
      e.preventDefault();
      if (!title.trim()) return;
      if (p.addTopic(subjectId, title)) setTitle("");
      else toast.error("Dieses Thema gibt es schon.");
    },
  };
}

const X = () => <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d="M4 4l8 8M12 4l-8 8" /></svg>;

export function Wish({ p }: { p: Proto }) {
  const [text, setText] = useState("");
  const [subjectId, setSubjectId] = useState<string>();
  const [photos, setPhotos] = useState<string[]>([]);
  const [remove, setRemove] = useState<string>();
  const { subjects, requests } = p.home;
  return (
    <Section head={<label htmlFor="wish">Was sollen wir nächstes Mal machen?</label>}>
      <form className="k-wish" onSubmit={(e) => { e.preventDefault(); p.addWish(text, subjectId ?? null); setText(""); setPhotos([]); toast.success("Ist notiert. Wir schauen es uns an."); }}>
        <textarea id="wish" className="field k-lines" required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Zum Beispiel: Aufgabe 4b verstehe ich nicht" />
        {subjects.length > 1 && (
          <div role="group" aria-label="Fach, wenn du magst" className="mt-3 flex flex-wrap gap-2">
            {subjects.map((s) => <button key={s.id} type="button" className="k-chip" aria-pressed={subjectId === s.id} onClick={() => setSubjectId(subjectId === s.id ? undefined : s.id)}>{s.name}</button>)}
          </div>
        )}
        {photos.length > 0 && <div className="mt-3 flex gap-3">{photos.map((url) => <img key={url} src={url} alt="Ausgewähltes Foto" className="size-20 rounded-lg object-cover" />)}</div>}
        <div className="mt-4 flex flex-wrap-reverse justify-between gap-3">
          <button className="btn btn-main order-2 grow sm:grow-0" disabled={!text.trim()}>Abschicken</button>
          {photos.length < LIMITS.photos && (
            <label className="btn btn-quiet -ml-3 has-focus-visible:outline-3">
              <svg viewBox="0 0 20 20" aria-hidden><path d="M3 6.500h3l1.300-2h5.400l1.300 2h3v9.500H3z" /><circle cx="10" cy="11" r="2.800" /></svg>
              Foto dazu
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void cleanPhoto(f).then((c) => setPhotos((old) => [...old, URL.createObjectURL(c)]), () => toast.error("Das Foto geht nicht.")); e.target.value = ""; }} />
            </label>
          )}
        </div>
        <p className="mt-2 text-sm text-soft">Fotografiere nur die Aufgabe, keine Namen oder Gesichter.</p>
      </form>
      {requests.length > 0 && (
        <>
          <h3 className="p-h3">Das steht auf der Liste</h3>
          <ul className="k-rows">
            {requests.map((r) => (
              <li key={r.id} className="k-row">
                <p className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={r.text} /></p>
                <button type="button" className="k-x" aria-label={`Wunsch löschen: ${r.text}`} onClick={() => setRemove(r.id)}><X /></button>
              </li>
            ))}
          </ul>
        </>
      )}
      {remove && <Confirm title="Wunsch löschen?" text="Der Text und die Fotos sind dann weg." action="Löschen" onClose={() => setRemove(undefined)} onConfirm={() => { p.removeWish(remove); setRemove(undefined); }} />}
    </Section>
  );
}

export function Exams({ p }: { p: Proto }) {
  const [adding, setAdding] = useState(false);
  const [remove, setRemove] = useState<string>();
  const { home } = p;
  return (
    <Section head="Arbeiten und Tests" aside={<button type="button" className="btn btn-quiet -mr-3" onClick={() => setAdding(true)}>Eintragen</button>}>
      {home.exams.length === 0 ? <p className="p-blank">Trag ein, wann du etwas schreibst. Dann üben wir rechtzeitig dafür.</p> : (
        <ul className="k-rows">
          {home.exams.map((e) => (
            <li key={e.id} className="k-row">
              <span className="k-leaf" aria-hidden><i>{monthOf(e.date)}</i><b>{Number(e.date.slice(8))}</b></span>
              <div className="min-w-0 flex-1">
                <p><strong>{home.subjects.find((s) => s.id === e.subjectId)?.name}</strong> {relativeDay(e.date, home.today)}</p>
                <p className="text-soft">{formatDay(e.date, home.today)}</p>
                <ul className="mt-1 flex flex-wrap gap-1.5">{home.topics.filter((t) => e.topicIds.includes(t.id)).map((t) => <li key={t.id}><Marked title={t.title} rating={t.tutorRating} /></li>)}</ul>
              </div>
              <button type="button" className="k-x" aria-label={`Termin löschen: ${formatDay(e.date, home.today)}`} onClick={() => setRemove(e.id)}><X /></button>
            </li>
          ))}
        </ul>
      )}
      {adding && <ExamForm p={p} onClose={() => setAdding(false)} />}
      {remove && <Confirm title="Termin löschen?" text="Er verschwindet auch aus der Vorbereitung für die nächste Stunde." action="Löschen" onClose={() => setRemove(undefined)} onConfirm={() => { p.removeExam(remove); setRemove(undefined); }} />}
    </Section>
  );
}

function ExamForm({ p, onClose }: { p: Proto; onClose: () => void }) {
  const { home } = p;
  const [subjectId, setSubjectId] = useState(home.subjects[0]!.id);
  const [date, setDate] = useState("");
  return (
    <Modal title="Arbeit oder Test eintragen" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); p.addExam({ subjectId, date, topicIds: [] }); onClose(); toast.success("Termin eingetragen."); }}>
        {home.subjects.length > 1 && (
          <Field label="Fach"><select className="field" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>{home.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        )}
        <DateField label="Datum" value={date} onChange={setDate} today={home.today} min={home.today} />
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-main" disabled={!date}>Eintragen</button>
        </div>
      </form>
    </Modal>
  );
}

export function Weeks({ p }: { p: Proto }) {
  const { activeWeeks: n, activeThisWeek } = p.home;
  return (
    <section className="k-weeks p-weeks">
      <div>
        <h2 className="k-h2">{n ? plural(n, "aktive Woche", "aktive Wochen") : "Deine erste Woche wartet"}</h2>
        <p className="text-soft">{activeThisWeek ? "Diese Woche ist schon dabei." : "Schick einen Wunsch oder sortier eine Karte, dann zählt auch diese Woche."}</p>
      </div>
      <div aria-hidden className="k-ticks">{Array.from({ length: n }, (_, i) => <i key={i} />)}{!activeThisWeek && <i data-open="" />}</div>
    </section>
  );
}

/** Fingers have to hold or pull sideways where the page scrolls, so the hint says so. */
export const Hint = ({ mouse, touch }: { mouse: string; touch: string }) => <p className="p-hint"><span>{mouse}</span><span>{touch}</span></p>;
