// Crime: deliberate criminal activity, criminal reputation and criminal organisations.
//
// The Crime menu is an access point. Every activity happens at a real place, at a real time of day, costs hours and
// energy, uses your skills (and power or gear where it fits), and carries risk: police attention, investigation,
// arrest and court (helpers/law).
//
// Three scores are kept apart on purpose:
//  * criminal reputation (`rep`): how known you are in criminal circles. Fades when you stop.
//  * police attention (`wanted`): how hard the police are looking at YOU, your real name. Cools when you're clean.
//  * villain heat (HeroState.heat, helpers/villainPath): attention on your masked villain persona.
// Public fame and ordinary reputation are separate again. Rates live in helpers/balance (PLACEHOLDERS).
// Only TYPES come from gameEngine.

import type { GameState, SkillKey } from "./gameEngine";
import { BALANCE } from "./balance";
import { isOpenAt } from "./world";
import { perksOf, usePower } from "./heroSystem";
import { gearPerks, stealPrototype } from "./gear";
import { revokeLicense, isRegistered } from "./registration";

const C = BALANCE.crime;

export type CrimeCategory = "financial" | "violent" | "organized" | "cyber" | "super";
export const CATEGORY_INFO: Record<CrimeCategory, { label: string; icon: string }> = {
  financial: { label: "Financial crimes", icon: "💰" },
  violent: { label: "Violent crimes", icon: "👊" },
  organized: { label: "Organized crime", icon: "🕵" },
  cyber: { label: "Cybercrime", icon: "💻" },
  super: { label: "Supervillain activities", icon: "⚡" },
};

export interface CrimeDef {
  id: string;
  name: string;
  category: CrimeCategory;
  places: string[];
  /** "night" = 8 PM–5 AM, "day" = 8 AM–6 PM. */
  when?: "night" | "day";
  /** Done while the place is shut (a break-in): opening hours don't apply. */
  breakIn?: boolean;
  hours: number;
  energy: number;
  skills: SkillKey[];
  minRep: number;
  needs?: "power" | "edge" | "org";
  pay: [number, number];
  rep: number;
  wanted: number;
  /** Base chance of being identified, 0–1. */
  risk: number;
  /** Charge severity if it goes to court, 1–5. */
  severity: number;
  charge: string;
  desc: string;
  win: string;
  lose: string;
}

export const CRIMES: CrimeDef[] = [
  { id: "pickpocket", name: "Pick pockets", category: "financial", places: ["downtown", "shop"], when: "day", hours: 1, energy: 6, skills: ["discipline", "charisma"], minRep: 0, pay: [20, 90], rep: 2, wanted: 6, risk: 0.25, severity: 1, charge: "theft", desc: "Work the lunch crowd.", win: "Three wallets, nobody the wiser.", lose: "A man grabs your wrist. You twist free and run." },
  { id: "shoplift", name: "Shoplift", category: "financial", places: ["shop", "pawnshop"], hours: 1, energy: 4, skills: ["discipline"], minRep: 0, pay: [15, 60], rep: 1, wanted: 4, risk: 0.3, severity: 1, charge: "shoplifting", desc: "Small things, big pockets.", win: "You walk out heavier than you walked in.", lose: "The owner is watching the mirror. You put it back and leave fast." },
  { id: "scam", name: "Run a phone scam", category: "financial", places: ["home"], hours: 2, energy: 5, skills: ["charisma", "technology"], minRep: 0, pay: [60, 220], rep: 2, wanted: 5, risk: 0.18, severity: 2, charge: "fraud", desc: "\"This is your bank's security team...\"", win: "Two marks read you their card numbers. You feel sick and richer.", lose: "Every call hangs up on you. One of them was a retired detective." },
  { id: "fraud", name: "Loan application fraud", category: "financial", places: ["bank"], when: "day", hours: 2, energy: 6, skills: ["intelligence", "business"], minRep: 10, pay: [250, 700], rep: 4, wanted: 12, risk: 0.3, severity: 3, charge: "bank fraud", desc: "A stranger's identity, your signature.", win: "The loan clears into an account that isn't quite yours.", lose: "The clerk excuses herself to 'check something'. You don't wait." },
  { id: "extortion", name: "Collect protection money", category: "financial", places: ["restaurant", "salon", "pawnshop"], hours: 1, energy: 8, skills: ["charisma", "fighting"], minRep: 10, pay: [100, 300], rep: 5, wanted: 10, risk: 0.3, severity: 3, charge: "extortion", desc: "Nice place. Shame if something happened.", win: "The envelope is thicker than last week's.", lose: "He calls your bluff, and his cousin calls the police." },
  { id: "robbery", name: "Rob the bank", category: "financial", places: ["bank"], when: "day", hours: 2, energy: 20, skills: ["fighting", "intelligence"], minRep: 30, needs: "org", pay: [1500, 4000], rep: 12, wanted: 35, risk: 0.55, severity: 5, charge: "armed robbery", desc: "Your crew, four minutes, one vault.", win: "Four minutes, one vault, no shots fired. The getaway car is waiting.", lose: "The silent alarm wasn't silent enough. You get out with nothing." },
  { id: "mugging", name: "Mug someone", category: "violent", places: ["park", "downtown"], when: "night", hours: 1, energy: 8, skills: ["fighting"], minRep: 0, pay: [30, 120], rep: 3, wanted: 10, risk: 0.3, severity: 3, charge: "robbery with violence", desc: "A dark path, a nice watch.", win: "They hand it over without a fight. You don't look back.", lose: "They fight back. Hard. You run with a split lip and nothing else." },
  { id: "collect", name: "Rough up a debtor", category: "violent", places: ["downtown"], when: "night", hours: 1, energy: 10, skills: ["fighting", "fitness"], minRep: 5, pay: [80, 200], rep: 4, wanted: 9, risk: 0.25, severity: 3, charge: "assault", desc: "A loan shark needs a message delivered.", win: "Message delivered. The loan shark pays on time, which is more than the debtor did.", lose: "The debtor has friends. You leave limping." },
  { id: "kidnap", name: "Snatch a rival courier", category: "violent", places: ["hideout"], when: "night", hours: 3, energy: 18, skills: ["fighting", "intelligence"], minRep: 30, needs: "org", pay: [800, 2000], rep: 10, wanted: 25, risk: 0.45, severity: 5, charge: "kidnapping", desc: "Hold the Elbow Clan's bagman until they pay to get him back.", win: "The Clan pays. The bagman goes home with a story and no bruises.", lose: "The bagman slips his ropes and takes your car." },
  { id: "crewjob", name: "Drive for a crew", category: "organized", places: ["hideout"], when: "night", hours: 3, energy: 12, skills: ["discipline", "fitness"], minRep: 10, pay: [200, 500], rep: 5, wanted: 10, risk: 0.25, severity: 3, charge: "conspiracy", desc: "Somebody else's job. Your wheels.", win: "In, out, cash in an envelope. The crew wants you back.", lose: "A police cruiser follows you for six blocks. The crew scatters." },
  { id: "hack", name: "Drain a dormant account", category: "cyber", places: ["home", "techhub"], hours: 2, energy: 6, skills: ["coding", "technology"], minRep: 0, pay: [150, 600], rep: 3, wanted: 8, risk: 0.2, severity: 3, charge: "computer fraud", desc: "Old accounts, weak passwords.", win: "The transfer goes through, bounced through four countries.", lose: "A fraud flag trips halfway through. You pull the plug and wipe everything." },
  { id: "idtheft", name: "Steal identities", category: "cyber", places: ["techhub"], hours: 2, energy: 5, skills: ["technology", "charisma"], minRep: 0, pay: [100, 400], rep: 2, wanted: 6, risk: 0.2, severity: 2, charge: "identity theft", desc: "A fake Wi-Fi hotspot and a lot of trusting laptops.", win: "Forty logins harvested and sold before lunch.", lose: "A coder notices the fake hotspot and starts asking around." },
  { id: "datatheft", name: "Steal R&D data", category: "cyber", places: ["rnd"], when: "day", hours: 3, energy: 10, skills: ["coding", "intelligence"], minRep: 10, pay: [400, 1200], rep: 6, wanted: 15, risk: 0.35, severity: 4, charge: "industrial espionage", desc: "Dwayne Enterprises' research is worth a fortune to the right buyer.", win: "Gigabytes of prototype schematics, sold to a buyer who doesn't give a name.", lose: "Corporate security notices a USB stick that shouldn't be there." },
  { id: "prototype", name: "Steal a prototype", category: "super", places: ["rnd"], when: "night", breakIn: true, hours: 3, energy: 18, skills: ["intelligence", "discipline"], minRep: 10, needs: "edge", pay: [0, 0], rep: 8, wanted: 22, risk: 0.45, severity: 4, charge: "theft of classified technology", desc: "Walk out with technology nobody is supposed to have.", win: "You walk out of Dwayne Enterprises with a prototype under your arm.", lose: "Laser grid. Alarms. You leave empty-handed and very fast." },
  { id: "sabotage", name: "Sabotage a substation", category: "super", places: ["downtown", "techhub"], when: "night", breakIn: true, hours: 2, energy: 15, skills: ["technology", "intelligence"], minRep: 10, needs: "edge", pay: [300, 800], rep: 7, wanted: 18, risk: 0.35, severity: 4, charge: "sabotage", desc: "A crew needs the lights out for an hour. They'll pay.", win: "The block goes dark on schedule. Somewhere, a vault door opens.", lose: "The substation fights back. Sparks, sirens, and your face on a camera." },
  { id: "intimidate", name: "Make an example", category: "super", places: ["restaurant", "pawnshop", "downtown"], hours: 1, energy: 12, skills: ["charisma"], minRep: 5, needs: "power", pay: [150, 400], rep: 8, wanted: 12, risk: 0.35, severity: 3, charge: "threatening behaviour", desc: "Show a business what your power can do. They'll pay to never see it again.", win: "One demonstration. They pay, and they tell everyone.", lose: "The demonstration goes wrong. Your power makes the evening news." },
];
export const crimeDef = (id: string) => CRIMES.find((c) => c.id === id);

// ---------------------------------------------------------------------------------------------------------------

export type Role = "muscle" | "hacker" | "lookout" | "driver";
export const ROLES: Record<Role, { label: string; helps: CrimeCategory[]; note: string }> = {
  muscle: { label: "Muscle", helps: ["violent", "financial"], note: "Better odds on violent and financial jobs" },
  hacker: { label: "Hacker", helps: ["cyber", "super"], note: "Better odds on cybercrime and tech jobs" },
  lookout: { label: "Lookout", helps: [], note: "Lower risk of being identified on any job" },
  driver: { label: "Driver", helps: ["organized", "financial"], note: "Better getaways on crew jobs and robberies" },
};
export interface Member { id: string; name: string; role: Role; loyalty: number }
export interface Organization {
  name: string;
  foundedDay: number;
  members: Member[];
  /** Locations under your influence. */
  territory: string[];
  influence: number;
  /** How hot the war with the Elbow Clan is, 0–100. */
  rivalry: number;
  lastOpDay: number;
}

export interface CrimeRecordEntry { day: number; id: string; ok: boolean; caught: boolean }
export interface CrimeState {
  rep: number;
  wanted: number;
  lastCrimeDay: number;
  committed: number;
  convictions: number;
  record: CrimeRecordEntry[];
  org: Organization | null;
  /** The last crime the police could pin on you, for a summons. */
  lastCharge: { name: string; severity: number } | null;
}

export const emptyCrime = (): CrimeState => ({ rep: 0, wanted: 0, lastCrimeDay: 0, committed: 0, convictions: 0, record: [], org: null, lastCharge: null });
const num = (x: unknown, lo = 0, hi = 1e9) => Math.max(lo, Math.min(hi, Number.isFinite(Number(x)) ? Math.round(Number(x)) : lo));
export function sanitizeCrime(raw: unknown): CrimeState {
  const r = raw && typeof raw === "object" ? (raw as Partial<CrimeState>) : {};
  const o = r.org && typeof r.org === "object" ? r.org : null;
  return {
    rep: num(r.rep, 0, 100),
    wanted: num(r.wanted, 0, 100),
    lastCrimeDay: num(r.lastCrimeDay),
    committed: num(r.committed),
    convictions: num(r.convictions),
    record: Array.isArray(r.record) ? r.record.filter((x) => x && typeof x.id === "string").map((x) => ({ day: num(x.day), id: x.id, ok: !!x.ok, caught: !!x.caught })).slice(-20) : [],
    org: o && typeof o.name === "string" ? {
      name: o.name.slice(0, 32),
      foundedDay: num(o.foundedDay),
      members: Array.isArray(o.members) ? o.members.filter((m) => m && typeof m.name === "string" && m.role in ROLES).map((m) => ({ id: String(m.id), name: m.name, role: m.role, loyalty: num(m.loyalty, 0, 100) })).slice(0, C.orgMaxMembers) : [],
      territory: Array.isArray(o.territory) ? o.territory.filter((t): t is string => typeof t === "string").slice(0, 8) : [],
      influence: num(o.influence, 0, 100),
      rivalry: num(o.rivalry, 0, 100),
      lastOpDay: num(o.lastOpDay),
    } : null,
    lastCharge: r.lastCharge && typeof r.lastCharge.name === "string" ? { name: r.lastCharge.name, severity: num(r.lastCharge.severity, 1, 5) } : null,
  };
}
export const crimeOf = (s: GameState): CrimeState => s.crime ?? emptyCrime();

export function repTier(rep: number): { label: string; index: number; next: number | null } {
  const tiers = C.tiers;
  let i = 0;
  for (let k = 0; k < tiers.length; k++) if (rep >= tiers[k].min) i = k;
  return { label: tiers[i].label, index: i, next: tiers[i + 1]?.min ?? null };
}

export function wantedLabel(w: number): { label: string; tone: "good" | "warn" | "bad" } {
  return w >= 80 ? { label: "Manhunt", tone: "bad" } : w >= C.investigateAt ? { label: "Under investigation", tone: "bad" } : w >= 20 ? { label: "Person of interest", tone: "warn" } : { label: "Clean", tone: "good" };
}

const inWindow = (d: CrimeDef, h: number) => !d.when || (d.when === "night" ? h >= 20 || h < 5 : h >= 8 && h < 18);
const edgeOk = (s: GameState) => (s.powers && !!s.hero?.power) || gearPerks(s).crime + gearPerks(s).combat + gearPerks(s).stealth > 0;

/** Why a crime can't be done right now, or null. */
export function crimeBlock(s: GameState, d: CrimeDef): string | null {
  const c = crimeOf(s);
  if (s.age < 18) return "Not at your age.";
  if (c.rep < d.minRep) return `Nobody trusts you with this yet (criminal reputation ${d.minRep}).`;
  if (d.needs === "power" && !(s.powers && s.hero?.power)) return "Needs a superpower.";
  if (d.needs === "edge" && !edgeOk(s)) return "Needs a power or the right gear.";
  if (d.needs === "org" && !(c.org && c.org.members.length >= 2)) return "Needs a crew: an organisation with two or more members.";
  if (!inWindow(d, s.hour)) return d.when === "night" ? "Only after dark (8 PM–5 AM)." : "Only in business hours (8 AM–6 PM).";
  // Anything but a break-in needs the place open, for the whole job.
  const where = d.places.includes(s.location) ? s.location : null;
  if (where && !d.breakIn && !(isOpenAt(where, s.hour) && isOpenAt(where, s.hour + d.hours - 0.01))) return "The place is closed (or closes before you'd finish).";
  if (s.energy < d.energy + 2) return `Needs ${d.energy} energy.`;
  return null;
}

const roleBonus = (s: GameState, d: CrimeDef) => {
  const org = crimeOf(s).org;
  if (!org) return { odds: 0, risk: 0 };
  let odds = 0;
  let risk = 0;
  for (const m of org.members) {
    if (ROLES[m.role].helps.includes(d.category)) odds += 0.04;
    if (m.role === "lookout") risk += 0.06;
  }
  return { odds: Math.min(0.15, odds), risk: Math.min(0.2, risk) };
};

export function crimeOdds(s: GameState, d: CrimeDef): number {
  const lv = d.skills.reduce((sum, k) => sum + (s.skills[k]?.level ?? 0), 0) / d.skills.length;
  const g = gearPerks(s);
  const p = perksOf(s);
  let chance = 0.45 + lv * 0.07 - (d.severity - 1) * 0.05 + g.crime + roleBonus(s, d).odds - crimeOf(s).wanted / 300;
  if (d.category === "violent" || d.id === "robbery") chance += (p.combat + g.combat) * 0.3;
  if (d.needs === "power" || d.needs === "edge") chance += 0.1 + (s.hero?.level ?? 0) * 0.02;
  chance += karmaLuckOf(s);
  return Math.max(0.08, Math.min(0.92, chance));
}

/** Chance of being identified after the job. */
export function crimeRisk(s: GameState, d: CrimeDef, ok: boolean): number {
  const stealth = Math.min(0.7, perksOf(s).stealth + gearPerks(s).stealth + roleBonus(s, d).risk);
  // Bad karma has a way of putting a witness in the wrong place. Scouting first (drone, scanner) helps.
  const karma = s.karma?.karma ?? 0;
  const scouted = (s.storylines?.flags?.scouted ?? 0) === s.day + 1;
  return Math.max(0.03, d.risk * (ok ? 0.45 : 1.2) * (1 - stealth) * (1 + Math.max(0, -karma) / 400) * (scouted ? 0.8 : 1));
}

/** Karma's thumb on the scale, read straight from the state (helpers/karma imports this module). */
const karmaLuckOf = (s: GameState): number => Math.max(-0.05, Math.min(0.05, (s.karma?.karma ?? 0) / 2000));

/** A mini-game result in an action id (`...:mg:<score>`), 0–100, or null for a dice roll. */
function mgAt(parts: string[], at: number): number | null {
  if (parts[at] !== "mg") return null;
  const n = Number(parts[at + 1]);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
}

const clamp = (x: number) => Math.max(0, Math.min(100, x));
function bump(s: GameState, patch: Partial<CrimeState>): void {
  s.crime = { ...crimeOf(s), ...patch };
}

// ---------------------------------------------------------------------------------------------------------------
// Daily: reputation fades, police attention cools, the rival crew pushes, and your rackets pay out.
// ---------------------------------------------------------------------------------------------------------------

export function tickCrime(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const c = crimeOf(s);
  if (!c.committed && !c.org && !c.rep && !c.wanted) return;
  let rep = c.rep;
  const idle = s.day - c.lastCrimeDay;
  if (rep > 0 && idle > C.decayGraceDays) {
    rep = Math.max(0, rep - C.decayPerDay);
    const before = repTier(c.rep), after = repTier(rep);
    if (after.index < before.index) logs.push(`You've been out of the game a while. The street has stopped talking about you: criminal reputation is down to "${after.label}".`);
  }
  const fugitive = s.law?.custody?.stage === "fugitive";
  const wanted = fugitive ? Math.max(80, c.wanted) : Math.max(0, c.wanted - (idle >= 1 ? C.wantedCoolPerDay : 0));
  let org = c.org;
  if (org) {
    // Rival trouble scales with how hard you've pushed the Elbow Clan.
    if (rng() < C.rivalChance * (0.5 + org.rivalry / 50)) {
      const roll = rng();
      if (roll < 0.4 && org.members.length) {
        const gone = org.members[Math.floor(rng() * org.members.length)];
        org = { ...org, members: org.members.filter((m) => m.id !== gone.id), rivalry: clamp(org.rivalry + 5) };
        logs.push(`The Elbow Clan got to ${gone.name}. They've left ${org.name}, and town.`);
      } else if (roll < 0.7 && org.territory.length > 1) {
        const lost = org.territory[org.territory.length - 1];
        org = { ...org, territory: org.territory.slice(0, -1), influence: clamp(org.influence - 10) };
        logs.push(`The Elbow Clan moves in on your turf. ${org.name} loses its hold on ${placeLabel(lost)}.`);
      } else {
        org = { ...org, influence: clamp(org.influence - 6), rivalry: clamp(org.rivalry + 8) };
        logs.push(`Someone sprays an elbow over ${org.name}'s tag. Influence slips. Your crew wants a response.`);
      }
    }
    org = { ...org, members: org.members.map((m) => ({ ...m, loyalty: clamp(m.loyalty - (s.day - org!.lastOpDay > 4 ? 3 : 0)) })) };
    const walked = org.members.filter((m) => m.loyalty <= 0);
    if (walked.length) {
      org = { ...org, members: org.members.filter((m) => m.loyalty > 0) };
      logs.push(`${walked.map((m) => m.name).join(" and ")} walked out of ${org.name}. Nobody stays loyal to a crew that does nothing.`);
    }
  }
  s.crime = { ...c, rep, wanted, org };
}

const PLACE_LABELS: Record<string, string> = { downtown: "Downtown", park: "City Park", shop: "the Corner Shop", restaurant: "the Community Restaurant", salon: "the Salon", pawnshop: "the Pawn Shop", techhub: "the Tech Hub", gym: "the Gym", scrapyard: "the Scrapyard", bank: "City Bank" };
export const placeLabel = (id: string) => PLACE_LABELS[id] ?? id;
export const TERRITORY = ["downtown", "pawnshop", "restaurant", "salon", "scrapyard", "park", "techhub", "shop"];

// ---------------------------------------------------------------------------------------------------------------
// crime:do:<id>, crime:org:found:<name>, crime:org:recruit, crime:org:role:<memberId>:<role>, crime:org:op,
// crime:org:expand:<place>, crime:org:retaliate
// ---------------------------------------------------------------------------------------------------------------

export type CrimeRes = { message: string; failed?: boolean; hours: number; energy: number; caught?: { name: string; severity: number } };
const no = (message: string): CrimeRes => ({ message, failed: true, hours: 0, energy: 0 });

const FIRST = ["Dex", "Mags", "Tully", "Rook", "Nina", "Sal", "Jojo", "Vee", "Priya", "Hank", "Ozzie", "Lark", "Bram", "Cass"];
const LAST = ["Malloy", "Okafor", "Reyes", "Duquette", "Vance", "Szabo", "Pike", "Kowal", "Amari", "Lund"];

export function runCrime(s: GameState, parts: string[], deps: { gainSkill: (k: SkillKey, n: number) => string }, rng: () => number = Math.random): CrimeRes {
  const [, a, b, c2, d2] = parts;
  const c = crimeOf(s);
  if (s.law?.custody && s.law.custody.stage !== "fugitive") return no("Not from in here.");
  if (a === "do") {
    const d = crimeDef(b);
    if (!d) return no("What job?");
    if (!d.places.includes(s.location)) return no(`That happens at ${d.places.map(placeLabel).join(" or ")}.`);
    const block = crimeBlock(s, d);
    if (block) return no(block);
    // Played as a mini-game (crime:do:<id>:mg:<score>): the score decides it, and a clean run is harder to identify.
    const mg = mgAt(parts, 3);
    const ok = mg === null ? rng() < crimeOdds(s, d) : mg >= 50;
    const identified = rng() < crimeRisk(s, d, ok) * (mg === null ? 1 : 1.4 - mg * 0.009);
    let pay = ok ? d.pay[0] + Math.floor(rng() * (d.pay[1] - d.pay[0] + 1)) : 0;
    const extra: string[] = [];
    if (ok && d.id === "prototype") {
      const item = stealPrototype(s, rng);
      s.inventory = [...s.inventory, item];
      extra.push(`You have a ${item.name.toLowerCase()} now.`);
    }
    if (ok && d.id === "shoplift" && rng() < 0.5) { s.groceries += 2; pay = Math.round(pay / 2); }
    s.money += pay;
    // A power used in public is a sighting: the existing identity system takes it from there.
    if (d.needs === "power" || (d.needs === "edge" && s.powers && s.hero?.power)) usePower(s, 12, true);
    for (const k of d.skills) extra.push(deps.gainSkill(k, ok ? 4 : 2).trim());
    const repGain = ok ? d.rep : Math.ceil(d.rep / 3);
    const wantedGain = identified ? d.wanted : Math.round(d.wanted * 0.3);
    const record = [...c.record, { day: s.day, id: d.id, ok, caught: identified }].slice(-20);
    s.crime = { ...c, rep: clamp(c.rep + repGain), wanted: clamp(c.wanted + wantedGain), lastCrimeDay: s.day, committed: c.committed + 1, record, lastCharge: { name: d.charge, severity: d.severity } };
    if (!ok) s.health = clamp(s.health - (d.category === "violent" ? 10 : 3));
    s.happiness = clamp(s.happiness + (ok ? 2 : -4));
    let licence = "";
    if (isRegistered(s) && identified) licence = revokeLicense(s, d.category === "super" ? "caught using powers for crime" : `identified committing ${d.charge}`);
    const tier = repTier(clamp(c.rep + repGain));
    const promoted = tier.index > repTier(c.rep).index ? ` Word gets around: you're ${/^[aeiou]/i.test(tier.label) ? "an" : "a"} ${tier.label} now.` : "";
    // Caught red-handed on a botched job: straight to the cells. Identified on a clean one: the police build a case.
    const redHanded = identified && !ok && rng() < 0.5;
    const body = `${ok ? d.win : d.lose}${pay ? ` +$${pay}.` : ""}${extra.filter(Boolean).length ? " " + extra.filter(Boolean).join(" ") : ""}${identified ? " Someone got a good look at you." : ""}${promoted}${licence}`;
    return { message: body, hours: d.hours, energy: d.energy, caught: redHanded ? { name: d.charge, severity: d.severity } : undefined };
  }
  if (a === "org") {
    const org = c.org;
    if (b === "found") {
      if (org) return no(`You already run ${org.name}.`);
      if (s.location !== "hideout") return no("Organisations are founded in the hideout, where people can vouch for you.");
      if (c.rep < C.orgMinRep) return no(`Nobody follows a nobody. You need a criminal reputation of ${C.orgMinRep}.`);
      if (s.money < C.orgCost) return no(`A base, a crew and a reason to follow you: $${C.orgCost.toLocaleString()}.`);
      const name = parts.slice(3).join(":").replace(/[^A-Za-z0-9 '&-]/g, "").trim().slice(0, 28);
      if (name.length < 3) return no("Your organisation needs a name.");
      s.money -= C.orgCost;
      s.crime = { ...c, org: { name, foundedDay: s.day, members: [], territory: ["scrapyard"], influence: 10, rivalry: 10, lastOpDay: s.day - 1 } };
      return { message: `You lease a shuttered warehouse by the scrapyard and paint ${name.toUpperCase()} on the door. It's yours. ${name} HQ is on your map. Now find people to fill it.`, hours: 2, energy: 6 };
    }
    if (!org) return no("You don't run an organisation.");
    if (b === "recruit") {
      if (s.location !== "hideout" && s.location !== "orghq") return no("Recruit at the hideout or your HQ.");
      if (org.members.length >= C.orgMaxMembers) return no(`${org.name} is as big as you can manage (${C.orgMaxMembers}).`);
      if (s.money < C.recruitCost) return no(`Signing bonus: $${C.recruitCost}.`);
      s.money -= C.recruitCost;
      const roles = Object.keys(ROLES) as Role[];
      const m: Member = { id: `m${s.day}${s.hour}${org.members.length}`, name: `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`, role: roles[Math.floor(rng() * roles.length)], loyalty: 60 + Math.floor(rng() * 30) };
      s.crime = { ...c, org: { ...org, members: [...org.members, m] } };
      return { message: `${m.name} joins ${org.name} as ${ROLES[m.role].label.toLowerCase()}. They shake your hand and pocket $${C.recruitCost}.`, hours: 1, energy: 3 };
    }
    if (b === "role") {
      const role = d2 as Role;
      if (!(role in ROLES)) return no("Pick a role.");
      if (!org.members.some((m) => m.id === c2)) return no("Who?");
      s.crime = { ...c, org: { ...org, members: org.members.map((m) => (m.id === c2 ? { ...m, role } : m)) } };
      return { message: `Reassigned: ${org.members.find((m) => m.id === c2)!.name} is your ${ROLES[role].label.toLowerCase()} now.`, hours: 0, energy: 0 };
    }
    if (b === "op") {
      if (s.location !== "orghq") return no(`Operations are run from ${org.name} HQ.`);
      if (org.lastOpDay === s.day) return no("One operation a day. Don't get greedy.");
      if (!org.members.length) return no("You need at least one member to run anything.");
      const take = Math.round((org.members.length * 40 + org.territory.length * 60) * (0.6 + org.influence / 100) * (0.7 + rng() * 0.6));
      s.money += take;
      s.crime = { ...c, rep: clamp(c.rep + 1), wanted: clamp(c.wanted + 3), lastCrimeDay: s.day, org: { ...org, lastOpDay: s.day, influence: clamp(org.influence + 3), members: org.members.map((m) => ({ ...m, loyalty: clamp(m.loyalty + 4) })) } };
      return { message: `You run the day's rackets across ${org.territory.length} block${org.territory.length === 1 ? "" : "s"}. ${org.name} takes in $${take}. The crew is happy.`, hours: 2, energy: 6 };
    }
    if (b === "expand") {
      if (s.location !== "orghq") return no(`Plan expansions from ${org.name} HQ.`);
      const place = c2;
      if (!TERRITORY.includes(place) || org.territory.includes(place)) return no("Pick somewhere new.");
      const need = org.territory.length * 15;
      if (org.influence < need) return no(`You need influence ${need} to hold more ground.`);
      if (org.members.length < org.territory.length + 1) return no("You need more people to hold more ground.");
      s.crime = { ...c, wanted: clamp(c.wanted + 6), rep: clamp(c.rep + 4), lastCrimeDay: s.day, org: { ...org, territory: [...org.territory, place], rivalry: clamp(org.rivalry + 15) } };
      return { message: `${org.name} moves into ${placeLabel(place)}. The shop owners there pay you now. The Elbow Clan noticed.`, hours: 3, energy: 10 };
    }
    if (b === "retaliate") {
      if (s.location !== "orghq") return no("Plan it at your HQ.");
      if (org.rivalry < 20) return no("Nothing to retaliate for.");
      const muscle = org.members.filter((m) => m.role === "muscle").length;
      const win = rng() < 0.35 + muscle * 0.1 + (s.skills.fighting?.level ?? 0) * 0.04 + perksOf(s).combat * 0.3;
      s.crime = { ...c, wanted: clamp(c.wanted + 10), lastCrimeDay: s.day, rep: clamp(c.rep + (win ? 6 : 1)), org: { ...org, rivalry: clamp(org.rivalry + (win ? -30 : 10)), influence: clamp(org.influence + (win ? 10 : -5)) } };
      if (!win) s.health = clamp(s.health - 15);
      return { message: win ? "You hit the Elbow Clan's stash house at 3 AM. By sunrise everyone knows whose blocks these are." : "The Clan was waiting. You get out bruised and bleeding. Health -15.", hours: 3, energy: 15 };
    }
  }
  return no("Nothing happens.");
}
