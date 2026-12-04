import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { advanceTime, hydrate, newGameState, performAction, resolveAttack, travelTo } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { POWERS, POWER_IDS, gainPowerXp, nodeLock, perksOf, sanitizeHero, xpToNext } from "./heroSystem";

const civilian = (): GameState => ({ ...newGameState("Power Tester", generateLore("Power Tester"), { age: 25 }).state, tutorialStage: "complete", hour: 13, money: 500, energy: 90, location: "home" });
const awakened = (power = "strength"): GameState => {
  const s = hydrate({ ...civilian(), powers: true });
  const choices = s.hero!.choices;
  const pick = (choices.includes(power as never) ? power : choices[0]) as string;
  return performAction(s, 0, `power:choose:${pick}`).state;
};

describe("heroSystem", () => {
  it("every power has a full, reachable skill tree", () => {
    for (const id of POWER_IDS) {
      const def = POWERS[id];
      const ids = new Set(def.nodes.map((n) => n.id));
      expect(def.nodes.filter((n) => n.tier === 1).length).toBe(1);
      expect(def.nodes.filter((n) => n.tier === 4).length).toBe(1);
      for (const n of def.nodes) for (const r of n.requires) expect(ids.has(r)).toBe(true);
      // Points from level 1 to the cap are enough for a full branch, the mastery and both control nodes.
      const branch = def.nodes.filter((n) => n.id !== "core" && !n.id.startsWith("b")).reduce((sum, n) => sum + n.cost, 0);
      expect(branch).toBeLessThanOrEqual(9);
    }
  });

  it("awakening offers three different sparks, and choosing one unlocks its core", () => {
    const s = hydrate({ ...civilian(), powers: true });
    expect(s.hero!.choices.length).toBe(3);
    expect(new Set(s.hero!.choices).size).toBe(3);
    const next = performAction(s, 0, `power:choose:${s.hero!.choices[1]}`).state;
    expect(next.hero!.power).toBe(s.hero!.choices[1]);
    expect(next.hero!.nodes).toEqual(["core"]);
    expect(next.hero!.choices).toEqual([]);
    // Can't pick a power that wasn't offered.
    const other = POWER_IDS.find((p) => !s.hero!.choices.includes(p))!;
    expect(performAction(s, 0, `power:choose:${other}`).state.hero!.power).toBe(null);
  });

  it("old saves with powers but no hero state are upgraded on load", () => {
    const old = { ...civilian(), powers: true } as Partial<GameState>;
    delete old.hero;
    expect(hydrate(old).hero?.choices.length).toBe(3);
    expect(hydrate(civilian()).hero).toBe(undefined);
  });

  it("levels give points, and nodes need their parent and enough points", () => {
    const s = awakened();
    const def = POWERS[s.hero!.power!];
    const a2 = def.nodes.find((n) => n.id === "a2")!;
    const a1 = def.nodes.find((n) => n.id === "a1")!;
    expect(nodeLock(s, a1)).toMatch(/point/);
    gainPowerXp(s, xpToNext(1) + xpToNext(2));
    expect(s.hero!.level).toBe(3);
    expect(s.hero!.points).toBe(2);
    expect(nodeLock(s, a2)).toMatch(/Needs/);
    const learned = performAction(s, 0, "power:unlock:a1").state;
    expect(learned.hero!.nodes).toContain("a1");
    expect(learned.hero!.points).toBe(1);
    expect(nodeLock(learned, a2)).toBe(null);
  });

  it("training costs energy and strain, gives XP, and refuses when strained", () => {
    const s = awakened();
    const res = performAction(s, 0, "power:train");
    expect(res.state.hero!.xp).toBeGreaterThan(0);
    expect(res.state.hero!.strain).toBeGreaterThan(0);
    expect(res.state.energy).toBeLessThan(s.energy);
    const strained = { ...s, hero: { ...s.hero!, strain: 90 } };
    expect(performAction(strained, 0, "power:train").state.hero!.xp).toBe(0);
  });

  it("strain fades over time", () => {
    const s = awakened();
    s.hero = { ...s.hero!, strain: 50 };
    advanceTime(s, 4);
    expect(s.hero!.strain).toBeLessThan(50);
  });

  it("perks change real outcomes: travel time and shift pay", () => {
    const speed = awakened("speed");
    if (speed.hero!.power === "speed") {
      const before = speed.hour;
      const res = travelTo(speed, "park");
      expect(res.state.hour - before).toBe(0.5);
    }
    const civ = civilian();
    expect(perksOf(civ).work).toBe(0);
    const strong = awakened("strength");
    if (strong.hero!.power === "strength") expect(perksOf(strong).work).toBeGreaterThan(0);
  });

  it("fighting the Wraith with a power trains it", () => {
    const s = awakened();
    const res = resolveAttack(s, "fight");
    expect(res.state.hero!.xp).toBeGreaterThan(0);
  });

  it("sanitizes junk without crashing", () => {
    expect(sanitizeHero(null)).toBe(undefined);
    const h = sanitizeHero({ power: "laser-eyes", level: 99, nodes: ["core", "nope"], strain: 500 })!;
    expect(h.power).toBe(null);
    expect(h.level).toBe(10);
    expect(h.strain).toBe(100);
    expect(h.nodes).toEqual([]);
  });
});
