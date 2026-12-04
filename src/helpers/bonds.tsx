// Bonds: the give and take of relationships over time.
//
// * Neglect: relationshipDecay works out the drift each morning; this file records every visit, call and text.
// * Invitations: close friends and family invite you to things (a birthday at the restaurant, a run in the park).
//   Accept and turn up, and it becomes a memory. Accept and don't show, and you'll hear about it.
// * Fights: missed plans and long neglect start arguments. Apologise, bring a gift or give them space.
// * Memories: the moments that mattered, kept on each person's profile.
// * Moving in: a serious partner can move in with you. Bills split, evenings warmer, the odd row about the dishes.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { buildContacts } from "./relationships";
import type { ContactRef } from "./relationships";
import { relationshipOf, resolveTarget, talkProfile, targetFromKey } from "./pulseTalk";
import { currentScore, missedPlanSeverity, noteContact, nudgeRelationship, tickRelationshipDecay, driftOf } from "./relationshipDecay";
import { hypeContacts, profileOf } from "./hypeMessaging";
import { npcFromId } from "./pulseDating";
import { ensurePulseSocial } from "./pulseSocial";
import { formatDateShort } from "./hypertonCalendar";
import { outfitSocialBonus } from "./housing";
import type { CalendarEntry } from "./hypertonCalendar";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
const clamp = (n: number) => Math.max(0, Math.min(100, n));

// ---------------------------------------------------------------------------------------------------------------
// State

export type InviteStatus = "pending" | "accepted" | "declined" | "attended" | "missed";
export interface Invite {
  id: string; key: string; display: string; title: string; place: string; day: number; hour: number; cost: number; status: InviteStatus;
  /** A plan the player made (rather than an invitation they received). */
  mine?: boolean;
  /** Hangout activity id, for plans the player made. */
  activity?: string;
  /** The day the player asked. One ask per person per day. */
  askedDay?: number;
}
export interface Fight { id: string; key: string; display: string; day: number; reason: string; tried: number }
export interface Memory { key: string; day: number; text: string }
export interface LivingWith { npcId: string; name: string; since: number }

export interface BondsState {
  invites: Invite[];
  fights: Fight[];
  memories: Memory[];
  livingWith: LivingWith | null;
  seq: number;
}

export function emptyBonds(): BondsState {
  return { invites: [], fights: [], memories: [], livingWith: null, seq: 1 };
}

const STATUSES: InviteStatus[] = ["pending", "accepted", "declined", "attended", "missed"];
export function sanitizeBonds(raw: unknown): BondsState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<BondsState>;
  const str = (x: unknown) => typeof x === "string";
  const num = (x: unknown) => Number.isFinite(x);
  return {
    invites: Array.isArray(r.invites) ? r.invites.filter((i) => i && str(i.id) && str(i.key) && str(i.title) && str(i.place) && num(i.day) && num(i.hour) && STATUSES.includes(i.status)).map((i) => ({ ...i, display: str(i.display) ? i.display : i.key, cost: Number(i.cost) || 0 })).slice(-30) : [],
    fights: Array.isArray(r.fights) ? r.fights.filter((f) => f && str(f.id) && str(f.key) && str(f.reason) && num(f.day)).map((f) => ({ ...f, display: str(f.display) ? f.display : f.key, tried: Number(f.tried) || 0 })).slice(-10) : [],
    memories: Array.isArray(r.memories) ? r.memories.filter((m) => m && str(m.key) && str(m.text) && num(m.day)).slice(-80) : [],
    livingWith: r.livingWith && str(r.livingWith.npcId) && str(r.livingWith.name) && num(r.livingWith.since) ? { npcId: r.livingWith.npcId, name: r.livingWith.name, since: r.livingWith.since } : null,
    seq: Math.max(1, Math.round(Number(r.seq) || 1)),
  };
}

const bondsOf = (s: GameState): BondsState => s.bonds ?? emptyBonds();
function setBonds(s: GameState, patch: Partial<BondsState>): void {
  s.bonds = { ...bondsOf(s), ...patch };
}

function keyed(s: GameState, key: string) {
  const c = hypeContacts(s).find((x) => x.key === key);
  return c ?? { key, group: key.startsWith("family:") ? "family" as const : key.startsWith("workplace:") ? "work" as const : key.startsWith("local:") ? "local" as const : "friend" as const, family: key.startsWith("family:") };
}
function nudge(s: GameState, key: string, delta: number): void {
  nudgeRelationship(s, keyed(s, key), delta);
}
export function addMemory(s: GameState, key: string, text: string): void {
  const b = bondsOf(s);
  setBonds(s, { memories: [...b.memories, { key, day: s.day, text }].slice(-80) });
}

// ---------------------------------------------------------------------------------------------------------------
// Contact tracking (feeds relationshipDecay)

/** After any action: a friendly visit, call or social interaction counts as being in touch. */
export function noteContactFromAction(s: GameState, actionId: string, failed: boolean, scoreBefore: Record<string, number>): void {
  if (failed) return;
  const parts = actionId.split(":");
  const [type] = parts;
  let key: string | null = null;
  if (type === "talk" || type === "call" || type === "social") key = resolveTarget(s, parts[2] ?? "", parts.slice(3).join(":"))?.key ?? null;
  else if (type === "npc" && parts[1] === "hi") key = parts.slice(2).join(":");
  if (!key) return;
  const t = targetFromKey(s, key);
  const now = t ? relationshipOf(s, t) : 0;
  const before = scoreBefore[key];
  if (typeof before === "number" && now < before) return; // an argument isn't "keeping in touch"
  s.relationshipDecay = noteContact(s.relationshipDecay, s.day, key, "visit");
}

/** A Hype text slows the drift. */
export function noteText(s: GameState, key: string): void {
  s.relationshipDecay = noteContact(s.relationshipDecay, s.day, key, "text");
}

// ---------------------------------------------------------------------------------------------------------------
// Invitations

const INVITE_KINDS = [
  { title: "birthday drinks", place: "restaurant", hour: 19, cost: 15, friend: true },
  { title: "a gig at the studio", place: "studio", hour: 20, cost: 10, friend: true },
  { title: "an early run in the park", place: "park", hour: 8, cost: 0, friend: true },
  { title: "a night out Downtown", place: "downtown", hour: 20, cost: 20, friend: true },
  { title: "a family lunch", place: "restaurant", hour: 13, cost: 15, friend: false },
  { title: "a walk in the park", place: "park", hour: 16, cost: 0, friend: false },
] as const;
export const INVITE_WINDOW = 3;

// ---------------------------------------------------------------------------------------------------------------
// Planning a hangout yourself

export interface Hangout { id: string; label: string; title: string; place: string; cost: number; hours: number[]; memory: string }
export const HANGOUTS: Hangout[] = [
  { id: "coffee", label: "Coffee", title: "coffee", place: "restaurant", cost: 8, hours: [9, 13, 16], memory: "Coffee with {name} that turned into three hours." },
  { id: "dinner", label: "Dinner", title: "dinner", place: "restaurant", cost: 25, hours: [18, 20], memory: "Dinner with {name}. You split dessert and argued about the bill." },
  { id: "walk", label: "Park walk", title: "a walk in the park", place: "park", cost: 0, hours: [8, 12, 17], memory: "A long walk in City Park with {name}. The ducks were rude." },
  { id: "workout", label: "Workout", title: "a workout", place: "gym", cost: 5, hours: [7, 18], memory: "Spotted {name} at the gym. Neither of you could walk the next day." },
  { id: "jam", label: "Jam session", title: "a jam session", place: "studio", cost: 10, hours: [14, 19], memory: "A jam session with {name}. Terrible. Brilliant. Recorded on a phone." },
  { id: "nightout", label: "Night out", title: "a night out Downtown", place: "downtown", cost: 20, hours: [19, 21], memory: "A night out Downtown with {name}. Some of it is a blur." },
];
export const hangoutById = (id: string | undefined) => HANGOUTS.find((h) => h.id === id);

/** People you can make plans with: family in the city, friends and coworkers. */
export function planTargets(s: GameState): ContactRef[] {
  const c = buildContacts(s);
  return [...c.family, ...c.friends, ...c.work].filter((x) => !x.special && !x.distant);
}

/** Why you can't ask this person right now, or "" if you can. */
export function planBlocker(s: GameState, key: string): string {
  const b = bondsOf(s);
  const name = planTargets(s).find((c) => c.key === key)?.display ?? "They";
  if (b.invites.some((i) => i.key === key && i.status === "accepted" && i.day >= s.day)) return `You already have plans with ${name}.`;
  if (b.invites.some((i) => i.key === key && i.mine && i.askedDay === s.day)) return `You already asked ${name} today. Try again tomorrow.`;
  return "";
}

function planHangout(s: GameState, rest: string[], rng: () => number): Res {
  const [activityId, offsetRaw, hourRaw, ...keyParts] = rest;
  const key = keyParts.join(":");
  const h = hangoutById(activityId);
  const contact = planTargets(s).find((c) => c.key === key);
  const offset = Number(offsetRaw);
  const hour = Number(hourRaw);
  if (!h) return no("Pick something to do.");
  if (!contact) return no("You can't make plans with them.");
  if (!Number.isInteger(offset) || offset < 0 || offset > 6) return no("Pick a day this week.");
  if (!h.hours.includes(hour)) return no("Pick one of the times on offer.");
  if (offset === 0 && hour <= s.hour) return no("That time has already passed today.");
  const blocked = planBlocker(s, key);
  if (blocked) return no(blocked);
  const b = bondsOf(s);
  const day = s.day + offset;
  const score = (() => { try { return currentScore(s, contact); } catch { return 50; } })();
  const upset = !!fightWith(s, key);
  const chance = upset ? 0.05 : Math.max(0.1, Math.min(0.95, (score - 15) / 60 + (contact.family ? 0.15 : 0)));
  const yes = rng() < chance;
  const first = contact.display.split(" ")[0];
  const invite: Invite = { id: `inv${b.seq}`, key, display: contact.display, title: h.title, place: h.place, day, hour, cost: h.cost, status: yes ? "accepted" : "declined", mine: true, activity: h.id, askedDay: s.day };
  setBonds(s, { invites: [...b.invites, invite].slice(-30), seq: b.seq + 1 });
  const when = `${offset === 0 ? "today" : offset === 1 ? "tomorrow" : formatDateShort(day)} at ${String(hour).padStart(2, "0")}:00`;
  if (!yes) {
    const why = upset ? `${first} reads your message and doesn't answer. They're still upset with you.`
      : score < 35 ? `${first} says they're busy. You get the feeling they'd say that whenever.`
      : `${first} can't make ${when}. "Ask me again another day?"`;
    return { message: why, hours: 0, energy: 0 };
  }
  nudge(s, key, 1);
  return { message: `${first} says yes: ${h.title}, ${when}${h.cost ? ` (about $${h.cost})` : ""}. It's on your calendar. Be at the ${h.place === "downtown" ? "Downtown strip" : h.place} on time.`, hours: 0, energy: 0 };
}

function newInvites(s: GameState, logs: string[]): void {
  let contacts: ContactRef[] = [];
  try { const c = buildContacts(s); contacts = [...c.family, ...c.friends].filter((x) => !x.distant); } catch { return; }
  const b = bondsOf(s);
  const open = b.invites.filter((i) => i.status === "pending" || i.status === "accepted");
  if (open.length >= 2) return;
  for (const c of contacts) {
    if (open.some((i) => i.key === c.key)) continue;
    const t = targetFromKey(s, c.key);
    if (!t || relationshipOf(s, t) < 50) continue;
    const roll = hash(`${c.key}|invite|${s.day}`);
    if (roll % 10 !== 0) continue;
    const kinds = INVITE_KINDS.filter((k) => k.friend === !c.family);
    const k = kinds[(roll >>> 4) % kinds.length];
    const day = s.day + 2 + ((roll >>> 8) % 3);
    const invite: Invite = { id: `inv${b.seq}`, key: c.key, display: c.display, title: k.title, place: k.place, day, hour: k.hour, cost: k.cost, status: "pending" };
    setBonds(s, { invites: [...bondsOf(s).invites, invite].slice(-30), seq: bondsOf(s).seq + 1 });
    if (s.hype) {
      const now = (s.day - 1) * 24 + s.hour;
      const text = c.family ? `Are you free for ${k.title} on ${formatDateShort(day)}? It would mean a lot.` : `${formatDateShort(day)}: ${k.title}. You in? Say yes.`;
      s.hype = { ...s.hype, seq: s.hype.seq + 1, pending: [...s.hype.pending, { id: `inv${s.hype.seq}`, key: c.key, dueAt: now + 8, text, kind: "text" }] };
    }
    logs.push(`${c.display} has invited you to ${k.title} on ${formatDateShort(day)}. Answer from the People page.`);
    return;
  }
}

/** Invitations waiting for an answer, or coming up. */
export function openInvites(s: GameState): Invite[] {
  return bondsOf(s).invites.filter((i) => (i.status === "pending" || i.status === "accepted") && i.day >= s.day);
}

/** An accepted invitation happening here, right now. */
export function inviteHere(s: GameState): Invite | null {
  return bondsOf(s).invites.find((i) => i.status === "accepted" && i.day === s.day && i.place === s.location && s.hour >= i.hour && s.hour < i.hour + INVITE_WINDOW) ?? null;
}

/** Accepted invites show on the Calendar. */
export function inviteCalendarEntries(s: GameState): CalendarEntry[] {
  return bondsOf(s).invites.filter((i) => i.status === "accepted" || i.status === "attended").map((i) => ({ id: `invite:${i.id}`, kind: "event", title: `${i.display}: ${i.title}`, note: `${String(i.hour).padStart(2, "0")}:00`, recurrence: "once", day: i.day }));
}

// ---------------------------------------------------------------------------------------------------------------
// Fights

const FIGHT_LINES: Record<string, string> = {
  missed: "You said you'd come. You didn't. They waited.",
  neglect: "They feel like you've forgotten they exist.",
  dishes: "Nobody has done the dishes in four days. It's become about more than the dishes.",
};

function startFight(s: GameState, key: string, display: string, reason: keyof typeof FIGHT_LINES, logs: string[]): void {
  const b = bondsOf(s);
  if (b.fights.some((f) => f.key === key)) return;
  setBonds(s, { fights: [...b.fights, { id: `f${b.seq}`, key, display, day: s.day, reason: FIGHT_LINES[reason], tried: 0 }], seq: b.seq + 1 });
  logs.push(`${display} is upset with you. ${FIGHT_LINES[reason]}`);
}

export function fightWith(s: GameState, key: string): Fight | null {
  return bondsOf(s).fights.find((f) => f.key === key) ?? null;
}
export const activeFights = (s: GameState) => bondsOf(s).fights;

// ---------------------------------------------------------------------------------------------------------------
// Moving in

export function partnerOf(s: GameState): { npcId: string; name: string; relationship: number; since: number } | null {
  if (!s.pulseDating) return null;
  const p = ensurePulseSocial(s.pulseDating).partner;
  if (!p || p.status !== "partner") return null;
  const npc = npcFromId(s.pulseDating, p.npcId);
  return npc ? { npcId: p.npcId, name: npc.name, relationship: p.relationship, since: p.sinceDay } : null;
}

export function canMoveIn(s: GameState): { ok: boolean; why: string } {
  const p = partnerOf(s);
  if (bondsOf(s).livingWith) return { ok: false, why: "You already live together." };
  if (!p) return { ok: false, why: "You need a committed partner first." };
  if (p.relationship < 75) return { ok: false, why: `${p.name} isn't quite there yet (relationship 75+).` };
  if (s.day - p.since < 7) return { ok: false, why: "It's a bit soon. Give it a week together first." };
  return { ok: true, why: "" };
}

/** Move the Pulse partner's bond. */
function adjustPartner(s: GameState, delta: number): void {
  if (!s.pulseDating) return;
  const social = ensurePulseSocial(s.pulseDating);
  if (!social.partner) return;
  s.pulseDating = { ...s.pulseDating, social: { ...social, partner: { ...social.partner, relationship: clamp(social.partner.relationship + delta) } } } as GameState["pulseDating"];
}

/** Household bills are split when you live with someone. */
export const householdShare = (s: GameState) => (bondsOf(s).livingWith ? 0.7 : 1);

// ---------------------------------------------------------------------------------------------------------------
// The daily tick

export function tickBonds(s: GameState, logs: string[]): void {
  // Neglect first.
  try { tickRelationshipDecay(s, hypeContacts(s), profileOf, logs); } catch { /* Decay is best-effort. */ }

  let b = bondsOf(s);
  // Invitations that came and went.
  const invites = b.invites.map((i) => {
    if (i.day >= s.day) return i;
    if (i.status === "accepted") {
      const sev = (() => { try { return missedPlanSeverity(talkProfile(s, i.key)); } catch { return 1; } })();
      nudge(s, i.key, -Math.round(6 * sev));
      startFight(s, i.key, i.display, "missed", logs);
      return { ...i, status: "missed" as const };
    }
    if (i.status === "pending") { nudge(s, i.key, -1); return { ...i, status: "declined" as const }; }
    return i;
  });
  setBonds(s, { invites });

  // Long neglect of someone close starts an argument, now and then.
  try {
    const c = buildContacts(s);
    for (const person of [...c.family, ...c.friends]) {
      const t = targetFromKey(s, person.key);
      if (!t || relationshipOf(s, t) < 45 || driftOf(s, person.key) < 10) continue;
      if (hash(`${person.key}|fight|${s.day}`) % 6 === 0) startFight(s, person.key, person.display, "neglect", logs);
    }
  } catch { /* Fights are best-effort. */ }

  // Unresolved fights wear on the relationship, and fade after a while.
  b = bondsOf(s);
  const fights: Fight[] = [];
  for (const f of b.fights) {
    nudge(s, f.key, -1);
    if (s.day - f.day >= 6) {
      nudge(s, f.key, -4);
      logs.push(`You and ${f.display} never really talked it out. It's quieter between you now.`);
    } else fights.push({ ...f, tried: 0 });
  }
  setBonds(s, { fights });

  // Living together.
  const home = bondsOf(s).livingWith;
  if (home) {
    const p = partnerOf(s);
    if (!p || p.npcId !== home.npcId || p.relationship < 40) {
      setBonds(s, { livingWith: null });
      logs.push(`${home.name} has packed their things and moved out. The flat feels very big.`);
      s.happiness = clamp(s.happiness - 12);
    } else {
      s.happiness = clamp(s.happiness + 1);
      const key = `partner:${home.npcId}`;
      if (hash(`${s.name}|dishes|${s.day}`) % 18 === 0 && !bondsOf(s).fights.some((f) => f.key === key)) startFight(s, key, home.name, "dishes", logs);
    }
  }

  newInvites(s, logs);
}

// ---------------------------------------------------------------------------------------------------------------
// Actions

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

/**
 * `bonds:accept|decline|attend:<inviteId>`, `bonds:apologise|gift|space:<fightId>`, `bonds:movein`, `bonds:moveout`.
 */
export function runBonds(s: GameState, parts: string[], rng: () => number = Math.random): Res {
  const [, a, id] = parts;
  const b = bondsOf(s);
  if (a === "plan") return planHangout(s, parts.slice(2), rng);
  if (a === "accept" || a === "decline" || a === "attend") {
    const inv = b.invites.find((i) => i.id === id);
    if (!inv) return no("That invitation isn't there any more.");
    const set = (status: InviteStatus) => setBonds(s, { invites: bondsOf(s).invites.map((i) => (i.id === inv.id ? { ...i, status } : i)) });
    if (a === "accept") {
      if (inv.status !== "pending") return no("You've already answered.");
      set("accepted");
      nudge(s, inv.key, 2);
      return { message: `You tell ${inv.display} you'll be there: ${inv.title}, ${formatDateShort(inv.day)} at ${String(inv.hour).padStart(2, "0")}:00. It's on your calendar.`, hours: 0, energy: 0 };
    }
    if (a === "decline") {
      if (inv.status !== "pending") return no("You've already answered.");
      set("declined");
      nudge(s, inv.key, -1);
      return { message: `You let ${inv.display} know you can't make it. They say it's fine. It's mostly fine.`, hours: 0, energy: 0 };
    }
    if (inviteHere(s)?.id !== inv.id) return no(`${inv.title[0].toUpperCase()}${inv.title.slice(1)} is at ${inv.place} on ${formatDateShort(inv.day)} from ${String(inv.hour).padStart(2, "0")}:00.`);
    if (s.money < inv.cost) return no(`You need $${inv.cost}.`);
    s.money -= inv.cost;
    set("attended");
    nudge(s, inv.key, 8 + outfitSocialBonus(s));
    s.relationshipDecay = noteContact(s.relationshipDecay, s.day, inv.key, "hangout", (s.day - 1) * 24 + s.hour);
    s.happiness = clamp(s.happiness + 10);
    const planned = inv.mine ? hangoutById(inv.activity) : undefined;
    const first = inv.display.split(" ")[0];
    addMemory(s, inv.key, planned ? planned.memory.replace("{name}", first) : `${inv.title[0].toUpperCase()}${inv.title.slice(1)}. You turned up.`);
    return { message: planned ? `You and ${first}: ${inv.title}. Time goes quicker than it should.` : `You made it to ${inv.display}'s ${inv.title}. It's one of those evenings you'll both remember.`, hours: 2, energy: 6 };
  }
  if (a === "apologise" || a === "gift" || a === "space") {
    const f = b.fights.find((x) => x.id === id);
    if (!f) return no("That's already behind you.");
    const resolve = () => setBonds(s, { fights: bondsOf(s).fights.filter((x) => x.id !== f.id) });
    const partner = f.key.startsWith("partner:");
    const bump = (d: number) => {
      if (partner) adjustPartner(s, d);
      else nudge(s, f.key, d);
    };
    if (a === "apologise") {
      if (f.tried > 0) return no(`Give ${f.display} a little time before you try again.`);
      const t = partner ? null : targetFromKey(s, f.key);
      const score = t ? relationshipOf(s, t) : 60;
      const chance = Math.min(0.9, 0.45 + (s.skills.charisma?.level ?? 0) * 0.06 + score / 400);
      if (rng() < chance) {
        resolve();
        bump(5);
        addMemory(s, f.key, "A fight, and then making up properly.");
        return { message: `You say sorry and mean it. ${f.display} softens. "Okay. Thank you." Things feel better than before.`, hours: 1, energy: 2 };
      }
      setBonds(s, { fights: bondsOf(s).fights.map((x) => (x.id === f.id ? { ...x, tried: 1 } : x)) });
      bump(-3);
      return { message: `It comes out wrong. ${f.display} isn't ready to hear it yet.`, hours: 1, energy: 2 };
    }
    if (a === "gift") {
      if (s.money < 30) return no("You need $30 for a decent peace offering.");
      s.money -= 30;
      resolve();
      bump(2);
      return { message: `Flowers, a card and an awkward smile. ${f.display} rolls their eyes, then hugs you.`, hours: 1, energy: 1 };
    }
    resolve();
    bump(-4);
    return { message: `You agree to give each other some space. It's calmer. It's also a bit colder.`, hours: 0, energy: 0 };
  }
  if (a === "movein") {
    const ok = canMoveIn(s);
    if (!ok.ok) return no(ok.why);
    const p = partnerOf(s)!;
    setBonds(s, { livingWith: { npcId: p.npcId, name: p.name, since: s.day } });
    addMemory(s, `partner:${p.npcId}`, "Moving in together. Boxes everywhere, takeaway on the floor.");
    s.happiness = clamp(s.happiness + 15);
    return { message: `${p.name} says yes before you finish the question. By evening there are boxes everywhere and you're eating takeaway on the floor. Household bills are split from tomorrow.`, hours: 3, energy: 10 };
  }
  if (a === "moveout") {
    const home = b.livingWith;
    if (!home) return no("You live alone.");
    setBonds(s, { livingWith: null });
    adjustPartner(s, -15);
    s.happiness = clamp(s.happiness - 6);
    return { message: `You ask ${home.name} for some space. They move back to their own place. It's quiet. Too quiet, maybe.`, hours: 1, energy: 3 };
  }
  return no("Nothing happens.");
}

export const memoriesOf = (s: GameState, key: string) => bondsOf(s).memories.filter((m) => m.key === key).slice(-4).reverse();
export const livingWithOf = (s: GameState) => bondsOf(s).livingWith;
