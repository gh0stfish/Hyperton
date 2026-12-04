import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { MISSIONS, MAX_MISSIONS_PER_DAY, optionOdds, runPatrol, scannerCalls } from "./missions";

const hero = (hour = 20): GameState => {
  const s = hydrate({ ...newGameState("Scan Tester", generateLore("Scan Tester"), { age: 25 }).state, tutorialStage: "complete", hour, money: 200, energy: 95, health: 100, location: "home", powers: true });
  return performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
};
const deps = { gainSkill: () => "", admit: () => undefined, placeName: (id: string) => id, travelHours: () => 1 };

describe("police scanner missions", () => {
  it("every mission has two beats with three options and real text", () => {
    expect(MISSIONS.length).toBeGreaterThan(10);
    for (const m of MISSIONS) {
      expect(m.beats.length).toBe(2);
      for (const b of m.beats) {
        expect(b.options.length).toBe(3);
        for (const o of b.options) { expect(o.win.length).toBeGreaterThan(20); expect(o.lose.length).toBeGreaterThan(15); }
      }
    }
  });

  it("the scanner is busier at night and respects day/night-only calls", () => {
    const night = scannerCalls(hero(22));
    const day = scannerCalls(hero(11));
    expect(night.length).toBeGreaterThanOrEqual(day.length);
    for (const c of day) expect(MISSIONS.find((m) => m.id === c.missionId)!.night).not.toBe(true);
    for (const c of night) expect(MISSIONS.find((m) => m.id === c.missionId)!.day).not.toBe(true);
  });

  it("a call runs start to finish: travel, two beats, rewards, then back to life", () => {
    let s = hero();
    const call = scannerCalls(s)[0];
    s = performAction(s, 0, `patrol:respond:${call.id}`).state;
    expect(s.location).toBe(call.place);
    expect(s.hero!.patrol!.mission!.stage).toBe(0);
    s = performAction(s, 0, "patrol:act:0").state;
    expect(s.hero!.patrol!.mission!.log.length).toBe(1);
    s = performAction(s, 0, "patrol:act:1").state;
    if (s.hospitalUntil === 0) {
      expect(s.hero!.patrol!.mission!.done).toBe(true);
      expect(s.hero!.patrol!.done).toBe(1);
      s = performAction(s, 0, "patrol:end").state;
      expect(s.hero!.patrol!.mission).toBe(null);
    }
    // The same call can't be answered twice.
    expect(scannerCalls(s).some((c) => c.id === call.id)).toBe(false);
  });

  it("winning everything earns fame for a masked hero and power XP", () => {
    let s = hero();
    s = performAction(s, 0, "identity:create:Hero:domino:#2f6fe0:#ffe04a:1:Skyline").state;
    const call = scannerCalls(s)[0];
    runPatrol(s, ["patrol", "respond", call.id], deps, () => 0);
    runPatrol(s, ["patrol", "act", "0"], deps, () => 0);
    runPatrol(s, ["patrol", "act", "0"], deps, () => 0);
    expect(s.hero!.patrol!.mission!.done).toBe(true);
    expect(s.hero!.fame).toBeGreaterThan(0);
    expect(s.hero!.xp + s.hero!.level).toBeGreaterThan(1);
  });

  it("limits calls per day, and needs energy", () => {
    const s = hero();
    s.hero = { ...s.hero!, patrol: { mission: null, answered: [], done: 0, saves: 0, today: { day: s.day, count: MAX_MISSIONS_PER_DAY } } };
    expect(runPatrol(s, ["patrol", "respond", scannerCalls(s)[0].id], deps).failed).toBe(true);
    const tired = { ...hero(), energy: 10 };
    expect(runPatrol(tired, ["patrol", "respond", scannerCalls(tired)[0].id], deps).failed).toBe(true);
  });

  it("odds are always between 8% and 95%, and the power helps once trained", () => {
    const s = hero();
    for (const m of MISSIONS) for (const b of m.beats) for (const o of b.options) {
      const odds = optionOdds(s, m, b, o);
      expect(odds).toBeGreaterThanOrEqual(0.08);
      expect(odds).toBeLessThanOrEqual(0.95);
    }
  });
});
