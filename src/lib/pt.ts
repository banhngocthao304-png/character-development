import { addMonths, parseISODate, toISODate, todayISO } from "./dates";

export const DEFAULT_PERIOD_START_DAY = 28;
export const DEFAULT_SESSIONS_PER_PERIOD = 12;
const FIRST_ACTIVE_CYCLE_START = "2026-12-28";

export type PtPeriod = { startISO: string; endISO: string };

export function validatePeriodStartDay(value: number): number {
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    throw new Error("Choose a whole day from 1 to 31.");
  }
  return value;
}

/**
 * PT periods recur monthly; missing start days use the month's last day.
 * The period containing `dateISO` is returned. Works across month and year boundaries.
 */
export function periodForDate(dateISO: string, startDay = DEFAULT_PERIOD_START_DAY): PtPeriod {
  const d = parseISODate(dateISO);
  validatePeriodStartDay(startDay);
  const monthlyStart = (year: number, month: number) =>
    new Date(year, month, Math.min(startDay, new Date(year, month + 1, 0).getDate()));
  const thisMonth = monthlyStart(d.getFullYear(), d.getMonth());
  const anchor = d >= thisMonth ? thisMonth : monthlyStart(d.getFullYear(), d.getMonth() - 1);
  const end = monthlyStart(anchor.getFullYear(), anchor.getMonth() + 1);
  end.setDate(end.getDate() - 1);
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
  const month = parseISODate(addMonths(period.startISO, months));
  const day = Math.min(startDay, new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate());
  month.setDate(day);
  return periodForDate(toISODate(month), startDay);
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
