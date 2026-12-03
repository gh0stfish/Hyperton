import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { freelanceSuccessChance, newGameState } from "./gameEngine";
import type { FreelanceRequest, GameState } from "./gameEngine";
import { generateLore } from "./generateLore";

describe("Giglance success odds", () => {
  const make = (): GameState => newGameState("Test Civilian", generateLore("Test Civilian")).state;
  const request = (requiredLevel: number): FreelanceRequest =>
    ({ id: "r1", title: "Fix a website", description: "", client: "Acme", payment: 100, category: "Technology", difficulty: "Easy", skill: "coding", requiredLevel, durationHours: 2 }) as unknown as FreelanceRequest;

  it("stays between 52% and 96%, whatever the skill or reputation", () => {
    const state = make();
    state.freelanceProfile = { username: "tester", primaryArea: "Technology", registeredDay: 1, experience: 0, reputation: 100, completedJobs: 0, totalEarnings: 0 };
    state.skills.coding.level = 6;
    expect(freelanceSuccessChance(state, request(0))).toBeLessThanOrEqual(0.96);
    state.skills.coding.level = 0;
    state.freelanceProfile.reputation = 0;
    expect(freelanceSuccessChance(state, request(6))).toBeGreaterThanOrEqual(0.52);
  });

  it("rises with skill, falls with a harder request, and works before registering", () => {
    const state = make();
    const base = freelanceSuccessChance(state, request(2));
    state.skills.coding.level = 3;
    expect(freelanceSuccessChance(state, request(2))).toBeGreaterThan(base);
    expect(freelanceSuccessChance(state, request(4))).toBeLessThan(freelanceSuccessChance(state, request(2)));
  });
});
