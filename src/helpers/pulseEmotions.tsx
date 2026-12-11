// PULSE emotions, served by the vendored PULSE 2.1 engine (src/pulse/pulse-emotions.mjs). A temporary emotional state, kept strictly
// separate from the permanent personality profile. Pure functions over plain data { v: {emotion: 0-100}, at: gameHours }.
// No randomness, no real clock. This file keeps Hyperton's TypeScript types.
import * as P from "../pulse/pulse-index.mjs";
import type { PulseProfile } from "./pulseEngine";

export const EMOTIONS = P.EMOTIONS as unknown as readonly ["happy", "sad", "angry", "anxious", "excited", "embarrassed", "jealous", "stressed", "lonely", "frustrated", "calm", "disappointed"];
export type Emotion = (typeof EMOTIONS)[number];
export interface EmotionState { v: Record<Emotion, number>; at: number }
type Vals = Record<Emotion, number>;

export const EMOTION_DEFS: Record<Emotion, { halfLife: number; valence: number; opposes: Emotion[] }> = P.EMOTION_DEFS;
export const STIMULI: Record<string, Partial<Record<Emotion, number>>> = P.STIMULI;

export const baselineOf: (profile: PulseProfile) => Vals = P.baselineOf;
export const halfLifeFor: (profile: PulseProfile, emotion: Emotion) => number = P.halfLifeFor;
export const createEmotionState: (profile: PulseProfile, now?: number) => EmotionState = P.createEmotionState;
export const settle: (state: EmotionState, profile: PulseProfile, now: number) => EmotionState = P.settle;
export const emotionValues: (state: EmotionState, profile: PulseProfile, now: number) => Vals = P.emotionValues;
/** Applies an event. `effects` ({ emotion: delta }) describes a custom one inline. */
export const stimulate: (state: EmotionState, profile: PulseProfile, stimulus: { type: string; magnitude?: number; effects?: Partial<Record<Emotion, number>> }, now: number) => { changes: Partial<Record<Emotion, number>>; dominant: { emotion: Emotion; intensity: number } } = P.stimulate;
export const absence: (state: EmotionState, profile: PulseProfile, hours: number, now: number) => number = P.absence;
export const dominant: (state: EmotionState, profile: PulseProfile, now: number) => { emotion: Emotion; intensity: number } = P.dominant;
export const moodOf: (state: EmotionState, profile: PulseProfile, now: number) => number = P.moodOf;
export const bandOf: (v: number) => string = P.bandOf;
export function describe(state: EmotionState, profile: PulseProfile, now: number) {
  return P.describeEmotion(state, profile, now) as { emotion: Emotion; intensity: number; mood: number; mode: ExpressionMode; visibility: number; label: string };
}
export function behaviourModifiers(state: EmotionState, profile: PulseProfile, now: number) {
  return P.behaviourModifiers(state, profile, now) as { inviteBias: number; favourBias: number; riskBias: number; socialDrive: number; confrontBias: number; forgivenessBias: number; trustBias: number; patiencePenalty: number; initiationMult: number; pressureLoad: number };
}
export type ExpressionMode = "outburst" | "withdrawn" | "masked" | "vent" | "open";
export const expression: (profile: PulseProfile, emotion: Emotion, intensity?: number) => { mode: ExpressionMode; visibility: number; emotion: Emotion; intensity: number } = P.expression;
export const toneBias: (profile: PulseProfile, state: EmotionState, now: number) => Record<string, number> = P.toneBias;
