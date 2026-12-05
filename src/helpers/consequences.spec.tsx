import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { backgroundCheck, falloutOf, runTurn, tickConsequences } from "./consequences";
import { runPatrol, scannerCalls } from "./missions";
import { tickIdentity, usePower } from "./heroSystem";
import { arrest, runLaw } from "./law";
import { romanceOf } from "./romance";

const MAYA = "friend:maya brooks";
const deps = { gainSkill: () => "", admit: () => undefined, placeName: (id: string) => id, travelHours: () => 1 };

const masked = (alignment: "Hero" | "Villain" = "Hero"): GameState => {
  let s = hydrate({ ...newGameState("Casey Morgan", generateLore("Casey Morgan"), { age: 25 }).state, tutorialStage: "complete", hour: 21, money: 5000, energy: 95, location: "home", powers: true });
  s.lore = { ...s.lore, livesElsewhere: [] };
  s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
  s = performAction(s, 0, `identity:create:${alignment}:domino:#2f6fe0:#ffe04a:1:Nightjar`).state;
  s.friends = [...s.friends, { name: "Maya Brooks", trait: "Funny", bond: 12, metAt: "City Park" }];
  s.relationshipScores = { ...s.relationshipScores, [MAYA]: 70 };
  return s;
};
const withPartner = (s: GameState) => {
  s.romance = { ...romanceOf(s), bonds: [{ key: MAYA, name: "Maya Brooks", gender: "woman", stage: "married", attraction: 80, love: 70, since: s.day, stageDay: s.day, lastFlirtDay: 0, lastDateDay: s.day, lastIntimacyDay: 0, dates: 5, intimacy: 2, notInterested: false, cohabiting: true, prenup: false, income: 0, betrayals: [], knowsSecret: false }] };
};
const withCrew = (s: GameState) => {
  s.crime = { ...s.crime!, org: { name: "The Green Caps", foundedDay: 1, members: [{ id: "m1", name: "Dex", role: "driver", loyalty: 60 }, { id: "m2", name: "Ola", role: "lookout", loyalty: 60 }, { id: "m3", name: "Fitz", role: "muscle", loyalty: 60 }], territory: ["pawnshop"], influence: 40, rivalry: 0, lastOpDay: 0 } };
};

describe("consequences", () => {
  it("masked power use can still be seen, just less often", () => {
    const s = masked();
    const before = s.hero!.sightings;
    const orig = Math.random;
    Math.random = () => 0.05;
    try { for (let i = 0; i < 5; i++) usePower(s, 1, true, true); } finally { Math.random = orig; }
    expect(s.hero!.sightings).toBeGreaterThan(before);
  });

  it("a live-in partner gets suspicious when you're out on calls at night", () => {
    const s = masked();
    withPartner(s);
    s.hero = { ...s.hero!, patrol: { mission: null, answered: [], done: 1, saves: 1, today: { day: s.day, count: 2 } } };
    tickIdentity(s, []);
    expect(s.hero!.suspicion[MAYA] ?? 0).toBeGreaterThan(0);
  });

  it("an arrest puts a mugshot on a hero's file too", () => {
    const s = masked();
    const before = s.hero!.exposure;
    arrest(s, { name: "assault", severity: 2, framed: false }, "Caught.", () => 0.5);
    expect(s.hero!.exposure).toBe(before + 15);
  });

  it("repeat offenders get longer sentences", () => {
    const days = (convictions: number) => {
      const s = masked();
      s.crime = { ...s.crime!, convictions };
      arrest(s, { name: "robbery", severity: 3, framed: false }, "Caught.", () => 0.5);
      s.location = "court";
      s.day += 1;
      runLaw(s, ["law", "plead", "guilty"], { gainSkill: () => "" }, () => 0.5);
      const c = s.law?.custody;
      return c?.stage === "prison" ? c.releaseDay - s.day : 0;
    };
    expect(days(3)).toBeGreaterThan(days(0));
  });

  it("being unmasked as a villain costs your job, your partner's trust and your kids' custody", () => {
    const s = masked("Villain");
    withPartner(s);
    s.romance!.bonds[0].cohabiting = false;
    s.romance = { ...romanceOf(s), children: [{ id: "c1", name: "Ada Morgan", gender: "girl", bornDay: s.day, otherParentKey: MAYA, otherParentName: "Maya Brooks", custody: "both", bond: 60, lastTimeDay: s.day, adopted: false }] };
    const hadJob = !!s.employment;
    s.hero = { ...s.hero!, exposed: true, exposure: 100 };
    const logs: string[] = [];
    tickConsequences(s, logs, () => 0.99);
    expect(falloutOf(s).exposedHandled).toBe(true);
    if (hadJob) expect(s.employment).toBeNull();
    expect(romanceOf(s).bonds[0].love).toBe(30);
    expect(romanceOf(s).children[0].custody).toBe("them");
    expect(s.crime!.wanted).toBeGreaterThanOrEqual(40);
    expect(s.hero!.knows).toContain(MAYA);
    expect(logs.join(" ")).toContain("fallout");
  });

  it("once you're exposed, someone eventually threatens your family, and it's on your scanner", () => {
    const s = masked();
    withPartner(s);
    s.hero = { ...s.hero!, exposed: true, exposure: 100 };
    tickConsequences(s, [], () => 0.01);
    expect(falloutOf(s).threatOpen).toBe(true);
    const call = scannerCalls(s).find((c) => c.missionId === "family_threat");
    expect(call).toBeDefined();
    // Ignore it, and it happens anyway.
    s.day += 3;
    const love = romanceOf(s).bonds[0].love;
    tickConsequences(s, [], () => 0.99);
    expect(falloutOf(s).threatOpen).toBe(false);
    expect(romanceOf(s).bonds[0].love).toBeLessThan(love);
  });

  it("a hero who runs a crew hears their own crew on the scanner, and can bust them or let them go", () => {
    const s = masked();
    withCrew(s);
    tickConsequences(s, [], () => 0.01);
    const call = scannerCalls(s).find((c) => c.missionId === "own_crew");
    expect(call).toBeDefined();
    runPatrol(s, ["patrol", "respond", call!.id], deps, () => 0.01);
    runPatrol(s, ["patrol", "act", "0"], deps, () => 0.01); // bust them
    expect(s.crime!.org!.members.length).toBe(1);
    expect(falloutOf(s).crewBusted).toBe(1);

    const t = masked();
    withCrew(t);
    tickConsequences(t, [], () => 0.01);
    const c2 = scannerCalls(t).find((c) => c.missionId === "own_crew")!;
    runPatrol(t, ["patrol", "respond", c2.id], deps, () => 0.01);
    runPatrol(t, ["patrol", "act", "2"], deps, () => 0.01); // stage a chase
    expect(t.crime!.org!.members.every((m) => m.loyalty === 70)).toBe(true);
    expect(falloutOf(t).crewLetGo).toBe(1);
  });

  it("a hero can turn villain, and a villain can come back, with a cooldown", () => {
    const s = masked();
    s.hero = { ...s.hero!, fame: 50 };
    expect(runTurn(s).failed).toBeUndefined();
    expect(s.hero!.persona!.alignment).toBe("Villain");
    expect(s.hero!.fame).toBe(30);
    expect(runTurn(s).failed).toBe(true); // cooldown
    s.day += 30;
    s.crime = { ...s.crime!, wanted: 60 };
    expect(runTurn(s).failed).toBe(true); // wanted
    s.crime = { ...s.crime!, wanted: 10 };
    expect(runTurn(s).failed).toBeUndefined();
    expect(s.hero!.persona!.alignment).toBe("Hero");
    // Through the engine too.
    const e = masked();
    expect(performAction(e, 0, "identity:turn").state.hero!.persona!.alignment).toBe("Villain");
  });

  it("a criminal record shows up in background checks", () => {
    const s = masked();
    expect(backgroundCheck(s, "government institution")).toBeNull();
    s.crime = { ...s.crime!, convictions: 1 };
    expect(backgroundCheck(s, "government institution")).toContain("conviction");
    expect(backgroundCheck(s, "corporation", () => 0.1)).toContain("conviction");
    expect(backgroundCheck(s, "small business", () => 0.9)).toBeNull();
  });
});
