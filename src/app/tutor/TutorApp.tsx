import { useState } from "react";
import { Link, Route, Routes } from "react-router";
import { api, useAction, useData } from "../ui/api";
import { Loading } from "../ui/kit";
import { ModeSwitch } from "../ui/mode";
import { createPasskey, RecoveryCodes, SignIn } from "./SignIn";
import { LessonPage } from "./LessonPage";
import { OverviewPage } from "./OverviewPage";
import { StudentPage } from "./StudentPage";

export default function TutorApp() {
  const { data, error, reload } = useData<{ signedIn: boolean; configured: boolean }>("/auth/status");
  const [codes, setCodes] = useState<string[]>([]);
  const { run } = useAction();
  if (!data) return <Loading error={error?.message} retry={reload} />;
  if (codes.length) return <RecoveryCodes codes={codes} onDone={() => { setCodes([]); void reload(); }} />;
  if (!data.signedIn) return <SignIn configured={data.configured} onCodes={setCodes} onDone={reload} />;
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 border-b border-rule py-3">
        <Link to="/" className="title text-lg">Nachhilfe</Link>
        <div className="flex flex-wrap max-sm:-mx-2">
          <button type="button" className="btn btn-quiet max-sm:px-2" onClick={() => void run(() => createPasskey(), "Passkey angelegt.")}>Weiterer Passkey</button>
          <button type="button" className="btn btn-quiet max-sm:px-2" onClick={() => void run(async () => { await api("POST", "/auth/logout"); await reload(); })}>Abmelden</button>
          <ModeSwitch />
        </div>
      </header>
      <main className="flex-1 pt-7 pb-16">
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="schueler/:id" element={<StudentPage />} />
          <Route path="schueler/:id/stunde/:lessonId" element={<LessonPage />} />
          <Route path="*" element={<p>Diese Seite gibt es nicht. <Link className="underline" to="/">Zur Übersicht</Link></p>} />
        </Routes>
      </main>
    </div>
  );
}
