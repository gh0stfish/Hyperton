import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { hydrate, newGameState } from "./gameEngine";
import { generateLore } from "./generateLore";
import { randomAppearance, sanitizeAppearance } from "./playerAppearance";

describe("player appearance", () => {
  it("makes valid random looks that survive sanitising unchanged", () => {
    for (let i = 0; i < 25; i++) {
      const look = randomAppearance();
      expect(sanitizeAppearance(look)).toEqual(look);
    }
  });

  it("rejects junk and repairs partly broken looks", () => {
    expect(sanitizeAppearance(null)).toBeNull();
    expect(sanitizeAppearance({ hair: "bald99" })).toBeNull();
    const fixed = sanitizeAppearance({ hair: "long03", hairColor: "nope", eyes: "variant99", glasses: "variant02" });
    expect(fixed?.hair).toBe("long03");
    expect(fixed?.hairColor).toMatch(/^[0-9a-f]{6}$/);
    expect(fixed?.eyes).toBe("variant01");
    expect(fixed?.glasses).toBe("variant02");
  });

  it("does not touch Math.random", () => {
    const random = spyOn(Math, "random").and.callThrough();
    randomAppearance();
    expect(random).not.toHaveBeenCalled();
  });
});

describe("Leadtool's makeover offer", () => {
  it("is not offered to a life that designed its look at the start", () => {
    const snap = newGameState("Test Person", generateLore("Test Person", { origin: "new", age: 25 }), { opening: "prologue", appearance: randomAppearance() });
    expect(snap.state.appearance).not.toBeNull();
    expect(snap.state.looksOffer).toBe("none");
    expect(snap.state.looksOfferDay).toBe(0);
  });

  it("arrives the day after an older save is first opened, and stays put on later loads", () => {
    const snap = newGameState("Old Save", generateLore("Old Save", { origin: "home", age: 30 }));
    const { appearance: _a, looksOffer: _o, looksOfferDay: _d, ...older } = snap.state as unknown as Record<string, unknown>;
    const first = hydrate({ ...older, day: 9 });
    expect(first.appearance).toBeNull();
    expect(first.looksOffer).toBe("open");
    expect(first.looksOfferDay).toBe(10);
    const later = hydrate({ ...first, day: 14 });
    expect(later.looksOfferDay).toBe(10);
  });

  it("keeps the look locked once the offer has been used", () => {
    const look = randomAppearance();
    const snap = newGameState("Old Save", generateLore("Old Save", { origin: "home", age: 30 }));
    const used = hydrate({ ...snap.state, appearance: look, looksOffer: "used" });
    expect(used.looksOffer).toBe("used");
    expect(used.appearance).toEqual(look);
  });
});
