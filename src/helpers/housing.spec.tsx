import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { advanceTime, creditLimit, hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { creditOf, currentHome, homeById, livingOf, outfitWorkBonus, runHousing, sanitizeLiving } from "./housing";

const base = (tier = 2): GameState => {
  const lore = generateLore("House Tester");
  lore.tierIndex = tier;
  return hydrate({ ...newGameState("House Tester", lore, { age: 30 }).state, tutorialStage: "complete", hour: 12, energy: 90, money: 5000 });
};
const midnight = (s: GameState) => { s.hour = 23; advanceTime(s, 1, []); };

describe("housing", () => {
  it("old saves keep their apartment and the old bill until they move", () => {
    const s = base();
    expect(currentHome(s)).toBe(null);
    expect(sanitizeLiving(undefined, 2).wardrobe).toEqual(["everyday"]);
    const before = s.money;
    midnight(s);
    expect(before - s.money).toBe(25);
  });

  it("renting a new home takes the deposit and changes the daily rent", () => {
    const s = base();
    const res = runHousing(s, ["home", "rent", "studio"]);
    expect(res.failed).toBeUndefined();
    expect(s.housing).toEqual({ kind: "rented", name: "Studio flat" });
    expect(s.money).toBe(5000 - 60);
    const before = s.money;
    midnight(s);
    expect(before - s.money).toBe(22);
  });

  it("better homes need better credit", () => {
    const s = base(0);
    expect(runHousing(s, ["home", "rent", "penthouse"]).failed).toBe(true);
    s.living = { ...livingOf(s), credit: 800 };
    expect(runHousing(s, ["home", "rent", "penthouse"]).failed).toBeUndefined();
  });

  it("buying takes a down payment, then the mortgage is paid off day by day", () => {
    const s = base();
    s.living = { ...livingOf(s), credit: 700 };
    expect(runHousing(s, ["home", "buy", "loft"]).failed).toBeUndefined();
    expect(s.housing.kind).toBe("owned");
    expect(s.money).toBe(5000 - 1800);
    const owed = livingOf(s).mortgage;
    expect(owed).toBe(7200);
    midnight(s);
    expect(livingOf(s).mortgage).toBeLessThan(owed);
    expect(s.rentArrears).toBe(0);
  });

  it("long arrears end in eviction and a dented credit score", () => {
    const s = base();
    runHousing(s, ["home", "rent", "apartment"]);
    const credit = creditOf(s);
    s.money = 0;
    for (let i = 0; i < 9; i++) midnight(s);
    expect(currentHome(s)!.id).toBe("room");
    expect(creditOf(s)).toBeLessThan(credit - 80);
    expect(livingOf(s).evictions).toBe(1);
  });

  it("paying on time slowly builds credit, and credit scales the loan limit", () => {
    const s = base();
    const start = creditOf(s);
    const limit = creditLimit(s);
    for (let i = 0; i < 9; i++) midnight(s);
    expect(creditOf(s)).toBeGreaterThan(start);
    expect(creditLimit(s)).toBeGreaterThan(limit);
  });

  it("clothes are bought Downtown, worn at home, and smart wear pays at the office", () => {
    let s = base();
    s = { ...s, location: "downtown", hour: 12 };
    s = performAction(s, 0, "wardrobe:buy:smart").state;
    expect(livingOf(s).wardrobe).toContain("smart");
    expect(outfitWorkBonus(s, "Technology")).toBeGreaterThan(0);
    expect(outfitWorkBonus(s, "Hospitality & Retail")).toBe(0);
    expect(performAction(s, 0, "wardrobe:wear:everyday").logs.join(" ")).toContain("wardrobe is at home");
    s = { ...s, location: "home" };
    s = performAction(s, 0, "wardrobe:wear:everyday").state;
    expect(livingOf(s).outfit).toBe("everyday");
  });

  it("a better bed means a better night", () => {
    const one = base();
    const night = (home?: string) => {
      const s: GameState = JSON.parse(JSON.stringify(one));
      if (home) s.living = { ...livingOf(s), home: home as never };
      s.location = "home"; s.hour = 3; s.energy = 20; s.hunger = 90; s.health = 90;
      return performAction(s, 0, "sleep").state.energy;
    };
    expect(homeById("room")!.sleep).toBeLessThan(1);
    expect(night("room")).toBeLessThan(night());
  });
});
