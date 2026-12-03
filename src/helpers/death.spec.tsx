import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { advanceTime, hydrate, newGameState, performAction, totalHours } from "./gameEngine";
import { generateLore } from "./generateLore";

describe("permanent death and life restart safeguards", () => {
  it("ends a life after health remains critical and reaches zero", () => {
    const s = newGameState("Critical Test", generateLore("Critical Test")).state;
    s.health = 10;
    s.hunger = 0;
    s.energy = 50;
    const logs: string[] = [];
    advanceTime(s, 12, logs);
    expect(s.dead).toBeTrue();
    expect(s.health).toBe(0);
    expect(s.deathDay).toBeGreaterThan(0);
    expect(logs.join(" ")).toContain("died");
  });

  it("does not kill an admitted patient whose critical condition is being stabilized", () => {
    const s = newGameState("Recovering Test", generateLore("Recovering Test")).state;
    s.health = 10;
    s.hunger = 50;
    s.hospitalUntil = totalHours(s) + 24;
    advanceTime(s, 12, []);
    expect(s.dead).toBeFalse();
    expect(s.health).toBeGreaterThan(0);
  });

  it("blocks activities after death and hydrates death status from a save", () => {
    const s = newGameState("Ended Test", generateLore("Ended Test")).state;
    s.dead = true;
    s.deathCause = "critical health failure";
    s.deathDay = s.day;
    const before = totalHours(s);
    const result = performAction(s, 0, "work");
    expect(totalHours(result.state)).toBe(before);
    expect(result.logs.join(" ")).toContain("life has ended");
    const loaded = hydrate({ ...s, money: 123 });
    expect(loaded.dead).toBeTrue();
    expect(loaded.deathCause).toBe("critical health failure");
    expect(loaded.money).toBe(123);
  });
});
