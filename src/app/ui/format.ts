import { daysBetween } from "../../shared/time";

const long = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
const withYear = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function formatDay(day: string, today: string, time?: string | null) {
  const date = new Date(`${day}T00:00:00Z`);
  const near = Math.abs(daysBetween(today, day)) < 200;
  return (near ? long : withYear).format(date) + (time ? `, ${time} Uhr` : "");
}

const month = new Intl.DateTimeFormat("de-DE", { month: "short", timeZone: "UTC" });
export const monthOf = (day: string) => month.format(new Date(`${day}T00:00:00Z`)).replace(".", "");

export function relativeDay(day: string, today: string) {
  const n = daysBetween(today, day);
  if (n === 0) return "heute";
  if (n === 1) return "morgen";
  if (n === -1) return "gestern";
  return n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
