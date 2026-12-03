import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { newGameState, resolveCityEvent, travelTo } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { CITY_EVENTS, applyCityChoice, markCityEvent, rollCityEvent } from "./cityEvents";

const start = (): GameState => ({ ...newGameState("Event Tester", generateLore("Event Tester"), { age: 30 }).state, tutorialStage: "complete", hour: 13, money: 500, energy: 90 });
const deps = (s: GameState) => ({ gainSkill: () => " +XP.", meetPerson: () => "You meet someone.", admit: () => { s.hospitalUntil = 1; }, placeName: (id: string) => id });

describe("cityEvents", () => {
  it("every choice of every event has its own outcome", () => {
    for (const e of CITY_EVENTS) {
      if (e.id === "wraith") continue;
      expect(e.choices.length).toBeGreaterThan(1);
      for (const c of e.choices) {
        for (const roll of [0.01, 0.5, 0.99]) {
          const s = start();
          const res = applyCityChoice(s, e.id, c.id, deps(s), () => roll);
          expect(res.text).not.toMatch(/You hesitate/);
          expect(res.text.length).toBeGreaterThan(10);
          expect(s.money).toBeGreaterThanOrEqual(0);
          expect(s.health).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("only offers events that belong to where you are", () => {
    const s = { ...start(), location: "restaurant" };
    for (let i = 0; i < 200; i++) {
      const id = rollCityEvent(s, "arrive", () => (i % 50) / 50 * 0.29);
      if (!id) continue;
      const def = CITY_EVENTS.find((e) => e.id === id)!;
      expect(def.places.includes("restaurant") || def.places.includes("out")).toBeTrue();
    }
  });

  it("respects cooldowns and at most two events a day", () => {
    const s = { ...start(), location: "park" };
    markCityEvent(s, "lost_dog");
    markCityEvent(s, "busker");
    expect(rollCityEvent(s, "arrive", () => 0)).toBeNull();
    const tomorrow = { ...s, day: s.day + 1 };
    for (let i = 0; i < 50; i++) expect(rollCityEvent(tomorrow, "arrive", () => i / 50 * 0.29)).not.toBe("lost_dog");
  });

  it("no events during the tutorial", () => {
    const s = { ...start(), tutorialStage: "meal" as const };
    expect(rollCityEvent(s, "arrive", () => 0)).toBeNull();
  });

  it("resolves through the engine and moves the clock", () => {
    const s = { ...start(), location: "park" };
    const res = resolveCityEvent(s, "lost_dog", "return");
    expect(res.logs[0]).toMatch(/Biscuit/);
    expect(res.state.hour).toBe(14);
  });

  it("travel can trigger a location event", () => {
    let found = false;
    for (let i = 0; i < 80 && !found; i++) {
      const s = { ...start(), location: "home", day: i + 2 };
      const res = travelTo(s, "park");
      if (res.event) found = true;
    }
    expect(found).toBeTrue();
  });
});
