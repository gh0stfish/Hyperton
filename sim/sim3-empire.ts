// Scenario 3: the two billionaire roads added by helpers/empire.
//
//   MODE=inventor (default): an ordinary middle-class 22-year-old. Work a job, study technology, coding, intelligence
//     and business in the evenings, found a tech company, fund every R&D project, build the powered suits, go public,
//     and park spare cash in rental property and the index fund.
//   MODE=heir: an elite-family 22-year-old. Claim the family trust at 21+, draw on it monthly, invest the draws in
//     property and the index fund, train fighting and fitness, buy gear: the heir's road.
//
// Run: MODE=inventor SEED=3 npx vite-node sim/sim3-empire.ts
import { Sim, seedRandom } from "./harness";
import { jobHunt, workShift, maybeRaise, train } from "./routines";
import { DAYS_PER_YEAR } from "../src/helpers/hypertonCalendar";
import { netWorth } from "../src/helpers/legacy";
import { generateLore } from "../src/helpers/generateLore";
import { PROJECTS, PROPERTIES, IPO_MIN, empireOf, projectLock, ventureValuation, trustValue } from "../src/helpers/empire";
import { edgeOf } from "../src/helpers/heroSystem";

const OUT = process.env.SIM_OUT ?? "/tmp/claude-0/s/026852944177/scratchpad/sim-out";
const SEED = Number(process.env.SEED ?? 3);
const YEARS = Number(process.env.YEARS ?? 30);
const MODE = process.env.MODE === "heir" ? "heir" : "inventor";
seedRandom(SEED);

const name = MODE === "heir" ? "Bruno Ashcombe" : "Toni Sterling";
const lore = generateLore(name);
lore.tierIndex = MODE === "heir" ? 6 : 3;
const sim = new Sim(`sim3-${MODE}-seed${SEED}`, name, { age: 22, lore });
sim.storyChoice = (_b, choices) => choices[0];
sim.confrontChoice = () => "lie";
sim.govOffer = () => "decline";

const end = YEARS * DAYS_PER_YEAR;
const milestones: string[] = [];
const seen = new Set<string>();
const mark = (key: string, text: string) => { if (seen.has(key)) return; seen.add(key); const line = `D${sim.s.day} (year ${sim.year}, age ${sim.s.age}): ${text}`; milestones.push(line); sim.note(line); };
const thresholds = [100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000];

function cashUp(need: number): boolean {
  const s = sim.s;
  if (s.money >= need) return true;
  if (s.money + s.savings >= need) sim.act(`mobilebank:withdraw:${Math.ceil(need - s.money)}`);
  return sim.s.money >= need;
}

function study() {
  // Two evening study sessions at home: whichever skill the next project needs most.
  const s = sim.s;
  if (!sim.go("home")) return;
  const want: [string, number][] = [["technology", 6], ["intelligence", 6], ["coding", 4], ["business", 4]];
  for (let i = 0; i < 2 && sim.s.hour < 22 && sim.s.energy > 25; i++) {
    const next = want.find(([k, max]) => (sim.s.skills[k as keyof typeof s.skills]?.level ?? 0) < max);
    if (!next) break;
    if (next[0] === "coding") sim.act("learncoding");
    else sim.act(`practice:${next[0]}`);
  }
}

function runCompany() {
  const s = sim.s;
  const e = empireOf(s);
  if (!e.venture) {
    if (s.money + s.savings > 20_000 && cashUp(15_000) && sim.act("empire:found:Sterling Dynamics")) mark("found", "founded Sterling Dynamics");
    return;
  }
  const v = e.venture;
  if (!v.active) {
    const next = PROJECTS.find((p) => !v.done.includes(p.id) && !projectLock(s, p)) ?? null;
    const blocked = PROJECTS.find((p) => !v.done.includes(p.id) && (projectLock(s, p) ?? "").includes("needs ") && !(projectLock(s, p) ?? "").includes(" and ") && /technology|coding|intelligence|business/.test(projectLock(s, p) ?? ""));
    if (!next && blocked && !v.cto && s.money + s.savings > 50_000) { sim.act("empire:cto"); mark("cto", "hired a CTO"); }
    if (next && cashUp(next.cost)) { if (sim.act(`empire:project:${next.id}`)) sim.count(`project-${next.id}`); }
  }
  for (const p of empireOf(sim.s).venture!.done) mark(`done-${p}`, `completed ${PROJECTS.find((x) => x.id === p)!.name}`);
  const val = ventureValuation(empireOf(sim.s).venture);
  if (!empireOf(sim.s).venture!.public && val >= IPO_MIN && sim.act("empire:ipo")) mark("ipo", `IPO at a valuation of $${Math.round(val).toLocaleString()}`);
}

function investSpare(reserve: number) {
  const s = sim.s;
  const spare = s.money + s.savings - reserve;
  if (spare < 60_000) return;
  if (MODE === "inventor" && !empireOf(s).venture) return; // the company comes first
  // Biggest property we can afford, else the index fund.
  const kinds = (Object.keys(PROPERTIES) as (keyof typeof PROPERTIES)[]).filter((k) => PROPERTIES[k].price * 1.3 < spare).reverse();
  if (kinds.length && cashUp(PROPERTIES[kinds[0]].price * 1.3)) { if (sim.act(`empire:property:${kinds[0]}`)) sim.count(`property-${kinds[0]}`); return; }
  if (cashUp(spare * 0.8)) sim.act(`empire:buy:HYX:${Math.floor(spare * 0.8)}`);
}

function reserveFor(): number {
  const v = empireOf(sim.s).venture;
  if (MODE === "heir") return 20_000;
  if (!v) return 25_000;
  const next = PROJECTS.find((p) => !v.done.includes(p.id));
  return next ? next.cost * 1.1 : 50_000;
}

function manageMoney() {
  const s = sim.s;
  if (s.rentArrears > 0 && s.money > s.rentArrears) sim.act("mobilebank:rent:all");
  if (s.medicalDebt > 0 && s.money > s.medicalDebt) sim.act("mobilebank:medical:all");
  if (s.loan > 0 && s.money > s.loan) sim.act("mobilebank:repay:all");
  if (s.money > 1500) sim.act(`mobilebank:deposit:${Math.floor(s.money - 800)}`);
  if (s.money < 250 && s.savings > 400) sim.act("mobilebank:withdraw:400");
}

function heir() {
  const s = sim.s;
  const e = empireOf(s);
  if (!e.trust.claimed && sim.act("empire:trust")) mark("trust", `claimed the family trust: $${Math.round(trustValue(empireOf(sim.s))).toLocaleString()}`);
  if (empireOf(sim.s).trust.claimed) sim.act("empire:draw");
  train(sim);
  if (edgeOf(sim.s)) mark("edge", `has an edge: ${edgeOf(sim.s)}`);
  if (sim.s.money > 3000 && !sim.s.inventory.some((i) => i.gear === "armor") && sim.go("pawnshop")) sim.act("gear:black:armor");
}

let lastYear = sim.year;
const steps: Array<() => void> = [
  () => sim.handleSummons(),
  () => { sim.survive(); sim.medical(); },
  () => { if (sim.s.day % 4 === 1 && sim.s.groceries < 3 && sim.go("shop")) { sim.act("buy:groceries"); sim.act("buy:groceries"); } },
  () => { if (MODE === "heir") heir(); },
  () => { if (MODE === "inventor" && (!sim.s.job || sim.s.day % 6 === 2)) jobHunt(sim); },
  () => { if (MODE === "inventor") { workShift(sim); sim.survive(); maybeRaise(sim); } },
  () => { if (MODE === "inventor") runCompany(); },
  () => { if (MODE === "inventor") study(); },
  () => investSpare(reserveFor()),
  () => { if (sim.go("home")) for (let g = 0; g < 3 && sim.s.hour < 22 && !sim.confined; g++) { sim.survive(); if (!sim.act("relax") && !sim.act("rest")) break; } },
  () => { manageMoney(); sim.survive(); },
  () => sim.sleep(),
];

while (sim.s.day <= end && !sim.s.dead) {
  const dayStart = sim.s.day;
  sim.handlePrompts();
  if (sim.handleConfinement()) { if (sim.s.day === dayStart && !sim.confined) sim.sleep(); continue; }
  for (const step of steps) {
    if (sim.confined || sim.s.day !== dayStart) break;
    step();
    sim.handlePrompts();
  }
  if (sim.confined) continue;
  if (sim.s.day === dayStart && !sim.s.dead) for (let i = 0; i < 48 && sim.s.day === dayStart; i++) sim.act("wait");
  const nw = netWorth(sim.s);
  for (const t of thresholds) if (nw >= t) mark(`nw${t}`, `net worth passes $${t.toLocaleString()}`);
  if (sim.year !== lastYear) {
    lastYear = sim.year;
    const e = empireOf(sim.s);
    const v = e.venture;
    const line = `Y${sim.year - 1}: NW $${nw.toLocaleString()} | cash+savings $${Math.round(sim.s.money + sim.s.savings).toLocaleString()} | company ${v ? `${v.done.length} projects, profit $${v.profit.toLocaleString()}/day, value $${Math.round(ventureValuation(v)).toLocaleString()}, stake ${Math.round(v.stake * 100)}%` : "-"} | ${e.properties.length} properties | trust $${Math.round(trustValue(e)).toLocaleString()} | skills T${sim.s.skills.technology.level} I${sim.s.skills.intelligence.level} C${sim.s.skills.coding.level} B${sim.s.skills.business.level} | health ${Math.round(sim.s.health)}`;
    console.log(line); sim.note(line);
  }
  if (nw >= 1_000_000_000) break;
}

console.log("\nFINAL\n  " + sim.snapshot());
console.log("\nMILESTONES\n" + milestones.join("\n"));
console.log("COUNTERS " + JSON.stringify(sim.counters));
console.log("BUGS " + [...sim.bugs.entries()].map(([k, v]) => `${k}×${v.count}`).join(", "));
sim.write(OUT);
