import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { missionDef, runPatrol, scannerCalls } from "./missions";
import { PLAYER_HERO_ID } from "./powerWatchSystem";
import { runStory, storyBeat, syncPlayerRecord, tickHeroStory } from "./heroStory";
import { VILLAIN_JOBS, finishJob, heatOf, runVillain } from "./villainPath";

const villain = (hour = 21): GameState => {
  let s = hydrate({ ...newGameState("Heat Tester", generateLore("Heat Tester"), { age: 25 }).state, tutorialStage: "complete", hour, money: 100, energy: 95, location: "home", powers: true });
  s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
  return performAction(s, 0, "identity:create:Villain:half:#7a1f3d:#111111:1:Hexwire").state;
};
const deps = { gainSkill: () => "", admit: () => undefined, placeName: (id: string) => id, travelHours: () => 1 };

describe("villain path", () => {
  it("every job is a two-beat villain mission with three options", () => {
    expect(VILLAIN_JOBS.length).toBeGreaterThanOrEqual(8);
    for (const j of VILLAIN_JOBS) {
      expect(j.villain).toBe(true);
      expect(j.beats.length).toBe(2);
      for (const b of j.beats) expect(b.options.length).toBe(3);
    }
  });

  it("villains get underworld tips instead of police calls", () => {
    const s = villain();
    const calls = scannerCalls(s);
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(missionDef(c.missionId)!.villain).toBe(true);
  });

  it("a clean job pays loot and raises heat; a villain's reputation is untouched", () => {
    let s = villain();
    const money = s.money;
    const rep = s.reputation;
    const call = scannerCalls(s)[0];
    runPatrol(s, ["patrol", "respond", call.id], deps, () => 0);
    runPatrol(s, ["patrol", "act", "0"], deps, () => 0);
    runPatrol(s, ["patrol", "act", "0"], deps, () => 0);
    expect(s.money).toBeGreaterThan(money);
    expect(heatOf(s)).toBeGreaterThan(0);
    expect(s.reputation).toBe(rep);
    s = performAction(s, 0, "patrol:end").state;
    expect(s.hero!.patrol!.mission).toBe(null);
  });

  it("botching a job with heat at 85+ gets you busted", () => {
    const s = villain();
    s.money = 1000;
    s.hero = { ...s.hero!, heat: 90 };
    const res = finishJob(s, VILLAIN_JOBS[0], 0, () => 0.5, false);
    expect(res.summary).toContain("BUSTED");
    // No instant fine any more: the arrest goes through the law system instead (see brief.spec).
    expect(s.money).toBe(1000);
    expect(heatOf(s)).toBe(35);
  });

  it("heat cools daily and faster when lying low; high heat lists you as Wanted", () => {
    let s = villain();
    s.hero = { ...s.hero!, heat: 75 };
    syncPlayerRecord(s);
    expect(s.heroes.find((h) => h.id === PLAYER_HERO_ID)!.status).toBe("Wanted");
    tickHeroStory(s, []);
    expect(heatOf(s)).toBeLessThan(75);
    const before = heatOf(s);
    expect(runVillain(s, ["villain", "laylow"]).failed).toBeUndefined();
    expect(heatOf(s)).toBe(before - 12);
    s = { ...s, location: "park" };
    expect(runVillain(s, ["villain", "laylow"]).failed).toBe(true);
  });

  it("the Wraith offers a pact, Leadtool hunts you, and Sentinel offers a way back", () => {
    const s = villain();
    s.hero = { ...s.hero!, fame: 40 };
    tickHeroStory(s, []);
    expect(storyBeat(s)!.id).toBe("wraith_offer");
    runStory(s, ["story", "wraith_offer", "join"]);
    expect(s.hero!.story!.pact).toBe(5);
    // Under the pact, loot is up and heat gain halved.
    const plain = finishJob({ ...s, hero: { ...s.hero!, heat: 0 } }, VILLAIN_JOBS[3], 2, () => 0, false);
    const pact = finishJob({ ...s, hero: { ...s.hero!, heat: 0 } }, VILLAIN_JOBS[3], 2, () => 0, true);
    expect(pact.loot).toBeGreaterThan(plain.loot);

    s.hero = { ...s.hero!, heat: 85 };
    tickHeroStory(s, []);
    expect(storyBeat(s)!.id).toBe("leadtool_hunt");
    runStory(s, ["story", "leadtool_hunt", "run"]);
    s.hero = { ...s.hero!, heat: 90 };
    tickHeroStory(s, []);
    expect(storyBeat(s)!.id).toBe("sentinel_redeem");
    runStory(s, ["story", "sentinel_redeem", "accept"]);
    expect(s.hero!.persona!.alignment).toBe("Hero");
    expect(heatOf(s)).toBe(0);
    expect(s.heroes.find((h) => h.id === PLAYER_HERO_ID)!.alignment).toBe("Hero");
    // And the scanner goes back to police calls.
    for (const c of scannerCalls(s)) expect(missionDef(c.missionId)!.villain).toBeUndefined();
  });
});
