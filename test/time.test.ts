import { expect, it } from "vitest";
import { addDays, berlinDay, berlinWeek, daysBetween } from "../src/shared/time";

const at = (iso: string) => Date.parse(iso);

it("switches days at midnight in Berlin, in winter and summer", () => {
  expect(berlinDay(at("2026-01-15T22:59:00Z"))).toBe("2026-01-15");
  expect(berlinDay(at("2026-01-15T23:00:00Z"))).toBe("2026-01-16");
  expect(berlinDay(at("2026-07-15T22:00:00Z"))).toBe("2026-07-16");
});

it("runs weeks from Monday to Sunday, across the clock change", () => {
  // Clocks go forward on Sunday 2026-03-29.
  expect(berlinWeek(at("2026-03-29T21:59:00Z"))).toBe("2026-W13");
  expect(berlinWeek(at("2026-03-29T22:00:00Z"))).toBe("2026-W14");
});

it("keeps one week together across New Year", () => {
  expect(berlinWeek(at("2026-12-31T12:00:00Z"))).toBe("2026-W53");
  expect(berlinWeek(at("2027-01-03T12:00:00Z"))).toBe("2026-W53");
  expect(berlinWeek(at("2027-01-04T12:00:00Z"))).toBe("2027-W01");
});

it("does calendar maths over the clock change", () => {
  expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
  expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
});
