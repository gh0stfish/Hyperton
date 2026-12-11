// PULSE data tables, now served by the vendored PULSE 2.1 engine (src/pulse/). This file keeps Hyperton's TypeScript types and
// re-exports the tables, so the rest of the game imports them exactly as before. Edit content in src/helpers/pulseContent.tsx
// (Hyperton's packs), not here; the engine itself is synced from github.com/gh0stfish/PULSE (see src/pulse/README.md).
import * as P from "../pulse/pulse-index.mjs";
import { HYPERTON_CONTENT } from "./pulseContent";

export const SLIDER_IDS = P.SLIDER_IDS as unknown as readonly ["sociability", "assertiveness", "empathy", "patience", "confidence", "trust", "ambition", "impulsiveness", "riskTolerance", "humour", "discipline", "emotionalControl"];
export type SliderId = (typeof SLIDER_IDS)[number];

export const SLIDERS = P.SLIDERS as Record<SliderId, { low: string; high: string }>;

export const BANDS = P.BANDS as [number, string][];

export const COMM_IDS = P.COMM_IDS as unknown as readonly ["messageLength", "emojiUsage", "formality", "sarcasm", "responseFrequency", "initiationFrequency", "affectionExpression", "directness"];
export type CommId = (typeof COMM_IDS)[number];

export const TONES = P.TONES as unknown as readonly ["warm", "shy", "sarcastic", "blunt", "playful", "formal", "lazy", "neutral"];
export type Tone = (typeof TONES)[number];

interface Tuning {
  jitter: number; commJitter: number; traitCount: [number, number]; toneSharpness: number; annoyedBase: number; annoyedPerPatience: number;
  busyBase: number; busyPerDiscipline: number; noReplyMax: number; moodScale: [number, number];
}
export const TUNING = P.TUNING as Tuning;

export interface IntentDef {
  kind: "social" | "request";
  ignorable?: boolean;
  noise: number;
  weights: Record<string, number>;
  flagWeights?: Record<string, number>;
  bands?: [number, string][];
  joke?: { from: string[]; factor: number };
  accept?: number;
  decline?: number;
  sizePenalty?: Record<string, number>;
  outcomes: string[];
}

export const INTENTS = P.INTENTS as Record<string, IntentDef>;
export const GENERAL_OUTCOMES = P.GENERAL_OUTCOMES; // available to every intent via _general

// Activities include Hyperton's own (sparring, patrol rides) from the Hyperton pack.
export const ACTIVITIES = HYPERTON_CONTENT.activities as Record<string, { tags: string[]; risk: number; social: number }>;

export const SLOTS = P.SLOTS as unknown as readonly ["later_today", "tonight", "tomorrow", "weekend", "next_week"];

export interface PulseContext {
  relationship: number;
  mood: number;
  day: number;
  messageIndex: number;
  activity: string | null;
  favourSize: "small" | "medium" | "large";
  recentSameIntent: number;
  availability: { now: string; proposed: string; suggestedSlot: string };
  proposedSlot?: string;
  /** Added by the host layers (emotions): shifts the decision score and the tone scores. */
  scoreBias?: number;
  toneBias?: Record<string, number> | null;
  /** Hype: skip the "ignored your text" gate (used for late replies). */
  forceReply?: boolean;
}

export const DEFAULT_CONTEXT = P.DEFAULT_CONTEXT as unknown as PulseContext;

type Sliders = Record<SliderId, number>;
export interface Preset { id: string; name: string; sliders: Sliders; traits: string[] }

export const PRESETS = HYPERTON_CONTENT.presets as unknown as Preset[];

export interface TraitDef {
  category: string;
  leans?: Record<string, number>;
  conflicts?: string[];
  toneBoost?: Record<string, number>;
  commBoost?: Record<string, number>;
  intentBias?: Record<string, number>;
  activityTags?: Record<string, number>;
  flags?: Record<string, number>;
}

export const TRAITS = HYPERTON_CONTENT.traits as Record<string, TraitDef>;
