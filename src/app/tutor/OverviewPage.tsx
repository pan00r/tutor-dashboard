import { useState } from "react";
import { Link } from "react-router";
import type { Access, Overview, OverviewStudent } from "../../shared/schemas";
import { api, useAction, useData } from "../ui/api";
import { formatDay, plural, relativeDay } from "../ui/format";
import { Field, Loading, Modal, Rich } from "../ui/kit";
import { AccessDialog, PaidSwitch } from "./parts";

export function OverviewPage() {
  const { data, error, reload } = useData<Overview>("/tutor/overview");
  const [adding, setAdding] = useState(false);
  const [access, setAccess] = useState<Access & { nickname: string }>();
  if (!data) return <Loading error={error?.message} retry={reload} />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title text-3xl">Übersicht</h1>
          {data.students.length > 0 && <p className="mt-1 text-soft">{summary(data.students)}</p>}
        </div>
        <button type="button" className="btn btn-main" onClick={() => setAdding(true)}>Schüler anlegen</button>
      </div>
      {data.students.length === 0 && (
        <p className="sheet p-6">Noch niemand da. Leg deinen ersten Schüler an, dann bekommst du Link und PIN zum Weitergeben.</p>
      )}
      <ul className="grid items-stretch gap-4 md:grid-cols-2">
        {data.students.map((s) => <StudentCard key={s.id} student={s} today={data.today} reload={reload} />)}
      </ul>
      {adding && <NewStudent onClose={() => setAdding(false)} onCreated={(a) => { setAdding(false); setAccess(a); void reload(); }} />}
      {access && <AccessDialog nickname={access.nickname} access={access} onClose={() => setAccess(undefined)} />}
    </>
  );
}

function summary(students: OverviewStudent[]) {
  const wishes = students.reduce((n, s) => n + s.openRequests, 0);
  const unpaid = students.reduce((n, s) => n + s.unpaidCount, 0);
  return [
    plural(students.length, "Schüler", "Schüler"),
    wishes ? plural(wishes, "Wunsch offen", "Wünsche offen") : "keine offenen Wünsche",
    unpaid ? plural(unpaid, "Stunde unbezahlt", "Stunden unbezahlt") : "alles bezahlt",
  ].join(" · ");
}

function StudentCard({ student: s, today, reload }: { student: OverviewStudent; today: string; reload: () => Promise<void> }) {
  const last = s.lastLesson;
  const olderUnpaid = s.unpaidCount - (last && !last.paid ? 1 : 0);
  return (
    <li data-theme={s.theme} className="sheet k-open flex min-w-0 flex-col p-5">
      <div className="flex items-center gap-3">
        <span className="avatar" aria-hidden>{s.nickname.slice(0, 1)}</span>
        <div className="min-w-0">
          <h2><Link to={`/schueler/${s.id}`} className="k-open-link title text-xl [overflow-wrap:anywhere]">{s.nickname}</Link></h2>
          <p className="text-soft [overflow-wrap:anywhere]">{s.subjects.join(", ")}</p>
        </div>
      </div>

      <div className="mt-4 rounded-[10px] bg-note px-4 py-3">
        <h3 className="text-sm font-medium text-soft">Nächste Stunde</h3>
        <p className="text-lg font-semibold">{s.nextLesson ? formatDay(s.nextLesson.date, today, s.nextLesson.time) : "Kein Termin"}</p>
      </div>

      {(s.openRequests > 0 || s.nextExam || s.overdueLessons.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {s.openRequests > 0 && <Link className="pill k-over" to={`/schueler/${s.id}`}>{plural(s.openRequests, "offener Wunsch", "offene Wünsche")}</Link>}
          {s.nextExam && <span className="pill">{s.nextExam.subject}-Arbeit {relativeDay(s.nextExam.date, today)}</span>}
          {s.overdueLessons.map((l) => (
            <Link key={l.id} className="pill k-over underline" to={`/schueler/${s.id}/stunde/${l.id}`}>Termin vom {formatDay(l.date, today)} nachtragen</Link>
          ))}
        </div>
      )}

      <div className="mt-4 min-w-0">
        <h3 className="text-sm font-medium text-soft">Letzte Stunde</h3>
        {last ? (
          <>
            <p>{formatDay(last.date, today)} <span className="text-soft">({relativeDay(last.date, today)})</span></p>
            <p className="line-clamp-2 text-soft [overflow-wrap:anywhere]"><Rich text={last.topics.join(", ") || last.summary || "Ohne Thema"} /></p>
            {olderUnpaid > 0 && <p>{plural(olderUnpaid, "ältere Stunde ist", "ältere Stunden sind")} noch unbezahlt</p>}
          </>
        ) : <p className="text-soft">Noch keine Stunde eingetragen</p>}
      </div>

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
          {last ? <span className="k-over"><PaidSwitch lessonId={last.id} paid={last.paid} reload={reload} /></span> : <span />}
          <Link to={`/schueler/${s.id}/stunde/neu`} className="btn btn-line k-over">Stunde eintragen</Link>
        </div>
      </div>
    </li>
  );
}

function NewStudent({ onClose, onCreated }: { onClose: () => void; onCreated: (a: Access & { nickname: string }) => void }) {
  const [nickname, setNickname] = useState("");
  const [subjects, setSubjects] = useState("");
  const { busy, run } = useAction();
  return (
    <Modal title="Schüler anlegen" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const list = subjects.split(",").map((s) => s.trim()).filter(Boolean);
          void run(async () => onCreated({ ...(await api<Access>("POST", "/tutor/students", { nickname, subjects: list })), nickname }));
        }}
      >
        <Field label="Spitzname" hint="Kein echter Name, damit hier niemand erkennbar ist."><input className="field" required maxLength={40} value={nickname} onChange={(e) => setNickname(e.target.value)} /></Field>
        <Field label="Fächer" hint="Mehrere mit Komma trennen, zum Beispiel Mathe, Physik."><input className="field" required value={subjects} onChange={(e) => setSubjects(e.target.value)} /></Field>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-line" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-main" disabled={busy}>Anlegen</button>
        </div>
      </form>
    </Modal>
  );
}
