import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState, Item } from "./gameEngine";
import { hypeContacts, coworkerIsFriend } from "./hypeMessaging";
import { ARCS, ARC_IDS, arcSummaries, currentChapter, flag, onStoryEvents, runArc, storylinesOf, tickStorylines } from "./storylines";
import { familyReacts, karmaOf, onKarmaEvents, raidBusinesses, recordDeed, tickKarma } from "./karma";
import { deriveEvents } from "./storyEvents";
import { buildSpec, crimeGame, mgScore, passed, scoreReaction, scoreSequence, scoreTiming } from "./minigames";
import { crimeDef } from "./crime";
import { makeGear } from "./gear";
import { useEquipment } from "./equipment";
import { POWERS, POWER_IDS, heroNameIdeas } from "./heroSystem";

const base = (extra: Partial<GameState> = {}): GameState =>
  hydrate({ ...newGameState("Casey Morgan", generateLore("Casey Morgan"), { age: 25 }).state, tutorialStage: "complete", hour: 14, money: 5000, energy: 95, location: "home", ...extra });
const withRandom = <T,>(v: number, f: () => T): T => {
  const orig = Math.random;
  Math.random = () => v;
  try { return f(); } finally { Math.random = orig; }
};
const deps = { gainSkill: () => "" };
const pawn = (id: string, extra: Partial<Item> = {}): Item => ({ id: `${id}-1-0`, emoji: "?", name: id, price: 10, desc: "", category: "Gadget", ...extra });

describe("texting limits", () => {
  it("Jobber can't be texted", () => {
    const s = base();
    expect(hypeContacts(s).some((c) => c.key === "local:jobber")).toBe(false);
  });

  it("coworkers only show up once you're friends", () => {
    const s = base();
    if (!s.employment) return; // Some lives start unemployed.
    const mate = s.employment.colleagues[0];
    if (!mate) return;
    const key = `workplace:${s.employment.id}:${mate.id}`;
    s.relationshipScores = { ...s.relationshipScores, [key]: 40 };
    expect(coworkerIsFriend(s, key)).toBe(false);
    expect(hypeContacts(s).some((c) => c.key === key)).toBe(false);
    s.relationshipScores = { ...s.relationshipScores, [key]: 80 };
    expect(coworkerIsFriend(s, key)).toBe(true);
    expect(hypeContacts(s).some((c) => c.key === key)).toBe(true);
  });
});

describe("mini-games", () => {
  it("long odds make a harder game", () => {
    const s = base();
    const easy = buildSpec(s, "timing", "rescue", 0.9, "t", "t");
    const hard = buildSpec(s, "timing", "rescue", 0.15, "t", "t");
    expect(hard.zone).toBeLessThan(easy.zone);
    expect(hard.speed).toBeGreaterThan(easy.speed);
    const seqEasy = buildSpec(s, "sequence", "lock", 0.9, "t", "t");
    const seqHard = buildSpec(s, "sequence", "lock", 0.1, "t", "t");
    expect(seqHard.length).toBeGreaterThan(seqEasy.length);
    const rEasy = buildSpec(s, "reaction", "fight", 0.9, "t", "t");
    const rHard = buildSpec(s, "reaction", "fight", 0.1, "t", "t");
    expect(rHard.lifeMs).toBeLessThan(rEasy.lifeMs);
    expect(rHard.needed).toBeGreaterThan(rEasy.needed - 1);
  });

  it("gear makes the matching game easier", () => {
    const s = base();
    const plain = buildSpec(s, "sequence", "lock", 0.3, "t", "t");
    s.inventory = [...s.inventory, makeGear("lockpick", s, { seq: 1 })];
    const picked = buildSpec(s, "sequence", "lock", 0.3, "t", "t");
    expect(picked.length).toBeLessThan(plain.length);
    expect(picked.helps.length).toBeGreaterThan(0);
    s.inventory = [...s.inventory, makeGear("armor", s, { seq: 2 })];
    expect(buildSpec(s, "reaction", "fight", 0.3, "t", "t").forgive).toBe(1);
  });

  it("scores: a pass is 50 or more", () => {
    const s = base();
    const t = buildSpec(s, "timing", "rescue", 0.5, "t", "t");
    expect(passed(scoreTiming(t, [1, 1, 1]))).toBe(true);
    expect(passed(scoreTiming(t, [-1, -1, 0.5]))).toBe(false);
    const q = buildSpec(s, "sequence", "lock", 0.5, "t", "t");
    expect(passed(scoreSequence(q, q.length, 0))).toBe(true);
    expect(passed(scoreSequence(q, 1, 1))).toBe(false);
    const r = buildSpec(s, "reaction", "fight", 0.5, "t", "t");
    expect(passed(scoreReaction(r, r.targets))).toBe(true);
    expect(passed(scoreReaction(r, 0))).toBe(false);
    expect(mgScore(["crime", "do", "x", "mg", "77"], 3)).toBe(77);
    expect(mgScore(["crime", "do", "x"], 3)).toBe(null);
  });

  it("crimes pick a game that fits", () => {
    const s = base();
    expect(crimeGame(s, crimeDef("hack")!, 0.5).kind).toBe("sequence");
    expect(crimeGame(s, crimeDef("pickpocket")!, 0.5).kind).toBe("timing");
  });

  it("a played crime is decided by the score, not the dice", () => {
    const s = base({ location: "downtown", hour: 13 });
    const won = withRandom(0.99, () => performAction(s, 0, "crime:do:pickpocket:mg:100")).state;
    expect(won.crime!.record[won.crime!.record.length - 1].ok).toBe(true);
    const lost = withRandom(0.01, () => performAction(s, 0, "crime:do:pickpocket:mg:0")).state;
    expect(lost.crime!.record[lost.crime!.record.length - 1].ok).toBe(false);
  });
});

describe("karma and repercussions", () => {
  it("a crime is a deed that can come back to bite you", () => {
    const s = base({ location: "downtown", hour: 13 });
    const after = withRandom(0.01, () => performAction(s, 0, "crime:do:pickpocket").state);
    const k = karmaOf(after);
    expect(k.karma).toBeLessThan(0);
    expect(k.deeds.length).toBe(1);
    expect(k.pending.length).toBeGreaterThan(0);
  });

  it("repercussions fire when they're due", () => {
    const s = base();
    withRandom(0.01, () => recordDeed(s, "robbery", "Robbed a bank", 5));
    const due = karmaOf(s).pending;
    expect(due.length).toBeGreaterThan(0);
    s.day = Math.max(...due.map((p) => p.due)) + 1;
    const logs: string[] = [];
    for (let i = 0; i < 4; i++) withRandom(0.5, () => tickKarma(s, logs));
    expect(karmaOf(s).pending.length).toBe(0);
    expect(logs.length).toBeGreaterThan(0);
  });

  it("a police raid seals or shuts your business", () => {
    const s = base();
    s.businesses = [{ id: "b1", name: "Casey's Cafe", status: "operating", cash: 10000, reputation: 60 } as any];
    const logs: string[] = [];
    expect(raidBusinesses(s, logs, false, "test")).toBe(true);
    const b = s.businesses[0];
    expect(b.cash).toBeLessThan(10000);
    expect((b.sealedUntil ?? 0) > s.day || b.status !== "operating").toBe(true);
    raidBusinesses(s, logs, true, "test");
    expect(s.businesses[0].status === "operating").toBe(false);
  });

  it("family reacts when you're arrested", () => {
    const s = base();
    const logs: string[] = [];
    const lines = withRandom(0.5, () => familyReacts(s, logs, 3, false));
    if ((s.lore?.parents?.length ?? 0) + (s.lore?.siblings?.length ?? 0) > 0) expect(lines.length).toBeGreaterThan(0);
  });

  it("an exposed hero with a record loses the public", () => {
    const s = base();
    s.hero = { ...(s.hero ?? ({} as any)), persona: { name: "Nightjar", alignment: "Hero" } as any, fame: 60, exposure: 100 } as any;
    s.crime = { ...s.crime!, committed: 1, record: [{ day: 1, id: "robbery", ok: true, caught: false }] };
    s.reputation = 60;
    const before = s.reputation;
    onKarmaEvents(s, [{ kind: "exposed", tag: "Hero" }], [], () => 0.5);
    expect(s.reputation).toBeLessThan(before);
  });
});

describe("storylines", () => {
  it("every arc is well-formed", () => {
    for (const id of ARC_IDS) {
      const def = ARCS[id];
      expect(def.chapters.length).toBeGreaterThan(0);
      for (const ch of def.chapters) expect(ch.choices.length).toBeGreaterThan(0);
    }
  });

  it("a genuine pawn-shop coin opens a storyline, and you can play it through", () => {
    const s = base();
    s.inventory = [...s.inventory, pawn("pawn_collectible", { category: "Collectible" })];
    const after = withRandom(0.01, () => performAction(s, 0, `item:use:pawn_collectible-1-0`)).state;
    expect(flag(after, "coin_genuine")).toBe(1);
    const ch = currentChapter(after);
    expect(ch?.arc).toBe("coin");
    const choice = ch!.choices.find((c) => !c.locked)!;
    const next = performAction(after, 0, `arc:coin:${choice.id}${choice.game ? ":mg:90" : ""}`).state;
    expect(storylinesOf(next).journal.length).toBeGreaterThan(1);
    expect(storylinesOf(next).queue.length).toBe(0);
  });

  it("'not now' snoozes a chapter until tomorrow", () => {
    const s = base();
    s.storylines = { ...storylinesOf(s), flags: { coin_genuine: 1 } };
    onStoryEvents(s, [{ kind: "visit", place: "home" }], []);
    expect(currentChapter(s)?.arc).toBe("coin");
    runArc(s, ["arc", "coin", "later"]);
    expect(currentChapter(s)).toBe(null);
    tickStorylines(s, []);
    expect(currentChapter(s)).toBe(null);
    s.day += 1;
    tickStorylines(s, []);
    expect(currentChapter(s)?.arc).toBe("coin");
  });

  it("stories run side by side and feed each other", () => {
    const s = base();
    s.storylines = { ...storylinesOf(s), flags: { coin_genuine: 1, elbow_informant: 1 } };
    s.hero = { ...(s.hero ?? ({} as any)), persona: { name: "Nightjar", alignment: "Hero" } as any } as any;
    onStoryEvents(s, [{ kind: "visit", place: "home" }], []);
    const running = arcSummaries(s).filter((a) => a.status === "active").map((a) => a.id);
    expect(running).toContain("coin");
    expect(running).toContain("elbow");
  });

  it("deriveEvents spots crimes, purchases and gear use", () => {
    const s = base({ location: "downtown", hour: 13 });
    const after = withRandom(0.01, () => performAction(s, 0, "crime:do:pickpocket").state);
    expect(deriveEvents(s, after, "crime:do:pickpocket", false).some((e) => e.kind === "crime")).toBe(true);
    const g = makeGear("scanner", s, { seq: 3 });
    expect(deriveEvents(s, s, `item:use:${g.id}`, false)[0]?.tag).toBe("scanner");
  });
});

describe("equipment", () => {
  it("the scanner at night scouts and hears the signal", () => {
    const s = base({ hour: 22 });
    const g = makeGear("scanner", s, { seq: 1 });
    s.inventory = [...s.inventory, g];
    const after = performAction(s, 0, `item:use:${g.id}`).state;
    expect(flag(after, "scouted")).toBe(after.day + 1);
    expect(currentChapter(after)?.arc).toBe("signal");
  });

  it("a toolkit repairs worn gear", () => {
    const s = base();
    const g = { ...makeGear("drone", s, { seq: 1 }), condition: 40 };
    s.inventory = [...s.inventory, g];
    const res = useEquipment(s, pawn("pawn_toolkit", { reusable: true }), deps);
    expect(res?.failed).toBeFalsy();
    expect(s.inventory.find((i) => i.id === g.id)!.condition).toBe(60);
  });

  it("back-alley items do something now", () => {
    const s = base();
    expect(useEquipment(s, { id: "cape", emoji: "", name: "Cape", price: 1, desc: "" }, deps)?.message).toBeTruthy();
    expect(useEquipment(s, { id: "course", emoji: "", name: "Course", price: 1, desc: "" }, deps)?.message).toBeTruthy();
    expect(flag(s, "course_read")).toBe(1);
  });
});

describe("power library", () => {
  it("has twenty powers, each with a full skill tree and names", () => {
    expect(POWER_IDS.length).toBe(20);
    for (const id of POWER_IDS) {
      const p = POWERS[id];
      expect(p.nodes.some((n) => n.id === "core")).toBe(true);
      expect(p.nodes.some((n) => n.id === "cap")).toBe(true);
      for (const n of p.nodes) for (const r of n.requires) expect(p.nodes.some((x) => x.id === r)).toBe(true);
      expect(heroNameIdeas(id, false).length).toBe(4);
      expect(heroNameIdeas(id, true).length).toBe(4);
    }
  });

  it("new powers can be chosen and change the mini-games", () => {
    const s = base({ powers: true });
    s.hero = { ...s.hero!, power: "techno", choices: [] };
    const spec = buildSpec(s, "sequence", "hack", 0.3, "t", "t");
    expect(spec.helps.some((h) => h.startsWith("Technopathy"))).toBe(true);
  });
});
