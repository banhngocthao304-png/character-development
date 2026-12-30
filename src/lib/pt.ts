import { addMonths, parseISODate, toISODate, todayISO } from "./dates";

export const DEFAULT_PERIOD_START_DAY = 28;
export const DEFAULT_SESSIONS_PER_PERIOD = 12;
const FIRST_ACTIVE_CYCLE_START = "2026-12-28";

export type PtPeriod = { startISO: string; endISO: string };

export function validatePeriodStartDay(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 28) {
    throw new Error("Choose a whole day from 1 to 28.");
  }
  return value;
}

/**
 * PT periods recur automatically: startDay of a month → (startDay - 1) of the next month.
 * The period containing `dateISO` is returned. Works across month and year boundaries.
 */
export function periodForDate(dateISO: string, startDay = DEFAULT_PERIOD_START_DAY): PtPeriod {
  const d = parseISODate(dateISO);
  const anchor =
    d.getDate() >= startDay
      ? new Date(d.getFullYear(), d.getMonth(), startDay)
      : new Date(d.getFullYear(), d.getMonth() - 1, startDay);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, startDay - 1);
  return { startISO: toISODate(anchor), endISO: toISODate(end) };
}

export function activePeriodForDate(dateISO: string, startDay = DEFAULT_PERIOD_START_DAY): PtPeriod {
  // Activate the requested December cycle early without changing actual calendar dates.
  const cycleDate = startDay === 28 && dateISO < FIRST_ACTIVE_CYCLE_START
    ? FIRST_ACTIVE_CYCLE_START
    : dateISO;
  return periodForDate(cycleDate, startDay);
}

export function currentPeriod(startDay = DEFAULT_PERIOD_START_DAY): PtPeriod {
  return activePeriodForDate(todayISO(), startDay);
}

export function shiftPeriod(period: PtPeriod, months: number, startDay: number): PtPeriod {
  return periodForDate(addMonths(period.startISO, months), startDay);
}

export const SESSION_TYPES = [
  "Lower Body",
  "Upper Body",
  "Glutes",
  "Full Body",
  "Cardio",
  "Mobility",
  "Other",
];
