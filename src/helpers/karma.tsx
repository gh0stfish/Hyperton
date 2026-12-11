// Karma and repercussions: what you did comes back around, sometimes weeks later.
//
// * Karma is a hidden moral score, -100 (rotten) to +100 (a saint), moved by deeds rather than by fame. It opens
//   and closes storyline choices (helpers/storylines) and tilts luck a little.
// * Deeds are remembered. A bad one can schedule repercussions: a witness recognises you, CCTV surfaces, a victim
//   comes looking for you. A good one can schedule a return: someone you saved pays you back, testifies for you, or
//   tips you off, which can cancel a repercussion before it lands.
// * Some consequences are immediate: an arrest makes your family react (each in their own P.U.L.S.E way), an
//   exposed villain's business gets raided and shut, and an exposed hero with a criminal past falls hard.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { StoryEvent } from "./storyEvents";
import { crimeDef } from "./crime";
import { addFame } from "./heroSystem";
import { isRegistered, revokeLicense } from "./registration";
import { publishNewsArticle } from "./newsSystem";
import { pushNotice } from "./medical";
import { talkProfile } from "./pulseTalk";

export type RepKind = "recognized" | "evidence" | "victim" | "rogue" | "grateful";

export interface Deed { id: string; day: number; tag: string; label: string; good: boolean; weight: number; place: string; masked: boolean }
export interface Repercussion { id: string; kind: RepKind; deedId: string; due: number; label: string; weight: number; place: string }
export interface KarmaEntry { day: number; text: string; good: boolean }

export interface KarmaState {
  v: 1;
  /** -100..100 */
  karma: number;
  deeds: Deed[];
  pending: Repercussion[];
  /** People you saved who owe you one: each can cancel a repercussion. */
  goodwill: number;
  history: KarmaEntry[];
  /** Business raids so far: the second one revokes the licence. */
  raids: number;
  /** Day the family last reacted to an arrest. */
  familyDay: number;
  seq: number;
}

export const emptyKarma = (): KarmaState => ({ v: 1, karma: 0, deeds: [], pending: [], goodwill: 0, history: [], raids: 0, familyDay: -999, seq: 0 });
const n = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const KINDS: RepKind[] = ["recognized", "evidence", "victim", "rogue", "grateful"];

export function sanitizeKarma(raw: unknown): KarmaState {
  const e = emptyKarma();
  if (!raw || typeof raw !== "object") return e;
  const r = raw as Partial<KarmaState>;
  return {
    v: 1,
    karma: clamp(Math.round(n(r.karma)), -100, 100),
    deeds: Array.isArray(r.deeds) ? r.deeds.filter((d) => d && typeof d.id === "string" && typeof d.tag === "string").slice(-40) : [],
    pending: Array.isArray(r.pending) ? r.pending.filter((p) => p && typeof p.id === "string" && KINDS.includes(p.kind) && Number.isFinite(p.due)).slice(-20) : [],
    goodwill: clamp(Math.round(n(r.goodwill)), 0, 5),
    history: Array.isArray(r.history) ? r.history.filter((h) => h && typeof h.text === "string").slice(-30) : [],
    raids: Math.max(0, Math.round(n(r.raids))),
    familyDay: Math.round(n(r.familyDay, -999)),
    seq: Math.max(0, Math.round(n(r.seq))),
  };
}
export const karmaOf = (s: GameState): KarmaState => s.karma ?? emptyKarma();

export function karmaLabel(k: number): { label: string; tone: "good" | "ok" | "warn" | "bad" } {
  if (k >= 60) return { label: "Saint of Hyperton", tone: "good" };
  if (k >= 25) return { label: "Good soul", tone: "good" };
  if (k > -25) return { label: "Grey", tone: "ok" };
  if (k > -60) return { label: "Bad news", tone: "warn" };
  return { label: "Rotten to the core", tone: "bad" };
}

/** A small nudge to luck: good karma helps rescues, bad karma makes the city watch you. -0.05..+0.05. */
export const karmaLuck = (s: GameState): number => clamp(karmaOf(s).karma / 2000, -0.05, 0.05);

function note(k: KarmaState, s: GameState, text: string, good: boolean): void {
  k.history = [...k.history, { day: s.day, text, good }].slice(-30);
}

/** Move karma directly (storyline choices use this). */
export function shiftKarma(s: GameState, delta: number, why: string): void {
  const k = { ...karmaOf(s) };
  k.karma = clamp(Math.round(k.karma + delta), -100, 100);
  if (why) note(k, s, `${why} (karma ${delta > 0 ? "+" : ""}${Math.round(delta)})`, delta > 0);
  s.karma = k;
}

function schedule(k: KarmaState, s: GameState, kind: RepKind, deed: Deed, minDays: number, maxDays: number, rng: () => number, label: string): void {
  k.seq += 1;
  k.pending = [...k.pending, { id: `r${k.seq}`, kind, deedId: deed.id, due: s.day + minDays + Math.floor(rng() * (maxDays - minDays + 1)), label, weight: deed.weight, place: deed.place }].slice(-20);
}

const stealthOf = (s: GameState) => {
  const hasCloak = s.inventory.some((i) => i.gear === "cloak" && (i.condition ?? 100) > 0);
  return (hasCloak ? 0.25 : 0) + (s.hero?.persona ? 0.15 : 0);
};

// ---------------------------------------------------------------------------------------------------------------
// Deeds: called after every action with what it did (helpers/storyEvents).
// ---------------------------------------------------------------------------------------------------------------

export function onKarmaEvents(s: GameState, events: StoryEvent[], logs: string[], rng: () => number = Math.random): void {
  if (!events.length) return;
  let k: KarmaState = { ...karmaOf(s) };
  const heroPersona = s.hero?.persona?.alignment === "Hero";
  for (const ev of events) {
    if (ev.kind === "crime" && ev.tag) {
      const d = crimeDef(ev.tag);
      const weight = d?.severity ?? 2;
      k.seq += 1;
      const deed: Deed = { id: `d${k.seq}`, day: s.day, tag: ev.tag, label: d?.name ?? ev.tag, good: false, weight, place: ev.place ?? s.location, masked: !!ev.masked };
      k.deeds = [...k.deeds, deed].slice(-40);
      // A hero who commits crimes is worse than a crook: they know better.
      const loss = weight * (heroPersona ? 3 : 2) + (ev.ok ? 1 : 0);
      k.karma = clamp(k.karma - loss, -100, 100);
      note(k, s, `${deed.label}${ev.ok ? "" : " (botched)"}`, false);
      const stealth = stealthOf(s);
      // Somebody saw more than you think.
      const recog = (ev.identified ? 0.5 : 0.12 + weight * 0.05) * (1 - stealth) * (1 + Math.max(0, -k.karma) / 300);
      if (rng() < recog) schedule(k, s, "recognized", deed, 3, 18, rng, `Someone may have recognised you at ${deed.place}`);
      else if (weight >= 3 && !ev.identified && rng() < 0.2 * (1 - stealth)) schedule(k, s, "evidence", deed, 5, 25, rng, "There may have been a camera");
      if ((d?.category === "violent" || ev.tag === "robbery" || ev.tag === "extortion") && rng() < 0.25) schedule(k, s, "victim", deed, 6, 30, rng, "Someone you hurt hasn't forgotten");
      if (heroPersona && rng() < 0.35) schedule(k, s, "rogue", deed, 4, 20, rng, "The press is asking questions about a hero's night off");
    }
    if (ev.kind === "mission" && (ev.wins ?? 0) > 0) {
      k.seq += 1;
      const deed: Deed = { id: `d${k.seq}`, day: s.day, tag: ev.tag ?? "mission", label: ev.villain ? "A villain job" : "A rescue", good: !ev.villain, weight: ev.wins ?? 1, place: ev.place ?? s.location, masked: !!ev.masked };
      k.deeds = [...k.deeds, deed].slice(-40);
      if (ev.villain) {
        k.karma = clamp(k.karma - 3 - (ev.wins ?? 0), -100, 100);
        note(k, s, "A job for the underworld", false);
        if (rng() < 0.12) schedule(k, s, "recognized", deed, 5, 20, rng, "A witness thinks they know your walk");
      } else {
        k.karma = clamp(k.karma + 2 + (ev.wins ?? 0), -100, 100);
        note(k, s, "Answered a call and helped", true);
        if (rng() < (ev.wins === 2 ? 0.35 : 0.2)) schedule(k, s, "grateful", deed, 5, 30, rng, "Someone you saved is looking for you");
      }
    }
    if (ev.kind === "arrested") { s.karma = k; familyReacts(s, logs, Math.max(1, ev.severity ?? 2), false, rng); k = { ...karmaOf(s) }; }
    if (ev.kind === "exposed") { s.karma = k; onExposed(s, logs, ev.tag === "Villain", rng); k = { ...karmaOf(s) }; }
  }
  s.karma = k;
}

/** A bad deed done inside a storyline (laundering, theft, blackmail): remembered like a crime. */
export function recordDeed(s: GameState, tag: string, label: string, weight: number, rng: () => number = Math.random): void {
  const k: KarmaState = { ...karmaOf(s) };
  k.seq += 1;
  const deed: Deed = { id: `d${k.seq}`, day: s.day, tag, label, good: false, weight, place: s.location, masked: false };
  k.deeds = [...k.deeds, deed].slice(-40);
  k.karma = clamp(k.karma - weight * 2, -100, 100);
  note(k, s, label, false);
  if (rng() < 0.3 + weight * 0.06) schedule(k, s, weight >= 3 ? "recognized" : "evidence", deed, 4, 20, rng, "Loose ends from a deal you made");
  s.karma = k;
}

// ---------------------------------------------------------------------------------------------------------------
// Family: every relative reacts in their own way.
// ---------------------------------------------------------------------------------------------------------------

const familyKey = (name: string) => `family:${name.trim().toLocaleLowerCase()}`;
function family(s: GameState): { key: string; name: string; parent: boolean }[] {
  const out: { key: string; name: string; parent: boolean }[] = [];
  for (const line of s.lore?.parents ?? []) {
    const m = line.match(/^(Mom|Dad|Grandma|Grandpa|Your guardian)\b/);
    out.push({ key: familyKey(line), name: m ? (m[1] === "Your guardian" ? "Your guardian" : m[1]) : line, parent: true });
  }
  for (const sib of s.lore?.siblings ?? []) out.push({ key: familyKey(sib.name), name: sib.name.split(/\s+/)[0], parent: false });
  return out;
}

const REACT = {
  support: {
    parent: ["{who} calls the second they hear: \"I don't care what they say. You're still my child. I'm coming down there.\"", "{who} sends a long message that ends: \"We'll get through this. Eat something.\""],
    sibling: ["{who} texts: \"You absolute idiot. I've got your back. Obviously.\"", "{who} shows up with snacks and a terrible joke. Somehow it helps."],
  },
  hurt: {
    parent: ["{who} doesn't call. Just one text: \"I raised you better than this.\"", "{who} cries on the phone and asks where they went wrong."],
    sibling: ["{who} goes quiet. When they do reply, it's just: \"Seriously?\"", "{who} says Mum and Dad haven't stopped crying. Thanks for that."],
  },
  furious: {
    parent: ["{who} hangs up on you. Then calls back to shout some more.", "{who} tells you not to come home for the holidays."],
    sibling: ["{who} blocks you everywhere. Your cousins hear about it before you do.", "{who} posts a long, pointed message about 'family who embarrass family'."],
  },
} as const;
type ReactBand = keyof typeof REACT;

/** Each relative's reaction depends on their P.U.L.S.E personality, how close you are, and how bad it is. */
export function familyReacts(s: GameState, logs: string[], severity: number, villainExposed: boolean, rng: () => number = Math.random): string[] {
  const k = { ...karmaOf(s) };
  if (s.day - k.familyDay < 20 && !villainExposed) return [];
  const lines: string[] = [];
  for (const f of family(s)) {
    let rel = s.relationshipScores?.[f.key];
    if (typeof rel !== "number") rel = 55;
    let empathy = 50, trust = 50, control = 50;
    try { const p = talkProfile(s, f.key).personality; empathy = p.empathy; trust = p.trust; control = p.emotionalControl; } catch { /* Default temperament. */ }
    const score = empathy * 0.35 + trust * 0.2 + control * 0.15 + rel * 0.4 - severity * 9 - (villainExposed ? 25 : 0) + rng() * 16 - 38;
    const band: ReactBand = score >= 12 ? "support" : score >= -6 ? "hurt" : "furious";
    const pool = REACT[band][f.parent ? "parent" : "sibling"];
    lines.push(pool[Math.floor(rng() * pool.length)].replace("{who}", f.name));
    const delta = band === "support" ? 2 : band === "hurt" ? -8 - severity : -16 - severity * 2;
    s.relationshipScores = { ...s.relationshipScores, [f.key]: clamp(rel + delta) };
  }
  // Partners take it hard too.
  if (s.romance?.bonds?.length) {
    s.romance = { ...s.romance, bonds: s.romance.bonds.map((b) => (["dating", "exclusive", "engaged", "married"].includes(b.stage) ? { ...b, love: clamp(b.love - severity * (villainExposed ? 8 : 4)) } : b)) };
  }
  if (!lines.length) return [];
  k.familyDay = s.day;
  s.karma = k;
  logs.push(`Your family hears about it. ${lines.join(" ")}`);
  pushNotice(s, { kind: "report", tone: "warning", title: "Your family knows", body: lines.join(" ") });
  return lines;
}

// ---------------------------------------------------------------------------------------------------------------
// Exposure: what your record says about you once everyone knows who you are.
// ---------------------------------------------------------------------------------------------------------------

function onExposed(s: GameState, logs: string[], villain: boolean, rng: () => number): void {
  const name = s.hero?.persona?.name ?? s.name;
  const crimes = s.crime?.committed ?? 0;
  if (villain) {
    familyReacts(s, logs, 4, true, rng);
    raidBusinesses(s, logs, true, `${name} is ${s.name}`);
    return;
  }
  if (crimes > 0 || (s.crime?.convictions ?? 0) > 0) {
    // A fallen hero: the mask was hiding more than a face.
    s.reputation = clamp(s.reputation - 25);
    if (s.hero) s.hero = { ...s.hero, fame: Math.round(s.hero.fame / 2) };
    let licence = "";
    if (isRegistered(s)) licence = revokeLicense(s, "exposed with a criminal record");
    shiftKarma(s, -10, "Your double life came out");
    familyReacts(s, logs, 3, false, rng);
    try {
      publishNewsArticle(s as never, {
        headline: `${name}'s double life: hero by night, criminal by day`, outletId: "hyperton-daily", category: "Superheroes" as never,
        summary: `${s.name}, unmasked as ${name}, has ${crimes} crime${crimes === 1 ? "" : "s"} on record.`,
        body: `Records seen by this paper link ${s.name} to ${crimes} offences committed out of costume. "We trusted that mask," said one resident.`,
        eventKey: `fallen-${s.name}-${s.day}`, verified: true,
      });
    } catch { /* News is flavour. */ }
    logs.push(`The papers dig into ${s.name}'s past and find the crimes. Reputation −25, fame halved.${licence}`);
    raidBusinesses(s, logs, false, "the owner's criminal record");
  } else {
    s.reputation = clamp(s.reputation + 6);
    shiftKarma(s, 3, "Unmasked with nothing to hide");
    logs.push("The papers dig into your past and find nothing worse than parking tickets. People like you more for it. Reputation +6.");
  }
}

/** The police raid what you own. `severe` revokes trading licences outright. Returns true if anything was hit. */
export function raidBusinesses(s: GameState, logs: string[], severe: boolean, why: string): boolean {
  const k = { ...karmaOf(s) };
  const open = (s.businesses ?? []).filter((b) => b.status === "operating");
  const venture = s.empire?.venture;
  if (!open.length && !venture) return false;
  k.raids += 1;
  const revoke = severe || k.raids >= 2;
  const hit: string[] = [];
  s.businesses = (s.businesses ?? []).map((b) => {
    if (b.status !== "operating") return b;
    const cash = Math.round((b.cash ?? 0) * 0.7);
    hit.push(b.name);
    return revoke
      ? { ...b, status: "closed" as const, cash, reputation: 0 }
      : { ...b, cash, reputation: clamp((b.reputation ?? 40) - 20), sealedUntil: s.day + 7 };
  });
  if (venture) {
    s.empire = { ...s.empire!, venture: { ...venture, mood: Math.max(0.6, venture.mood * (revoke ? 0.6 : 0.8)) } };
    hit.push(venture.name);
  }
  s.karma = k;
  const text = revoke
    ? `Police raid ${hit.join(", ")} over ${why}. Licences revoked: ${open.length ? "your businesses are shut for good" : "investors run"}. 30% of company cash seized.`
    : `Police raid ${hit.join(", ")} over ${why}. Sealed for 7 days, 30% of company cash seized as evidence, customers spooked.`;
  logs.push(text);
  pushNotice(s, { kind: "report", tone: "danger", title: revoke ? "Shut down" : "Police raid", body: text });
  try {
    publishNewsArticle(s as never, {
      headline: revoke ? `${hit[0]} shut down after police raid` : `Police raid ${hit[0]}`, outletId: "market-ledger", category: "Business" as never,
      summary: `Officers searched premises linked to ${s.name}.`, body: `A police spokesperson cited ${why}. ${revoke ? "Trading licences have been revoked." : "The premises are sealed while evidence is reviewed."}`,
      eventKey: `raid-${s.name}-${s.day}`, verified: true,
    });
  } catch { /* News is flavour. */ }
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// Daily: repercussions come due.
// ---------------------------------------------------------------------------------------------------------------

export function tickKarma(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const k0 = karmaOf(s);
  if (!k0.pending.length) return;
  const due = k0.pending.filter((p) => p.due <= s.day);
  if (!due.length) return;
  s.karma = { ...k0, pending: k0.pending.filter((p) => p.due > s.day) };
  for (const r of due.slice(0, 2)) fire(s, r, logs, rng);
  // Anything else that was due waits a day: nobody gets everything at once.
  const rest = due.slice(2).map((r) => ({ ...r, due: s.day + 1 }));
  if (rest.length) s.karma = { ...karmaOf(s), pending: [...karmaOf(s).pending, ...rest] };
}

const owns = (s: GameState) => (s.businesses ?? []).some((b) => b.status === "operating") || !!s.empire?.venture;

function fire(s: GameState, r: Repercussion, logs: string[], rng: () => number): void {
  const k = { ...karmaOf(s) };
  // Someone you once saved returns the favour before trouble lands.
  if (r.kind !== "grateful" && k.goodwill > 0) {
    k.goodwill -= 1;
    s.karma = k;
    logs.push(`A text from an unknown number: "You saved my life once. A detective is asking about ${r.place === "bank" ? "the bank" : "you"}. I told them they had the wrong person." The trouble passes you by.`);
    note(k, s, "Someone you saved covered for you", true);
    s.karma = k;
    return;
  }
  const crime = s.crime;
  if (r.kind === "recognized") {
    if (crime) s.crime = { ...crime, wanted: clamp(crime.wanted + 8 + r.weight * 5) };
    let text = `A witness from ${r.place} picks your face out of a mugshot book. Police attention +${8 + r.weight * 5}.`;
    if (owns(s) && r.weight >= 3) { logs.push(text); raidBusinesses(s, logs, false, "a witness statement"); return; }
    if (s.hero?.persona?.alignment === "Hero" && s.hero.exposure >= 40) { s.hero = { ...s.hero, exposure: clamp(s.hero.exposure + 10) }; text += " A reporter starts wondering why that face looks familiar. Exposure +10."; }
    logs.push(text);
    pushNotice(s, { kind: "report", tone: "warning", title: "Recognised", body: text });
  } else if (r.kind === "evidence") {
    if (crime) s.crime = { ...crime, wanted: clamp(crime.wanted + 15), lastCharge: crime.lastCharge ?? { name: "robbery", severity: r.weight } };
    const text = "CCTV footage from weeks ago turns up on a detective's desk. Police attention +15.";
    logs.push(text);
    pushNotice(s, { kind: "report", tone: "warning", title: "The footage", body: text });
  } else if (r.kind === "victim") {
    if (rng() < 0.5) {
      s.health = clamp(s.health - 12 - r.weight * 3);
      logs.push(`Someone you hurt finds you in a dark street and returns the favour. Health −${12 + r.weight * 3}.`);
    } else {
      const fee = Math.min(Math.max(0, s.money + (s.savings ?? 0)), 300 + r.weight * 250);
      s.money -= Math.min(s.money, fee);
      logs.push(`A civil lawyer's letter: someone you robbed is suing. You settle for $${fee.toLocaleString()} to make it go away.`);
    }
  } else if (r.kind === "rogue") {
    const persona = s.hero?.persona;
    if (!s.hero || !persona) return;
    s.hero = { ...s.hero, fame: Math.max(0, s.hero.fame - 6), exposure: clamp(s.hero.exposure + 12) };
    logs.push(`Hero Gossip runs a blurry photo: someone who walks a lot like ${persona.name}, leaving a crime scene. Fame −6, exposure +12.`);
  } else if (r.kind === "grateful") {
    const roll = rng();
    if (roll < 0.35) {
      const gift = 60 + Math.floor(rng() * 40) * r.weight + r.weight * 50;
      s.money += gift;
      logs.push(`An envelope under your door: a thank-you card from someone you rescued, and $${gift}. "You didn't have to stop. You did."`);
    } else if (roll < 0.7) {
      k.goodwill = Math.min(5, k.goodwill + 1);
      s.karma = k;
      logs.push("Someone you rescued tracks you down to say thanks. \"If you ever need anything. Anything.\" They mean it. (They'll cover for you once.)");
      return;
    } else {
      s.reputation = clamp(s.reputation + 4);
      if (s.hero?.persona) addFame(s, 3);
      logs.push("A local paper prints a letter from someone you saved. People read it on the train. Reputation +4.");
    }
  }
  s.karma = { ...karmaOf(s) };
}

/** Upcoming trouble the player can sense (for the Stories panel). Vague on purpose. */
export function looming(s: GameState): string[] {
  return karmaOf(s).pending.filter((p) => p.kind !== "grateful").slice(-4).map((p) => p.label);
}
