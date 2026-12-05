// Romance and family: flirting, dating, commitment, marriage, divorce, flings, intimacy (always fade-to-black),
// pregnancy and children, with or without marriage.
//
// * Who: friends, coworkers (and your boss, at your own risk) and P.U.L.S.E matches you've met. Never family, and never
//   the city's local characters. Jobber and Leadtool are explicitly locked out of romance.
// * Stages: flirting → dating → exclusive → engaged → married. A fling is intimacy without commitment. Breakups make an
//   ex; divorce splits your money (a prenup protects most of it).
// * Children: pregnancy lasts 60 days (nine months on the 80-day Hyperton year). Children can be had with anyone you're
//   intimate with: married, dating or a fling. A child you don't live with costs child support; unpaid support is a
//   court matter. Children grow a year every 80 days and leave home at 18.
// * Cheating: dates and nights with someone else while you're committed can be found out. Famous people get found out in
//   the papers.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { genderHintForName } from "./generateLore";
import { genderFromText, interestAccepts, npcFromId, type Gender, type Interest } from "./pulseDating";
import { relationshipOf, talkProfile, targetFromKey } from "./pulseTalk";
import { isOpenAt } from "./world";
import { pushNotice } from "./medical";
import { publishNewsArticle } from "./newsSystem";
import { DAYS_PER_YEAR } from "./hypertonCalendar";

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------------------------------------------------------
// Rules that never change

/** People who can never be romanced. Jobber and Leadtool are named on purpose: they are locked for now. */
export const ROMANCE_LOCKED_KEYS = new Set(["local:jobber", "local:leadtool"]);
export const PREGNANCY_DAYS = 60;
export const ADULT_AGE = 18;
export const RINGS = { simple: { label: "Simple band", cost: 400 }, classic: { label: "Classic diamond", cost: 3000 }, statement: { label: "Statement ring", cost: 18000 } } as const;
export const WEDDINGS = { courthouse: { label: "Courthouse", cost: 150, joy: 15 }, small: { label: "Small wedding", cost: 4000, joy: 25 }, lavish: { label: "Lavish wedding", cost: 30000, joy: 35 } } as const;
export const DATE_SPOTS = {
  park: { label: "a walk in City Park", place: "park", cost: 20, love: 7 },
  restaurant: { label: "dinner at the Community Restaurant", place: "restaurant", cost: 80, love: 10 },
  studio: { label: "a show at the studio", place: "studio", cost: 50, love: 9 },
  downtown: { label: "a rooftop bar downtown", place: "downtown", cost: 140, love: 12 },
} as const;
export type DateSpot = keyof typeof DATE_SPOTS;
export type RingTier = keyof typeof RINGS;
export type WeddingTier = keyof typeof WEDDINGS;

// ---------------------------------------------------------------------------------------------------------------
// State

export type RomanceStage = "flirting" | "dating" | "exclusive" | "engaged" | "married" | "fling" | "ex" | "divorced";
export const COMMITTED: RomanceStage[] = ["exclusive", "engaged", "married"];
export const TOGETHER: RomanceStage[] = ["dating", "exclusive", "engaged", "married"];

export interface RomanceBond {
  key: string;
  name: string;
  gender: Gender;
  stage: RomanceStage;
  /** How drawn they are to you (0-100). */
  attraction: number;
  /** How deep it runs (0-100). Feeds every commitment step. */
  love: number;
  since: number;
  stageDay: number;
  lastFlirtDay: number;
  lastDateDay: number;
  lastIntimacyDay: number;
  dates: number;
  intimacy: number;
  /** Not attracted to your gender: flirting will never land. */
  notInterested: boolean;
  cohabiting: boolean;
  prenup: boolean;
  /** What a spouse adds to the household each day. */
  income: number;
  /** Days on which you were with someone else while committed to this person. Can be found out. */
  betrayals: number[];
  /** Knows about your powers or mask. */
  knowsSecret: boolean;
}

export interface Child {
  id: string;
  name: string;
  gender: "girl" | "boy";
  bornDay: number;
  otherParentKey: string;
  otherParentName: string;
  /** Who the child lives with. "both": you and the other parent together. */
  custody: "you" | "both" | "them";
  bond: number;
  lastTimeDay: number;
  adopted: boolean;
}

export interface Pregnancy {
  id: string;
  otherKey: string;
  otherName: string;
  conceivedDay: number;
  dueDay: number;
  /** Who is carrying the baby. */
  carrier: "you" | "them";
  known: boolean;
  /** An adoption in progress rather than a pregnancy. */
  adoption?: boolean;
}

export interface RomanceState {
  v: 1;
  interestedIn: Interest;
  bonds: RomanceBond[];
  children: Child[];
  pregnancies: Pregnancy[];
  /** Unpaid child support, owed to the other parent(s). */
  supportArrears: number;
  log: { day: number; text: string }[];
  seq: number;
}

export function emptyRomance(): RomanceState {
  return { v: 1, interestedIn: "everyone", bonds: [], children: [], pregnancies: [], supportArrears: 0, log: [], seq: 1 };
}

const STAGES: RomanceStage[] = ["flirting", "dating", "exclusive", "engaged", "married", "fling", "ex", "divorced"];
const GENDERS: Gender[] = ["woman", "man", "nonbinary", "unspecified"];
export function sanitizeRomance(raw: unknown): RomanceState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<RomanceState>;
  const num = (x: unknown, d = 0) => (typeof x === "number" && Number.isFinite(x) ? x : d);
  const str = (x: unknown): x is string => typeof x === "string";
  const bonds: RomanceBond[] = Array.isArray(r.bonds)
    ? r.bonds.filter((b) => b && str(b.key) && str(b.name) && STAGES.includes(b.stage) && !isLockedKey(b.key)).map((b) => ({
        key: b.key, name: b.name.slice(0, 60), gender: GENDERS.includes(b.gender) ? b.gender : "unspecified", stage: b.stage,
        attraction: clamp(num(b.attraction)), love: clamp(num(b.love)), since: num(b.since, 1), stageDay: num(b.stageDay, 1),
        lastFlirtDay: num(b.lastFlirtDay), lastDateDay: num(b.lastDateDay), lastIntimacyDay: num(b.lastIntimacyDay),
        dates: Math.max(0, Math.floor(num(b.dates))), intimacy: Math.max(0, Math.floor(num(b.intimacy))), notInterested: !!b.notInterested,
        cohabiting: !!b.cohabiting, prenup: !!b.prenup, income: Math.max(0, num(b.income)),
        betrayals: Array.isArray(b.betrayals) ? b.betrayals.filter((d) => Number.isFinite(d)).slice(-10) : [], knowsSecret: !!b.knowsSecret,
      }))
    : [];
  const children: Child[] = Array.isArray(r.children)
    ? r.children.filter((c) => c && str(c.id) && str(c.name) && Number.isFinite(c.bornDay)).map((c) => ({
        id: c.id, name: c.name.slice(0, 60), gender: c.gender === "boy" ? "boy" : "girl", bornDay: c.bornDay,
        otherParentKey: str(c.otherParentKey) ? c.otherParentKey : "", otherParentName: str(c.otherParentName) ? c.otherParentName : "",
        custody: c.custody === "them" || c.custody === "both" ? c.custody : "you", bond: clamp(num(c.bond, 60)), lastTimeDay: num(c.lastTimeDay), adopted: !!c.adopted,
      }))
    : [];
  const pregnancies: Pregnancy[] = Array.isArray(r.pregnancies)
    ? r.pregnancies.filter((p) => p && str(p.id) && Number.isFinite(p.dueDay)).map((p) => ({
        id: p.id, otherKey: str(p.otherKey) ? p.otherKey : "", otherName: str(p.otherName) ? p.otherName : "", conceivedDay: num(p.conceivedDay),
        dueDay: p.dueDay, carrier: p.carrier === "them" ? "them" : "you", known: !!p.known, adoption: !!p.adoption,
      }))
    : [];
  return {
    v: 1,
    interestedIn: r.interestedIn === "women" || r.interestedIn === "men" ? r.interestedIn : "everyone",
    bonds, children, pregnancies,
    supportArrears: Math.max(0, num(r.supportArrears)),
    log: Array.isArray(r.log) ? r.log.filter((l) => l && str(l.text) && Number.isFinite(l.day)).slice(-60) : [],
    seq: Math.max(1, Math.floor(num(r.seq, 1))),
  };
}

export const romanceOf = (s: GameState): RomanceState => s.romance ?? emptyRomance();
function setRomance(s: GameState, patch: Partial<RomanceState>): void {
  s.romance = { ...romanceOf(s), ...patch };
}
function note(s: GameState, text: string): void {
  setRomance(s, { log: [...romanceOf(s).log, { day: s.day, text }].slice(-60) });
}
function nextId(s: GameState, prefix: string): string {
  const seq = romanceOf(s).seq;
  setRomance(s, { seq: seq + 1 });
  return `${prefix}${seq}`;
}
export const bondFor = (s: GameState, key: string): RomanceBond | undefined => romanceOf(s).bonds.find((b) => b.key === key);
function putBond(s: GameState, bond: RomanceBond): void {
  const list = romanceOf(s).bonds;
  setRomance(s, { bonds: list.some((b) => b.key === bond.key) ? list.map((b) => (b.key === bond.key ? bond : b)) : [...list, bond] });
}

// ---------------------------------------------------------------------------------------------------------------
// Who is who

/** Family and the city's local characters (Jobber, Leadtool...) can never be romanced. */
export function isLockedKey(key: string): boolean {
  return ROMANCE_LOCKED_KEYS.has(key) || key.startsWith("local:") || key.startsWith("family:");
}

export const playerGender = (s: GameState): Gender => genderFromText(s.gender);

/** A contact's gender: P.U.L.S.E matches know theirs; otherwise their first name, then a stable coin flip. */
export function genderOf(s: GameState, key: string, name: string): Gender {
  const pulse = pulseNpcByName(s, name);
  if (pulse) return pulse.gender;
  return genderHintForName(name) ?? (hash(`${key}|g`) % 2 ? "woman" : "man");
}

function pulseNpcByName(s: GameState, name: string) {
  const d = s.pulseDating;
  if (!d) return null;
  const ids = [...(d.social?.matches ?? []), d.social?.partner?.npcId].filter((x): x is string => typeof x === "string");
  for (const id of ids) {
    const npc = npcFromId(d, id);
    if (npc && npc.name === name) return npc;
  }
  return null;
}

/** Whether this person could ever be into someone of your gender. Stable per person. */
export function attractedToYou(s: GameState, key: string, name: string): boolean {
  const you = playerGender(s);
  const pulse = pulseNpcByName(s, name);
  if (pulse) return you === "unspecified" || pulse.attractedTo.includes(you);
  const theirs = genderOf(s, key, name);
  const roll = hash(`${key}|orientation`) % 100;
  const interest: Interest = roll < 70 ? (theirs === "woman" ? "men" : theirs === "man" ? "women" : "everyone") : roll < 88 ? "everyone" : theirs === "woman" ? "women" : theirs === "man" ? "men" : "everyone";
  return interestAccepts(interest, you);
}

export interface RomanceCandidate { key: string; name: string; group: "friend" | "work" }

/** Whether you can start (or keep) something with this person, and why not. */
export function romanceBlock(s: GameState, c: RomanceCandidate): string | null {
  if (isLockedKey(c.key)) return "Romance isn't available with this person.";
  if (s.age < ADULT_AGE) return "Not at your age.";
  if (!interestAccepts(romanceOf(s).interestedIn, genderOf(s, c.key, c.name))) return "Not who you're interested in. You can change that in Love & Family.";
  return null;
}

const relationshipWith = (s: GameState, key: string) => {
  const t = targetFromKey(s, key);
  return t ? relationshipOf(s, t) : clamp(s.relationshipScores[key] ?? 40);
};
const nudgeScore = (s: GameState, key: string, d: number) => {
  s.relationshipScores = { ...s.relationshipScores, [key]: clamp(relationshipWith(s, key) + d) };
};
const personality = (s: GameState, key: string) => {
  try { return talkProfile(s, key).personality; } catch { return null; }
};
const first = (name: string) => name.split(" ")[0];
const isWork = (key: string) => key.startsWith("workplace:");
const isBoss = (s: GameState, key: string) => isWork(key) && !!s.employment && key.endsWith(`:${s.employment.boss.id}`);

function newBond(s: GameState, c: RomanceCandidate): RomanceBond {
  return {
    key: c.key, name: c.name, gender: genderOf(s, c.key, c.name), stage: "flirting", attraction: 10, love: 0, since: s.day, stageDay: s.day,
    lastFlirtDay: 0, lastDateDay: 0, lastIntimacyDay: 0, dates: 0, intimacy: 0, notInterested: !attractedToYou(s, c.key, c.name),
    cohabiting: false, prenup: false, income: 0, betrayals: [], knowsSecret: !!s.hero?.knows.includes(c.key),
  };
}

/** The person you're committed to (exclusive, engaged or married), if any. */
export function committedPartner(s: GameState): RomanceBond | null {
  return romanceOf(s).bonds.find((b) => COMMITTED.includes(b.stage)) ?? null;
}
export function spouseOf(s: GameState): RomanceBond | null {
  return romanceOf(s).bonds.find((b) => b.stage === "married") ?? null;
}
/** Living with a partner splits the household bill. */
export function cohabitingPartner(s: GameState): RomanceBond | null {
  return romanceOf(s).bonds.find((b) => b.cohabiting && TOGETHER.includes(b.stage)) ?? null;
}

/** A child's age in Hyperton years. */
export const childAge = (s: GameState, c: Child) => Math.floor((s.day - c.bornDay) / DAYS_PER_YEAR);
export function childStage(age: number): string {
  return age < 1 ? "Baby" : age < 4 ? "Toddler" : age < 13 ? "Child" : age < ADULT_AGE ? "Teenager" : "Grown up";
}
/** What a child costs you each day while they live with you. */
export function childCost(s: GameState, c: Child): number {
  const age = childAge(s, c);
  if (age >= ADULT_AGE || c.custody === "them") return 0;
  const base = age < 1 ? 22 : age < 13 ? 16 : 26;
  return Math.round(base * (c.custody === "both" ? 0.6 : 1) * (1 + s.lore.tierIndex * 0.15));
}
/** Child support you owe each day for a child who lives with the other parent. */
export function childSupport(s: GameState, c: Child): number {
  if (c.custody !== "them" || childAge(s, c) >= ADULT_AGE) return 0;
  return Math.round(30 + (s.employment?.salary ?? 0) * 0.08);
}

// ---------------------------------------------------------------------------------------------------------------
// Actions

type Res = { message: string; failed?: boolean; hours: number; energy: number; place?: string };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

export interface RomanceDeps { gainSkill: (k: "charisma", n: number) => void; outfitBonus: number }

/**
 * `romance:orientation:<women|men|everyone>`
 * `romance:<flirt|askout|exclusive|movein|breakup|divorce|prenup>:<key>`
 * `romance:date:<spot>:<key>` · `romance:intimate:<protected|unprotected|baby>:<key>` · `romance:propose:<ring>:<key>`
 * `romance:wedding:<tier>:<key>` · `romance:adopt` · `romance:child:<childId>` · `romance:support`
 * Keys contain colons, so they always come last.
 */
export function runRomance(s: GameState, parts: string[], deps: RomanceDeps, rng: () => number = Math.random): Res {
  const [, verb] = parts;
  if (s.law?.custody && s.law.custody.stage !== "fugitive") return no("Not from in here.");
  if (verb === "orientation") {
    const v = parts[2];
    if (v !== "women" && v !== "men" && v !== "everyone") return no("Pick women, men or everyone.");
    setRomance(s, { interestedIn: v });
    return { message: `Noted: you're interested in ${v === "everyone" ? "everyone" : v}.`, hours: 0, energy: 0 };
  }
  if (verb === "adopt") return adopt(s);
  if (verb === "child") return childTime(s, parts[2] ?? "");
  if (verb === "support") return paySupport(s);
  const twoPart = ["date", "intimate", "propose", "wedding"].includes(verb);
  const option = twoPart ? parts[2] : "";
  const key = parts.slice(twoPart ? 3 : 2).join(":");
  if (!key) return no("Who?");
  if (isLockedKey(key)) return no("Romance isn't available with this person.");
  const cand = candidateFor(s, key);
  if (!cand) return no("You don't know them well enough.");
  const block = romanceBlock(s, cand);
  const existing = bondFor(s, key);
  if (block && !existing) return no(block);
  switch (verb) {
    case "flirt": return flirt(s, cand, deps, rng);
    case "askout": return askOut(s, cand, rng);
    case "date": return goOnDate(s, cand, option as DateSpot, deps, rng);
    case "intimate": return intimate(s, cand, option, rng);
    case "exclusive": return commit(s, cand);
    case "movein": return moveIn(s, cand);
    case "propose": return propose(s, cand, option as RingTier, rng);
    case "prenup": return prenup(s, cand, rng);
    case "wedding": return wedding(s, cand, option as WeddingTier);
    case "breakup": return breakUp(s, cand);
    case "divorce": return divorce(s, cand);
    default: return no("Nothing happens.");
  }
}

/** Friends, coworkers and P.U.L.S.E matches the player has met, resolved by key. */
export function candidateFor(s: GameState, key: string): RomanceCandidate | null {
  if (key.startsWith("friend:")) {
    const f = s.friends.find((x) => `friend:${x.name.trim().toLocaleLowerCase()}` === key);
    return f ? { key, name: f.name, group: "friend" } : null;
  }
  if (key.startsWith("workplace:") && s.employment) {
    const id = key.split(":")[2];
    const p = [s.employment.boss, ...s.employment.colleagues].find((x) => x.id === id);
    return p && key === `workplace:${s.employment.id}:${p.id}` ? { key, name: p.name, group: "work" } : null;
  }
  const b = bondFor(s, key);
  return b ? { key, name: b.name, group: key.startsWith("workplace:") ? "work" : "friend" } : null;
}

function flirt(s: GameState, c: RomanceCandidate, deps: RomanceDeps, rng: () => number): Res {
  const b = bondFor(s, c.key) ?? newBond(s, c);
  if (b.stage === "ex" || b.stage === "divorced") {
    if (b.love > 25 || s.day - b.stageDay < 10) return no(`${first(c.name)} isn't ready to go there again. Give it time.`);
  }
  if (b.lastFlirtDay === s.day) return no(`You've already flirted with ${first(c.name)} today. Leave them wanting more.`);
  const rel = relationshipWith(s, c.key);
  const p = personality(s, c.key);
  b.lastFlirtDay = s.day;
  if (b.notInterested) {
    b.attraction = Math.min(b.attraction, 8);
    putBond(s, b);
    nudgeScore(s, c.key, -1);
    return { message: `${first(c.name)} laughs, kindly. "You're sweet. You're also not my type, and I mean that as a fact, not an insult." It's a friendly no.`, hours: 0.5, energy: 1 };
  }
  const fame = s.hero?.exposed ? s.hero.fame / 600 : 0;
  const chance = clamp(0.22 + s.looks / 260 + (s.skills.charisma?.level ?? 0) * 0.05 + rel / 320 + (p ? (p.sociability - 50) / 450 : 0) + deps.outfitBonus * 0.02 + fame, 0.05, 0.92);
  if (rng() < chance) {
    b.attraction = clamp(b.attraction + 8 + Math.round(rng() * 7));
    if (b.stage === "ex" || b.stage === "divorced") { b.stage = "flirting"; b.stageDay = s.day; }
    putBond(s, b);
    nudgeScore(s, c.key, 2);
    s.happiness = clamp(s.happiness + 3);
    deps.gainSkill("charisma", 3);
    const lines = [
      `${first(c.name)} holds your eye a beat longer than they need to. Something shifts.`,
      `You make ${first(c.name)} laugh, properly laugh. They touch your arm when they do.`,
      `"Are you flirting with me?" ${first(c.name)} asks. "Because it's working."`,
    ];
    return { message: `${lines[hash(`${c.key}|${s.day}`) % lines.length]} (Attraction ${Math.round(b.attraction)})`, hours: 0.5, energy: 1 };
  }
  b.attraction = clamp(b.attraction - 3);
  putBond(s, b);
  nudgeScore(s, c.key, -2);
  let extra = "";
  if (isWork(c.key) && b.attraction < 20 && rng() < (isBoss(s, c.key) ? 0.45 : 0.3) && s.employment) {
    s.employment = { ...s.employment, warnings: s.employment.warnings + 1, workScore: Math.max(0, s.employment.workScore - 8) };
    extra = ` HR calls you in the next day. ${first(c.name)} said it made them uncomfortable. That's a formal warning.`;
  }
  return { message: `It lands wrong. ${first(c.name)} gives you a polite, slightly baffled smile and changes the subject.${extra}`, hours: 0.5, energy: 1 };
}

function askOut(s: GameState, c: RomanceCandidate, rng: () => number): Res {
  const b = bondFor(s, c.key);
  if (!b || b.notInterested) return no(`Flirt with ${first(c.name)} first and see if it's mutual.`);
  if (TOGETHER.includes(b.stage)) return no(`You're already seeing ${first(c.name)}.`);
  const rel = relationshipWith(s, c.key);
  if (b.attraction < 30) return no(`${first(c.name)} doesn't see you that way yet (attraction 30+).`);
  if (rel < 35) return no(`Get to know ${first(c.name)} a bit better first (relationship 35+).`);
  const chance = clamp((b.attraction - 15) / 60 + rel / 400, 0.1, 0.95);
  if (rng() < chance) {
    b.stage = "dating";
    b.stageDay = s.day;
    b.love = Math.max(b.love, 18);
    putBond(s, b);
    s.happiness = clamp(s.happiness + 8);
    note(s, `Started dating ${c.name}.`);
    return { message: `"I was hoping you'd ask." You're dating ${first(c.name)}. Plan a date from their profile.`, hours: 0.5, energy: 1 };
  }
  b.attraction = clamp(b.attraction - 6);
  putBond(s, b);
  s.happiness = clamp(s.happiness - 3);
  return { message: `${first(c.name)} winces. "I like you. I'm just... not there. Not yet, anyway."`, hours: 0.5, energy: 1 };
}

function goOnDate(s: GameState, c: RomanceCandidate, spotId: DateSpot, deps: RomanceDeps, rng: () => number): Res {
  const b = bondFor(s, c.key);
  const spot = DATE_SPOTS[spotId];
  if (!spot) return no("Pick somewhere to go.");
  if (!b || !(TOGETHER.includes(b.stage) || b.stage === "fling")) return no(`Ask ${first(c.name)} out first.`);
  if (b.lastDateDay === s.day) return no(`You've already seen ${first(c.name)} today.`);
  if (!isOpenAt(spot.place, s.hour) || !isOpenAt(spot.place, s.hour + 2)) return no(`${spot.label[0].toUpperCase()}${spot.label.slice(1)} isn't possible at this hour.`);
  if (s.money < spot.cost) return no(`That date costs about $${spot.cost}.`);
  s.money -= spot.cost;
  const p = personality(s, c.key);
  const roll = rng();
  const chemistry = 0.4 + (s.skills.charisma?.level ?? 0) * 0.05 + b.attraction / 300 + (p ? (p.empathy - 50) / 400 : 0) + deps.outfitBonus * 0.03;
  const outcome = roll < chemistry * 0.55 ? "great" : roll < chemistry + 0.25 ? "good" : "awkward";
  const gain = outcome === "great" ? spot.love + 5 : outcome === "good" ? spot.love : -3;
  b.love = clamp(b.love + gain);
  b.attraction = clamp(b.attraction + (outcome === "awkward" ? -2 : 3));
  b.dates++;
  b.lastDateDay = s.day;
  if (b.stage === "fling" && b.love >= 30) { b.stage = "dating"; b.stageDay = s.day; }
  putBond(s, b);
  cheatCheck(s, b.key);
  nudgeScore(s, c.key, outcome === "awkward" ? 0 : 3);
  s.happiness = clamp(s.happiness + (outcome === "great" ? 10 : outcome === "good" ? 6 : -1));
  const text = outcome === "great"
    ? `${spot.label[0].toUpperCase()}${spot.label.slice(1)} with ${first(c.name)}. Hours disappear. Neither of you wants it to end.`
    : outcome === "good"
      ? `You and ${first(c.name)} go for ${spot.label}. Easy, warm, good.`
      : `${spot.label[0].toUpperCase()}${spot.label.slice(1)} with ${first(c.name)} never quite clicks. Long pauses. You split the bill.`;
  return { message: `${text} (Love ${Math.round(b.love)})`, hours: 2.5, energy: 6, place: spot.place };
}

/** Fertile only if one partner can carry. Returns who would carry, or null. */
function carrierFor(s: GameState, b: RomanceBond): "you" | "them" | null {
  const you = playerGender(s);
  if (you === b.gender && (you === "woman" || you === "man")) return null;
  if (b.gender === "woman" && you !== "woman") return "them";
  if (you === "woman") return "you";
  if (b.gender === "man") return "you";
  return null;
}

function intimate(s: GameState, c: RomanceCandidate, mode: string, rng: () => number): Res {
  if (mode !== "protected" && mode !== "unprotected" && mode !== "baby") return no("Choose how.");
  const b = bondFor(s, c.key);
  if (!b || b.notInterested) return no(`You and ${first(c.name)} aren't there.`);
  if (s.location !== "home") return no("Somewhere private. Head home first.");
  if (b.lastIntimacyDay === s.day) return no("Maybe give it a rest until tomorrow.");
  const p = personality(s, c.key);
  const together = TOGETHER.includes(b.stage) || b.stage === "fling";
  if (!together) {
    // A spark between people who aren't dating: a fling, if they're the type and the pull is strong.
    const bold = p ? (p.impulsiveness + p.riskTolerance) / 2 : 50;
    if (b.attraction < 70 || bold < 48) return no(`${first(c.name)} isn't looking for that with you. Ask them out properly first.`);
    b.stage = "fling";
    b.stageDay = s.day;
  } else if (b.stage === "dating" && b.love < 30 && b.attraction < 60) {
    const patience = p?.patience ?? 50;
    if (patience > 55) return no(`${first(c.name)} wants to take things slowly. A few more dates first.`);
  }
  if (mode === "baby") {
    if (!COMMITTED.includes(b.stage)) return no(`Trying for a baby is a conversation for a committed couple.`);
    if (b.love < 60) return no(`${first(c.name)} isn't ready for that conversation (love 60+).`);
  }
  b.intimacy++;
  b.lastIntimacyDay = s.day;
  b.attraction = clamp(b.attraction + 3);
  b.love = clamp(b.love + (b.stage === "fling" ? 2 : 5));
  putBond(s, b);
  cheatCheck(s, b.key);
  s.happiness = clamp(s.happiness + 10);
  s.energy = clamp(s.energy - 6);
  const carrier = carrierFor(s, b);
  const alreadyExpecting = romanceOf(s).pregnancies.some((x) => !x.adoption && (x.carrier === "you" || x.otherKey === b.key));
  const odds = mode === "baby" ? 0.3 : mode === "unprotected" ? 0.14 : 0.015;
  let extra = "";
  if (carrier && !alreadyExpecting && rng() < odds) {
    const id = nextId(s, "preg");
    setRomance(s, { pregnancies: [...romanceOf(s).pregnancies, { id, otherKey: b.key, otherName: b.name, conceivedDay: s.day, dueDay: s.day + PREGNANCY_DAYS, carrier, known: false }] });
  } else if (mode === "baby" && !carrier) extra = " Biology isn't on your side for this one. Adoption is an option in Love & Family.";
  const lines = [
    `One thing leads to another. The door closes; the rest stays between you and ${first(c.name)}.`,
    `${first(c.name)} stays the night. You wake up late, tangled up and smiling.`,
    `The evening slows down, then the lights go off. Whatever happened, you're both in a very good mood the next morning.`,
  ];
  return { message: `${lines[hash(`${b.key}|${b.intimacy}`) % lines.length]}${b.stage === "fling" && b.intimacy === 1 ? ` (A fling: no strings, for now.)` : ""}${extra}`, hours: 2, energy: 0 };
}

function commit(s: GameState, c: RomanceCandidate): Res {
  const b = bondFor(s, c.key);
  if (!b || !["dating", "fling"].includes(b.stage)) return no(`You need to be dating ${first(c.name)} first.`);
  const other = committedPartner(s);
  if (other && other.key !== b.key) return no(`You're already committed to ${first(other.name)}. End that first, or don't, and live with the risk.`);
  if (b.love < 40 || b.dates < 3) return no(`${first(c.name)} wants to know you better first (3 dates and love 40+).`);
  b.stage = "exclusive";
  b.stageDay = s.day;
  b.love = clamp(b.love + 5);
  putBond(s, b);
  s.happiness = clamp(s.happiness + 8);
  note(s, `Made it official with ${c.name}.`);
  return { message: `You have the talk. ${first(c.name)} is grinning before you finish. It's official: you're together, just the two of you.`, hours: 0.5, energy: 1 };
}

function moveIn(s: GameState, c: RomanceCandidate): Res {
  const b = bondFor(s, c.key);
  if (!b || !COMMITTED.includes(b.stage)) return no(`Be exclusive with ${first(c.name)} before moving in together.`);
  if (b.cohabiting) return no("You already live together.");
  if (b.love < 55) return no(`${first(c.name)} isn't ready to share a key (love 55+).`);
  b.cohabiting = true;
  putBond(s, b);
  s.happiness = clamp(s.happiness + 10);
  note(s, `Moved in with ${c.name}.`);
  return { message: `${first(c.name)} moves in. There's a second toothbrush, opinions about your furniture, and the bills are split from tomorrow.`, hours: 3, energy: 8 };
}

function propose(s: GameState, c: RomanceCandidate, ring: RingTier, rng: () => number): Res {
  const b = bondFor(s, c.key);
  const r = RINGS[ring];
  if (!r) return no("Pick a ring.");
  if (!b || b.stage !== "exclusive") return no(`You need to be in an exclusive relationship with ${first(c.name)}.`);
  if (s.day - b.stageDay < 8) return no("It's a bit soon. Give it a little longer.");
  if (s.money < r.cost) return no(`The ${r.label.toLowerCase()} costs $${r.cost.toLocaleString()}.`);
  s.money -= r.cost;
  const chance = clamp((b.love - 45) / 45 + (ring === "statement" ? 0.08 : ring === "classic" ? 0.04 : 0), 0.05, 0.97);
  if (rng() < chance) {
    b.stage = "engaged";
    b.stageDay = s.day;
    b.love = clamp(b.love + 8);
    putBond(s, b);
    s.happiness = clamp(s.happiness + 18);
    note(s, `Engaged to ${c.name}.`);
    return { message: `You get down on one knee. ${first(c.name)} says yes, then yes again, louder. You're engaged. Plan the wedding (and maybe ask about a prenup).`, hours: 1, energy: 3 };
  }
  b.love = clamp(b.love - 12);
  putBond(s, b);
  s.money += Math.round(r.cost * 0.6);
  s.happiness = clamp(s.happiness - 15);
  return { message: `${first(c.name)} goes very quiet. "I love you. I'm not ready." You return the ring and get most of the money back. It still stings.`, hours: 1, energy: 3 };
}

function prenup(s: GameState, c: RomanceCandidate, rng: () => number): Res {
  const b = bondFor(s, c.key);
  if (!b || b.stage !== "engaged") return no("A prenup is signed before the wedding.");
  if (b.prenup) return no("It's already signed.");
  const p = personality(s, c.key);
  const chance = clamp(0.45 + b.love / 250 + (p ? (p.trust - 50) / 300 - (p.ambition - 50) / 400 : 0), 0.1, 0.95);
  if (rng() < chance) {
    b.prenup = true;
    b.love = clamp(b.love - 3);
    putBond(s, b);
    return { message: `${first(c.name)} reads it twice, sighs, and signs. "I'm marrying you, not your bank account." Most of your assets are protected if it ever ends.`, hours: 1, energy: 2 };
  }
  b.love = clamp(b.love - 10);
  putBond(s, b);
  return { message: `${first(c.name)} pushes the papers back. "You're planning our divorce before our wedding?" No prenup, and a frosty evening.`, hours: 1, energy: 2 };
}

function wedding(s: GameState, c: RomanceCandidate, tier: WeddingTier): Res {
  const b = bondFor(s, c.key);
  const w = WEDDINGS[tier];
  if (!w) return no("Pick a kind of wedding.");
  if (!b || b.stage !== "engaged") return no(`You need to be engaged to ${first(c.name)}.`);
  if (s.day - b.stageDay < 3) return no("Weddings take a few days to arrange.");
  if (s.money < w.cost) return no(`A ${w.label.toLowerCase()} costs $${w.cost.toLocaleString()}.`);
  s.money -= w.cost;
  b.stage = "married";
  b.stageDay = s.day;
  b.cohabiting = true;
  b.love = clamp(b.love + 10);
  b.income = 40 + (hash(`${b.key}|income`) % 180);
  putBond(s, b);
  s.happiness = clamp(s.happiness + w.joy);
  if (tier === "lavish") s.reputation = clamp(s.reputation + 3);
  note(s, `Married ${c.name} (${w.label.toLowerCase()}).`);
  if (tier === "lavish" || s.reputation >= 80 || s.hero?.exposed) {
    try {
      publishNewsArticle(s as never, {
        headline: `${s.name} marries ${c.name}`, outletId: "hero-gossip", category: "Entertainment" as never,
        summary: `${s.name} and ${c.name} tied the knot${tier === "lavish" ? " in a lavish ceremony" : ""}.`,
        body: `Guests described the ceremony as "${tier === "lavish" ? "over the top, in the best way" : "small and lovely"}".${s.hero?.exposed && s.hero.persona ? ` Yes, that ${s.name}: ${s.hero.persona.name}.` : ""}`,
        eventKey: `wedding-${s.name}-${c.key}-${s.day}`, verified: true,
      });
    } catch { /* News is flavour. */ }
  }
  return { message: `${w.label}. ${first(c.name)} says "I do", and so do you. You're married. ${first(c.name)} lives with you and chips in about $${b.income} a day.`, hours: tier === "courthouse" ? 2 : 6, energy: 10 };
}

function breakUp(s: GameState, c: RomanceCandidate): Res {
  const b = bondFor(s, c.key);
  if (!b || !["dating", "exclusive", "engaged", "fling", "flirting"].includes(b.stage)) return no(b?.stage === "married" ? "You're married. That's a divorce." : "There's nothing to end.");
  const was = b.stage;
  b.stage = "ex";
  b.stageDay = s.day;
  b.cohabiting = false;
  b.love = clamp(b.love * 0.4);
  b.betrayals = [];
  putBond(s, b);
  nudgeScore(s, c.key, was === "flirting" || was === "fling" ? -5 : -20);
  s.happiness = clamp(s.happiness - (was === "engaged" ? 15 : was === "flirting" || was === "fling" ? 2 : 8));
  if (was !== "flirting") note(s, `Broke up with ${c.name}.`);
  return { message: was === "flirting" ? `You let it go with ${first(c.name)}. Better as friends.` : `You end it with ${first(c.name)}. There are tears, some of them yours.`, hours: 1, energy: 3 };
}

/** Half of your cash and savings, or a tenth with a prenup. Alimony isn't modelled; children stay with both of you. */
export function divorceSettlement(s: GameState, b: RomanceBond): number {
  const liquid = Math.max(0, s.money) + Math.max(0, s.savings);
  return Math.round(liquid * (b.prenup ? 0.1 : 0.5));
}

function divorce(s: GameState, c: RomanceCandidate): Res {
  const b = bondFor(s, c.key);
  if (!b || b.stage !== "married") return no("You're not married to them.");
  return { message: finaliseDivorce(s, b, "you"), hours: 4, energy: 8 };
}

function finaliseDivorce(s: GameState, b: RomanceBond, who: "you" | "them"): string {
  const pay = divorceSettlement(s, b);
  const fromCash = Math.min(Math.max(0, s.money), pay);
  s.money -= fromCash;
  s.savings = Math.max(0, s.savings - (pay - fromCash));
  b.stage = "divorced";
  b.stageDay = s.day;
  b.cohabiting = false;
  b.income = 0;
  b.love = clamp(b.love * 0.3);
  b.betrayals = [];
  putBond(s, b);
  // Children who lived with both of you keep living with both of you: the courts assume shared custody.
  s.happiness = clamp(s.happiness - 20);
  note(s, `Divorced ${b.name}. Settlement $${pay.toLocaleString()}${b.prenup ? " (prenup)" : ""}.`);
  return `${who === "them" ? `${first(b.name)} files for divorce.` : `You file for divorce.`} The lawyers take a week and a lot of money. ${first(b.name)} gets $${pay.toLocaleString()}${b.prenup ? ": the prenup did its job" : ", half of everything you had in the bank"}.`;
}

function adopt(s: GameState): Res {
  const sp = committedPartner(s);
  const cost = 6000;
  if (romanceOf(s).pregnancies.some((p) => p.adoption)) return no("An adoption is already in progress.");
  if (s.money < cost) return no(`Adoption fees are $${cost.toLocaleString()}.`);
  if (!s.employment && s.savings < 20000) return no("The agency wants to see a steady income or real savings.");
  if ((s.crime?.convictions ?? 0) > 0) return no("The agency turns you down: a criminal record rules you out.");
  s.money -= cost;
  const id = nextId(s, "adopt");
  setRomance(s, { pregnancies: [...romanceOf(s).pregnancies, { id, otherKey: sp?.key ?? "", otherName: sp?.name ?? "", conceivedDay: s.day, dueDay: s.day + 20, carrier: "you", known: true, adoption: true }] });
  return { message: `You sign the adoption papers. The agency will place a child with you in about 20 days.`, hours: 3, energy: 4 };
}

function childTime(s: GameState, id: string): Res {
  const ch = romanceOf(s).children.find((c) => c.id === id);
  if (!ch) return no("Who?");
  if (ch.lastTimeDay === s.day) return no(`You've already spent time with ${ch.name} today.`);
  const age = childAge(s, ch);
  if (ch.custody === "them" && s.location !== "park" && s.location !== "home") return no(`${ch.name} lives with ${first(ch.otherParentName) || "their other parent"}. Pick them up for an afternoon at the park.`);
  ch.lastTimeDay = s.day;
  ch.bond = clamp(ch.bond + 8);
  setRomance(s, { children: romanceOf(s).children.map((c) => (c.id === ch.id ? ch : c)) });
  s.happiness = clamp(s.happiness + 6);
  const what = age < 1 ? `You rock ${ch.name} to sleep. Tiny fingers hold on to yours.` : age < 4 ? `You and ${ch.name} build a tower and knock it down eleven times.` : age < 13 ? `Homework, then a kick-about with ${ch.name}. They beat you. They tell everyone.` : age < ADULT_AGE ? `${ch.name} actually wants to hang out. You don't ask why. You just go.` : `Dinner with ${ch.name}, all grown up. They pick up the bill.`;
  return { message: what, hours: 2, energy: 4 };
}

function paySupport(s: GameState): Res {
  const r = romanceOf(s);
  if (r.supportArrears <= 0) return no("You don't owe any child support.");
  const pay = Math.min(s.money, r.supportArrears);
  if (pay <= 0) return no("You don't have the money.");
  s.money -= pay;
  setRomance(s, { supportArrears: r.supportArrears - pay });
  return { message: `You pay $${pay.toLocaleString()} of overdue child support.${r.supportArrears - pay > 0 ? ` $${(r.supportArrears - pay).toLocaleString()} still owed.` : " You're all caught up."}`, hours: 0, energy: 0 };
}

/** Being with someone else while committed is a betrayal that can come out later. */
function cheatCheck(s: GameState, withKey: string): void {
  const p = committedPartner(s);
  if (!p || p.key === withKey) return;
  p.betrayals = [...p.betrayals, s.day].slice(-10);
  putBond(s, p);
}

// ---------------------------------------------------------------------------------------------------------------
// The daily tick

const BOY = ["Leo", "Theo", "Kai", "Eli", "Jonah", "Omar", "Felix", "Hugo", "Mateo", "Ravi", "Arlo", "Jasper"];
const GIRL = ["Maya", "Zoe", "Nia", "Hana", "Ivy", "Lena", "Rosa", "Mina", "Freya", "Sofia", "Elsie", "Ada"];

export function tickRomance(s: GameState, logs: string[], rng: () => number = Math.random): void {
  syncPulsePartner(s);
  const r = romanceOf(s);
  const surname = s.name.trim().split(/\s+/).slice(1).join(" ") || s.name.trim();

  // Pregnancies and adoptions.
  const stillExpecting: Pregnancy[] = [];
  let children = [...r.children];
  for (const p of r.pregnancies) {
    if (!p.known && s.day - p.conceivedDay >= (p.carrier === "you" ? 6 : 9)) {
      p.known = true;
      const msg = p.carrier === "you"
        ? `Nausea every morning, and then two lines on a test: you're pregnant${p.otherName ? `. ${first(p.otherName)} is the other parent` : ""}. Due in about ${p.dueDay - s.day} days.`
        : `${first(p.otherName)} calls. "Can you come over? We need to talk." They're pregnant, and it's yours. Due in about ${p.dueDay - s.day} days.`;
      logs.push(msg);
      pushNotice(s, { kind: "report", tone: "info", title: p.carrier === "you" ? "You're pregnant" : `${first(p.otherName)} is pregnant`, body: msg });
    }
    if (s.day < p.dueDay) { stillExpecting.push(p); continue; }
    const gender: Child["gender"] = rng() < 0.5 ? "girl" : "boy";
    const pool = gender === "girl" ? GIRL : BOY;
    const name = `${pool[Math.floor(rng() * pool.length)]} ${surname}`;
    const otherBond = r.bonds.find((b) => b.key === p.otherKey);
    const together = !!otherBond && TOGETHER.includes(otherBond.stage) && (otherBond.cohabiting || otherBond.stage === "married");
    const custody: Child["custody"] = p.adoption || !p.otherKey ? "you" : together ? "both" : p.carrier === "you" ? "you" : "them";
    const child: Child = { id: `child${s.day}-${children.length}`, name, gender, bornDay: s.day, otherParentKey: p.otherKey, otherParentName: p.otherName, custody, bond: 70, lastTimeDay: s.day, adopted: !!p.adoption };
    children.push(child);
    s.happiness = clamp(s.happiness + 20);
    const msg = p.adoption
      ? `The agency calls: ${name} is coming home with you today. Your family just got bigger.`
      : `${name} is born, a healthy ${gender}. ${custody === "them" ? `${first(p.otherName)} will raise them; you'll pay child support and visit.` : custody === "both" ? `You and ${first(p.otherName)} bring them home together.` : `${name} lives with you.`}`;
    logs.push(msg);
    pushNotice(s, { kind: "report", tone: "good", title: p.adoption ? "Welcome home" : "A baby!", body: msg });
  }
  setRomance(s, { pregnancies: stillExpecting });

  // Children: costs, support, birthdays, growing up.
  let cost = 0;
  let support = 0;
  children = children.map((ch) => {
    cost += childCost(s, ch);
    support += childSupport(s, ch);
    const age = childAge(s, ch);
    if (s.day > ch.bornDay && (s.day - ch.bornDay) % DAYS_PER_YEAR === 0) {
      const milestone = age === 1 ? "First steps, first word (it was \"no\")." : age === 5 ? "First day of school." : age === 13 ? "Officially a teenager. Doors are slammed." : age === ADULT_AGE ? "All grown up. They're moving out to start their own life." : "";
      logs.push(`${ch.name} turns ${age} today.${milestone ? ` ${milestone}` : ""}`);
    }
    const neglected = s.day - ch.lastTimeDay > 4 && age < ADULT_AGE;
    const bond = clamp(ch.bond - (neglected ? 1 : 0));
    if (bond >= 60 && age < ADULT_AGE) s.happiness = clamp(s.happiness + 1);
    return { ...ch, bond };
  });
  if (cost > 0) {
    const paid = Math.min(Math.max(0, s.money), cost);
    s.money -= paid;
    if (paid < cost) { s.happiness = clamp(s.happiness - 4); logs.push(`You couldn't cover the kids' costs today ($${cost}). They noticed.`); }
    else logs.push(`Childcare, food and everything else for the kids: $${cost}.`);
  }
  let arrears = romanceOf(s).supportArrears;
  if (support > 0) {
    const paid = Math.min(Math.max(0, s.money), support);
    s.money -= paid;
    arrears += support - paid;
    logs.push(paid >= support ? `Child support paid: $${support}.` : `You could only pay $${paid} of $${support} child support. $${arrears.toLocaleString()} is overdue.`);
  }
  if (arrears >= 1500) {
    s.reputation = clamp(s.reputation - 1);
    if (arrears >= 3000 && (s.day % 5 === 0)) {
      logs.push(`A court letter: $${arrears.toLocaleString()} in unpaid child support. Pay it, or a judge will make you.`);
      pushNotice(s, { kind: "report", tone: "danger", title: "Child support arrears", body: `You owe $${arrears.toLocaleString()} in child support. Pay it from Love & Family.` });
    }
  }
  setRomance(s, { children, supportArrears: arrears });

  // Bonds: neglect cools things off, spouses chip in, betrayals come out.
  const bonds = romanceOf(s).bonds.map((b) => ({ ...b }));
  for (const b of bonds) {
    if (!TOGETHER.includes(b.stage) && b.stage !== "fling") continue;
    const lastSeen = Math.max(b.lastDateDay, b.lastIntimacyDay, b.lastFlirtDay, b.stageDay);
    const quiet = s.day - lastSeen;
    const grace = b.stage === "married" ? 8 : b.cohabiting ? 6 : 4;
    if (quiet > grace) b.love = clamp(b.love - (b.stage === "married" ? 0.5 : 1));
    if (b.stage === "fling" && quiet > 15) { b.stage = "ex"; b.stageDay = s.day; logs.push(`Things with ${first(b.name)} fizzled out. No hard feelings.`); continue; }
    if (b.stage === "married" && b.cohabiting && b.income > 0) s.money += b.income;
    if (b.betrayals.length && COMMITTED.includes(b.stage)) {
      const p = personality(s, b.key);
      const famous = (s.hero?.exposed ? 0.06 : 0) + (s.reputation >= 85 ? 0.03 : 0);
      const odds = 0.05 + b.betrayals.length * 0.02 + (b.cohabiting ? 0.05 : 0) + (p ? (100 - p.trust) / 1500 : 0) + famous;
      if (rng() < odds) {
        b.love = clamp(b.love - 30 - b.betrayals.length * 4);
        s.happiness = clamp(s.happiness - 12);
        const tabloid = famous > 0;
        logs.push(tabloid ? `It's in the papers. ${first(b.name)} reads about your affair over breakfast.` : `${first(b.name)} found out you've been seeing someone else.`);
        pushNotice(s, { kind: "report", tone: "danger", title: "You've been caught", body: `${first(b.name)} knows you cheated.` });
        if (tabloid) {
          s.reputation = clamp(s.reputation - 8);
          try { publishNewsArticle(s as never, { headline: `${s.name} caught cheating`, outletId: "hero-gossip", category: "Entertainment" as never, summary: `Sources say ${s.name} has been unfaithful to ${b.name}.`, body: "Neither party has commented. Their neighbours have, at length.", eventKey: `affair-${s.name}-${b.key}-${s.day}`, verified: false }); } catch { /* flavour */ }
        }
        b.betrayals = [];
        if (b.love < 30) {
          if (b.stage === "married") {
            const msg = finaliseDivorce(s, b, "them");
            Object.assign(b, bondFor(s, b.key));
            logs.push(msg);
          } else {
            b.stage = "ex"; b.stageDay = s.day; b.cohabiting = false;
            logs.push(`${first(b.name)} ends it. Their things are gone by evening.`);
          }
        }
        continue;
      }
      b.betrayals = b.betrayals.filter((d) => s.day - d < 30);
    }
    if (b.love < 12 && TOGETHER.includes(b.stage)) {
      if (b.stage === "married") {
        const msg = finaliseDivorce(s, b, "them");
        Object.assign(b, bondFor(s, b.key));
        logs.push(`You grew apart. ${msg}`);
      } else {
        b.stage = "ex"; b.stageDay = s.day; b.cohabiting = false;
        logs.push(`${first(b.name)} says it isn't working any more. You both know it's true.`);
      }
    }
  }
  setRomance(s, { bonds: romanceOf(s).bonds.map((b) => bonds.find((x) => x.key === b.key) ?? b) });
}

/** A P.U.L.S.E partner counts as someone you're dating, keyed by their friend entry. */
function syncPulsePartner(s: GameState): void {
  const d = s.pulseDating;
  const id = d?.social?.partner?.npcId;
  if (!d || !id) return;
  const npc = npcFromId(d, id);
  if (!npc) return;
  const key = `friend:${npc.name.trim().toLocaleLowerCase()}`;
  if (!s.friends.some((f) => `friend:${f.name.trim().toLocaleLowerCase()}` === key) || bondFor(s, key)) return;
  putBond(s, { ...newBond(s, { key, name: npc.name, group: "friend" }), gender: npc.gender, notInterested: false, stage: "dating", attraction: 60, love: 35, dates: 2 });
}

/** People who might connect your face to the mask: anyone you live with, sleep with or are raising a child with. */
export function intimateContacts(s: GameState): { key: string; weight: number }[] {
  return romanceOf(s).bonds
    .filter((b) => TOGETHER.includes(b.stage) || b.stage === "fling")
    .map((b) => ({ key: b.key, weight: b.stage === "married" ? 2.2 : b.cohabiting ? 1.9 : b.stage === "fling" ? 1.1 : 1.4 }));
}

/** Household bill share: living with a partner splits it. */
export function romanceHouseholdShare(s: GameState): number {
  return cohabitingPartner(s) ? 0.6 : 1;
}

/** Children who live with you, at least part of the time (for danger events when you're exposed). */
export const childrenAtHome = (s: GameState) => romanceOf(s).children.filter((c) => c.custody !== "them" && childAge(s, c) < ADULT_AGE);
