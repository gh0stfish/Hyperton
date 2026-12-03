import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { activateBusiness, applyBusinessAction, generateBusinessSuppliers, normalizeBusiness, tickBusinesses, validateCompanyName } from "./businessSystem";
import type { OwnedBusiness } from "./businessSystem";

const fresh = (): OwnedBusiness => {
  const base: OwnedBusiness = { id: "b1", name: "Test Bakery", category: "Food & Hospitality", businessType: "Bakery", locationClass: "Low Class", premisesDeal: "rent", premisesName: "Unit", setupCost: 1500, startedDay: 1, product: "Bread", supplier: null, status: "setup" };
  return activateBusiness(base, generateBusinessSuppliers("Bread", "b1")[1], 1);
};

describe("Company operations", () => {
  it("blocks Hyper names and duplicates", () => {
    expect(validateCompanyName("HyperBakes", [])).not.toBeNull();
    expect(validateCompanyName("Test Bakery", ["test bakery"])).not.toBeNull();
    expect(validateCompanyName("Neon Rose", [])).toBeNull();
  });
  it("starts with starter stock and earns revenue on the next day", () => {
    const b = fresh();
    expect(normalizeBusiness(b).stock).toBeGreaterThan(0);
    const result = tickBusinesses([b], 2, 0, () => 0.5);
    const after = normalizeBusiness(result.businesses[0]);
    expect(after.cash).toBeGreaterThan(0);
    expect(after.ledger.length).toBe(1);
    expect(after.stock).toBeLessThan(normalizeBusiness(b).stock);
  });
  it("does not tick the same day twice", () => {
    const once = tickBusinesses([fresh()], 2, 0, () => 0.5).businesses;
    const twice = tickBusinesses(once, 2, 0, () => 0.5).businesses;
    expect(normalizeBusiness(twice[0]).ledger.length).toBe(1);
  });
  it("hiring costs money and raises capacity", () => {
    const res = applyBusinessAction(1000, fresh(), { type: "hire" });
    expect(res.ok).toBeTrue();
    expect(res.money).toBeLessThan(1000);
    expect(normalizeBusiness(res.business!).staff).toBe(1);
  });
  it("refuses actions the player cannot afford", () => {
    expect(applyBusinessAction(10, fresh(), { type: "hire" }).ok).toBeFalse();
  });
  it("closes a company after five days overdrawn", () => {
    let list: OwnedBusiness[] = [{ ...fresh(), stock: 0, cash: -500, distressDays: 4 }];
    list = tickBusinesses(list, 2, 0, () => 0.5).businesses;
    expect(list[0].status).toBe("closed");
  });
});
