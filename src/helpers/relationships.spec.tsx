import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { newGameState } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateLore } from "./generateLore";
import { buildContacts, describeContact, relationshipScore, relationshipStatus } from "./relationships";

describe("Friends & Family helpers", () => {
  const make = (): GameState => {
    const lore = generateLore("Test Civilian");
    lore.parents = ["Mom owns Rivera's Diner", "Dad works at St. Brigid Hospital"];
    lore.siblings = [{ name: "Maya Reyes", age: 26, relation: "older sister", trait: "the family joker" }];
    const state = newGameState("Test Civilian", lore).state;
    state.relationshipScores = {}; // newGameState may pre-seed family warmth from the lore
    state.friends = [{ name: "Alex", trait: "jogger", bond: 3, metAt: "City Park" } as GameState["friends"][number]];
    return state;
  };

  it("lists family and friends with real names, relations and engine-compatible keys", () => {
    const { family, friends } = buildContacts(make());
    expect(family.map((c) => c.display)).toEqual(["Mom", "Dad", "Maya Reyes"]);
    expect(family.map((c) => c.relation)).toEqual(["Mother", "Father", "Older sister"]);
    expect(family[0].detail).toBe("owns Rivera's Diner");
    expect(family[0].key).toBe("family:mom owns rivera's diner");
    expect(family[0].name).toBe("Mom owns Rivera's Diner"); // the identifier the social actions use
    expect(family[2].kind).toBe("sister");
    expect(friends[0].key).toBe("friend:alex");
    expect(friends[0].relation).toBe("Friend");
  });

  it("reads the stored relationship level, with the same fallbacks the engine uses", () => {
    const state = make();
    const { family, friends } = buildContacts(state);
    expect(relationshipScore(state, family[0])).toBe(55);
    expect(relationshipScore(state, friends[0])).toBe(45); // bond 3 x 15
    state.relationshipScores[friends[0].key] = 72.4;
    state.relationshipScores[family[1].key] = 250;
    expect(relationshipScore(state, friends[0])).toBe(72);
    expect(relationshipScore(state, family[1])).toBe(100);
  });

  it("maps levels to statuses, and a low level never reads as friendly", () => {
    expect(relationshipStatus(5, false).label).toBe("Hostile");
    expect(relationshipStatus(5, false).tone).toBe("bad");
    expect(relationshipStatus(30, false).label).toBe("Distant");
    expect(relationshipStatus(45, false).label).toBe("Neutral");
    expect(relationshipStatus(60, false).label).toBe("Friendly");
    expect(relationshipStatus(60, true).label).toBe("Warm");
    expect(relationshipStatus(90, false).label).toBe("Best friends");
    expect(relationshipStatus(90, true).label).toBe("Devoted");
  });

  it("describes each kind of person from their real data", () => {
    const state = make();
    const { family, friends } = buildContacts(state);
    const mom = describeContact(state, family[0], 55);
    expect(mom).toContain("Rivera's Diner");
    expect(mom).toContain(state.lore.hometown);
    const sister = describeContact(state, family[2], 80);
    expect(sister).toContain("older sister");
    expect(sister).toContain("26 years old");
    expect(sister).toContain("close");
    const friend = describeContact(state, friends[0], 45);
    expect(friend).toContain("a jogger");
    expect(friend).toContain("City Park");
  });
});
