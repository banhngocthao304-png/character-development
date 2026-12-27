import { describe, expect, test } from "bun:test";
import { activePeriodForDate, DEFAULT_SESSIONS_PER_PERIOD, periodForDate } from "./pt";

describe("active training cycle", () => {
  test("activates 28 December immediately on 27 December", () => {
    expect(activePeriodForDate("2026-12-27")).toEqual({
      startISO: "2026-12-28", endISO: "2027-01-27",
    });
  });

  test("continues automatically on each monthly 28th", () => {
    expect(activePeriodForDate("2027-01-27")).toEqual({
      startISO: "2026-12-28", endISO: "2027-01-27",
    });
    expect(activePeriodForDate("2027-01-28")).toEqual({
      startISO: "2027-01-28", endISO: "2027-02-27",
    });
  });

  test("preserves historical date-based periods", () => {
    expect(periodForDate("2026-12-27")).toEqual({
      startISO: "2026-11-28", endISO: "2026-12-27",
    });
  });

  test("keeps the twelve-session package", () => {
    expect(DEFAULT_SESSIONS_PER_PERIOD).toBe(12);
  });
});