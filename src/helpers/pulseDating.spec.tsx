import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { ASSESSMENT, DAILY_SWIPES, attraction, compatibility, createDating, generateCitizen, genderFromText, isComplete, joinPulse, npcFromId, peekDeck, sanitizeDating, scoreAssessment, summarizePersonality, swipeDeck, swipesLeft, updatePulseProfile, validateProfileInput } from "./pulseDating";
import type { Answers, ProfileInput } from "./pulseDating";
import type { GameState } from "./gameEngine";

const player = { name: "Tester", gender: "Female", age: 27, day: 4, looks: 60 } as unknown as GameState;
const all = (n: number): Answers => Object.fromEntries(ASSESSMENT.map((q) => [q.id, n]));
const input: ProfileInput = { displayName: "Test", bio: "Hi", hobbies: ["gym", "cooking", "movies"], intent: "love", interestedIn: "everyone" };
const joined = () => joinPulse(player, input, all(1));

describe("PULSE dating", () => {
  it("generates the same resident for the same seed and index, always a woman or a man", () => {
    const npcs = Array.from({ length: 60 }, (_, i) => generateCitizen("s1", i));
    expect(generateCitizen("s1", 7)).toEqual(npcs[7]);
    expect(npcs.every((n) => (n.gender === "woman" && n.kind === "woman") || (n.gender === "man" && n.kind === "man"))).toBe(true);
    expect(new Set(npcs.map((n) => n.gender)).size).toBe(2);
    expect(npcs.every((n) => n.age >= 18 && n.pulse.traits.length >= 2 && n.hobbies.length >= 3)).toBe(true);
    expect(new Set(npcs.map((n) => n.intent)).size).toBeGreaterThan(1);
    expect(new Set(npcs.map((n) => n.looks)).size).toBeGreaterThan(10);
  });

  it("scores the assessment and needs every answer", () => {
    expect(isComplete({})).toBe(false);
    expect(isComplete(all(0))).toBe(true);
    const out = scoreAssessment(all(0));
    expect(out.personality.sociability).toBeGreaterThan(50);
    expect(scoreAssessment({}).personality.empathy).toBe(50);
    expect(summarizePersonality(out.personality, out.extras).archetype.length).toBeGreaterThan(0);
  });

  it("creates and edits an account without touching the assessed personality", () => {
    const j = joined();
    const profile = j.pulseDating!.profile!;
    expect(profile.createdDay).toBe(4);
    expect(j.pulseDating!.playerPulse!.personality.empathy).toBe(profile.personality.empathy);
    expect(joinPulse(player, input, {})).toBe(player);
    expect(joinPulse(j, input, all(2))).toBe(j);
    const edited = updatePulseProfile(j, { ...input, bio: "New bio", intent: "casual" });
    expect(edited.pulseDating!.profile!.intent).toBe("casual");
    expect(edited.pulseDating!.profile!.personality).toEqual(profile.personality);
    expect(validateProfileInput({ ...input, hobbies: ["gym"] })).toContain("at least");
  });

  it("limits swipes to 20 per game day, persists likes and passes, and resets on a new day", () => {
    let s = joined();
    expect(swipesLeft(s.pulseDating, s.day)).toBe(DAILY_SWIPES);
    const first = peekDeck(s.pulseDating!, "everyone", 1)[0];
    s = swipeDeck(s, "like");
    expect(s.pulseDating!.liked.map((l) => l.id)).toEqual([first.id]);
    expect(peekDeck(s.pulseDating!, "everyone", 1)[0].id).not.toBe(first.id);
    for (let i = 1; i < DAILY_SWIPES; i++) s = swipeDeck(s, i % 2 ? "pass" : "like");
    expect(swipesLeft(s.pulseDating, s.day)).toBe(0);
    const stuck = swipeDeck(s, "like");
    expect(stuck).toBe(s);
    expect(s.pulseDating!.liked.length + s.pulseDating!.passed.length).toBe(DAILY_SWIPES);
    const tomorrow = { ...s, day: s.day + 1 } as GameState;
    expect(swipesLeft(tomorrow.pulseDating, tomorrow.day)).toBe(DAILY_SWIPES);
    expect(swipeDeck(tomorrow, "pass")).not.toBe(tomorrow);
    expect(npcFromId(s.pulseDating!, first.id)!.name).toBe(first.name);
  });

  it("respects who the player wants to see", () => {
    const d = { ...createDating(), poolSeed: "x" };
    expect(peekDeck(d, "women", 10).every((n) => n.gender === "woman")).toBe(true);
    expect(peekDeck(d, "men", 10).every((n) => n.gender === "man")).toBe(true);
  });

  it("keeps compatibility and attraction separate", () => {
    const p = joined().pulseDating!.profile!;
    const people = Array.from({ length: 40 }, (_, i) => generateCitizen("c", i));
    const percents = people.map((n) => compatibility(p, n).percent);
    expect(Math.max(...percents)).toBeGreaterThan(Math.min(...percents) + 15);
    expect(percents.every((c) => c >= 4 && c <= 99)).toBe(true);
    // Same person, different looks: attraction moves, compatibility does not.
    const n = people.find((x) => x.attractedTo.includes("woman"))!;
    expect(attraction(n, 90, "woman", "k")).toBeGreaterThan(attraction(n, 10, "woman", "k"));
    expect(compatibility(p, n).percent).toBe(compatibility(p, n).percent);
    // Someone not attracted to the player's gender has zero attraction however good the looks.
    const straightMan = people.find((x) => x.gender === "man" && x.attractedTo.length === 1 && x.attractedTo[0] === "woman")!;
    expect(attraction(straightMan, 100, "man", "k")).toBe(0);
  });

  it("repairs junk saves and round-trips a real one", () => {
    expect(sanitizeDating(undefined)).toBeUndefined();
    const fixed = sanitizeDating({ poolSeed: 5, cursor: -4, swipes: { day: 2, used: 999 }, liked: [{ id: "date:3", day: 1 }, { id: "bad" }], passed: ["date:1", 7], profile: { displayName: "", hobbies: ["gym", "nope"], intent: "weird", answers: { q1: 9 } }, npcs: { a: { intent: "bad", active: false } } })!;
    expect(fixed.profile!.hobbies).toEqual(["gym"]);
    expect(fixed.profile!.intent).toBe("love");
    expect(fixed.cursor).toBe(0);
    expect(fixed.swipes.used).toBe(DAILY_SWIPES);
    expect(fixed.liked).toEqual([{ id: "date:3", day: 1 }]);
    expect(fixed.passed).toEqual(["date:1"]);
    expect(fixed.playerPulse).not.toBeNull();
    expect(fixed.npcs.a).toEqual({ active: false });
    const s = swipeDeck(joined(), "like");
    expect(sanitizeDating(JSON.parse(JSON.stringify(s.pulseDating)))).toEqual(s.pulseDating);
  });

  it("maps free-text gender", () => {
    expect(genderFromText("Female")).toBe("woman");
    expect(genderFromText("male")).toBe("man");
    expect(genderFromText("Non-binary")).toBe("nonbinary");
    expect(genderFromText("")).toBe("unspecified");
  });
});
