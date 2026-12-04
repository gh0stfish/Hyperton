// Acceptance tests from the "Superpowers, Hero Registration & Criminal Systems" brief, section 8.
import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { LOCATIONS, advanceTime, hydrate, newGameState, performAction, travelTo } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { BALANCE } from "./balance";
import { awaken, originOf, runOrigin, tickOrigins } from "./origins";
import { GEAR, confiscateGear, gearItems, makeGear, releaseEvidence, runGear, techOf, tickGear, wearGear } from "./gear";
import { assess, onRegisteredMission, registryOf, runRegistration } from "./registration";
import { crimeOf, repTier, runCrime, tickCrime } from "./crime";
import { lawOf, runLaw, tickLaw } from "./law";
import { DISTRICTS, placeAccess } from "./world";
import { edgeOf, heroShell, runPower, tickIdentity } from "./heroSystem";
import { MISSIONS, sanitizePatrol } from "./missions";
import { pathSteps } from "./heroPath";

const always = (v: number) => () => v;
const gain = () => "";

function base(extra: Partial<GameState> = {}): GameState {
  const snap = newGameState("Brief Tester", generateLore("Brief Tester"), { age: 26 });
  return hydrate({ ...snap.state, tutorialStage: "complete", hour: 10, energy: 90, health: 90, hunger: 90, money: 2000, ...extra });
}

function hero(s: GameState, opts: { powered?: boolean; strong?: boolean } = {}): GameState {
  if (opts.powered) { awaken(s, "study"); s.hero = { ...s.hero!, power: "speed", choices: [], nodes: ["core"] }; }
  if (opts.strong) {
    for (const k of ["fighting", "fitness", "intelligence", "discipline"] as const) s.skills = { ...s.skills, [k]: { level: 6, xp: 0 } };
    s.fitness = 100;
  }
  const h = s.hero ?? heroShell(s);
  s.hero = { ...h, persona: { name: "Night Lark", alignment: "Hero", suit: { style: "domino", color: "#ff0000", trim: "#00ff00", cape: false }, createdDay: s.day }, patrol: sanitizePatrol(opts.strong ? { done: 12, saves: 12 } : {}) };
  return s;
}

describe("brief: superpower acquisition", () => {
  it("a long ordinary life never hands out a power by itself", () => {
    const s = base();
    advanceTime(s, 24 * 150);
    expect(s.powers).toBe(false);
  });

  it("one power per character: a second awakening is refused everywhere", () => {
    const s = base({ location: "lab" });
    expect(awaken(s, "study")).toBe(true);
    expect(awaken(s, "accident")).toBe(false);
    expect(runOrigin(s, ["origin", "study"], always(0)).failed).toBe(true);
    s.powerOrigin = { ...originOf(s), offer: { day: s.day, kind: "debt", until: s.day + 3, accepted: true, asked: false } };
    s.location = "govlab";
    expect(runOrigin(s, ["origin", "procedure"], always(0)).failed).toBe(true);
  });

  it("no mutation: the chosen power can never change", () => {
    const s = base();
    awaken(s, "study");
    const first = s.hero!.choices[0];
    runPower(s, "choose", first);
    expect(s.hero!.power).toBe(first);
    expect(runPower(s, "choose", s.hero!.choices[1] ?? "volt").failed).toBe(true);
    expect(s.hero!.power).toBe(first);
  });

  it("Aether studies are uncertain: a whole study can end with nothing", () => {
    let s = base({ location: "lab" });
    for (let i = 0; i < BALANCE.origins.studySessions; i++) {
      const res = runOrigin(s, ["origin", "study"], always(0.99));
      expect(res.failed).toBeFalsy();
      s = { ...s, day: s.day + 1, energy: 90, health: 90 };
    }
    expect(s.powers).toBe(false);
    expect(originOf(s).studiesDone).toBe(1);
    // The lab doesn't recruit again straight away.
    expect(runOrigin(s, ["origin", "study"], always(0)).failed).toBe(true);
  });

  it("training improves human ability but never grants a power", () => {
    let s = base({ location: "dojo" });
    for (let i = 0; i < 12; i++) s = performAction({ ...s, energy: 90, hunger: 90, money: 500, hour: 10 }, 0, "place:dojo:class").state;
    expect(s.skills.fighting.level).toBeGreaterThan(2);
    expect(s.powers).toBe(false);
    expect(s.hero?.power ?? null).toBe(null);
  });

  it("a desperate character can rarely be approached by the government; a comfortable one never is", () => {
    const s = base({ loan: BALANCE.origins.govDebtThreshold + 100 });
    const logs: string[] = [];
    tickOrigins(s, logs, always(0.99));
    expect(originOf(s).offer).toBe(null);
    tickOrigins(s, logs, always(0));
    expect(originOf(s).offer?.kind).toBe("debt");
    const fine = base();
    tickOrigins(fine, logs, always(0));
    expect(originOf(fine).offer).toBe(null);
  });

  it("the offer is a choice, and the facility only opens to those who accept", () => {
    const s = base({ loan: 9000 });
    tickOrigins(s, [], always(0));
    expect(placeAccess(s, "govlab").ok).toBe(false);
    runOrigin(s, ["origin", "offer", "accept"]);
    expect(placeAccess(s, "govlab").ok).toBe(true);
    s.location = "govlab";
    const res = runOrigin(s, ["origin", "procedure"], always(0.5));
    expect(res.failed).toBeFalsy();
    expect(s.loan).toBe(0);
    expect(placeAccess(s, "govlab").ok).toBe(false);
  });
});

describe("brief: technology", () => {
  it("gear can be bought, worn down, destroyed, lost, found again, confiscated and returned", () => {
    const s = base({ location: "techhub" });
    expect(runGear(s, ["gear", "buy", "drone"], { gainSkill: gain, backRoomOpen: false }).failed).toBeFalsy();
    s.inventory = [...s.inventory, makeGear("stunner", s, { seq: 1 })];
    expect(edgeOf(s)).toBe("tech");
    for (let i = 0; i < 6; i++) wearGear(s, always(0.99));
    expect(gearItems(s).some((i) => (i.condition ?? 100) === 0)).toBe(true);
    wearGear(s, always(0));
    expect(techOf(s).lost.length).toBe(1);
    s.location = "scrapyard";
    runGear(s, ["gear", "scavenge"], { gainSkill: gain, backRoomOpen: false }, always(0));
    expect(techOf(s).lost.length).toBe(0);
    const n = gearItems(s).length;
    expect(confiscateGear(s)).toBe(n);
    expect(gearItems(s).length).toBe(0);
    releaseEvidence(s);
    expect(gearItems(s).length).toBe(n);
  });

  it("burglars can take gear from cheap housing", () => {
    const s = base();
    s.inventory = [...s.inventory, makeGear("grapple", s, { seq: 2 })];
    tickGear(s, [], always(0));
    expect(gearItems(s).length).toBe(0);
    expect(techOf(s).lost[0].gear).toBe("grapple");
  });

  it("gear never sets the powers flag", () => {
    const s = base();
    s.inventory = [...s.inventory, makeGear("exo", s, { seq: 3 })];
    expect(s.powers).toBe(false);
    expect(GEAR.exo.perks.combat).toBeGreaterThan(0);
  });
});

describe("brief: hero registration", () => {
  it("you apply in person at Power Watch HQ", () => {
    let s = hero(base({ hour: 9 }), { strong: true });
    s = travelTo(s, "powerwatch").state;
    expect(s.location).toBe("powerwatch");
    s = performAction({ ...s, energy: 90 }, 0, "reg:apply").state;
    expect(registryOf(s).status).toBe("testing");
  });

  it("a powered applicant can fail; an unpowered one can pass on ability", () => {
    const p = hero(base({ location: "powerwatch" }), { powered: true });
    runRegistration(p, ["reg", "apply"]);
    for (let i = 0; i < 3; i++) runRegistration(p, ["reg", "act", "0"], always(0.99));
    expect(registryOf(p).status).toBe("none");

    const u = hero(base({ location: "powerwatch" }), { strong: true });
    expect(assess(u).powered).toBe(false);
    runRegistration(u, ["reg", "apply"]);
    for (let i = 0; i < 3; i++) runRegistration(u, ["reg", "act", "1"], always(0));
    expect(registryOf(u).status).toBe("registered");
    expect(registryOf(u).licenseNo).toContain("PW-");
  });

  it("after failing, the retake waits five in-game days", () => {
    const s = hero(base({ location: "powerwatch" }), { strong: true });
    runRegistration(s, ["reg", "apply"]);
    for (let i = 0; i < 3; i++) runRegistration(s, ["reg", "act", "1"], always(0.99));
    expect(registryOf(s).retakeDay).toBe(s.day + 5);
    for (let d = 1; d < 5; d++) expect(runRegistration({ ...s, day: s.day + d }, ["reg", "apply"]).failed).toBe(true);
    expect(runRegistration({ ...s, day: s.day + 5 }, ["reg", "apply"]).failed).toBeFalsy();
  });

  it("five qualifying critical failures revoke the licence; ordinary failures don't count", () => {
    const s = hero(base(), { strong: true });
    s.registry = { ...registryOf(s), status: "registered", licenseNo: "PW-1234" };
    const easy = MISSIONS.find((m) => !m.story && m.danger < BALANCE.registration.criticalDanger)!;
    const hard = MISSIONS.find((m) => !m.story && m.danger >= BALANCE.registration.criticalDanger)!;
    for (let i = 0; i < 6; i++) onRegisteredMission(s, easy, "x", 0);
    expect(registryOf(s).criticalFailures).toBe(0);
    for (let i = 0; i < 4; i++) onRegisteredMission(s, hard, "x", 0);
    expect(registryOf(s).status).toBe("registered");
    onRegisteredMission(s, hard, "x", 0);
    expect(registryOf(s).status).toBe("revoked");
  });

  it("being caught at crime costs a registered hero the licence", () => {
    const s = hero(base({ location: "downtown", hour: 11 }), { strong: true });
    s.registry = { ...registryOf(s), status: "registered", licenseNo: "PW-1234" };
    runCrime(s, ["crime", "do", "pickpocket"], { gainSkill: gain }, always(0));
    expect(registryOf(s).status).toBe("revoked");
  });
});

describe("brief: crime", () => {
  it("the Crime menu's activities happen at real places and pay out", () => {
    const s = base({ location: "downtown", hour: 11 });
    const before = s.money;
    const after = performAction(s, 0, "crime:do:pickpocket").state;
    expect(crimeOf(after).committed).toBe(1);
    // A clean job pays out (rolls: success, not identified, mid-range pay).
    const rolls = [0, 0.99, 0.5];
    let i = 0;
    const clean = base({ location: "downtown", hour: 11 });
    runCrime(clean, ["crime", "do", "pickpocket"], { gainSkill: gain }, () => rolls[i++] ?? 0.99);
    expect(clean.money).toBeGreaterThan(before);
    expect(performAction(base({ location: "park" }), 0, "crime:do:pickpocket").logs[0]).toContain("Downtown");
  });

  it("criminal reputation is separate from public reputation, and fades when you stop", () => {
    const s = base({ location: "downtown", hour: 11 });
    const rep = s.reputation;
    for (let i = 0; i < 6; i++) runCrime(s, ["crime", "do", "pickpocket"], { gainSkill: gain }, always(0.5));
    expect(crimeOf(s).rep).toBeGreaterThan(0);
    expect(s.reputation).toBe(rep);
    const high = crimeOf(s).rep;
    for (let d = 1; d <= BALANCE.crime.decayGraceDays + 5; d++) { s.day += 1; tickCrime(s, [], always(0.99)); }
    expect(crimeOf(s).rep).toBeLessThan(high);
    expect(repTier(0).label).toBe("Nobody");
  });

  it("an organisation can be founded at the hideout, and its HQ is a real place", () => {
    const s = base({ location: "hideout", hour: 21, money: 5000 });
    s.crime = { ...crimeOf(s), rep: BALANCE.crime.orgMinRep };
    expect(placeAccess(s, "orghq").ok).toBe(false);
    expect(runCrime(s, ["crime", "org", "found", "Night Shift"], { gainSkill: gain }).failed).toBeFalsy();
    expect(crimeOf(s).org?.name).toBe("Night Shift");
    expect(placeAccess(s, "orghq").ok).toBe(true);
    const moved = travelTo(s, "orghq").state;
    expect(moved.location).toBe("orghq");
    runCrime(moved, ["crime", "org", "recruit"], { gainSkill: gain }, always(0.3));
    expect(crimeOf(moved).org!.members.length).toBe(1);
    expect(runCrime(moved, ["crime", "org", "op"], { gainSkill: gain }, always(0.5)).failed).toBeFalsy();
  });
});

describe("brief: law, framing, prison", () => {
  it("a framed player is summoned, can be arrested, tried, imprisoned and can escape", () => {
    const s = base();
    s.crime = { ...crimeOf(s), rep: 40 };
    tickLaw(s, [], always(0));
    expect(lawOf(s).summons?.charge.framed).toBe(true);
    s.location = "police";
    runLaw(s, ["law", "answer", "silent"], { gainSkill: gain }, always(0.99));
    expect(lawOf(s).custody?.stage).toBe("held");
    expect(s.location).toBe("police");
    // Locked in: no travel.
    expect(travelTo(s, "park").state.location).toBe("police");
    const court = { ...s, day: s.day + 1, hour: 10 };
    runLaw(court, ["law", "plead", "notguilty"], { gainSkill: gain }, always(0.99));
    expect(lawOf(court).custody?.stage).toBe("prison");
    expect(court.location).toBe("prison");
    expect(crimeOf(court).convictions).toBe(1);
    runLaw(court, ["law", "escape", "tunnel"], { gainSkill: gain }, always(0));
    expect(lawOf(court).custody?.stage).toBe("fugitive");
  });

  it("sentences end and you walk out", () => {
    const s = base();
    s.law = { ...lawOf(s), custody: { stage: "prison", charge: { name: "theft", severity: 2, framed: false }, since: s.day, courtDay: s.day, releaseDay: s.day + 1, lawyer: false, evidence: 50, ateDay: 0, workedDay: 0 } };
    s.location = "prison";
    s.day += 1;
    tickLaw(s, [], always(0.99));
    expect(lawOf(s).custody).toBe(null);
    expect(s.location).toBe("home");
  });

  it("a fugitive can turn themselves in, and goes back into custody", () => {
    const s = base({ location: "police" });
    s.law = { ...lawOf(s), custody: { stage: "fugitive", charge: { name: "theft", severity: 2, framed: false }, since: s.day, courtDay: s.day, releaseDay: s.day + 3, lawyer: false, evidence: 50, ateDay: 0, workedDay: 0 } };
    const after = performAction(s, 0, "law:surrender").state;
    expect(lawOf(after).custody?.stage).toBe("held");
  });
});

describe("brief: identity, world and saves", () => {
  it("an unpowered masked hero uses the existing secret identity system", () => {
    const s = hero(base(), { strong: true });
    expect(edgeOf(s)).toBe("trained");
    s.hero = { ...s.hero!, sightings: 5 };
    tickIdentity(s, []);
    expect(s.hero!.exposure).toBeGreaterThan(0);
  });

  it("every required location exists on the map and in a district", () => {
    const required = ["powerwatch", "lab", "govlab", "hospital", "gym", "dojo", "workshop", "techhub", "rnd", "scrapyard", "pawnshop", "police", "court", "prison", "hideout", "orghq"];
    const ids = new Set(LOCATIONS.map((l) => l.id));
    const mapped = new Set(DISTRICTS.flatMap((d) => d.places));
    for (const id of required) { expect(ids.has(id)).toBe(true); expect(mapped.has(id)).toBe(true); }
    for (const l of LOCATIONS) expect(mapped.has(l.id)).toBe(true);
  });

  it("the hero path no longer promises powers", () => {
    const steps = pathSteps(base());
    expect(steps[0].id).toBe("edge");
    expect(steps.some((x) => x.id === "choose")).toBe(false);
  });

  it("new state survives a save round trip, and old saves load without it", () => {
    const s = hero(base({ location: "downtown", hour: 11 }), { strong: true });
    runCrime(s, ["crime", "do", "pickpocket"], { gainSkill: gain }, always(0.5));
    s.registry = { ...registryOf(s), status: "registered", licenseNo: "PW-4321" };
    s.inventory = [...s.inventory, makeGear("armor", s, { seq: 9 })];
    const back = hydrate(JSON.parse(JSON.stringify(s)));
    expect(registryOf(back).licenseNo).toBe("PW-4321");
    expect(crimeOf(back).committed).toBe(1);
    expect(gearItems(back).length).toBe(1);
    expect(back.hero?.persona?.name).toBe("Night Lark");
    const old = JSON.parse(JSON.stringify(base()));
    delete old.crime; delete old.registry; delete old.law; delete old.powerOrigin; delete old.tech;
    const loaded = hydrate(old);
    expect(crimeOf(loaded).rep).toBe(0);
    expect(registryOf(loaded).status).toBe("none");
  });
});

describe("release check: custody and the hospital", () => {
  const prisoner = () => {
    const s = base({ location: "prison", hour: 14 });
    s.law = { ...lawOf(s), custody: { stage: "prison", charge: { name: "robbery", severity: 3, framed: false }, since: s.day, courtDay: s.day, releaseDay: s.day + 6, lawyer: false, evidence: 60, ateDay: 0, workedDay: 0 } };
    return s;
  };

  it("a prisoner who collapses is treated in the infirmary and stays in their cell", () => {
    const s = prisoner();
    s.health = 5;
    const after = performAction(s, 0, "wait").state;
    expect(after.location).toBe("prison");
    expect(after.hospitalUntil).toBe(0);
    expect(after.health).toBeGreaterThanOrEqual(30);
  });

  it("an older save with a prisoner stuck in the hospital is put back in the cell", () => {
    const s = prisoner();
    const stuck = hydrate(JSON.parse(JSON.stringify({ ...s, location: "hospital", hospitalUntil: 999 })));
    expect(stuck.location).toBe("prison");
    expect(stuck.hospitalUntil).toBe(0);
  });
});
