// Scenario 2: become a billionaire (total net worth >= $1,000,000,000). Play for as long as it takes.
//
// Strategy (what a determined, min-maxing player would do with the systems that exist):
//  1. Get the best reachable job (developer at Cobalt Software), ask for a raise every week, live cheaply, bank everything.
//  2. As soon as the money is there, open the most profitable business the game allows (a rented Fancy-district
//     hotel; see sim/business-optimum.ts) and keep opening them up to the cap of 5.
//  3. Run each business optimally every day: profit-maximising price and staff, upgrades, auto-restock, campaigns.
//  4. Sweep all profit into savings, which compound at 0.5% a day.
// Business mode can be switched off with BUSINESS=0 for a job-and-savings-only baseline.
import { Sim, seedRandom } from "./harness";
import { jobHunt, workShift, maybeRaise } from "./routines";
import { DAYS_PER_YEAR } from "../src/helpers/hypertonCalendar";
import { netWorth } from "../src/helpers/legacy";
import {
  BUSINESS_CATEGORIES, MAX_BUSINESSES, MAX_LEVEL, PRODUCT_FIT, activateBusiness, applyBusinessAction, calculateBusinessSetupCost,
  dailyCapacity, dailyFixedCosts, expectedDemand, generateBusinessSuppliers, maxStaff, normalizeBusiness, suggestedPrice, upgradeCost,
  type BusinessAction, type OwnedBusiness, type PremisesClass, type PremisesDeal,
} from "../src/helpers/businessSystem";

const OUT = process.env.SIM_OUT ?? "/tmp/claude-0/s/026852944177/scratchpad/sim-out";
const SEED = Number(process.env.SEED ?? 3);
const YEARS = Number(process.env.YEARS ?? 40);
const BUSINESS = process.env.BUSINESS !== "0";
const TYPE = process.env.BTYPE ?? "Hotel";
const CLASS = (process.env.BCLASS ?? "Fancy") as PremisesClass;
const DEAL = (process.env.BDEAL ?? "rent") as PremisesDeal;
seedRandom(SEED);

const label = `sim2-${BUSINESS ? "business" : "baseline"}${process.env.RAISES === "0" ? "-noraise" : ""}-seed${SEED}`;
const sim = new Sim(label, "Mara Quill", { age: 22 });
sim.storyChoice = (_b, choices) => choices[0];
sim.confrontChoice = () => "lie";
sim.govOffer = () => "decline";

const end = YEARS * DAYS_PER_YEAR;
const T0 = Date.now();
const milestones: string[] = [];
const thresholds = [10_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000];
const hitGame = new Set<number>(), hitTrue = new Set<number>();
const yearly: string[] = [];
let businessProfitTotal = 0, bizDays = 0;

const category = BUSINESS_CATEGORIES.find((c) => c.examples.includes(TYPE))!;
const product = PRODUCT_FIT[TYPE][0];
const setup = calculateBusinessSetupCost(TYPE, CLASS, DEAL);

function bizAction(id: string, action: BusinessAction): boolean {
  const s = sim.s;
  const b = s.businesses.find((x) => x.id === id)!;
  const r = applyBusinessAction(s.money, b, action);
  if (!r.ok) return false;
  s.businesses = r.business ? s.businesses.map((x) => (x.id === id ? r.business! : x)) : s.businesses.filter((x) => x.id !== id);
  s.money = r.money;
  if (r.message && action.type !== "withdraw" && action.type !== "autorestock") sim.log.push(`D${s.day} ${s.hour}h [BIZ] ${r.message}`);
  return true;
}

/** Same steps as Entrepreneur.tsx: register (pay setup), then sign the best supplier (activateBusiness). */
function openBusiness(): boolean {
  const s = sim.s;
  if (s.businesses.length >= MAX_BUSINESSES || s.dead || s.hospitalUntil > 0) return false;
  const need = setup.total + 2500;
  if (s.money + s.savings < need) return false;
  if (s.money < need) sim.act(`mobilebank:withdraw:${Math.ceil(need - s.money)}`);
  return openWith(sim.s);
}
function openWith(s: typeof sim.s): boolean {
  if (s.money < setup.total) return false;
  const n = s.businesses.length + 1;
  const id = `company-${s.day}-${Math.floor(s.hour * 2)}-${n}`;
  const company: OwnedBusiness = { id, name: `Quill ${TYPE} ${n}`, category: category.name, businessType: TYPE, locationClass: CLASS, premisesDeal: DEAL, premisesName: setup.premisesName, setupCost: setup.total, startedDay: s.day, product, supplier: null, status: "setup" };
  const sups = generateBusinessSuppliers(product, id, TYPE, CLASS);
  s.money -= setup.total;
  s.businesses = [...s.businesses, activateBusiness(company, sups[2], s.day)];
  sim.note(`Opened business #${n}: ${company.name} (${TYPE}, ${CLASS}, ${DEAL}) for $${setup.total.toLocaleString()}.`);
  milestones.push(`D${s.day} (year ${sim.year}): opened business #${n}`);
  return true;
}

/** Pick the profit-maximising price and staff for today's reputation/level, using the game's demand formula. */
function optimise(b: ReturnType<typeof normalizeBusiness>, skill: number) {
  const unit = b.supplier!.unitPrice;
  const cap = Math.max(10, Math.round(suggestedPrice(b) * 3));
  let best = { profit: -1e9, price: b.price, staff: b.staff, demand: 0 };
  for (let price = Math.max(1, unit); price <= cap; price++) {
    const demand = expectedDemand({ ...b, price }, skill, () => 0.5);
    for (let st = 0; st <= maxStaff(b.level); st++) {
      const sold = Math.min(demand, dailyCapacity(st, b.level));
      const p = sold * (price - unit) - dailyFixedCosts({ ...b, staff: st }).total;
      if (p > best.profit) best = { profit: p, price, staff: st, demand };
    }
  }
  return best;
}

function manageBusinesses() {
  const skill = sim.s.skills.business?.level || 0;
  for (const raw of [...sim.s.businesses]) {
    const s = sim.s;
    let b = normalizeBusiness(raw);
    if (b.status === "closed") { bizAction(b.id, { type: "sell" }); sim.note(`${b.name} closed and was sold.`); continue; }
    if (b.status !== "operating") continue;
    if (!b.autoRestock) bizAction(b.id, { type: "autorestock", on: true });
    // Upgrade whenever affordable (from company cash first, then wallet, then savings).
    if (b.level < MAX_LEVEL) {
      const cost = upgradeCost(b);
      if (b.cash + s.money < cost && s.savings > cost) sim.act(`mobilebank:withdraw:${cost}`);
      bizAction(b.id, { type: "upgrade" });
      b = normalizeBusiness(sim.s.businesses.find((x) => x.id === b.id)!);
    }
    const opt = optimise(b, skill);
    if (opt.price !== b.price) bizAction(b.id, { type: "price", price: opt.price });
    for (let i = 0; i < 10 && normalizeBusiness(sim.s.businesses.find((x) => x.id === b.id)!).staff < opt.staff; i++) if (!bizAction(b.id, { type: "hire" })) break;
    for (let i = 0; i < 10 && normalizeBusiness(sim.s.businesses.find((x) => x.id === b.id)!).staff > opt.staff; i++) if (!bizAction(b.id, { type: "fire" })) break;
    b = normalizeBusiness(sim.s.businesses.find((x) => x.id === b.id)!);
    // A campaign (+30% demand for 3 days) pays if demand is below capacity.
    if (b.campaignDays === 0 && opt.demand < dailyCapacity(b.staff, b.level) && (b.price - b.supplier!.unitPrice) * opt.demand * 0.3 * 3 > 120) bizAction(b.id, { type: "campaign" });
    // Keep a float for restocking and wages; sweep the rest.
    const float = 4 * dailyCapacity(b.staff, b.level) * b.supplier!.unitPrice + 3 * dailyFixedCosts(b).total;
    if (b.cash > float + 200) {
      const before = sim.s.money;
      bizAction(b.id, { type: "withdraw" });
      const got = sim.s.money - before;
      if (got > float) bizAction(b.id, { type: "deposit", amount: Math.floor(float) });
    }
  }
  bizDays++;
}

function manageMoney() {
  const s = sim.s;
  if (s.rentArrears > 0 && s.money > s.rentArrears) sim.act("mobilebank:rent:all");
  if (s.medicalDebt > 0 && s.money > s.medicalDebt) sim.act("mobilebank:medical:all");
  if (s.loan > 0 && s.money > s.loan) sim.act("mobilebank:repay:all");
  if (s.money > 1500) sim.act(`mobilebank:deposit:${Math.floor(s.money - 800)}`);
  if (s.money < 250 && s.savings > 400) sim.act("mobilebank:withdraw:400");
}

function track() {
  const g = netWorth(sim.s), t = sim.trueNetWorth();
  for (const th of thresholds) {
    if (g >= th && !hitGame.has(th)) { hitGame.add(th); milestones.push(`D${sim.s.day} (year ${sim.year}, age ${sim.s.age}): game net worth passes $${th.toLocaleString()}`); }
    if (t >= th && !hitTrue.has(th)) { hitTrue.add(th); milestones.push(`D${sim.s.day} (year ${sim.year}, age ${sim.s.age}): true net worth (incl. businesses) passes $${th.toLocaleString()}`); }
  }
}

let lastYear = sim.year;
const steps: Array<() => void> = [
  () => sim.handleSummons(),
  () => { sim.survive(); sim.medical(); },
  () => { if (BUSINESS) { manageBusinesses(); openBusiness(); } },
  () => { if (sim.s.day % 4 === 1 && sim.s.groceries < 3 && sim.go("shop")) { sim.act("buy:groceries"); sim.act("buy:groceries"); } },
  () => { if (!sim.s.job || sim.s.day % 6 === 2) jobHunt(sim); },
  () => { workShift(sim); sim.survive(); },
  () => { if (process.env.RAISES !== "0") maybeRaise(sim); },
  // Business courses at the bank once affordable (business skill raises demand).
  () => { if (BUSINESS && sim.s.money + sim.s.savings > 3000 && sim.s.day % 10 === 5 && sim.go("bank")) { sim.act("course:accounting"); sim.act("course:business-admin"); } },
  // A real evening off: rest keeps health and happiness up for a decades-long run.
  () => { if (sim.go("home")) for (let g = 0; g < 4 && sim.s.hour < 21 && !sim.confined; g++) { sim.survive(); if (!sim.act("relax") && !sim.act("rest")) break; } },
  () => { manageMoney(); sim.survive(); },
  () => sim.sleep(),
];

while (sim.s.day <= end && !sim.s.dead) {
  const dayStart = sim.s.day;
  sim.handlePrompts();
  if (sim.handleConfinement()) { if (sim.s.day === dayStart && !sim.confined) sim.sleep(); continue; }
  if (sim.s.law?.custody?.stage === "fugitive") { sim.go("police"); sim.act("law:surrender"); continue; }
  for (const step of steps) {
    if (sim.confined || sim.s.day !== dayStart) break;
    step();
    sim.handlePrompts();
  }
  if (sim.confined) continue;
  if (sim.s.day === dayStart && !sim.s.dead) {
    sim.bug("day-did-not-advance", `day ${dayStart} hour ${sim.s.hour} loc ${sim.s.location}`);
    for (let i = 0; i < 48 && sim.s.day === dayStart; i++) sim.act("wait");
  }
  track();
  if (sim.year !== lastYear) {
    lastYear = sim.year;
    const bizProfit = sim.s.businesses.reduce((a, b) => a + (normalizeBusiness(b).ledger.slice(-1)[0]?.profit ?? 0), 0);
    const line = `Y${sim.year - 1} end: game NW $${netWorth(sim.s).toLocaleString()} | true NW $${sim.trueNetWorth().toLocaleString()} | savings $${Math.round(sim.s.savings).toLocaleString()} | ${sim.s.businesses.length} biz, profit yesterday $${bizProfit.toLocaleString()} | job ${sim.s.employment?.title ?? "-"} $${sim.s.employment?.salary ?? 0} | biz skill ${sim.s.skills.business?.level ?? 0} | health ${Math.round(sim.s.health)} happy ${Math.round(sim.s.happiness)}`;
    yearly.push(line); console.log(line); sim.note(line);
  }
  if (hitTrue.has(1_000_000_000) && hitGame.has(1_000_000_000)) break;
  if (sim.s.day % 80 === 0) process.stderr.write(`day ${sim.s.day} t=${((Date.now() - T0) / 1000).toFixed(1)}s\n`);
}

for (const b of sim.s.businesses) businessProfitTotal += normalizeBusiness(b).totalProfit;
console.log("\nFINAL\n  " + sim.snapshot());
console.log("\nMILESTONES\n" + milestones.join("\n"));
console.log(`\nLifetime business profit: $${businessProfitTotal.toLocaleString()}`);
for (const b of sim.s.businesses) { const n = normalizeBusiness(b); console.log(`  ${n.name}: L${n.level} staff ${n.staff} price $${n.price} rep ${Math.round(n.reputation)} cash $${n.cash} profit $${n.totalProfit.toLocaleString()} last: ${JSON.stringify(n.ledger.slice(-1)[0])}`); }
console.log("COUNTERS " + JSON.stringify(sim.counters));
console.log("BUGS " + [...sim.bugs.entries()].map(([k, v]) => `${k}×${v.count}`).join(", "));
sim.note("MILESTONES\n" + milestones.join("\n"));
sim.write(OUT);
