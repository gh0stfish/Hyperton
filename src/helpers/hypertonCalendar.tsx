/**
 * The Hyperton Calendar.
 *
 * 5 days per week, 4 weeks per month, 4 months per year -> 20-day months, 80-day years.
 * Every month starts on Solen and ends on Nyxen. No leap years, no extra days.
 *
 * The game stores time as a single absolute `day` counter (day 1 = Solen, 1 Firstlight, Year 1).
 * Everything in this file is a pure derivation of that counter, so nothing else in the game
 * needs to know about weeks, months or years -- they just call these helpers.
 */

export const DAYS_PER_WEEK = 5;
export const WEEKS_PER_MONTH = 4;
export const MONTHS_PER_YEAR = 4;
export const DAYS_PER_MONTH = DAYS_PER_WEEK * WEEKS_PER_MONTH; // 20
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR; // 80
export const HOURS_PER_DAY = 24;

export const WEEKDAYS = [
  { name: "Solen", short: "Sol" },
  { name: "Veyra", short: "Vey" },
  { name: "Keld", short: "Kel" },
  { name: "Orin", short: "Ori" },
  { name: "Nyxen", short: "Nyx" },
] as const;

export const MONTHS = ["Firstlight", "Highmark", "Duskwell", "Lastcall"] as const;

export interface HypertonDate {
  /** Absolute day counter (>= 1). */
  day: number;
  /** 1-based year. */
  year: number;
  /** 0-3 */
  monthIndex: number;
  month: string;
  /** 1-20 */
  dayOfMonth: number;
  /** 0-4 (0 = Solen) */
  weekdayIndex: number;
  weekday: string;
  weekdayShort: string;
  /** 1-4 */
  weekOfMonth: number;
  /** 1-80 */
  dayOfYear: number;
}

export function dateFromDay(rawDay: number): HypertonDate {
  const day = Math.max(1, Math.floor(Number.isFinite(rawDay) ? rawDay : 1));
  const zero = day - 1;
  const year = Math.floor(zero / DAYS_PER_YEAR) + 1;
  const dayOfYearZero = zero % DAYS_PER_YEAR;
  const monthIndex = Math.floor(dayOfYearZero / DAYS_PER_MONTH);
  const dayOfMonthZero = dayOfYearZero % DAYS_PER_MONTH;
  const weekdayIndex = dayOfMonthZero % DAYS_PER_WEEK; // months always start on Solen
  return {
    day,
    year,
    monthIndex,
    month: MONTHS[monthIndex],
    dayOfMonth: dayOfMonthZero + 1,
    weekdayIndex,
    weekday: WEEKDAYS[weekdayIndex].name,
    weekdayShort: WEEKDAYS[weekdayIndex].short,
    weekOfMonth: Math.floor(dayOfMonthZero / DAYS_PER_WEEK) + 1,
    dayOfYear: dayOfYearZero + 1,
  };
}

export function dayFromDate(year: number, monthIndex: number, dayOfMonth: number): number {
  const y = Math.max(1, Math.floor(year));
  const m = Math.min(MONTHS_PER_YEAR - 1, Math.max(0, Math.floor(monthIndex)));
  const d = Math.min(DAYS_PER_MONTH, Math.max(1, Math.floor(dayOfMonth)));
  return (y - 1) * DAYS_PER_YEAR + m * DAYS_PER_MONTH + d;
}

/** "Solen, 1 Firstlight, Year 1" */
export function formatDate(day: number): string {
  const d = dateFromDay(day);
  return `${d.weekday}, ${d.dayOfMonth} ${d.month}, Year ${d.year}`;
}

/** "1 Firstlight, Year 1" */
export function formatDateShort(day: number): string {
  const d = dateFromDay(day);
  return `${d.dayOfMonth} ${d.month}, Year ${d.year}`;
}

/** "Sol 1 Firstlight" - compact HUD label */
export function formatDateHud(day: number): string {
  const d = dateFromDay(day);
  return `${d.weekdayShort} ${d.dayOfMonth} ${d.month}`;
}

/** Absolute, 1-based week number since Year 1 began (a week is 5 days). */
export function weekNumber(day: number): number {
  return Math.floor((Math.max(1, Math.floor(day)) - 1) / DAYS_PER_WEEK) + 1;
}

/** True on Solen - the first day of every week (and every month). */
export function isWeekStart(day: number): boolean {
  return (Math.max(1, Math.floor(day)) - 1) % DAYS_PER_WEEK === 0;
}

export function isMonthStart(day: number): boolean {
  return (Math.max(1, Math.floor(day)) - 1) % DAYS_PER_MONTH === 0;
}

export function isYearStart(day: number): boolean {
  return (Math.max(1, Math.floor(day)) - 1) % DAYS_PER_YEAR === 0;
}

/* ------------------------------------------------------------------ */
/* Calendar entries (birthdays today; anything dated tomorrow)         */
/* ------------------------------------------------------------------ */

/** Hyperton's public holidays. Activities and effects live in helpers/cityLife. */
export const HOLIDAYS = [
  { id: "newyear", name: "First Dawn", monthIndex: 0, dayOfMonth: 1, blurb: "New year. The whole city climbs a hill to watch the first sunrise." },
  { id: "founders", name: "Founders' Day", monthIndex: 0, dayOfMonth: 12, blurb: "A parade down Main Street for the people who built Hyperton." },
  { id: "capeday", name: "Cape Day", monthIndex: 1, dayOfMonth: 10, blurb: "Hyperton thanks its heroes. Half the city wears a cape." },
  { id: "lanterns", name: "Lantern Night", monthIndex: 2, dayOfMonth: 15, blurb: "Paper lanterns over City Park, one for someone you miss." },
  { id: "longnight", name: "The Longest Night", monthIndex: 3, dayOfMonth: 18, blurb: "The darkest night of the year. Big dinners, small gifts, stay up late." },
] as const;
export type HolidayId = (typeof HOLIDAYS)[number]["id"];

export function holidayOn(day: number): (typeof HOLIDAYS)[number] | null {
  const d = dateFromDay(day);
  return HOLIDAYS.find((h) => h.monthIndex === d.monthIndex && h.dayOfMonth === d.dayOfMonth) ?? null;
}

export type CalendarEntryKind = "birthday" | "holiday" | "event" | "work" | "appointment" | "deadline";

export const ENTRY_KINDS: Record<CalendarEntryKind, { label: string; emoji: string; color: string }> = {
  birthday: { label: "Birthday", emoji: "🎂", color: "#e63946" },
  holiday: { label: "Holiday", emoji: "🎆", color: "#f4b400" },
  event: { label: "Event", emoji: "⭐", color: "#7c4dff" },
  work: { label: "Work", emoji: "💼", color: "#1d6fd8" },
  appointment: { label: "Appointment", emoji: "🩺", color: "#00a389" },
  deadline: { label: "Deadline", emoji: "⏰", color: "#ff7a1a" },
};

export interface Birthday {
  /** 0-3 */
  monthIndex: number;
  /** 1-20 */
  dayOfMonth: number;
}

export interface CalendarEntry {
  id: string;
  kind: CalendarEntryKind;
  title: string;
  note?: string;
  /** "once" uses `day`; "yearly" uses monthIndex + dayOfMonth. */
  recurrence: "once" | "yearly";
  day?: number;
  monthIndex?: number;
  dayOfMonth?: number;
}

export function isValidBirthday(b: unknown): b is Birthday {
  if (!b || typeof b !== "object") return false;
  const { monthIndex, dayOfMonth } = b as Birthday;
  return (
    Number.isInteger(monthIndex) &&
    Number.isInteger(dayOfMonth) &&
    monthIndex >= 0 &&
    monthIndex < MONTHS_PER_YEAR &&
    dayOfMonth >= 1 &&
    dayOfMonth <= DAYS_PER_MONTH
  );
}

export function randomBirthday(rng: () => number = Math.random): Birthday {
  const dayOfYearZero = Math.floor(rng() * DAYS_PER_YEAR);
  return { monthIndex: Math.floor(dayOfYearZero / DAYS_PER_MONTH), dayOfMonth: (dayOfYearZero % DAYS_PER_MONTH) + 1 };
}

/** Stable birthday for old saves that never had one - same name, same birthday, every load. */
export function birthdayFromSeed(seed: string): Birthday {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const dayOfYearZero = h % DAYS_PER_YEAR;
  return { monthIndex: Math.floor(dayOfYearZero / DAYS_PER_MONTH), dayOfMonth: (dayOfYearZero % DAYS_PER_MONTH) + 1 };
}

export function isBirthday(b: Birthday | null | undefined, day: number): boolean {
  if (!b) return false;
  const d = dateFromDay(day);
  return d.monthIndex === b.monthIndex && d.dayOfMonth === b.dayOfMonth;
}

/** Days from `fromDay` (inclusive of today = 0) until the next occurrence of a yearly date. */
export function daysUntilNext(monthIndex: number, dayOfMonth: number, fromDay: number): number {
  const d = dateFromDay(fromDay);
  const target = monthIndex * DAYS_PER_MONTH + dayOfMonth;
  const now = d.dayOfYear;
  return target >= now ? target - now : target + DAYS_PER_YEAR - now;
}

export function entryOccursOn(entry: CalendarEntry, date: HypertonDate): boolean {
  if (entry.recurrence === "once") return entry.day === date.day;
  return entry.monthIndex === date.monthIndex && entry.dayOfMonth === date.dayOfMonth;
}

export function entriesForDate(entries: CalendarEntry[], date: HypertonDate): CalendarEntry[] {
  return entries.filter((e) => entryOccursOn(e, date));
}

/**
 * The one place that decides what appears on the Calendar app.
 * Future systems (job schedules, appointments, holidays...) add to `calendarEntries` on the
 * game state, or register another source here - the app itself never has to change.
 */
export function collectCalendarEntries(state: {
  name: string;
  birthday?: Birthday | null;
  calendarEntries?: CalendarEntry[];
}): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  if (isValidBirthday(state.birthday)) {
    entries.push({
      id: "birthday:player",
      kind: "birthday",
      title: `${state.name || "Your"} birthday`.replace(/^Your birthday$/, "Your birthday"),
      recurrence: "yearly",
      monthIndex: state.birthday.monthIndex,
      dayOfMonth: state.birthday.dayOfMonth,
    });
  }
  for (const h of HOLIDAYS) {
    entries.push({ id: `holiday:${h.id}`, kind: "holiday", title: h.name, recurrence: "yearly", monthIndex: h.monthIndex, dayOfMonth: h.dayOfMonth, note: h.blurb });
  }
  for (const e of state.calendarEntries ?? []) {
    if (e && typeof e.id === "string" && e.id !== "birthday:player") entries.push(e);
  }
  return entries;
}
