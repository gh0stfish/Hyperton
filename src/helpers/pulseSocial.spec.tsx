import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { ASSESSMENT, createDating, generateCitizen, joinPulse } from "./pulseDating";
import type { Answers, ProfileInput } from "./pulseDating";
import type { GameState } from "./gameEngine";
import { confrontBlackLabel, ensurePulseSocial, investigateWithBlackLabel, sanitizePulseSocial, choosePulseReply, resolvePulseOneNightOffer } from "./pulseSocial";

const answers: Answers = Object.fromEntries(ASSESSMENT.map((q) => [q.id, 1]));
const input: ProfileInput = { displayName: "Tester", bio: "Hello", hobbies: ["gym", "cooking", "movies"], intent: "love", interestedIn: "everyone" };
const base = { name: "Tester", gender: "Female", age: 25, day: 4, looks: 90, money: 50000, happiness: 70, relationshipScores: {}, skills: { charisma: { level: 4, xp: 0 } } } as unknown as GameState;
const joined = () => joinPulse({ ...base, pulseDating: createDating() }, input, answers);

describe("Pulse social layer", () => {
  it("sanitizes persistent match, chat, flag and report data", () => {
    const fixed = sanitizePulseSocial({
      matches: ["date:2", "bad"],
      chats: { "date:2": { status: "active", stage: 1, relationship: 61, trust: 72, createdDay: 2, lastDay: 3, messages: [{ id: "m1", from: "npc", text: "Hey", day: 2 }] } },
      flags: [{ id: "f1", npcId: "date:2", severity: "yellow", title: "Watch this", detail: "Recorded", day: 3, source: "conversation" }],
      reports: { "date:2": { day: 3, finding: "A verified fictional clue.", confrontation: "Can we talk?", status: "unconfronted" } },
    });
    expect(fixed.matches).toEqual(["date:2"]);
    expect(fixed.chats["date:2"].messages[0].text).toBe("Hey");
    expect(fixed.flags.length).toBe(1);
    expect(fixed.reports["date:2"].finding).toContain("verified");
  });

  it("charges for Black Label, creates a report, and opens a confrontation branch", () => {
    const initial = joined();
    const npc = generateCitizen(initial.pulseDating!.poolSeed, 2);
    const social = { ...ensurePulseSocial(initial.pulseDating), matches: [npc.id] };
    const matched = { ...initial, money: 50000, pulseDating: { ...initial.pulseDating!, social } };
    const investigated = investigateWithBlackLabel(matched, npc.id);
    expect(investigated.money).toBe(25000);
    expect(ensurePulseSocial(investigated.pulseDating).reports[npc.id]).toBeDefined();
    const confronted = confrontBlackLabel(investigated, npc.id);
    const thread = ensurePulseSocial(confronted.pulseDating).chats[npc.id];
    expect(thread.stage).toBe(3);
    expect(thread.messages[thread.messages.length - 1].text).toContain("Where did you hear that");
    const replied = choosePulseReply(confronted, npc.id, "apologise");
    expect(ensurePulseSocial(replied.pulseDating).chats[npc.id].stage).toBe(4);
  });

  it("requires explicit player consent before a one-night outcome is recorded", () => {
    const initial = joined();
    const npc = generateCitizen(initial.pulseDating!.poolSeed, 4);
    const thread = {
      npcId: npc.id, status: "one_night_offer" as const, stage: 3, relationship: 70, trust: 75,
      createdDay: 2, lastDay: 4, secondChanceDay: null, messages: [{ id: "offer", from: "npc" as const, text: "Would you like to spend tonight together?", day: 4 }],
    };
    const social = { ...ensurePulseSocial(initial.pulseDating), matches: [npc.id], chats: { [npc.id]: thread } };
    const matched = { ...initial, pulseDating: { ...initial.pulseDating!, social } };
    expect(ensurePulseSocial(matched.pulseDating).chats[npc.id].status).toBe("one_night_offer");
    const declined = resolvePulseOneNightOffer(matched, npc.id, false);
    expect(ensurePulseSocial(declined.pulseDating).chats[npc.id].status).toBe("declined");
    const accepted = resolvePulseOneNightOffer(matched, npc.id, true);
    expect(ensurePulseSocial(accepted.pulseDating).chats[npc.id].status).toBe("one_night");
    expect(ensurePulseSocial(accepted.pulseDating).chats[npc.id].messages.length).toBe(3);
  });

  it("does not create a match from an unmatched profile or spend money when the package is unaffordable", () => {
    const initial = joined();
    const npc = generateCitizen(initial.pulseDating!.poolSeed, 3);
    const social = ensurePulseSocial(initial.pulseDating);
    const state = { ...initial, money: 100, pulseDating: { ...initial.pulseDating!, social } };
    expect(investigateWithBlackLabel(state, npc.id)).toBe(state);
  });
});
