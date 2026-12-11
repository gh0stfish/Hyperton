// Talk: face-to-face conversations and phone calls, driven by P.U.L.S.E.
//
// NPCs are not AI. Every reply is picked from hand-written lines, and *which* line comes back is decided by:
//   * who they are to you (the register: parent, sibling, friend, partner, coworker, boss, local character),
//   * their P.U.L.S.E personality sliders and traits (topic fit, tone of voice, work stance),
//   * how they feel right now (their PULSE emotion state, shared with the Hype texting app),
//   * your relationship level and your charisma.
//
// Coworkers have a "work stance" worked out from their sliders and how well you get on: some stay strictly
// professional (personal questions get politely shut down), some are cordial, and some become real work friends.
//
// Only TYPE imports from gameEngine, so the engine can import this module without a cycle.
import type { GameState, WorkplacePerson } from "./gameEngine";
import type { Expression } from "./comicAvatar";
import { LOCAL_NPCS } from "./npcRoster";
import type { LocalNpc } from "./npcRoster";
import { generateProfile, hasTrait, makeRng, toneScores } from "./pulseEngine";
import type { PulseProfile } from "./pulseEngine";
import { TONES, TRAITS } from "./pulseData";
import type { Tone } from "./pulseData";
import { createEmotionState, describe as describeEmotion, dominant, moodOf, stimulate, toneBias } from "./pulseEmotions";
import type { EmotionState } from "./pulseEmotions";
import { hypeContacts, nowOf, profileOf as hypeProfileOf } from "./hypeMessaging";
import { npcFromId } from "./pulseDating";
import { perksOf } from "./heroSystem";
import { SLIDERS, SLIDER_IDS } from "./pulseData";
import { ANSWER_LINES, MOVES, TOPIC_NOUN, WRAP_UP, answerFit, asksBack, meLine as fuMe, moveFit, pickQuestion, themLine as fuThem, threadLimit } from "./pulseFollowups";
import type { FollowMove, Group, Question, Thread } from "./pulseFollowups";

// ---------------------------------------------------------------- types
export type TalkMode = "person" | "call";
export type Register = "parent" | "sibling" | "friend" | "partner" | "coworker" | "boss" | "leadtool" | "jobber";
export type WorkStance = "professional" | "cordial" | "friendly";
export type Outcome = "great" | "good" | "meh" | "bad";
export type CallResult = "answered" | "missed" | "declined" | "voicemail";
export type CallReason = "checkin" | "worried" | "news" | "invite" | "work" | "bored";

export interface TalkLine { from: "me" | "them" | "note"; text: string; expr?: Expression }
export interface ActiveTalk {
  key: string;
  display: string;
  mode: TalkMode;
  /** Where an in-person chat happens; leaving ends it. */
  place: string;
  dir: "out" | "in";
  startedAt: number;
  lines: TalkLine[];
  topics: string[];
  expr: Expression;
  /** The conversation thread you can follow up on (helpers/pulseFollowups). */
  thread?: Thread | null;
}
export interface CallLogEntry { key: string; display: string; at: number; dir: "out" | "in"; result: CallResult; minutes: number }
export interface IncomingCall { key: string; display: string; at: number; reason: CallReason }
export interface TalkState {
  v: 1;
  active: ActiveTalk | null;
  calls: CallLogEntry[];
  /** Per-contact daily bookkeeping: relationship gained by talking today and topics already used. */
  daily: Record<string, { day: number; gain: number; topics: string[] }>;
  incoming: IncomingCall | null;
  /** Day of the last incoming call, so phones don't ring all day. */
  rangDay: number;
  favourites: string[];
}

export interface TalkTarget {
  key: string;
  display: string;
  register: Register;
  family: boolean;
  distant: boolean;
  person?: WorkplacePerson;
  local?: LocalNpc;
}

export interface TopicDef {
  id: string;
  label: string;
  /** Emoji id, drawn as an icon by components/Glyph. */
  icon: string;
  registers: Register[];
  minRel?: number;
}

// ---------------------------------------------------------------- helpers
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const pick = <T,>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length) % list.length];
const firstName = (s: GameState) => (s.name || "you").trim().split(/\s+/)[0];
const keyFor = (family: boolean, name: string) => `${family ? "family" : "friend"}:${name.trim().toLocaleLowerCase()}`;
const MAX_LINES = 14;
const DAILY_GAIN_CAP = 6;

export function createTalk(): TalkState {
  return { v: 1, active: null, calls: [], daily: {}, incoming: null, rangDay: 0, favourites: [] };
}

export function sanitizeTalk(raw: unknown): TalkState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<TalkState>;
  const base = createTalk();
  const line = (l: unknown): l is TalkLine => !!l && typeof l === "object" && typeof (l as TalkLine).text === "string" && ["me", "them", "note"].includes((l as TalkLine).from);
  const active = r.active && typeof r.active === "object" && typeof r.active.key === "string" && Array.isArray(r.active.lines)
    ? { ...r.active, lines: r.active.lines.filter(line).slice(-MAX_LINES), topics: Array.isArray(r.active.topics) ? r.active.topics.filter((t) => typeof t === "string") : [] }
    : null;
  return {
    v: 1,
    active: active as ActiveTalk | null,
    calls: Array.isArray(r.calls) ? r.calls.filter((c) => c && typeof c.key === "string" && typeof c.at === "number").slice(-40) : base.calls,
    daily: r.daily && typeof r.daily === "object" ? r.daily : base.daily,
    incoming: r.incoming && typeof r.incoming.key === "string" ? r.incoming : null,
    rangDay: typeof r.rangDay === "number" ? r.rangDay : 0,
    favourites: Array.isArray(r.favourites) ? r.favourites.filter((f) => typeof f === "string").slice(0, 12) : [],
  };
}

const cloneTalk = (t: TalkState | undefined): TalkState => {
  const base = t ?? createTalk();
  return { ...base, active: base.active ? { ...base.active, lines: [...base.active.lines], topics: [...base.active.topics] } : null, calls: [...base.calls], daily: { ...base.daily }, favourites: [...base.favourites] };
};

// ---------------------------------------------------------------- who is this?
/** Resolve the engine-style `<kind>:<name>` pair (same ids as `social:` actions) to a talk target. */
export function resolveTarget(s: GameState, kind: string, name: string): TalkTarget | null {
  const target = (name || "").trim();
  if (kind === "family") {
    const parent = s.lore.parents.find((p) => p.trim().toLocaleLowerCase() === target.toLocaleLowerCase());
    if (parent) {
      const m = parent.match(/^(Mom|Dad|Grandma|Grandpa|Your guardian)\b/);
      const display = m ? (m[1] === "Your guardian" ? "Guardian" : m[1]) : parent;
      return { key: keyFor(true, parent), display, register: "parent", family: true, distant: !!s.lore.livesElsewhere?.includes(parent) };
    }
    const sib = s.lore.siblings.find((x) => x.name.trim().toLocaleLowerCase() === target.toLocaleLowerCase());
    if (sib) return { key: keyFor(true, sib.name), display: sib.name, register: "sibling", family: true, distant: !!s.lore.livesElsewhere?.includes(sib.name) };
    return null;
  }
  if (kind === "friend") {
    const f = s.friends.find((x) => x.name.trim().toLocaleLowerCase() === target.toLocaleLowerCase());
    if (!f) return null;
    const partner = s.pulseDating?.social?.partner?.npcId ? npcFromId(s.pulseDating, s.pulseDating.social.partner.npcId) : null;
    return { key: keyFor(false, f.name), display: f.name, register: partner?.name === f.name || romanticKey(s, keyFor(false, f.name)) ? "partner" : "friend", family: false, distant: false };
  }
  if (kind === "workplace") {
    const emp = s.employment;
    const person = emp ? [emp.boss, ...emp.colleagues].find((p) => p.id === target) : undefined;
    if (!emp || !person) return null;
    return { key: `workplace:${emp.id}:${person.id}`, display: person.name, register: person.role === "boss" ? "boss" : "coworker", family: false, distant: false, person };
  }
  if (kind === "local") {
    const npc = LOCAL_NPCS.find((n) => n.id === target);
    if (!npc) return null;
    return { key: `local:${npc.id}`, display: npc.name, register: npc.id === "leadtool" ? "leadtool" : "jobber", family: false, distant: false, local: npc };
  }
  return null;
}

// ---------------------------------------------------------------- personality
const profileCache = new Map<string, PulseProfile>();
/** The PULSE profile of anyone you can talk to (shared with Hype texting, so their voice is the same everywhere). */
export function talkProfile(s: GameState, key: string): PulseProfile {
  const contact = hypeContacts(s).find((c) => c.key === key);
  if (contact) return hypeProfileOf(contact);
  const hit = profileCache.get(key);
  if (hit) return hit;
  const boss = s.employment && key === `workplace:${s.employment.id}:${s.employment.boss?.id}`;
  const presetId = key === "local:leadtool" ? "walking_commentary" : key === "local:jobber" ? "gentle_giant" : boss ? "stoic_professional" : undefined;
  const p = generateProfile({ seed: key, presetId });
  profileCache.set(key, p);
  return p;
}

export function relationshipOf(s: GameState, t: TalkTarget): number {
  const stored = s.relationshipScores[t.key];
  if (typeof stored === "number") return clamp(Math.round(stored));
  if (t.register === "coworker" || t.register === "boss") return 50;
  if (t.local) return t.local.defaultScore;
  if (t.family) return 55;
  const f = s.friends.find((x) => keyFor(false, x.name) === t.key);
  return Math.min(100, (f?.bond ?? 1) * 15);
}

/**
 * How a coworker treats you. Formal, private, disciplined people stay professional until you've earned real trust;
 * sociable, warm ones drift into friendship fast. Bosses never go past cordial unless you're very close.
 */
export function workStance(profile: PulseProfile, rel: number, boss = false): WorkStance {
  const p = profile.personality, c = profile.communication;
  let score = (100 - c.formality) * 0.32 + p.sociability * 0.28 + p.empathy * 0.14 + p.trust * 0.16 + (rel - 50) * 0.7;
  if (hasTrait(profile, "work_focused")) score -= 8;
  if (hasTrait(profile, "secretive")) score -= 6;
  if (hasTrait(profile, "friendly") || hasTrait(profile, "talkative")) score += 6;
  if (boss) score -= 14;
  const stance: WorkStance = score >= 52 ? "friendly" : score >= 34 ? "cordial" : "professional";
  return boss && stance === "friendly" && rel < 85 ? "cordial" : stance;
}

export const STANCE_INFO: Record<WorkStance, { label: string; blurb: string }> = {
  professional: { label: "Strictly professional", blurb: "Keeps work and life separate. Talk shop and they're helpful; get personal and they'll politely shut it down." },
  cordial: { label: "Cordial", blurb: "Friendly enough at work. Earn some trust and they may open up." },
  friendly: { label: "Work friend", blurb: "More friend than colleague. Lunches, gossip and after-work plans are on the table." },
};

/** Their dominant tone of voice right now: personality + relationship + current feelings, with a seeded wobble. */
export function voiceOf(profile: PulseProfile, rel: number, emotion: EmotionState | null, now: number, rng: () => number): Tone {
  const scores = toneScores(profile, rel);
  const bias = emotion ? toneBias(profile, emotion, now) : {};
  let best: Tone = "neutral", bestScore = -Infinity;
  for (const t of TONES) {
    const v = scores[t] + (bias[t] ?? 0) + rng() * 8;
    if (v > bestScore) { best = t; bestScore = v; }
  }
  return best;
}

function emotionOf(s: GameState, key: string, profile: PulseProfile, now: number): EmotionState | null {
  return s.hype?.emotions?.[key] ? { v: { ...s.hype.emotions[key].v }, at: s.hype.emotions[key].at } : s.hype ? createEmotionState(profile, now) : null;
}
/** Writes the NPC's feelings back to the shared Hype emotion store (copy-on-write). */
function feel(s: GameState, key: string, profile: PulseProfile, stimulus: string, now: number, magnitude = 50) {
  if (!s.hype) return;
  const state = emotionOf(s, key, profile, now)!;
  try { stimulate(state, profile, { type: stimulus, magnitude }, now); } catch { return; }
  s.hype = { ...s.hype, emotions: { ...s.hype.emotions, [key]: state } };
}

// ---------------------------------------------------------------- topics
const FAMILY: Register[] = ["parent", "sibling"];
const SOCIAL: Register[] = ["friend", "partner"];
const WORK: Register[] = ["coworker", "boss"];
const LOCALS: Register[] = ["leadtool", "jobber"];

export const TOPICS: TopicDef[] = [
  { id: "catchup", label: "Catch up", icon: "💬", registers: [...FAMILY, ...SOCIAL, ...LOCALS] },
  { id: "checkin", label: "Ask how they really are", icon: "❤️", registers: [...FAMILY, ...SOCIAL] },
  { id: "memories", label: "Remember back home", icon: "🏠", registers: FAMILY },
  { id: "mynews", label: "Share your news", icon: "📰", registers: [...FAMILY, ...SOCIAL] },
  { id: "advice", label: "Ask for advice", icon: "💡", registers: [...FAMILY, "jobber"] },
  { id: "citytalk", label: "Talk about the city", icon: "🌆", registers: [...SOCIAL, ...LOCALS, "sibling"] },
  { id: "joke", label: "Joke around", icon: "😂", registers: [...SOCIAL, "sibling", "leadtool"] },
  { id: "vent", label: "Vent about your day", icon: "😮‍💨", registers: [...SOCIAL, "parent", "sibling"], minRel: 35 },
  { id: "plans", label: "Make plans", icon: "📅", registers: SOCIAL },
  { id: "deep", label: "Deep talk", icon: "🌙", registers: SOCIAL, minRel: 55 },
  { id: "flirt", label: "Flirt", icon: "💕", registers: ["partner"] },
  { id: "shop", label: "Talk shop", icon: "💼", registers: ["coworker"] },
  { id: "smalltalk", label: "Office small talk", icon: "☕", registers: WORK },
  { id: "taskhelp", label: "Ask for help with a task", icon: "🤝", registers: ["coworker"] },
  { id: "personal", label: "Get personal", icon: "🧑", registers: ["coworker"] },
  { id: "bossgripe", label: "Vent about the boss", icon: "😒", registers: ["coworker"], minRel: 40 },
  { id: "afterwork", label: "Invite for after-work drinks", icon: "🍻", registers: ["coworker"], minRel: 50 },
  { id: "update", label: "Give a status update", icon: "📋", registers: ["boss"] },
  { id: "feedback", label: "Ask for feedback", icon: "📊", registers: ["boss"] },
  { id: "idea", label: "Pitch an idea", icon: "💡", registers: ["boss"] },
  { id: "promotion", label: "Ask about a promotion", icon: "🏆", registers: ["boss"] },
];

// ---------------------------------------------------------------- lines
type Cell = Partial<Record<Outcome | "me" | "deflect", string[]>>;
type Table = Record<string, Cell>;

const PARENT: Table = {
  catchup: {
    me: ["Hey, I just wanted to hear your voice.", "How's everything back home?"],
    great: ["{pet}! You have no idea how happy this makes me. Are you eating properly? Tell me everything.", "Oh, I was just thinking about you. The house is so quiet without you, {pet}."],
    good: ["It's good to hear from you, {pet}. Things here are the same as always, which is how I like it.", "We're fine, we're fine. Your cousin got a new car and won't stop talking about it."],
    meh: ["Oh. Hi. You only get in touch when you need something, you know.", "Mm, it's been a while, hasn't it? We're fine."],
    bad: ["Now you get in touch? It's been weeks, {me}.", "I'm in the middle of something. Was there something you wanted?"],
  },
  checkin: {
    me: ["How are you, really?", "Are you looking after yourself?"],
    great: ["You know, nobody asks me that. Thank you, {pet}. My back is terrible but my heart's full.", "I'm good. Better now that you asked."],
    good: ["Oh, can't complain. Well, I can. But I won't.", "Busy, tired, fine. The usual."],
    meh: ["I'm fine. Why, what have you heard?", "Same as ever."],
    bad: ["Like you'd notice.", "Don't worry about me. Clearly you don't."],
  },
  memories: {
    me: ["Do you remember the summers in {hometown}?", "I was thinking about home today."],
    great: ["Remember when you tried to run away to the corner shop with a backpack full of crackers? You made it to the gate. {hometown} hasn't been the same since.", "Your old room is still exactly how you left it. I go in there sometimes. Don't tell anyone."],
    good: ["{hometown} misses you. The neighbours still ask about you.", "Those were good years. Loud, but good."],
    meh: ["Home is home. Not much has changed, {pet}.", "I don't really dwell on the past. What's going on with you now?"],
    bad: ["Don't get sentimental on me now. You chose to leave.", "I'd rather not go through all that again."],
  },
  advice: {
    me: ["Can I ask your advice about something?", "I don't know what to do. What would you do?"],
    great: ["Listen to me: nobody in that city knows what they're doing either. Take the next small step and don't let anyone rush you.", "When I was your age I had no idea either. Sleep on it, then do the brave thing."],
    good: ["Hm. Be patient with yourself. Big cities chew people up for breakfast.", "Do what lets you sleep at night, {pet}."],
    meh: ["I don't know, {pet}. You're the one living there.", "Ask someone who knows that city better than me."],
    bad: ["Maybe if you'd listened the first time, you wouldn't need advice now.", "I told you Hyperton was a bad idea."],
  },
  vent: {
    me: ["Honestly, today has been a lot.", "Can I just complain for a minute?"],
    great: ["Oh, {pet}. Let it all out. Then go eat something warm and go to bed early. Promise me.", "You're stronger than you think. You always were, even when you were tiny and stubborn."],
    good: ["That sounds hard. I'm proud of you for sticking with it.", "Bad days end, {pet}. Even in Hyperton."],
    meh: ["Everyone has days like that.", "Well, nobody said it would be easy."],
    bad: ["You think YOU had a day?", "You could always come home, you know. Just saying."],
  },
};

const SIBLING: Table = {
  catchup: {
    me: ["What's new with you?", "Catch me up, I've been out of the loop."],
    great: ["Finally! I've been holding all this gossip for weeks. Okay, so…", "Look who remembered I exist. Missed you, {pet}."],
    good: ["Not much. Mom's on a new health kick. Pray for us.", "Same old. Life's fine. You?"],
    meh: ["Oh hey. Mom says get in touch with her, by the way.", "Hey. Busy. What's up?"],
    bad: ["Oh, so you DO remember I exist.", "Can't talk. Actually, won't talk."],
  },
  memories: {
    me: ["Remember when we were kids in {hometown}?", "I found an old photo of us today."],
    great: ["Remember when we broke the TV and blamed the dog? We didn't even HAVE a dog.", "You still owe me for the bike you crashed. With interest, that's about a million dollars now."],
    good: ["Ha, we were such menaces.", "Good times. Weird haircuts, but good times."],
    meh: ["Mm. I don't remember much of that.", "That was ages ago."],
    bad: ["You mean when you always got your way?", "Not everything back then was fun for me, you know."],
  },
  advice: {
    me: ["Can I get your honest opinion on something?", "What would you do in my place?"],
    great: ["Honestly? Go for it. Worst case, you get a funny story. Best case, you win.", "Okay, real talk, no jokes: trust your gut. It's annoyingly good."],
    good: ["Just wing it. Worked for me. Mostly.", "Ask me again after you've slept."],
    meh: ["Why are you asking ME?", "No idea. Ask Mom."],
    bad: ["Figure it out yourself for once.", "You never listen anyway."],
  },
  checkin: {
    me: ["How are you doing, really?", "Are you okay? You seemed off last time."],
    great: ["…Okay, that's sweet. I'm actually doing pretty well. Thanks, {pet}.", "Honestly better than I've been in a while. Thanks for asking."],
    good: ["I'm alright. Surviving.", "Fine! Weird of you to ask. But fine."],
    meh: ["Why, did someone say something?", "I'm fine. Stop being weird."],
    bad: ["Since when do you care?", "Drop it."],
  },
};

const FRIEND: Table = {
  catchup: {
    me: ["What have you been up to?", "Catch me up, what's new?"],
    great: ["Okay, sit down, I have SO much to tell you.", "There you are! I was literally about to message you."],
    good: ["Not much! Work, sleep, repeat. You?", "Same old. Good to see you though."],
    meh: ["Eh. Stuff. You know.", "Nothing worth telling, honestly."],
    bad: ["I'm really not in the mood today.", "Do you actually want to know, or are you just being polite?"],
  },
  checkin: {
    me: ["How are you doing, really?", "You okay? You've seemed quiet."],
    great: ["…Thanks. Not many people ask. Honestly, it's been a lot, but talking helps.", "You're a good friend, you know that?"],
    good: ["I'm okay! Better for seeing you.", "Hanging in there."],
    meh: ["I'm fine. Really.", "Same as always."],
    bad: ["I don't want to talk about it.", "Why does everyone keep asking me that?"],
  },
  mynews: { meh: ["Oh, cool.", "Huh. Nice."], bad: ["Okay? And?", "Good for you, I guess."] },
  citytalk: {
    me: ["Did you hear? \"{headline}\"", "This city is wild lately, right?"],
    great: ["I KNOW. I've been reading about it all morning. Hyperton is unhinged and I love it.", "Right?! Sentinel can't be everywhere. Makes you think about who's watching our block."],
    good: ["Yeah, I saw. Wild. Stay safe out there.", "Typical Hyperton. Something every day."],
    meh: ["I try not to read the news. It's all doom.", "Huh. Didn't hear about that."],
    bad: ["Can we talk about literally anything else?", "You sound like my uncle."],
  },
  joke: {
    me: ["Okay, I have a terrible joke.", "Want to hear what happened to me on the train?"],
    great: ["HA! Stop. Stop it. I can't breathe.", "That is the dumbest thing I've ever heard. Tell it again."],
    good: ["Heh. Okay, that was pretty good.", "You're ridiculous. I love it."],
    meh: ["…I don't get it.", "Ha. Ha. Sure."],
    bad: ["Not funny.", "Was that supposed to be a joke?"],
  },
  vent: {
    me: ["Can I vent for a minute?", "Honestly, today has been a lot."],
    great: ["Hey. Tell me everything, I've got all night.", "That sounds awful. You're handling it better than you think, you know."],
    good: ["That's rough. I'm here, okay?", "Ugh, I'm sorry. Want me to fight someone? Kidding. Mostly."],
    meh: ["Yeah, everyone's having a hard time.", "Mm. That sucks."],
    bad: ["I've got my own problems right now.", "You always do this. Can I talk for once?"],
  },
  plans: {
    me: ["We should do something this week.", "Want to hang out soon?"],
    great: ["YES. Park, food, then we wander downtown till our feet hurt. Deal?", "I'm clearing my schedule. Don't you dare cancel."],
    good: ["Sure! Text me a day.", "I'm in. Something cheap though."],
    meh: ["Maybe. My week's kind of packed.", "We'll see."],
    bad: ["I don't think so.", "Honestly I need some space right now."],
  },
  deep: {
    me: ["Can I ask you something real? Are you happy?", "What scares you the most?"],
    great: ["…Nobody's asked me that in ages. Honestly? Sometimes I'm scared I'll be stuck forever. Thanks for asking. Really.", "You're one of the few people I'd actually answer that for."],
    good: ["Big question. I think I'm getting there.", "Mostly. Some days are heavier than others."],
    meh: ["Whoa, that's deep for a weekday.", "I don't really talk about that stuff."],
    bad: ["That's none of your business.", "Too much. Let's not."],
  },
  flirt: {
    me: ["Have I told you you look great today?", "I missed you."],
    great: ["Stop it. …No, don't stop.", "Missed you more. Obviously."],
    good: ["Smooth. Very smooth.", "You're sweet."],
    meh: ["Ha, okay.", "Mhm."],
    bad: ["Not now.", "Seriously? Now?"],
  },
};

const COWORKER: Table = {
  shop: {
    me: ["How's your workload looking?", "Did you see the latest update on the project?"],
    great: ["Honestly, if we split the backlog we could clear it by Friday. Want to team up?", "Finally, someone who reads the updates! Here's what I think we should do…"],
    good: ["Busy, but manageable. Thanks for asking.", "Yeah, I saw it. We'll get there."],
    meh: ["Same as always. Too much.", "I'll read it later."],
    bad: ["I don't have time to chat right now.", "Can we not talk about work during my break?"],
  },
  smalltalk: {
    me: ["Good weekend?", "The coffee here is awful, right?"],
    great: ["Oh, don't get me started on the coffee. I bring my own. Want some tomorrow?", "Best weekend in ages. I'll tell you at lunch."],
    good: ["It was fine, thanks!", "It's terrible. We suffer together."],
    meh: ["Fine.", "Mm."],
    bad: ["I'd rather skip the small talk.", "…Sorry, are you talking to me?"],
  },
  taskhelp: {
    me: ["Could you help me with something I'm stuck on?", "Do you have five minutes to look at this?"],
    great: ["Pull up a chair. Oh, you just need to do it this way. See?", "Of course. I got stuck on the exact same thing last year."],
    good: ["Sure, quickly.", "Okay, show me."],
    meh: ["Maybe later? I'm swamped.", "Have you tried asking {boss}?"],
    bad: ["That's literally your job.", "I'm not doing your work for you."],
  },
  personal: {
    me: ["So what do you get up to outside work?", "How are things at home?"],
    great: ["You'll laugh, but I'm in a bowling league. We're terrible. You should come.", "Honestly? It's been a hard month. Thanks for asking. Most people here don't."],
    good: ["Oh, this and that. I've been trying to learn guitar.", "Things are okay! Home is loud. The usual."],
    deflect: ["I prefer to keep work and home separate, if that's okay.", "Let's stay focused on the work, {me}.", "That's kind of private. Anyway, about the rota…"],
    meh: ["Not much to tell.", "Oh, nothing exciting."],
    bad: ["That's a bit personal.", "I don't see how that's your business."],
  },
  bossgripe: {
    me: ["Is it just me, or is {boss} a lot lately?", "Between us, that meeting was a waste of time."],
    great: ["Oh, it is NOT just you. Lunch. Now. I have notes.", "Thank you! I thought I was losing my mind."],
    good: ["Ha. I'm not saying you're wrong.", "I plead the fifth. …But yes."],
    meh: ["I'd be careful saying that here.", "Hm. I don't really get involved."],
    bad: ["I don't appreciate talking about people behind their back.", "I'll pretend I didn't hear that."],
  },
  afterwork: {
    me: ["Want to grab a drink after work?", "A few of us are getting food after the shift. You in?"],
    great: ["Absolutely. First round's on me.", "Finally! I thought you'd never ask."],
    good: ["Sure, just one though.", "Okay, why not."],
    meh: ["Maybe another time.", "I've got plans, sorry."],
    bad: ["I don't really socialise with coworkers.", "No thanks."],
  },
};

const BOSS: Table = {
  smalltalk: {
    me: ["Good weekend?", "Busy week, huh?"],
    great: ["It was, thanks for asking. My kid scored her first goal. Don't tell anyone I smiled.", "Busy, but good busy. You're part of why."],
    good: ["Fine, thank you.", "Always is."],
    meh: ["Mm. Was there something work-related?", "I suppose."],
    bad: ["I don't have time for chit-chat, {me}.", "Is this going somewhere?"],
  },
  update: {
    me: ["Quick update on my work…", "Here's where I'm at this week."],
    great: ["This is exactly what I like to see. Keep it up, {me}.", "Good. Very good. I'm noticing."],
    good: ["Fine. Thanks for keeping me in the loop.", "Okay. Carry on."],
    meh: ["Mm-hm. Send it in writing.", "Is that everything?"],
    bad: ["That's behind where I expected.", "I need more than that from you."],
  },
  feedback: { me: ["How do you think I'm doing?", "Do you have any feedback for me?"] },
  idea: {
    me: ["I have an idea that could save us time.", "What if we tried a different approach?"],
    great: ["…That's actually brilliant. Write it up and I'll take it upstairs.", "Why hasn't anyone suggested this before? Good work."],
    good: ["Interesting. Let me think about it.", "Not bad. Put it in an email."],
    meh: ["We've tried that before.", "Maybe next quarter."],
    bad: ["Let's focus on the work we already have.", "That's not how we do things here."],
  },
  promotion: { me: ["Can we talk about my future here?", "What would it take to get promoted?"] },
};

const LEADTOOL: Table = {
  catchup: {
    me: ["What have you been up to?", "How's life, Leadtool?"],
    great: ["You came to the right merc. Talk to me, sidekick. I've got snacks and zero boundaries.", "Me? Great. Stabbed a parking meter. It started it."],
    good: ["Living the dream. The dream is weird.", "Same old. Swords, snacks, unpaid narration."],
    meh: ["Can't talk long, I'm in a very important nap.", "Yeah, yeah. What's up."],
    bad: ["The fourth wall and I aren't speaking today. Neither are we.", "Leadtool is unavailable. Leave a message after the stab."],
  },
  citytalk: {
    me: ["Did you hear? \"{headline}\"", "What do you make of this city lately?"],
    great: ["Sentinel stole my spotlight AGAIN. Not that I'm counting. Fourteen times.", "Hyperton's a mess and I'm the mess's favourite. Wait, that came out wrong."],
    good: ["Yeah, saw it. I'd have handled it with more flair. And more swords.", "Every day's a crossover event in this town."],
    meh: ["I don't read the news. I AM the news. Occasionally.", "Huh. Neat."],
    bad: ["Don't. I'm boycotting the news until they spell my name right.", "Next topic, sidekick."],
  },
  joke: {
    me: ["Okay, I've got a joke for you.", "Why did the ninja quit?"],
    great: ["HA! Okay, I'm stealing that for my comeback special.", "That's going in the trailer. Royalties are a myth, by the way."],
    good: ["Heh. Solid. 7/10. I'd have added a sword.", "Not bad, rookie."],
    meh: ["I've heard better. Mostly from me.", "…Was that the punchline?"],
    bad: ["Comedy is MY department. Stay in your lane.", "Boo. Boooo."],
  },
};

const JOBBER: Table = {
  catchup: {
    me: ["How are you, Jobber?", "Busy day at the office?"],
    great: ["Oh, how lovely of you to ask, dear. Sit down, I'll put the kettle on.", "Busy, busy, but never too busy for you."],
    good: ["Can't complain, dear. Well, my knees can.", "The usual. Résumés and tea."],
    meh: ["Mm. Quite busy, dear.", "Oh, fine, fine."],
    bad: ["I'm afraid I've no time today, dear.", "Not now, please."],
  },
  citytalk: {
    me: ["Did you hear? \"{headline}\"", "Everyone says you're a superhero. Are you?"],
    great: ["Oh, people say all sorts. I just help folks find work. Now, about that rumour… no comment.", "This city always needs heroes, dear. Some of them just carry clipboards."],
    good: ["Goodness. Hyperton never sleeps.", "I did hear, yes. Terrible business."],
    meh: ["I don't follow the news much.", "Oh, is that so?"],
    bad: ["Let's not gossip, dear.", "I'd rather not discuss it."],
  },
  advice: {
    me: ["Any advice on my career?", "I don't know what to do with my life."],
    great: ["Every job is a stepping stone, dear. Some of them just wobble. Pick the one that teaches you most.", "Courses first, then the big jobs. And always, always be on time."],
    good: ["Keep showing up, dear. That's half of it.", "Have a look at the board. Something will fit."],
    meh: ["That's a big question for a Tuesday.", "Hm. Try the job board."],
    bad: ["I can't help someone who won't help themselves.", "Come back when you're serious, dear."],
  },
};

const MYNEWS: Record<"powers" | "job" | "partner" | "none", { me: string; great: string[]; good: string[] }> = {
  powers: { me: "I need to tell you something. I… have powers now.", great: ["…Okay. Okay. Are you safe? Promise me you won't go fighting anybody like that Sentinel fellow.", "WHAT?! Show me. No, don't. Yes, show me!"], good: ["Powers? Well. You always were special. Be careful.", "That's… a lot. I'm proud of you. And scared. Mostly proud."] },
  job: { me: "I've got a job at {employer}!", great: ["{employer}? I'm telling everyone. EVERYONE. I'm so proud of you.", "A real job at {employer}! Look at you!"], good: ["A real job! Make sure they pay you on time.", "Good for you. Work hard, but not too hard."] },
  partner: { me: "I'm seeing someone.", great: ["Who is it? When do I meet them? Do they eat properly?", "Finally! Tell me EVERYTHING."], good: ["Oh! Bring them round some time.", "Good for you. Be kind to each other."] },
  none: { me: "Nothing big. I'm just surviving out here.", great: ["Surviving is plenty. I'm proud of you anyway.", "That city is tough. You're tougher."], good: ["Getting by is something.", "Hang in there."] },
};

const GREET: Record<Register, string[]> = {
  parent: ["{me}! Hi, {pet}. Is everything okay?", "Hello? Oh, it's you! Hi, {pet}."],
  sibling: ["Yo. What's up?", "Hey, {pet}. Make it quick, I'm watching something."],
  friend: ["Heyyy! What's up?", "Hey you!"],
  partner: ["Hi you. I was just thinking about you.", "Hey, gorgeous."],
  coworker: ["Hi {me}, what can I do for you?", "Oh, hey! What's up?"],
  boss: ["{name} speaking.", "{me}. What is it?"],
  leadtool: ["LEADTOOL HOTLINE, you're on speaker. Oh, it's you! Hi, sidekick.", "Talk to me, sidekick. I'm mid-stab. Kidding. Mostly."],
  jobber: ["Jobber's Office, Jobber speaking, dear.", "Hello, dear! How can I help?"],
};
const GREET_LATE: Partial<Record<Register, string[]>> = {
  parent: ["Mm… {me}? It's the middle of the night. Is something wrong?"],
  sibling: ["Do you know what time it is?! …What happened?"],
  coworker: ["Hello? It's really late. Is this about work?"],
  boss: ["{me}? This had better be important."],
};
const GREET_PROFESSIONAL_AFTER_HOURS = ["Hello. I'm off the clock, {me}. Is this urgent?", "Hi. It's after hours. Can this wait until tomorrow?"];
const BYE: Record<Register, string[]> = {
  parent: ["Get in touch more often, okay? Love you, {pet}.", "Okay, {pet}. Eat something green."],
  sibling: ["Later, {pet}.", "Bye, nerd. Love you. Gross."],
  friend: ["Talk soon!", "Later! Don't be a stranger."],
  partner: ["Bye. Miss you already.", "See you soon, okay?"],
  coworker: ["See you at work.", "Bye!"],
  boss: ["Good. Back to it.", "Right. Goodbye."],
  leadtool: ["Leadtool out. *mic drop* …that was my phone. Ugh.", "Bye, sidekick. Stay pointy."],
  jobber: ["Take care, dear.", "Bye-bye, dear. Don't be late for anything."],
};
const INCOMING: Record<CallReason, Partial<Record<Register, string[]>>> = {
  checkin: {
    parent: ["Hi {pet}, I'm just calling to check on you. Are you eating?", "Hello, {pet}! No reason. I just missed you."],
    sibling: ["Mom made me call you. …Also I wanted to. Whatever.", "Hey, I'm bored. Entertain me."],
    friend: ["Hey! Random call, I was bored and thought of you.", "Hiii, are you busy? I have news."],
    partner: ["Hi. No reason. I just wanted to hear your voice."],
  },
  worried: {
    parent: ["{me}, I had a bad feeling. Are you okay? You haven't sounded well.", "I heard Hyperton hospitals are packed. Are you looking after yourself, {pet}?"],
    sibling: ["Hey, are you okay? Mom's freaking out and honestly so am I."],
    friend: ["Hey, you okay? You've seemed off."],
    partner: ["Are you okay? I've been worried about you."],
  },
  news: {
    parent: ["Did you see the news? \"{headline}\" Are you safe out there?"],
    sibling: ["Okay, did you see this? \"{headline}\" Your city is insane."],
    friend: ["Did you see?! \"{headline}\""],
    leadtool: ["Sidekick! \"{headline}\" Was that me? Was I there? I genuinely can't remember."],
  },
  invite: {
    friend: ["Hey! Some of us are heading to {spot} later. You in?"],
    partner: ["Dinner at {spot} later? My treat. Maybe."],
  },
  work: { boss: ["{me}, it's {name}. Just checking you're on top of things this week.", "{me}. Quick one: I need you sharp this week. That's all."] },
  bored: { leadtool: ["Sidekick! Quick question: is a hot dog a sandwich? Don't answer. I know you're wrong.", "I'm bored. Entertain me or I'm narrating your life out loud."] },
};

const TONE_OPEN: Record<Tone, string[]> = {
  warm: ["Aw. ", "Oh, ", ""],
  shy: ["Um… ", "Oh! Um, ", ""],
  sarcastic: ["Oh, wow. ", "Well, well. ", ""],
  blunt: ["", ""],
  playful: ["Ha! ", "Okay okay, ", ""],
  formal: ["Right. ", "I see. ", ""],
  lazy: ["Mm. ", "Eh, ", ""],
  neutral: [""],
};
const TONE_CLOSE: Partial<Record<Tone, string[]>> = {
  shy: [" …if that makes sense.", ""],
  sarcastic: [" Shocking, I know.", ""],
  lazy: [" …anyway.", ""],
};
const TONE_EMOJI: Partial<Record<Tone, string[]>> = { warm: ["😊", "💛"], playful: ["😂", "😎"], sarcastic: ["🙄", "😏"], shy: ["😅"], lazy: ["😴"] };

function petName(s: GameState, t: TalkTarget, tone: Tone): string {
  const rng = makeRng(`pet|${t.key}`);
  if (t.register === "parent") return /Grand/.test(t.display) ? pick(["dear", "pumpkin", "sweet pea"], rng) : pick(["sweetheart", "kiddo", "love", "honey"], rng);
  if (t.register === "sibling") return tone === "playful" || tone === "sarcastic" ? pick(["nerd", "dork", "goof"], rng) : firstName(s);
  return firstName(s);
}

function fill(text: string, s: GameState, t: TalkTarget, tone: Tone, extra: Record<string, string> = {}): string {
  const headline = (s.headline || "Sentinel is on patrol again").replace(/^Breaking:\s*/i, "").replace(/[.!]+$/, "");
  const vars: Record<string, string> = {
    me: firstName(s), pet: petName(s, t, tone), name: t.display, hometown: s.lore.hometown || "home",
    employer: s.employment?.employer || "work", boss: s.employment?.boss.name || "the boss",
    headline: headline.length > 90 ? `${headline.slice(0, 87)}…` : headline,
    spot: pick(["the park", "downtown", "the Community Restaurant", "the studio"], makeRng(`spot|${t.key}|${s.day}`)),
    ...extra,
  };
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}

function voice(text: string, tone: Tone, profile: PulseProfile, rng: () => number): string {
  const open = pick(TONE_OPEN[tone], rng);
  const close = TONE_CLOSE[tone] ? pick(TONE_CLOSE[tone]!, rng) : "";
  let out = text;
  if (open && !/^[A-Z]{2,}|^…/.test(text)) out = open + (open.endsWith(", ") && !/^I\b/.test(text) && !/^[A-Z][a-z]+ [A-Z]/.test(text) && !/^[A-Z][a-z]*[!,.?]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
  if (close && /[.!?]$/.test(out)) out = out + close;
  const emojis = TONE_EMOJI[tone];
  if (emojis && profile.communication.emojiUsage > 62 && rng() < 0.6) out += ` ${pick(emojis, rng)}`;
  return out;
}

function tableFor(r: Register): Table {
  return r === "parent" ? PARENT : r === "sibling" ? { ...FRIEND, ...PARENT, ...SIBLING } : r === "friend" || r === "partner" ? FRIEND : r === "coworker" ? COWORKER : r === "boss" ? { ...COWORKER, ...BOSS } : r === "leadtool" ? { ...FRIEND, ...LEADTOOL } : { ...FRIEND, ...JOBBER };
}

function exprFor(outcome: Outcome, tone: Tone, profile: PulseProfile): Expression {
  const p = profile.personality;
  if (outcome === "great") return tone === "playful" ? "laugh" : tone === "sarcastic" ? "smirk" : tone === "formal" ? "smile" : "grin";
  if (outcome === "good") return tone === "sarcastic" ? "smirk" : tone === "shy" ? "nervous" : "smile";
  if (outcome === "meh") return tone === "sarcastic" || tone === "playful" ? "smirk" : tone === "shy" ? "nervous" : "neutral";
  return tone === "formal" ? "neutral" : p.assertiveness > 58 || p.emotionalControl < 40 ? "angry" : "sad";
}

/** The face that matches how this person feels right now (shown on profiles and the call screen). */
export function moodExpression(s: GameState, key: string): Expression {
  const profile = talkProfile(s, key);
  const now = nowOf(s);
  const e = s.hype?.emotions?.[key];
  if (!e) return "smile";
  const d = dominant(e, profile, now);
  if (d.emotion === "calm") return moodOf(e, profile, now) > 4 ? "smile" : "neutral";
  if (d.intensity < 25) return "neutral";
  return ({ happy: "grin", excited: "laugh", sad: "sad", lonely: "sad", disappointed: "sad", angry: "angry", frustrated: "angry", jealous: "smirk", anxious: "nervous", stressed: "nervous", embarrassed: "nervous", calm: "smile" } as Record<string, Expression>)[d.emotion] ?? "neutral";
}

// ---------------------------------------------------------------- read-outs for the UI
export interface PersonInsight {
  tone: Tone;
  mood: string;
  expr: Expression;
  stance: WorkStance | null;
  /** Traits you have learned about them so far (more as you grow closer). */
  traits: string[];
  /** A one-line hint about what they enjoy talking about. */
  likes: string;
  hiddenTraits: number;
  /** Only with the Empathy power: every personality slider, as felt directly. */
  sliders?: { low: string; high: string; value: number }[];
}

const TRAIT_LABEL = (t: string) => t.replace(/_/g, " ");
export function personInsight(s: GameState, t: TalkTarget): PersonInsight {
  const profile = talkProfile(s, t.key);
  const rel = relationshipOf(s, t);
  const now = nowOf(s);
  const e = s.hype?.emotions?.[t.key];
  const tone = voiceOf(profile, rel, e ?? null, now, makeRng(`voice|${t.key}|${s.day}`));
  const empath = perksOf(s).insight >= 1;
  const known = empath || rel >= 70 ? profile.traits.length : rel >= 50 ? Math.min(2, profile.traits.length) : rel >= 30 ? 1 : 0;
  const p = profile.personality;
  const likes = [
    p.humour > 62 ? "laughs easily: jokes land" : null,
    p.empathy > 62 ? "a good listener when you need to vent" : null,
    p.trust > 62 ? "opens up to real questions" : null,
    p.ambition > 65 ? "loves talking shop and big plans" : null,
    p.sociability > 65 ? "always up for plans" : null,
    p.sociability < 35 ? "prefers short, low-key chats" : null,
    profile.communication.formality > 65 ? "likes things polite and proper" : null,
  ].filter(Boolean) as string[];
  return {
    tone,
    mood: e ? describeEmotion(e, profile, now).label : "calm",
    expr: moodExpression(s, t.key),
    stance: t.register === "coworker" || t.register === "boss" ? workStance(profile, rel, t.register === "boss") : null,
    traits: profile.traits.slice(0, known).map((x) => TRAITS[x] ? TRAIT_LABEL(x) : x),
    likes: rel < 30 && !empath ? "Get to know them better to learn what they like." : likes.slice(0, 2).join("; ") || "easy-going about most topics",
    hiddenTraits: profile.traits.length - known,
    sliders: empath ? SLIDER_IDS.map((id) => ({ ...SLIDERS[id], value: Math.round(p[id]) })) : undefined,
  };
}

export interface TopicOption extends TopicDef { why: string | null; hint: string | null }
/** Topics this person can be asked about, with live reasons when one is locked. */
export function topicsFor(s: GameState, t: TalkTarget): TopicOption[] {
  const rel = relationshipOf(s, t);
  const profile = talkProfile(s, t.key);
  const stance = t.register === "coworker" ? workStance(profile, rel) : null;
  const used = s.talk?.daily[t.key]?.day === s.day ? s.talk.daily[t.key].topics : [];
  return TOPICS.filter((x) => x.registers.includes(t.register)).map((x) => {
    let why: string | null = null;
    if (x.minRel && rel < x.minRel) why = `Needs a ${x.minRel}% relationship`;
    if (x.id === "mynews" && t.register === "partner") why = null;
    let hint: string | null = used.includes(x.id) ? "Already talked about this today" : null;
    if (!hint && stance === "professional" && (x.id === "personal" || x.id === "afterwork" || x.id === "bossgripe")) hint = "They keep things professional";
    return { ...x, why, hint };
  });
}

// ---------------------------------------------------------------- outcome
function gauss(rng: () => number) { return (rng() + rng() + rng() - 1.5) / 0.5; }

function topicFit(id: string, profile: PulseProfile, s: GameState, stance: WorkStance | null): number {
  const p = profile.personality, c = profile.communication;
  const d = (v: number) => v - 50;
  switch (id) {
    case "catchup": return d(p.sociability) * 0.3;
    case "checkin": return d(p.empathy) * 0.2 + d(p.trust) * 0.2;
    case "memories": return d(p.empathy) * 0.3 + d(100 - p.impulsiveness) * 0.1;
    case "advice": return d(p.empathy) * 0.25 + d(p.confidence) * 0.2;
    case "mynews": return d(p.empathy) * 0.2 + d(p.sociability) * 0.15 + (s.powers ? 8 : 0);
    case "citytalk": return d(p.sociability) * 0.25 + d(p.humour) * 0.1 + (s.headline ? 4 : 0);
    case "joke": return d(p.humour) * 0.55;
    case "vent": return d(p.empathy) * 0.45 + d(p.patience) * 0.2;
    case "plans": return d(p.sociability) * 0.4 + d(p.impulsiveness) * 0.1;
    case "deep": return d(p.trust) * 0.4 + d(p.empathy) * 0.25;
    case "flirt": return d(c.affectionExpression) * 0.35;
    case "shop": return d(p.ambition) * 0.3 + d(p.discipline) * 0.2;
    case "smalltalk": return d(p.sociability) * 0.35 - d(c.formality) * 0.15;
    case "taskhelp": return d(p.empathy) * 0.3 + d(p.patience) * 0.2;
    case "personal": return stance === "friendly" ? 10 : stance === "cordial" ? -4 : -40;
    case "bossgripe": return (stance === "friendly" ? 10 : stance === "cordial" ? -8 : -30) + d(100 - p.discipline) * 0.25;
    case "afterwork": return (stance === "friendly" ? 12 : stance === "cordial" ? -6 : -35) + d(p.sociability) * 0.3;
    case "update": return ((s.employment?.workScore ?? 50) - 50) * 0.5 + d(p.discipline) * 0.1;
    case "feedback": return d(p.patience) * 0.2;
    case "idea": return (s.skills.creativity.level + s.skills.intelligence.level) * 4 - 6 + d(p.riskTolerance) * 0.3;
    case "promotion": return ((s.employment?.workScore ?? 50) - 60) * 0.6 - d(100 - p.patience) * 0.2;
    default: return 0;
  }
}

const bandOutcome = (score: number): Outcome => (score >= 70 ? "great" : score >= 50 ? "good" : score >= 34 ? "meh" : "bad");

interface TalkDeps {
  /** Location ids of this life, for checking where people are. */
  placeName: (id: string) => string;
  /** Where the player's job happens (location id), or null when unemployed. */
  jobPlace: string | null;
  gainSkill: (skill: "charisma" | "creativity" | "intelligence", amount: number) => string;
  /** Extra points from a power (illusion glamour, empathy). */
  talkBonus?: number;
}
export interface TalkResult { message: string; hours: number; failed: boolean; quiet?: boolean }

function pushLines(talk: TalkState, ...lines: TalkLine[]) {
  if (!talk.active) return;
  talk.active.lines.push(...lines);
  if (talk.active.lines.length > MAX_LINES) talk.active.lines.splice(0, talk.active.lines.length - MAX_LINES);
}

function newsKind(s: GameState): keyof typeof MYNEWS {
  if (s.powers) return "powers";
  if (s.pulseDating?.social?.partner?.npcId) return "partner";
  if (s.employment) return "job";
  return "none";
}

/** One topic, start to finish: what you say, how they take it, and every effect. Mutates `s` (already a copy). */
function converse(s: GameState, t: TalkTarget, topicId: string, mode: TalkMode, deps: TalkDeps): TalkResult {
  if (topicId.startsWith("fu.")) return followup(s, t, topicId.slice(3), mode, deps);
  const topic = TOPICS.find((x) => x.id === topicId && x.registers.includes(t.register));
  if (!topic) return { message: "That's not something you can talk about with them.", hours: 0, failed: true };
  const rel = relationshipOf(s, t);
  if (topic.minRel && rel < topic.minRel) return { message: `You're not close enough to ${t.display} for that yet.`, hours: 0, failed: true };
  const now = nowOf(s);
  const profile = talkProfile(s, t.key);
  const talk = s.talk!;
  const daily = talk.daily[t.key]?.day === s.day ? { ...talk.daily[t.key], topics: [...talk.daily[t.key].topics] } : { day: s.day, gain: 0, topics: [] as string[] };
  const repeat = daily.topics.includes(topicId);
  const rng = makeRng(`talk|${t.key}|${topicId}|${s.day}|${Math.floor(s.hour * 2)}|${talk.active?.lines.length ?? 0}`);
  const emotion = emotionOf(s, t.key, profile, now);
  const tone = voiceOf(profile, rel, emotion, now, rng);
  const stance = t.register === "coworker" || t.register === "boss" ? workStance(profile, rel, t.register === "boss") : null;
  const mood = emotion ? moodOf(emotion, profile, now) : 0;
  const late = s.hour >= 23 || s.hour < 7;
  const afterHours = s.hour < 8 || s.hour >= 19;

  let score = 50 + (rel - 50) * 0.5 + mood * 0.9 + s.skills.charisma.level * 3 + (s.looks - 50) * 0.05 + topicFit(topicId, profile, s, stance) + (deps.talkBonus ?? 0) + gauss(rng) * 13;
  if (repeat) score -= 26;
  if (mode === "call" && late) score -= t.family ? 6 : 16;
  if (mode === "call" && afterHours && stance === "professional") score -= 12;
  if (s.happiness < 25) score -= 5;
  let outcome = bandOutcome(score);

  // Who says what.
  const table = tableFor(t.register);
  const cell: Cell = table[topicId] ?? {};
  let meLine: string;
  let themLine: string;
  if (topicId === "mynews") {
    const kind = newsKind(s);
    meLine = fill(MYNEWS[kind].me, s, t, tone);
    const pool = outcome === "great" ? MYNEWS[kind].great : outcome === "good" ? MYNEWS[kind].good : (cell[outcome] ?? FRIEND.mynews[outcome])!;
    themLine = fill(pick(pool, rng), s, t, tone);
    if (kind === "powers" && (outcome === "great" || outcome === "good")) daily.topics.push("_powers_told");
  } else if (topicId === "feedback" && s.employment) {
    meLine = fill(pick(cell.me!, rng), s, t, tone);
    const ws = s.employment.workScore;
    themLine = ws >= 75 ? "Honestly? You're one of the most reliable people on this team." : ws >= 55 ? "Solid work. A bit more initiative and you'll really stand out." : ws >= 35 ? "You're getting by. I need to see more consistency from you." : "I'll be blunt: you're on thin ice. Turn up and do the work.";
    if (outcome === "bad") themLine = `${themLine} And I don't love being put on the spot.`;
  } else if (topicId === "promotion" && s.employment) {
    meLine = fill(pick(cell.me!, rng), s, t, tone);
    const ready = s.employment.workScore >= 70 && s.employment.shiftsCompleted >= 10;
    themLine = ready ? "Keep this up and we'll be having that conversation very soon." : `Show me a work score of 70 or more and at least ten solid shifts (you're on ${Math.round(s.employment.workScore)} and ${s.employment.shiftsCompleted}). Then we'll talk.`;
    if (!ready && s.employment.shiftsCompleted < 3) { outcome = "bad"; themLine = "Asking already? You've barely started."; }
  } else if (topicId === "personal" && stance === "professional" && outcome !== "bad") {
    meLine = fill(pick(cell.me!, rng), s, t, tone);
    themLine = fill(pick(cell.deflect!, rng), s, t, tone);
    outcome = "meh";
  } else {
    meLine = fill(pick(cell.me ?? ["So…"], rng), s, t, tone);
    themLine = fill(pick(cell[outcome] ?? cell.good ?? ["Mm."], rng), s, t, tone);
  }
  if (repeat) themLine = pick(["We literally just talked about this.", "You already asked me that today.", "Déjà vu much?"], rng) + " " + themLine;
  if (mode === "call" && late && !t.family && outcome !== "great") themLine += " Also, it's really late.";
  themLine = voice(themLine, tone, profile, rng);

  // Effects.
  let delta = outcome === "great" ? 4 : outcome === "good" ? 2 : outcome === "meh" ? 0 : -3;
  if (repeat && delta > 0) delta = 0;
  if (mode === "call" && delta > 0 && t.distant) delta += 1; // calling far-away family matters more
  if (delta > 0) { delta = Math.max(0, Math.min(delta, DAILY_GAIN_CAP - daily.gain)); daily.gain += delta; }
  const notes: string[] = [];
  const old = s.relationshipScores[t.key] ?? rel;
  const next = clamp(old + delta);
  if (delta) {
    s.relationshipScores = { ...s.relationshipScores, [t.key]: next };
    if (t.register === "friend" || t.register === "partner") s.friends = s.friends.map((f) => keyFor(false, f.name) === t.key ? { ...f, bond: clamp(Math.round(next / 5), 0, 20) } : f);
  }
  if (topicId === "vent" && (outcome === "great" || outcome === "good")) { s.happiness = clamp(s.happiness + (outcome === "great" ? 10 : 5)); notes.push(`Happiness +${outcome === "great" ? 10 : 5}`); }
  if (topicId === "joke" && outcome === "great") { s.happiness = clamp(s.happiness + 4); notes.push("Happiness +4"); }
  if ((topicId === "plans" || topicId === "afterwork") && outcome === "great") { s.happiness = clamp(s.happiness + 3); }
  if (s.employment && (topicId === "taskhelp" || topicId === "update" || topicId === "idea")) {
    const ws = topicId === "idea" ? (outcome === "great" ? 3 : outcome === "bad" ? -1 : 0) : outcome === "great" ? 2 : outcome === "good" ? 1 : outcome === "bad" && topicId === "update" ? -1 : 0;
    if (ws && !repeat) { s.employment = { ...s.employment, workScore: clamp(s.employment.workScore + ws) }; notes.push(`Work score ${ws > 0 ? "+" : ""}${ws}`); }
  }
  if (topicId === "idea" && outcome === "great") notes.push(deps.gainSkill("creativity", 6).trim());
  if (topicId === "advice" && (outcome === "great" || outcome === "good")) notes.push(deps.gainSkill("intelligence", 4).trim());
  if (topicId === "bossgripe" && s.employment && (outcome === "bad" || (outcome === "meh" && rng() < 0.35))) {
    const bk = `workplace:${s.employment.id}:${s.employment.boss.id}`;
    s.relationshipScores = { ...s.relationshipScores, [bk]: clamp((s.relationshipScores[bk] ?? 50) - 4) };
    notes.push(`Word gets back to ${s.employment.boss.name} (−4)`);
  }
  if (outcome !== "bad") { const xp = deps.gainSkill("charisma", outcome === "great" ? 6 : outcome === "good" ? 4 : 2).trim(); if (xp) notes.push(xp); }
  feel(s, t.key, profile, outcome === "great" || outcome === "good" ? (topicId === "joke" ? "teased_playful" : topicId === "checkin" || topicId === "deep" ? "comforted" : topicId === "mynews" ? "good_news" : "conversation_good") : outcome === "meh" ? "conversation_neutral" : "conversation_bad", now, outcome === "great" ? 70 : 50);

  daily.topics.push(topicId);
  talk.daily = { ...talk.daily, [t.key]: daily };
  const expr = topicId === "mynews" && outcome === "great" && newsKind(s) === "powers" ? "surprised" : exprFor(outcome, tone, profile);
  talk.active!.expr = expr;
  talk.active!.topics.push(topicId);
  const relNote = delta ? `Relationship ${delta > 0 ? "+" : ""}${next - old}` : outcome === "bad" ? "That didn't land" : null;
  pushLines(talk, { from: "me", text: meLine }, { from: "them", text: themLine, expr }, ...(relNote || notes.length ? [{ from: "note" as const, text: [relNote, ...notes].filter(Boolean).join(" · ") }] : []));
  // The conversation can carry on from here, and they may ask you something back.
  const question = outcome !== "bad" && asksBack(profile, next, rng) ? pickQuestion(s, groupOf(t.register), t.key, rng) : null;
  talk.active!.thread = { topic: topicId, last: outcome, depth: 0, question };
  if (question) pushLines(talk, { from: "them", text: voice(fill(question.text, s, t, tone), tone, profile, rng), expr: "neutral" });
  const verb = mode === "call" ? "On the phone with" : "Talking with";
  return { message: `${verb} ${t.display}: ${topic.label.toLowerCase()}. ${outcome === "great" ? "It goes really well." : outcome === "good" ? "It goes well." : outcome === "meh" ? "It's a little flat." : "It goes badly."}${delta ? ` Relationship ${delta > 0 ? "+" : ""}${next - old} (${next}/100).` : ""}`, hours: mode === "call" ? 0.5 : 1, failed: false, quiet: true };
}

// ---------------------------------------------------------------- follow-ups
export const groupOf = (r: Register): Group => (r === "parent" || r === "sibling" ? "family" : r === "friend" || r === "partner" ? "social" : r === "coworker" || r === "boss" ? "work" : "local");

export interface FollowupView { moves: { id: string; label: string; icon: string }[]; question: Question | null }
/** What you can say next in the current thread with this person, or null when there's no thread. */
export function followupsFor(s: GameState, t: TalkTarget): FollowupView | null {
  const a = s.talk?.active;
  if (!a || a.key !== t.key || !a.thread) return null;
  const q = a.thread.question;
  if (q) return { moves: [], question: { ...q, text: fill(q.text, s, t, "neutral") } };
  const group = groupOf(t.register);
  const moves = MOVES.filter((m) => !(m.id === "tease" && (t.register === "boss" || (group === "work" && relationshipOf(s, t) < 60))));
  return { moves: moves.map((m) => ({ id: `fu.${m.id}`, label: m.label, icon: m.icon })), question: null };
}

/** One follow-up: `fu.<move>` or `fu.answer.<answerId>`. Short (15 minutes), small relationship effects. */
function followup(s: GameState, t: TalkTarget, spec: string, mode: TalkMode, deps: TalkDeps): TalkResult {
  const talk = s.talk!;
  const active = talk.active;
  const thread = active?.key === t.key ? active.thread : null;
  if (!active || !thread) return { message: "Pick something to talk about first.", hours: 0, failed: true };
  const [moveRaw, answerId] = spec.split(".");
  const move = moveRaw as FollowMove;
  const group = groupOf(t.register);
  const rel = relationshipOf(s, t);
  const profile = talkProfile(s, t.key);
  const now = nowOf(s);
  const rng = makeRng(`fu|${t.key}|${spec}|${s.day}|${Math.floor(s.hour * 4)}|${active.lines.length}`);
  const emotion = emotionOf(s, t.key, profile, now);
  const tone = voiceOf(profile, rel, emotion, now, rng);
  const mood = emotion ? moodOf(emotion, profile, now) : 0;
  const noun = { topic: TOPIC_NOUN_OF(thread.topic) };
  let score = 50 + (rel - 50) * 0.45 + mood * 0.8 + s.skills.charisma.level * 3 + (deps.talkBonus ?? 0) + gauss(rng) * 12;
  let me: string;
  let them: string;
  let caught = false;
  let answer: Question["answers"][number] | undefined;
  if (move === "answer") {
    const q = thread.question;
    answer = q?.answers.find((x) => x.id === answerId);
    if (!q || !answer) return { message: "They're waiting for an answer.", hours: 0, failed: true };
    const fit = answerFit(answer, q, profile, rng);
    caught = fit.caught;
    score += fit.fit;
    me = answer.label + ".";
  } else {
    if (thread.question) return { message: "They asked you something. Answer first.", hours: 0, failed: true };
    if (!MOVES.some((m) => m.id === move)) return { message: "Say what?", hours: 0, failed: true };
    score += moveFit(move, profile, thread.last, group);
    me = fuMe(move as Exclude<FollowMove, "answer">, rng);
  }
  const outcome = caught ? "bad" : bandOutcome(score);
  if (move === "answer" && answer) them = ANSWER_LINES[answer.tone][outcome][Math.floor(rng() * ANSWER_LINES[answer.tone][outcome].length)];
  else them = fuThem(group, move as Exclude<FollowMove, "answer">, outcome, rng);
  them = voice(fill(them, s, t, tone, noun), tone, profile, rng);

  // Effects: small, and inside the same daily cap as topics.
  const daily = talk.daily[t.key]?.day === s.day ? { ...talk.daily[t.key], topics: [...talk.daily[t.key].topics] } : { day: s.day, gain: 0, topics: [] as string[] };
  let delta = outcome === "great" ? 2 : outcome === "good" ? 1 : outcome === "meh" ? 0 : caught ? -6 : -2;
  if (move === "answer" && answer?.tone === "honest" && (outcome === "great" || outcome === "good")) delta += 1;
  if (delta > 0) { delta = Math.max(0, Math.min(delta, DAILY_GAIN_CAP - daily.gain)); daily.gain += delta; }
  talk.daily = { ...talk.daily, [t.key]: daily };
  const old = s.relationshipScores[t.key] ?? rel;
  const next = clamp(old + delta);
  if (delta) {
    s.relationshipScores = { ...s.relationshipScores, [t.key]: next };
    if (t.register === "friend" || t.register === "partner") s.friends = s.friends.map((f) => keyFor(false, f.name) === t.key ? { ...f, bond: clamp(Math.round(next / 5), 0, 20) } : f);
  }
  if (move === "lighten" && outcome === "great") s.happiness = clamp(s.happiness + 2);
  if (move === "empathise" && (outcome === "great" || outcome === "good")) deps.gainSkill("charisma", 2);
  feel(s, t.key, profile, outcome === "great" || outcome === "good" ? (move === "tease" || move === "lighten" ? "teased_playful" : move === "empathise" ? "comforted" : "conversation_good") : outcome === "meh" ? "conversation_neutral" : "conversation_bad", now, 40);

  const expr = exprFor(outcome, tone, profile);
  active.expr = expr;
  const depth = thread.depth + 1;
  const limit = threadLimit(profile, next);
  const notes = [delta ? `Relationship ${delta > 0 ? "+" : ""}${next - old}` : null, caught ? "They saw through the lie" : null].filter(Boolean).join(" · ");
  pushLines(talk, { from: "me", text: me }, { from: "them", text: them, expr }, ...(notes ? [{ from: "note" as const, text: notes }] : []));
  // Keep going, ask you something, or wrap up.
  if (outcome === "bad" || depth >= limit) {
    active.thread = null;
    pushLines(talk, { from: "them", text: voice(fill(WRAP_UP[group][Math.floor(rng() * WRAP_UP[group].length)], s, t, tone), tone, profile, rng), expr });
  } else {
    const q = move !== "answer" && asksBack(profile, next, rng) ? pickQuestion(s, group, t.key, rng) : null;
    const asked = q && !active.lines.some((l) => l.from === "them" && l.text.includes(fill(q.text, s, t, tone).slice(0, 24))) ? q : null;
    active.thread = { topic: thread.topic, last: outcome, depth, question: asked };
    if (asked) pushLines(talk, { from: "them", text: voice(fill(asked.text, s, t, tone), tone, profile, rng), expr: "neutral" });
  }
  return { message: `${mode === "call" ? "On the phone with" : "Talking with"} ${t.display}.${delta ? ` Relationship ${delta > 0 ? "+" : ""}${next - old} (${next}/100).` : ""}`, hours: 0.25, failed: false, quiet: true };
}
const TOPIC_NOUN_OF = (id: string): string => TOPIC_NOUN[id] ?? "that";

// ---------------------------------------------------------------- phone
type Availability = "free" | "working" | "sleeping";
function availability(s: GameState, t: TalkTarget, profile: PulseProfile): Availability {
  const h = s.hour;
  const owl = hasTrait(profile, "night_owl");
  if (owl ? h >= 3 && h < 10 : h >= 23 || h < 7) return "sleeping";
  if ((t.register === "coworker" || t.register === "boss") && h >= 9 && h < 17) return "working";
  return "free";
}

function logCall(talk: TalkState, entry: CallLogEntry) {
  talk.calls = [...talk.calls, entry].slice(-40);
}

function queueText(s: GameState, key: string, text: string, delay: number) {
  if (!s.hype) return;
  const h = s.hype;
  s.hype = { ...h, seq: h.seq + 1, pending: [...h.pending, { id: `call${h.seq}`, key, dueAt: nowOf(s) + delay, text, kind: "text" }] };
}

function startActive(s: GameState, t: TalkTarget, mode: TalkMode, dir: "out" | "in", greet: string, expr: Expression) {
  s.talk!.active = { key: t.key, display: t.display, mode, place: s.location, dir, startedAt: nowOf(s), lines: [{ from: "them", text: greet, expr }], topics: [], expr };
}

function dial(s: GameState, t: TalkTarget): TalkResult {
  const talk = s.talk!;
  const now = nowOf(s);
  const profile = talkProfile(s, t.key);
  const rel = relationshipOf(s, t);
  const rng = makeRng(`dial|${t.key}|${s.day}|${Math.floor(s.hour * 2)}`);
  const avail = availability(s, t, profile);
  const emotion = emotionOf(s, t.key, profile, now);
  const mood = emotion ? moodOf(emotion, profile, now) : 0;
  const calledToday = talk.calls.filter((c) => c.key === t.key && c.dir === "out" && c.at > now - 6).length;
  const tone = voiceOf(profile, rel, emotion, now, rng);

  let answerChance = 0.5 + profile.communication.responseFrequency / 200 + (rel - 50) / 150 + mood / 120 - calledToday * 0.18;
  if (avail === "sleeping") answerChance = t.family && rel >= 60 ? 0.55 : rel >= 75 ? 0.3 : 0.05;
  if (avail === "working") answerChance -= t.register === "boss" ? 0.05 : 0.25;
  const declined = rel < 25 && rng() < 0.6;
  const answered = !declined && rng() < clamp(answerChance, 0.05, 0.97);
  if (!answered) {
    const result: CallResult = declined ? "declined" : profile.communication.responseFrequency > 40 || t.family ? "voicemail" : "missed";
    logCall(talk, { key: t.key, display: t.display, at: now, dir: "out", result, minutes: 0 });
    if (result === "voicemail" && rel >= 40 && avail !== "sleeping") queueText(s, t.key, pick(["Sorry I missed your call! What's up?", "Saw you called. Everything okay?", "Can't talk right now, text me?"], rng), 1 + Math.floor(rng() * 3));
    else if (result === "voicemail" && avail === "sleeping" && rel >= 40) queueText(s, t.key, pick(["Just woke up and saw you called. Everything alright?", "Sorry, I was asleep! What did you need?"], rng), 9);
    const why = declined ? `${t.display} declined your call.` : avail === "sleeping" ? `No answer. ${t.display} is probably asleep.` : avail === "working" ? `No answer. ${t.display} must be busy at work.` : `${t.display} didn't pick up.`;
    return { message: `${why}${result === "voicemail" ? " You leave a voicemail." : ""}`, hours: 0, failed: false, quiet: true };
  }
  const stance = t.register === "coworker" ? workStance(profile, rel) : null;
  let greet = pick(GREET[t.register], rng);
  if (avail === "sleeping" && GREET_LATE[t.register]) greet = pick(GREET_LATE[t.register]!, rng);
  else if (stance === "professional" && (s.hour < 8 || s.hour >= 19)) greet = pick(GREET_PROFESSIONAL_AFTER_HOURS, rng);
  else if (stance === "friendly") greet = "Oh, hey! What's up?";
  greet = voice(fill(greet, s, t, tone), tone, profile, rng);
  startActive(s, t, "call", "out", greet, avail === "sleeping" ? "nervous" : exprFor(mood > 4 ? "great" : "good", tone, profile));
  return { message: "", hours: 0, failed: false, quiet: true };
}

function hangup(s: GameState): TalkResult {
  const talk = s.talk!;
  const a = talk.active;
  if (!a || a.mode !== "call") return { message: "There's no call to end.", hours: 0, failed: true };
  const t = { key: a.key, display: a.display } as TalkTarget;
  const minutes = Math.max(1, a.topics.length * 30);
  logCall(talk, { key: a.key, display: a.display, at: a.startedAt, dir: a.dir, result: "answered", minutes });
  const reg = registerOfKey(s, a.key);
  const rng = makeRng(`bye|${a.key}|${s.day}|${a.lines.length}`);
  const bye = fill(pick(BYE[reg], rng), s, { ...t, register: reg, family: reg === "parent" || reg === "sibling", distant: false }, "warm");
  talk.active = null;
  // A call where you only said hello is a little awkward.
  if (a.topics.length === 0 && a.dir === "out") {
    const prev = s.relationshipScores[a.key];
    if (typeof prev === "number") s.relationshipScores = { ...s.relationshipScores, [a.key]: clamp(prev - 1) };
    return { message: `You hang up on ${a.display} straight after hello. That was a bit weird.`, hours: 0, failed: false, quiet: true };
  }
  return { message: `Call with ${a.display} ended (${minutes} min). "${bye}"`, hours: 0, failed: false, quiet: true };
}

function registerOfKey(s: GameState, key: string): Register {
  const [kind] = key.split(":");
  if (kind === "workplace") {
    const id = key.split(":")[2];
    return s.employment?.boss.id === id ? "boss" : "coworker";
  }
  if (kind === "local") return key === "local:leadtool" ? "leadtool" : "jobber";
  if (kind === "family") return s.lore.siblings.some((x) => keyFor(true, x.name) === key) ? "sibling" : "parent";
  const partner = s.pulseDating?.social?.partner?.npcId ? npcFromId(s.pulseDating, s.pulseDating.social.partner.npcId) : null;
  return (partner && keyFor(false, partner.name) === key) || romanticKey(s, key) ? "partner" : "friend";
}

/** Someone you're seeing (helpers/romance). Read from state directly: romance imports this file. Locals never qualify. */
function romanticKey(s: GameState, key: string): boolean {
  return !key.startsWith("local:") && !!s.romance?.bonds.some((b) => b.key === key && ["dating", "exclusive", "engaged", "married", "fling"].includes(b.stage));
}

/** Rebuild a talk target from a stored contact key (for calls in progress and incoming calls). */
export function targetFromKey(s: GameState, key: string): TalkTarget | null {
  const [kind, ...rest] = key.split(":");
  if (kind === "workplace") return resolveTarget(s, "workplace", rest[1] ?? "");
  if (kind === "local") return resolveTarget(s, "local", rest[0] ?? "");
  if (kind === "family") {
    const name = [...s.lore.parents, ...s.lore.siblings.map((x) => x.name)].find((n) => keyFor(true, n) === key);
    return name ? resolveTarget(s, "family", name) : null;
  }
  const f = s.friends.find((x) => keyFor(false, x.name) === key);
  return f ? resolveTarget(s, "friend", f.name) : null;
}

/** `kind:name` for an engine action id, from a talk target. */
export function actionTarget(t: TalkTarget, s: GameState): string {
  if (t.person) return `workplace:${t.person.id}`;
  if (t.local) return `local:${t.local.id}`;
  if (t.family) {
    const name = [...s.lore.parents, ...s.lore.siblings.map((x) => x.name)].find((n) => keyFor(true, n) === t.key) ?? t.display;
    return `family:${name}`;
  }
  return `friend:${t.display}`;
}

// ---------------------------------------------------------------- incoming calls
/** Called from the engine's clock. Sometimes someone calls you, for a reason that fits their personality and the world. */
export function tickCalls(s: GameState): void {
  if (s.dead || s.hour % 1 !== 0 || (s.tutorialStage && s.tutorialStage !== "complete")) return;
  const talk = s.talk ?? createTalk();
  const now = nowOf(s);
  // A ringing phone gives up after an hour.
  if (talk.incoming && now - talk.incoming.at >= 1) {
    const t = cloneTalk(talk);
    const missed = t.incoming!;
    logCall(t, { key: missed.key, display: missed.display, at: missed.at, dir: "in", result: "missed", minutes: 0 });
    t.incoming = null;
    s.talk = t;
    const target = targetFromKey(s, missed.key);
    if (target && (target.family || target.register === "partner")) queueText(s, missed.key, pick(["You missed my call. Ring me back when you can.", "Tried calling you! Call me back?"], makeRng(`miss|${missed.key}|${now}`)), 0);
    return;
  }
  if (talk.incoming || talk.active || talk.rangDay === s.day || s.hour < 9 || s.hour > 21 || s.hospitalUntil > 0 && s.hour % 4 !== 0) return;
  const rng = makeRng(`ring|${s.day}|${s.hour}|${s.name}`);
  if (rng() > 0.07) return;
  const contacts = hypeContacts(s);
  const pool: [TalkTarget, CallReason, number][] = [];
  for (const c of contacts) {
    const [kind, ...rest] = c.key.split(":");
    const target = kind === "workplace" ? resolveTarget(s, "workplace", rest[1]) : targetFromKey(s, c.key);
    if (!target) continue;
    const profile = talkProfile(s, target.key);
    if (availability(s, target, profile) !== "free" && target.register !== "boss") continue;
    const rel = relationshipOf(s, target);
    const initiative = profile.communication.initiationFrequency / 50;
    if (target.family) {
      if (s.health < 40 || s.hospitalUntil > 0) pool.push([target, "worried", 3 * initiative]);
      if (s.headline && /Wraith|attack|fire|explosion|blackout|Sentinel/i.test(s.headline)) pool.push([target, "news", 1.2 * initiative]);
      if (rel >= 35) pool.push([target, "checkin", (rel / 50) * initiative]);
    } else if (target.register === "friend" || target.register === "partner") {
      if (rel < 45) continue;
      pool.push([target, "checkin", initiative * 0.8]);
      if (rel >= 60) pool.push([target, "invite", initiative * (profile.personality.sociability / 60)]);
      if (s.headline && profile.personality.sociability > 55) pool.push([target, "news", 0.5]);
      if (s.health < 40) pool.push([target, "worried", 1]);
    } else if (target.register === "boss" && s.hour >= 9 && s.hour <= 18 && s.employment) {
      pool.push([target, "work", s.employment.workScore < 45 ? 1.2 : 0.3]);
    }
  }
  const lt = resolveTarget(s, "local", "leadtool");
  if (lt) pool.push([lt, s.headline && rng() < 0.5 ? "news" : "bored", 0.5]);
  if (!pool.length) return;
  const total = pool.reduce((a, [, , w]) => a + w, 0);
  let x = rng() * total;
  let chosen = pool[0];
  for (const entry of pool) { x -= entry[2]; if (x <= 0) { chosen = entry; break; } }
  const t = cloneTalk(talk);
  t.incoming = { key: chosen[0].key, display: chosen[0].display, at: now, reason: chosen[1] };
  t.rangDay = s.day;
  s.talk = t;
}

function answer(s: GameState): TalkResult {
  const talk = s.talk!;
  const inc = talk.incoming;
  if (!inc) return { message: "Nobody is calling.", hours: 0, failed: true };
  talk.incoming = null;
  const t = targetFromKey(s, inc.key);
  if (!t) return { message: "The call drops.", hours: 0, failed: false, quiet: true };
  const now = nowOf(s);
  const profile = talkProfile(s, t.key);
  const rel = relationshipOf(s, t);
  const rng = makeRng(`answer|${t.key}|${inc.at}`);
  const tone = voiceOf(profile, rel, emotionOf(s, t.key, profile, now), now, rng);
  const lines = INCOMING[inc.reason][t.register] ?? INCOMING.checkin[t.register] ?? GREET[t.register];
  const greet = voice(fill(pick(lines, rng), s, t, tone), tone, profile, rng);
  startActive(s, t, "call", "in", greet, inc.reason === "worried" ? "nervous" : inc.reason === "news" ? "surprised" : exprFor("good", tone, profile));
  // Picking up when someone reaches out means something.
  const daily = talk.daily[t.key]?.day === s.day ? { ...talk.daily[t.key] } : { day: s.day, gain: 0, topics: [] as string[] };
  const bump = inc.reason === "invite" ? 3 : 2;
  const old = s.relationshipScores[t.key] ?? rel;
  s.relationshipScores = { ...s.relationshipScores, [t.key]: clamp(old + bump) };
  daily.gain += bump;
  talk.daily = { ...talk.daily, [t.key]: daily };
  if (inc.reason === "worried") s.happiness = clamp(s.happiness + 4);
  feel(s, t.key, profile, "conversation_good", now);
  pushLines(talk, { from: "note", text: `You picked up · Relationship +${bump}` });
  return { message: "", hours: 0, failed: false, quiet: true };
}

function decline(s: GameState): TalkResult {
  const talk = s.talk!;
  const inc = talk.incoming;
  if (!inc) return { message: "Nobody is calling.", hours: 0, failed: true };
  talk.incoming = null;
  logCall(talk, { key: inc.key, display: inc.display, at: inc.at, dir: "in", result: "declined", minutes: 0 });
  const t = targetFromKey(s, inc.key);
  if (t) {
    const profile = talkProfile(s, t.key);
    feel(s, t.key, profile, "invite_declined", nowOf(s), 35);
    if (t.family || t.register === "partner") queueText(s, t.key, pick(["Okay, I'll try you later.", "Busy? Call me back when you can."], makeRng(`decl|${inc.key}|${inc.at}`)), 0.5);
  }
  return { message: `You decline ${inc.display}'s call.`, hours: 0, failed: false, quiet: true };
}

// ---------------------------------------------------------------- engine entry point
/**
 * Handles `talk:<topic>:<kind>:<name>` (in person) and `call:<verb>:...` (the phone).
 *   call:dial:<kind>:<name> · call:say:<topic> · call:hangup · call:answer · call:decline · call:fav:<kind>:<name>
 */
export function runTalk(s: GameState, parts: string[], deps: TalkDeps): TalkResult {
  s.talk = cloneTalk(s.talk);
  const [type, a, b, c] = parts;
  if (type === "call") {
    if (a === "answer") return answer(s);
    if (a === "decline") return decline(s);
    if (a === "hangup") return hangup(s);
    if (a === "say") {
      const active = s.talk.active;
      if (!active || active.mode !== "call") return { message: "You're not on a call.", hours: 0, failed: true };
      const t = targetFromKey(s, active.key);
      if (!t) { s.talk.active = null; return { message: "The line goes dead.", hours: 0, failed: false }; }
      return converse(s, t, b, "call", deps);
    }
    const t = resolveTarget(s, b, c);
    if (!t) return { message: "That number isn't in your contacts any more.", hours: 0, failed: true };
    if (a === "fav") {
      const favs = s.talk.favourites;
      s.talk.favourites = favs.includes(t.key) ? favs.filter((k) => k !== t.key) : [...favs, t.key].slice(-12);
      return { message: "", hours: 0, failed: false, quiet: true };
    }
    if (a === "dial") {
      if (s.talk.active?.mode === "call") return { message: "You're already on a call.", hours: 0, failed: true };
      if (s.hospitalUntil > 0 && s.hour >= 22) return { message: "The nurses ask you to keep your phone off at night.", hours: 0, failed: true };
      s.talk.incoming = null;
      return dial(s, t);
    }
    return { message: "Nothing happens.", hours: 0, failed: true };
  }
  // In person.
  const t = resolveTarget(s, b, c);
  if (!t) return { message: "You can't find them right now.", hours: 0, failed: true };
  if (a === "leave") { if (s.talk.active?.key === t.key && s.talk.active.mode === "person") s.talk.active = null; return { message: "", hours: 0, failed: false, quiet: true }; }
  if (t.distant) return { message: `${t.display} lives outside Hyperton. Give them a call instead.`, hours: 0, failed: true };
  if (t.local?.place && s.location !== t.local.place) return { message: `${t.display} is at ${deps.placeName(t.local.place)}. Go there to talk, or call.`, hours: 0, failed: true };
  if ((t.register === "coworker" || t.register === "boss") && deps.jobPlace && (deps.jobPlace === "home" || s.location !== deps.jobPlace)) {
    return { message: deps.jobPlace === "home" ? `Your team works remotely. Call ${t.display} instead.` : `${t.display} is at ${deps.placeName(deps.jobPlace)}. Talk to them at work, or call.`, hours: 0, failed: true };
  }
  if (s.talk.active?.mode === "call") return { message: "Finish your phone call first.", hours: 0, failed: true };
  if (!s.talk.active || s.talk.active.key !== t.key || s.talk.active.mode !== "person" || s.talk.active.place !== s.location) {
    const profile = talkProfile(s, t.key);
    const rel = relationshipOf(s, t);
    const now = nowOf(s);
    const rng = makeRng(`hello|${t.key}|${s.day}|${s.hour}`);
    const tone = voiceOf(profile, rel, emotionOf(s, t.key, profile, now), now, rng);
    const hi = t.register === "leadtool" ? "Sidekick! Pull up a crate." : t.register === "boss" ? "Yes, {me}?" : t.register === "coworker" ? (workStance(profile, rel) === "professional" ? "Hello, {me}." : "Hey, {me}!") : t.family ? "There you are, {pet}." : "Hey, you!";
    startActive(s, t, "person", "out", voice(fill(hi, s, t, tone), tone, profile, rng), moodExpression(s, t.key));
  }
  return converse(s, t, a, "person", deps);
}

/** True when the engine should keep this action's result off the toast / activity card (the talk UI shows it). */
export const isQuietTalk = (actionId: string) => actionId.startsWith("talk:") || actionId.startsWith("call:");
