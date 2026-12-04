import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { DAYS_PER_YEAR, collectCalendarEntries, dateFromDay, dayFromDate, daysUntilNext, entriesForDate, formatDate, isWeekStart, weekNumber, birthdayFromSeed } from "./hypertonCalendar";
import { getAgeTraits, ageXpMultiplier, clampStartAge } from "./ageTraits";

describe("Hyperton Calendar", () => {
  it("starts on Solen, 1 Firstlight, Year 1", () => {
    expect(formatDate(1)).toBe("Solen, 1 Firstlight, Year 1");
  });

  it("has 5-day weeks, 20-day months and an 80-day year with no leap days", () => {
    expect(formatDate(5)).toBe("Nyxen, 5 Firstlight, Year 1");
    expect(formatDate(6)).toBe("Solen, 6 Firstlight, Year 1");
    expect(formatDate(20)).toBe("Nyxen, 20 Firstlight, Year 1");
    expect(formatDate(21)).toBe("Solen, 1 Highmark, Year 1");
    expect(formatDate(80)).toBe("Nyxen, 20 Lastcall, Year 1");
    expect(formatDate(81)).toBe("Solen, 1 Firstlight, Year 2");
    expect(DAYS_PER_YEAR).toBe(80);
  });

  it("round-trips between days and dates", () => {
    for (const day of [1, 20, 21, 79, 80, 81, 160, 161, 1000]) {
      const d = dateFromDay(day);
      expect(dayFromDate(d.year, d.monthIndex, d.dayOfMonth)).toBe(day);
    }
  });

  it("knows weeks", () => {
    expect(isWeekStart(1)).toBeTrue();
    expect(isWeekStart(6)).toBeTrue();
    expect(isWeekStart(7)).toBeFalse();
    expect(weekNumber(5)).toBe(1);
    expect(weekNumber(6)).toBe(2);
  });

  it("shows yearly birthdays on every year and counts days to the next one", () => {
    // Holidays are on the calendar too; this test is about the birthday.
    const entries = collectCalendarEntries({ name: "Test", birthday: { monthIndex: 1, dayOfMonth: 3 } }).filter((e) => e.kind === "birthday");
    expect(entries.length).toBe(1);
    expect(entriesForDate(entries, dateFromDay(dayFromDate(1, 1, 3))).length).toBe(1);
    expect(entriesForDate(entries, dateFromDay(dayFromDate(7, 1, 3))).length).toBe(1);
    expect(entriesForDate(entries, dateFromDay(dayFromDate(1, 1, 4))).length).toBe(0);
    expect(daysUntilNext(1, 3, dayFromDate(1, 1, 3))).toBe(0);
    expect(daysUntilNext(1, 3, dayFromDate(1, 1, 4))).toBe(79);
  });

  it("gives older saves the same birthday every time", () => {
    expect(birthdayFromSeed("Alex Morgan")).toEqual(birthdayFromSeed("Alex Morgan"));
  });
});

describe("Age traits", () => {
  it("clamps the starting age to 18-37", () => {
    expect(clampStartAge(5)).toBe(18);
    expect(clampStartAge(99)).toBe(37);
  });

  it("changes traits as life stages change", () => {
    expect(getAgeTraits(20)[0].id).toBe("quick_study");
    expect(getAgeTraits(28)[0].id).toBe("steady_hands");
    expect(getAgeTraits(35)[0].id).toBe("worldly");
    expect(ageXpMultiplier(20)).toBeGreaterThan(ageXpMultiplier(35));
  });
});
