import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { type LessonInput, type Rating, sameTitle, type TutorLesson, type TutorStudent } from "../../shared/schemas";
import { toast } from "sonner";
import { api, useAction, useData } from "../ui/api";
import { Confirm, Field, Loading, Photos, RatingPicker, Rich } from "../ui/kit";
import { DateField, TimeField } from "../ui/pickers";

export function LessonPage() {
  const { id = "", lessonId = "neu" } = useParams();
  const [params] = useSearchParams();
  const { data, error, reload } = useData<TutorStudent>(`/tutor/students/${id}`);
  if (!data) return <Loading error={error?.message} retry={reload} />;
  const lesson = data.lessons.find((l) => l.id === lessonId);
  if (lessonId !== "neu" && !lesson) return <p>Diese Stunde gibt es nicht mehr. <Link className="underline" to={`/schueler/${id}`}>Zurück</Link></p>;
  return <LessonForm key={lessonId} student={data} lesson={lesson} plan={params.has("geplant")} />;
}

/** `picked` is a rating chosen here. Without one the row shows what the topic already has. */
type Row = { key: string; subjectId: string; title: string; picked: Rating | null };

function LessonForm({ student: s, lesson, plan }: { student: TutorStudent; lesson?: TutorLesson; plan: boolean }) {
  const back = `/schueler/${s.id}`;
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [removing, setRemoving] = useState(false);
  const blank = (): Row => ({ key: crypto.randomUUID(), subjectId: s.subjects[0]?.id ?? "", title: "", picked: null });

  const [date, setDate] = useState(lesson?.date ?? (plan ? "" : s.today));
  const [time, setTime] = useState(lesson?.time ?? "");
  // Opening a planned lesson on or after its day means you want to log it.
  const [done, setDone] = useState(lesson ? lesson.status === "done" || lesson.date <= s.today : !plan);
  const [summary, setSummary] = useState(lesson?.summary ?? "");
  const [privateNotes, setPrivateNotes] = useState(lesson?.privateNotes ?? "");
  const [paid, setPaid] = useState(lesson?.paid ?? false);
  const [requestIds, setRequestIds] = useState(s.requests.filter((r) => lesson && r.lessonId === lesson.id).map((r) => r.id));
  const [rows, setRows] = useState<Row[]>(() => {
    const old = s.topics.filter((t) => lesson?.topicIds.includes(t.id)).map((t) => ({ key: t.id, subjectId: t.subjectId, title: t.title, picked: null }));
    return old.length ? old : [blank()];
  });

  const known = (r: Row) => s.topics.find((t) => t.subjectId === r.subjectId && sameTitle(t.title, r.title));
  const change = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => {
    if (r.key !== key) return r;
    const next = { ...r, ...patch };
    // Switching to a known topic shows its own rating, not one picked for the previous name.
    return ("title" in patch || "subjectId" in patch) && known(next) ? { ...next, picked: null } : next;
  }));
  const requests = s.requests.filter((r) => !r.lessonId || r.lessonId === lesson?.id);

  function save() {
    if (!date) return void toast.error("Wähle zuerst einen Tag.");
    const fields = { date, time: time || null, summary, privateNotes };
    const named = rows.filter((r) => r.title.trim());
    const input: LessonInput = done
      ? { ...fields, status: "done", paid, requestIds, topics: named.map(({ subjectId, title, picked }) => ({ subjectId, title, rating: picked })) }
      : { ...fields, status: "planned", topics: named.map(({ subjectId, title }) => ({ subjectId, title })) };
    void run(async () => {
      await (lesson ? api("PUT", `/tutor/lessons/${lesson.id}`, input) : api("POST", `/tutor/students/${s.id}/lessons`, input));
      await navigate(back);
    }, done ? "Stunde gespeichert." : "Termin gespeichert.");
  }

  return (
    <form data-theme={s.theme} className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div>
        <Link to={back} className="text-soft underline [overflow-wrap:anywhere]">Zurück zu {s.nickname}</Link>
        <h1 className="mt-1 title text-2xl">{done ? "Stunde eintragen" : "Termin planen"}</h1>
      </div>

      <fieldset>
        <legend className="sr-only">Art</legend>
        <div className="seg">
          {([[true, "Hat stattgefunden"], [false, "Ist geplant"]] as const).map(([value, label]) => (
            <label key={label}>
              <input type="radio" name="status" className="sr-only" checked={done === value} onChange={() => setDone(value)} />{label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-8">
      <div className="min-w-0 space-y-6">
      <div className="max-w-sm space-y-4">
        <DateField label="Datum" value={date} onChange={setDate} today={s.today} />
        <TimeField label="Uhrzeit (freiwillig)" value={time} onChange={setTime} />
      </div>

      <section>
        <h2 className="mb-2 title text-lg">Themen</h2>
        <ul className="space-y-3">
          {rows.map((r, i) => (
            <li key={r.key} className="sheet space-y-3 p-4">
              <div className="flex flex-wrap gap-2">
                {s.subjects.length > 1 && (
                  <select aria-label={`Fach für Thema ${i + 1}`} className="field w-auto max-w-full" value={r.subjectId} onChange={(e) => change(r.key, { subjectId: e.target.value })}>
                    {s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                )}
                <input
                  aria-label={`Thema ${i + 1}`} placeholder="Thema wählen oder neu eintippen" className="field min-w-0 flex-1 basis-52" maxLength={120}
                  list={`topics-${r.subjectId}`} value={r.title} onChange={(e) => change(r.key, { title: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {done ? <RatingPicker label={`Einschätzung für Thema ${i + 1}`} value={r.picked ?? known(r)?.tutorRating ?? null} onChange={(picked) => change(r.key, { picked })} /> : <span />}
                {rows.length > 1 && <button type="button" className="btn btn-quiet" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}>Entfernen</button>}
              </div>
            </li>
          ))}
        </ul>
        {s.subjects.map((x) => (
          <datalist key={x.id} id={`topics-${x.id}`}>{s.topics.filter((t) => t.subjectId === x.id).map((t) => <option key={t.id} value={t.title} />)}</datalist>
        ))}
        {rows.length < 20 && <button type="button" className="btn btn-line mt-3" onClick={() => setRows((all) => [...all, blank()])}>Weiteres Thema</button>}
      </section>

      {done && requests.length > 0 && (
        <fieldset>
          <legend className="mb-2 title text-lg">Welche Wünsche habt ihr geschafft?</legend>
          <div className="sheet divide-y divide-rule">
            {requests.map((r) => (
              <div key={r.id} className="p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox" className="mt-1 size-5 shrink-0 accent-accent" checked={requestIds.includes(r.id)}
                    onChange={(e) => setRequestIds((all) => (e.target.checked ? [...all, r.id] : all.filter((x) => x !== r.id)))}
                  />
                  <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={r.text} /></span>
                </label>
                <Photos ids={r.photoIds} base="/api/tutor/photos" />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      </div>
      <div className="min-w-0 space-y-6">
      {done && (
        <Field label="Zusammenfassung" hint={`${s.nickname} kann das lesen. Formeln zwischen Dollarzeichen, zum Beispiel $x^2$.`}>
          <textarea className="field min-h-28" maxLength={4000} value={summary} onChange={(e) => setSummary(e.target.value)} />
        </Field>
      )}
      <Field label="Private Notizen" hint="Nur du siehst das."><textarea className="field min-h-24" maxLength={4000} value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} /></Field>
      {done && (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-accent" checked={paid} onChange={(e) => setPaid(e.target.checked)} />Schon bezahlt
        </label>
      )}

      </div>
      </div>

      <div className="actionbar flex flex-wrap gap-3">
        <button className="btn btn-main" disabled={busy}>{done ? "Stunde speichern" : "Termin speichern"}</button>
        <Link to={back} className="btn btn-line">Abbrechen</Link>
        {lesson && <button type="button" className="btn btn-alert ml-auto" onClick={() => setRemoving(true)}>Löschen</button>}
      </div>
      {removing && lesson && (
        <Confirm
          title="Wirklich löschen?" text="Die Notizen sind dann weg. Erledigte Wünsche werden wieder offen." action="Löschen" busy={busy} onClose={() => setRemoving(false)}
          onConfirm={() => void run(async () => { await api("DELETE", `/tutor/lessons/${lesson.id}`); await navigate(back); }, "Gelöscht.")}
        />
      )}
    </form>
  );
}
