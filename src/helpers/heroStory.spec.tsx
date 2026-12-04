import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { scannerCalls } from "./missions";
import { PLAYER_HERO_ID, calculateWeeklyPowerWatch } from "./powerWatchSystem";
import { onMissionEnd, playerStanding, runStory, storyBeat, syncPlayerRecord, tickHeroStory } from "./heroStory";

const masked = (alignment: "Hero" | "Villain" = "Hero"): GameState => {
  let s = hydrate({ ...newGameState("Story Tester", generateLore("Story Tester"), { age: 25 }).state, tutorialStage: "complete", hour: 21, energy: 95, location: "home", powers: true });
  s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
  return performAction(s, 0, `identity:create:${alignment}:domino:#2f6fe0:#ffe04a:1:Nightjar`).state;
};

describe("hero story and Power Watch", () => {
  it("creating a persona adds it to Power Watch, and dropping the persona removes it", () => {
    const s = masked();
    const rec = s.heroes.find((h) => h.id === PLAYER_HERO_ID)!;
    expect(rec.name).toBe("Nightjar");
    expect(rec.alignment).toBe("Hero");
    expect(rec.identityPublic).toBe(false);
    const civ = { ...s, powers: false, hero: { ...s.hero!, persona: null } };
    syncPlayerRecord(civ);
    expect(civ.heroes.some((h) => h.id === PLAYER_HERO_ID)).toBe(false);
  });

  it("a famous persona with a record makes the weekly top 10", () => {
    const s = masked();
    s.hero = { ...s.hero!, fame: 90 };
    for (let i = 0; i < 8; i++) onMissionEnd(s, "mugging", `c${i}`, 2, 4, "downtown");
    expect(playerStanding(s).projected).not.toBe(null);
    s.day += 8;
    syncPlayerRecord(s);
    calculateWeeklyPowerWatch(s);
    const logs: string[] = [];
    tickHeroStory(s, logs);
    expect(playerStanding(s).published).not.toBe(null);
    expect(logs.some((l) => l.includes("Nightjar"))).toBe(true);
    expect(s.newsArticles.some((a) => a.relatedHeroId === PLAYER_HERO_ID)).toBe(true);
  });

  it("Leadtool offers a team-up after a few calls, and it boosts the next three", () => {
    const s = masked();
    s.hero = { ...s.hero!, patrol: { mission: null, answered: [], done: 3, saves: 2, today: { day: s.day, count: 0 } } };
    onMissionEnd(s, "mugging", "x1", 1, 2, "downtown");
    expect(storyBeat(s)!.speaker).toBe("Leadtool");
    expect(runStory(s, ["story", "leadtool", "team"]).failed).toBeUndefined();
    expect(s.hero!.story!.teamUp).toBe(3);
    expect(s.hero!.story!.beat).toBe(null);
    const summary = onMissionEnd(s, "mugging", "x2", 2, 2, "downtown");
    expect(summary).toContain("Leadtool");
    expect(s.hero!.story!.teamUp).toBe(2);
    // A beat is shown only once.
    expect(runStory(s, ["story", "leadtool", "team"]).failed).toBe(true);
  });

  it("the Wraith marks a famous hero, puts a personal call on the night scanner, and Sentinel follows", () => {
    let s = masked();
    s.hero = { ...s.hero!, fame: 40, level: 3 };
    tickHeroStory(s, []);
    expect(storyBeat(s)!.speaker).toBe("The Wraith");
    runStory(s, ["story", "wraith", "stand"]);
    const call = scannerCalls(s).find((c) => c.id.endsWith("-wraith-personal"))!;
    expect(call.missionId).toBe("wraith_strike");
    s = performAction(s, 0, `patrol:respond:${call.id}`).state;
    expect(s.hero!.patrol!.mission!.missionId).toBe("wraith_strike");
    onMissionEnd(s, "wraith_strike", call.id, 1, 5, "downtown");
    expect(s.hero!.story!.wraithCall).toBe(false);
    const beat = storyBeat(s)!;
    expect(beat.speaker).toBe("Sentinel");
    // Sentinel never gives his name away.
    expect(beat.text).not.toContain("Dwayne");
    const points = s.hero!.points;
    runStory(s, ["story", "sentinel", "ask"]);
    expect(s.hero!.points).toBe(points + 1);
  });

  it("villains are ranked by threat, and get villain beats instead of hero ones", () => {
    const s = masked("Villain");
    s.hero = { ...s.hero!, fame: 60, level: 4, patrol: { mission: null, answered: [], done: 5, saves: 0, today: { day: s.day, count: 0 } } };
    syncPlayerRecord(s);
    expect(s.heroes.find((h) => h.id === PLAYER_HERO_ID)!.alignment).toBe("Villain");
    onMissionEnd(s, "mugging", "v1", 2, 3, "downtown");
    tickHeroStory(s, []);
    expect(["leadtool", "wraith", "sentinel"]).not.toContain(storyBeat(s)!.id);
  });
});
