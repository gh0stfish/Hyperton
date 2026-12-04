import { describe, it, expect } from "../test/jasmineShim";
import { BUSINESS_CATEGORIES, PRODUCT_FIT, activateBusiness, applyBusinessAction, calculateBusinessSetupCost, expectedDemand, generateBusinessSuppliers, isGoodFit, normalizeBusiness, sanitizeBusiness, sellBreakdown, tickBusinesses } from "./businessSystem";
import type { OwnedBusiness, PremisesClass, PremisesDeal } from "./businessSystem";

const open = (type: string, product: string, cls: PremisesClass = "Mid Class", deal: PremisesDeal = "rent") => {
  const category = BUSINESS_CATEGORIES.find((c) => c.examples.includes(type))!.name;
  const cost = calculateBusinessSetupCost(type, cls, deal);
  const base: OwnedBusiness = { id: "co", name: "Co", category, businessType: type, locationClass: cls, premisesDeal: deal, premisesName: cost.premisesName, setupCost: cost.total, startedDay: 1, product, supplier: null, status: "setup" };
  return normalizeBusiness(activateBusiness(base, generateBusinessSuppliers(product, "co", type, cls)[1], 1));
};
/** Ten days of trading with a full shop at the fair price and one member of staff. */
const tenDays = (b: OwnedBusiness) => {
  let cur = { ...normalizeBusiness(b), staff: 1 };
  let profit = 0;
  for (let d = 2; d < 12; d++) {
    const r = tickBusinesses([{ ...cur, stock: 120 }], d, 0, () => 0.5);
    cur = normalizeBusiness(r.businesses[0]);
    profit += r.profit;
  }
  return profit / 10;
};

describe("Entrepreneur economy", () => {
  it("every business type has suitable products from its own category", () => {
    for (const cat of BUSINESS_CATEGORIES) for (const type of cat.examples) {
      expect(PRODUCT_FIT[type].length).toBeGreaterThan(0);
      expect(PRODUCT_FIT[type].every((p) => cat.products.includes(p))).toBeTrue();
    }
  });

  it("prices goods by business and district, not by the length of the product's name", () => {
    const shop = generateBusinessSuppliers("Soft drinks", "a", "Food shop", "Low Class")[1].unitPrice;
    const hotel = generateBusinessSuppliers("Meals", "b", "Hotel", "Low Class")[1].unitPrice;
    const fancyHotel = generateBusinessSuppliers("Meals", "c", "Hotel", "Fancy")[1].unitPrice;
    expect(hotel).toBeGreaterThan(shop);
    expect(fancyHotel).toBeGreaterThan(hotel);
  });

  it("a well-run business pays for itself in weeks, not days", () => {
    for (const cat of BUSINESS_CATEGORIES) for (const type of cat.examples) {
      const b = open(type, PRODUCT_FIT[type][0]);
      const perDay = tenDays(b);
      expect(perDay).toBeGreaterThan(0);
      const payback = b.setupCost / perDay;
      expect(payback).toBeGreaterThan(10);
      expect(payback).toBeLessThan(45);
    }
  });

  it("a product that suits the business draws more customers", () => {
    const fit = open("Cafe", "Coffee");
    const off = { ...fit, product: "Soft drinks" };
    expect(isGoodFit("Cafe", "Coffee")).toBeTrue();
    expect(expectedDemand(fit)).toBeGreaterThan(expectedDemand(normalizeBusiness(off)));
  });

  it("owned premises keep most of their value when the company is sold", () => {
    const owned = open("Bakery", "Bread", "Mid Class", "buy");
    const rented = open("Bakery", "Bread", "Mid Class", "rent");
    expect(sellBreakdown(owned).property).toBeGreaterThan(owned.setupCost * 0.6);
    expect(sellBreakdown(rented).property).toBe(0);
    expect(sellBreakdown(rented).total).toBeLessThan(rented.setupCost);
  });

  it("auto-restock reorders overnight from company cash only", () => {
    const b = { ...open("Bakery", "Bread"), stock: 5, cash: 2000, autoRestock: true };
    const after = normalizeBusiness(tickBusinesses([b], 2, 0, () => 0.5).businesses[0]);
    expect(after.stock).toBeGreaterThan(5);
    expect(after.cash).toBeLessThan(2000);
    const broke = { ...open("Bakery", "Bread"), stock: 0, cash: 0, autoRestock: true };
    const after2 = normalizeBusiness(tickBusinesses([broke], 2, 0, () => 0.5).businesses[0]);
    expect(after2.stock).toBe(0);
    expect(applyBusinessAction(0, b, { type: "autorestock", on: false }).business!.autoRestock).toBeFalse();
  });

  it("re-quotes suppliers on old saves and keeps the player's markup", () => {
    const old = { id: "old", name: "Fizz", category: "Food & Hospitality", businessType: "Food shop", locationClass: "Low Class", premisesDeal: "rent", premisesName: "Unit", setupCost: 1280, startedDay: 1, product: "Soft drinks", status: "operating", supplier: { id: "old-supplier-2", name: "Meridian Supply Co.", unitPrice: 77, quality: 76, reputation: 79 }, price: 154, stock: 40, cash: 300 };
    const b = normalizeBusiness(sanitizeBusiness(old)!);
    expect(b.supplier!.unitPrice).toBe(generateBusinessSuppliers("Soft drinks", "old", "Food shop", "Low Class")[1].unitPrice);
    expect(b.price / b.supplier!.unitPrice).toBeCloseTo(2, 0);
    expect(b.econ).toBe(2);
    expect(b.stock).toBe(40);
    // A second load leaves it alone.
    expect(normalizeBusiness(sanitizeBusiness(b)!).supplier!.unitPrice).toBe(b.supplier!.unitPrice);
  });

  it("a company still being set up can be closed for a partial refund", () => {
    const cost = calculateBusinessSetupCost("Cafe", "Low Class", "rent");
    const setup: OwnedBusiness = { id: "s", name: "Draft", category: "Food & Hospitality", businessType: "Cafe", locationClass: "Low Class", premisesDeal: "rent", premisesName: "Unit", setupCost: cost.total, startedDay: 1, product: "", supplier: null, status: "setup" };
    const r = applyBusinessAction(100, setup, { type: "sell" });
    expect(r.ok).toBeTrue();
    expect(r.business).toBeNull();
    expect(r.money).toBeGreaterThan(100);
  });
});
