// Living NPCs: the people in your life have routines and lives of their own.
//
// * Routines: every contact in the city is somewhere at any hour (work, the gym, the park, asleep). Bump into them
//   and you can stop to say hi.
// * Life events: friends and family get promoted, adopt pets, move, break up, get engaged. You hear about it by text,
//   and it shows on their profile.
//
// And one optional thread for the curious: the Dwayne mystery. Clark Dwayne, the billionaire behind Dwayne
// Enterprises, is never around when Sentinel is. Clues turn up in the news, in gossip and at work. Collect enough
// and you can form a theory, and even put it to the man himself. The game never confirms it.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { buildContacts } from "./relationships";
import type { ContactRef } from "./relationships";
import { relationshipOf, targetFromKey } from "./pulseTalk";
import { publishNewsArticle } from "./newsSystem";
import { DAYS_PER_WEEK, dateFromDay } from "./hypertonCalendar";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
const clamp = (n: number) => Math.max(0, Math.min(100, n));

// ---------------------------------------------------------------------------------------------------------------
// State

export type ClueId = "launch" | "gossip" | "gala" | "watch" | "work" | "blackout";
export interface NpcLifeState {
  /** Recent life events, newest last. */
  events: { key: string; day: number; text: string }[];
  /** Contacts you've said hi to today. */
  greeted: { day: number; keys: string[] };
  mystery: { clues: ClueId[]; theory: boolean; met: boolean };
}

export function emptyNpcLife(): NpcLifeState {
  return { events: [], greeted: { day: 0, keys: [] }, mystery: { clues: [], theory: false, met: false } };
}

const CLUES: ClueId[] = ["launch", "gossip", "gala", "watch", "work", "blackout"];
export function sanitizeNpcLife(raw: unknown): NpcLifeState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<NpcLifeState>;
  const m = (r.mystery ?? {}) as Partial<NpcLifeState["mystery"]>;
  return {
    events: Array.isArray(r.events) ? r.events.filter((e) => e && typeof e.key === "string" && typeof e.text === "string" && Number.isFinite(e.day)).slice(-40) : [],
    greeted: r.greeted && Number.isFinite(r.greeted.day) && Array.isArray(r.greeted.keys) ? { day: r.greeted.day, keys: r.greeted.keys.filter((k) => typeof k === "string") } : { day: 0, keys: [] },
    mystery: {
      clues: Array.isArray(m.clues) ? [...new Set(m.clues.filter((c): c is ClueId => CLUES.includes(c as ClueId)))] : [],
      theory: m.theory === true,
      met: m.met === true,
    },
  };
}

const lifeOf = (s: GameState): NpcLifeState => s.npcLife ?? emptyNpcLife();
function setLife(s: GameState, patch: Partial<NpcLifeState>): void {
  s.npcLife = { ...lifeOf(s), ...patch };
}

// ---------------------------------------------------------------------------------------------------------------
// Routines

const HANGOUTS = ["gym", "park", "restaurant", "studio", "downtown"] as const;
const JOBS = ["techhub", "downtown", "shop", "lab", "restaurant", "studio", "bank", "salon"] as const;

export interface Whereabouts {
  /** Location id, or null when they're at their own place, asleep or out of town. */
  place: string | null;
  label: string;
}

/**
 * Where someone is at this hour: the same answer every time for the same person, day and hour.
 * `jobPlace` is where the player's job is (coworkers are there during work hours).
 */
export function whereabouts(s: GameState, c: ContactRef, jobPlace: string | null = null, hour = s.hour): Whereabouts {
  if (c.special === "leadtool") return { place: null, label: "Wherever you are, probably" };
  if (c.distant) return { place: null, label: "Out of town" };
  if (c.group === "local") return { place: null, label: c.detail };
  const h = Math.floor(hour);
  if (h < 7 || h >= 23) return { place: null, label: "Asleep" };
  const seed = hash(c.key);
  const weekday = dateFromDay(s.day).weekdayIndex;
  const dayOff = weekday === DAYS_PER_WEEK - 1 || weekday === (seed % (DAYS_PER_WEEK - 1));
  if (c.group === "work") {
    if (!dayOff && h >= 9 && h < 17 && s.employment) return { place: jobPlace && jobPlace !== "home" ? jobPlace : null, label: "At work" };
  } else if (!c.family || c.kind === "sister" || c.kind === "brother") {
    // Friends and siblings hold down jobs of their own.
    const job = JOBS[seed % JOBS.length];
    if (!dayOff && h >= 9 && h < 17) return { place: job, label: "At work" };
  } else if (h >= 9 && h < 12 && hash(`${c.key}|${s.day}|errand`) % 3 === 0) {
    return { place: "shop", label: "Running errands" };
  }
  if (h >= 18 && h < 22 || dayOff && h >= 11 && h < 17) {
    const roll = hash(`${c.key}|${s.day}|${h >= 18 ? "eve" : "day"}`);
    if (roll % 5 < 2) {
      const place = HANGOUTS[(roll >>> 4) % HANGOUTS.length];
      const doing: Record<string, string> = { gym: "Working out", park: "Out for a walk", restaurant: "Having dinner", studio: "At a class", downtown: "Out in town" };
      return { place, label: doing[place] };
    }
  }
  return { place: null, label: "At home" };
}

/** People you know who are at your current location right now. */
export function peopleHere(s: GameState, jobPlace: string | null = null): { contact: ContactRef; where: Whereabouts }[] {
  if (s.location === "home" || s.location === "hospital") return [];
  let contacts: ContactRef[] = [];
  try {
    const c = buildContacts(s);
    contacts = [...c.family, ...c.friends, ...c.work];
  } catch { return []; }
  const out: { contact: ContactRef; where: Whereabouts }[] = [];
  for (const contact of contacts) {
    const where = whereabouts(s, contact, jobPlace);
    if (where.place === s.location) out.push({ contact, where });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Life events

const FRIEND_EVENTS = [
  "got promoted today. Drinks are on them, apparently.",
  "adopted a rescue dog called Biscuit. There are already forty photos.",
  "started a band. They're called the Static Owls. They need a drummer.",
  "moved into a new flat across town. The kitchen is tiny. The view is not.",
  "broke up with their partner. They say they're fine. They're not fine.",
  "ran a half-marathon and is very keen for you to know about it.",
  "got a new job and starts next week. Nervous, excited, mostly nervous.",
  "won a pub quiz single-handedly. The other team demanded a recount.",
  "got engaged! The proposal involved a lot of fairy lights.",
  "sprained an ankle doing something they refuse to describe.",
];
const FAMILY_EVENTS = [
  "finally fixed the leaky tap. There was a speech about it.",
  "joined a community choir and wants you at the concert.",
  "had a check-up. All fine, but they'd love a call.",
  "redecorated the living room. It's very orange now.",
  "found a box of your old school reports. Some of them are funny.",
  "won a raffle: a year's supply of tinned peaches.",
  "started learning to use video calls. Results are mixed.",
];
const TEXTS_FRIEND = [
  "Guess what. Big news. Call me when you can!",
  "ok you will not believe the day I've had",
  "Life update incoming. Brace yourself.",
];
const TEXTS_FAMILY = [
  "Hello love, some news from home. Call when you get a moment.",
  "Just wanted you to hear it from me first. Ring me!",
];

/** Each morning: some of the people in your life have news. */
export function tickNpcLives(s: GameState, logs: string[]): void {
  let contacts: ContactRef[] = [];
  try {
    const c = buildContacts(s);
    contacts = [...c.family, ...c.friends];
  } catch { return; }
  const life = lifeOf(s);
  const events = [...life.events];
  let told = 0;
  for (const c of contacts) {
    const roll = hash(`${c.key}|life|${s.day}`);
    if (roll % 14 !== 0 || told >= 2) continue;
    const pool = c.family ? FAMILY_EVENTS : FRIEND_EVENTS;
    const text = pool[(roll >>> 5) % pool.length];
    events.push({ key: c.key, day: s.day, text });
    told++;
    const t = targetFromKey(s, c.key);
    const rel = t ? relationshipOf(s, t) : 40;
    if (rel >= 35 && s.hype) {
      const texts = c.family ? TEXTS_FAMILY : TEXTS_FRIEND;
      const now = (s.day - 1) * 24 + s.hour;
      s.hype = { ...s.hype, seq: s.hype.seq + 1, pending: [...s.hype.pending, { id: `life${s.hype.seq}`, key: c.key, dueAt: now + 9 + (roll % 5), text: texts[(roll >>> 9) % texts.length], kind: "text" }] };
    }
    logs.push(`${c.display} ${text}`);
  }
  setLife(s, { events: events.slice(-40) });
}

/** Recent news about one person, newest first. */
export function lifeEventsFor(s: GameState, key: string): { day: number; text: string }[] {
  return lifeOf(s).events.filter((e) => e.key === key).slice(-3).reverse();
}

// ---------------------------------------------------------------------------------------------------------------
// The Dwayne mystery

export const CLUE_TEXT: Record<ClueId, string> = {
  launch: "Clark Dwayne walked out of his own product launch the same hour Sentinel stopped the runaway tram. 'A pressing matter,' said his office.",
  gossip: "An intern from Dwayne Enterprises, two coffees in: 'The boss vanishes whenever the sirens start. Every time. We have a bet going.'",
  gala: "Founders' Day. Clark Dwayne was halfway through the opening speech when the sirens started. He left mid-sentence. Two minutes later, Sentinel flew over the parade.",
  watch: "Sentinel checked the time on the rooftop. The watch strap had a small logo on it. A D, inside a gear.",
  work: "At Dwayne Enterprises, the CEO's private lift has exactly one button. It goes to the roof.",
  blackout: "During the blackouts, Dwayne Tower was the only building downtown that never lost power. 'Experimental backup system,' says the press office.",
};

function addClue(s: GameState, clue: ClueId, logs: string[]): void {
  const life = lifeOf(s);
  if (life.mystery.clues.includes(clue)) return;
  const clues = [...life.mystery.clues, clue];
  setLife(s, { mystery: { ...life.mystery, clues } });
  logs.push(`Something odd sticks with you. (Notebook: ${clues.length} note${clues.length === 1 ? "" : "s"} on Clark Dwayne)`);
}

/** Every few weeks, Dwayne's absence and Sentinel's appearance make the same day's news. */
function publishLaunchPair(s: GameState): void {
  try {
    publishNewsArticle(s as never, { headline: "Sentinel stops a runaway tram on the river bridge", outletId: "herowatch", category: "Superheroes" as never, summary: "Forty passengers walk away unhurt.", body: "The tram's brakes failed on the bridge. Sentinel caught it with metres to spare.", relatedHeroId: "sentinel", eventKey: `dw-tram-${s.day}`, verified: true });
    publishNewsArticle(s as never, { headline: "Clark Dwayne walks out of his own product launch", outletId: "market-ledger", category: "Business" as never, summary: "The CEO left the stage minutes into the presentation, citing 'a pressing matter'.", body: "Investors were left watching a slideshow. Dwayne Enterprises says the launch will be rescheduled.", eventKey: `dw-launch-${s.day}`, verified: true });
  } catch { /* News is flavour. */ }
}

/** Daily: the mystery's news pairings. */
export function tickMystery(s: GameState): void {
  if (s.day > 3 && hash(`${s.name}|dwayne|${s.day}`) % 11 === 0) publishLaunchPair(s);
}

/** After any action: did that turn up a clue? */
export function noticeClues(s: GameState, actionId: string, failed: boolean, logs: string[], rng: () => number = Math.random): void {
  if (failed) return;
  const [type, a] = actionId.split(":");
  const recent = (key: string) => (s.newsArticles || []).some((x) => x.eventKey?.startsWith(key) && x.day >= s.day - 3);
  if (type === "news") {
    if (recent("dw-launch-")) addClue(s, "launch", logs);
    else if (recent("arc-blackout-end-")) addClue(s, "blackout", logs);
  }
  if (type === "chat" && s.location === "downtown" && rng() < 0.2) addClue(s, "gossip", logs);
  if (type === "work" && /dwayne/i.test(s.employment?.employer ?? "") && rng() < 0.25) addClue(s, "work", logs);
  if (type === "city" && a === "holiday" && s.location === "downtown" && dateFromDay(s.day).monthIndex === 0) addClue(s, "gala", logs);
  if (type === "story" && a === "sentinel") addClue(s, "watch", logs);
}

export const THEORY_CLUES = 4;
export const isReceptionTime = (s: GameState) => dateFromDay(s.day).weekdayIndex === 0 && s.hour >= 18 && s.hour < 22;

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

/** `npc:hi:<key>`, `mystery:theory`, `mystery:ask`. */
export function runNpcLife(s: GameState, parts: string[], jobPlace: string | null): Res {
  const [type, a, ...rest] = parts;
  if (type === "npc" && a === "hi") {
    const key = rest.join(":");
    const here = peopleHere(s, jobPlace).find((p) => p.contact.key === key);
    if (!here) return no("They're not here right now.");
    const life = lifeOf(s);
    const greeted = life.greeted.day === s.day ? life.greeted.keys : [];
    if (greeted.includes(key)) return no(`You've already caught up with ${here.contact.display} today.`);
    const t = targetFromKey(s, key);
    if (t) s.relationshipScores = { ...s.relationshipScores, [key]: clamp(relationshipOf(s, t) + 3) };
    s.happiness = clamp(s.happiness + 3);
    setLife(s, { greeted: { day: s.day, keys: [...greeted, key] } });
    const lines = ["What are the odds?", "Small city.", "You end up chatting for ages.", "They insist on a quick selfie."];
    return { message: `You bump into ${here.contact.display} (${here.where.label.toLowerCase()}). ${lines[hash(`${key}|${s.day}`) % lines.length]}`, hours: 0.5, energy: 1 };
  }
  if (type === "mystery") {
    const life = lifeOf(s);
    if (a === "theory") {
      if (life.mystery.clues.length < THEORY_CLUES) return no("You don't have enough to go on yet.");
      if (life.mystery.theory) return no("You've already written it down.");
      setLife(s, { mystery: { ...life.mystery, theory: true } });
      return { message: "You lay the notes out side by side. The launch. The gala. The lift to the roof. You write two names on the same line, stare at it for a long time, and then close the notebook.", hours: 0.5, energy: 0 };
    }
    if (a === "ask") {
      if (!life.mystery.theory) return no("Ask him what?");
      if (life.mystery.met) return no("You've had your moment. He won't take another meeting.");
      if (s.location !== "downtown" || !isReceptionTime(s)) return no("Dwayne Enterprises holds its public reception Downtown on Solen evenings, 6 to 10 PM.");
      setLife(s, { mystery: { ...life.mystery, met: true } });
      s.happiness = clamp(s.happiness + 6);
      return { message: "You get thirty seconds with Clark Dwayne at the reception. He listens to the whole theory without blinking. Then he laughs, warm and easy. \"I'd love to be that interesting. I'm mostly meetings.\" He presses a card for the Dwayne science fund into your hand. As you step back outside, a gust of wind comes out of nowhere, and the card's corner is slightly singed.", hours: 1, energy: 2 };
    }
  }
  return no("Nothing happens.");
}

export const mysteryOf = (s: GameState) => lifeOf(s).mystery;
