// Where powers come from. There is no origin menu: chances arise from what you do and what happens to you, and they
// stay small. One power per character, ever (CONFIRMED). Rates live in helpers/balance (PLACEHOLDERS).
//
// Routes in the world:
//  * Science: Aether research studies at the Research Lab (paid, uncertain), the public tour, lab staff surveys,
//    and the odd accident (a city event).
//  * Government: when you're desperate (deep debt, serious illness, close to death) officials may approach you with
//    an offer. You choose. The procedure at the Halden Research Facility can work, half-work, hurt you or kill you.
//  * Technology and training never grant powers: see helpers/gear and the gym/dojo.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { BALANCE } from "./balance";
import { syncHero } from "./heroSystem";

const B = BALANCE.origins;

export type OriginSource = "study" | "tour" | "survey" | "serum" | "accident" | "government";

export interface GovOffer {
  day: number;
  /** What they're offering in return: debt relief, treatment, or both. */
  kind: "debt" | "medical" | "both";
  /** Last day it can be answered (pending) or the facility visited (accepted). */
  until: number;
  accepted: boolean;
  asked: boolean;
}

export interface OriginState {
  /** Sessions done in the current Aether study (0 = not enrolled). */
  session: number;
  lastSessionDay: number;
  studiesDone: number;
  /** First day the lab recruits again. */
  nextStudyDay: number;
  offer: GovOffer | null;
  lastOfferDay: number;
  procedureDone: boolean;
  /** How this character's power came about, once it has. */
  source: OriginSource | null;
  /** The government procedure "half worked": the power runs hot. */
  unstable: boolean;
}

export const emptyOrigin = (): OriginState => ({ session: 0, lastSessionDay: 0, studiesDone: 0, nextStudyDay: 0, offer: null, lastOfferDay: -999, procedureDone: false, source: null, unstable: false });
const n = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : d);
const SOURCES: OriginSource[] = ["study", "tour", "survey", "serum", "accident", "government"];

export function sanitizeOrigin(raw: unknown, legacyTrial = 0, legacyTrialDay = 0): OriginState {
  const r = raw && typeof raw === "object" ? (raw as Partial<OriginState>) : {};
  const o = r.offer && typeof r.offer === "object" ? r.offer : null;
  return {
    // Saves from the old guaranteed trial carry their sessions over into a study.
    session: Math.max(0, Math.min(B.studySessions, raw ? n(r.session) : legacyTrial)),
    lastSessionDay: Math.max(0, raw ? n(r.lastSessionDay) : legacyTrialDay),
    studiesDone: Math.max(0, n(r.studiesDone)),
    nextStudyDay: Math.max(0, n(r.nextStudyDay)),
    offer: o && ["debt", "medical", "both"].includes(o.kind) ? { day: n(o.day), kind: o.kind, until: n(o.until), accepted: o.accepted === true, asked: o.asked === true } : null,
    lastOfferDay: n(r.lastOfferDay, -999),
    procedureDone: r.procedureDone === true,
    source: SOURCES.includes(r.source as OriginSource) ? (r.source as OriginSource) : null,
    unstable: r.unstable === true,
  };
}
export const originOf = (s: GameState): OriginState => s.powerOrigin ?? emptyOrigin();

/**
 * The one way a character gains a power. Refuses a second one. Returns true when something woke up.
 */
export function awaken(s: GameState, source: OriginSource): boolean {
  if (s.powers) return false;
  s.powers = true;
  s.level++;
  s.powerOrigin = { ...originOf(s), source };
  syncHero(s);
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// Science: Aether research studies.
// ---------------------------------------------------------------------------------------------------------------

export type StudyStatus = { open: true; session: number } | { open: false; reason: string };

export function studyStatus(s: GameState): StudyStatus {
  const o = originOf(s);
  if (s.powers) return { open: false, reason: "Your readings would ruin their data." };
  if (s.age < 18) return { open: false, reason: "Adults only." };
  if (o.studiesDone >= B.studiesPerLife && o.session === 0) return { open: false, reason: "You've been in every study you qualify for." };
  if (o.session === 0 && s.day < o.nextStudyDay) return { open: false, reason: `The next study recruits in ${o.nextStudyDay - s.day} day${o.nextStudyDay - s.day === 1 ? "" : "s"}.` };
  return { open: true, session: o.session + 1 };
}

const SESSION_LINES = [
  "Dr. Imani Osei tapes sensors to your wrists and temples and runs a current you can barely feel. \"Baseline's interesting,\" she says, which is not what you want to hear.",
  "The Aether chamber hums like a fridge full of bees. For an hour afterwards your fingertips buzz.",
];

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });
const clamp = (x: number) => Math.max(0, Math.min(100, x));

function runStudy(s: GameState, rng: () => number): Res {
  const st = studyStatus(s);
  if (!st.open) return no(`No study for you right now. ${st.reason}`);
  const o = originOf(s);
  if (s.location !== "lab") return no("Aether studies run at the Research Lab.");
  if (s.hour < 8 || s.hour > 15) return no("Study sessions start between 8 AM and 3 PM.");
  if (o.lastSessionDay === s.day) return no("One session a day. Your body needs to settle.");
  if (s.energy < 25) return no("You need at least 25 energy for a session.");
  if (s.health < 50) return no("The doctors won't run a session while you're unwell.");
  const session = st.session;
  s.money += B.studyPay;
  s.labVisits++;
  let side = "";
  if (rng() < B.studySideEffectChance) {
    s.health = clamp(s.health - 8);
    s.happiness = clamp(s.happiness - 4);
    side = " Afterwards you have a pounding headache and a metallic taste that won't go away. Health -8.";
  }
  if (session < B.studySessions) {
    s.powerOrigin = { ...o, session, lastSessionDay: s.day };
    return { message: `Aether study, session ${session} of ${B.studySessions}. ${SESSION_LINES[(session - 1) % SESSION_LINES.length]}${side} (+$${B.studyPay})`, hours: 3, energy: 15 };
  }
  // The last session: the study closes either way.
  s.powerOrigin = { ...o, session: 0, lastSessionDay: s.day, studiesDone: o.studiesDone + 1, nextStudyDay: s.day + B.studyCooldownDays };
  // Pity timer: each study you sit through leaves your Aether baseline a little higher.
  if (rng() < B.studyAwakenChance + B.studyAwakenStep * o.studiesDone) {
    awaken(s, "study");
    s.headline = "Breaking: Power cut at the Research Lab during a clinical study. All volunteers safe.";
    return { message: `Final session. The chamber lights go white, then out. When the emergency lights come on, every screen in the room is showing your heartbeat, and the needle on the Aether meter has snapped clean off. Something has woken up inside you.${side} (+$${B.studyPay})`, hours: 3, energy: 20 };
  }
  return { message: `Final session. Dr. Osei reads your results twice, then shrugs. "Nothing. Which is normal. Most people are normal." The study is over. Thanks for your contribution to science.${side} (+$${B.studyPay})`, hours: 3, energy: 15 };
}

// ---------------------------------------------------------------------------------------------------------------
// Government: a rare approach when life is falling apart.
// ---------------------------------------------------------------------------------------------------------------

export const totalDebt = (s: GameState) => Math.max(0, s.loan) + Math.max(0, s.rentArrears) + Math.max(0, s.medicalDebt);
const seriouslyIll = (s: GameState) => s.conditions.some((c) => c.severity >= B.govIllnessSeverity);

/** Why this person is a candidate, or null. */
export function desperation(s: GameState): "debt" | "medical" | "both" | null {
  const debt = totalDebt(s) >= B.govDebtThreshold;
  const medical = seriouslyIll(s) || s.health <= B.govHealthThreshold;
  return debt && medical ? "both" : debt ? "debt" : medical ? "medical" : null;
}

/** Daily: officials may approach a desperate, unpowered adult. Never on a whim, never twice in a short span. */
export function tickOrigins(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const o = originOf(s);
  if (o.offer && s.day > o.offer.until) {
    s.powerOrigin = { ...o, offer: null };
    logs.push(o.offer.accepted ? "The Halden Facility's invitation lapses. Nobody calls to ask why you didn't come." : "The grey-suited woman's offer expires. Her card has no number on it any more, which shouldn't be possible.");
    return;
  }
  if (s.powers || s.age < 18 || o.offer || o.procedureDone || s.dead) return;
  // A regular at the lab can be in the wrong place at the right time.
  if ((s.labVisits ?? 0) >= 3 && !s.law?.custody && rng() < B.accidentChance) {
    awaken(s, "accident");
    s.headline = "Containment alarm at the Research Lab: one visitor treated for 'unusual readings'.";
    logs.push("A containment valve fails in the lab corridor as you walk past. Blue light, a sound like tearing silk, and then you're on the floor with every hair on your arms standing up. The paramedics say you're fine. You are not fine. You're something else. Choose how your power shows itself.");
    return;
  }
  if (s.day - o.lastOfferDay < B.govOfferCooldownDays) return;
  if (s.law?.custody) return;
  const why = desperation(s);
  if (!why) return;
  const chance = B.govOfferChance * (s.location === "hospital" || s.hospitalUntil > 0 ? 2 : 1);
  if (rng() >= chance) return;
  s.powerOrigin = { ...o, offer: { day: s.day, kind: why, until: s.day + B.govOfferDays, accepted: false, asked: false }, lastOfferDay: s.day };
  logs.push("A woman in a grey suit is waiting for you. She knows your name, your debts and your medical file. She'd like five minutes.");
}

export function offerText(o: GovOffer): { title: string; body: string; terms: string } {
  const terms = o.kind === "both" ? "every debt you owe cleared and full medical treatment" : o.kind === "debt" ? "every debt you owe cleared, plus $1,500" : "full treatment for what's wrong with you, plus $1,500";
  return {
    title: "An offer from the Department",
    body: `"I represent a department you won't find on any website. We run a programme at the Halden Research Facility. Volunteers. A single procedure. In return: ${terms}. I won't lie to you. Some volunteers come out remarkable. Some come out sick. A few don't come out."`,
    terms,
  };
}

function runOffer(s: GameState, choice: string | undefined): Res {
  const o = originOf(s);
  const offer = o.offer;
  if (!offer || offer.accepted) return no("Nobody is offering you anything.");
  if (choice === "ask") {
    s.powerOrigin = { ...o, offer: { ...offer, asked: true } };
    return { message: "\"What does it do?\" \"Wakes up what might be there. Most people, nothing's there.\" \"And the ones who don't come out?\" She doesn't blink. \"Fewer than one in ten. We're honest about that, which is more than the people you owe money to.\"", hours: 0, energy: 0 };
  }
  if (choice === "decline") {
    s.powerOrigin = { ...o, offer: null };
    return { message: "You say no. She nods as if she expected it, hands you a card with nothing printed on it, and is gone before you look up.", hours: 0, energy: 0 };
  }
  if (choice === "accept") {
    s.powerOrigin = { ...o, offer: { ...offer, accepted: true, until: s.day + B.govOfferDays } };
    return { message: "You say yes. She gives you a pass for the Halden Research Facility, good for three days. \"Come alone. Don't eat for six hours before.\" The Halden Facility is on your map now.", hours: 0, energy: 0 };
  }
  return no("Accept, decline, or ask a question.");
}

export const govInvite = (s: GameState) => !!originOf(s).offer?.accepted && !originOf(s).procedureDone;

function pickOutcome(rng: () => number): keyof typeof B.govOutcomes {
  const w = B.govOutcomes;
  const total = w.success + w.unstable + w.harmful + w.fatal;
  let r = rng() * total;
  for (const k of ["success", "unstable", "harmful", "fatal"] as const) {
    if ((r -= w[k]) < 0) return k;
  }
  return "harmful";
}

function runProcedure(s: GameState, rng: () => number): Res {
  const o = originOf(s);
  if (!govInvite(s)) return no("Your pass doesn't open any door here.");
  if (s.location !== "govlab") return no("The procedure happens at the Halden Research Facility.");
  if (s.powers) return no("They take one look at your bloodwork and send you home. You're already... something.");
  const kind = o.offer!.kind;
  // The compensation is paid whatever happens.
  if (kind !== "medical") { s.loan = 0; s.loanOverdueDays = 0; s.rentArrears = 0; s.rentMissedDays = 0; s.medicalDebt = 0; }
  if (kind !== "debt") { s.conditions = []; s.health = Math.max(s.health, 70); }
  if (kind !== "both") s.money += 1500;
  s.powerOrigin = { ...o, offer: null, procedureDone: true };
  const paid = kind === "both" ? "Your debts are gone and your illness with them." : kind === "debt" ? "Your debts are gone, and $1,500 is in your account." : "Your illness is treated, and $1,500 is in your account.";
  const outcome = pickOutcome(rng);
  if (outcome === "success") {
    awaken(s, "government");
    return { message: `They put you under. You dream of lightning. When you wake, the monitors are screaming and three scientists are taking notes very fast. Something is awake in you. ${paid} The woman in the grey suit says, "We'll be in touch." You hope not.`, hours: 12, energy: 30 };
  }
  if (outcome === "unstable") {
    awaken(s, "government");
    s.powerOrigin = { ...originOf(s), unstable: true };
    if (s.hero) s.hero = { ...s.hero, strain: 85 };
    s.health = clamp(s.health - 20);
    return { message: `You wake up feverish, with your skin crawling and the lights flickering every time your heart beats. It worked, mostly. The power is there but it runs hot: strain will be your constant companion. Health -20. ${paid}`, hours: 16, energy: 40 };
  }
  if (outcome === "harmful") {
    s.health = clamp(s.health - 35);
    s.happiness = clamp(s.happiness - 12);
    return { message: `You wake up in a recovery bay with a drip in your arm and no memory of the last two days. Nothing woke up. Your body paid for trying. Health -35. ${paid}`, hours: 20, energy: 40 };
  }
  s.dead = true;
  s.deathCause = "complications during a classified procedure";
  s.deathDay = s.day;
  s.health = 0;
  return { message: `The anaesthetist counts down from ten. You don't hear nine. The Halden Research Facility records the death as "pre-existing complications". ${s.name}'s life has ended.`, hours: 1, energy: 0 };
}

/** origin:study, origin:offer:<accept|decline|ask>, origin:procedure */
export function runOrigin(s: GameState, parts: string[], rng: () => number = Math.random): Res {
  const [, a, b] = parts;
  if (a === "study") return runStudy(s, rng);
  if (a === "offer") return runOffer(s, b);
  if (a === "procedure") return runProcedure(s, rng);
  return no("Nothing happens.");
}
