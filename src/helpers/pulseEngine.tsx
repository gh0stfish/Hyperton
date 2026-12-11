// PULSE engine: profile generation + response selection, served by the vendored PULSE 2.1 engine (src/pulse/) with Hyperton's
// content (pulseContent.tsx). This file keeps Hyperton's TypeScript types and function signatures, so callers are unchanged.
// Hyperton integration points: `context.relationship`, `context.availability`, the emotion hooks `context.scoreBias` /
// `context.toneBias`, and `context.forceReply` (late replies).
import * as P from "../pulse/pulse-index.mjs";
import type { SliderId, CommId, Tone, PulseContext } from "./pulseData";
import { HYPERTON_CONTENT } from "./pulseContent";

export const PROFILE_VERSION = 1;

export interface PulseProfile {
  version: number;
  presetId: string;
  personality: Record<SliderId, number>;
  traits: string[];
  communication: Record<CommId, number>;
}
export interface PulseNpc { id: string; name?: string; pulse?: PulseProfile }
export interface PulseReply {
  npcId: string;
  intent: string;
  outcome: string;
  tone: string | null;
  text: string | null;
  reason?: string;
  altActivity?: string | null;
  debug: { gates: string[]; score: number | null; tone?: string };
}

// ---------- seeded randomness (same seed -> same numbers) ----------
export const makeRng: (seed: string | number) => () => number = P.makeRng;
export const weightedPick: <T>(entries: [T, number][], rng: () => number) => T = P.weightedPick;
export const hasTrait = (profile: { traits: string[] }, t: string) => profile.traits.includes(t);

// ---------- profiles ----------
export function generateProfile(opts: { seed?: string; presetId?: string; personality?: Partial<Record<SliderId, number>>; traits?: string[]; communication?: Partial<Record<CommId, number>> } = {}): PulseProfile {
  return P.generateProfile({ ...opts, content: HYPERTON_CONTENT }) as PulseProfile;
}
export function ensureProfile(npc: PulseNpc): PulseProfile { return npc.pulse ?? generateProfile({ seed: npc.id }); }
export function toneScores(profile: PulseProfile, rel: number): Record<Tone, number> { return P.toneScores(profile, rel, HYPERTON_CONTENT); }

// ---------- the decision ----------
export function respond(npc: PulseNpc, intentId: string, context: Partial<PulseContext> = {}): PulseReply {
  return P.respond(npc, intentId, { ...context, content: HYPERTON_CONTENT } as P.PulseContext) as PulseReply;
}

// ---------- player-facing menu ----------
export function playerOptions() { return P.playerOptions(HYPERTON_CONTENT); }
export function renderPlayerOption(intentId: string, context: Partial<PulseContext> = {}, rng: () => number = Math.random): string {
  return P.renderPlayerOption(intentId, { ...context, content: HYPERTON_CONTENT } as P.PulseContext, rng);
}

// ---------- library validation ----------
export function validateLibrary() { return P.validateLibrary(HYPERTON_CONTENT); }
