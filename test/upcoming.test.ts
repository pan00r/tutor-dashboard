import { describe, expect, it } from "vitest";
import { nextLesson, openRequests, upcomingExams } from "../src/shared/upcoming";

const planned = (date: string, time: string | null) => ({ date, time, status: "planned" as const });

describe("upcoming", () => {
  it("picks the earliest planned lesson from today, an untimed one after the timed ones of its day", () => {
    const list = [planned("2026-03-02", null), planned("2026-03-05", "09:00"), planned("2026-03-02", "15:00"), planned("2026-02-01", "08:00")];
    expect(nextLesson(list, "2026-03-01")).toEqual(planned("2026-03-02", "15:00"));
    expect(nextLesson([{ date: "2026-03-02", time: null, status: "done" }], "2026-03-01")).toBeUndefined();
  });

  it("keeps exams from today on and requests no lesson has covered", () => {
    expect(upcomingExams([{ date: "2026-02-28" }, { date: "2026-03-01" }], "2026-03-01")).toEqual([{ date: "2026-03-01" }]);
    expect(openRequests([{ lessonId: null }, { lessonId: "x" }])).toEqual([{ lessonId: null }]);
  });
});
