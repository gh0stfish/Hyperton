// Scenario 1: be a hero AND a villain at the same time, for as long as possible. Be your own archnemesis.
//
// The game allows ONE masked persona with ONE alignment. So the plan is the closest thing the systems allow:
//  * by night, the masked hero "Nightjar" answers police calls, registers with Power Watch and climbs the rankings;
//  * under the player's REAL name, a criminal career: street crime, then a criminal organisation ("The Quiet Hand")
//    that takes over the same blocks Nightjar protects.
// Then we watch who works it out: friends' suspicion, the press (exposure), detectives (police attention) and
// Power Watch (licence revocation).
import { Sim, seedRandom } from "./harness";
import { jobHunt, workShift, maybeRaise, powerHunt, managePower, train, trainPower, patrol, tryRegister, commitCrime, runOrg, hasEdge } from "./routines";
import { DAYS_PER_YEAR } from "../src/helpers/hypertonCalendar";
import { openInvites, activeFights } from "../src/helpers/bonds";
import { buildContacts } from "../src/helpers/relationships";

const OUT = process.env.SIM_OUT ?? "/tmp/claude-0/s/026852944177/scratchpad/sim-out";
const SEED = Number(process.env.SEED ?? 7);
const YEARS = Number(process.env.YEARS ?? 20);
seedRandom(SEED);

const sim = new Sim(`sim1-seed${SEED}`, "Rowan Vale", { age: 24 });
sim.storyChoice = (beat, choices) => (beat === "leadtool" ? "team" : beat === "wraith" ? "stand" : beat === "sentinel" ? "ask" : beat === "wraith_offer" ? "refuse" : beat === "leadtool_hunt" ? "run" : beat === "sentinel_redeem" ? "accept" : choices[0]);
// Lie to everyone, always: the double life depends on it.
sim.confrontChoice = () => "lie";
sim.govOffer = () => "decline";

const HERO_NAME = "Nightjar";
const ORG_NAME = "The Quiet Hand";
const CRIME_START = 25;
const end = YEARS * DAYS_PER_YEAR;
const milestones: string[] = [];
const T0 = Date.now();
let crimeStarted = false;
let lastExposed = false, lastRegistry = "none", firstSuspicion = 0;

function manageMoney() {
  const s = sim.s;
  if (s.rentArrears > 0 && s.money > s.rentArrears) sim.act("mobilebank:rent:all");
  if (s.medicalDebt > 0 && s.money > s.medicalDebt) sim.act("mobilebank:medical:all");
  if (s.loan > 0 && s.money > s.loan) sim.act("mobilebank:repay:all");
  if (sim.s.money > 1500) sim.act(`mobilebank:deposit:${Math.floor(sim.s.money - 1000)}`);
  if (sim.s.money < 300 && sim.s.savings > 400) sim.act("mobilebank:withdraw:400");
}

function social() {
  const s = sim.s;
  for (const inv of openInvites(s)) if (inv.status === "pending") sim.act(`bonds:decline:${inv.id}`);
  for (const f of activeFights(s)) if (s.money > 60) sim.act(`bonds:gift:${f.id}`);
  if (s.day % 3 === 0) {
    const fam = [...s.lore.parents, ...s.lore.siblings.map((x) => x.name)][s.day % Math.max(1, s.lore.parents.length + s.lore.siblings.length)];
    if (fam) sim.act(`social:talk:family:${fam}`);
  }
  if (s.day % 4 === 0 && ["park", "downtown", "gym"].includes(s.location)) sim.act("chat");
}

function upgradeHome() {
  const s = sim.s;
  const want = s.savings > 30000 ? "townhouse" : s.savings > 6000 ? "apartment" : null;
  if (want && s.living?.home !== want && s.living?.home !== "townhouse" && s.living?.home !== "penthouse" && s.hour < 18) sim.act(`home:rent:${want}`);
  if (s.living?.wardrobe && !s.living.wardrobe.includes("hoodie") && s.money > 100 && s.hour >= 10 && s.hour < 20 && sim.go("downtown")) sim.act("wardrobe:buy:hoodie");
}

function isCrimeOn() { return sim.s.registry?.status === "registered" || sim.s.registry?.status === "revoked" || sim.s.day >= 160; }
function yearReport() {
  const line = `YEAR ${sim.year - 1} REPORT\n  ${sim.snapshot()}`;
  console.log(line);
  sim.note(line);
}

let lastYear = sim.year;
const steps: Array<() => void> = [
  () => sim.handleSummons(),
  () => { sim.survive(); sim.medical(); },
  () => { if (sim.s.day % 4 === 1 && sim.s.groceries < 3 && sim.go("shop")) { sim.act("buy:groceries"); sim.act("buy:groceries"); } },
  // Day: the civilian life that pays the bills.
  () => { if (!sim.s.job || sim.s.day % 6 === 2) jobHunt(sim); },
  () => { workShift(sim); sim.handlePrompts(); sim.survive(); },
  () => maybeRaise(sim),
  () => { if (sim.s.registry?.status !== "registered" && sim.s.day % 3 === 0) tryRegister(sim); },
  () => { train(sim); sim.survive(); },
  () => { powerHunt(sim); managePower(sim); if (sim.s.day % 2 === 0) trainPower(sim); },
  () => upgradeHome(),
  () => { social(); sim.handlePrompts(); },
  // The mask: as soon as there's something behind it.
  () => {
    if (hasEdge(sim) && !sim.s.hero?.persona) {
      if (sim.go("home") && sim.act(`identity:create:Hero:half:#17171f:#ffe04a:1:${HERO_NAME}`)) sim.note(`Created the masked hero persona ${HERO_NAME}.`);
    }
    if (sim.s.living?.wardrobe?.includes("hoodie") && sim.s.living.outfit !== "hoodie" && sim.go("home")) sim.act("wardrobe:wear:hoodie");
  },
  // Evening: Nightjar patrols.
  () => {
    if (sim.s.hero?.persona && sim.s.hour < 23) {
      sim.go("home");
      for (let g = 0; g < 40 && sim.s.hour < 18 && !sim.confined; g++) { sim.survive(); if (!sim.act("rest") && !sim.act("relax") && !sim.act("wait")) break; }
      if (!sim.confined) patrol(sim, isCrimeOn() ? 1 : 2);
    }
    sim.survive();
  },
  // Night: Rowan Vale, crime boss.
  () => {
    const crimeOn = isCrimeOn();
    if (crimeOn && sim.s.day >= CRIME_START && !sim.s.law?.custody) {
      if (!crimeStarted) { crimeStarted = true; sim.note(`The double life begins: Rowan Vale commits a first crime (registry: ${sim.s.registry?.status ?? "none"}).`); }
      // Wait for dark if needed, then a crime most nights.
      for (let g = 0; g < 8 && sim.s.hour < 20 && sim.s.hour >= 6 && !sim.confined; g++) if (!sim.act("wait")) break;
      if (sim.s.day % 3 !== 0 && !sim.confined) commitCrime(sim, { maxWanted: 38 });
      if (!sim.confined) runOrg(sim, ORG_NAME);
      if (!sim.confined && (sim.s.crime?.wanted ?? 0) >= 40 && sim.go("police")) sim.act("law:inform");
    }
  },
  () => { manageMoney(); sim.handlePrompts(); sim.survive(); },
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
  // Safety net: if nothing advanced the day, force it (and flag it).
  if (sim.s.day === dayStart && !sim.s.dead) {
    sim.bug("day-did-not-advance", `day ${dayStart} hour ${sim.s.hour} loc ${sim.s.location}`);
    for (let i = 0; i < 48 && sim.s.day === dayStart; i++) sim.act("wait");
  }

  // Track the double life.
  const h = sim.s.hero;
  if (h) {
    if (h.exposed && !lastExposed) { milestones.push(`D${sim.s.day}: EXPOSED. The city knows ${HERO_NAME} is Rowan Vale.`); lastExposed = true; }
    const top = Math.max(0, ...Object.values(h.suspicion));
    if (top >= 45 && !firstSuspicion) { firstSuspicion = sim.s.day; milestones.push(`D${sim.s.day}: first contact reaches suspicion 45 (they start asking).`); }
  }
  const reg = sim.s.registry?.status ?? "none";
  if (reg !== lastRegistry) { milestones.push(`D${sim.s.day}: registry ${lastRegistry} → ${reg}${sim.s.registry?.revokedReason ? ` (${sim.s.registry.revokedReason})` : ""}`); lastRegistry = reg; }
  if (sim.year !== lastYear) { yearReport(); lastYear = sim.year; }
  if (sim.s.day % 10 === 0) process.stderr.write(`day ${sim.s.day} t=${((Date.now() - T0) / 1000).toFixed(1)}s log=${sim.log.length}\n`);
}

console.log("\nFINAL\n  " + sim.snapshot());
console.log("\nMILESTONES\n" + milestones.join("\n"));
const contacts = (() => { try { const c = buildContacts(sim.s); return [...c.family, ...c.friends, ...c.work]; } catch { return []; } })();
const sus = Object.entries(sim.s.hero?.suspicion ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${contacts.find((c) => c.key === k)?.display ?? k}: ${v}`);
console.log("\nTOP SUSPICION: " + sus.join(", "));
console.log("KNOWS: " + (sim.s.hero?.knows ?? []).join(", "));
console.log("COUNTERS " + JSON.stringify(sim.counters));
console.log("BUGS " + [...sim.bugs.entries()].map(([k, v]) => `${k}×${v.count}`).join(", "));
sim.note("MILESTONES\n" + milestones.join("\n"));
sim.write(OUT);
