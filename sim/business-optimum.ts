// Best possible steady-state daily profit for every business type / premises / deal, at max level and staff,
// with the profit-maximising price and staff count. Uses the game's own demand formula (noise at its mean).
import { BUSINESS_CATEGORIES, PRODUCT_FIT, calculateBusinessSetupCost, generateBusinessSuppliers, activateBusiness, normalizeBusiness, expectedDemand, dailyCapacity, dailyFixedCosts, maxStaff, upgradeCost, MAX_LEVEL, suggestedPrice, type PremisesClass, type PremisesDeal } from "../src/helpers/businessSystem";

type Row = { skill: number; type: string; cls: string; deal: string; invest: number; profit: number; price: number; sup: number; sold: number; staff: number };
export function optimise(skill: number): Row[] {
  const rows: Row[] = [];
  for (const cat of BUSINESS_CATEGORIES) for (const type of cat.examples) for (const cls of ["Low Class", "Mid Class", "Fancy"] as PremisesClass[]) for (const deal of ["rent", "buy"] as PremisesDeal[]) {
    const product = PRODUCT_FIT[type][0];
    const setup = calculateBusinessSetupCost(type, cls, deal);
    let best = { profit: -1e9, price: 0, sup: 0, sold: 0, staff: 0 };
    for (let si = 0; si < 3; si++) {
      const sup = generateBusinessSuppliers(product, "x", type, cls)[si];
      const a = activateBusiness({ id: "x", name: "x", category: cat.name, businessType: type, locationClass: cls, premisesDeal: deal, premisesName: "", setupCost: setup.total, startedDay: 1, product, supplier: null, status: "setup" }, sup, 1);
      const b = normalizeBusiness({ ...a, level: MAX_LEVEL, staff: maxStaff(MAX_LEVEL), reputation: 100 });
      const cap = Math.max(10, Math.round(suggestedPrice(b) * 3));
      for (let price = 1; price <= cap; price++) {
        const x = { ...b, price };
        const demand = expectedDemand(x, skill, () => 0.5);
        for (let st = 0; st <= maxStaff(MAX_LEVEL); st++) {
          const sold = Math.min(demand, dailyCapacity(st, MAX_LEVEL));
          const p = sold * (price - sup.unitPrice) - dailyFixedCosts({ ...x, staff: st }).total;
          if (p > best.profit) best = { profit: p, price, sup: si, sold, staff: st };
        }
      }
    }
    let up = 0;
    for (let l = 1; l < MAX_LEVEL; l++) up += upgradeCost({ setupCost: setup.total, locationClass: cls, premisesDeal: deal, level: l });
    rows.push({ skill, type, cls, deal, invest: setup.total + up, ...best });
  }
  return rows.sort((a, b) => b.profit - a.profit);
}

if (!process.env.NO_MAIN) {
  for (const skill of [0, 10]) {
    console.log(`\nBusiness skill ${skill}: top configurations (max level, reputation 100)`);
    for (const r of optimise(skill).slice(0, skill ? 5 : 12)) console.log(`  ${r.type.padEnd(28)} ${r.cls.padEnd(9)} ${r.deal.padEnd(4)} invest $${String(r.invest).padEnd(6)} profit/day $${String(r.profit).padEnd(5)} price $${r.price} supplier#${r.sup} staff ${r.staff} sold ${r.sold} payback ${(r.invest / Math.max(1, r.profit)).toFixed(1)}d`);
  }
}
