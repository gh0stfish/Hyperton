// PULSE engine (ported from pulse-engine.mjs): profile generation + response selection.
// Pure functions, no game dependencies. Hyperton integration points: `context.relationship`, `context.availability`,
// plus the host-layer hooks `context.scoreBias` / `context.toneBias` (emotions) and `context.forceReply` (late replies).
import { SLIDER_IDS, COMM_IDS, TONES, TUNING, INTENTS, GENERAL_OUTCOMES, ACTIVITIES, PRESETS, TRAITS, DEFAULT_CONTEXT } from "./pulseData";
import type { SliderId, CommId, Tone, PulseContext, Preset } from "./pulseData";
import { LIBRARY } from "./pulseLibrary";

export const PROFILE_VERSION = 1;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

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
function xmur(str: string) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
export function makeRng(seed: string | number): () => number {
  let a = xmur(String(seed))();
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 0.577;
export function weightedPick<T>(entries: [T, number][], rng: () => number): T {
  const total = entries.reduce((s, [, w]) => s + Math.max(0, w), 0);
  if (total <= 0) return entries[0][0];
  let x = rng() * total;
  for (const [k, w] of entries) { x -= Math.max(0, w); if (x <= 0) return k; }
  return entries[entries.length - 1][0];
}

// ---------- trait helpers ----------
type TraitField = "toneBoost" | "commBoost" | "intentBias" | "activityTags" | "flags";
const traitSum = (profile: { traits: string[] }, field: TraitField, key: string) => profile.traits.reduce((s, t) => s + (TRAITS[t]?.[field]?.[key] ?? 0), 0);
export const hasTrait = (profile: { traits: string[] }, t: string) => profile.traits.includes(t);

// ---------- profile generation ----------
function pickTraits(rng: () => number, p: Record<SliderId, number>, preset: Preset): string[] {
  const [lo, hi] = TUNING.traitCount;
  const n = lo + Math.floor(rng() * (hi - lo + 1));
  const chosen: string[] = [];
  while (chosen.length < n) {
    const cands = Object.keys(TRAITS).filter((t) => !chosen.includes(t) && !chosen.some((c) => TRAITS[c].conflicts?.includes(t) || TRAITS[t].conflicts?.includes(c)));
    const entries: [string, number][] = cands.map((t) => {
      let fit = 0;
      for (const [k, l] of Object.entries(TRAITS[t].leans || {})) fit += l * ((p[k as SliderId] - 50) / 50);
      return [t, Math.max(0.05, 1 + fit * 1.8) + (preset.traits?.includes(t) ? 1.2 : 0)];
    });
    chosen.push(weightedPick(entries, rng));
  }
  return chosen;
}

function deriveCommunication(rng: () => number, p: Record<SliderId, number>, traits: string[]): Record<CommId, number> {
  const j = () => gauss(rng) * TUNING.commJitter;
  const c = {} as Record<CommId, number>;
  c.formality = 50 + (p.discipline - 50) * .35 + (50 - p.humour) * .25 + (50 - p.impulsiveness) * .2;
  c.messageLength = 50 + (p.sociability - 50) * .3 + (p.empathy - 50) * .2;
  c.emojiUsage = 45 + (p.humour - 50) * .3 + (p.sociability - 50) * .25 + (50 - c.formality) * .3;
  c.sarcasm = 30 + (p.humour - 50) * .35 + (p.assertiveness - 50) * .25 + (50 - p.empathy) * .25;
  c.responseFrequency = 50 + (p.sociability - 50) * .4 + (p.discipline - 50) * .2 + (p.impulsiveness - 50) * .1;
  c.initiationFrequency = 40 + (p.sociability - 50) * .5 + (p.confidence - 50) * .3;
  c.affectionExpression = 40 + (p.empathy - 50) * .4 + (p.sociability - 50) * .2 + (50 - p.emotionalControl) * .15;
  c.directness = 50 + (p.assertiveness - 50) * .4 + (50 - p.empathy) * .2 + (p.confidence - 50) * .15;
  for (const id of COMM_IDS) c[id] = clamp(Math.round(c[id] + j() + traits.reduce((s, t) => s + (TRAITS[t].commBoost?.[id] ?? 0), 0)));
  return c;
}

// seed: stable string (e.g. NPC id). Pass `personality`/`traits`/`communication` to hand-author important NPCs.
export function generateProfile({ seed, presetId, personality: fixedP, traits: fixedT, communication: fixedC }: { seed?: string; presetId?: string; personality?: Partial<Record<SliderId, number>>; traits?: string[]; communication?: Partial<Record<CommId, number>> } = {}): PulseProfile {
  const rng = makeRng("gen|" + seed);
  const preset = presetId ? PRESETS.find((p) => p.id === presetId) : PRESETS[Math.floor(rng() * PRESETS.length)];
  if (!preset) throw new Error("Unknown preset " + presetId);
  const personality = {} as Record<SliderId, number>;
  for (const id of SLIDER_IDS) personality[id] = clamp(Math.round((preset.sliders[id] ?? 50) + gauss(rng) * TUNING.jitter));
  Object.assign(personality, fixedP || {});
  const traits = fixedT ? [...fixedT] : pickTraits(rng, personality, preset);
  const communication = { ...deriveCommunication(rng, personality, traits), ...(fixedC || {}) } as Record<CommId, number>;
  return { version: PROFILE_VERSION, presetId: preset.id, personality, traits, communication };
}

export function ensureProfile(npc: PulseNpc): PulseProfile { return npc.pulse ?? generateProfile({ seed: npc.id }); }

// ---------- tone ----------
export function toneScores(profile: PulseProfile, rel: number): Record<Tone, number> {
  const p = profile.personality, m = profile.communication;
  const s: Record<Tone, number> = {
    warm: .35 * p.empathy + .25 * p.sociability + .2 * m.affectionExpression + .2 * rel,
    shy: .5 * (100 - p.confidence) + .3 * (100 - p.sociability) + .2 * (100 - m.directness),
    sarcastic: .6 * m.sarcasm + .25 * p.humour + .15 * p.assertiveness,
    blunt: .55 * m.directness + .25 * p.assertiveness + .2 * (100 - p.empathy),
    playful: .5 * p.humour + .25 * p.sociability + .15 * p.impulsiveness + .1 * m.emojiUsage,
    formal: .6 * clamp(m.formality + (40 - rel) * .3) + .2 * p.discipline + .2 * (100 - rel),
    lazy: .45 * (100 - p.discipline) + .35 * (100 - p.ambition) + .2 * (100 - p.riskTolerance),
    neutral: 35,
  };
  for (const t of TONES) s[t] = clamp(s[t] + traitSum(profile, "toneBoost", t));
  return s;
}

// ---------- library access ----------
const cell = (intent: string, outcome: string, tone: string): string[] | null =>
  LIBRARY.responses[intent]?.[outcome]?.[tone] ?? LIBRARY.responses._general?.[outcome]?.[tone] ?? null;
const availableTones = (intent: string, outcome: string) => TONES.filter((t) => cell(intent, outcome, t)?.length);

function pickLine(lines: string[], vars: Record<string, string>, ctx: PulseContext, lengthPref: number, rng: () => number): string {
  const needs = (l: string) => [...l.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  let pool = lines.filter((l) => needs(l).every((k) => k !== "activity" || ctx.activity));
  if (!pool.length) pool = lines;
  if (pool.length > 1) {
    const sorted = [...pool].sort((a, b) => a.length - b.length);
    const target = lengthPref / 100;
    const entries: [string, number][] = sorted.map((l, i) => { const rank = i / (sorted.length - 1); return [l, Math.exp(-((rank - target) ** 2) / (2 * 0.3 ** 2))]; });
    return weightedPick(entries, rng).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
  }
  return pool[0].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

// ---------- scoring helpers ----------
function activityBias(profile: PulseProfile, actId: string | null): number {
  const act = actId ? ACTIVITIES[actId] : undefined;
  if (!act) return 0;
  const p = profile.personality;
  let b = ((act.risk - 50) / 50) * ((p.riskTolerance - 50) / 50) * 15;
  b += ((act.social - 50) / 50) * ((p.sociability - 50) / 50) * 10;
  for (const tag of act.tags) b += traitSum(profile, "activityTags", tag);
  return b;
}
function bestAlternative(profile: PulseProfile, current: string | null): string | null {
  const base = current ? activityBias(profile, current) : 0;
  let best: string | null = null, bestScore = base + 3;
  for (const id of Object.keys(ACTIVITIES)) {
    if (id === current) continue;
    const b = activityBias(profile, id);
    if (b > bestScore) { best = id; bestScore = b; }
  }
  return best;
}

// ---------- the decision ----------
// npc: { id, name?, pulse? }   intentId: key of INTENTS   context: see DEFAULT_CONTEXT
export function respond(npc: PulseNpc, intentId: string, context: Partial<PulseContext> = {}): PulseReply {
  const profile = ensureProfile(npc);
  const intent = INTENTS[intentId];
  if (!intent) throw new Error("Unknown intent " + intentId);
  const ctx: PulseContext = { ...DEFAULT_CONTEXT, ...context, availability: { ...DEFAULT_CONTEXT.availability, ...(context.availability || {}) } };
  const p = profile.personality, comm = profile.communication, av = ctx.availability;

  // decisions are seeded by the situation (not messageIndex): re-asking the same thing the same day can't be rerolled.
  const base = `${npc.id}|${ctx.day}|${intentId}|${ctx.activity || "-"}|${ctx.favourSize}`;
  const rngD = makeRng("d|" + base), rngL = makeRng("l|" + base + "|" + ctx.messageIndex);
  const debug: PulseReply["debug"] = { gates: [], score: null };
  const done = (outcome: string, extra: { reason?: string; altActivity?: string | null } = {}) => finish(npc, profile, intentId, outcome, ctx, rngL, debug, extra);

  // Gates: availability and game rules come before personality.
  if (av.now === "sleeping") { debug.gates.push("sleeping"); return done("no_reply", { reason: "sleeping" }); }
  const tolerance = TUNING.annoyedBase + p.patience * TUNING.annoyedPerPatience;
  if (ctx.recentSameIntent > tolerance) { debug.gates.push("repeat"); return done("annoyed"); }
  if (av.now !== "free") {
    const chance = TUNING.busyBase + (p.discipline / 100) * TUNING.busyPerDiscipline;
    if (rngD() < chance) { debug.gates.push("busy:" + av.now); return done("busy"); }
  }
  if (intent.ignorable && !ctx.forceReply) {
    const ch = ((100 - comm.responseFrequency) / 100) * TUNING.noReplyMax * (ctx.relationship >= 70 ? 0.4 : 1);
    if (rngD() < ch) { debug.gates.push("low_response_frequency"); return done("no_reply", { reason: "low_response_frequency" }); }
  }

  // Score = weighted personality + relationship + mood + trait bias + seeded noise.
  const stat = (k: string) => (k === "relationship" ? ctx.relationship : p[k as SliderId]);
  let score = 0;
  for (const [k, w] of Object.entries(intent.weights)) score += w * (stat(k) - 50);
  for (const [f, w] of Object.entries(intent.flagWeights || {})) score += w * traitSum(profile, "flags", f);
  const moodMult = TUNING.moodScale[0] + (TUNING.moodScale[1] - TUNING.moodScale[0]) * (p.emotionalControl / 100);
  score += (ctx.mood + traitSum(profile, "flags", "moodBonus")) * moodMult;
  score += traitSum(profile, "intentBias", intentId);
  score += ctx.scoreBias || 0;
  score += (rngD() * 2 - 1) * intent.noise * (0.6 + 0.9 * (p.impulsiveness / 100));

  let outcome: string;
  let altActivity: string | null = null;

  if (intent.kind === "social") {
    outcome = (intent.bands as [number, string][]).find(([min]) => score >= min)![1];
    if (intent.joke?.from.includes(outcome) && rngD() < clamp((p.humour - 45) / 100 * intent.joke.factor, 0, 0.7)) outcome = "joke";
  } else {
    let actBias = 0;
    if (intentId === "hangout") { actBias = activityBias(profile, ctx.activity); score += actBias; }
    if (intentId === "favour") score += intent.sizePenalty![ctx.favourSize] * (1.25 - p.riskTolerance / 200);
    if (intentId === "hangout") altActivity = bestAlternative(profile, ctx.activity);
    const hasAct = intentId === "hangout" && !!ctx.activity;
    const big = intentId === "favour" && ctx.favourSize !== "small";
    const humourW = 3 + p.humour * .2;

    if (score >= intent.accept!) {
      outcome = weightedPick<string>([["accept", 90], ["ask_info", (intentId === "hangout" && !ctx.activity) ? (p.trust < 45 ? 25 : 8) : 0]], rngD);
    } else if (score >= intent.decline!) {
      outcome = weightedPick<string>([
        ["counter", intentId === "hangout" ? ((hasAct && actBias < -4 && altActivity) ? 45 : (altActivity ? p.assertiveness * .12 : 0)) : (big ? 22 : 0)],
        ["reschedule", 4 + p.discipline * .2 + p.ambition * .1],
        ["ask_info", 8 + (100 - p.trust) * .25 + (hasAct || intentId === "favour" ? 0 : 20) + (100 - p.confidence) * .1 - p.impulsiveness * .1],
        ["joke", humourW],
      ], rngD);
    } else {
      outcome = weightedPick<string>([["decline", 40 + p.assertiveness * .6], ["reschedule", 10 + p.empathy * .3], ["joke", humourW * .6]], rngD);
    }
    // Hard rule: personality can never create a conflicting plan.
    if (av.proposed !== "free") {
      debug.gates.push("proposed_unavailable:" + av.proposed);
      outcome = score >= intent.decline! ? "reschedule" : "decline";
    }
  }
  debug.score = Math.round(score * 10) / 10;
  return done(outcome, { altActivity });
}

function finish(npc: PulseNpc, profile: PulseProfile, intentId: string, outcome: string, ctx: PulseContext, rngL: () => number, debug: PulseReply["debug"], extra: { reason?: string; altActivity?: string | null } = {}): PulseReply {
  const base = { npcId: npc.id, intent: intentId, outcome, debug, ...extra };
  if (outcome === "no_reply") return { ...base, tone: null, text: null };
  const avail = availableTones(intentId, outcome);
  if (!avail.length) throw new Error(`Library has no lines for ${intentId}/${outcome}`);
  const scores = toneScores(profile, ctx.relationship);
  if (ctx.toneBias) for (const t of TONES) scores[t] = clamp(scores[t] + (ctx.toneBias[t] ?? 0));
  const tone = weightedPick<Tone>(avail.map((t) => [t, Math.pow(scores[t] / 100, TUNING.toneSharpness)] as [Tone, number]), rngL);
  debug.tone = Object.entries(scores).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, v]) => `${t}:${Math.round(v)}`).join(" ");
  const pickFrom = <T,>(arr: T[]): T => arr[Math.floor(rngL() * arr.length)];
  const L = LIBRARY;
  const vars: Record<string, string> = {
    activity: ctx.activity ? L.activityPhrases[ctx.activity] : L.defaults.activity,
    altActivity: extra.altActivity ? L.activityPhrases[extra.altActivity] : L.defaults.altActivity,
    time: pickFrom(L.timePhrases[ctx.availability.suggestedSlot] ?? [L.defaults.time]),
  };
  let text = pickLine(cell(intentId, outcome, tone)!, vars, ctx, profile.communication.messageLength, rngL);
  const noEmojiOutcomes = ["cold", "annoyed", "decline"];
  const pool = L.emoji[tone];
  if (pool && !(noEmojiOutcomes.includes(outcome) && !["sarcastic", "playful"].includes(tone)) && rngL() < (profile.communication.emojiUsage / 100) * 0.75) text += " " + pickFrom(pool);
  return { ...base, tone, text };
}

// ---------- player-facing menu ----------
export function playerOptions() {
  return Object.entries(INTENTS).map(([id, i]) => ({ intent: id, kind: i.kind, label: LIBRARY.playerOptions[id].label }));
}
export function renderPlayerOption(intentId: string, context: Partial<PulseContext> = {}, rng: () => number = Math.random): string {
  const ctx = { ...DEFAULT_CONTEXT, ...context };
  const opt = LIBRARY.playerOptions[intentId].wordings;
  const arr = Array.isArray(opt) ? opt : opt[ctx.favourSize] ?? opt.small;
  const slot = ctx.proposedSlot || "tonight";
  const vars: Record<string, string> = {
    activity: ctx.activity ? LIBRARY.activityPhrases[ctx.activity] : LIBRARY.defaults.activity,
    time: LIBRARY.timePhrases[slot]?.[0] ?? slot,
  };
  return arr[Math.floor(rng() * arr.length)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

// ---------- library validation (run in tests / CI) ----------
export function validateLibrary() {
  const errors: string[] = [];
  const allowed = new Set(["activity", "altActivity", "time"]);
  let total = 0;
  const check = (intent: string, outcome: string) => {
    const has = TONES.some((t) => cell(intent, outcome, t)) && !!cell(intent, outcome, "neutral");
    if (!has) errors.push(`${intent}/${outcome}: missing neutral fallback`);
  };
  for (const [id, i] of Object.entries(INTENTS)) {
    if (!LIBRARY.playerOptions[id]) errors.push(`playerOptions missing for ${id}`);
    for (const o of [...i.outcomes, ...GENERAL_OUTCOMES]) check(id, o);
  }
  const walk = (obj: unknown, path: string) => {
    if (!obj || typeof obj !== "object") return;
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        total += v.length;
        for (const line of v as string[]) for (const m of String(line).matchAll(/\{(\w+)\}/g)) if (!allowed.has(m[1])) errors.push(`${path}/${k}: unknown placeholder {${m[1]}}`);
      } else if (typeof v === "object") {
        if (path.split("/").length === 3 && !(TONES as readonly string[]).includes(k)) errors.push(`unknown tone ${path}/${k}`);
        walk(v, path + "/" + k);
      }
    }
  };
  walk(LIBRARY.responses, "responses");
  for (const a of Object.keys(ACTIVITIES)) if (!LIBRARY.activityPhrases[a]) errors.push(`activityPhrases missing ${a}`);
  return { errors, totalLines: total };
}
