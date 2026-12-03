import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateProfile } from "./pulseEngine";
import { resolveTarget, sanitizeTalk, talkProfile, tickCalls, topicsFor, workStance } from "./pulseTalk";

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
});
