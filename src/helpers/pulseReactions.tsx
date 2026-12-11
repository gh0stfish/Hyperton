// Word gets around: how the people in your life react to what you DO, decided by P.U.L.S.E for each person individually.
//
// When you are identified committing a crime, or you make the news (fighting the Wraith, getting powers, getting rich or famous,
// being unmasked), every family member, friend, partner and coworker hears about it. P.U.L.S.E (src/pulse/pulse-reactions.mjs)
// decides each person's reaction from their personality, their relationship with you, what they remember about you, how they
// feel right now, and how the city sees you: one is proud, one shrugs, one is scared, one is furious, one secretly enjoys it.
//
// The result goes through Hyperton's own systems: relationship scores (s.relationshipScores), the shared emotion store (Hype),
// a small per-person P.U.L.S.E memory (s.pulseMemory, so repeat offences land harder), and a few Hype texts from the people who
// feel strongest and are the type to say so.
import { evaluateReaction, NpcMemory, effects as pulseEffects } from "../pulse/pulse-index.mjs";
import type { ActionInput, ReactionResult } from "../pulse/pulse-index.mjs";
import type { GameState } from "./gameEngine";
import { HYPERTON_CONTENT } from "./pulseContent";
import { createHype, emotionOf, hypeContacts, nowOf, profileOf, relationshipOf, availabilityAt, nextWake } from "./hypeMessaging";
import type { HypeContact, HypeState } from "./hypeMessaging";
import { makeRng } from "./pulseEngine";

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const round1 = (n: number) => Math.round(n * 10) / 10;
const MAX_TEXTS_PER_EVENT = 3;
const MEMORY_CAP = 30;

/** How each kind of person starts out feeling about these things, on top of their own personality (P.U.L.S.E tag attitudes). */
const GROUP_ATTITUDES: Record<HypeContact["group"] | "partner", Record<string, number>> = {
  family: { crime: -14, violence: -10, daring: -6 },     // family worries
  partner: { crime: -8, daring: -4 },
  friend: {},
  work: { crime: -6, hard_work: 8 },
  local: {},
};

/** What a player crime looks like to the people who hear about it. */
export function crimeAction(d: { id: string; category: string; charge: string; severity: number }): ActionInput {
  return { type: `crime_${d.category}`, label: d.charge, severity: clamp(20 + d.severity * 14), morality: -(25 + d.severity * 10) };
}

/** The reaction action for a news article about the player, or null when the article is not about something they did. */
export function playerNewsAction(s: GameState, article: { eventKey?: string; relatedNpc?: string }): string | null {
  if (!article.relatedNpc || article.relatedNpc !== s.name || !article.eventKey) return null;
  const k = article.eventKey;
  if (k.startsWith("player-fight-")) return "fought_wraith";
  if (k.startsWith("player-awakening-")) return "awakened_powers";
  if (k.startsWith("player-millionaire-")) return "became_rich";
  if (k.startsWith("player-famous-")) return "became_famous";
  if (k.startsWith("player-unmasked-")) return s.hero?.persona?.alignment === "Villain" ? "unmasked_villain" : "unmasked_hero";
  return null;
}

/** How the city sees the player right now, -100..100: public reputation, minus police attention, minus being an exposed villain. */
export function publicStanding(s: GameState): number {
  const villain = s.hero?.exposed && s.hero?.persona?.alignment === "Villain" ? 40 : 0;
  return Math.round(clamp(s.reputation * 0.6 - (s.crime?.wanted ?? 0) * 0.8 - villain, -100, 100));
}

export interface WordGetsAround { key: string; display: string; result: ReactionResult; relationshipDelta: number; texted: boolean }

const PHRASE: Record<string, string> = {
  approve: "is impressed", amused: "thinks it's hilarious", indifferent: "doesn't much care", disapprove: "is disappointed in you",
  outraged: "is furious", fearful: "is scared", gleeful: "is enjoying this a little too much", grateful: "is grateful", hurt: "is hurt",
};
/** One short line for the action log: the strongest one or two reactions. */
export function summarise(list: WordGetsAround[]): string {
  const strong = [...list].filter((r) => r.result.reaction !== "indifferent").sort((a, b) => b.result.intensity - a.result.intensity).slice(0, 2);
  if (!strong.length) return "";
  return "Word gets around: " + strong.map((r) => `${r.display} ${PHRASE[r.result.reaction]}`).join("; ") + ".";
}

/**
 * Everyone you know reacts to something you did. Mutates `s` (relationship scores, emotions, memories, queued Hype texts).
 * opts.at: when it happened (absolute game hour, default now). opts.witnessed: false (default) = they heard about it.
 */
export function wordGetsAround(s: GameState, action: string | ActionInput, opts: { at?: number; witnessed?: boolean } = {}): WordGetsAround[] {
  if (s.dead) return [];
  const now = nowOf(s), at = opts.at ?? now;
  const h: HypeState = s.hype ?? createHype();
  s.hype = h;
  const memories: Record<string, unknown> = (s.pulseMemory ??= {});
  const crowd = publicStanding(s), out: WordGetsAround[] = [];

  for (const c of hypeContacts(s)) {
    if (c.group === "local") continue;                                                // Jobber and co. don't follow your private life
    const profile = profileOf(c), rel = relationshipOf(s, c);
    const memory = NpcMemory.restore(memories[c.key] ?? null); memory.maxMemories = MEMORY_CAP;
    const npc = { id: c.key, profile, relationship: { value: rel, trust: 50 }, emotions: emotionOf(h, c.key, profile, now), memory,
      attitudes: GROUP_ATTITUDES[c.relation === "Partner" ? "partner" : c.group] };
    const lines = c.family || c.relation === "Partner" ? 2 : 1;
    const result = evaluateReaction(npc, action, { now, lines, witnessed: opts.witnessed ?? false, context: { crowd }, playerName: s.name },
      { content: HYPERTON_CONTENT, seed: `hyperton|${s.name}` });
    pulseEffects.applyReaction(npc, result, now);                                        // emotion (shared Hype store) + memory + relationship delta
    memories[c.key] = memory.serialize();
    const delta = round1(npc.relationship.value - rel);
    if (delta) s.relationshipScores = { ...s.relationshipScores, [c.key]: round1(clamp(rel + delta)) };
    out.push({ key: c.key, display: c.display, result, relationshipDelta: delta, texted: false });
  }

  // A few of them text you: the strongest feelings, from people who are the type to say something.
  const talkers = out.filter((r) => r.result.speaks && r.result.lines.length && (h.threads[r.key]?.unanswered ?? 0) < 2 && !h.pending.some((p) => p.key === r.key && p.dueAt > now))
    .sort((a, b) => b.result.intensity - a.result.intensity).slice(0, MAX_TEXTS_PER_EVENT);
  for (const r of talkers) {
    const c = hypeContacts(s).find((x) => x.key === r.key)!;
    const rng = makeRng(`wga|${r.key}|${at}|${r.result.action}`);
    let due = Math.max(now, at + 0.5 + Math.floor(rng() * 6) / 2);
    if (availabilityAt(due, c, profileOf(c)) === "sleeping") due = nextWake(due, profileOf(c), rng);
    h.pending.push({ id: `p${h.seq++}`, key: r.key, dueAt: due, text: r.result.lines.join(" "), kind: "initiated" });
    r.texted = true;
  }
  return out;
}

/** Repairs what a save stores for P.U.L.S.E memories (one serialised NpcMemory per contact key). */
export function sanitizePulseMemory(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 200)) if (v && typeof v === "object" && Array.isArray((v as { memories?: unknown }).memories)) out[k] = v;
  return out;
}
