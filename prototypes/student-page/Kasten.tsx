// PROTOTYPE, variant 2: the whole box at once. Start and Themen are one page, new cards are its first column.
import { useState } from "react";
import { RATING_LABELS, type Topic } from "../../src/shared/schemas";
import { Rich } from "../../src/app/ui/kit";
import { useBoard } from "./drag";
import { RATINGS, useProto, type Proto } from "./model";
import { Arrows, Dock, Exams, Hint, Pair, Shell, Tutor, useAdd, Weeks, Wish } from "./parts";

const TABS = [["start", "Kartei"], ["stunden", "Stunden"]] as const;

export function Kasten() {
  const p = useProto();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("start");
  return (
    <Shell p={p} tabs={TABS} tab={tab} onTab={setTab}>
      <div className="p-stack">
        <Board p={p} />
        <Pair><Wish p={p} /><Exams p={p} /></Pair>
        <Weeks p={p} />
      </div>
    </Shell>
  );
}

function Board({ p }: { p: Proto }) {
  const [only, setOnly] = useState<string>();
  const { root, card, step } = useBoard(p);
  const { subjects } = p.home;
  const many = subjects.length > 1;
  const topics = p.home.topics.filter((t) => !only || t.subjectId === only);
  const fresh = topics.filter((t) => t.studentRating === null);
  const label = (t: Topic) => many && !only && <span className="p-subject">{subjects.find((s) => s.id === t.subjectId)?.name}</span>;
  return (
    <div ref={root}>
      <div className="p-head">
        <h2 className="k-h2">Wie sicher bist du gerade?</h2>
        {many && (
          <div role="group" aria-label="Fach" className="flex flex-wrap gap-2">
            <button type="button" className="k-chip" aria-pressed={!only} onClick={() => setOnly(undefined)}>Alle</button>
            {subjects.map((s) => <button key={s.id} type="button" className="k-chip" aria-pressed={s.id === only} onClick={() => setOnly(s.id)}>{s.name}</button>)}
          </div>
        )}
      </div>
      {fresh.length > 0 && <div className="p-above"><Hint mouse="Zieh eine neue Karte nach rechts in ein Fach." touch="Zieh eine neue Karte zur Seite und dann in ein Fach." /></div>}
      <div className="k-box p-board">
        <section className="p-new">
          <h3>Neu <span>{fresh.length}</span></h3>
          <ul>
            {fresh.map((t) => <li key={t.id} className="k-card" {...card(t)}>{label(t)}<p><Rich text={t.title} /></p><Tutor topic={t} /></li>)}
            {!fresh.length && <li className="k-none">{topics.length ? "Alles einsortiert" : "Schreib dein erstes Thema auf"}</li>}
          </ul>
          <AddAtFoot key={only ?? "all"} p={p} only={only} />
        </section>
        {RATINGS.map((r) => {
          const here = topics.filter((t) => t.studentRating === r);
          return (
            <section key={r} data-rating={r} data-slot>
              <h3>{RATING_LABELS[r]} <span>{here.length}</span></h3>
              <ul>
                {here.map((t) => <li key={t.id} className="k-card" {...card(t)}>{label(t)}<p><Rich text={t.title} /></p><div className="k-foot"><Tutor topic={t} /><Arrows topic={t} onStep={step} /></div></li>)}
                {!here.length && <li className="k-none">Noch keine Karte</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <Dock />
    </div>
  );
}

function AddAtFoot({ p, only }: { p: Proto; only?: string }) {
  const [picked, setPicked] = useState(only ?? p.home.subjects[0]!.id);
  const add = useAdd(p, picked);
  return (
    <form className="p-foot" onSubmit={add.submit}>
      <input aria-label="Neues Thema" placeholder="Neues Thema" className="field" {...add.input} />
      {!only && p.home.subjects.length > 1 && (
        <select aria-label="Fach für das neue Thema" className="field" value={picked} onChange={(e) => setPicked(e.target.value)}>{p.home.subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      )}
      <button className="btn btn-line" disabled={add.empty}>Hinzufügen</button>
    </form>
  );
}
