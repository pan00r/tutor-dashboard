const berlin = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
});

const DAY = 86_400_000;
const asUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** Calendar day in Berlin as YYYY-MM-DD. */
export const berlinDay = (now: number = Date.now()) => berlin.format(now);

export const addDays = (day: string, n: number) => new Date(asUtc(day) + n * DAY).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) => Math.round((asUtc(to) - asUtc(from)) / DAY);

/** ISO week (Monday to Sunday) in Berlin, e.g. 2026-W53. */
export function berlinWeek(now: number = Date.now()): string {
  const day = berlinDay(now);
  const weekday = new Date(asUtc(day)).getUTCDay() || 7;
  const thursday = addDays(day, 4 - weekday);
  const year = thursday.slice(0, 4);
  const week = Math.floor(daysBetween(`${year}-01-01`, thursday) / 7) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}
