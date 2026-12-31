import type { StudentHome } from "../../shared/schemas";
import { formatDay, relativeDay } from "../ui/format";
import { Marked, Photos, Rich } from "../ui/kit";

export function Lessons({ home }: { home: StudentHome }) {
  if (!home.lessons.length) return <p className="k-empty-page">Nach deiner ersten Stunde kannst du hier nachlesen, was ihr gemacht habt.</p>;
  return (
    <ul className="k-lessons">
      {home.lessons.map((l) => {
        const wishes = home.requests.filter((r) => r.lessonId === l.id);
        return (
          <li key={l.id}>
            <div className="k-when"><h2>{formatDay(l.date, home.today)}</h2><p>{relativeDay(l.date, home.today)}</p></div>
            <div className="sheet min-w-0 p-5">
            <ul className="flex flex-wrap gap-1.5">
              {home.topics.filter((t) => l.topicIds.includes(t.id)).map((t) => <li key={t.id}><Marked title={t.title} rating={t.tutorRating} /></li>)}
            </ul>
            {l.summary && <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]"><Rich text={l.summary} /></p>}
            {wishes.length > 0 && (
              <div className="mt-4 rounded-lg bg-note p-4">
                <p className="font-semibold">Dein Wunsch</p>
                {wishes.map((r) => (
                  <div key={r.id}><p className="[overflow-wrap:anywhere]"><Rich text={r.text} /></p><Photos ids={r.photoIds} base="/api/student/photos" /></div>
                ))}
              </div>
            )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
