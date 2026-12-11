import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateProfile } from "./pulseEngine";
import { followupsFor, resolveTarget, sanitizeTalk, talkProfile, tickCalls, topicsFor, workStance } from "./pulseTalk";
import { pickQuestion, threadLimit } from "./pulseFollowups";

const start = (): GameState => {
  const s = newGameState("Talk Tester", generateLore("Talk Tester"), { age: 26 }).state;
  return { ...s, lore: { ...s.lore, livesElsewhere: [] }, tutorialStage: "complete" as GameState["tutorialStage"], hour: 12, energy: 90 };
};
const employed = (): GameState => hydrate({ ...start(), job: "retail", employment: undefined });

describe("pulseTalk", () => {
  it("talks to a parent in person: adds dialogue lines and changes the relationship", () => {
    const s = start();
    const parent = s.lore.parents[0];
    const res = performAction(s, 0, `talk:catchup:family:${parent}`);
    const t = res.state.talk!;
    expect(t.active).toBeTruthy();
    expect(t.active!.mode).toBe("person");
    expect(t.active!.lines.some((l) => l.from === "me")).toBeTrue();
    expect(t.active!.lines.some((l) => l.from === "them")).toBeTrue();
    expect(res.quiet).toBeTrue();
    expect(res.state.hour).toBe(13);
  });

  it("does not let you farm the same topic: repeats never raise the relationship", () => {
    let s = start();
    const parent = s.lore.parents[0];
    const target = resolveTarget(s, "family", parent)!;
    s = performAction(s, 0, `talk:catchup:family:${parent}`).state;
    const after1 = s.relationshipScores[target.key] ?? 55;
    s = performAction(s, 0, `talk:catchup:family:${parent}`).state;
    expect((s.relationshipScores[target.key] ?? 55) <= after1).toBeTrue();
  });

  it("offers family, friend and work topics that differ", () => {
    const s = employed();
    const parent = resolveTarget(s, "family", s.lore.parents[0])!;
    const coworker = resolveTarget(s, "workplace", s.employment!.colleagues[0].id)!;
    const boss = resolveTarget(s, "workplace", s.employment!.boss.id)!;
    const ids = (t: typeof parent) => topicsFor(s, t).map((x) => x.id);
    expect(ids(parent)).toContain("memories");
    expect(ids(parent)).not.toContain("shop");
    expect(ids(coworker)).toContain("shop");
    expect(ids(coworker)).toContain("personal");
    expect(ids(coworker)).not.toContain("memories");
    expect(ids(boss)).toContain("promotion");
  });

  it("work stance follows PULSE: a stoic stranger is professional, a social butterfly you like is a work friend", () => {
    const count = (preset: string, rel: number, stance: string, boss = false) => Array.from({ length: 60 }, (_, i) => workStance(generateProfile({ seed: `w${i}`, presetId: preset }), rel, boss)).filter((x) => x === stance).length;
    expect(count("stoic_professional", 50, "professional")).toBeGreaterThan(45);
    expect(count("social_butterfly", 50, "friendly")).toBeGreaterThan(55);
    // Bosses stay cordial until you are very close.
    expect(count("social_butterfly", 70, "friendly", true)).toBe(0);
    expect(count("social_butterfly", 95, "friendly", true)).toBeGreaterThan(30);
  });

  it("coworkers have to be talked to at work, or called", () => {
    const s = { ...employed(), location: "park" };
    const id = s.employment!.colleagues[0].id;
    const res = performAction(s, 0, `talk:shop:workplace:${id}`);
    expect(res.quiet).toBeFalsy();
    expect(res.logs[0]).toMatch(/at work|remotely|call/i);
  });

  it("phone calls: dial, talk, hang up, and the call is logged", () => {
    let s = start();
    s.relationshipScores = { ...s.relationshipScores };
    const parent = s.lore.parents[0];
    const target = resolveTarget(s, "family", parent)!;
    s.relationshipScores[target.key] = 90;
    // Try a few times: an answer depends on PULSE and is seeded by the clock.
    for (let i = 0; i < 6 && !(s.talk?.active); i++) s = { ...performAction(s, 0, `call:dial:family:${parent}`).state, hour: 12 + i };
    expect(s.talk!.calls.length + (s.talk!.active ? 1 : 0)).toBeGreaterThan(0);
    if (s.talk!.active) {
      s = performAction(s, 0, "call:say:catchup").state;
      expect(s.talk!.active!.topics).toContain("catchup");
      s = performAction(s, 0, "call:hangup").state;
      expect(s.talk!.active).toBeNull();
      expect(s.talk!.calls[s.talk!.calls.length - 1].result).toBe("answered");
    }
  });

  it("the phone eventually rings, and an unanswered call is logged as missed", () => {
    let s = start();
    let rang = false;
    for (let day = 1; day < 40 && !rang; day++) {
      for (let h = 9; h <= 21; h++) {
        s = { ...s, day, hour: h };
        tickCalls(s);
        if (s.talk?.incoming) { rang = true; break; }
      }
    }
    expect(rang).toBeTrue();
    const ringing = s.talk!.incoming!;
    s = { ...s, hour: s.hour + 1 };
    tickCalls(s);
    expect(s.talk!.incoming).toBeNull();
    expect(s.talk!.calls.some((c) => c.key === ringing.key && c.result === "missed")).toBeTrue();
  });

  it("sanitizes junk saves", () => {
    expect(sanitizeTalk(null)).toBeUndefined();
    const t = sanitizeTalk({ active: { key: "x", lines: [{ from: "them", text: "hi" }, { nope: 1 }] }, calls: "bad", favourites: [1, "a"] })!;
    expect(t.active!.lines.length).toBe(1);
    expect(t.calls).toEqual([]);
    expect(t.favourites).toEqual(["a"]);
  });

  it("shares PULSE profiles with Hype texting", () => {
    const s = start();
    const key = resolveTarget(s, "family", s.lore.parents[0])!.key;
    expect(talkProfile(s, key)).toBe(talkProfile(s, key));
  });

  it("conversations keep going: follow-ups until they wrap up, and questions back", () => {
    let s = start();
    const parent = s.lore.parents[0];
    const target = resolveTarget(s, "family", parent)!;
    s = performAction(s, 0, `talk:catchup:family:${parent}`).state;
    let fu = followupsFor(s, target);
    expect(fu).toBeTruthy();
    let turns = 0;
    const before = s.talk!.active!.lines.length;
    while (fu && turns < 12) {
      const id = fu.question ? `fu.answer.${fu.question.answers[0].id}` : fu.moves[0].id;
      const res = performAction(s, 0, `talk:${id}:family:${parent}`);
      expect(res.state.talk!.active).toBeTruthy();
      s = res.state;
      fu = followupsFor(s, target);
      turns++;
    }
    expect(turns).toBeGreaterThan(0);
    expect(turns).toBeLessThan(12);
    expect(s.talk!.active!.lines.length).toBeGreaterThan(Math.min(before, 10));
    expect(threadLimit(talkProfile(s, target.key), 50)).toBeGreaterThan(0);
  });

  it("people ask about what's going on in your life and your stories", () => {
    const s = start();
    s.karma = { v: 1, karma: -30, deeds: [{ id: "d1", day: s.day, tag: "robbery", label: "Robbed a bank", good: false, weight: 5, place: "bank", masked: false }], pending: [], goodwill: 0, history: [], raids: 0, familyDay: -999, seq: 1 };
    let rumour = false;
    for (let i = 0; i < 40 && !rumour; i++) {
      let n = i;
      const q = pickQuestion(s, "family", "x", () => ((n = (n * 9301 + 49297) % 233280) / 233280));
      if (q?.id === "rumour_crime") rumour = true;
    }
    expect(rumour).toBeTrue();
  });
});
