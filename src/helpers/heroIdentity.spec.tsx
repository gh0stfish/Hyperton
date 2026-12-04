import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { cleanHeroName, heroNameProblem, sanitizeHero, tickIdentity } from "./heroSystem";
import { buildContacts } from "./relationships";

const hero = (): GameState => {
  const base = { ...newGameState("Casey Morgan", generateLore("Casey Morgan"), { age: 25 }).state, tutorialStage: "complete" as const, hour: 13, money: 500, energy: 90, location: "home", powers: true };
  const s = hydrate(base);
  s.lore = { ...s.lore, livesElsewhere: [] };
  return performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
};
const create = (s: GameState, name = "Nightlight") => performAction(s, 0, `identity:create:Hero:domino:#2f6fe0:#ffe04a:1:${name}`).state;

describe("secret identity", () => {
  it("creates a persona with a clean, legal codename", () => {
    const s = create(hero());
    expect(s.hero!.persona!.name).toBe("Nightlight");
    expect(s.hero!.persona!.alignment).toBe("Hero");
    expect(s.hero!.persona!.suit.cape).toBe(true);
    // Only once.
    expect(create(s, "Other").hero!.persona!.name).toBe("Nightlight");
  });

  it("rejects reserved names and your own real name", () => {
    const s = hero();
    expect(heroNameProblem("Sentinel", s)).toMatch(/taken/);
    expect(heroNameProblem("Casey Morgan", s)).toMatch(/real name/);
    expect(heroNameProblem("Morgan Blaze", s)).toMatch(/Too close/);
    expect(heroNameProblem("x", s)).toMatch(/two letters/);
    expect(heroNameProblem("Skyline", s)).toBe(null);
    expect(cleanHeroName("  Dr. <b>Volt</b>!! ")).toBe("Dr. bVoltb");
    expect(create(s, "Sentinel").hero!.persona).toBe(null);
  });

  it("public sightings make close, perceptive people suspicious, and the most suspicious one confronts you", () => {
    const s = create(hero());
    const contacts = buildContacts(s);
    const keys = [...contacts.family, ...contacts.friends].map((c) => c.key);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) s.relationshipScores = { ...s.relationshipScores, [k]: 90 };
    for (let day = 0; day < 12 && !s.hero!.confront; day++) {
      s.hero = { ...s.hero!, sightings: s.hero!.sightings + 3 };
      tickIdentity(s, []);
    }
    expect(Object.keys(s.hero!.suspicion).length).toBeGreaterThan(0);
    expect(s.hero!.confront).not.toBe(null);
  });

  it("telling the truth adds them to the people who know", () => {
    const s = create(hero());
    const key = buildContacts(s).family[0].key;
    s.hero = { ...s.hero!, confront: { key, display: "Mom" }, suspicion: { [key]: 90 } };
    const next = performAction(s, 0, "identity:answer:truth").state;
    expect(next.hero!.knows).toContain(key);
    expect(next.hero!.confront).toBe(null);
    expect(next.hero!.suspicion[key]).toBe(undefined);
  });

  it("enough exposure unmasks you publicly", () => {
    const s = create(hero());
    s.hero = { ...s.hero!, exposure: 99, sightings: 5 };
    const logs: string[] = [];
    tickIdentity(s, logs);
    expect(s.hero!.exposed).toBe(true);
    expect(logs.join(" ")).toMatch(/Exposed/);
    expect(s.newsArticles.some((a) => /Unmasked/.test(a.headline))).toBe(true);
  });

  it("sanitizes persona and suspicion data", () => {
    const h = sanitizeHero({ power: "volt", persona: { name: "<>", suit: { style: "tophat" } }, suspicion: { "family:mom": 300, bad: "x" }, knows: [1, "family:dad"] })!;
    expect(h.persona).toBe(null);
    expect(h.suspicion["family:mom"]).toBe(100);
    expect(h.suspicion.bad).toBe(undefined);
    expect(h.knows).toEqual(["family:dad"]);
  });
});
