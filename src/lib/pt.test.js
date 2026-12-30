import { describe, expect, test } from "bun:test";
import { activePeriodForDate, DEFAULT_SESSIONS_PER_PERIOD, periodForDate, validatePeriodStartDay } from "./pt";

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

  test("accepts editable monthly start days and rejects invalid days", () => {
    expect(validatePeriodStartDay(1)).toBe(1);
    expect(validatePeriodStartDay(18)).toBe(18);
    expect(validatePeriodStartDay(28)).toBe(28);
    for (const value of [0, 29, 18.5, NaN]) {
      expect(() => validatePeriodStartDay(value)).toThrow();
    }
  });

  test("uses the edited start day for the current and subsequent cycles", () => {
    expect(activePeriodForDate("2026-12-30", 18)).toEqual({
      startISO: "2026-12-18", endISO: "2027-01-17",
    });
    expect(activePeriodForDate("2027-01-18", 18)).toEqual({
      startISO: "2027-01-18", endISO: "2027-02-17",
    });
  });
});