// Hype: the in-game texting app, driven by PULSE (personality, emotion, tone-based replies).
//
// Rules of the road:
//  * Texting costs NO time, energy or hunger. Everything here is a pure state update; nothing calls advanceTime.
//  * Replies are either instant or arrive a few game hours later. Delayed replies live in `hype.pending` and are
//    delivered by `tickHype`, which gameEngine.advanceTime calls whenever the player's actions move the clock.
//  * NPCs also text on their own: about the news, and to check in on a player who has gone quiet.
//  * All randomness is seeded (contact + day + situation), so re-sending the same text the same day can't re-roll.
//
// Only TYPE imports from gameEngine, so this module can be imported by gameEngine without a cycle.
import type { GameState } from "./gameEngine";
import { npcFromId } from "./pulseDating";
import { noteContact } from "./relationshipDecay";
import { LOCAL_NPCS } from "./npcRoster";
import { playerNewsAction, wordGetsAround } from "./pulseReactions";
import { ACTIVITIES, TONES } from "./pulseData";
import type { Tone } from "./pulseData";
import { generateProfile, hasTrait, makeRng, respond, toneScores, weightedPick } from "./pulseEngine";
import type { PulseProfile } from "./pulseEngine";
import { absence, behaviourModifiers, createEmotionState, moodOf, stimulate, toneBias } from "./pulseEmotions";
import type { EmotionState } from "./pulseEmotions";

// ---------- types ----------
export interface HypeMessage {
  id: string;
  from: "me" | "them";
  text: string;
  /** Absolute game hour: (day - 1) * 24 + hour. */
  at: number;
  kind?: "text" | "news" | "initiated";
  articleId?: string;
}
export interface HypeThread {
  key: string;
  messages: HypeMessage[];
  unread: number;
  lastAt: number;
  /** How many times each intent was sent on `day`, used for the "stop spamming me" gate. */
  intents: Record<string, { day: number; n: number }>;
  lastNews?: { articleId: string; at: number };
  /** NPC-started messages the player has not answered. Two in a row and the NPC goes quiet. */
  unanswered: number;
  /** Relationship gained through texting today (capped, so texting can't be farmed). */
  gain: { day: number; amount: number };
}
export interface HypePending {
  id: string;
  key: string;
  dueAt: number;
  text: string;
  kind: "text" | "news" | "initiated";
  articleId?: string;
}
export interface HypeState {
  v: 1;
  threads: Record<string, HypeThread>;
  pending: HypePending[];
  seq: number;
  seenArticles: string[];
  emotions: Record<string, EmotionState>;
  seenSpecial: string[];
  seeded: boolean;
  lastDay: number;
  initiated: { day: number; n: number };
  newsSent: { day: number; n: number };
}
export interface HypeContact {
  key: string;
  display: string;
  group: "family" | "friend" | "work" | "local";
  family: boolean;
  relation: string;
  presetId?: string;
  /** PULSE contacts retain the exact personality profile they had while dating. */
  pulseProfile?: PulseProfile;
}

const MAX_MESSAGES = 150;
const DAILY_GAIN_CAP = 4;
const MAX_INITIATED_PER_DAY = 2;
const MAX_NEWS_PER_DAY = 3;

export const nowOf = (s: { day: number; hour: number }) => (s.day - 1) * 24 + s.hour;
const dayOfAbs = (abs: number) => Math.floor(abs / 24) + 1;
const hourOfAbs = (abs: number) => ((abs % 24) + 24) % 24;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

export function createHype(): HypeState {
  return { v: 1, threads: {}, pending: [], seq: 1, seenArticles: [], emotions: {}, seenSpecial: [], seeded: false, lastDay: 0, initiated: { day: 0, n: 0 }, newsSent: { day: 0, n: 0 } };
}
const cloneHype = (h: HypeState): HypeState => JSON.parse(JSON.stringify(h)) as HypeState;

/** Repairs whatever is stored in a save so the rest of the module can trust its shape. */
export function sanitizeHype(raw: unknown): HypeState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<HypeState>;
  const base = createHype();
  const threads: Record<string, HypeThread> = {};
  for (const [key, t] of Object.entries(r.threads || {})) {
    if (!t || typeof t !== "object" || !Array.isArray(t.messages)) continue;
    threads[key] = {
      key,
      messages: t.messages.filter((m) => m && typeof m.id === "string" && typeof m.text === "string" && Number.isFinite(m.at) && (m.from === "me" || m.from === "them")).slice(-MAX_MESSAGES),
      unread: Math.max(0, Math.floor(Number(t.unread) || 0)),
      lastAt: Number.isFinite(t.lastAt) ? t.lastAt : 0,
      intents: t.intents && typeof t.intents === "object" ? t.intents : {},
      lastNews: t.lastNews && typeof t.lastNews.articleId === "string" ? t.lastNews : undefined,
      unanswered: Math.max(0, Math.floor(Number(t.unanswered) || 0)),
      gain: t.gain && Number.isFinite(t.gain.day) && Number.isFinite(t.gain.amount) ? t.gain : { day: 0, amount: 0 },
    };
  }
  return {
    ...base,
    threads,
    pending: Array.isArray(r.pending) ? r.pending.filter((p) => p && typeof p.key === "string" && typeof p.text === "string" && Number.isFinite(p.dueAt)) : [],
    seq: Math.max(1, Math.floor(Number(r.seq) || 1)),
    seenArticles: Array.isArray(r.seenArticles) ? r.seenArticles.filter((x) => typeof x === "string").slice(-400) : [],
    emotions: r.emotions && typeof r.emotions === "object" ? r.emotions : {},
    seenSpecial: Array.isArray(r.seenSpecial) ? r.seenSpecial.filter((x) => typeof x === "string") : [],
    seeded: !!r.seeded,
    lastDay: Math.max(0, Math.floor(Number(r.lastDay) || 0)),
    initiated: r.initiated && Number.isFinite(r.initiated.day) ? r.initiated : base.initiated,
    newsSent: r.newsSent && Number.isFinite(r.newsSent.day) ? r.newsSent : base.newsSent,
  };
}

// ---------- contacts ----------
const keyFor = (family: boolean, name: string) => `${family ? "family" : "friend"}:${name.trim().toLocaleLowerCase()}`;

/** Everyone who can text the player. Keys match helpers/relationships.buildContacts, so portraits and scores line up. */
export function hypeContacts(s: GameState): HypeContact[] {
  const out: HypeContact[] = [];
  const roles: Record<string, [string, string]> = { Mom: ["Mom", "Mother"], Dad: ["Dad", "Father"], Grandma: ["Grandma", "Grandmother"], Grandpa: ["Grandpa", "Grandfather"], "Your guardian": ["Guardian", "Guardian"] };
  for (const line of s.lore?.parents ?? []) {
    const m = line.match(/^(Mom|Dad|Grandma|Grandpa|Your guardian)\s+(.*)$/);
    const [display, relation] = m ? roles[m[1]] : [line, "Parent"];
    out.push({ key: keyFor(true, line), display, group: "family", family: true, relation });
  }
  for (const sib of s.lore?.siblings ?? []) {
    const rel = String(sib.relation || "sibling");
    out.push({ key: keyFor(true, sib.name), display: sib.name, group: "family", family: true, relation: rel[0].toUpperCase() + rel.slice(1) });
  }
  const partner = s.pulseDating?.social?.partner?.npcId ? npcFromId(s.pulseDating, s.pulseDating.social.partner.npcId) : null;
  const pulsePeople = (s.pulseDating?.social?.matches ?? []).map((id) => s.pulseDating ? npcFromId(s.pulseDating, id) : null).filter((n): n is NonNullable<typeof n> => !!n);
  for (const f of s.friends ?? []) {
    const pulsePerson = pulsePeople.find((n) => n.name === f.name);
    out.push({ key: keyFor(false, f.name), display: f.name, group: "friend", family: false, relation: partner?.name === f.name ? "Partner" : "Friend", pulseProfile: pulsePerson?.pulse });
  }
  // Coworkers and the boss are only in your phone once you're actually friends (or more).
  // Jobber is never textable: you see him at his office.
  const emp = s.employment;
  if (emp) {
    for (const p of [emp.boss, ...(emp.colleagues ?? [])].filter(Boolean)) {
      const key = `workplace:${emp.id}:${p.id}`;
      if (!coworkerIsFriend(s, key)) continue;
      out.push({ key, display: p.name, group: "work", family: false, relation: p.role === "boss" ? "Your manager" : "Coworker", presetId: p.role === "boss" ? "stoic_professional" : undefined });
    }
  }
  return out;
}

/** Relationship score at which a coworker counts as a friend and swaps numbers with you. */
export const COWORKER_FRIEND_SCORE = 70;
const CLOSE_STAGES = new Set(["dating", "exclusive", "engaged", "married", "fling"]);
/** A coworker is in your phone once you're friends (score 70+) or seeing each other. Read from the save directly to keep imports one-way. */
export function coworkerIsFriend(s: GameState, key: string): boolean {
  const score = s.relationshipScores?.[key];
  if (typeof score === "number" && score >= COWORKER_FRIEND_SCORE) return true;
  const stage = s.romance?.bonds?.find((b) => b.key === key)?.stage;
  return !!stage && CLOSE_STAGES.has(stage);
}

const profileCache = new Map<string, PulseProfile>();
export function profileOf(c: HypeContact): PulseProfile {
  if (c.pulseProfile) return c.pulseProfile;
  const hit = profileCache.get(c.key);
  if (hit) return hit;
  const p = generateProfile({ seed: c.key, presetId: c.presetId });
  profileCache.set(c.key, p);
  return p;
}

export function relationshipOf(s: GameState, c: HypeContact): number {
  const stored = s.relationshipScores[c.key];
  if (typeof stored === "number") return clamp(stored);
  if (c.group === "work") return 50;
  if (c.group === "local") return LOCAL_NPCS.find((n) => `local:${n.id}` === c.key)?.defaultScore ?? 50;
  if (c.family) return 55;
  const friend = s.friends.find((f) => keyFor(false, f.name) === c.key);
  return Math.min(100, (friend?.bond ?? 1) * 15);
}

// ---------- availability ----------
type Availability = "free" | "working" | "busy" | "sleeping";
const wakeHour = (p: PulseProfile) => (hasTrait(p, "night_owl") ? 10 : 7);

export function availabilityAt(abs: number, c: HypeContact, p: PulseProfile): Availability {
  const h = hourOfAbs(abs);
  const owl = hasTrait(p, "night_owl");
  if (owl ? h >= 3 && h < 10 : h >= 23 || h < 7) return "sleeping";
  if (c.group === "work" && h >= 9 && h < 17) return "working";
  if (c.group === "friend" && h >= 9 && h < 13 && !hasTrait(p, "homebody") && p.personality.discipline > 70) return "busy";
  return "free";
}

/** The next time (absolute game hour) this person is awake, a little after they wake up. */
export function nextWake(abs: number, p: PulseProfile, rng: () => number): number {
  const wake = wakeHour(p);
  let t = Math.floor(abs / 24) * 24 + wake;
  if (t <= abs) t += 24;
  return t + Math.floor(rng() * 4) / 2; // 0-1.5h after waking
}

// ---------- text parsing ----------
export interface ParsedText { intent: string | null; activity: string | null; slot: string | null; size: "small" | "medium" | "large"; aboutNews: boolean }

const ACTIVITY_WORDS: [RegExp, string][] = [
  [/coffee|cafe|latte/, "coffee"], [/movie|film|cinema/, "movie"], [/gym|workout|lift/, "gym"], [/hike|trail/, "hike"],
  [/party|club|drinks/, "party"], [/dinner|lunch|eat|food|restaurant/, "dinner"], [/game|gaming|play/, "gaming"],
  [/rooftop|roof/, "rooftop"], [/spar|fight/, "sparring"], [/patrol|ride along/, "patrol_ride"], [/walk|stroll/, "walk"],
];
const SLOT_WORDS: [RegExp, string][] = [
  [/later today|this afternoon|in a bit|soon/, "later_today"], [/tonight|this evening/, "tonight"], [/tomorrow/, "tomorrow"],
  [/weekend|saturday|sunday/, "weekend"], [/next week/, "next_week"],
];
const NEWS_RE = /news|crazy|wild|scary|scared|safe|sentinel|wraith|hero|saw that|did you see|heard|insane|unreal|headline/;

export function parseText(raw: string): ParsedText {
  const t = raw.toLowerCase();
  const activity = ACTIVITY_WORDS.find(([re]) => re.test(t))?.[1] ?? null;
  const slot = SLOT_WORDS.find(([re]) => re.test(t))?.[1] ?? null;
  const size: ParsedText["size"] = /huge|really big|big favou?r|important|large/.test(t) ? "large" : /quick|tiny|small|second/.test(t) ? "small" : "medium";
  const invite = /wanna|want to|let'?s|come (over|along|with)|join|meet|hang( out)?|catch up|are you free|you free|free (today|tonight|tomorrow|later)/.test(t);
  let intent: string | null = null;
  if (/sorry|apolog|my bad|forgive me|i owe you/.test(t)) intent = "apologise";
  else if (/favou?r|help me|can you help|need a hand|borrow|lend me|could you (do|get|bring)/.test(t)) intent = "favour";
  else if (/advice|what would you do|what should i|your take|your opinion|thoughts on/.test(t)) intent = "ask_advice";
  else if (invite || (activity && /\?/.test(t))) intent = "hangout";
  else if (/awesome|amazing|you'?re great|love (you|your|how)|admire|proud of you|look(ing)? (good|sharp|great|nice)|so kind|thank/.test(t)) intent = "compliment";
  else if (/nice try|real smooth|bold move|champ|lost a bet|clown|rookie|lol you|loser/.test(t)) intent = "tease";
  else if (/how (are|r) (you|u)|how have you|how'?s it going|you (ok|okay|alright)|checking in|anything new|how'?s life|how you doing/.test(t)) intent = "check_in";
  else if (/^\s*(hi|hey|hello|yo|sup|heyy+|hiya|good (morning|evening|afternoon))\b/.test(t) || /what'?s up/.test(t)) intent = "greet";
  return { intent, activity, slot, size, aboutNews: NEWS_RE.test(t) };
}

// ---------- tone-flavoured lines that the shared PULSE library does not cover ----------
type ToneLines = Record<Tone, string[]>;
const CHATTER: ToneLines = {
  warm: ["Ha, I hear you!", "Aw, that's nice to hear.", "Tell me more!"],
  shy: ["Oh... okay.", "Um, yeah."],
  sarcastic: ["Fascinating. Truly.", "Wow. Okay then."],
  blunt: ["Okay.", "Noted."],
  playful: ["Ha! Classic.", "Lol okay!"],
  formal: ["I see. Thank you for letting me know.", "Understood."],
  lazy: ["Mm. Cool.", "Yeah, okay."],
  neutral: ["Okay.", "Got it.", "Sure."],
};
const NEWS_REPLY: ToneLines = {
  warm: ["I know, it's scary. Let's both be careful.", "Right? Hyperton keeps us on our toes."],
  shy: ["I know... it worries me a bit.", "Um, yeah. I read it twice."],
  sarcastic: ["Shocking, I know. Another day in paradise.", "Well, at least it's never boring."],
  blunt: ["Yeah. Stay alert.", "It is what it is. Be careful."],
  playful: ["Right?! This city is unreal!", "Wild times! Sentinel better be on it."],
  formal: ["Indeed. One hopes the authorities are on it.", "It is concerning. Do take care."],
  lazy: ["Yeah. Ugh. I'm staying in.", "Mhm. Not leaving the couch."],
  neutral: ["Yeah, I saw. Crazy.", "I know. Hard to believe."],
};
const NEWS_OPENER: ToneLines = {
  warm: ["Did you see this? ", "Thought of you when I saw this: ", "Hey, have you seen the news? "],
  shy: ["Um... did you see this? ", "Sorry to bug you, but have you seen this? "],
  sarcastic: ["Oh good, more news: ", "Well, that's just great: ", "Cool, cool, nothing alarming here: "],
  blunt: ["Read this: ", "News. ", "You should know this: "],
  playful: ["Okay this is WILD: ", "Breaking news, apparently: ", "Have you seen this?! "],
  formal: ["In case you missed it: ", "I thought you might want to see this: "],
  lazy: ["Saw this from the couch: ", "Not moving, but: "],
  neutral: ["Saw this: ", "Did you see this? ", "News: "],
};
const NEWS_CLOSER_SAFETY: ToneLines = {
  warm: [" Stay safe out there."], shy: [" It's kind of scary..."], sarcastic: [" Love that for us."], blunt: [" Be careful."],
  playful: [" Hyperton never gets boring!"], formal: [" Please take care."], lazy: [" Anyway. Lock your door."], neutral: [" Crazy times."],
};
const NEWS_CLOSER_GENERAL: ToneLines = {
  warm: [" Thought you'd want to know!"], shy: [" Just thought you should know."], sarcastic: [" Riveting stuff."], blunt: [""],
  playful: [" Wild, right?"], formal: [" Thought it might interest you."], lazy: [" Anyway."], neutral: [""],
};
const INIT_CHECKIN: ToneLines = {
  warm: ["Hey! Haven't heard from you in a bit. How are things?"], shy: ["Um, hi... just wondering how you're doing."],
  sarcastic: ["Oh, so we're not talking anymore? Cool."], blunt: ["You've gone quiet. Everything okay?"],
  playful: ["Hellooo? Are you alive out there?"], formal: ["I hope you're well. It has been a while."],
  lazy: ["Hey. Was thinking about texting you. Done."], neutral: ["Hey, how's it going?"],
};
const INIT_MISS: ToneLines = {
  warm: ["I miss you! Come see me soon?"], shy: ["I... kind of miss talking to you."],
  sarcastic: ["I'd say I don't miss you, but I'm texting, so."], blunt: ["It's been too long. Come by."],
  playful: ["Missing my favourite person. That's you. Obviously."], formal: ["It has been quite a while. I would love to see you."],
  lazy: ["Come over. Or text. Whatever's easier. I miss you."], neutral: ["Haven't seen you in ages. Let's catch up."],
};
const WELCOME: ToneLines = {
  warm: ["Hey you! Text me whenever you like. I'm always happy to hear from you."], shy: ["Um, hi. I got a new app for texting. So... hi."],
  sarcastic: ["So apparently we're texting now. Try not to overdo it."], blunt: ["I'm on Hype now. Text me if you need something."],
  playful: ["Hype is live!! Text me, I'm bored already."], formal: ["I have joined Hype. Do feel free to message me."],
  lazy: ["Got this app. Text me. Or don't. Fine either way."], neutral: ["Hey, I'm on Hype now. Text me anytime."],
};

function pickTone(profile: PulseProfile, rel: number, bias: Record<string, number> | null, rng: () => number): Tone {
  const scores = toneScores(profile, rel);
  return weightedPick<Tone>(TONES.map((t) => [t, Math.pow(clamp(scores[t] + (bias?.[t] ?? 0)) / 100, 3)] as [Tone, number]), rng);
}
const pickFrom = <T,>(arr: T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)];
const withEmoji = (text: string, profile: PulseProfile, tone: Tone, rng: () => number): string => {
  const pool: Record<string, string[]> = { warm: ["😊", "💛", "✨"], shy: ["😅", "🙈"], sarcastic: ["🙄", "😏"], playful: ["😄", "🎉", "😎"], lazy: ["😴", "🛋️"], neutral: ["🙂", "👍"] };
  const e = pool[tone];
  return e && rng() < (profile.communication.emojiUsage / 100) * 0.6 ? `${text} ${pickFrom(e, rng)}` : text;
};

// ---------- internal helpers ----------
function ensureThread(h: HypeState, key: string): HypeThread {
  return (h.threads[key] ??= { key, messages: [], unread: 0, lastAt: 0, intents: {}, unanswered: 0, gain: { day: 0, amount: 0 } });
}
function pushMessage(h: HypeState, key: string, m: Omit<HypeMessage, "id">) {
  const t = ensureThread(h, key);
  t.messages.push({ ...m, id: `m${h.seq++}` });
  t.messages.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }));
  if (t.messages.length > MAX_MESSAGES) t.messages.splice(0, t.messages.length - MAX_MESSAGES);
  t.lastAt = Math.max(t.lastAt, m.at);
}
export function emotionOf(h: HypeState, key: string, profile: PulseProfile, now: number): EmotionState {
  return (h.emotions[key] ??= createEmotionState(profile, now));
}
function adjustRelationship(s: GameState, h: HypeState, key: string, delta: number, day: number) {
  if (!delta) return;
  const t = ensureThread(h, key);
  if (t.gain.day !== day) t.gain = { day, amount: 0 };
  let d = delta;
  if (d > 0) { d = Math.max(0, Math.min(d, DAILY_GAIN_CAP - t.gain.amount)); t.gain.amount += d; }
  if (!d) return;
  const prev = typeof s.relationshipScores[key] === "number" ? s.relationshipScores[key] : null;
  if (prev === null) return; // the engine owns the starting value; texting only nudges existing scores (set below when absent)
  s.relationshipScores = { ...s.relationshipScores, [key]: round1(clamp(prev + d)) };
}

/** Relationship change and the NPC's feelings after a reply. Gentle on purpose: texting nudges, it never replaces visits. */
function effectsOf(intent: string, outcome: string): { rel: number; stimulus: string | null } {
  if (outcome === "annoyed") return { rel: -1, stimulus: "conversation_bad" };
  if (outcome === "busy" || outcome === "no_reply") return { rel: 0, stimulus: null };
  switch (intent) {
    case "greet": case "check_in": return outcome === "cold" ? { rel: -0.5, stimulus: "conversation_bad" } : { rel: 0.5, stimulus: outcome === "neutral" ? "conversation_neutral" : "conversation_good" };
    case "compliment": return outcome === "cold" ? { rel: 0, stimulus: "conversation_neutral" } : { rel: 1, stimulus: "compliment" };
    case "tease": return outcome === "cold" ? { rel: -1.5, stimulus: "teased_hurtful" } : outcome === "joke" ? { rel: 0.5, stimulus: "teased_playful" } : { rel: 0, stimulus: "conversation_neutral" };
    case "apologise": return outcome === "warm" ? { rel: 2, stimulus: "apology_received" } : outcome === "neutral" ? { rel: 0.5, stimulus: "conversation_neutral" } : { rel: 0, stimulus: null };
    case "ask_advice": return outcome === "warm" ? { rel: 1.5, stimulus: "conversation_good" } : { rel: 0, stimulus: null };
    case "hangout": return outcome === "accept" ? { rel: 1.5, stimulus: "looking_forward" } : { rel: 0, stimulus: null };
    case "favour": return outcome === "accept" ? { rel: 1, stimulus: "conversation_good" } : { rel: 0, stimulus: null };
    default: return { rel: 0, stimulus: null };
  }
}

// ---------- the player sends a text ----------
/**
 * Adds the player's message and works out the reply (instant, or queued for a few game hours later).
 * Costs nothing: it never touches time, energy or hunger. Returns a NEW state.
 */
export function sendHypeMessage(prev: GameState, key: string, rawText: string): GameState {
  const text = rawText.trim().slice(0, 280);
  const contact = hypeContacts(prev).find((c) => c.key === key);
  if (!text || !contact || prev.dead) return prev;
  const s: GameState = { ...prev };
  const h = cloneHype(prev.hype ?? createHype());
  s.hype = h;
  // A text slows the drift (helpers/relationshipDecay).
  s.relationshipDecay = noteContact(prev.relationshipDecay, prev.day, key, "text");
  const now = nowOf(s), day = s.day;
  const profile = profileOf(contact);
  const thread = ensureThread(h, key);
  const parsed = parseText(text);

  pushMessage(h, key, { from: "me", text, at: now, kind: "text" });
  thread.unanswered = 0;
  thread.unread = 0;

  const emotion = emotionOf(h, key, profile, now);
  const rel = relationshipOf(s, contact);
  const mods = behaviourModifiers(emotion, profile, now);
  const availability = availabilityAt(now, contact, profile);
  const rng = makeRng(`hype|${key}|${day}|${h.seq}`);
  const stored = typeof s.relationshipScores[key] === "number";

  const reply = (at: number, body: string, kind: HypeMessage["kind"] = "text") => {
    if (at <= now) { pushMessage(h, key, { from: "them", text: body, at: now, kind }); thread.lastAt = now; }
    else h.pending.push({ id: `p${h.seq++}`, key, dueAt: at, text: body, kind });
  };
  const delayFor = (): number => {
    // High responseFrequency people usually answer at once; others take a few hours. Busy hours slow everyone down.
    const rf = profile.communication.responseFrequency / 100;
    const instantP = clamp((0.2 + rf * 0.65) * (availability === "free" ? 1 : 0.5), 0.12, 0.92);
    if (rng() < instantP) return 0;
    return 1 + Math.floor(rng() * (rf > 0.6 ? 3 : 5)) + (rng() < 0.5 ? 0.5 : 0);
  };
  const settleDelay = (hours: number): number => {
    if (hours <= 0) return now;
    const due = now + hours;
    return availabilityAt(due, contact, profile) === "sleeping" ? nextWake(due, profile, rng) : due;
  };

  const tone0 = (b: Record<string, number> | null) => pickTone(profile, rel, b, rng);
  const bias = toneBias(profile, emotion, now);

  // 1) A reply to something they texted about the news.
  const recentNews = thread.lastNews && now - thread.lastNews.at <= 14;
  if (recentNews && (!parsed.intent || parsed.intent === "greet" || parsed.intent === "check_in") && parsed.aboutNews) {
    const tone = tone0(bias);
    const body = withEmoji(pickFrom(NEWS_REPLY[tone], rng), profile, tone, rng);
    reply(settleDelay(delayFor()), body);
    stimulate(emotion, profile, { type: "conversation_good", magnitude: 30 }, now);
    adjustRelationship(s, h, key, 0.5, day);
    return finalize(s, h, key, stored, rel);
  }

  // 2) Free text PULSE does not understand: a short, in-character acknowledgement.
  if (!parsed.intent) {
    const tone = tone0(bias);
    const body = withEmoji(pickFrom(CHATTER[tone], rng), profile, tone, rng);
    const sleeping = availability === "sleeping";
    reply(sleeping ? nextWake(now, profile, rng) : settleDelay(delayFor()), body);
    stimulate(emotion, profile, { type: "conversation_neutral", magnitude: 30 }, now);
    return finalize(s, h, key, stored, rel);
  }

  // 3) A real PULSE decision.
  const intent = parsed.intent;
  const used = thread.intents[intent];
  const recentSameIntent = used && used.day === day ? used.n : 0;
  thread.intents[intent] = { day, n: recentSameIntent + 1 };
  const ctx = {
    relationship: rel,
    mood: moodOf(emotion, profile, now),
    day,
    messageIndex: thread.messages.length,
    activity: parsed.activity && ACTIVITIES[parsed.activity] ? parsed.activity : null,
    favourSize: parsed.size,
    recentSameIntent,
    availability: { now: availability, proposed: "free", suggestedSlot: hourOfAbs(now) < 17 ? "tonight" : "tomorrow" },
    scoreBias: intent === "hangout" ? mods.inviteBias : intent === "favour" ? mods.favourBias : 0,
    toneBias: bias,
  };
  const npc = { id: key, name: contact.display, pulse: profile };
  let res = respond(npc, intent, ctx);

  if (res.outcome === "no_reply") {
    // Asleep: they answer when they wake up. Left on read: they get back to you later. Either way the text is real.
    const late = respond(npc, intent, { ...ctx, availability: { ...ctx.availability, now: "free" }, forceReply: true });
    const due = res.reason === "sleeping" ? nextWake(now, profile, rng) : settleDelay(2 + Math.floor(rng() * 5));
    if (late.text) reply(due, late.text);
    res = late;
  } else if (res.text) {
    const instantOutcome = res.outcome === "busy" || res.outcome === "annoyed";
    reply(instantOutcome ? now : settleDelay(delayFor()), res.text);
  }

  const fx = effectsOf(intent, res.outcome);
  if (fx.stimulus) stimulate(emotion, profile, { type: fx.stimulus, magnitude: 45 }, now);
  adjustRelationship(s, h, key, fx.rel, day);
  return finalize(s, h, key, stored, rel);
}

/** If the relationship had no stored score yet, record the engine's starting value so texting changes stick. */
function finalize(s: GameState, h: HypeState, key: string, hadStored: boolean, relBefore: number): GameState {
  void h;
  if (!hadStored && typeof s.relationshipScores[key] !== "number") s.relationshipScores = { ...s.relationshipScores, [key]: relBefore };
  return s;
}

/** Marks a thread read (opening it). */
export function markHypeRead(prev: GameState, key: string): GameState {
  const t = prev.hype?.threads[key];
  if (!t || t.unread === 0) return prev;
  const h = cloneHype(prev.hype!);
  h.threads[key].unread = 0;
  return { ...prev, hype: h };
}
export function markHypeSpecialSeen(prev: GameState, id: string): GameState {
  if (prev.hype?.seenSpecial.includes(id)) return prev;
  const h = cloneHype(prev.hype ?? createHype());
  h.seenSpecial.push(id);
  return { ...prev, hype: h };
}

/** What the person is doing right now, for the "online / asleep / at work" line under their name. */
export function hypeStatusOf(s: GameState, key: string): { label: string; asleep: boolean } {
  const c = hypeContacts(s).find((x) => x.key === key);
  if (!c) return { label: "", asleep: false };
  const a = availabilityAt(nowOf(s), c, profileOf(c));
  return { label: a === "sleeping" ? "asleep" : a === "working" ? "at work" : a === "busy" ? "busy" : "online", asleep: a === "sleeping" };
}

/** Unread count for the home-screen badge: NPC threads plus Leadtool's makeover text and a waiting job offer. */
export function hypeUnreadTotal(s: GameState): number {
  const h = s.hype;
  const threads = h ? Object.values(h.threads).reduce((n, t) => n + t.unread, 0) : 0;
  const seen = h?.seenSpecial ?? [];
  const looks = s.looksOffer === "used" || (s.looksOffer === "open" && s.day >= s.looksOfferDay);
  return threads + (looks && !seen.includes("leadtool-looks") ? 1 : 0) + (s.parentJobOffer && !seen.includes("parent-offer") ? 1 : 0);
}

// ---------- the clock moves: deliver, react to the news, check in ----------
/** Called by gameEngine.advanceTime after the clock has moved. `s` is the engine's working copy. */
export function tickHype(s: GameState): void {
  if (s.dead) return;
  const now = nowOf(s);
  const h = cloneHype(s.hype ?? createHype());
  s.hype = h;
  const contacts = hypeContacts(s);
  const byKey = new Map(contacts.map((c) => [c.key, c]));

  // First run: remember the news that already exists (so nobody dumps a backlog) and say hello from home.
  if (!h.seeded) {
    h.seeded = true;
    h.seenArticles = (s.newsArticles || []).map((a) => a.id).slice(-400);
    h.lastDay = s.day;
    const first = contacts.find((c) => c.family);
    if (first) {
      const profile = profileOf(first);
      const rng = makeRng(`welcome|${first.key}`);
      const tone = pickTone(profile, relationshipOf(s, first), null, rng);
      pushMessage(h, first.key, { from: "them", text: withEmoji(pickFrom(WELCOME[tone], rng), profile, tone, rng), at: now, kind: "initiated" });
      const t = ensureThread(h, first.key);
      t.unread += 1;
    }
  }

  // Deliver everything that is due.
  const stillPending: HypePending[] = [];
  for (const p of [...h.pending].sort((a, b) => a.dueAt - b.dueAt)) {
    if (p.dueAt > now) { stillPending.push(p); continue; }
    if (!byKey.has(p.key)) continue; // the person is no longer a contact (left your job, say)
    pushMessage(h, p.key, { from: "them", text: p.text, at: p.dueAt, kind: p.kind, articleId: p.articleId });
    const t = ensureThread(h, p.key);
    t.unread += 1;
    if (p.kind === "initiated") t.unanswered += 1;
    if (p.kind === "news" && p.articleId) t.lastNews = { articleId: p.articleId, at: p.dueAt };
  }
  h.pending = stillPending;

  // New day bookkeeping and loneliness.
  if (h.lastDay !== s.day) {
    const lastDay = h.lastDay;
    h.lastDay = s.day;
    for (const c of contacts) {
      const t = h.threads[c.key];
      if (!t || !t.lastAt) continue;
      const profile = profileOf(c);
      absence(emotionOf(h, c.key, profile, now), profile, now - t.lastAt, now);
    }
    if (lastDay !== 0) scheduleCheckIns(s, h, contacts, now);
  }

  // The news: some people text you about new stories.
  scheduleNewsTexts(s, h, contacts, now);
}

function scheduleCheckIns(s: GameState, h: HypeState, contacts: HypeContact[], now: number) {
  if (h.initiated.day !== s.day) h.initiated = { day: s.day, n: 0 };
  const dayStart = (s.day - 1) * 24;
  for (const c of contacts) {
    if (h.initiated.n >= MAX_INITIATED_PER_DAY) break;
    const t = h.threads[c.key];
    const profile = profileOf(c);
    if (t && t.unanswered >= 2) continue; // ignored twice: stay quiet until the player answers
    if (h.pending.some((p) => p.key === c.key)) continue;
    if (t && t.lastAt && now - t.lastAt < 20) continue;
    if (!t && !c.family) continue; // strangers don't text first; people you've talked to (and family) do
    const emotion = emotionOf(h, c.key, profile, now);
    const rel = relationshipOf(s, c);
    const mods = behaviourModifiers(emotion, profile, now);
    const rng = makeRng(`init|${c.key}|${s.day}`);
    const p = clamp((profile.communication.initiationFrequency / 100) * 0.3 * clamp(rel / 50, 0.3, 1.6) * mods.initiationMult, 0, 0.6) * (c.family ? 1.2 : 1);
    if (rng() >= p) continue;
    const lonely = emotion.v.lonely > 35;
    const tone = pickTone(profile, rel, toneBias(profile, emotion, now), rng);
    const text = withEmoji(pickFrom((lonely ? INIT_MISS : INIT_CHECKIN)[tone], rng), profile, tone, rng);
    const due = Math.max(now, dayStart + 9 + Math.floor(rng() * 24) / 2); // between 09:00 and 20:30
    h.pending.push({ id: `p${h.seq++}`, key: c.key, dueAt: due, text, kind: "initiated" });
    h.initiated.n += 1;
  }
}

function scheduleNewsTexts(s: GameState, h: HypeState, contacts: HypeContact[], now: number) {
  const seen = new Set(h.seenArticles);
  const fresh = (s.newsArticles || []).filter((a) => !seen.has(a.id));
  if (!fresh.length) return;
  for (const a of fresh) { h.seenArticles.push(a.id); seen.add(a.id); }
  h.seenArticles = h.seenArticles.slice(-400);
  if (h.newsSent.day !== s.day) h.newsSent = { day: s.day, n: 0 };
  const newest = [...fresh].sort((a, b) => b.day * 24 + b.hour - (a.day * 24 + a.hour)).slice(0, 3);
  for (const article of newest) {
    const articleAt = Math.min(now, (article.day - 1) * 24 + article.hour);
    // A story about the player: everyone reacts in their own way (P.U.L.S.E), instead of forwarding the headline.
    const act = playerNewsAction(s, article);
    if (act) { wordGetsAround(s, act, { at: articleAt }); continue; }
    let recipients = 0;
    const heavy = article.category === "Superheroes" || article.category === "Crime" || article.category === "Top Stories";
    for (const c of contacts) {
      if (recipients >= 2 || h.newsSent.n >= MAX_NEWS_PER_DAY) break;
      const t = h.threads[c.key];
      if (t && t.unanswered >= 2) continue;
      if (h.pending.some((p) => p.key === c.key && p.kind === "news")) continue;
      if (t?.messages.some((m) => m.kind === "news" && dayOfAbs(m.at) === s.day)) continue; // one news text per person per day
      const profile = profileOf(c);
      const rel = relationshipOf(s, c);
      if (!c.family && rel < 30) continue;
      const rng = makeRng(`news|${c.key}|${article.id}`);
      const p = clamp(0.1 + (profile.personality.sociability / 100) * 0.22 + (hasTrait(profile, "gossip_lover") ? 0.25 : 0) + (heavy && (hasTrait(profile, "sensitive") || c.family) ? 0.12 : 0) + (profile.communication.initiationFrequency / 100) * 0.08, 0, 0.6);
      if (rng() >= p) continue;
      const emotion = emotionOf(h, c.key, profile, now);
      const tone = pickTone(profile, rel, toneBias(profile, emotion, now), rng);
      const headline = article.headline.replace(/[.!\s]+$/, "");
      const closers = heavy ? NEWS_CLOSER_SAFETY : NEWS_CLOSER_GENERAL;
      const text = withEmoji(`${pickFrom(NEWS_OPENER[tone], rng)}${headline}.${pickFrom(closers[tone], rng)}`, profile, tone, rng);
      let due = Math.max(now, articleAt + 0.5 + Math.floor(rng() * 6) / 2);
      if (availabilityAt(due, c, profile) === "sleeping") due = nextWake(due, profile, rng);
      h.pending.push({ id: `p${h.seq++}`, key: c.key, dueAt: due, text, kind: "news", articleId: article.id });
      h.newsSent.n += 1;
      recipients += 1;
    }
  }
}
