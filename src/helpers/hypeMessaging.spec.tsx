import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { advanceTime, newGameState } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateLore } from "./generateLore";
import { hypeContacts, hypeUnreadTotal, nowOf, parseText, sendHypeMessage, tickHype } from "./hypeMessaging";
import { validateLibrary } from "./pulseEngine";

const fresh = (): GameState => newGameState("Test Player", generateLore("Test Player")).state;
const copy = (s: GameState): GameState => JSON.parse(JSON.stringify(s));

describe("PULSE library", () => {
  it("covers every intent and outcome", () => {
    expect(validateLibrary().errors).toEqual([]);
  });
});

describe("Hype text parsing", () => {
  it("understands invitations, favours, apologies and greetings", () => {
    expect(parseText("Wanna grab coffee tonight?")).toEqual(jasmine.objectContaining({ intent: "hangout", activity: "coffee", slot: "tonight" }));
    expect(parseText("Could you do me a quick favour?")).toEqual(jasmine.objectContaining({ intent: "favour", size: "small" }));
    expect(parseText("I'm sorry about before")).toEqual(jasmine.objectContaining({ intent: "apologise" }));
    expect(parseText("hey!")).toEqual(jasmine.objectContaining({ intent: "greet" }));
    expect(parseText("blah blah").intent).toBeNull();
  });
});

describe("Hype messaging", () => {
  it("texting costs no time, energy or hunger", () => {
    const s = fresh();
    const key = hypeContacts(s).find((c) => c.family)!.key;
    const next = sendHypeMessage(s, key, "Hey, how are you?");
    expect(next.hour).toBe(s.hour);
    expect(next.day).toBe(s.day);
    expect(next.energy).toBe(s.energy);
    expect(next.hunger).toBe(s.hunger);
    expect(next.money).toBe(s.money);
    expect(next.hype!.threads[key].messages[0]).toEqual(jasmine.objectContaining({ from: "me", text: "Hey, how are you?" }));
    // the original state is never mutated
    expect(s.hype).toBeUndefined();
  });

  it("every reply is either instant or queued, and queued replies arrive when the clock moves", () => {
    let delayed = 0;
    let instant = 0;
    for (let i = 0; i < 40; i++) {
      const s = { ...fresh(), day: 3 + i, hour: 12 };
      const c = hypeContacts(s)[0];
      const sent = sendHypeMessage(s, c.key, "Hey, how are you?");
      const theirs = sent.hype!.threads[c.key].messages.filter((m) => m.from === "them");
      const queued = sent.hype!.pending.filter((p) => p.key === c.key);
      expect(theirs.length + queued.length).toBeGreaterThan(0);
      if (queued.length) {
        delayed++;
        const work = copy(sent);
        advanceTime(work, 12);
        const after = work.hype!.threads[c.key].messages.filter((m) => m.from === "them" && m.at <= nowOf(work));
        expect(after.length).toBeGreaterThan(0);
        // The queued replies were delivered (new texts, like life news, may have been queued since).
        expect(work.hype!.pending.some((p) => queued.some((q) => q.id === p.id))).toBe(false);
      } else instant++;
    }
    expect(delayed + instant).toBe(40);
  });

  it("never hands back a message from the future", () => {
    const s = { ...fresh(), hour: 10 };
    const c = hypeContacts(s)[0];
    const sent = sendHypeMessage(s, c.key, "Wanna grab coffee tonight?");
    for (const m of sent.hype!.threads[c.key].messages) expect(m.at).toBeLessThanOrEqual(nowOf(sent));
  });

  it("people who just became friends can be texted", () => {
    const s = fresh();
    const withFriend: GameState = { ...s, friends: [...s.friends, { name: "Mira Okafor", trait: "a joker", bond: 2, metAt: "City Park" }] };
    const friend = hypeContacts(withFriend).find((c) => c.display === "Mira Okafor");
    expect(friend).toBeTruthy();
    const sent = sendHypeMessage(withFriend, friend!.key, "Hey!");
    expect(sent.hype!.threads[friend!.key].messages[0].text).toBe("Hey!");
  });

  it("NPCs text about new news, and the first tick does not dump a backlog", () => {
    const work = copy(fresh());
    tickHype(work);
    expect(work.hype!.seeded).toBe(true);
    expect(work.hype!.pending.filter((p) => p.kind === "news").length).toBe(0);
    let sawNews = false;
    for (let i = 0; i < 40 && !sawNews; i++) {
      const w = copy(work);
      w.day = work.day + i + 1;
      w.hour = 14;
      w.newsArticles = [{ id: `a${i}`, headline: "Sentinel stopped a robbery downtown.", outletId: "hyperton-daily", category: "Superheroes", day: w.day, hour: 13, summary: "", body: "", eventKey: `e${i}`, verified: true }, ...w.newsArticles];
      tickHype(w);
      sawNews = w.hype!.pending.some((p) => p.kind === "news");
    }
    expect(sawNews).toBe(true);
  });

  it("unread badge counts the welcome text", () => {
    const work = copy(fresh());
    tickHype(work);
    expect(hypeUnreadTotal(work)).toBeGreaterThanOrEqual(1);
  });
});
