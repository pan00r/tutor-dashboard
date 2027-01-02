import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { LIMITS, type StudentHome } from "../../shared/schemas";
import { openRequests } from "../../shared/upcoming";
import { api, messageOf, useAction } from "../ui/api";
import { formatDay, monthOf, plural, relativeDay } from "../ui/format";
import { Confirm, Field, Marked, Modal, Photos, Rich } from "../ui/kit";
import { Deck } from "./Deck";
import { DateField } from "../ui/pickers";
import { cleanPhoto } from "./photo";
import type { Ratings } from "./ratings";

type Props = { home: StudentHome; reload: () => Promise<void> };

export function Start({ home, reload, ratings, onTopics }: Props & { ratings: Ratings; onTopics: () => void }) {
  return (
    <div className="k-start">
      <Deck home={home} ratings={ratings} onTopics={onTopics} />
      <div className="k-pair">
        <Section title={<label htmlFor="wish">Was sollen wir nächstes Mal machen?</label>}>
          <Wish home={home} reload={reload} />
          <OpenWishes home={home} reload={reload} />
        </Section>
        <Exams home={home} reload={reload} />
      </div>
      <Weeks home={home} />
    </div>
  );
}

/** One of two neighbours: their headings share one line, their first boxes the next. */
const Section = ({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) => (
  <section>
    <div className="k-head"><h2 className="k-h2">{title}</h2>{action}</div>
    <div className="min-w-0">{children}</div>
  </section>
);

function Wish({ home, reload }: Props) {
  const [text, setText] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const { busy, run } = useAction();

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);

  async function addPhotos(files: File[]) {
    try {
      const room = LIMITS.photos - photos.length;
      if (files.length > room) toast.error(`Es gehen höchstens ${LIMITS.photos} Fotos.`);
      const clean = await Promise.all(files.slice(0, room).map(cleanPhoto));
      setPhotos((old) => [...old.map((p) => p.file), ...clean].map((file) => ({ file, url: URL.createObjectURL(file) })));
    } catch (error) {
      toast.error(messageOf(error));
    }
  }

  async function send() {
    const form = new FormData();
    form.set("text", text);
    form.set("subjectId", subjectId);
    photos.forEach((p) => form.append("photos", p.file));
    const ok = await run(() => api("POST", "/student/requests", form), "Ist notiert. Wir schauen es uns an.");
    if (!ok) return;
    setText("");
    setPhotos([]);
    await reload();
  }

  return (
    <form className="k-wish" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <textarea
        id="wish" className="field k-lines" required maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Zum Beispiel: Aufgabe 4b verstehe ich nicht"
      />
      {home.subjects.length > 1 && (
        <div role="group" aria-label="Fach, wenn du magst" className="mt-3 flex flex-wrap gap-2">
          {home.subjects.map((s) => (
            <button key={s.id} type="button" className="k-chip" aria-pressed={subjectId === s.id} onClick={() => setSubjectId(subjectId === s.id ? "" : s.id)}>{s.name}</button>
          ))}
        </div>
      )}
      {photos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <li key={p.url} className="k-in relative">
              <img src={p.url} alt={`Ausgewähltes Foto ${i + 1}`} className="size-20 rounded-lg bg-sheet object-cover" />
              <button
                type="button" aria-label={`Foto ${i + 1} entfernen`} className="k-x absolute -top-3 -right-3 bg-ink"
                onClick={() => setPhotos((old) => old.filter((x) => x !== p).map(({ file }) => ({ file, url: URL.createObjectURL(file) })))}
              ><X /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap-reverse justify-between gap-3">
        <button className="btn btn-main order-2 grow sm:grow-0 sm:min-w-44" disabled={busy || !text.trim()}>{busy ? "Wird abgeschickt …" : "Abschicken"}</button>
        {photos.length < LIMITS.photos && (
          <label className="btn btn-quiet -ml-3 has-focus-visible:outline-3">
            <svg viewBox="0 0 20 20" aria-hidden><path d="M3 6.5h3l1.3-2h5.4l1.3 2h3v9.5H3z" /><circle cx="10" cy="11" r="2.8" /></svg>
            Foto dazu
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addPhotos([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </label>
        )}
      </div>
      <p className="mt-2 text-sm text-soft">Fotografiere nur die Aufgabe, keine Namen oder Gesichter.</p>
    </form>
  );
}

function OpenWishes({ home, reload }: Props) {
  const open = openRequests(home.requests);
  const [remove, setRemove] = useState<string>();
  const { busy, run } = useAction();
  if (!open.length) return null;
  return (
    <section className="mt-5">
      <h3 className="k-h3">Das steht auf der Liste</h3>
      <ul className="k-rows">
        {open.map((r) => (
          <li key={r.id} className="k-row">
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={r.text} /></p>
              <Photos ids={r.photoIds} base="/api/student/photos" />
            </div>
            <button type="button" className="k-x" aria-label={`Wunsch löschen: ${r.text.slice(0, 60)}`} onClick={() => setRemove(r.id)}><X /></button>
          </li>
        ))}
      </ul>
      {remove && (
        <Confirm
          title="Wunsch löschen?" text="Der Text und die Fotos sind dann weg." action="Löschen" busy={busy} onClose={() => setRemove(undefined)}
          onConfirm={() => void run(async () => { await api("DELETE", `/student/requests/${remove}`); setRemove(undefined); await reload(); })}
        />
      )}
    </section>
  );
}

function Weeks({ home }: { home: StudentHome }) {
  const { activeWeeks: count, activeThisWeek } = home;
  return (
    <section className="k-weeks">
      <div>
        <h2 className="k-h2">{count ? plural(count, "aktive Woche", "aktive Wochen") : "Deine erste Woche wartet"}</h2>
        <p className="text-soft">{activeThisWeek ? "Diese Woche ist schon dabei." : "Schick einen Wunsch oder sortier eine Karte, dann zählt auch diese Woche."}</p>
      </div>
      <div aria-hidden className="k-ticks">
        {Array.from({ length: Math.min(count, 60) }, (_, i) => <i key={i} />)}
        {!activeThisWeek && <i data-open="" />}
      </div>
    </section>
  );
}

const X = () => <svg viewBox="0 0 16 16" className="icon" aria-hidden><path d="M4 4l8 8M12 4l-8 8" /></svg>;

function Exams({ home, reload }: Props) {
  const [adding, setAdding] = useState(false);
  const [remove, setRemove] = useState<string>();
  const { busy, run } = useAction();
  return (
    <Section title="Arbeiten und Tests" action={<button type="button" className="btn btn-quiet -mr-3" onClick={() => setAdding(true)}>Eintragen</button>}>
      {home.exams.length === 0 ? <p className="k-empty">Trag ein, wann du etwas schreibst. Dann üben wir rechtzeitig dafür.</p> : (
        <ul className="k-rows">
          {home.exams.map((e) => (
            <li key={e.id} className="k-row">
              <span className="k-leaf" aria-hidden><i>{monthOf(e.date)}</i><b>{Number(e.date.slice(8))}</b></span>
              <div className="min-w-0 flex-1">
                <p><strong>{home.subjects.find((s) => s.id === e.subjectId)?.name}</strong> {relativeDay(e.date, home.today)}</p>
                <p className="text-soft">{formatDay(e.date, home.today)}</p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {home.topics.filter((t) => e.topicIds.includes(t.id)).map((t) => <li key={t.id}><Marked title={t.title} rating={t.tutorRating} /></li>)}
                </ul>
              </div>
              <button type="button" className="k-x" aria-label={`Termin löschen: ${formatDay(e.date, home.today)}`} onClick={() => setRemove(e.id)}><X /></button>
            </li>
          ))}
        </ul>
      )}
      {adding && <ExamForm home={home} reload={reload} onClose={() => setAdding(false)} />}
      {remove && (
        <Confirm
          title="Termin löschen?" text="Er verschwindet auch aus der Vorbereitung für die nächste Stunde." action="Löschen" busy={busy} onClose={() => setRemove(undefined)}
          onConfirm={() => void run(async () => { await api("DELETE", `/student/exams/${remove}`); setRemove(undefined); await reload(); })}
        />
      )}
    </Section>
  );
}

function ExamForm({ home, reload, onClose }: Props & { onClose: () => void }) {
  const [subjectId, setSubjectId] = useState(home.subjects[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [topicIds, setTopicIds] = useState<string[]>([]);
  const { busy, run } = useAction();
  const topics = home.topics.filter((t) => t.subjectId === subjectId);
  return (
    <Modal title="Arbeit oder Test eintragen" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => { await api("POST", "/student/exams", { subjectId, date, topicIds }); onClose(); await reload(); }, "Termin eingetragen.");
        }}
      >
        {home.subjects.length > 1 && (
          <Field label="Fach">
            <select className="field" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicIds([]); }}>
              {home.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        )}
        <DateField label="Datum" value={date} onChange={setDate} today={home.today} min={home.today} />
        {topics.length > 0 && (
          <fieldset>
            <legend className="mb-1 font-semibold">Welche Themen kommen dran?</legend>
            {topics.map((t) => (
              <label key={t.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox" className="size-5 shrink-0 accent-accent" checked={topicIds.includes(t.id)}
                  onChange={(e) => setTopicIds((old) => (e.target.checked ? [...old, t.id] : old.filter((x) => x !== t.id)))}
                />
                <span className="[overflow-wrap:anywhere]"><Rich text={t.title} /></span>
              </label>
            ))}
          </fieldset>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-main" disabled={busy || !date}>Eintragen</button>
        </div>
      </form>
    </Modal>
  );
}
