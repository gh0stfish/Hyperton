// The Power Watch Hero Registration Program, run from Power Watch HQ, Downtown.
//
// Apply in person -> assessment of your attributes -> three practical challenges -> pass or fail.
// A pass makes you a registered hero (a licence, official assignments, a "Registered" badge on Power Watch).
// A fail means a five-day wait before a retake (CONFIRMED). Powers help but never guarantee a pass; the unpowered
// face a harder exam but can pass on skill. Five qualifying critical mission failures (CONFIRMED), or being caught
// at crime or villainy, cost the licence. Thresholds live in helpers/balance (PLACEHOLDERS).
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { MissionDef } from "./missions";
import { BALANCE } from "./balance";
import { POWERS, perksOf } from "./heroSystem";
import { combatGear, gearPerks } from "./gear";

const R = BALANCE.registration;

export type RegStatus = "none" | "testing" | "registered" | "revoked";

export interface RegTest { stage: number; wins: number; score: number; log: { text: string; won: boolean }[] }

export interface RegistryState {
  status: RegStatus;
  attempts: number;
  /** First day a failed applicant may test again. */
  retakeDay: number;
  test: RegTest | null;
  criticalFailures: number;
  licenseNo: string;
  licensedDay: number;
  revokedReason: string;
  revokedDay: number;
  /** Day an official assignment was last taken. */
  assignmentDay: number;
  assignments: number;
  lastResult: { day: number; passed: boolean; wins: number; score: number } | null;
}

export const emptyRegistry = (): RegistryState => ({ status: "none", attempts: 0, retakeDay: 0, test: null, criticalFailures: 0, licenseNo: "", licensedDay: 0, revokedReason: "", revokedDay: 0, assignmentDay: 0, assignments: 0, lastResult: null });
const n = (x: unknown) => (Number.isFinite(Number(x)) ? Math.max(0, Math.round(Number(x))) : 0);
export function sanitizeRegistry(raw: unknown): RegistryState {
  const r = raw && typeof raw === "object" ? (raw as Partial<RegistryState>) : {};
  const t = r.test && typeof r.test === "object" ? r.test : null;
  const lr = r.lastResult && typeof r.lastResult === "object" ? r.lastResult : null;
  return {
    status: (["none", "testing", "registered", "revoked"] as RegStatus[]).includes(r.status as RegStatus) ? (r.status as RegStatus) : "none",
    attempts: n(r.attempts),
    retakeDay: n(r.retakeDay),
    test: t ? { stage: Math.min(3, n(t.stage)), wins: Math.min(3, n(t.wins)), score: Math.min(100, n(t.score)), log: Array.isArray(t.log) ? t.log.filter((x) => x && typeof x.text === "string").map((x) => ({ text: x.text, won: !!x.won })).slice(0, 3) : [] } : null,
    criticalFailures: n(r.criticalFailures),
    licenseNo: typeof r.licenseNo === "string" ? r.licenseNo : "",
    licensedDay: n(r.licensedDay),
    revokedReason: typeof r.revokedReason === "string" ? r.revokedReason : "",
    revokedDay: n(r.revokedDay),
    assignmentDay: n(r.assignmentDay),
    assignments: n(r.assignments),
    lastResult: lr ? { day: n(lr.day), passed: !!lr.passed, wins: n(lr.wins), score: n(lr.score) } : null,
  };
}
export const registryOf = (s: GameState): RegistryState => s.registry ?? emptyRegistry();
export const isRegistered = (s: GameState) => registryOf(s).status === "registered";

// ---------------------------------------------------------------------------------------------------------------
// Assessment: existing attributes only (skills, fitness, health, mission record, power and gear).
// ---------------------------------------------------------------------------------------------------------------

export type AttrKey = "strength" | "intelligence" | "fighting" | "endurance" | "speed" | "discipline" | "experience" | "edge";
export interface AssessmentRow { key: AttrKey; label: string; value: number; note: string }
export interface Assessment { rows: AssessmentRow[]; score: number; powered: boolean; edge: "power" | "tech" | "none" }

const cap = (x: number) => Math.max(0, Math.min(10, Math.round(x * 10) / 10));
const lvl = (s: GameState, k: keyof GameState["skills"]) => s.skills[k]?.level ?? 0;

export function assess(s: GameState): Assessment {
  const power = s.powers ? s.hero?.power ?? null : null;
  const p = perksOf(s);
  const g = gearPerks(s);
  const kit = combatGear(s).length;
  const patrol = s.hero?.patrol;
  const strong = power === "strength" || power === "force" || power === "gravity" || power === "regen" ? 3 : 0;
  const fast = power === "speed" || power === "flight" || power === "teleport" ? 4 : 0;
  const rows: AssessmentRow[] = [
    { key: "strength", label: "Strength", value: cap(lvl(s, "fitness") * 1.2 + s.fitness / 25 + strong), note: "Physical challenges and strength tasks" },
    { key: "intelligence", label: "Intelligence", value: cap(lvl(s, "intelligence") * 1.5 + lvl(s, "technology") * 0.3), note: "Problem-solving and tactics" },
    { key: "fighting", label: "Fighting", value: cap(lvl(s, "fighting") * 1.5 + (p.combat + g.combat) * 4), note: "Combat and handling threats" },
    { key: "endurance", label: "Endurance", value: cap(s.fitness / 12 + s.health / 50), note: "Sustained physical effort" },
    { key: "speed", label: "Speed", value: cap(lvl(s, "fitness") + fast + p.travel * 2), note: "Reaction and movement" },
    { key: "discipline", label: "Discipline", value: cap(lvl(s, "discipline") * 1.5 + p.control * 4), note: "Procedure and self-control" },
    { key: "experience", label: "Experience", value: cap((patrol?.done ?? 0) * 0.8 + (patrol?.saves ?? 0) * 0.4), note: "Real calls answered and people saved" },
    { key: "edge", label: power ? `Power: ${POWERS[power].name}` : kit ? "Technology" : "Power / technology", value: cap(power ? 3 + (s.hero?.level ?? 1) * 0.5 : kit * 1.5), note: "Extra options in tests, never an automatic pass" },
  ];
  const base = rows.slice(0, 7).reduce((sum, r) => sum + r.value, 0) / 70 * 100;
  const score = Math.round(Math.min(100, base + rows[7].value * 2));
  return { rows, score, powered: !!power, edge: power ? "power" : kit ? "tech" : "none" };
}

export const passNeeds = (powered: boolean) => ({
  wins: powered ? R.passChallengesPowered : R.passChallengesUnpowered,
  score: powered ? R.passScorePowered : R.passScoreUnpowered,
});

// ---------------------------------------------------------------------------------------------------------------
// The practical test: three challenges, three ways through each.
// ---------------------------------------------------------------------------------------------------------------

export interface ChallengeOption { label: string; uses: AttrKey[]; edge?: boolean; reckless?: boolean; win: string; lose: string }
export interface Challenge { title: string; text: string; options: ChallengeOption[] }

export const CHALLENGES: Challenge[] = [
  {
    title: "Combat",
    text: "The examiner, a retired cape called Ironside, and two training drones come at you from three sides. The gym floor is padded. Ironside's fists are not.",
    options: [
      { label: "Use your power (or your gear)", uses: ["edge", "fighting"], edge: true, win: "The drones go down in a shower of sparks and Ironside raises a hand: enough.", lose: "You overcommit. Ironside sidesteps and sweeps your legs. A drone sits on your chest." },
      { label: "Hand-to-hand", uses: ["fighting", "strength"], win: "Block, block, counter. Ironside grunts and taps out first. The observers write something down.", lose: "You last forty seconds. Ironside is very polite as he helps you up." },
      { label: "Fall back and ambush", uses: ["intelligence", "speed"], win: "You lead them into a corner where the drones collide. Ironside laughs out loud.", lose: "The corner you picked is a dead end. They pick it too." },
    ],
  },
  {
    title: "Emergency response",
    text: "A simulated building collapse. Smoke, sirens, four mannequins with heart monitors and ninety seconds on the clock.",
    options: [
      { label: "Use your power (or your gear)", uses: ["edge", "speed"], edge: true, win: "All four out with twenty seconds to spare. The smoke machine sounds disappointed.", lose: "Three out. The fourth monitor flatlines with a long, judgemental beep." },
      { label: "Carry them out yourself", uses: ["endurance", "strength"], win: "Two on your shoulders, two trips, lungs on fire. Four heartbeats.", lose: "Your legs give out on the second trip. The clock runs down." },
      { label: "Triage and direct the crew", uses: ["discipline", "intelligence"], win: "You order the volunteers like you've done it a hundred times. Nobody is left behind.", lose: "Two volunteers go the wrong way at once. Chaos costs a life." },
    ],
  },
  {
    title: "Judgment",
    text: "A hostage simulation. A gunman, a frightened clerk, and a dead man's switch in his left hand. The examiners are watching what you do, not how strong you are.",
    options: [
      { label: "Overpower him with your power (or gear)", uses: ["discipline", "edge"], edge: true, reckless: true, win: "You freeze the switch before his thumb moves. Fast, precise, controlled.", lose: "You go in hot. The switch clicks. The simulation ends in a burst of red light. Fail." },
      { label: "Talk him down", uses: ["discipline", "intelligence"], win: "You get him to sit down, then put the switch down, then cry. The clerk walks out.", lose: "Wrong word at the wrong moment. He panics." },
      { label: "Hold position and wait for your moment", uses: ["discipline", "experience"], win: "Patience. When he looks away, you're already there.", lose: "You wait a beat too long. The examiners mark it as 'hesitation, fatal'." },
    ],
  },
];

/** Odds for one option, 0–1. Poor judgment sinks a powered applicant on the reckless route. */
export function challengeOdds(s: GameState, a: Assessment, option: ChallengeOption): number {
  if (option.edge && a.edge === "none") return 0;
  const v = (k: AttrKey) => a.rows.find((r) => r.key === k)?.value ?? 0;
  const avg = option.uses.reduce((sum, k) => sum + v(k), 0) / option.uses.length;
  let chance = 0.2 + avg * 0.065;
  if (option.reckless && v("discipline") < 4) chance -= 0.25;
  if (!a.powered) chance -= R.unpoweredPenalty;
  if (s.energy < 30) chance -= 0.1;
  return Math.max(0.05, Math.min(0.92, chance));
}

export type RegCheck = { ok: true } | { ok: false; reason: string };

export function canApply(s: GameState): RegCheck {
  const r = registryOf(s);
  if (r.status === "registered") return { ok: false, reason: `You're already registered (licence ${r.licenseNo}).` };
  // A second chance: after 120 days with no new crimes, a revoked hero can apply again.
  const lastCrime = s.crime?.lastCrimeDay ?? 0;
  if (r.status === "revoked") {
    const since = s.day - (r.revokedDay ?? 0);
    if (lastCrime > (r.revokedDay ?? 0)) return { ok: false, reason: "Your licence was revoked, and you've broken the law since. The board won't hear a reinstatement." };
    if (since < 120) return { ok: false, reason: `Your licence was revoked. The board hears reinstatement cases after 120 clean days (${120 - since} to go).` };
  }
  if (r.status === "testing") return { ok: false, reason: "Your test is in progress." };
  if (s.age < 18) return { ok: false, reason: "Applicants must be 18 or over." };
  if (!s.hero?.persona) return { ok: false, reason: "You register under your hero name. Make a masked identity first." };
  if (s.hero.persona.alignment !== "Hero") return { ok: false, reason: "Power Watch doesn't license villains. It hunts them." };
  // Up to two convictions are "spent" after 160 days without a crime; more than that is a career criminal.
  const convictions = s.crime?.convictions ?? 0;
  if (convictions > 2) return { ok: false, reason: "Applicants with more than two criminal convictions are not eligible." };
  if (convictions > 0 && s.day - lastCrime < 160) return { ok: false, reason: `Your conviction${convictions === 1 ? " is" : "s are"} too recent. Stay clean for ${160 - (s.day - lastCrime)} more days.` };
  if ((s.crime?.wanted ?? 0) >= BALANCE.crime.investigateAt) return { ok: false, reason: "There's an open police investigation with your name on it." };
  if (s.day < r.retakeDay) return { ok: false, reason: `You can retake the test in ${r.retakeDay - s.day} day${r.retakeDay - s.day === 1 ? "" : "s"}.` };
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// Licence upkeep: critical failures and revocation. Called from missions, crime and the law.
// ---------------------------------------------------------------------------------------------------------------

export function revokeLicense(s: GameState, reason: string): string {
  const r = registryOf(s);
  if (r.status !== "registered") return "";
  s.registry = { ...r, status: "revoked", revokedReason: reason, revokedDay: s.day };
  s.reputation = Math.max(0, s.reputation - 10);
  s.headline = `Power Watch revokes hero licence ${r.licenseNo}: "${reason}"`;
  return ` Power Watch has revoked your hero licence: ${reason}.`;
}

export const isCriticalCall = (def: MissionDef, callId: string) => !def.villain && (def.danger >= R.criticalDanger || !!def.story || callId.includes("-pw-"));

/** A scanner call finished. Pays official fees and counts critical failures. Returns text for the summary. */
export function onRegisteredMission(s: GameState, def: MissionDef, callId: string, wins: number): string {
  const r = registryOf(s);
  if (r.status !== "registered") return "";
  let text = "";
  if (callId.includes("-pw-") && wins > 0) {
    const fee = wins === 2 ? R.assignmentFee : Math.round(R.assignmentFee / 3);
    s.money += fee;
    s.registry = { ...registryOf(s), assignments: r.assignments + 1 };
    text += ` Power Watch pays your assignment fee: $${fee}.`;
  }
  if (isCriticalCall(def, callId) && wins === 0) {
    const fails = r.criticalFailures + 1;
    s.registry = { ...registryOf(s), criticalFailures: fails };
    text += fails >= R.criticalFailuresToRevoke
      ? revokeLicense(s, `${fails} critical mission failures`)
      : ` Power Watch logs a critical mission failure (${fails} of ${R.criticalFailuresToRevoke}).`;
  }
  return text;
}

// ---------------------------------------------------------------------------------------------------------------
// reg:apply, reg:act:<option>, reg:quit
// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

export function runRegistration(s: GameState, parts: string[], rng: () => number = Math.random): Res {
  const [, a, b] = parts;
  const r = registryOf(s);
  if (s.location !== "powerwatch") return no("Registration happens in person, at Power Watch HQ.");
  if (a === "apply") {
    const check = canApply(s);
    if (!check.ok) return no(check.reason);
    if (s.money < R.applicationFee) return no(`The application fee is $${R.applicationFee}.`);
    if (s.energy < 30) return no("You'll want at least 30 energy for the practical test.");
    s.money -= R.applicationFee;
    const a0 = assess(s);
    s.registry = { ...r, status: "testing", attempts: r.attempts + 1, test: { stage: 0, wins: 0, score: a0.score, log: [] } };
    return { message: `You fill in the forms under the name ${s.hero!.persona!.name}. Your real name goes in a sealed envelope. A clerk measures, weighs, scans and questions you for an hour. Assessment score: ${a0.score}/100. "Practical test is through those doors. Good luck."`, hours: 1, energy: 3 };
  }
  if (a === "quit") {
    if (r.status !== "testing") return no("You're not taking the test.");
    s.registry = { ...r, status: "none", test: null, retakeDay: s.day + R.retakeDays, lastResult: { day: s.day, passed: false, wins: r.test?.wins ?? 0, score: r.test?.score ?? 0 } };
    return { message: `You walk out of the test. It counts as a fail: you can retake it in ${R.retakeDays} days.`, hours: 0, energy: 0 };
  }
  if (a === "act") {
    const t = r.test;
    if (r.status !== "testing" || !t) return no("You're not taking the test.");
    const ch = CHALLENGES[t.stage];
    const option = ch?.options[Number(b)];
    if (!option) return no("Choose how you handle it.");
    const asmt = assess(s);
    const odds = challengeOdds(s, asmt, option);
    if (odds <= 0) return no("You have neither a power nor gear to use.");
    const won = rng() < odds;
    const log = [...t.log, { text: won ? option.win : option.lose, won }];
    const wins = t.wins + (won ? 1 : 0);
    const stage = t.stage + 1;
    if (!won) s.health = Math.max(1, s.health - (ch.title === "Combat" ? 8 : 3));
    if (stage < CHALLENGES.length) {
      s.registry = { ...r, test: { ...t, stage, wins, log } };
      return { message: `${ch.title}: ${log[log.length - 1].text}`, hours: 1, energy: 10 };
    }
    const need = passNeeds(asmt.powered);
    const passed = wins >= need.wins && t.score >= need.score;
    const lastResult = { day: s.day, passed, wins, score: t.score };
    if (passed) {
      const licenseNo = `PW-${String(1000 + ((s.day * 37 + s.name.length * 11) % 9000)).padStart(4, "0")}`;
      s.registry = { ...r, status: "registered", test: null, licenseNo, licensedDay: s.day, lastResult, criticalFailures: 0 };
      s.reputation = Math.min(100, s.reputation + 5);
      if (s.hero) s.hero = { ...s.hero, fame: Math.min(100, s.hero.fame + 10) };
      s.headline = `Power Watch registers a new hero: ${s.hero?.persona?.name ?? "unknown"}.`;
      return { message: `${ch.title}: ${log[log.length - 1].text} The board confers for ten long minutes. Then Ironside hands you a laminated card. "Licence ${licenseNo}. Welcome to the job, ${s.hero?.persona?.name}." You passed (${wins} of 3 challenges, assessment ${t.score}). Official assignments wait for you here.`, hours: 1, energy: 10 };
    }
    s.registry = { ...r, status: "none", test: null, retakeDay: s.day + R.retakeDays, lastResult };
    const why = wins < need.wins ? `${wins} of 3 challenges passed; you needed ${need.wins}` : `assessment ${t.score}, the bar is ${need.score}${asmt.powered ? "" : " for applicants without powers"}`;
    return { message: `${ch.title}: ${log[log.length - 1].text} "Not this time." ${why}. You can retake the test in ${R.retakeDays} days.`, hours: 1, energy: 10 };
  }
  return no("Nothing happens.");
}
