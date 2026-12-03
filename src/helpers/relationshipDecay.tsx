// Relationship decay: every NPC you neglect slowly drifts away from you, and how fast depends on their PULSE personality.
//
//  * Applies to everyone the game tracks: family, friends, coworkers and the named locals (Jobber, Leadtool).
//  * Nothing here runs a clock of its own. `tickRelationshipDecay` is called by gameEngine.advanceTime and catches up
//    day by day, so a long rest or a time skip costs relationships exactly what the days would have.
//  * "Contact" resets the timer: any friendly in-person interaction (a visit), or a Hype text. Texting alone only
//    SLOWS the drift; how much depends on the person (an affectionate, clingy friend wants you there, a shy or
//    independent one is happy with a text).
//  * Decay stops at a floor, so neglect cools a bond but never turns family into enemies on its own.
//
// Only TYPE imports from gameEngine / hypeMessaging, so both can import this file without a cycle.
import type { GameState } from "./gameEngine";
import type { HypeContact } from "./hypeMessaging";
import { LOCAL_NPCS } from "./npcRoster";
import { hasTrait } from "./pulseEngine";
import type { PulseProfile } from "./pulseEngine";

type Group = HypeContact["group"];
type Keyed = Pick<HypeContact, "key" | "group" | "family">;

export interface RelationshipDecayState {
  v: 1;
  /** The last game day that decay has been worked out for. */
  lastDay: number;
  /** The day the game first tracked this person. Their grace period starts here until the first visit. */
  seen: Record<string, number>;
  /** The last game day of an in-person interaction. */
  visit: Record<string, number>;
  /** The last game day the player texted them. */
  text: Record<string, number>;
  /** Absolute game hour of the last "spend time together". Hype plans use it to tell if you kept your plans. */
  hangout: Record<string, number>;
  /** Points lost to neglect since the last visit. Drives the "cooling" wording and NPCs reaching out. */
  drift: Record<string, number>;
}

const MAX_KEYS = 400;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function createDecay(day: number): RelationshipDecayState {
  return { v: 1, lastDay: Math.max(1, Math.floor(day)), seen: {}, visit: {}, text: {}, hangout: {}, drift: {} };
}

function sanitizeMap(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(-MAX_KEYS)) {
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/** Repairs whatever a save holds. Absent on older saves; created on the first tick. */
export function sanitizeDecay(raw: unknown): RelationshipDecayState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<RelationshipDecayState>;
  return {
    v: 1,
    lastDay: Math.max(1, Math.floor(Number(r.lastDay) || 1)),
    seen: sanitizeMap(r.seen),
    visit: sanitizeMap(r.visit),
    text: sanitizeMap(r.text),
    hangout: sanitizeMap(r.hangout),
    drift: sanitizeMap(r.drift),
  };
}

// ---------- how each personality handles being neglected ----------
export interface DecayStyle {
  /** Overall speed of drifting (1 = average). */
  mult: number;
  /** Days without a visit before they start to drift. */
  grace: number;
  /** How much of the drift is still felt while you keep texting (0 = texting fully protects, 1 = not at all). */
  textFactor: number;
  label: string;
}

/**
 * Attitude to being left alone, read straight from the NPC's PULSE profile: sociable, affectionate, reactive and
 * suspicious people notice absence quickly; patient, independent, loyal and work-focused people shrug it off.
 */
export function decayStyle(profile: PulseProfile): DecayStyle {
  const p = profile.personality, m = profile.communication;
  const t = (id: string) => (hasTrait(profile, id) ? 1 : 0);
  const mult = clamp(
    round2(
      1
        + ((p.sociability - 50) / 100) * 0.6
        + ((m.affectionExpression - 50) / 100) * 0.5
        + ((50 - p.emotionalControl) / 100) * 0.35
        + ((50 - p.trust) / 100) * 0.3
        - ((p.patience - 50) / 100) * 0.4
        + t("clingy") * 0.8 + t("attention_seeker") * 0.3 + t("sensitive") * 0.3 + t("grudge_holder") * 0.25 + t("forgetful") * 0.2
        - t("independent") * 0.45 - t("loyal") * 0.35 - t("work_focused") * 0.25 - t("homebody") * 0.1 - t("shy") * 0.1,
    ),
    0.25,
    2.5,
  );
  const grace = Math.round(clamp(6 / mult, 2, 12));
  const textFactor = clamp(round2(0.4 + ((m.affectionExpression - 50) / 200) + t("clingy") * 0.15 - 0.1 * (t("shy") + t("homebody") + t("independent") + t("work_focused"))), 0.12, 0.75);
  const label = mult >= 1.5 ? "Needs regular contact" : mult >= 1.15 ? "Likes to stay in touch" : mult <= 0.6 ? "Fine with distance" : mult <= 0.85 ? "Easygoing about time apart" : "Average about time apart";
  return { mult, grace, textFactor, label };
}

/** How badly this person takes a broken promise (1 = average). Used when a plan is missed or cancelled late. */
export function missedPlanSeverity(profile: PulseProfile): number {
  const p = profile.personality;
  const t = (id: string) => (hasTrait(profile, id) ? 1 : 0);
  return clamp(
    round2(1 + ((50 - p.emotionalControl) / 100) * 0.5 + ((p.discipline - 50) / 100) * 0.3 - ((p.patience - 50) / 100) * 0.3 + t("grudge_holder") * 0.4 + t("sensitive") * 0.3 + t("clingy") * 0.4 - t("forgetful") * 0.4),
    0.4,
    2.2,
  );
}

// ---------- scores ----------
const FLOOR: Record<Group, number> = { family: 35, friend: 15, work: 25, local: 20 };
const GROUP_RATE: Record<Group, number> = { family: 0.7, friend: 1, work: 0.8, local: 0.8 };
const BASE_DAILY = 1;
const MAX_DAILY = 2.5;
const MAX_CATCH_UP_DAYS = 60;
const TIERS = [10, 25, 40, 55, 70, 85];
const tierOf = (n: number) => TIERS.filter((t) => n >= t).length;
const friendKey = (name: string) => `friend:${name.trim().toLocaleLowerCase()}`;

/** The relationship score the engine would use right now (stored value, or the same fallbacks the engine uses). */
export function currentScore(s: GameState, c: Keyed): number {
  const stored = s.relationshipScores[c.key];
  if (typeof stored === "number") return clamp(stored);
  if (c.group === "work") return 50;
  if (c.group === "local") return LOCAL_NPCS.find((n) => `local:${n.id}` === c.key)?.defaultScore ?? 50;
  if (c.family) return 55;
  const friend = s.friends.find((f) => friendKey(f.name) === c.key);
  return Math.min(100, (friend?.bond ?? 1) * 15);
}

/** Stores a score the way the engine does, keeping a friend's bond level in step. Mutates `s`. */
function writeScore(s: GameState, c: Keyed, score: number) {
  const v = round1(clamp(score));
  s.relationshipScores = { ...s.relationshipScores, [c.key]: v };
  if (c.group === "friend") s.friends = s.friends.map((f) => (friendKey(f.name) === c.key ? { ...f, bond: Math.max(0, Math.min(20, Math.round(v / 5))) } : f));
}

/** Moves a relationship by `delta`. Mutates `s` (call it on your own working copy). Returns the new score. */
export function nudgeRelationship(s: GameState, c: Keyed, delta: number): number {
  const next = clamp(currentScore(s, c) + delta);
  writeScore(s, c, next);
  return next;
}

// ---------- contact ----------
/**
 * Records that the player was in touch. "visit" is any friendly in-person interaction, "hangout" is a visit that also
 * counts as spending time together, "text" is a Hype message. Returns the new decay state; never mutates.
 */
export function noteContact(d: RelationshipDecayState | undefined, day: number, key: string, kind: "visit" | "text" | "hangout", abs?: number): RelationshipDecayState {
  const base = d ?? createDecay(day);
  if (kind === "text") return { ...base, text: { ...base.text, [key]: day } };
  return {
    ...base,
    visit: { ...base.visit, [key]: day },
    drift: { ...base.drift, [key]: 0 },
    hangout: kind === "hangout" && abs !== undefined ? { ...base.hangout, [key]: abs } : base.hangout,
  };
}

export const driftOf = (s: GameState, key: string): number => s.relationshipDecay?.drift[key] ?? 0;

// ---------- the daily tick ----------
const nameList = (names: string[]) => {
  const shown = names.slice(0, 3);
  const extra = names.length - shown.length;
  const all = extra > 0 ? [...shown, `${extra} more`] : shown;
  return all.length <= 1 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
};

/**
 * Works out neglect for every day since the last tick. Mutates `s` (the engine's working copy).
 * `contacts` and `profileOf` come from the caller so this file never imports the Hype module.
 */
export function tickRelationshipDecay(s: GameState, contacts: HypeContact[], profileOf: (c: HypeContact) => PulseProfile, logs?: string[]): void {
  if (s.dead) return;
  const d0 = s.relationshipDecay ?? createDecay(s.day);
  if (d0.lastDay >= s.day) {
    s.relationshipDecay = d0;
    return;
  }
  const d: RelationshipDecayState = { ...d0, seen: { ...d0.seen }, drift: { ...d0.drift } };
  // Anyone new to the tracker starts their grace period today, so older saves get a clean slate.
  for (const c of contacts) if (d.seen[c.key] === undefined) d.seen[c.key] = s.day;

  const styles = new Map(contacts.map((c) => [c.key, decayStyle(profileOf(c))] as const));
  const before = new Map(contacts.map((c) => [c.key, tierOf(currentScore(s, c))] as const));

  for (let day = Math.max(d0.lastDay + 1, s.day - MAX_CATCH_UP_DAYS); day <= s.day; day++) {
    for (const c of contacts) {
      const style = styles.get(c.key)!;
      const lastVisit = d.visit[c.key] ?? d.seen[c.key] ?? s.day;
      if (day - lastVisit <= style.grace) continue;
      const score = currentScore(s, c);
      const floor = FLOOR[c.group];
      if (score <= floor) continue;
      const lastText = d.text[c.key];
      const texting = lastText !== undefined && day - lastText <= style.grace;
      const amount = Math.min(MAX_DAILY, BASE_DAILY * style.mult * GROUP_RATE[c.group] * (1 - score / 200) * (texting ? style.textFactor : 1));
      const next = Math.max(floor, score - amount);
      writeScore(s, c, next);
      d.drift[c.key] = round1((d.drift[c.key] ?? 0) + (score - next));
    }
  }
  d.lastDay = s.day;
  s.relationshipDecay = d;

  if (logs) {
    const cooled = contacts.filter((c) => tierOf(currentScore(s, c)) < (before.get(c.key) ?? 0));
    if (cooled.length) logs.push(`You've been out of touch with ${nameList(cooled.map((c) => c.display))}. ${cooled.length > 1 ? "Those relationships have" : "That relationship has"} cooled.`);
  }
}

// ---------- for the UI ----------
export interface DecayInfo {
  style: DecayStyle;
  daysSince: number;
  /** Past their grace period and still able to lose ground. */
  drifting: boolean;
  /** Has settled at the lowest a neglected bond falls to. */
  settled: boolean;
  lost: number;
}

export function decayInfo(s: GameState, c: Keyed, profile: PulseProfile): DecayInfo {
  const d = s.relationshipDecay;
  const style = decayStyle(profile);
  const last = d?.visit[c.key] ?? d?.seen[c.key] ?? s.day;
  const daysSince = Math.max(0, s.day - last);
  const settled = currentScore(s, c) <= FLOOR[c.group];
  return { style, daysSince, drifting: daysSince > style.grace && !settled, settled: settled && daysSince > style.grace, lost: round1(d?.drift[c.key] ?? 0) };
}

/** One or two sentences for a profile page. */
export function describeDecay(info: DecayInfo): string {
  const { style, daysSince, drifting, settled, lost } = info;
  const ago = daysSince === 0 ? "You saw them today." : `Last in touch ${daysSince} ${daysSince === 1 ? "day" : "days"} ago.`;
  if (settled) return `${ago} ${style.label}. The bond has settled as low as neglect alone takes it.`;
  if (drifting) return `${ago} ${style.label}. Your bond is cooling${lost >= 1 ? ` (about -${Math.round(lost)} so far)` : ""}. A visit would turn it around.`;
  return `${ago} ${style.label}: they start to drift after about ${style.grace} days without a visit.`;
}
