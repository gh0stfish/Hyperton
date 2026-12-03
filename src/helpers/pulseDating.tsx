// PULSE Dating: data layer. Account, personality assessment and the dating pool.
// Built ON the existing PULSE personality engine (pulseData / pulseEngine): it never defines a second personality system.
// Only TYPE imports from gameEngine / relationships, so gameEngine can import sanitizeDating without a cycle.
import { SLIDER_IDS, SLIDERS, PRESETS, TRAITS, COMM_IDS } from "./pulseData";
import type { SliderId } from "./pulseData";
import { generateProfile, makeRng, weightedPick, hasTrait, toneScores, PROFILE_VERSION } from "./pulseEngine";
import type { PulseProfile } from "./pulseEngine";
import { newNpcAvatar } from "./npcAvatar";
import type { NpcAvatar } from "./npcAvatar";
import type { GameState } from "./gameEngine";
import type { PortraitKind } from "./relationships";

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 0.577;

// ---------- vocabulary ----------
export type DatingIntent = "love" | "friendship" | "casual" | "one_night";
export const INTENT_ORDER: DatingIntent[] = ["love", "friendship", "casual", "one_night"];
export const INTENT_INFO: Record<DatingIntent, { label: string; emoji: string; blurb: string }> = {
  love: { label: "Long-term love", emoji: "💞", blurb: "Looking for something real." },
  friendship: { label: "Friendship", emoji: "🤝", blurb: "New friends, no pressure." },
  casual: { label: "Casual dating", emoji: "🍸", blurb: "Light, fun, see where it goes." },
  one_night: { label: "One-night stands", emoji: "🌙", blurb: "Tonight only. No strings." },
};
/** How well two intentions fit (0-1, symmetric). Used by matching and conversations. */
export const INTENT_FIT: Record<DatingIntent, Record<DatingIntent, number>> = {
  love: { love: 1, friendship: 0.35, casual: 0.3, one_night: 0.05 },
  friendship: { love: 0.35, friendship: 1, casual: 0.4, one_night: 0.1 },
  casual: { love: 0.3, friendship: 0.4, casual: 1, one_night: 0.55 },
  one_night: { love: 0.05, friendship: 0.1, casual: 0.55, one_night: 1 },
};

export type Gender = "woman" | "man" | "nonbinary" | "unspecified";
export type Interest = "women" | "men" | "everyone";
export const INTEREST_LABEL: Record<Interest, string> = { women: "Women", men: "Men", everyone: "Everyone" };

/** The prologue stores gender as free text. This maps it to something matching can use. */
export function genderFromText(text: string | undefined): Gender {
  const t = (text || "").toLowerCase();
  if (/non.?binary|enby|genderqueer|agender|\bnb\b|\bthey\b/.test(t)) return "nonbinary";
  if (/\b(female|woman|girl|she|her|f)\b/.test(t)) return "woman";
  if (/\b(male|man|boy|he|him|m)\b/.test(t)) return "man";
  return "unspecified";
}
export const interestAccepts = (interest: Interest, g: Gender) => g === "unspecified" || interest === "everyone" || (interest === "women" && g === "woman") || (interest === "men" && g === "man");

// ---------- extra dating attributes (profile info that PULSE sliders don't cover) ----------
export const EXTRA_IDS = ["generosity", "jealousy", "romanticism", "independence"] as const;
export type ExtraId = (typeof EXTRA_IDS)[number];
export type Extras = Record<ExtraId, number>;
export type AttrId = SliderId | ExtraId;
export const EXTRA_LABELS: Record<ExtraId, { low: string; high: string }> = {
  generosity: { low: "Frugal", high: "Generous" },
  jealousy: { low: "Secure", high: "Jealous" },
  romanticism: { low: "Practical", high: "Romantic" },
  independence: { low: "Clingy", high: "Independent" },
};
export const ATTR_LABEL = (id: AttrId): { low: string; high: string } => (id in EXTRA_LABELS ? EXTRA_LABELS[id as ExtraId] : SLIDERS[id as SliderId]);

// ---------- personality assessment ----------
type Fx = Partial<Record<AttrId, number>>;
export interface AssessmentQuestion { id: string; theme: string; emoji: string; prompt: string; options: { text: string; fx: Fx }[] }

export const ASSESSMENT: AssessmentQuestion[] = [
  { id: "q1", theme: "Social behaviour", emoji: "🎉", prompt: "A friend drags you to a rooftop party full of strangers. You...", options: [
    { text: "Work the room. Strangers are just friends I haven't met.", fx: { sociability: 14, confidence: 8, humour: 4 } },
    { text: "Find one interesting person and talk for three hours.", fx: { sociability: 2, empathy: 8, patience: 6 } },
    { text: "Hover near the snacks and observe.", fx: { sociability: -12, confidence: -6, patience: 4 } },
    { text: "Start a dance battle with a stranger.", fx: { sociability: 10, impulsiveness: 12, riskTolerance: 8, humour: 8 } },
  ] },
  { id: "q2", theme: "Confidence", emoji: "📱", prompt: "Your match replies \"k.\" to your long, heartfelt message. You...", options: [
    { text: "Assume they're busy and reply tomorrow.", fx: { trust: 10, emotionalControl: 8, confidence: 6 } },
    { text: "Spiral for 40 minutes, then draft a six-paragraph reply.", fx: { confidence: -12, emotionalControl: -12, jealousy: 4 } },
    { text: "Reply \"k.\" Mirror the energy.", fx: { assertiveness: 8, humour: 6, empathy: -6 } },
    { text: "Ask: \"Everything okay? That felt short.\"", fx: { assertiveness: 10, confidence: 10, emotionalControl: 4 } },
  ] },
  { id: "q3", theme: "Empathy", emoji: "💔", prompt: "Your date's pet died this morning. They showed up anyway, very quiet.", options: [
    { text: "Cancel the plans, grab takeaway and just sit with them.", fx: { empathy: 14, patience: 8, romanticism: 6 } },
    { text: "Offer a distraction. Go-karting?", fx: { empathy: 2, humour: 8, impulsiveness: 6 } },
    { text: "Give them space and text later.", fx: { empathy: 2, independence: 10, emotionalControl: 4 } },
    { text: "Awkwardly change the subject to the weather.", fx: { empathy: -8, emotionalControl: -4, confidence: -4 } },
  ] },
  { id: "q4", theme: "Patience", emoji: "⏳", prompt: "Your date is 20 minutes late and the restaurant says the wait is 40.", options: [
    { text: "Order a drink and enjoy the people-watching.", fx: { patience: 14, emotionalControl: 8 } },
    { text: "Text \"on your way??\" every five minutes.", fx: { patience: -12, jealousy: 4, impulsiveness: 6 } },
    { text: "Leave a polite note and go home.", fx: { assertiveness: 8, patience: -6, independence: 8 } },
    { text: "Flirt with the host until a table opens.", fx: { sociability: 6, humour: 6, impulsiveness: 6 } },
  ] },
  { id: "q5", theme: "Ambition", emoji: "🚀", prompt: "A dream job opens up in another city. Your partner has roots here.", options: [
    { text: "Take it. Long distance works if you work at it.", fx: { ambition: 14, independence: 10, riskTolerance: 6 } },
    { text: "Turn it down. Love beats career.", fx: { ambition: -10, romanticism: 12, generosity: 4 } },
    { text: "Negotiate remote work and a compromise.", fx: { ambition: 6, discipline: 8, patience: 6, assertiveness: 4 } },
    { text: "Ask what they want before I decide anything.", fx: { empathy: 8, trust: 6, generosity: 6 } },
  ] },
  { id: "q6", theme: "Impulsiveness", emoji: "🚗", prompt: "It's 1 a.m. Someone suggests a spontaneous road trip to the coast.", options: [
    { text: "I'm already in the car.", fx: { impulsiveness: 14, riskTolerance: 12, discipline: -8 } },
    { text: "Maybe. Let me check the forecast and the fuel.", fx: { impulsiveness: -4, discipline: 10 } },
    { text: "Sleep exists for a reason.", fx: { discipline: 8, riskTolerance: -10, impulsiveness: -8 } },
    { text: "Yes, but I'm bringing snacks and a playlist.", fx: { impulsiveness: 6, humour: 8, riskTolerance: 4, discipline: 6 } },
  ] },
  { id: "q7", theme: "Generosity", emoji: "💸", prompt: "The bill arrives. Your date forgot their wallet.", options: [
    { text: "Covered. Next one's on them.", fx: { generosity: 10, patience: 4, trust: 4 } },
    { text: "Covered, and we're having dessert too.", fx: { generosity: 14, romanticism: 6, confidence: 4 } },
    { text: "Split it later through the bank app. Keep it tidy.", fx: { generosity: -4, discipline: 10 } },
    { text: "Raise one eyebrow. This had better be a one-off.", fx: { generosity: -10, trust: -8, assertiveness: 4 } },
  ] },
  { id: "q8", theme: "Jealousy", emoji: "👀", prompt: "Your partner's ex keeps liking their photos.", options: [
    { text: "Raise it calmly and ask how they feel about it.", fx: { jealousy: -4, emotionalControl: 10, trust: 6, assertiveness: 4 } },
    { text: "Quietly browse the ex's profile. For research.", fx: { jealousy: 12, trust: -8 } },
    { text: "Don't care. People can like things.", fx: { jealousy: -12, independence: 8, trust: 8 } },
    { text: "Block the ex. Problem solved.", fx: { jealousy: 14, assertiveness: 8, emotionalControl: -8, trust: -6 } },
  ] },
  { id: "q9", theme: "Emotional tendencies", emoji: "🌧️", prompt: "You had a terrible day and your partner asks what's wrong.", options: [
    { text: "Talk it all out, every detail.", fx: { sociability: 6, emotionalControl: -4, trust: 8 } },
    { text: "\"I'm fine.\" (I am not fine.)", fx: { trust: -6, independence: 8, emotionalControl: 4 } },
    { text: "Joke about it first, then explain.", fx: { humour: 10, emotionalControl: 6, trust: 4 } },
    { text: "Snap at them, then apologise for an hour.", fx: { emotionalControl: -14, empathy: 4, patience: -8 } },
  ] },
  { id: "q10", theme: "Relationship preferences", emoji: "🛋️", prompt: "Your ideal Sunday with someone you like:", options: [
    { text: "Inseparable. Brunch, errands, couch, repeat.", fx: { romanticism: 10, independence: -12, sociability: 2 } },
    { text: "Together in the morning, separate afternoons.", fx: { independence: 4, discipline: 6, romanticism: 4 } },
    { text: "Each doing our own thing in the same room.", fx: { independence: 12, romanticism: -4, patience: 4 } },
    { text: "A surprise adventure I planned for us.", fx: { romanticism: 12, riskTolerance: 8, ambition: 4, generosity: 4 } },
  ] },
  { id: "q11", theme: "Assertiveness", emoji: "🍜", prompt: "You and your date disagree on where to eat.", options: [
    { text: "Go with their pick. Easy.", fx: { assertiveness: -12, empathy: 6, confidence: -4 } },
    { text: "Make the case for mine. With slides.", fx: { assertiveness: 12, humour: 6, confidence: 8, discipline: 4 } },
    { text: "Coin flip. Best of three.", fx: { humour: 8, impulsiveness: 4, patience: 4 } },
    { text: "You pick tonight, I pick next time.", fx: { empathy: 8, discipline: 6, trust: 6, assertiveness: 4 } },
  ] },
  { id: "q12", theme: "Trust", emoji: "🕵️", prompt: "Your match says they've \"changed since last time\". Their ex disagrees, publicly.", options: [
    { text: "Give them the benefit of the doubt.", fx: { trust: 14, empathy: 6 } },
    { text: "Check the receipts, then ask them directly.", fx: { trust: -4, assertiveness: 8, discipline: 6, emotionalControl: 4 } },
    { text: "Walk away. Life's too short.", fx: { trust: -12, independence: 8, assertiveness: 4 } },
    { text: "Ask P.I. to run a background check.", fx: { trust: -8, discipline: 8, humour: 8 } },
  ] },
];

export type Answers = Record<string, number>;
export const isComplete = (answers: Answers) => ASSESSMENT.every((q) => Number.isInteger(answers[q.id]) && answers[q.id] >= 0 && answers[q.id] < q.options.length);

/** Sliders and dating extras from the answers. Everything starts balanced (50). */
export function scoreAssessment(answers: Answers): { personality: Record<SliderId, number>; extras: Extras } {
  const acc = {} as Record<AttrId, number>;
  for (const id of [...SLIDER_IDS, ...EXTRA_IDS]) acc[id] = 50;
  for (const q of ASSESSMENT) {
    const opt = q.options[answers[q.id]];
    if (!opt) continue;
    for (const [k, v] of Object.entries(opt.fx)) acc[k as AttrId] += v as number;
  }
  const personality = {} as Record<SliderId, number>;
  for (const id of SLIDER_IDS) personality[id] = clamp(Math.round(acc[id]), 5, 95);
  const extras = {} as Extras;
  for (const id of EXTRA_IDS) extras[id] = clamp(Math.round(acc[id]), 5, 95);
  return { personality, extras };
}

/** The closest existing PULSE preset, so the archetype name and trait lean come from the real engine data. */
export function nearestPreset(personality: Record<SliderId, number>) {
  let best = PRESETS[0], bestD = Infinity;
  for (const p of PRESETS) {
    const d = SLIDER_IDS.reduce((s, id) => s + (p.sliders[id] - personality[id]) ** 2, 0);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/** The player's PULSE profile: the engine generates traits and communication style around the assessed sliders. */
export function buildPlayerPulse(seedName: string, personality: Record<SliderId, number>): PulseProfile {
  return generateProfile({ seed: `player:${seedName}`, presetId: nearestPreset(personality).id, personality });
}

// ---------- personality summary ----------
export interface PersonalitySummary { archetype: string; headline: string; strengths: string[]; watchouts: string[] }

type Note = [text: string, kind: "good" | "watch"];
const NOTES: Record<AttrId, { hi: Note; lo: Note }> = {
  sociability: { hi: ["Easy to talk to and loves meeting people", "good"], lo: ["Slow to open up in groups", "watch"] },
  assertiveness: { hi: ["Knows what they want", "good"], lo: ["Tends to go along with others", "watch"] },
  empathy: { hi: ["Deeply considerate", "good"], lo: ["Can miss how others feel", "watch"] },
  patience: { hi: ["Patient under pressure", "good"], lo: ["Short fuse when kept waiting", "watch"] },
  confidence: { hi: ["Self-assured", "good"], lo: ["Second-guesses themselves", "watch"] },
  trust: { hi: ["Gives people the benefit of the doubt", "good"], lo: ["Slow to trust", "watch"] },
  ambition: { hi: ["Driven and goal-focused", "good"], lo: ["Content with what they have", "good"] },
  impulsiveness: { hi: ["Acts first, thinks later", "watch"], lo: ["Thinks things through", "good"] },
  riskTolerance: { hi: ["Up for adventure", "good"], lo: ["Careful and cautious", "good"] },
  humour: { hi: ["Quick to make you laugh", "good"], lo: ["Takes things very seriously", "watch"] },
  discipline: { hi: ["Organised and reliable", "good"], lo: ["Chaotic about plans", "watch"] },
  emotionalControl: { hi: ["Stays composed", "good"], lo: ["Feelings run hot", "watch"] },
  generosity: { hi: ["Generous with time and money", "good"], lo: ["Careful with money and favours", "watch"] },
  jealousy: { hi: ["Jealous streak", "watch"], lo: ["Secure and rarely jealous", "good"] },
  romanticism: { hi: ["Hopeless romantic", "good"], lo: ["Not big on grand gestures", "watch"] },
  independence: { hi: ["Needs personal space", "watch"], lo: ["Wants lots of together-time", "watch"] },
};

export function summarizePersonality(p: Record<SliderId, number>, extras: Extras): PersonalitySummary {
  const all: [AttrId, number][] = [...SLIDER_IDS.map((id) => [id, p[id]] as [AttrId, number]), ...EXTRA_IDS.map((id) => [id, extras[id]] as [AttrId, number])];
  const ranked = all.map(([id, v]) => ({ id, v, dev: Math.abs(v - 50) })).sort((a, b) => b.dev - a.dev);
  const strengths: string[] = [], watchouts: string[] = [];
  for (const r of ranked) {
    if (r.dev < 15) continue;
    const [text, kind] = r.v > 50 ? NOTES[r.id].hi : NOTES[r.id].lo;
    (kind === "good" ? strengths : watchouts).push(text);
  }
  const sliderTop = ranked.filter((r) => (SLIDER_IDS as readonly string[]).includes(r.id) && r.dev >= 10).slice(0, 2);
  const words = sliderTop.map((r) => (r.v >= 50 ? SLIDERS[r.id as SliderId].high : SLIDERS[r.id as SliderId].low).toLowerCase());
  const headline = words.length ? words.join(" and ").replace(/^./, (c) => c.toUpperCase()) : "Balanced across the board";
  return { archetype: nearestPreset(p).name, headline, strengths: strengths.slice(0, 4), watchouts: watchouts.slice(0, 4) };
}

/** Dating extras for NPCs, derived from their existing PULSE profile (never stored, so there is nothing to drift). */
export function deriveExtras(profile: PulseProfile): Extras {
  const p = profile.personality, t = (id: string) => (hasTrait(profile, id) ? 1 : 0);
  return {
    generosity: clamp(Math.round(50 + (p.empathy - 50) * 0.6 + (p.trust - 50) * 0.2 - (p.ambition - 50) * 0.15 + t("loyal") * 8 - t("opportunistic") * 15), 5, 95),
    jealousy: clamp(Math.round(45 + (50 - p.emotionalControl) * 0.4 + (50 - p.trust) * 0.3 + (50 - p.confidence) * 0.2 + t("clingy") * 15 + t("grudge_holder") * 8), 5, 95),
    romanticism: clamp(Math.round(50 + (p.empathy - 50) * 0.3 + t("flirtatious") * 8 + t("loyal") * 8 - t("independent") * 10 - t("work_focused") * 6), 5, 95),
    independence: clamp(Math.round(50 + (50 - p.sociability) * 0.25 + (p.confidence - 50) * 0.2 + t("independent") * 18 - t("clingy") * 20), 5, 95),
  };
}

// ---------- hobbies ----------
export interface Hobby { id: string; label: string; emoji: string; fit: Partial<Record<SliderId, number>>; traits?: string[] }
export const HOBBIES: Hobby[] = [
  { id: "gaming", label: "Gaming", emoji: "🎮", fit: { sociability: -0.3, discipline: -0.2 }, traits: ["homebody"] },
  { id: "gym", label: "Gym", emoji: "🏋️", fit: { discipline: 0.6, ambition: 0.3 }, traits: ["fitness_enthusiast"] },
  { id: "hiking", label: "Hiking", emoji: "🥾", fit: { riskTolerance: 0.5, patience: 0.3 }, traits: ["thrill_seeker"] },
  { id: "cooking", label: "Cooking", emoji: "🍳", fit: { empathy: 0.4, discipline: 0.3 } },
  { id: "reading", label: "Reading", emoji: "📚", fit: { sociability: -0.5, patience: 0.4 }, traits: ["shy", "perfectionist"] },
  { id: "live_music", label: "Live music", emoji: "🎸", fit: { sociability: 0.4, impulsiveness: 0.3 } },
  { id: "karaoke", label: "Karaoke", emoji: "🎤", fit: { sociability: 0.5, humour: 0.5, confidence: 0.4 }, traits: ["attention_seeker"] },
  { id: "movies", label: "Movies", emoji: "🎬", fit: { riskTolerance: -0.3 }, traits: ["homebody"] },
  { id: "photography", label: "Photography", emoji: "📸", fit: { patience: 0.4, ambition: 0.2 } },
  { id: "dancing", label: "Dancing", emoji: "💃", fit: { sociability: 0.5, confidence: 0.4, impulsiveness: 0.3 } },
  { id: "board_games", label: "Board games", emoji: "🎲", fit: { humour: 0.3, patience: 0.3, assertiveness: 0.2 }, traits: ["competitive"] },
  { id: "street_food", label: "Street food", emoji: "🍜", fit: { riskTolerance: 0.4, sociability: 0.3 } },
  { id: "art", label: "Art & drawing", emoji: "🎨", fit: { empathy: 0.3, discipline: -0.2, ambition: -0.2 } },
  { id: "coding", label: "Coding", emoji: "💻", fit: { discipline: 0.4, sociability: -0.3, ambition: 0.3 }, traits: ["work_focused"] },
  { id: "volunteering", label: "Volunteering", emoji: "🤲", fit: { empathy: 0.7, patience: 0.3 }, traits: ["loyal", "protective"] },
  { id: "rooftops", label: "Rooftop nights", emoji: "🌃", fit: { riskTolerance: 0.5, sociability: 0.4 }, traits: ["night_owl"] },
  { id: "pets", label: "Pets", emoji: "🐕", fit: { empathy: 0.6 }, traits: ["homebody"] },
  { id: "cycling", label: "Cycling", emoji: "🚴", fit: { discipline: 0.3, riskTolerance: 0.2 }, traits: ["fitness_enthusiast"] },
  { id: "thrifting", label: "Thrifting", emoji: "🧥", fit: { ambition: -0.3, humour: 0.3 } },
  { id: "comedy", label: "Stand-up comedy", emoji: "🎭", fit: { humour: 0.7, sociability: 0.3 }, traits: ["sarcastic"] },
  { id: "urbex", label: "Urban exploring", emoji: "🏙️", fit: { riskTolerance: 0.7, impulsiveness: 0.4 }, traits: ["thrill_seeker", "spontaneous"] },
  { id: "baking", label: "Baking", emoji: "🧁", fit: { patience: 0.5, discipline: 0.3 } },
  { id: "yoga", label: "Yoga", emoji: "🧘", fit: { emotionalControl: 0.6, patience: 0.4 } },
  { id: "fishing", label: "Fishing", emoji: "🎣", fit: { patience: 0.7, sociability: -0.3 } },
  { id: "hero_spotting", label: "Hero-spotting", emoji: "🦸", fit: { riskTolerance: 0.3, humour: 0.2, impulsiveness: 0.2 } },
];
export const hobbyById = (id: string) => HOBBIES.find((h) => h.id === id);
export const MIN_HOBBIES = 3;
export const MAX_HOBBIES = 6;

function pickHobbies(profile: PulseProfile, rng: () => number, n: number): string[] {
  const left = [...HOBBIES];
  const out: string[] = [];
  while (out.length < n && left.length) {
    const entries: [Hobby, number][] = left.map((h) => {
      let fit = 0;
      for (const [k, l] of Object.entries(h.fit)) fit += (l as number) * ((profile.personality[k as SliderId] - 50) / 50);
      return [h, Math.max(0.1, 1 + fit * 1.6) + (h.traits?.some((t) => hasTrait(profile, t)) ? 1 : 0)];
    });
    const h = weightedPick(entries, rng);
    out.push(h.id);
    left.splice(left.indexOf(h), 1);
  }
  return out;
}

/** Shared hobbies and a 0-1 overlap score (used by compatibility later). */
export function sharedHobbies(a: string[], b: string[]): string[] { return a.filter((h) => b.includes(h)); }

// ---------- NPCs in the dating pool ----------
export interface DatingNpc {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  attractedTo: Gender[];
  avatar: NpcAvatar;
  kind: PortraitKind;
  /** 0-100 physical attractiveness, separate from personality compatibility. */
  looks: number;
  intent: DatingIntent;
  hobbies: string[];
  bio: string;
  pulse: PulseProfile;
  extras: Extras;
  /** Stable hidden world facts. P.I. can only reveal these after an in-game investigation. */
  intel: { familyCrimeConnection: boolean; seeingSomeone: boolean; recentBreakup: boolean };
  active: boolean;
}

const FIRST_F = ["Maya", "Chloe", "Imani", "Sofia", "Priya", "Hana", "Lucia", "Zoe", "Amara", "Nina", "Tessa", "Rosa", "Keiko", "Dalia", "Freya", "Mina", "Gabriela", "Ivy", "Noor", "Camille", "Delphine", "Yara", "Bianca", "Esme", "Talia"];
const FIRST_M = ["Marcus", "Leo", "Kofi", "Diego", "Arjun", "Theo", "Rafael", "Jin", "Omar", "Felix", "Dante", "Cal", "Mateo", "Idris", "Hugo", "Ravi", "Soren", "Tobias", "Jamal", "Nico", "Anders", "Zane", "Elias", "Bruno", "Kai"];
const LAST = ["Okafor", "Lindqvist", "Moreau", "Tanaka", "Reyes", "Novak", "Haddad", "Brennan", "Castillo", "Duarte", "Eze", "Fontaine", "Grover", "Hassan", "Ibarra", "Joshi", "Kowalski", "Lambert", "Mbeki", "Nakamura", "Ortega", "Petrov", "Quigley", "Rahman", "Sato", "Thorne", "Underhill", "Vasquez", "Whitlock", "Yilmaz", "Zielinski", "Abara", "Beaumont", "Cortez", "Dunmore"];

const OPENERS: Record<string, string[]> = {
  warm: ["Big heart, bigger sofa.", "Will absolutely remember your coffee order."],
  shy: ["Hi. This is harder than it looks.", "Better in person. Eventually."],
  sarcastic: ["My therapist says I'm \"a lot\". She says it fondly.", "Emotionally available, in theory."],
  blunt: ["Not here to play games. Well, board games, yes.", "I say what I mean. Politely, mostly."],
  playful: ["Professional chaos goblin, amateur chef.", "Fun fact: I laugh at my own jokes first."],
  formal: ["Punctual. Employed. Surprisingly fun.", "I own a label maker and I'm not ashamed."],
  lazy: ["Will gladly cancel plans to stay in. Will not cancel on you. Probably.", "Nap enthusiast with a weekend social life."],
  neutral: ["Just a regular Hyperton citizen.", "Dependable, low-drama, decent at parallel parking."],
};
const HOBBY_LINES = ["Into {list}.", "Find me doing {list}.", "Weekends: {list}."];
const INTENT_LINES: Record<DatingIntent, string[]> = {
  love: ["Looking for something real.", "Here for love, the slow, silly, wonderful kind."],
  friendship: ["Here for friends, not romance.", "New friends only. Bring snacks."],
  casual: ["Keeping it light and fun.", "Dating casually. No pressure, no essays."],
  one_night: ["Here for a good time, not a long time.", "Tonight's plans only."],
};

function formatList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function pickIntent(profile: PulseProfile, age: number, rng: () => number): DatingIntent {
  const p = profile.personality;
  const w = (n: number) => Math.max(2, n);
  return weightedPick<DatingIntent>([
    ["love", w(22 + (p.empathy - 50) * 0.4 + (p.discipline - 50) * 0.3 + (p.trust - 50) * 0.2 + (age - 30) * 0.6)],
    ["friendship", w(11 + (50 - p.confidence) * 0.2 + (p.empathy - 50) * 0.1)],
    ["casual", w(22 + (p.riskTolerance - 50) * 0.3 + (p.sociability - 50) * 0.2 + (p.humour - 50) * 0.1 - (age - 30) * 0.2)],
    ["one_night", w(6 + (p.impulsiveness - 50) * 0.3 + (p.riskTolerance - 50) * 0.25 - (p.empathy - 50) * 0.2 - (p.discipline - 50) * 0.2 - (age - 28) * 0.3)],
  ], rng);
}

function writeBio(profile: PulseProfile, hobbies: string[], intent: DatingIntent, rng: () => number): string {
  const scores = toneScores(profile, 50);
  const tone = (Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0]) as string;
  const pick = <T,>(a: T[]) => a[Math.floor(rng() * a.length)];
  const list = formatList(hobbies.slice(0, 3).map((h) => (hobbyById(h)?.label ?? h).toLowerCase()));
  return [pick(OPENERS[tone] ?? OPENERS.neutral), pick(HOBBY_LINES).replace("{list}", list), pick(INTENT_LINES[intent])].join(" ");
}

/** About 80% straight, 8% gay, 12% bisexual. Only bisexual residents are open to a nonbinary player. */
function attractedToFor(gender: Gender, rng: () => number): Gender[] {
  const other: Gender = gender === "woman" ? "man" : "woman";
  const r = rng();
  if (r < 0.8) return [other];
  if (r < 0.88) return [gender];
  return ["woman", "man", "nonbinary"];
}

function assemble(id: string, seed: string, rng: () => number, base: { name: string; gender: Gender; avatar: NpcAvatar; kind: PortraitKind }): DatingNpc {
  const age = 19 + Math.floor(((rng() + rng()) / 2) * 30);
  const pulse = generateProfile({ seed });
  const hobbies = pickHobbies(pulse, rng, 3 + Math.floor(rng() * 3));
  const intent = pickIntent(pulse, age, rng);
  return {
    id, name: base.name, age, gender: base.gender, attractedTo: attractedToFor(base.gender, rng), avatar: base.avatar, kind: base.kind,
    looks: clamp(Math.round(50 + gauss(rng) * 18), 12, 96), intent, hobbies, bio: writeBio(pulse, hobbies, intent, rng), pulse, extras: deriveExtras(pulse),
    intel: { familyCrimeConnection: rng() < 0.06, seeingSomeone: rng() < 0.12, recentBreakup: rng() < 0.18 }, active: true,
  };
}

/** A randomly generated PULSE user: always a woman or a man, with a PULSE personality. Same seed and index give the same person. */
export function generateCitizen(poolSeed: string, index: number): DatingNpc {
  const id = `date:${index}`;
  const rng = makeRng(`${poolSeed}|citizen|${index}`);
  const gender: Gender = rng() < 0.5 ? "woman" : "man";
  const firsts = gender === "woman" ? FIRST_F : FIRST_M;
  const name = `${firsts[Math.floor(rng() * firsts.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`;
  // "woman" and "man" portraits get their own look (hair, features) in AdventurerPortrait.
  const kind: PortraitKind = gender === "woman" ? "woman" : "man";
  return assemble(id, `${poolSeed}|${id}`, rng, { name, gender, kind, avatar: { style: "adventurer", seed: `date-${poolSeed}-${index}`, version: 1 } });
}

/** A generated resident with any changes they have made to themselves (new intention, closed account) applied. */
export function citizenAt(d: DatingState, index: number): DatingNpc {
  const n = generateCitizen(d.poolSeed, index);
  const o = d.npcs[n.id];
  return o ? { ...n, intent: o.intent ?? n.intent, active: o.active ?? n.active } : n;
}

/** The person behind a stored id like "date:12", or null for an id this app doesn't know. */
export function npcFromId(d: DatingState, id: string): DatingNpc | null {
  const m = /^date:(\d+)$/.exec(id);
  return m ? citizenAt(d, Number(m[1])) : null;
}

const isEligible = (n: DatingNpc, interest: Interest) => n.active && n.age >= 18 && interestAccepts(interest, n.gender);

// ---------- the daily deck ----------
/** Swipes allowed per game day. The day number comes from Hyperton's own clock, not a separate one. */
export const DAILY_SWIPES = 20;

export const swipesLeft = (d: DatingState | undefined, day: number) => Math.max(0, DAILY_SWIPES - (d && d.swipes.day === day ? d.swipes.used : 0));

/**
 * The next people in the deck. The deck is an endless stream of randomly generated residents; the player's
 * interest filter skips people they asked not to see. Nothing is precomputed or stored beyond a cursor.
 */
export function peekDeck(d: DatingState, interest: Interest, count: number): DatingNpc[] {
  const out: DatingNpc[] = [];
  for (let i = d.cursor, guard = 0; out.length < count && guard < 300; i++, guard++) {
    const n = citizenAt(d, i);
    if (isEligible(n, interest)) out.push(n);
  }
  return out;
}

/** Swipe the top card. Costs no game time, but each game day allows DAILY_SWIPES. */
export function swipeDeck(prev: GameState, dir: "like" | "pass"): GameState {
  const d = prev.pulseDating;
  if (!d?.profile || swipesLeft(d, prev.day) <= 0) return prev;
  const top = peekDeck(d, d.profile.interestedIn, 1)[0];
  if (!top) return prev;
  const used = (d.swipes.day === prev.day ? d.swipes.used : 0) + 1;
  return {
    ...prev,
    pulseDating: {
      ...d,
      cursor: Number(top.id.slice(5)) + 1,
      swipes: { day: prev.day, used },
      liked: dir === "like" ? [...d.liked, { id: top.id, day: prev.day }] : d.liked,
      passed: dir === "pass" ? [...d.passed, top.id].slice(-300) : d.passed,
    },
  };
}

// ---------- compatibility (personality, hobbies, intention) vs attraction (looks) ----------
export interface Compatibility { percent: number; personality: number; hobbies: number; intent: number; shared: string[]; note: string }

// How each PULSE attribute pairs up. "similar": closer is better. "complement": the two should balance around 100.
// "mutual": higher on both is better. "low": lower on both is better. Not every pair wants identical sliders.
const PAIRING: [AttrId, "similar" | "complement" | "mutual" | "low", number][] = [
  ["sociability", "similar", 1], ["humour", "similar", 1], ["riskTolerance", "similar", 1], ["ambition", "similar", 0.8], ["discipline", "similar", 0.8], ["impulsiveness", "similar", 0.8],
  ["assertiveness", "complement", 1], ["independence", "complement", 0.8],
  ["empathy", "mutual", 1.2], ["patience", "mutual", 1], ["emotionalControl", "mutual", 1], ["trust", "mutual", 0.8], ["confidence", "mutual", 0.6], ["generosity", "mutual", 0.5],
  ["romanticism", "similar", 0.8], ["jealousy", "low", 1],
];

/** 0-1 personality fit. Complementary pairs can score as high as matching ones. */
export function personalityFit(a: Record<AttrId, number>, b: Record<AttrId, number>): number {
  let sum = 0, weight = 0;
  for (const [id, mode, w] of PAIRING) {
    const x = a[id], y = b[id];
    const s = mode === "similar" ? 1 - Math.abs(x - y) / 100 : mode === "complement" ? 1 - Math.abs(x + y - 100) / 100 : mode === "mutual" ? (x + y) / 200 : 1 - (x + y) / 200;
    sum += clamp(s, 0, 1) * w;
    weight += w;
  }
  return sum / weight;
}

const attrsOf = (p: Record<SliderId, number>, e: Extras) => ({ ...p, ...e }) as Record<AttrId, number>;

export function compatibility(profile: DatingProfile, npc: DatingNpc): Compatibility {
  const personality = personalityFit(attrsOf(profile.personality, profile.extras), attrsOf(npc.pulse.personality, npc.extras));
  const shared = sharedHobbies(profile.hobbies, npc.hobbies);
  const hobbies = clamp(shared.length / 3, 0, 1);
  const intent = INTENT_FIT[profile.intent][npc.intent];
  const raw = 0.55 * personality + 0.2 * hobbies + 0.25 * intent;
  const percent = Math.round(clamp((raw - 0.2) / 0.55, 0.04, 0.99) * 100);
  const a = profile.personality.assertiveness, b = npc.pulse.personality.assertiveness;
  const note = intent < 0.3 ? `You want different things: ${INTENT_INFO[profile.intent].label.toLowerCase()} vs ${INTENT_INFO[npc.intent].label.toLowerCase()}.`
    : Math.abs(a - b) > 45 && personality > 0.55 ? "Opposites in the right ways. Their energy balances yours."
    : shared.length >= 2 ? `You share ${shared.length} interests.`
    : personality > 0.68 ? "Your personalities fit well."
    : personality < 0.5 ? "Different wiring. Could be exciting, could be exhausting."
    : "Worth a swipe.";
  return { percent, personality, hobbies, intent, shared, note };
}

/**
 * How physically drawn this person is to the player (0-100). Independent of compatibility: it comes from the
 * player's looks stat, the person's own standards and who they are attracted to, never from personality.
 */
export function attraction(npc: DatingNpc, playerLooks: number, playerGender: Gender, playerKey: string): number {
  if (playerGender !== "unspecified" && !npc.attractedTo.includes(playerGender)) return 0;
  const rng = makeRng(`attr|${npc.id}|${playerKey}`);
  return clamp(Math.round(playerLooks + gauss(rng) * 10 - (npc.looks - 50) * 0.25), 0, 100);
}
// ---------- persistent state ----------
export interface DatingProfile {
  displayName: string;
  bio: string;
  hobbies: string[];
  intent: DatingIntent;
  interestedIn: Interest;
  answers: Answers;
  personality: Record<SliderId, number>;
  extras: Extras;
  createdDay: number;
}
export interface NpcOverride { intent?: DatingIntent; active?: boolean }
export interface DatingState {
  /** Optional social layer; absent in legacy saves and hydrated by the game engine. */
  social?: { matches: string[]; chats: Record<string, unknown>; flags: unknown[]; reports: Record<string, unknown>; dates?: unknown[]; partner?: { npcId: string; lastUpkeepDay: number } | null; behaviourLog?: unknown[] };
  v: 1;
  /** Seeds the city's residents. Random per life, then fixed, so people never change between visits. */
  poolSeed: string;
  profile: DatingProfile | null;
  /** The player's PULSE profile, generated by the existing engine from the assessment. */
  playerPulse: PulseProfile | null;
  /** Changes NPCs make to themselves (new intentions, closing their account). Only differences are stored. */
  npcs: Record<string, NpcOverride>;
  /** Index of the next generated resident the deck will show. The deck is an endless stream of random people. */
  cursor: number;
  /** Swipes used on game day `day`. Starts over when the game day changes. */
  swipes: { day: number; used: number };
  /** People the player liked, and on which game day. */
  liked: { id: string; day: number }[];
  /** People the player passed on (most recent 300). */
  passed: string[];
}

export const createDating = (): DatingState => ({ v: 1, poolSeed: newNpcAvatar().seed, profile: null, playerPulse: null, npcs: {}, cursor: 0, swipes: { day: 0, used: 0 }, liked: [], passed: [] });

const isIntent = (v: unknown): v is DatingIntent => typeof v === "string" && (INTENT_ORDER as string[]).includes(v);
const isInterest = (v: unknown): v is Interest => v === "women" || v === "men" || v === "everyone";
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : fallback);

function sanitizeAnswers(raw: unknown): Answers {
  const out: Answers = {};
  if (!raw || typeof raw !== "object") return out;
  for (const q of ASSESSMENT) {
    const v = (raw as Record<string, unknown>)[q.id];
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < q.options.length) out[q.id] = v;
  }
  return out;
}
const sanitizeHobbies = (raw: unknown): string[] => (Array.isArray(raw) ? Array.from(new Set(raw.filter((h): h is string => typeof h === "string" && !!hobbyById(h)))).slice(0, MAX_HOBBIES) : []);

function validPulse(raw: unknown): raw is PulseProfile {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Partial<PulseProfile>;
  return typeof r.presetId === "string" && !!r.personality && SLIDER_IDS.every((id) => typeof r.personality![id] === "number") && Array.isArray(r.traits) && r.traits.every((t) => typeof t === "string" && !!TRAITS[t]) && !!r.communication && COMM_IDS.every((id) => typeof r.communication![id] === "number");
}

/** Repairs whatever a save holds so the rest of the module can trust its shape. Absent on older saves. */
export function sanitizeDating(raw: unknown): DatingState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<DatingState>;
  const base = createDating();
  const npcs: Record<string, NpcOverride> = {};
  if (r.npcs && typeof r.npcs === "object") {
    for (const [k, v] of Object.entries(r.npcs)) {
      if (!v || typeof v !== "object") continue;
      const o: NpcOverride = {};
      if (isIntent((v as NpcOverride).intent)) o.intent = (v as NpcOverride).intent;
      if (typeof (v as NpcOverride).active === "boolean") o.active = (v as NpcOverride).active;
      npcs[k] = o;
    }
  }
  let profile: DatingProfile | null = null;
  const p = r.profile as Partial<DatingProfile> | null | undefined;
  if (p && typeof p === "object") {
    const answers = sanitizeAnswers(p.answers);
    const scored = scoreAssessment(answers);
    profile = {
      displayName: typeof p.displayName === "string" && p.displayName.trim() ? p.displayName.trim().slice(0, 30) : "Player",
      bio: typeof p.bio === "string" ? p.bio.slice(0, 200) : "",
      hobbies: sanitizeHobbies(p.hobbies),
      intent: isIntent(p.intent) ? p.intent : "love",
      interestedIn: isInterest(p.interestedIn) ? p.interestedIn : "everyone",
      answers,
      personality: SLIDER_IDS.reduce((o, id) => ({ ...o, [id]: num(p.personality?.[id], scored.personality[id]) }), {} as Record<SliderId, number>),
      extras: EXTRA_IDS.reduce((o, id) => ({ ...o, [id]: num(p.extras?.[id], scored.extras[id]) }), {} as Extras),
      createdDay: typeof p.createdDay === "number" && Number.isFinite(p.createdDay) ? Math.max(1, Math.floor(p.createdDay)) : 1,
    };
  }
  const pulse = validPulse(r.playerPulse) ? { ...r.playerPulse, version: PROFILE_VERSION } : profile ? buildPlayerPulse(profile.displayName, profile.personality) : null;
  const wholeNum = (v: unknown, min: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min);
  const sw = r.swipes as Partial<DatingState["swipes"]> | undefined;
  const liked = Array.isArray(r.liked)
    ? r.liked.filter((l): l is { id: string; day: number } => !!l && typeof l.id === "string" && /^date:\d+$/.test(l.id)).map((l) => ({ id: l.id, day: wholeNum(l.day, 1) }))
    : [];
  const passed = Array.isArray(r.passed) ? r.passed.filter((id): id is string => typeof id === "string" && /^date:\d+$/.test(id)).slice(-300) : [];
  return {
    v: 1, poolSeed: typeof r.poolSeed === "string" && r.poolSeed ? r.poolSeed : base.poolSeed, profile, playerPulse: profile ? pulse : null, npcs,
    cursor: wholeNum(r.cursor, 0), swipes: { day: wholeNum(sw?.day, 0), used: Math.min(DAILY_SWIPES, wholeNum(sw?.used, 0)) }, liked, passed,
  };
}

// ---------- actions on the game state (pure: no time, energy or money) ----------
export interface ProfileInput { displayName: string; bio: string; hobbies: string[]; intent: DatingIntent; interestedIn: Interest }

export function validateProfileInput(input: ProfileInput): string | null {
  if (!input.displayName.trim()) return "Pick a display name.";
  if (input.displayName.trim().length > 30) return "Display names max out at 30 characters.";
  if (input.bio.length > 200) return "Keep the bio under 200 characters.";
  if (input.hobbies.length < MIN_HOBBIES) return `Pick at least ${MIN_HOBBIES} hobbies.`;
  if (input.hobbies.length > MAX_HOBBIES) return `Pick at most ${MAX_HOBBIES} hobbies.`;
  return null;
}

/** Create the account. The assessment must be complete. The player's age and avatar come from the character. */
export function joinPulse(prev: GameState, input: ProfileInput, answers: Answers): GameState {
  if (validateProfileInput(input) || !isComplete(answers) || prev.pulseDating?.profile) return prev;
  const base = prev.pulseDating ?? createDating();
  const { personality, extras } = scoreAssessment(answers);
  const profile: DatingProfile = {
    displayName: input.displayName.trim(), bio: input.bio.trim(), hobbies: sanitizeHobbies(input.hobbies), intent: input.intent, interestedIn: input.interestedIn,
    answers: { ...answers }, personality, extras, createdDay: prev.day,
  };
  return { ...prev, pulseDating: { ...base, profile, playerPulse: buildPlayerPulse(prev.name, personality) } };
}

/** Edit the visible profile. The assessed personality stays as it was. */
export function updatePulseProfile(prev: GameState, input: ProfileInput): GameState {
  const d = prev.pulseDating;
  if (!d?.profile || validateProfileInput(input)) return prev;
  return { ...prev, pulseDating: { ...d, profile: { ...d.profile, displayName: input.displayName.trim(), bio: input.bio.trim(), hobbies: sanitizeHobbies(input.hobbies), intent: input.intent, interestedIn: input.interestedIn } } };
}
