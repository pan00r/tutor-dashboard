import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { RATING_LABELS, type Access, type Rating, type Topic, type TutorStudent } from "../../shared/schemas";
import { nextLesson, openRequests, upcomingExams } from "../../shared/upcoming";
import { AddTopic } from "../student/Topics";
import { api, useAction, useData } from "../ui/api";
import { formatDay, relativeDay } from "../ui/format";
import { Confirm, Field, Loading, Marked, Modal, Photos, RatingPicker, Rich } from "../ui/kit";
import { AccessDialog, PaidSwitch } from "./parts";

type Props = { student: TutorStudent; reload: () => Promise<void> };

const TABS = [["vorbereitung", "Vorbereitung"], ["themen", "Themen"], ["stunden", "Stunden"], ["zugang", "Zugang"]] as const;

export function StudentPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useData<TutorStudent>(`/tutor/students/${id}`);
  if (!data) return <Loading error={error?.message} retry={reload} />;
  const tab = TABS.find(([key]) => key === params.get("tab"))?.[0] ?? "vorbereitung";
  return (
    <div data-theme={data.theme}>
      <Link to="/" className="inline-flex min-h-11 items-center text-soft underline-offset-4 hover:underline">← Übersicht</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="avatar" aria-hidden>{data.nickname.slice(0, 1)}</span>
          <div className="min-w-0">
            <h1 className="title text-3xl [overflow-wrap:anywhere]">{data.nickname}</h1>
            <p className="text-soft [overflow-wrap:anywhere]">{data.subjects.map((s) => s.name).join(", ")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to={`/schueler/${id}/stunde/neu?geplant`} className="btn btn-line">Termin planen</Link>
          <Link to={`/schueler/${id}/stunde/neu`} className="btn btn-main">Stunde eintragen</Link>
        </div>
      </div>
      <nav aria-label="Bereiche" className="seg mt-6 mb-6">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => setParams(key === "vorbereitung" ? {} : { tab: key }, { replace: true })}>{label}</button>
        ))}
      </nav>
      {tab === "vorbereitung" && <Prep student={data} />}
      {tab === "themen" && <TopicMap student={data} reload={reload} />}
      {tab === "stunden" && <History student={data} reload={reload} />}
      {tab === "zugang" && <Settings student={data} reload={reload} />}
    </div>
  );
}

function Prep({ student: s }: { student: TutorStudent }) {
  const next = nextLesson(s.lessons, s.today);
  const last = s.lessons.find((l) => l.status === "done");
  const open = openRequests(s.requests);
  const exams = upcomingExams(s.exams, s.today);
  // Wackelig for either side. The colour follows that, and the label says who thinks so.
  const shaky = s.topics.filter((t) => t.tutorRating === 1 || t.studentRating === 1);
  const subject = (id: string | null) => s.subjects.find((x) => x.id === id)?.name;
  return (
    <section>
      <h2 className="title text-xl">
        Nächste Stunde{next && <span className="font-normal">, {formatDay(next.date, s.today, next.time)}</span>}
      </h2>
      {/* Two independent stacks, so a short card leaves no hole beside a long one. */}
      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        <div className="min-w-0 space-y-4">
        <div className="sheet bg-note p-4">
          <h3 className="mb-1 font-semibold">Wünsche</h3>
          {open.length === 0 && <p className="text-soft">Gerade keine offenen Wünsche</p>}
          <ul className="space-y-4">
            {open.map((r) => (
              <li key={r.id}>
                {s.subjects.length > 1 && r.subjectId && <p className="text-soft">{subject(r.subjectId)}</p>}
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={r.text} /></p>
                <Photos ids={r.photoIds} base="/api/tutor/photos" />
              </li>
            ))}
          </ul>
        </div>
        {exams.length > 0 && (
          <div className="sheet p-4">
            <h3 className="mb-1 font-semibold">Arbeiten und Tests</h3>
            <ul className="space-y-3">
              {exams.map((e) => (
                <li key={e.id}>
                  <p><strong>{subject(e.subjectId)}</strong> {relativeDay(e.date, s.today)}, {formatDay(e.date, s.today)}</p>
                  <TopicList topics={s.topics.filter((t) => e.topicIds.includes(t.id))} />
                </li>
              ))}
            </ul>
          </div>
        )}
        </div>
        <div className="min-w-0 space-y-4">
        <div className="sheet p-4">
          <h3 className="mb-1 font-semibold">Letztes Mal</h3>
          {last ? (
            <>
              <p className="text-soft">{formatDay(last.date, s.today)}</p>
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={last.summary || s.topics.filter((t) => last.topicIds.includes(t.id)).map((t) => t.title).join(", ") || "Ohne Notiz"} /></p>
              {last.privateNotes && <p className="mt-2 border-l-2 border-rule pl-3 whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={last.privateNotes} /></p>}
            </>
          ) : <p className="text-soft">Das wird eure erste Stunde</p>}
        </div>
        {shaky.length > 0 && <div className="sheet p-4"><h3 className="mb-1 font-semibold">Noch wackelig</h3><ul className="space-y-1.5">{shaky.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-3"><Marked title={x.title} rating={1} />{x.tutorRating !== 1 && <span className="text-soft">sagt {s.nickname}</span>}</li>
        ))}</ul></div>}
        </div>
      </div>
    </section>
  );
}

const TopicList = ({ topics }: { topics: Topic[] }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1">{topics.map((t) => <li key={t.id}><Marked title={t.title} rating={t.tutorRating} /></li>)}</ul>
);

function TopicMap({ student: s, reload }: Props) {
  return (
    <section>
      <h2 className="sr-only">Themen</h2>
      <div className="space-y-6">
        {s.subjects.map((x) => (
          <div key={x.id}>
            <h3 className="mb-2 font-semibold [overflow-wrap:anywhere]">{x.name}</h3>
            <ul className="sheet divide-y divide-rule">
              {s.topics.filter((t) => t.subjectId === x.id).map((t) => <TopicRow key={t.id} topic={t} nickname={s.nickname} reload={reload} />)}
              <li className="p-4"><div className="max-w-md"><AddTopic subjectId={x.id} path={`/tutor/students/${s.id}/topics`} reload={reload} /></div></li>
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function TopicRow({ topic: t, nickname, reload }: { topic: Topic; nickname: string; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const { run } = useAction();
  const rate = (rating: Rating) => void run(async () => { await api("PATCH", `/tutor/topics/${t.id}`, { rating }); await reload(); });
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="min-w-0">
        <p className="text-lg font-semibold"><Marked title={t.title} rating={t.tutorRating} /></p>
        <p className="text-soft [overflow-wrap:anywhere]">{nickname} sagt: {t.studentRating ? RATING_LABELS[t.studentRating] : "noch offen"}</p>
      </div>
      <div className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <RatingPicker label={`Deine Einschätzung zu ${t.title}`} value={t.tutorRating} onChange={rate} />
      </div>
      <button type="button" className="btn btn-quiet col-start-2 row-start-1 -mr-2 sm:col-start-3" onClick={() => setEditing(true)} aria-label={`${t.title} bearbeiten`}>Bearbeiten</button>
      {editing && <EditTopic topic={t} reload={reload} onClose={() => setEditing(false)} />}
    </li>
  );
}

function EditTopic({ topic, reload, onClose }: { topic: Topic; reload: () => Promise<void>; onClose: () => void }) {
  const [title, setTitle] = useState(topic.title);
  const [removing, setRemoving] = useState(false);
  const { busy, run } = useAction();
  if (removing) {
    return (
      <Confirm
        title="Thema löschen?" text="Es verschwindet mit beiden Einschätzungen, auch aus vergangenen Stunden." action="Löschen" busy={busy} onClose={onClose}
        onConfirm={() => void run(async () => { await api("DELETE", `/tutor/topics/${topic.id}`); await reload(); })}
      />
    );
  }
  return (
    <Modal title="Thema bearbeiten" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("PATCH", `/tutor/topics/${topic.id}`, { title }); onClose(); await reload(); }); }}>
        <Field label="Name" hint="Formeln zwischen Dollarzeichen, zum Beispiel $x^2$."><input className="field" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-alert mr-auto" onClick={() => setRemoving(true)}>Löschen</button>
          <button type="button" className="btn btn-line" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-main" disabled={busy}>Speichern</button>
        </div>
      </form>
    </Modal>
  );
}

function History({ student: s, reload }: Props) {
  return (
    <section>
      <h2 className="sr-only">Stunden</h2>
      {s.lessons.length === 0 ? <p>Noch keine Stunde eingetragen.</p> : (
        <ul className="sheet divide-y divide-rule">
          {s.lessons.map((l) => (
            <li key={l.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-semibold">{formatDay(l.date, s.today, l.time)}{l.status === "planned" && <span className="font-normal text-soft"> (geplant)</span>}</p>
                <TopicList topics={s.topics.filter((t) => l.topicIds.includes(t.id))} />
                {l.summary && <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={l.summary} /></p>}
              </div>
              <div className="flex gap-2">
                <Link to={`/schueler/${s.id}/stunde/${l.id}`} className="btn btn-quiet">{l.status === "planned" ? "Öffnen" : "Bearbeiten"}</Link>
                {l.status === "done" && <PaidSwitch lessonId={l.id} paid={l.paid} reload={reload} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Settings({ student: s, reload }: Props) {
  const [ask, setAsk] = useState<"link" | "pin" | "delete">();
  const [access, setAccess] = useState<Access>();
  const [nickname, setNickname] = useState(s.nickname);
  const [subject, setSubject] = useState("");
  const { busy, run } = useAction();
  const navigate = useNavigate();
  const reset = (what: "link" | "pin") => void run(async () => {
    setAccess(await api<Access>("POST", `/tutor/students/${s.id}/access`, { what }));
    setAsk(undefined);
  });
  return (
    <section>
      <h2 className="mb-3 title text-xl">Zugang und Einstellungen</h2>
      <div className="sheet grid gap-x-8 gap-y-5 p-4 sm:p-5 md:grid-cols-2">
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("PATCH", `/tutor/students/${s.id}`, { nickname }); await reload(); }, "Gespeichert."); }}>
          <div className="min-w-0 flex-1"><Field label="Spitzname"><input className="field" required maxLength={40} value={nickname} onChange={(e) => setNickname(e.target.value)} /></Field></div>
          <button className="btn btn-line" disabled={busy || nickname === s.nickname}>Speichern</button>
        </form>
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("POST", `/tutor/students/${s.id}/subjects`, { name: subject }); setSubject(""); await reload(); }, "Fach hinzugefügt."); }}>
          <div className="min-w-0 flex-1"><Field label="Weiteres Fach"><input className="field" required maxLength={40} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field></div>
          <button className="btn btn-line" disabled={busy || !subject.trim()}>Hinzufügen</button>
        </form>
        <div className="flex flex-wrap gap-3 border-t border-rule pt-5 md:col-span-2">
          <button type="button" className="btn btn-line" onClick={() => setAsk("pin")}>Neue PIN</button>
          <button type="button" className="btn btn-line" onClick={() => setAsk("link")}>Neuer Link</button>
          <button type="button" className="btn btn-alert ml-auto" onClick={() => setAsk("delete")}>{s.nickname.length > 16 ? "Schüler" : s.nickname} löschen</button>
        </div>
      </div>
      {ask === "pin" && <Confirm title="Neue PIN erstellen?" text="Die alte PIN gilt dann nicht mehr und alle Geräte werden abgemeldet." action="Neue PIN erstellen" busy={busy} onClose={() => setAsk(undefined)} onConfirm={() => reset("pin")} />}
      {ask === "link" && <Confirm title="Neuen Link erstellen?" text="Der alte Link gilt dann nicht mehr und alle Geräte werden abgemeldet. Die PIN bleibt gleich." action="Neuen Link erstellen" busy={busy} onClose={() => setAsk(undefined)} onConfirm={() => reset("link")} />}
      {ask === "delete" && (
        <Confirm
          title={`${s.nickname} löschen?`} text="Alle Stunden, Themen, Wünsche und Fotos werden endgültig gelöscht. Das lässt sich nicht rückgängig machen." action="Endgültig löschen" busy={busy} onClose={() => setAsk(undefined)}
          onConfirm={() => void run(async () => { await api("DELETE", `/tutor/students/${s.id}`); await navigate("/"); }, "Gelöscht.")}
        />
      )}
      {access && <AccessDialog nickname={s.nickname} access={access} onClose={() => setAccess(undefined)} />}
    </section>
  );
}
