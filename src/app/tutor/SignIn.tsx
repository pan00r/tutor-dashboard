import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";
import { api, useAction } from "../ui/api";
import { Field } from "../ui/kit";

type Creation = Parameters<typeof startRegistration>[0]["optionsJSON"];
type Request = Parameters<typeof startAuthentication>[0]["optionsJSON"];

const cancelled = () => { throw new Error("Abgebrochen oder von diesem Gerät nicht unterstützt."); };

export async function createPasskey(setupCode?: string) {
  const optionsJSON = await api<Creation>("POST", "/auth/register/options", { setupCode });
  const response = await startRegistration({ optionsJSON }).catch(cancelled);
  return api<{ recoveryCodes: string[] }>("POST", "/auth/register/verify", { setupCode, response });
}

async function signIn() {
  const optionsJSON = await api<Request>("POST", "/auth/login/options", {});
  const response = await startAuthentication({ optionsJSON }).catch(cancelled);
  await api("POST", "/auth/login/verify", { response });
}

export function SignIn({ configured, onCodes, onDone }: { configured: boolean; onCodes: (codes: string[]) => void; onDone: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const { busy, run } = useAction();
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="sheet w-full max-w-md p-6">
        <h1 className="title mb-2 text-2xl">Nachhilfe</h1>
        {configured ? (
          <>
            <button type="button" className="btn btn-main mt-2 w-full" disabled={busy} onClick={() => void run(async () => { await signIn(); await onDone(); })}>Mit Passkey anmelden</button>
            <details className="mt-5">
              <summary className="text-soft">Passkey verloren?</summary>
              <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("POST", "/auth/recovery", { code }); await onDone(); }, "Lege jetzt gleich einen neuen Passkey an."); }}>
                <Field label="Wiederherstellungscode" hint="Jeder Code funktioniert nur einmal."><input className="field" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
                <button className="btn btn-line" disabled={busy || !code}>Mit Code anmelden</button>
              </form>
            </details>
          </>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => onCodes((await createPasskey(code)).recoveryCodes)); }}>
            <p>Richte zuerst deinen Zugang ein. Danach meldest du dich mit Touch ID oder Face ID an.</p>
            <Field label="Einrichtungscode" hint="Er steht in der Datei .dev.vars hinter SETUP_CODE."><input className="field" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
            <button className="btn btn-main w-full" disabled={busy || !code}>Passkey anlegen</button>
          </form>
        )}
      </div>
    </main>
  );
}

export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="sheet w-full max-w-md p-6">
        <h1 className="mb-2 title text-xl">Deine Wiederherstellungscodes</h1>
        <p>Bewahre sie sicher auf, zum Beispiel im Passwortmanager. Du brauchst sie, wenn dein Passkey weg ist. Sie werden nur jetzt angezeigt.</p>
        <ul className="my-4 rounded bg-desk p-4 text-lg tabular-nums">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <div className="flex flex-wrap gap-3">
          <CopyButton text={codes.join("\n")} label="Codes kopieren" />
          <button type="button" className="btn btn-main" onClick={onDone}>Codes sind gesichert</button>
        </div>
      </div>
    </main>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const { run } = useAction();
  return <button type="button" className="btn btn-line" onClick={() => void run(() => navigator.clipboard.writeText(text), "Kopiert.")}>{label}</button>;
}
