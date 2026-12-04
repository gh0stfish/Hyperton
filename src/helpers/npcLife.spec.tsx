import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { buildContacts } from "./relationships";
import { CLUE_TEXT, THEORY_CLUES, noticeClues, peopleHere, runNpcLife, tickMystery, tickNpcLives, whereabouts } from "./npcLife";
import type { ClueId } from "./npcLife";
import { dayFromDate } from "./hypertonCalendar";

const base = (): GameState => hydrate({ ...newGameState("Life Tester", generateLore("Life Tester"), { age: 28 }).state, tutorialStage: "complete", hour: 12, energy: 90 });

describe("living NPCs", () => {
  it("everyone in the city is somewhere, the same place each time you ask, and asleep at night", () => {
    const s = base();
    const c = buildContacts(s);
    for (const person of [...c.family, ...c.friends]) {
      const a = whereabouts(s, person);
      expect(whereabouts(s, person)).toEqual(a);
      expect(whereabouts(s, person, null, 3).label).toBe(person.distant ? "Out of town" : "Asleep");
    }
  });

  it("you can say hi to someone who's here, once a day", () => {
    const s = base();
    // Generated family may all live out of town; a local friend makes this deterministic.
    s.friends = [...s.friends, { name: "Robin Vale", trait: "Funny", bond: 3, metAt: "City Park" }];
    const c = buildContacts(s);
    const people = [...c.family, ...c.friends].filter((p) => !p.distant);
    // Find an hour and place where somebody is out and about.
    let found: { key: string; place: string; hour: number; day: number } | null = null;
    for (let day = s.day; day < s.day + 10 && !found; day++) for (let hour = 9; hour < 22 && !found; hour++) {
      for (const p of people) {
        const w = whereabouts({ ...s, day }, p, null, hour);
        if (w.place) { found = { key: p.key, place: w.place, hour, day }; break; }
      }
    }
    expect(found).not.toBe(null);
    const at = { ...s, day: found!.day, hour: found!.hour, location: found!.place };
    expect(peopleHere(at).some((p) => p.contact.key === found!.key)).toBe(true);
    const before = at.relationshipScores[found!.key];
    expect(runNpcLife(at, ["npc", "hi", ...found!.key.split(":")], null).failed).toBeUndefined();
    expect(at.relationshipScores[found!.key]).not.toBe(before);
    expect(runNpcLife(at, ["npc", "hi", ...found!.key.split(":")], null).failed).toBe(true);
  });

  it("people have life events, which you hear about", () => {
    const s = base();
    let count = 0;
    for (let i = 0; i < 60; i++) { s.day++; const logs: string[] = []; tickNpcLives(s, logs); count += logs.length; }
    expect(count).toBeGreaterThan(0);
    expect(s.npcLife!.events.length).toBeGreaterThan(0);
  });
});

describe("the Dwayne mystery", () => {
  it("is optional: no clues unless you go looking", () => {
    const s = base();
    expect(s.npcLife!.mystery.clues.length).toBe(0);
    for (let i = 0; i < 30; i++) { s.day++; tickMystery(s); }
    expect(s.npcLife!.mystery.clues.length).toBe(0);
  });

  it("reading the news after a Dwayne no-show gives a clue", () => {
    const s = base();
    for (let i = 0; i < 60 && !s.newsArticles.some((a) => a.eventKey?.startsWith("dw-launch-")); i++) { s.day++; tickMystery(s); }
    const logs: string[] = [];
    noticeClues(s, "news", false, logs);
    expect(s.npcLife!.mystery.clues).toContain("launch");
  });

  it("enough clues make a theory, and Clark Dwayne never confirms it", () => {
    let s = base();
    const clues: ClueId[] = ["launch", "gossip", "gala", "watch"];
    s.npcLife = { ...s.npcLife!, mystery: { clues: clues.slice(0, THEORY_CLUES - 1), theory: false, met: false } };
    expect(runNpcLife(s, ["mystery", "theory"], null).failed).toBe(true);
    s.npcLife = { ...s.npcLife!, mystery: { clues, theory: false, met: false } };
    expect(runNpcLife(s, ["mystery", "theory"], null).failed).toBeUndefined();
    // The reception is on Solen evenings, Downtown.
    s = { ...s, day: dayFromDate(1, 1, 1), hour: 19, location: "downtown" };
    const res = runNpcLife(s, ["mystery", "ask"], null);
    expect(res.failed).toBeUndefined();
    expect(res.message).not.toContain("Sentinel");
    expect(res.message).not.toMatch(/\bI am\b|\byou're right\b/i);
    expect(s.npcLife!.mystery.met).toBe(true);
    for (const t of Object.values(CLUE_TEXT)) expect(t).not.toMatch(/Dwayne is Sentinel|Sentinel is (Clark )?Dwayne/i);
  });

  it("the Sentinel rooftop scene adds a clue through the engine", () => {
    let s = base();
    s = { ...s, powers: true };
    s = hydrate(s);
    s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
    s = performAction(s, 0, "identity:create:Hero:domino:#2f6fe0:#ffe04a:1:Lumen").state;
    s.hero = { ...s.hero!, story: { ...s.hero!.story!, beat: "sentinel" } };
    s = performAction(s, 0, "story:sentinel:thank").state;
    expect(s.npcLife!.mystery.clues).toContain("watch");
  });
});
