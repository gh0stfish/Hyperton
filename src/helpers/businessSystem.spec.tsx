import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { BUSINESS_CATEGORIES, calculateBusinessSetupCost, generateBusinessSuppliers } from "./businessSystem";
describe("Entrepreneur setup", () => {
  it("offers company categories and excludes freelance as a business category", () => {
    expect(BUSINESS_CATEGORIES.map(x => x.name)).toEqual(["Food & Hospitality", "Retail", "Technology", "Services", "Property"]);
    expect(BUSINESS_CATEGORIES.some(x => x.examples.some(example => /freelance/i.test(example)))).toBeFalse();
  });
  it("calculates distinct rent and purchase costs by location class", () => {
    const lowRent = calculateBusinessSetupCost("Restaurant", "Low Class", "rent");
    const fancyBuy = calculateBusinessSetupCost("Restaurant", "Fancy", "buy");
    expect(lowRent.total).toBeGreaterThan(0);
    expect(fancyBuy.total).toBeGreaterThan(lowRent.total);
    expect(fancyBuy.premisesCost).toBeGreaterThan(lowRent.premisesCost);
  });
  it("generates three supplier cards with price, quality and reputation", () => {
    const suppliers = generateBusinessSuppliers("Bread", "test-business");
    expect(suppliers.length).toBe(3);
    expect(suppliers.every(s => s.unitPrice > 0 && s.quality > 0 && s.reputation > 0)).toBeTrue();
    expect(suppliers[0].unitPrice).toBeLessThan(suppliers[2].unitPrice);
    expect(suppliers[0].quality).toBeLessThan(suppliers[2].quality);
  });
});