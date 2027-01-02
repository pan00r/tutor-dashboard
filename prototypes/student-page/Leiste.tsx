// PROTOTYPE, variant 3: lists by subject, and the compartments stay at the bottom edge on every page.
import { useState } from "react";
import { RATING_LABELS, type Subject, type Topic } from "../../src/shared/schemas";
import { Rich } from "../../src/app/ui/kit";
import { useBoard } from "./drag";
import { RATINGS, useProto, type Proto } from "./model";
import { Arrows, Exams, Hint, Pair, Section, Shell, Tray, Tutor, useAdd, Weeks, Wish } from "./parts";

const TABS = [["start", "Start"], ["themen", "Themen"], ["stunden", "Stunden"]] as const;
const SHOWN = 4;

export function Leiste() {
  const p = useProto();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("start");
  const board = useBoard(p);
  const { home, queue } = p;
  return (
    <div ref={board.root}>
      <Shell p={p} tabs={TABS} tab={tab} onTab={setTab}>
        {tab === "start" ? (
          <div className="p-stack" data-asking>
            <Pair>
              <Section head="Wie sicher bist du gerade?" aside={queue.length > SHOWN && <p className="text-soft">{SHOWN} von {queue.length}</p>}>
                {queue.length ? (
                  <>
                    <ul className="p-rows">{queue.slice(0, SHOWN).map((t) => <li key={t.id} className="k-card" {...board.card(t, true)}><span className="p-subject">{home.subjects.find((s) => s.id === t.subjectId)?.name}</span><p><Rich text={t.title} /></p><Tutor topic={t} /></li>)}</ul>
                    <Hint mouse="Zieh eine Karte nach unten in ein Fach." touch="Halt eine Karte kurz fest und zieh sie nach unten in ein Fach." />
                  </>
                ) : (
                  <div className="p-blank">
                    <p>{home.topics.length ? "Alle Karten sind einsortiert." : "Noch keine Karten. Leg ein Thema an, das ihr übt."}</p>
                    <button type="button" data-rest className="btn btn-quiet -ml-3" onClick={() => { setTab("themen"); scrollTo(0, 0); }}>{home.topics.length ? "Themen ansehen" : "Thema anlegen"}</button>
                  </div>
                )}
              </Section>
              <Wish p={p} />
            </Pair>
            <Pair><Exams p={p} /><Section head="Deine Wochen"><Weeks p={p} /></Section></Pair>
          </div>
        ) : (
          <>
            <div className="p-subjects">{home.subjects.map((s) => <SubjectList key={s.id} p={p} subject={s} board={board} />)}</div>
            {home.topics.length > 0 && <Hint mouse="Zieh eine Karte nach unten in ein Fach." touch="Halt eine Karte kurz fest und zieh sie nach unten in ein Fach." />}
          </>
        )}
      </Shell>
      {tab !== "stunden" && <div className="p-rail"><div>{RATINGS.map((r) => <Tray key={r} rating={r} count={home.topics.filter((t) => t.studentRating === r).length} />)}</div></div>}
    </div>
  );
}

function SubjectList({ p, subject, board }: { p: Proto; subject: Subject; board: ReturnType<typeof useBoard> }) {
  const add = useAdd(p, subject.id);
  const topics = p.home.topics.filter((t) => t.subjectId === subject.id).sort((a, b) => (a.studentRating ?? 0) - (b.studentRating ?? 0));
  return (
    <section className="p-sec">
      <div className="p-head"><h2 className="k-h2">{subject.name}</h2></div>
      <div className="p-body">
        <ul className="p-rows">{topics.map((t) => <Row key={t.id} topic={t} board={board} />)}</ul>
        <form className="p-line" onSubmit={add.submit}>
          <input aria-label={`Neues Thema in ${subject.name}`} placeholder="Neues Thema" className="field" {...add.input} />
          <button className="btn btn-line" disabled={add.empty}>Hinzufügen</button>
        </form>
      </div>
    </section>
  );
}

function Row({ topic: t, board }: { topic: Topic; board: ReturnType<typeof useBoard> }) {
  const mine = t.studentRating;
  return (
    <li className="k-card p-row" data-rating={mine ?? undefined} {...board.card(t)}>
      <p><Rich text={t.title} /></p>
      {mine ? <div className="k-foot"><div><b>{RATING_LABELS[mine]}</b><Tutor topic={t} /></div><Arrows topic={t} onStep={board.step} /></div> : <Tutor topic={t} />}
    </li>
  );
}
