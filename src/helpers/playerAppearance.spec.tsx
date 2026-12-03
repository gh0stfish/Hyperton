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
    expect(sanitizeAppearance({ v: 2, hair: "bald99" })).toBeNull();
    const fixed = sanitizeAppearance({ v: 2, hair: "bob", hairColor: "nope", eyes: "laser", glasses: "round", features: ["freckles", "freckles", "wings"] });
    expect(fixed?.hair).toBe("bob");
    expect(fixed?.hairColor).toMatch(/^[0-9a-f]{6}$/);
    expect(fixed?.eyes).toBe("round");
    expect(fixed?.glasses).toBe("round");
    expect(fixed?.features).toEqual(["freckles"]);
  });

  it("migrates DiceBear-era looks to stable comic looks", () => {
    const legacy = { hair: "long03", hairColor: "ab2a18", skinColor: "d29a64", eyes: "variant04", eyebrows: "variant02", mouth: "variant10", glasses: "variant02", earrings: null, feature: "freckles", backdrop: "8ad6ff" };
    const a = sanitizeAppearance(legacy);
    const b = sanitizeAppearance({ ...legacy });
    expect(a).toEqual(b);
    expect(a?.v).toBe(2);
    expect(a?.presentation).toBe("fem");
    expect(a?.hairColor).toBe("ab2a18");
    expect(a?.features).toContain("freckles");
    expect(a?.glasses).not.toBeNull();
    expect(sanitizeAppearance(a)).toEqual(a);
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
