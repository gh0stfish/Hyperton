import type { GameState } from "./gameEngine";
import { compatibility, attraction, generateCitizen, npcFromId, genderFromText, peekDeck, swipeDeck } from "./pulseDating";
import type { DatingNpc } from "./pulseDating";
import { makeRng, toneScores } from "./pulseEngine";
import { PulseChat } from "./pulseChatEngine";
import { advanceTime, isLocationOpen } from "./gameEngine";

export const BLACK_LABEL_PRICE = 25000;

export type DatingChatStatus = "active" | "date_offer" | "date" | "friendship" | "one_night_offer" | "one_night" | "declined" | "blocked" | "rejected" | "second_chance";
export interface DatingChatMessage { id: string; from: "player" | "npc" | "pi"; text: string; day: number }
export interface PulseScript { seed: string; session: number; chat: any }
export interface DatingChatThread {
  npcId: string;
  status: DatingChatStatus;
  stage: number;
  relationship: number;
  trust: number;
  createdDay: number;
  lastDay: number;
  secondChanceDay: number | null;
  messages: DatingChatMessage[];
  /** Scripted-chat engine state (pulseChatEngine). Absent on old saved chats, which keep the legacy flow. */
  script?: PulseScript;
  datesCompleted?: number;
}
export interface PulseDateEvent { id: string; npcId: string; day: number; hour: number; place: string; cost: number; duration: number; outcome: "great" | "good" | "awkward" }
export interface PulsePartner { npcId: string; sinceDay: number; lastUpkeepDay: number; relationship: number; datesCompleted: number; status: "dating" | "partner" }
export interface NpcBehaviourEvent { id: string; npcId: string; day: number; kind: string; detail: string; severity: "green" | "yellow" | "red" }
export interface PiFlag {
  id: string;
  npcId: string;
  severity: "green" | "yellow" | "red";
  title: string;
  detail: string;
  day: number;
  source: "conversation" | "investigation";
  resolved?: boolean;
}
export interface BlackLabelReport { npcId: string; day: number; finding: string; confrontation: string; status: "unconfronted" | "confronted" }
export interface PulseSocialState {
  matches: string[];
  chats: Record<string, DatingChatThread>;
  flags: PiFlag[];
  reports: Record<string, BlackLabelReport>;
  dates: PulseDateEvent[];
  partner: PulsePartner | null;
  behaviourLog: NpcBehaviourEvent[];
}

const emptySocial = (): PulseSocialState => ({ matches: [], chats: {}, flags: [], reports: {}, dates: [], partner: null, behaviourLog: [] });
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const addFlag = (d: any, flag: PiFlag) => ({ ...d, flags: [...(d.flags || []).filter((f: PiFlag) => f.id !== flag.id), flag].slice(-100) });
const message = (thread: DatingChatThread, from: DatingChatMessage["from"], text: string, day: number) => ({
  ...thread, lastDay: day, messages: [...thread.messages, { id: `${thread.npcId}:${thread.messages.length}:${day}`, from, text, day }],
});
const sanitizeScript = (raw: any): PulseScript | undefined =>
  raw && typeof raw === "object" && typeof raw.seed === "string" && raw.chat && typeof raw.chat === "object" && raw.chat.s && typeof raw.chat.s === "object"
    ? { seed: raw.seed, session: Math.max(1, Math.floor(Number(raw.session) || 1)), chat: raw.chat }
    : undefined;

export function ensurePulseSocial(dating: any): PulseSocialState {
  const s = dating?.social || {};
  const matches = Array.isArray(s.matches) ? s.matches.filter((x: unknown): x is string => typeof x === "string" && /^date:\d+$/.test(x)) : [];
  const chats: Record<string, DatingChatThread> = {};
  if (s.chats && typeof s.chats === "object") for (const [id, raw] of Object.entries(s.chats)) {
    const t = raw as Partial<DatingChatThread>;
    if (!/^date:\d+$/.test(id) || !Array.isArray(t.messages)) continue;
    chats[id] = {
      npcId: id,
      status: (["active","date_offer","date","friendship","one_night_offer","one_night","declined","blocked","rejected","second_chance"].includes(String(t.status)) ? t.status : "active") as DatingChatStatus,
      stage: clamp(Math.floor(Number(t.stage) || 0), 0, 4), relationship: clamp(Number(t.relationship) || 50),
      trust: clamp(Number(t.trust) || 50), createdDay: Math.max(1, Math.floor(Number(t.createdDay) || 1)),
      lastDay: Math.max(1, Math.floor(Number(t.lastDay) || 1)),
      secondChanceDay: typeof t.secondChanceDay === "number" ? t.secondChanceDay : null,
      script: sanitizeScript((t as any).script), datesCompleted: Math.max(0, Math.floor(Number((t as any).datesCompleted) || 0)),
      messages: t.messages.filter((m): m is DatingChatMessage => !!m && typeof m === "object" && typeof (m as DatingChatMessage).text === "string" && ["player","npc","pi"].includes((m as DatingChatMessage).from)).slice(-80),
    };
  }
  const flags = Array.isArray(s.flags) ? s.flags.filter((f: any) => f && typeof f.id === "string" && /^date:\d+$/.test(f.npcId) && ["green","yellow","red"].includes(f.severity)).slice(-100) : [];
  const reports: Record<string, BlackLabelReport> = {};
  if (s.reports && typeof s.reports === "object") for (const [id, r] of Object.entries(s.reports)) {
    const x = r as BlackLabelReport;
    if (/^date:\d+$/.test(id) && x && typeof x.finding === "string") reports[id] = { npcId: id, day: Math.max(1, Number(x.day) || 1), finding: x.finding, confrontation: typeof x.confrontation === "string" ? x.confrontation : "", status: x.status === "confronted" ? "confronted" : "unconfronted" };
  }
  const dates = Array.isArray(s.dates) ? s.dates.filter((x: any) => x && /^date:\d+$/.test(x.npcId) && typeof x.id === "string" && typeof x.place === "string").slice(-100) : [];
  const rawPartner = s.partner;
  const partner: PulsePartner | null = rawPartner && /^date:\d+$/.test(rawPartner.npcId) ? { npcId: rawPartner.npcId, sinceDay: Math.max(1, Number(rawPartner.sinceDay) || 1), lastUpkeepDay: Math.max(1, Number(rawPartner.lastUpkeepDay) || 1), relationship: clamp(Number(rawPartner.relationship) || 50), datesCompleted: Math.max(0, Number(rawPartner.datesCompleted) || 0), status: rawPartner.status === "partner" ? "partner" : "dating" } : null;
  const behaviourLog = Array.isArray(s.behaviourLog) ? s.behaviourLog.filter((x: any) => x && typeof x.id === "string" && /^date:\d+$/.test(x.npcId) && typeof x.detail === "string").slice(-200) : [];
  return { matches: Array.from(new Set(matches)), chats, flags, reports, dates, partner, behaviourLog };
}

function logBehaviour(social: PulseSocialState, npcId: string, day: number, kind: string, detail: string, severity: NpcBehaviourEvent["severity"]): PulseSocialState {
  const event = { id: `${npcId}:${kind}:${day}:${social.behaviourLog.length}`, npcId, day, kind, detail, severity };
  const next = { ...social, behaviourLog: [...social.behaviourLog, event].slice(-200) };
  if (severity !== "green") return addFlag(next, { id: event.id, npcId, severity, title: kind.replace(/_/g, " ").replace(/^./, c => c.toUpperCase()), detail, day, source: "conversation" });
  return next;
}

const DATE_VENUES = {
  park: { label: "City Park", cost: 25, duration: 2.5, emoji: "🌳" },
  restaurant: { label: "Community Restaurant", cost: 90, duration: 2.5, emoji: "🍽️" },
  downtown: { label: "Downtown", cost: 65, duration: 2.5, emoji: "🌆" },
  studio: { label: "Music & Dance Studio", cost: 50, duration: 2.5, emoji: "🎶" },
} as const;

/** A date is a real outing: destination, money, travel/outing time, needs and relationship consequences all apply. */
export function goOnPulseDate(state: GameState, npcId: string, place: keyof typeof DATE_VENUES): GameState {
  const d = state.pulseDating; if (!d?.profile) return state;
  const social = ensurePulseSocial(d), thread = social.chats[npcId], npc = npcFromId(d, npcId), venue = DATE_VENUES[place];
  if (!thread || !npc || !venue || thread.status !== "date") return state;
  if (state.money < venue.cost) return state;
  if (!isLocationOpen(place, state.hour + 1)) return state;
  const nextState = JSON.parse(JSON.stringify(state)) as GameState;
  nextState.money -= venue.cost;
  nextState.location = place;
  advanceTime(nextState, venue.duration, []);
  const chemistry = compatibility(d.profile, npc).percent;
  const romance = npc.extras.romanticism;
  const outcome: PulseDateEvent["outcome"] = clamp(chemistry * .55 + thread.relationship * .25 + romance * .2 + (npc.pulse.personality.empathy - 50) * .15) >= 67 ? "great" : chemistry >= 48 ? "good" : "awkward";
  const delta = outcome === "great" ? 13 : outcome === "good" ? 7 : -5;
  const dateCount = (thread.datesCompleted || 0) + 1;
  let nextThread: DatingChatThread = { ...thread, relationship: clamp(thread.relationship + delta), trust: clamp(thread.trust + (outcome === "awkward" ? -3 : 5)), datesCompleted: dateCount, lastDay: nextState.day };
  nextThread = message(nextThread, "npc", outcome === "great" ? `That was genuinely lovely. ${venue.label} was a great choice.` : outcome === "good" ? `I had a nice time at ${venue.label}. We should do this again.` : `Thanks for meeting me at ${venue.label}. I think we need a little time to figure out our vibe.`, nextState.day);
  let nextSocial: PulseSocialState = { ...social, chats: { ...social.chats, [npcId]: nextThread }, dates: [...social.dates, { id: `${npcId}:date:${state.day}:${social.dates.length}`, npcId, day: state.day, hour: state.hour, place: String(place), cost: venue.cost, duration: venue.duration, outcome }].slice(-100) };
  nextSocial = logBehaviour(nextSocial, npcId, state.day, `date_${outcome}`, `${outcome === "great" ? "A great date" : outcome === "good" ? "A pleasant date" : "An awkward date"} at ${venue.label}. You spent $${venue.cost} and ${venue.duration} hours together.`, outcome === "awkward" ? "yellow" : "green");
  if (nextSocial.partner && nextSocial.partner.npcId === npcId) nextSocial = { ...nextSocial, partner: { ...nextSocial.partner, relationship: nextThread.relationship, datesCompleted: dateCount, lastUpkeepDay: nextState.day } };
  else if (nextSocial.partner && nextSocial.partner.npcId !== npcId) {
    const existingPartnerId = nextSocial.partner.npcId;
    const existingPartner = npcFromId(d, existingPartnerId);
    const jealousyHit = existingPartner ? Math.round(3 + existingPartner.extras.jealousy * .12) : 6;
    const remaining = clamp(nextSocial.partner.relationship - jealousyHit);
    const currentPartner = nextSocial.partner;
    nextSocial = { ...nextSocial, partner: { ...currentPartner, relationship: remaining, lastUpkeepDay: nextState.day } };
    nextSocial = logBehaviour(nextSocial, existingPartnerId, nextState.day, "jealousy_triggered", `Your partner may discover that you went on a date with ${npc.name}. Their jealousy trait caused a ${jealousyHit}% relationship hit.`, existingPartner && existingPartner.extras.jealousy >= 65 ? "red" : "yellow");
    if (existingPartner) nextState.relationshipScores = { ...nextState.relationshipScores, [`pulse:${existingPartnerId}`]: remaining, [`friend:${existingPartner.name.trim().toLocaleLowerCase()}`]: remaining };
    if (remaining <= 18) {
      nextSocial = { ...nextSocial, partner: null };
      nextSocial = logBehaviour(nextSocial, existingPartnerId, nextState.day, "breakup_after_infidelity", "The relationship ended after your partner learned you were dating someone else.", "red");
    }
  }
  if (dateCount >= 2 && nextThread.relationship >= 68 && nextThread.trust >= 55 && !social.partner) {
    nextSocial = { ...nextSocial, partner: { npcId, sinceDay: nextState.day, lastUpkeepDay: nextState.day, relationship: nextThread.relationship, datesCompleted: dateCount, status: "partner" } };
    nextSocial = logBehaviour(nextSocial, npcId, nextState.day, "became_partners", "You and your match agreed to become partners after building trust over multiple dates.", "green");
    if (!nextState.friends.some(f => f.name === npc.name)) nextState.friends = [...nextState.friends, { name: npc.name, trait: npc.pulse.traits[0] || "PULSE match", bond: 5, metAt: "PULSE", avatar: npc.avatar }];
    nextState.relationshipScores = { ...nextState.relationshipScores, [`pulse:${npcId}`]: nextThread.relationship, [`friend:${npc.name.trim().toLocaleLowerCase()}`]: nextThread.relationship };
  }
  nextState.happiness = clamp(nextState.happiness + (outcome === "great" ? 7 : outcome === "good" ? 4 : -2));
  const currentNpcFriendKey = `friend:${npc.name.trim().toLocaleLowerCase()}`;
  const scores = { ...nextState.relationshipScores, [`pulse:${npcId}`]: nextThread.relationship };
  if (nextState.friends.some(f => f.name.trim().toLocaleLowerCase() === npc.name.trim().toLocaleLowerCase())) scores[currentNpcFriendKey] = nextThread.relationship;
  return { ...nextState, relationshipScores: scores, pulseDating: { ...d, social: nextSocial } };
}

/** Lazy daily upkeep uses the NPC's jealousy and independence extras; no extra clock is introduced. */
export function catchUpPulsePartner(state: GameState): GameState {
  const d = state.pulseDating; if (!d?.profile) return state;
  const social = ensurePulseSocial(d), partner = social.partner;
  if (!partner || state.day <= partner.lastUpkeepDay) return state;
  const npc = npcFromId(d, partner.npcId); if (!npc) return state;
  const days = Math.min(30, state.day - partner.lastUpkeepDay);
  const jealousyPressure = Math.max(0, npc.extras.jealousy - 50) / 25;
  const independenceBuffer = npc.extras.independence / 50;
  const daily = Math.max(0.2, 1.2 + jealousyPressure - independenceBuffer);
  const score = clamp(partner.relationship - days * daily);
  const updatedPartner = { ...partner, lastUpkeepDay: state.day, relationship: score };
  let nextSocial: PulseSocialState = { ...social, partner: updatedPartner };
  if (score <= 18) {
    nextSocial = { ...nextSocial, partner: null };
    nextSocial = logBehaviour(nextSocial, partner.npcId, state.day, "breakup", `The relationship ended after ${days} day(s) without enough connection. Their jealousy and need for reassurance outpaced the space they were comfortable giving.`, "red");
    return { ...state, happiness: clamp(state.happiness - 8), pulseDating: { ...d, social: nextSocial } };
  }
  if (score <= 45) nextSocial = logBehaviour(nextSocial, partner.npcId, state.day, "relationship_strain", `The relationship is under strain. Current bond: ${Math.round(score)}%.`, "yellow");
  return { ...state, relationshipScores: { ...state.relationshipScores, [`pulse:${partner.npcId}`]: score, [`friend:${npc.name.trim().toLocaleLowerCase()}`]: score }, pulseDating: { ...d, social: nextSocial } };
}

export function endPulseRelationship(state: GameState): GameState {
  const d = state.pulseDating; if (!d?.profile) return state;
  const social = ensurePulseSocial(d); if (!social.partner) return state;
  const id = social.partner.npcId;
  const nextSocial = logBehaviour({ ...social, partner: null }, id, state.day, "player_breakup", "You chose to end the relationship.", "yellow");
  return { ...state, pulseDating: { ...d, social: nextSocial } };
}

/** A deterministic, personality-aware incoming like. No real-world data or external surveillance. */
export function wouldNpcLikePlayer(state: GameState, npc: DatingNpc): boolean {
  const dating = state.pulseDating;
  if (!dating?.profile || npc.age < 18 || !npc.active) return false;
  const playerGender = genderFromText(state.gender);
  const draw = attraction(npc, state.looks, playerGender, state.name);
  if (draw <= 0) return false;
  const fit = compatibility(dating.profile, npc).percent;
  const score = draw * 0.68 + fit * 0.32;
  const rng = makeRng(`incoming:${dating.poolSeed}:${npc.id}:${state.name}`);
  return rng() < clamp((score - 28) / 92, 0.02, 0.82);
}

export function swipePulseDeck(state: GameState, direction: "like" | "pass"): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const top = peekDeck(d, d.profile.interestedIn, 1)[0];
  const next = swipeDeck(state, direction);
  if (next === state || direction !== "like" || !top || !wouldNpcLikePlayer(state, top)) return next;
  if (!next.pulseDating) return next;
  const social = ensurePulseSocial(next.pulseDating);
  return { ...next, pulseDating: { ...next.pulseDating, social: { ...social, matches: Array.from(new Set([...social.matches, top.id])) } } };
}

export function incomingPulseLikes(state: GameState): DatingNpc[] {
  const d = state.pulseDating;
  if (!d?.profile) return [];
  const social = ensurePulseSocial(d);
  const outgoing = new Set(d.liked.map((x) => x.id));
  const passed = new Set(d.passed);
  const out: DatingNpc[] = [];
  for (let i = 0; i < 140; i++) {
    const npc = generateCitizen(d.poolSeed, i);
    if (outgoing.has(npc.id) || passed.has(npc.id) || social.matches.includes(npc.id)) continue;
    if (npc.gender === "unspecified") continue;
    if (d.profile.interestedIn !== "everyone" && ((d.profile.interestedIn === "women" && npc.gender !== "woman") || (d.profile.interestedIn === "men" && npc.gender !== "man"))) continue;
    if (wouldNpcLikePlayer(state, npc)) out.push(npc);
  }
  return out.slice(0, 30);
}

export function likeIncoming(state: GameState, npcId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const npc = npcFromId(d, npcId);
  if (!npc || !incomingPulseLikes(state).some((x) => x.id === npcId)) return state;
  const social = ensurePulseSocial(d);
  return { ...state, pulseDating: { ...d, liked: [...d.liked, { id: npcId, day: state.day }], social: { ...social, matches: Array.from(new Set([...social.matches, npcId])) } } };
}

function introFor(npc: DatingNpc): string {
  const tones = toneScores(npc.pulse, 50);
  const top = Object.entries(tones).sort((a,b) => b[1]-a[1])[0]?.[0];
  const lines: Record<string,string[]> = {
    warm: ["Hey! I'm glad we matched. How's your day going?","Hi! Your profile made me smile. What's something good that's happened today?"],
    shy: ["Hey. I rewrote this message about six times. Hi.","Hi! I'm not always great at starting conversations, but I wanted to say hello."],
    sarcastic: ["Well, look at us. Two strangers voluntarily talking to each other.","I was going to make a clever opening line, but P.I. probably would've rated it poorly."],
    blunt: ["Hey. I liked your profile. Thought I'd say hello.","Hi. Let's skip the awkward bit. What are you looking for?"],
    playful: ["Important question: are you team pancakes or waffles?","I matched with you, so I guess my excellent taste is confirmed."],
    formal: ["Hello. It's nice to meet you. How has your week been?","Hi there. I thought we could start with an actual conversation."],
    lazy: ["Hey. I was going to write something impressive, but this is what you get.","Hi. How's your day? Mine has involved a heroic amount of sitting."],
    neutral: ["Hey! Nice to match with you. How are you?","Hi there. What caught your eye on my profile?"],
  };
  const pool = lines[top] || lines.neutral;
  return pool[Math.floor(makeRng(npc.id + ":intro")() * pool.length)];
}

export function startPulseChat(state: GameState, npcId: string, confrontation?: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  if (!social.matches.includes(npcId)) return state;
  const npc = npcFromId(d, npcId);
  if (!npc) return state;
  if (social.chats[npcId]?.status === "blocked") return state;
  let thread = social.chats[npcId];
  if (!thread) {
    thread = { npcId, status: "active", stage: 0, relationship: 50, trust: 50, createdDay: state.day, lastDay: state.day, secondChanceDay: null, messages: [] };
    if (confrontation) thread = message(thread, "npc", introFor(npc), state.day);   // Black Label confrontations keep the legacy flow
    else {
      try {
        thread = newScriptSession(state, npc, thread, undefined);
      } catch {
        thread = message(thread, "npc", introFor(npc), state.day);
      }
    }
  }
  if (confrontation) {
    thread = message(thread, "player", confrontation, state.day);
    thread = message(thread, "npc", "Wait. Where did you hear that?", state.day);
    thread = { ...thread, stage: 3 };
  }
  return { ...state, pulseDating: { ...d, social: { ...social, chats: { ...social.chats, [npcId]: thread } } } };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Scripted conversations (pulseChatEngine). The NPC's PULSE personality decides how each line is received; the player's looks,
// charisma and money change what lands and which lines unlock. Old saved chats without `script` keep the legacy flow below.
// ---------------------------------------------------------------------------------------------------------------------------------
const toG = (g: string): "m" | "f" | "x" => (g === "man" ? "m" : g === "woman" ? "f" : "x");
function scriptPlayer(state: GameState) {
  const cha = state.skills?.charisma?.level ?? 0;
  return { name: state.name || "You", gender: toG(genderFromText(state.gender)), looks: clamp(Math.round(Number(state.looks) || 50)), charisma: clamp(35 + cha * 7), money: Math.max(0, Math.round(Number(state.money) || 0)) };
}
function buildChat(state: GameState, npc: DatingNpc, seed: string, relationship: number, extra: Record<string, unknown> = {}): PulseChat {
  const draw = attraction(npc, state.looks, genderFromText(state.gender), state.name);
  return new PulseChat({
    npc: { id: npc.id, name: npc.name, gender: toG(npc.gender), pulse: npc.pulse }, player: scriptPlayer(state), seed, relationship,
    interest: clamp(Math.round(40 + Math.max(0, draw) * 0.5), 40, 95), now: state.day * 24, ...extra,
  });
}
function restoreChat(state: GameState, npc: DatingNpc, thread: DatingChatThread): PulseChat | null {
  const sc = thread.script;
  if (!sc) return null;
  try {
    const chat = buildChat(state, npc, sc.seed, thread.relationship);
    chat.importState(JSON.parse(JSON.stringify(sc.chat)));
    chat.setPlayer(scriptPlayer(state));   // live stats: looks, charisma and money can change between sessions
    return chat;
  } catch {
    return null;
  }
}
function newScriptSession(state: GameState, npc: DatingNpc, thread: DatingChatThread, opener?: string, carry?: Record<string, unknown>): DatingChatThread {
  const session = (thread.script?.session ?? 0) + 1;
  const base = thread.script?.seed ?? `${state.pulseDating?.poolSeed}|${state.name}|${npc.id}|${thread.createdDay}`;
  const seed = `${base.split("#")[0]}#${session}`;
  const chat = buildChat(state, npc, seed, thread.relationship, { carry });
  const view: any = chat.start({ opener });
  let next = thread;
  for (const m of view.messages) next = message(next, "npc", m.text, state.day);
  return { ...next, relationship: clamp(Math.round(chat.s.rel)), script: { seed, session, chat: chat.exportState() } };
}

export interface ScriptOption { id: string; text: string; style: string }
export interface ScriptLocked { id: string; text: string; hint: string | null }
export interface ScriptMove { id: string; label: string; emoji: string }
export interface ScriptEnding { id: string; tier: "great" | "good" | "neutral" | "bad"; emoji: string; label: string; nextDay: string[] }
export interface ScriptView {
  options: ScriptOption[]; locked: ScriptLocked[]; moves: ScriptMove[]; ended: ScriptEnding | null;
  status: { rel: number; spark: number; mood: string; turn: number; turnsLeft: number };
}

/** What the player can say right now (beat options, locked lines, available moves). Pure: rebuilt from the saved script state. */
export function pulseScriptView(state: GameState, npcId: string): ScriptView | null {
  const d = state.pulseDating;
  if (!d?.profile) return null;
  const thread = ensurePulseSocial(d).chats[npcId];
  const npc = npcFromId(d, npcId);
  if (!thread?.script || !npc) return null;
  const chat = restoreChat(state, npc, thread);
  return chat ? (chat.view() as unknown as ScriptView) : null;
}
/** The real lines behind a move button ("Tell a joke" shows actual jokes). Deterministic, so choosing one afterwards matches. */
export function pulseScriptMove(state: GameState, npcId: string, moveId: string): { options: ScriptOption[]; locked: ScriptLocked[] } | null {
  const d = state.pulseDating;
  if (!d?.profile) return null;
  const thread = ensurePulseSocial(d).chats[npcId];
  const npc = npcFromId(d, npcId);
  const chat = thread && npc ? restoreChat(state, npc, thread) : null;
  if (!chat) return null;
  try { const m = chat.openMove(moveId); return { options: m.options.map((o: any) => ({ id: o.id, text: o.text, style: o.style })), locked: m.locked }; } catch { return null; }
}

const END_STATUS: Record<string, DatingChatStatus> = {
  blocked: "blocked", ghosted: "rejected", cold_bye: "rejected", polite_exit: "rejected", friendzone: "friendship", roast_champions: "friendship",
  date_set: "date", dating: "date", npc_asks_out: "date_offer", night_call: "date_offer", soulmate_text: "date_offer", sugar_flash: "date_offer",
  mystery_hook: "active", situationship: "active", slow_burn: "active", rain_check: "active",   // these continue the next day
};
const GREEN_FLAGS: Record<string, [string, string]> = {
  opened_up: ["You opened up", "You shared something personal and your match responded with care."],
  respected_pace: ["Respected their pace", "They asked to slow down and you listened."],
  apologised: ["Took responsibility", "You apologised after a reply landed badly."],
  went_slow: ["Patient with the pace", "You chose to get to know them first instead of rushing."],
};

export function choosePulseScriptOption(state: GameState, npcId: string, optionId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  const npc = npcFromId(d, npcId);
  if (!thread?.script || !npc || thread.status !== "active" || thread.stage === 3) return state;
  const chat = restoreChat(state, npc, thread);
  if (!chat || chat.s.ended) return state;
  const before = { flags: { ...chat.s.flags }, pressure: chat.s.counters.pressure as number };
  if (optionId.startsWith("m:")) { try { chat.openMove(optionId.split(":")[1]); } catch { return state; } }
  const picked: any = ([...(chat.cur?.options ?? []), ...(chat.cur?.moveOptions ?? [])] as any[]).find((o: any) => o.id === optionId);
  if (!picked) return state;
  let view: any;
  try { view = chat.choose(optionId, { now: state.day * 24 }); } catch { return state; }

  let next = message(thread, "player", picked.text, state.day);
  for (const m of view.messages) next = message(next, "npc", m.text, state.day);
  next = { ...next, relationship: clamp(Math.round(chat.s.rel)), trust: clamp(Math.round(chat.s.trust)), script: { ...thread.script, chat: chat.exportState() } };

  if (view.ended) {
    let st: DatingChatStatus = END_STATUS[view.ended.id] ?? "rejected";
    const friends = d.profile.intent === "friendship" || npc.intent === "friendship";
    const oneNight = d.profile.intent === "one_night" && npc.intent === "one_night";
    if (st === "date" || st === "date_offer") st = friends ? "friendship" : oneNight ? "one_night_offer" : st;
    next = { ...next, status: st };
  }

  let socialNext: any = { ...social, chats: { ...social.chats, [npcId]: next } };
  socialNext = logBehaviour(socialNext, npcId, state.day, "conversation_choice", `You chose: ${picked.text.slice(0, 140)}`, chat.s.flags.rude ? "yellow" : "green");
  const base = `${npcId}:${state.day}:${chat.s.turn}`, f = chat.s.flags;
  if (f.rude && !before.flags.rude) socialNext = addFlag(socialNext, { id: `${base}:rude`, npcId, severity: "yellow", title: "You came on too strong", detail: "One of your replies landed badly and they noticed. An honest apology can repair some of the trust.", day: state.day, source: "conversation" });
  if (chat.s.counters.pressure > before.pressure) socialNext = addFlag(socialNext, { id: `${base}:pressure`, npcId, severity: "red", title: "Pressured a boundary", detail: "You pushed after they asked for space. Repeating this ends the conversation.", day: state.day, source: "conversation" });
  for (const [k, [title, detail]] of Object.entries(GREEN_FLAGS)) if (f[k] && !before.flags[k]) socialNext = addFlag(socialNext, { id: `${base}:${k}`, npcId, severity: "green", title, detail, day: state.day, source: "conversation" });

  const tier = view.ended?.tier;
  const happinessChange = tier === "great" ? 3 : tier === "good" ? 2 : next.status === "friendship" ? 2 : next.status === "blocked" ? -2 : tier === "bad" ? -1 : 0;
  const friends = next.status === "friendship" && !state.friends.some((f) => f.name === npc.name)
    ? [...state.friends, { name: npc.name, trait: npc.pulse.traits[0] || "PULSE match", bond: 4, metAt: "PULSE", avatar: npc.avatar }]
    : state.friends;
  return {
    ...state,
    friends,
    happiness: clamp(state.happiness + happinessChange),
    relationshipScores: { ...(state.relationshipScores || {}), [`pulse:${npcId}`]: next.relationship },
    pulseDating: { ...d, social: socialNext },
  };
}

/** If a scripted chat paused for the day ("text me tomorrow", "rain check"), the NPC messages again once a new day starts. */
export function refreshPulseScript(state: GameState, npcId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  const npc = npcFromId(d, npcId);
  const e = thread?.script?.chat?.s?.ended;
  if (!thread?.script || !npc || thread.status !== "active" || !e || state.day <= thread.lastDay) return state;
  const prev = thread.script.chat.s;
  const lines: string[] = Array.isArray(e.nextDay) && e.nextDay.length ? e.nextDay : ["hey. how's your day going?"];
  let next: DatingChatThread;
  try {
    next = newScriptSession(state, npc, thread, lines[(state.day + thread.script.session) % lines.length], { flags: prev.flags, spark: (Number(prev.spark) || 0) * 0.7, rude: prev.counters?.rude ?? 0, trust: thread.trust, plan: !!prev.plan });
  } catch {
    return state;
  }
  return { ...state, pulseDating: { ...d, social: { ...social, chats: { ...social.chats, [npcId]: next } } } };
}

export interface ReplyChoice { id: string; label: string; approach: "warm" | "playful" | "direct" | "pushy" | "dishonest" | "apologetic" }
export const PULSE_REPLY_CHOICES: ReplyChoice[] = [
  { id: "curious", label: "Ask about something on their profile", approach: "warm" },
  { id: "joke", label: "Break the ice with a joke", approach: "playful" },
  { id: "flirt", label: "Be confidently flirty", approach: "direct" },
  { id: "listen", label: "Show genuine interest and listen", approach: "warm" },
  { id: "push", label: "Demand to know what they're hiding", approach: "pushy" },
  { id: "lie", label: "Make something up to impress them", approach: "dishonest" },
  { id: "apologise", label: "Apologise and explain yourself", approach: "apologetic" },
  { id: "tell_pi", label: "Tell her P.I. uncovered it", approach: "direct" },
  { id: "rumour", label: "Say you heard it from someone", approach: "dishonest" },
];

function npcReaction(npc: DatingNpc, approach: ReplyChoice["approach"], thread: DatingChatThread, charisma = 0): { text: string; delta: number; trust: number } {
  const charm = clamp(charisma * 2, 0, 20);
  const p = npc.pulse.personality;
  const empathy = p.empathy, patience = p.patience, humour = p.humour, confidence = p.confidence;
  if (approach === "warm") return { text: empathy > 65 ? "I like that you actually asked. Most people just talk about themselves." : "That's a good question. Let me think.", delta: 5 + empathy * .04, trust: 5 };
  if (approach === "playful") return humour > 60 ? { text: "Okay, that actually made me laugh. Points for that.", delta: 7, trust: 2 } : { text: "Haha. You're certainly committed to the bit.", delta: 2, trust: 0 };
  if (approach === "direct") return confidence > 60 ? { text: "I appreciate someone who knows what they want.", delta: 6 + charm * .15, trust: 2 + charm * .1 } : { text: "You're moving a little fast, don't you think?", delta: -3 + charm * .1, trust: -2 };
  if (approach === "pushy") return patience > 60 ? { text: "That's a pretty intense question for someone I just met.", delta: -8, trust: -10 } : { text: "Don't talk to me like that. We're done.", delta: -25, trust: -25 };
  if (approach === "dishonest") return { text: "Something about that story doesn't add up. Why lie?", delta: -12, trust: -20 };
  return { text: "I appreciate you saying that. Let's talk.", delta: 4 + charm * .15, trust: 8 + charm * .25 };
}

export function choosePulseReply(state: GameState, npcId: string, choiceId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  const npc = npcFromId(d, npcId);
  const choice = PULSE_REPLY_CHOICES.find((x) => x.id === choiceId);
  if (!thread || !npc || !choice || thread.status !== "active") return state;
  if (thread.stage === 3) {
    const confrontation = choiceId === "apologise"
      ? { reply: "I appreciate you apologising, but this is a lot to take in. I need to think about it.", delta: 3, trust: 5, status: "active" as const }
      : choiceId === "tell_pi"
        ? { reply: "So you let an app dig into my family? That's not exactly reassuring.", delta: -12, trust: -18, status: "active" as const }
        : { reply: "You heard it from someone? You don't even know if it's true, do you?", delta: -15, trust: -20, status: "rejected" as const };
    let next = message(thread, "player", choice.label, state.day);
    next = message(next, "npc", confrontation.reply, state.day);
    next = { ...next, stage: 4, relationship: clamp(next.relationship + confrontation.delta), trust: clamp(next.trust + confrontation.trust), status: confrontation.status };
    const updated = { ...social, chats: { ...social.chats, [npcId]: next } };
    const flag: PiFlag = { id: `${npcId}:confront:${state.day}`, npcId, severity: choiceId === "apologise" ? "yellow" : "red", title: "Confrontation damaged trust", detail: "You confronted your match with sensitive information obtained through a paid investigation. Their response is now part of your relationship history.", day: state.day, source: "investigation" };
    return { ...state, relationshipScores: { ...(state.relationshipScores || {}), [`pulse:${npcId}`]: next.relationship }, pulseDating: { ...d, social: addFlag(updated, flag) } };
  }
  const reaction = npcReaction(npc, choice.approach, thread, state.skills?.charisma?.level ?? 0);
  let next = message(thread, "player", choice.label, state.day);
  next = message(next, "npc", reaction.text, state.day);
  next = { ...next, relationship: clamp(next.relationship + reaction.delta), trust: clamp(next.trust + reaction.trust), stage: next.stage + 1 };
  let socialNext = social;
  const flags: PiFlag[] = [];
  if (choice.approach === "warm" || choice.approach === "apologetic") flags.push({ id: `${npcId}:green:${state.day}:${next.stage}`, npcId, severity: "green", title: "Respectful communication", detail: "You showed interest and gave the other person room to respond.", day: state.day, source: "conversation" });
  if (choice.approach === "pushy") flags.push({ id: `${npcId}:yellow:${state.day}:${next.stage}`, npcId, severity: "yellow", title: "You came on too strong", detail: "You pressured your match instead of respecting their boundaries. A sincere apology and higher Charisma can help repair trust, but forgiveness is not guaranteed.", day: state.day, source: "conversation" });
  if (choice.approach === "dishonest") flags.push({ id: `${npcId}:red:${state.day}:${next.stage}`, npcId, severity: "red", title: "Trust concern: misleading claim", detail: "You chose to make something up to impress this match. Trust has fallen.", day: state.day, source: "conversation" });
  for (const f of flags) socialNext = addFlag(socialNext, f);
  if (next.relationship <= 20 || next.trust <= 15) {
    next = { ...next, status: "blocked" };
    next = message(next, "npc", "I don't think we should keep talking. Please don't message me again.", state.day);
  } else if (next.stage >= 3) {
    const fit = compatibility(d.profile, npc).percent;
    const intentFit = d.profile.intent === npc.intent ? 1 : 0;
    const score = next.relationship * .42 + next.trust * .28 + fit * .2 + intentFit * 10;
    if (d.profile.intent === "friendship" || npc.intent === "friendship") next = { ...next, status: score >= 53 ? "friendship" : "rejected" };
    else if (d.profile.intent === "one_night" && npc.intent === "one_night") next = { ...next, status: score >= 60 ? "one_night_offer" : "rejected" };
    else next = { ...next, status: score >= 56 ? "date_offer" : "rejected" };
    const ending = next.status === "date_offer" ? "I'd like to meet in person. Would you be up for a date?" : next.status === "friendship" ? "I think you're cool. I'd be happy to be friends." : next.status === "one_night_offer" ? "We're on the same page. Would you like to spend tonight together?" : "I don't think we're quite on the same wavelength. I wish you the best.";
    next = message(next, "npc", ending, state.day);
  }
  socialNext = { ...socialNext, chats: { ...socialNext.chats, [npcId]: next } };
  socialNext = logBehaviour(socialNext, npcId, state.day, `conversation_${choice.approach}`, `You chose: ${choice.label}. ${reaction.text}`, choice.approach === "pushy" || choice.approach === "dishonest" ? "red" : "green");
  const happinessChange = ["friendship"].includes(next.status) ? 2 : next.status === "blocked" ? -2 : 0;
  const friends = next.status === "friendship" && !state.friends.some((f) => f.name === npc.name)
    ? [...state.friends, { name: npc.name, trait: npc.pulse.traits[0] || "PULSE match", bond: 4, metAt: "PULSE", avatar: npc.avatar }]
    : state.friends;
  return {
    ...state,
    friends,
    happiness: clamp(state.happiness + happinessChange),
    relationshipScores: { ...(state.relationshipScores || {}), [`pulse:${npcId}`]: next.relationship },
    pulseDating: { ...d, social: socialNext },
  };
}

export function resolvePulseDateOffer(state: GameState, npcId: string, accept: boolean): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  if (!thread || thread.status !== "date_offer") return state;
  const nextStatus: DatingChatStatus = accept ? "date" : "declined";
  let next = message(thread, "player", accept ? "I'd like to. Let's plan something." : "Thank you, but I don't think I'd like to meet up.", state.day);
  next = message(next, "npc", accept ? "Great. Let's figure out a time and somewhere we both like." : "No problem. Thanks for telling me.", state.day);
  next = { ...next, status: nextStatus };
  const nextSocial = logBehaviour({ ...social, chats: { ...social.chats, [npcId]: next } }, npcId, state.day, accept ? "date_accepted" : "date_declined", accept ? "You agreed to meet in person." : "You declined the date invitation.", accept ? "green" : "yellow");
  return { ...state, happiness: clamp(state.happiness + (accept ? 2 : 0)), relationshipScores: { ...(state.relationshipScores || {}), [`pulse:${npcId}`]: next.relationship }, pulseDating: { ...d, social: nextSocial } };
}

export function resolvePulseOneNightOffer(state: GameState, npcId: string, accept: boolean): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  if (!thread || thread.status !== "one_night_offer") return state;
  const nextStatus: DatingChatStatus = accept ? "one_night" : "declined";
  let next = message(thread, "player", accept ? "I'd like that." : "I don't think that's for me, but thank you for asking.", state.day);
  next = message(next, "npc", accept ? "Okay. Let's make sure we're both comfortable and clear about what this is." : "No worries. Thanks for being honest.", state.day);
  next = { ...next, status: nextStatus };
  return { ...state, happiness: clamp(state.happiness + (accept ? 2 : 0)), relationshipScores: { ...(state.relationshipScores || {}), [`pulse:${npcId}`]: next.relationship }, pulseDating: { ...d, social: { ...social, chats: { ...social.chats, [npcId]: next } } } };
}

export function tryPulseSecondChance(state: GameState, npcId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const thread = social.chats[npcId];
  const npc = npcFromId(d, npcId);
  if (!thread || !npc || thread.status !== "rejected" || state.day < thread.lastDay + 3 || thread.relationship < 25) return state;
  const chance = clamp((npc.pulse.personality.empathy * .35 + npc.pulse.personality.patience * .35 + thread.trust * .3 - 25) / 100, 0.05, 0.72);
  if (makeRng(`second-chance:${npcId}:${thread.lastDay}`)() > chance) {
    const attempted = { ...thread, secondChanceDay: state.day };
    return { ...state, pulseDating: { ...d, social: { ...social, chats: { ...social.chats, [npcId]: attempted } } } };
  }
  const reopen = "Hey. I've been thinking about our conversation. Maybe I was a little harsh. Want to try again?";
  let next: DatingChatThread = { ...thread, status: "active", stage: thread.script ? 0 : 1, secondChanceDay: state.day, lastDay: state.day };
  try {
    next = thread.script ? newScriptSession(state, npc, next, reopen, { trust: thread.trust }) : message(next, "npc", reopen, state.day);
  } catch {
    next = message(next, "npc", reopen, state.day);
  }
  return { ...state, pulseDating: { ...d, social: { ...social, chats: { ...social.chats, [npcId]: next } } } };
}

export function investigateWithBlackLabel(state: GameState, npcId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile || state.money < BLACK_LABEL_PRICE) return state;
  const social = ensurePulseSocial(d);
  if (!social.matches.includes(npcId) || social.reports[npcId]) return state;
  const npc = npcFromId(d, npcId);
  if (!npc) return state;
  const rng = makeRng(`black-label:${d.poolSeed}:${npcId}`);
  const findings = [
    npc.intel.familyCrimeConnection ? { finding: "A close family member has a documented connection to organized crime.", confrontation: "Wait. So someone in your family is connected to organized crime?" } : null,
    npc.intel.seeingSomeone ? { finding: "This person has recently been seeing someone else while presenting themselves as single.", confrontation: "I found out you've been seeing someone else. Is that true?" } : null,
    npc.intel.recentBreakup ? { finding: "This person recently ended a serious relationship and may not be ready for another.", confrontation: "Are you actually ready to date again? I heard about your recent breakup." } : null,
  ].filter((x): x is { finding: string; confrontation: string } => !!x);
  const picked = findings.length ? findings[Math.floor(rng() * findings.length)] : {
    finding: "The report found no significant verified discrepancy in the limited records available.",
    confrontation: "I paid for a report about you. It didn't turn up anything conclusive.",
  };
  const report: BlackLabelReport = { npcId, day: state.day, finding: picked.finding, confrontation: picked.confrontation, status: "unconfronted" };
  const updated = { ...social, reports: { ...social.reports, [npcId]: report }, flags: [...social.flags, { id: `${npcId}:intel:${state.day}`, npcId, severity: "yellow" as const, title: "Black Label investigation", detail: "You purchased a restricted intelligence report. This crosses a serious privacy boundary if the match discovers it.", day: state.day, source: "investigation" as const }] };
  const recorded = logBehaviour(updated, npcId, state.day, "black_label_investigation", "You purchased a restricted P.I. Black Label report about this match.", "yellow");
  return { ...state, money: state.money - BLACK_LABEL_PRICE, pulseDating: { ...d, social: recorded } };
}

export function confrontBlackLabel(state: GameState, npcId: string): GameState {
  const d = state.pulseDating;
  if (!d?.profile) return state;
  const social = ensurePulseSocial(d);
  const report = social.reports[npcId];
  if (!report || report.status === "confronted") return state;
  const started = startPulseChat(state, npcId, report.confrontation);
  if (!started.pulseDating) return started;
  const updated = ensurePulseSocial(started.pulseDating);
  return {
    ...started,
    pulseDating: {
      ...started.pulseDating,
      social: {
        ...updated,
        reports: { ...updated.reports, [npcId]: { ...report, status: "confronted" } },
      },
    },
  };
}

export function sanitizePulseSocial(raw: unknown): PulseSocialState {
  if (!raw || typeof raw !== "object") return emptySocial();
  return ensurePulseSocial({ social: raw });
}
