import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import type { StudentHome, Theme } from "../../shared/schemas";
import { api, messageOf, useAction, useData } from "../ui/api";
import { formatDay, relativeDay } from "../ui/format";
import { Loading } from "../ui/kit";
import { Celebration } from "./Celebration";
import { Lessons } from "./Lessons";
import { Look } from "./Look";
import { Start } from "./Start";
import { useRatings } from "./ratings";
import { Topics } from "./Topics";
import "./kartei.css";

const TOKEN = "nachhilfe-link";

/** The link's secret sits behind the #, so it never reaches a server log. */
function readToken() {
  const fromLink = window.location.hash.slice(1);
  if (fromLink) localStorage.setItem(TOKEN, fromLink);
  return fromLink || localStorage.getItem(TOKEN) || "";
}

export default function StudentApp() {
  const [token] = useState(readToken);
  const { data, error, reload } = useData<StudentHome>("/student/home");
  if (error?.status === 401) return <PinEntry token={token} onDone={reload} />;
  if (!data) return <Loading error={error?.message} retry={reload} />;
  return <Notebook home={data} reload={reload} />;
}

function PinEntry({ token, onDone }: { token: string; onDone: () => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("POST", "/student/login", { token, pin: value });
      await onDone();
    } catch (e) {
      setError(messageOf(e));
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="sheet w-full max-w-sm p-6">
        <h1 className="title mb-2 text-3xl">Deine Kartei</h1>
        {token ? (
          <form onSubmit={(e) => { e.preventDefault(); void submit(pin); }}>
            <label htmlFor="pin" className="block">Gib deine 6-stellige PIN ein.</label>
            <div className="k-pin" data-wrong={error && !pin ? "" : undefined}>
            <input
              id="pin" inputMode="numeric" autoComplete="one-time-code"
              maxLength={6} value={pin} autoFocus aria-describedby="pin-error"
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                setPin(next);
                if (next.length === 6) void submit(next);
              }}
            />
            {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden data-next={i === Math.min(pin.length, 5) ? "" : undefined}>{pin[i] && <b>{pin[i]}</b>}</span>)}
            </div>
            <p id="pin-error" role="alert" className="min-h-12 pt-2 text-alert">{error}</p>
            <button className="btn btn-main w-full" disabled={busy || pin.length < 6}>Kartei öffnen</button>
            <p className="mt-3 text-base text-soft">Danach bleibst du auf diesem Gerät 30 Tage angemeldet.</p>
          </form>
        ) : (
          <p>Öffne den persönlichen Link, den du bekommen hast. Dann kannst du hier deine PIN eingeben.</p>
        )}
      </div>
    </main>
  );
}

const TABS = [["start", "Start"], ["themen", "Themen"], ["stunden", "Stunden"]] as const;
export type Tab = (typeof TABS)[number][0];

function Notebook({ home, reload }: { home: StudentHome; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("start");
  const { run } = useAction();
  const ratings = useRatings(home, reload);
  const [theme, setTheme] = useState(home.theme);
  const [styling, setStyling] = useState(false);
  // On <html>, so dialogs and messages take the colour too.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => { delete document.documentElement.dataset.theme; };
  }, [theme]);
  const next = home.nextLesson;
  const paint = async (to: Theme) => {
    const old = theme;
    setTheme(to);
    try {
      await api("PATCH", "/student/theme", { theme: to });
    } catch (e) {
      setTheme((now) => (now === to ? old : now));
      toast.error(messageOf(e));
    }
  };
  const go = (to: Tab) => { setTab(to); window.scrollTo(0, 0); };
  return (
    <div className="k-shell">
      <header className="k-hello">
        <div className="flex items-center gap-4">
          <span className="avatar max-sm:hidden" aria-hidden>{home.nickname.slice(0, 1)}</span>
          <div className="min-w-0">
            <h1>Hallo {home.nickname}</h1>
            <p>{next ? <>Wir sehen uns <strong>{relativeDay(next.date, home.today)}</strong> · {formatDay(next.date, home.today, next.time)}</> : "Deine nächste Stunde steht noch nicht fest."}</p>
          </div>
        </div>
        <div className="flex shrink-0">
          <button type="button" className="btn btn-quiet" onClick={() => setStyling(true)}><i aria-hidden className="size-4 rounded-full bg-accent" />Aussehen</button>
          <button type="button" className="btn btn-quiet" onClick={() => void run(async () => { await api("POST", "/student/logout"); await reload(); })}>Abmelden</button>
        </div>
      </header>
      <nav aria-label="Bereiche" className="k-tabs seg">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => go(key)}>{label}</button>
        ))}
      </nav>
      <main className="k-main">
        <div key={tab} className="k-view">
          {tab === "start" && <Start home={home} reload={reload} ratings={ratings} onTopics={() => go("themen")} />}
          {tab === "themen" && <Topics home={home} reload={reload} ratings={ratings} />}
          {tab === "stunden" && <Lessons home={home} />}
        </div>
      </main>
      {styling && <Look theme={theme} onTheme={(t) => void paint(t)} onClose={() => setStyling(false)} />}
      {home.celebrations.length > 0 && <Celebration home={home} reload={reload} />}
    </div>
  );
}
