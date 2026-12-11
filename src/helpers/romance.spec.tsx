import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { bondFor, childAge, divorceSettlement, emptyRomance, isLockedKey, PREGNANCY_DAYS, romanceOf, runRomance, sanitizeRomance, tickRomance } from "./romance";
import type { RomanceBond } from "./romance";

const MAYA = "friend:maya brooks";
const deps = { gainSkill: () => {}, outfitBonus: 0 };
const yes = () => 0.01;
const nope = () => 0.99;

const base = (): GameState => {
  const s = hydrate({ ...newGameState("Rowan Vale", generateLore("Rowan Vale"), { age: 28, gender: "man" }).state, tutorialStage: "complete", hour: 19, energy: 90, money: 50000, looks: 70 });
  s.friends = [...s.friends, { name: "Maya Brooks", trait: "Funny", bond: 12, metAt: "City Park" }];
  s.relationshipScores = { ...s.relationshipScores, [MAYA]: 70 };
  return s;
};
const run = (s: GameState, ...parts: string[]) => runRomance(s, ["romance", ...parts], deps, yes);
/** Put a bond into a given state directly (skipping the dice). */
const setBond = (s: GameState, patch: Partial<RomanceBond>) => {
  run(s, "flirt", MAYA);
  const b = bondFor(s, MAYA)!;
  s.romance = { ...romanceOf(s), bonds: romanceOf(s).bonds.map((x) => (x.key === MAYA ? { ...b, notInterested: false, ...patch } : x)) };
};

describe("romance", () => {
  it("Jobber, Leadtool and family are locked out of romance", () => {
    expect(isLockedKey("local:jobber")).toBe(true);
    expect(isLockedKey("local:leadtool")).toBe(true);
    expect(isLockedKey("family:mom ada vale")).toBe(true);
    const s = base();
    for (const key of ["local:jobber", "local:leadtool"]) {
      for (const verb of ["flirt", "askout", "exclusive", "breakup"]) {
        const r = runRomance(s, ["romance", verb, ...key.split(":")], deps, yes);
        expect(r.failed).toBe(true);
      }
      expect(runRomance(s, ["romance", "intimate", "protected", ...key.split(":")], deps, yes).failed).toBe(true);
    }
    // Even a hand-edited save can't smuggle them in.
    const dirty = sanitizeRomance({ bonds: [{ key: "local:jobber", name: "Jobber", stage: "married" }, { key: "local:leadtool", name: "Leadtool", stage: "dating" }] });
    expect(dirty.bonds.length).toBe(0);
    // And through the engine.
    const res = performAction(s, 0, "romance:flirt:local:jobber");
    expect(res.logs[0]).toContain("isn't available");
  });

  it("flirting builds attraction, then asking out starts dating", () => {
    const s = base();
    setBond(s, { attraction: 40 });
    expect(run(s, "askout", MAYA).failed).toBeUndefined();
    expect(bondFor(s, MAYA)!.stage).toBe("dating");
  });

  it("someone not into your gender never says yes", () => {
    const s = base();
    run(s, "flirt", MAYA);
    s.romance = { ...romanceOf(s), bonds: romanceOf(s).bonds.map((b) => ({ ...b, notInterested: true, lastFlirtDay: 0 })) };
    const r = run(s, "flirt", MAYA);
    expect(r.message).toContain("not my type");
    expect(bondFor(s, MAYA)!.attraction).toBeLessThan(10);
  });

  it("dating → exclusive → engaged → married, with a prenup", () => {
    const s = base();
    setBond(s, { stage: "dating", love: 50, attraction: 70, dates: 3 });
    expect(run(s, "exclusive", MAYA).failed).toBeUndefined();
    s.day += 10;
    s.romance!.bonds[0].love = 90;
    expect(run(s, "propose", "classic", MAYA).failed).toBeUndefined();
    expect(bondFor(s, MAYA)!.stage).toBe("engaged");
    expect(runRomance(s, ["romance", "prenup", MAYA], deps, yes).failed).toBeUndefined();
    expect(bondFor(s, MAYA)!.prenup).toBe(true);
    s.day += 3;
    expect(run(s, "wedding", "small", MAYA).failed).toBeUndefined();
    const b = bondFor(s, MAYA)!;
    expect(b.stage).toBe("married");
    expect(b.cohabiting).toBe(true);
  });

  it("divorce splits half your money, or a tenth with a prenup", () => {
    const s = base();
    s.money = 10000; s.savings = 90000;
    setBond(s, { stage: "married", prenup: false });
    expect(divorceSettlement(s, bondFor(s, MAYA)!)).toBe(50000);
    setBond(s, { stage: "married", prenup: true });
    expect(divorceSettlement(s, bondFor(s, MAYA)!)).toBe(10000);
    run(s, "divorce", MAYA);
    expect(bondFor(s, MAYA)!.stage).toBe("divorced");
    expect(s.money + s.savings).toBe(90000);
  });

  it("intimacy is private, fade-to-black, and can lead to a baby with someone you're not married to", () => {
    const s = base();
    setBond(s, { stage: "dating", love: 40, attraction: 70, gender: "woman" });
    s.location = "park";
    expect(run(s, "intimate", "unprotected", MAYA).failed).toBe(true); // not at home
    s.location = "home";
    const r = run(s, "intimate", "unprotected", MAYA);
    expect(r.failed).toBeUndefined();
    expect(romanceOf(s).pregnancies.length).toBe(1);
    const p = romanceOf(s).pregnancies[0];
    expect(p.carrier).toBe("them");
    // The pregnancy is revealed, then the baby arrives after 60 days.
    for (let i = 0; i < PREGNANCY_DAYS; i++) { s.day++; tickRomance(s, [], () => 0.3); }
    expect(romanceOf(s).pregnancies.length).toBe(0);
    expect(romanceOf(s).children.length).toBe(1);
    const child = romanceOf(s).children[0];
    expect(child.otherParentKey).toBe(MAYA);
    // Not living together: the child lives with the other parent and you pay support.
    expect(child.custody).toBe("them");
    const before = s.money;
    s.day++; tickRomance(s, []);
    expect(s.money).toBeLessThan(before);
  });

  it("trying for a baby is for committed couples; same-gender couples are pointed to adoption", () => {
    const s = base();
    setBond(s, { stage: "dating", love: 70, attraction: 70, gender: "woman" });
    s.location = "home";
    expect(run(s, "intimate", "baby", MAYA).failed).toBe(true);
    setBond(s, { stage: "married", love: 80, gender: "man", lastIntimacyDay: 0 });
    const r = run(s, "intimate", "baby", MAYA);
    expect(r.message).toContain("Adoption");
    expect(romanceOf(s).pregnancies.length).toBe(0);
    s.employment = s.employment ?? null;
    s.savings = 30000;
    expect(run(s, "adopt").failed).toBeUndefined();
    for (let i = 0; i < 20; i++) { s.day++; tickRomance(s, []); }
    expect(romanceOf(s).children[0].adopted).toBe(true);
  });

  it("children grow up a year every 80 days", () => {
    const s = base();
    s.romance = { ...emptyRomance(), children: [{ id: "c1", name: "Ada Vale", gender: "girl", bornDay: s.day, otherParentKey: "", otherParentName: "", custody: "you", bond: 70, lastTimeDay: s.day, adopted: false }] };
    s.day += 80 * 5;
    expect(childAge(s, romanceOf(s).children[0])).toBe(5);
  });

  it("cheating while committed can be found out and ends things", () => {
    const s = base();
    s.friends = [...s.friends, { name: "Theo Park", trait: "Bold", bond: 12, metAt: "Gym" }];
    setBond(s, { stage: "exclusive", love: 40, attraction: 70 });
    const THEO = "friend:theo park";
    s.romance!.bonds.push({ ...bondFor(s, MAYA)!, key: THEO, name: "Theo Park", stage: "dating", love: 40, betrayals: [], dates: 1, lastDateDay: 0 });
    s.location = "home";
    expect(run(s, "intimate", "protected", THEO).failed).toBeUndefined();
    expect(bondFor(s, MAYA)!.betrayals.length).toBe(1);
    s.day++;
    tickRomance(s, [], () => 0.01);
    expect(bondFor(s, MAYA)!.stage).toBe("ex");
  });

  it("a married spouse who lives with you shares the household bill", () => {
    const s = base();
    setBond(s, { stage: "married", cohabiting: true, income: 0, love: 90, lastDateDay: s.day });
    const alone = base();
    const a = performAction(alone, 0, "sleep").state;
    const b = performAction(s, 0, "sleep").state;
    expect(b.money).toBeGreaterThanOrEqual(a.money);
  });

  it("failing to flirt with your boss can earn an HR warning", () => {
    const s = base();
    const emp = s.employment ?? null;
    if (!emp) return;
    const key = `workplace:${emp.id}:${emp.boss.id}`;
    s.relationshipScores = { ...s.relationshipScores, [key]: 20 };
    runRomance(s, ["romance", "flirt", ...key.split(":")], deps, nope);
    expect(s.employment!.warnings).toBe(1);
  });
});
