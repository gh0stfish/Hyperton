import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { actionEnergyCost, newGameState, performAction, RESTAURANT_MEALS } from "./gameEngine";

const fresh = () => {
  const lore = generateLore("Energy Tester");
  lore.tierIndex = 2;
  return newGameState("Energy Tester", lore).state;
};

describe("energy costs", () => {
  it("charges nothing for eating, waiting, talking and life admin", () => {
    for (const t of ["item", "restaurant", "delivery", "wait", "relax", "youtube", "rest", "sleep", "promotion", "raise", "bank", "mobilebank", "talk", "call", "news", "buy", "career", "leadtool"]) {
      expect(actionEnergyCost(t)).toBe(0);
    }
    expect(actionEnergyCost("social", "chat")).toBe(0);
  });

  it("keeps effort actions tiring", () => {
    expect(actionEnergyCost("gig")).toBe(10);
    expect(actionEnergyCost("exercise")).toBe(10);
    expect(actionEnergyCost("practice", "fighting")).toBe(8);
    expect(actionEnergyCost("practice", "coding")).toBe(3);
    expect(actionEnergyCost("social", "help")).toBe(2);
  });

  it("lets an exhausted player buy and eat a meal without losing energy", () => {
    const s = fresh();
    s.location = "restaurant";
    s.hour = 12;
    s.money = 200;
    s.energy = 3;
    s.hunger = 20;
    const meal = RESTAURANT_MEALS[0];
    const bought = performAction(s, 0, `restaurant:${meal.id}`).state;
    expect(bought.inventory.length).toBe(1);
    expect(bought.energy).toBe(3);
    const eaten = performAction(bought, 0, `item:use:${bought.inventory[0].id}`).state;
    expect(eaten.inventory.length).toBe(0);
    expect(eaten.hunger).toBeGreaterThan(bought.hunger);
  });
});
