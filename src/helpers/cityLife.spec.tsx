import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { dayFromDate, collectCalendarEntries, HOLIDAYS } from "./hypertonCalendar";
import { scannerCalls } from "./missions";
import {
  ARC_LENGTH, BLACKOUT_FINALE, ELECTION_DAY, RACE_DAY, WEATHER, activeArc, emptyCity, onArcMission, runCity, seasonOf, tickCityLife, weatherOn,
} from "./cityLife";
import type { ArcId } from "./cityLife";

const base = (): GameState => hydrate({ ...newGameState("City Tester", generateLore("City Tester"), { age: 30 }).state, tutorialStage: "complete", hour: 9, energy: 90, money: 300 });
const withArc = (id: ArcId, dayIn: number): GameState => {
  const s = base();
  s.city = { ...emptyCity(), arc: { id, start: s.day - dayIn, outcome: null }, nextArcDay: 999 };
  return s;
};

describe("city life", () => {
  it("seasons follow the months and weather fits the season", () => {
    expect(seasonOf(dayFromDate(1, 0, 5))).toBe("Spring");
    expect(seasonOf(dayFromDate(1, 3, 5))).toBe("Winter");
    for (let d = 1; d <= 80; d++) {
      const w = weatherOn("seed", d);
      expect(WEATHER[w.id]).toBeDefined();
      if (seasonOf(d) === "Summer") expect(w.id).not.toBe("snow");
    }
    // The same seed and day always give the same weather.
    expect(weatherOn("seed", 12).id).toBe(weatherOn("seed", 12).id);
  });

  it("holidays are on the calendar and have one activity each", () => {
    const s = base();
    const entries = collectCalendarEntries(s);
    for (const h of HOLIDAYS) expect(entries.some((e) => e.id === `holiday:${h.id}`)).toBe(true);
    s.day = dayFromDate(1, 2, 15); // Lantern Night
    s.location = "park";
    s.hour = 20;
    const mood = s.happiness;
    const res = runCity(s, ["city", "holiday"]);
    expect(res.failed).toBeUndefined();
    expect(s.happiness).toBeGreaterThan(mood);
    expect(runCity(s, ["city", "holiday"]).failed).toBe(true);
  });

  it("an arc starts on schedule and publishes its chapters in the news", () => {
    const s = base();
    s.city = { ...emptyCity(), nextArcDay: s.day };
    tickCityLife(s, []);
    const arc = activeArc(s)!;
    expect(arc.dayIn).toBe(0);
    const articles = s.newsArticles.length;
    for (let i = 1; i < ARC_LENGTH[arc.id]; i++) { s.day++; tickCityLife(s, []); }
    expect(s.newsArticles.length).toBeGreaterThan(articles);
    s.day++;
    tickCityLife(s, []);
    expect(s.city!.arc).toBe(null);
  });

  it("your vote counts, and the winner's policy sticks", () => {
    const s = withArc("election", ELECTION_DAY);
    s.location = "downtown";
    s.hour = 12;
    expect(runCity(s, ["city", "vote", "brandt"]).failed).toBeUndefined();
    expect(runCity(s, ["city", "vote", "quill"]).failed).toBe(true);
    s.day++;
    const logs: string[] = [];
    tickCityLife(s, logs);
    expect(["transit", "rent"]).toContain(s.city!.policy!);
    expect(logs.some((l) => l.includes("wins the mayoral election"))).toBe(true);
  });

  it("the marathon can be run once, on race day, at the park", () => {
    const s = withArc("marathon", RACE_DAY);
    s.location = "park";
    s.hour = 8;
    const res = runCity(s, ["city", "race"]);
    expect(res.failed).toBeUndefined();
    expect(s.city!.racePlace).toBeGreaterThan(0);
    expect(runCity(s, ["city", "race"]).failed).toBe(true);
    const off = withArc("marathon", 1);
    off.location = "park";
    expect(runCity(off, ["city", "race"]).failed).toBe(true);
  });

  it("a hero can catch the Blackout Bandit on finale day", () => {
    const arcState = withArc("blackout", BLACKOUT_FINALE);
    let s = hydrate({ ...arcState, powers: true, location: "home" });
    s.city = arcState.city;
    s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
    const call = scannerCalls(s).find((c) => c.missionId === "blackout_bandit");
    expect(call).toBeDefined();
    onArcMission(s, "blackout_bandit", 1);
    expect(s.city!.arc!.outcome).toBe("player");
    expect(scannerCalls(s).some((c) => c.missionId === "blackout_bandit")).toBe(false);
    s.day++;
    tickCityLife(s, []);
    expect(s.newsArticles.some((a) => a.headline.includes("stops the Blackout Bandit"))).toBe(true);
  });

  it("the rent policy cuts the daily household bill", () => {
    // Same save twice (generateLore picks a random income tier).
    const a = base();
    const b = hydrate(JSON.parse(JSON.stringify(a)));
    b.city = { ...emptyCity(), policy: "rent", nextArcDay: 999 };
    a.city = { ...emptyCity(), nextArcDay: 999 };
    a.money = b.money = 1000;
    a.hour = b.hour = 23.5;
    const bill = (logs: string[]) => Number(/You paid \$(\d+) in daily household costs/.exec(logs.join(" "))?.[1]);
    const ra = performAction(a, 0, "wait");
    const rb = performAction(b, 0, "wait");
    expect(rb.state.day).toBe(b.day + 1);
    expect(bill(rb.logs)).toBeLessThan(bill(ra.logs));
  });
});
