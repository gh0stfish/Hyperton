import type { GameState } from "./gameEngine";

/**
 * Hyperton's reusable illness framework.
 * Conditions are data (ConditionDef); this file holds the rules that tick them forward on the
 * one authoritative game clock. Nothing here is real medical advice: these are game mechanics.
 */


/** "a rattling cough" -> "rattling cough", so "Your ..." reads naturally. */
const noArticle = (text: string) => text.replace(/^(a|an|the)\s+/i, "");
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const nowOf = (s: GameState) => (s.day - 1) * 24 + s.hour;

export const SEVERITIES = ["mild", "moderate", "severe", "critical"] as const;
export const severityName = (i: number): string => SEVERITIES[Math.max(0, Math.min(3, Math.floor(i)))];

/** Everything here is meant to be tuned later. */
export const MEDICAL_CONFIG = {
  /** Turn random illness onset off (the automated tests do this so unrelated specs stay deterministic). */
  onsetEnabled: true,
  criticalHealth: 25,
  diagnosisCost: 60,
  generalTreatmentCost: 120,
  exposure: { hungerStart: 12, moodStart: 24, fatigueStart: 8, lowMood: 10 },
  passOut: {
    minHours: 4,
    maxHours: 8,
    wakeEnergyPerHour: 8,
    happinessPenaltyAway: 6,
    happinessPenaltyHome: 3,
    robberyChanceHome: 0.12,
    robberyChanceAway: 0.5,
    /** A roll at or above this loses all cash; otherwise the loss is skewed towards small amounts. */
    lossAllRoll: 0.985,
    kidnapChanceAway: 0.01,
    /** Passing out this many times inside the window sends you to hospital instead. */
    repeatLimit: 2,
    repeatWindowHours: 24,
  },
  kidnap: {
    minDays: 2,
    maxDays: 4,
    minTake: 0.6,
    takeAllRoll: 0.9,
    itemLossChance: 0.4,
    healthLoss: 35,
    minHealth: 15,
    hungerAfter: 10,
    energyAfter: 12,
    happinessLoss: 30,
  },
  remedy: {
    cooldownHours: 6,
    maxAttempts: 3,
    /** Share of the "cure" and "partial" chance removed at each severity, moved to nothing/worse. */
    severityPenalty: [0, 0.2, 0.4, 0.6],
  },
};

export interface GameNotice {
  id: number;
  kind: "passout" | "kidnap" | "illness" | "worsen" | "cure" | "remedy" | "report" | "emergency" | "critical" | "treatment";
  title: string;
  body: string;
  tone: "danger" | "warning" | "good" | "info";
}

export interface ActiveCondition {
  id: string;
  severity: number;
  since: number;
  diagnosed: boolean;
  /** Hours spent untreated since the last severity change. */
  untreatedHours: number;
  /** Natural recovery progress in hours. */
  recovery: number;
  /** Absolute game hour treatment completes. 0 = not in treatment. */
  treatedUntil: number;
  /** Worsening is paused until this absolute game hour (symptom relief). */
  worsenDelayUntil: number;
  remediesTried: string[];
  offeredRemedy: string;
  lastRemedyAt: number;
}

export interface HistoryEntry {
  id: string;
  name: string;
  severity: number;
  since: number;
  endedAt: number;
  how: string;
}

export interface ConditionEffects {
  health?: number;
  /** The health loss applies on game hours divisible by this. Default every hour. */
  healthEvery?: number;
  /** Extra energy lost every hour. */
  energy?: number;
  hunger?: number;
  happiness?: number;
  activityEnergyMult?: number;
  socialMult?: number;
  happinessMult?: number;
  motivationMult?: number;
}

export type OutcomeProbs = [number, number, number, number, number];
export const OUTCOMES = ["cure", "partial", "nothing", "worse", "terrible"] as const;
export type RemedyOutcome = (typeof OUTCOMES)[number];

export interface Remedy {
  id: string;
  advice: string;
  /** cure, partial, nothing, worse, terrible (for a mild case). */
  probs: OutcomeProbs;
}

export interface ConditionDef {
  id: string;
  name: string;
  /** What the player calls it before a diagnosis. */
  symptomName: string;
  searchQuery: string;
  description: string;
  symptoms: string[];
  causes: string[];
  announcesName: boolean;
  startSeverity: number;
  maxSeverity: number;
  effects: ConditionEffects[];
  worsenAfterHours: number | null;
  worsenWhen?: (s: GameState) => boolean;
  naturalRecovery: { hours: number[]; when: (s: GameState) => boolean; hint: string } | null;
  treatment: { name: string; cost: number[]; recoveryHours: number[] };
  emergencyAtCritical: boolean;
  complication?: string;
  nextStep: string;
  remedies: Remedy[];
}

// ---- remedy probability templates: [cure, partial, nothing, worse, terrible] ----
// Unsuccessful = nothing + worse + terrible. Across a pool of four these average about 50%.
const GOOD: OutcomeProbs = [0.5, 0.25, 0.17, 0.06, 0.02];
const OKAY: OutcomeProbs = [0.3, 0.3, 0.25, 0.12, 0.03];
const POOR: OutcomeProbs = [0.12, 0.25, 0.4, 0.18, 0.05];
const BAD: OutcomeProbs = [0.08, 0.15, 0.3, 0.32, 0.15];
// Serious illnesses respond much worse to internet advice.
const S_GOOD: OutcomeProbs = [0.2, 0.2, 0.3, 0.2, 0.1];
const S_OKAY: OutcomeProbs = [0.1, 0.2, 0.4, 0.2, 0.1];
const S_POOR: OutcomeProbs = [0.05, 0.1, 0.45, 0.25, 0.15];
const S_BAD: OutcomeProbs = [0.03, 0.07, 0.35, 0.35, 0.2];

const DEFS: ConditionDef[] = [
  {
    id: "stomach_ulcer",
    name: "Stomach ulcer",
    symptomName: "stomach pain",
    searchQuery: "stomach burns when I'm hungry",
    description: "An ulcer-like stomach condition that builds up after repeated or prolonged periods of an empty stomach.",
    symptoms: [
      "A dull, burning ache sits in your stomach whenever you are hungry.",
      "Sharp stomach pain comes in waves and wears you down.",
      "Severe stomach pain makes even small tasks exhausting.",
      "Agonising stomach pain doubles you over. This is an emergency.",
    ],
    causes: ["Repeated or prolonged periods at zero fullness"],
    announcesName: false,
    startSeverity: 0,
    maxSeverity: 3,
    effects: [
      {},
      { health: 1, healthEvery: 4 },
      { health: 1, healthEvery: 2, activityEnergyMult: 2 },
      { health: 1, healthEvery: 1, activityEnergyMult: 2, energy: 1 },
    ],
    worsenAfterHours: 36,
    naturalRecovery: { hours: [36], when: (s) => s.hunger >= 40, hint: "A mild case can settle if you keep eating regularly (fullness 40+)." },
    treatment: { name: "Gastric care", cost: [60, 120, 220, 320], recoveryHours: [12, 24, 36, 48] },
    emergencyAtCritical: true,
    nextStep: "Eat regular meals. Mild cases can settle on their own; moderate and worse cases need treatment.",
    remedies: [
      { id: "small_meals", advice: "Eat small, regular meals instead of skipping food, and avoid very spicy snacks.", probs: GOOD },
      { id: "warm_milk", advice: "Sip warm milk and rest until the cramps fade.", probs: OKAY },
      { id: "pickle_jar", advice: "A blog says to eat a whole jar of pickles to \"balance your stomach\".", probs: POOR },
      { id: "ghost_pepper", advice: "A forum swears ghost-pepper tea will \"fight fire with fire\". (Fictional forum. Please don't.)", probs: BAD },
    ],
  },
  {
    id: "exhaustion",
    name: "Exhaustion",
    symptomName: "exhaustion",
    searchQuery: "always tired and shaky",
    description: "Deep physical exhaustion from running on empty for too long.",
    symptoms: [
      "You feel drained and heavy even after sitting down.",
      "Your hands shake and your mood sinks. Everything is a struggle.",
      "You are dangerously worn out. Everything costs extra effort.",
      "",
    ],
    causes: ["Long stretches at almost zero energy"],
    announcesName: true,
    startSeverity: 0,
    maxSeverity: 2,
    effects: [{ energy: 1 }, { energy: 1, happiness: 1 }, { energy: 1, happiness: 1, health: 1, healthEvery: 3, activityEnergyMult: 1.5 }, {}],
    worsenAfterHours: 30,
    worsenWhen: (s) => s.energy < 40,
    naturalRecovery: { hours: [8, 16], when: (s) => s.energy >= 50, hint: "Sleep and rest until your energy is back above 50." },
    treatment: { name: "Observation and IV fluids", cost: [40, 80, 140, 200], recoveryHours: [6, 10, 16, 24] },
    emergencyAtCritical: false,
    nextStep: "Sleep and rest. Real sleep restores far more than a short rest.",
    remedies: [
      { id: "early_night", advice: "Rest in a quiet room and go to bed early. Skip the screens.", probs: GOOD },
      { id: "gentle_walk", advice: "Take a gentle stroll in the fresh air, then rest.", probs: OKAY },
      { id: "triple_coffee", advice: "Down three coffees back to back. \"Sleep is a myth,\" says a stranger.", probs: POOR },
      { id: "marathon", advice: "A satire post says to run a marathon to \"reset your battery\". (It is satire.)", probs: BAD },
    ],
  },
  {
    id: "dehydration",
    name: "Dehydration",
    symptomName: "dizziness and a dry mouth",
    searchQuery: "dry mouth and dizzy",
    description: "Not enough fluids and food for too long.",
    symptoms: [
      "Your mouth is dry and you feel a little light-headed.",
      "You are dizzy and your head pounds.",
      "You are severely dehydrated and shaky.",
      "",
    ],
    causes: ["Going without food and drink for a long time"],
    announcesName: false,
    startSeverity: 0,
    maxSeverity: 2,
    effects: [{ energy: 1 }, { energy: 1, health: 1, healthEvery: 3 }, { energy: 1, health: 1, healthEvery: 1, happiness: 1 }, {}],
    worsenAfterHours: 12,
    worsenWhen: (s) => s.hunger < 30,
    naturalRecovery: { hours: [6, 12], when: (s) => s.hunger >= 30, hint: "Eat and drink (fullness 30+). A bottle of water helps right away." },
    treatment: { name: "Rehydration drip", cost: [30, 70, 130, 200], recoveryHours: [3, 6, 10, 16] },
    emergencyAtCritical: false,
    nextStep: "Drink water at the Corner Shop and eat something.",
    remedies: [
      { id: "sip_water", advice: "Sip water slowly and rest somewhere cool.", probs: GOOD },
      { id: "broth", advice: "Have some broth or a sports drink and take it easy.", probs: OKAY },
      { id: "lemon_only", advice: "A video says to drink only lemon juice. Nothing else. For a week.", probs: POOR },
      { id: "sand_elbows", advice: "A joke site says rubbing sand on your elbows \"draws the water in\". (Joke site.)", probs: BAD },
    ],
  },
  {
    id: "fever",
    name: "Fever (infection)",
    symptomName: "fever",
    searchQuery: "how to cure a fever at home",
    description: "A general infection with a fever, chills and aches.",
    symptoms: [
      "You feel warm and a little shivery.",
      "Chills, aches and a pounding headache.",
      "A high fever. You can barely stand.",
      "",
    ],
    causes: ["Run-down health makes infections more likely", "A small chance for anyone"],
    announcesName: false,
    startSeverity: 0,
    maxSeverity: 2,
    effects: [{ energy: 1 }, { energy: 1, health: 1, healthEvery: 4 }, { energy: 1, health: 1, healthEvery: 2, activityEnergyMult: 1.5 }, {}],
    worsenAfterHours: 30,
    worsenWhen: (s) => !(s.energy >= 60 && s.hunger >= 40),
    naturalRecovery: { hours: [30, 60], when: (s) => s.energy >= 30 && s.hunger >= 30, hint: "Rest and eat (energy 30+, fullness 30+) and give it time." },
    treatment: { name: "Anti-viral treatment", cost: [50, 100, 180, 260], recoveryHours: [8, 16, 24, 36] },
    emergencyAtCritical: false,
    complication: "pneumonia",
    nextStep: "Rest, eat and drink. See a doctor if it keeps getting worse; an untreated fever can turn into something serious.",
    remedies: [
      { id: "water_rest", advice: "Drink plenty of water, get some rest, and wait for your body to recover.", probs: GOOD },
      { id: "cool_cloth", advice: "Take a lukewarm bath and keep a damp cloth on your forehead.", probs: OKAY },
      { id: "toast_only", advice: "A blog insists you eat only plain toast for three days. \"Works every time!\"", probs: POOR },
      { id: "frozen_pizza", advice: "A very confident stranger says to hold a frozen pizza to your forehead. (Absolutely fictional.)", probs: BAD },
    ],
  },
  {
    id: "depression",
    name: "Depression",
    symptomName: "a heavy, hopeless mood",
    searchQuery: "feeling hopeless for days",
    description: "A depression-like condition that follows long stretches of very low happiness.",
    symptoms: [
      "A heavy mood hangs over everything. Things feel a bit pointless.",
      "You can't summon the motivation to do much. Even friends feel like effort.",
      "Everything feels grey and exhausting.",
      "",
    ],
    causes: ["Long periods of very low happiness"],
    announcesName: true,
    startSeverity: 0,
    maxSeverity: 2,
    effects: [
      { socialMult: 0.75, happinessMult: 0.75 },
      { socialMult: 0.5, happinessMult: 0.5, motivationMult: 0.75 },
      { socialMult: 0.5, happinessMult: 0.4, motivationMult: 0.5, energy: 1 },
      {},
    ],
    worsenAfterHours: 72,
    worsenWhen: (s) => s.happiness <= 25,
    naturalRecovery: { hours: [36, 72], when: (s) => s.happiness >= 35, hint: "Time, small wins and time with people (happiness 35+) help. Social visits speed it up." },
    treatment: { name: "Counselling course", cost: [50, 90, 150, 220], recoveryHours: [24, 48, 72, 96] },
    emergencyAtCritical: false,
    nextStep: "Spend time with friends and family, do small enjoyable things, and see a counsellor if it persists.",
    remedies: [
      { id: "reach_out", advice: "Talk to someone you trust, get outside, and keep to a simple routine.", probs: GOOD },
      { id: "small_tasks", advice: "Do one small task a day and give yourself credit for it.", probs: OKAY },
      { id: "quote_marathon", advice: "A site recommends reading 100 motivational quotes in a row for \"instant happiness\".", probs: POOR },
      { id: "just_stop", advice: "A forum comment says \"just stop being sad\" and never mention it again. (Bad advice.)", probs: BAD },
    ],
  },
  {
    id: "pneumonia",
    name: "Pneumonia",
    symptomName: "a rattling cough and chest pain",
    searchQuery: "rattling cough and chest pain",
    description: "A serious lung infection, often a complication of a neglected fever. It needs professional treatment.",
    symptoms: [
      "",
      "A rattling cough and aching chest. Every breath is work.",
      "Painful, laboured breathing and a burning fever.",
      "You can barely breathe. This is a medical emergency.",
    ],
    causes: ["A fever left untreated", "Terrible internet advice"],
    announcesName: false,
    startSeverity: 1,
    maxSeverity: 3,
    effects: [
      {},
      { energy: 1, health: 1, healthEvery: 3, activityEnergyMult: 1.5 },
      { energy: 1, health: 1, healthEvery: 1, activityEnergyMult: 2 },
      { energy: 2, health: 2, healthEvery: 1, activityEnergyMult: 2 },
    ],
    worsenAfterHours: 18,
    naturalRecovery: null,
    treatment: { name: "Hospital pneumonia care", cost: [150, 260, 380, 520], recoveryHours: [24, 36, 48, 60] },
    emergencyAtCritical: true,
    nextStep: "Go to the hospital. Home remedies are unlikely to help with something this serious.",
    remedies: [
      { id: "rest_fluids", advice: "Rest, drink fluids and keep warm. See a doctor if breathing gets hard.", probs: S_GOOD },
      { id: "steam_room", advice: "Sit in a steamy bathroom for a while and hope for the best.", probs: S_OKAY },
      { id: "syrup_chug", advice: "A shady ad says to chug a bottle of fruit syrup. \"Doctors hate it!\" (Fictional ad.)", probs: S_POOR },
      { id: "cold_walk", advice: "A tough-guy post says to walk it off in the cold. (Tough-guy posts are fiction.)", probs: S_BAD },
    ],
  },
];

const DEF_MAP: Record<string, ConditionDef> = Object.fromEntries(DEFS.map((d) => [d.id, d]));
export const CONDITION_DEFS = DEFS;
export const conditionDef = (id: string): ConditionDef | undefined => DEF_MAP[id];

export function pushNotice(s: GameState, n: Omit<GameNotice, "id">) {
  s.noticeSeq = (s.noticeSeq || 0) + 1;
  s.notices = [...s.notices, { ...n, id: s.noticeSeq }].slice(-6);
}

export function hasCondition(s: GameState, id: string): boolean {
  return s.conditions.some((c) => c.id === id);
}

/** Display name: the real name after diagnosis, otherwise just the symptoms. */
export function conditionLabel(c: ActiveCondition): string {
  const def = DEF_MAP[c.id];
  if (!def) return "Unknown condition";
  return c.diagnosed ? def.name : `Unidentified symptoms (${def.symptomName})`;
}

export function treatmentCost(c: ActiveCondition): number {
  const def = DEF_MAP[c.id];
  return def ? def.treatment.cost[Math.min(3, c.severity)] : 0;
}

export function treatmentHours(c: ActiveCondition): number {
  const def = DEF_MAP[c.id];
  return def ? def.treatment.recoveryHours[Math.min(3, c.severity)] : 0;
}

const treatedFactor = (c: ActiveCondition) => (c.treatedUntil > 0 ? 0.5 : 1);

export function addCondition(s: GameState, id: string, severity: number | undefined, logs: string[]): boolean {
  const def = DEF_MAP[id];
  if (!def || hasCondition(s, id)) return false; // never create a duplicate copy
  const sev = Math.max(0, Math.min(def.maxSeverity, severity ?? def.startSeverity));
  const cond: ActiveCondition = {
    id,
    severity: sev,
    since: nowOf(s),
    diagnosed: false,
    untreatedHours: 0,
    recovery: 0,
    treatedUntil: 0,
    worsenDelayUntil: 0,
    remediesTried: [],
    offeredRemedy: "",
    lastRemedyAt: -1000,
  };
  s.conditions = [...s.conditions, cond];
  const symptom = def.symptoms[sev] || `You feel unwell: ${def.symptomName}.`;
  const named = def.announcesName ? ` This looks like ${def.name.toLowerCase()}.` : " You aren't sure what it is. A hospital check-up can tell you.";
  logs.push(`${symptom}${named}`);
  pushNotice(s, {
    kind: "illness",
    tone: "warning",
    title: def.announcesName ? `You've developed ${def.name.toLowerCase()}` : "You're feeling unwell",
    body: `${symptom}${named}\nWhat you can do: ${def.nextStep}`,
  });
  return true;
}

export function removeCondition(s: GameState, id: string, how: string, logs: string[], quiet = false) {
  const cond = s.conditions.find((c) => c.id === id);
  const def = DEF_MAP[id];
  if (!cond || !def) return;
  s.conditions = s.conditions.filter((c) => c.id !== id);
  s.medicalHistory = [...s.medicalHistory, { id, name: def.name, severity: cond.severity, since: cond.since, endedAt: nowOf(s), how }].slice(-20);
  if (!quiet) {
    logs.push(`You've recovered from ${cond.diagnosed ? def.name.toLowerCase() : def.symptomName} (${how}).`);
    pushNotice(s, { kind: "cure", tone: "good", title: "You've recovered", body: `Your ${noArticle(cond.diagnosed ? def.name.toLowerCase() : def.symptomName)} has cleared up (${how}). Take care of yourself so it doesn't come back.` });
  }
}

function effectsOf(c: ActiveCondition): ConditionEffects {
  const def = DEF_MAP[c.id];
  return (def && def.effects[Math.min(3, c.severity)]) || {};
}

/** Activities cost this multiple of their normal energy (severe stomach ulcers double it). */
export function energyMultiplier(s: GameState): number {
  let m = 1;
  for (const c of s.conditions) {
    const e = effectsOf(c).activityEnergyMult;
    if (e && e > 1) m = Math.max(m, 1 + (e - 1) * treatedFactor(c));
  }
  return Math.min(2, m);
}

function reduction(s: GameState, key: "socialMult" | "happinessMult" | "motivationMult"): number {
  let m = 1;
  for (const c of s.conditions) {
    const e = effectsOf(c)[key];
    if (e !== undefined && e < 1) m = Math.min(m, 1 - (1 - e) * treatedFactor(c));
  }
  return m;
}
export const socialMultiplier = (s: GameState) => reduction(s, "socialMult");
export const happinessMultiplier = (s: GameState) => reduction(s, "happinessMult");
export const motivationMultiplier = (s: GameState) => reduction(s, "motivationMult");

/** Positive social contact helps depression recover faster. */
export function boostSocialRecovery(s: GameState) {
  s.conditions = s.conditions.map((c) => (c.id === "depression" && c.treatedUntil === 0 ? { ...c, recovery: c.recovery + 4 } : c));
}

export function drinkWater(s: GameState, logs: string[]): void {
  const c = s.conditions.find((x) => x.id === "dehydration");
  if (!c) return;
  if (c.severity === 0) removeCondition(s, "dehydration", "water", logs);
  else {
    s.conditions = s.conditions.map((x) => (x.id === "dehydration" ? { ...x, severity: x.severity - 1, untreatedHours: 0 } : x));
    logs.push("The water helps. Your dehydration eases a little.");
  }
}

const ONSET: { id: string; chance: (s: GameState) => number }[] = [
  { id: "stomach_ulcer", chance: (s) => (s.exposure.hunger >= MEDICAL_CONFIG.exposure.hungerStart ? Math.min(0.12, 0.01 * (s.exposure.hunger - (MEDICAL_CONFIG.exposure.hungerStart - 1))) : 0) },
  { id: "depression", chance: (s) => (s.exposure.mood >= MEDICAL_CONFIG.exposure.moodStart ? Math.min(0.1, 0.01 * (s.exposure.mood - (MEDICAL_CONFIG.exposure.moodStart - 1))) : 0) },
  { id: "exhaustion", chance: (s) => (s.exposure.fatigue >= MEDICAL_CONFIG.exposure.fatigueStart ? Math.min(0.1, 0.02 * (s.exposure.fatigue - (MEDICAL_CONFIG.exposure.fatigueStart - 1))) : 0) },
  { id: "dehydration", chance: (s) => (s.hunger <= 15 && s.exposure.hunger >= 6 ? 0.03 : 0) },
  { id: "fever", chance: (s) => (s.health < 50 ? 0.005 + (50 - s.health) * 0.001 : 0.0007) },
];

/** Runs once per elapsed game hour, from advanceTime. */
export function tickMedical(s: GameState, logs: string[]): void {
  const cfg = MEDICAL_CONFIG;
  const now = nowOf(s);
  const ex = s.exposure;

  // Exposure counters: prolonged lows build risk; recovering decays it slowly.
  if (s.hunger <= 0) ex.hunger++;
  else if (s.hunger > 25) ex.hunger = Math.max(0, ex.hunger - 1);
  if (s.happiness <= cfg.exposure.lowMood) ex.mood++;
  else if (s.happiness > 40) ex.mood = Math.max(0, ex.mood - 1);
  if (s.energy <= 5) ex.fatigue++;
  else if (s.energy > 30) ex.fatigue = Math.max(0, ex.fatigue - 1);

  for (const original of [...s.conditions]) {
    const def = DEF_MAP[original.id];
    if (!def) continue;
    const idx = s.conditions.findIndex((c) => c.id === original.id);
    if (idx < 0) continue;
    const cond = { ...s.conditions[idx], remediesTried: [...s.conditions[idx].remediesTried] };
    s.conditions = s.conditions.map((c, i) => (i === idx ? cond : c));
    const treated = cond.treatedUntil > 0;
    const e = effectsOf(cond);
    const f = treated ? 0.5 : 1;

    // Ongoing effects, applied exactly once per hour.
    if (!treated && e.health && now % (e.healthEvery || 1) === 0) s.health = clamp(s.health - e.health);
    if (e.energy) s.energy = clamp(s.energy - Math.round(e.energy * f));
    if (e.hunger) s.hunger = clamp(s.hunger - Math.round(e.hunger * f));
    if (e.happiness) s.happiness = clamp(s.happiness - Math.round(e.happiness * f));

    if (treated) {
      if (now >= cond.treatedUntil) removeCondition(s, cond.id, "treatment", logs);
      continue;
    }

    // Natural recovery.
    const nr = def.naturalRecovery;
    if (nr && cond.severity < nr.hours.length && nr.when(s)) {
      cond.recovery++;
      if (cond.recovery >= nr.hours[cond.severity]) {
        removeCondition(s, cond.id, "rest, food and time", logs);
        continue;
      }
    }

    // Progression when untreated.
    if (def.worsenAfterHours && now >= cond.worsenDelayUntil && (!def.worsenWhen || def.worsenWhen(s))) {
      cond.untreatedHours++;
      if (cond.untreatedHours >= def.worsenAfterHours) {
        cond.untreatedHours = 0;
        if (cond.severity < def.maxSeverity) {
          cond.severity++;
          cond.recovery = 0;
          const sev = severityName(cond.severity);
          const label = cond.diagnosed ? def.name.toLowerCase() : def.symptomName;
          const symptom = def.symptoms[cond.severity] || "";
          logs.push(`Your ${noArticle(label)} is getting worse (${sev}). ${symptom}`.trim());
          pushNotice(s, { kind: "worsen", tone: cond.severity >= 2 ? "danger" : "warning", title: `Your ${noArticle(label)} is getting worse`, body: `${symptom}\nIt is now ${sev}. ${def.nextStep}` });
        } else if (def.complication) {
          addCondition(s, def.complication, undefined, logs);
        }
      }
    }
  }

  // Onset: at most one new condition per hour, never a duplicate. Admitted patients are in a clean ward.
  if (cfg.onsetEnabled && !(s.hospitalUntil > nowOf(s))) {
    for (const rule of ONSET) {
      if (hasCondition(s, rule.id)) continue;
      const p = rule.chance(s);
      if (p > 0 && Math.random() < p) {
        addCondition(s, rule.id, undefined, logs);
        break;
      }
    }
  }

  // Critical-health emergency warning, once per crossing.
  if (s.health <= cfg.criticalHealth && !s.criticalWarned) {
    s.criticalWarned = true;
    pushNotice(s, {
      kind: "critical",
      tone: "danger",
      title: "Your health is critical",
      body: "You're in danger of collapsing. Eat, rest, buy medicine, or go to the hospital now. If your health stays at a life-threatening level, you can die; you have a short window to recover or seek emergency care.",
    });
  } else if (s.health > cfg.criticalHealth + 10) s.criticalWarned = false;
}

// ---- hospital ----
export function diagnoseAll(s: GameState): string[] {
  const found: string[] = [];
  s.conditions = s.conditions.map((c) => {
    if (!c.diagnosed) {
      const def = DEF_MAP[c.id];
      if (def) found.push(def.name);
      return { ...c, diagnosed: true };
    }
    return c;
  });
  return found;
}

export function medicalReport(s: GameState): string {
  if (s.conditions.length === 0) return "The doctor finds no illnesses. You're in good shape, so keep eating and sleeping well.";
  return s.conditions
    .map((c) => {
      const def = DEF_MAP[c.id];
      if (!def) return "";
      const status = c.treatedUntil > 0 ? "in treatment" : def.naturalRecovery && c.severity < def.naturalRecovery.hours.length ? "can recover with care" : "needs treatment";
      return `${def.name} (${severityName(c.severity)}, ${status}). ${def.nextStep} Treatment: ${def.treatment.name}, $${treatmentCost(c)}.`;
    })
    .filter(Boolean)
    .join("\n");
}

/** Treatment starts a recovery countdown. Returns an error string, or null on success. */
export function startTreatment(s: GameState, c: ActiveCondition, startHour: number): ActiveCondition {
  const updated = { ...c, treatedUntil: startHour + treatmentHours(c), diagnosed: true };
  s.conditions = s.conditions.map((x) => (x.id === c.id ? updated : x));
  return updated;
}

export function criticalEmergencies(s: GameState): ActiveCondition[] {
  return s.conditions.filter((c) => c.severity >= 3 && DEF_MAP[c.id]?.emergencyAtCritical);
}

/** Emergency care: drop a critical condition to severe, diagnose it and start treatment until `untilHour`. Returns its cost. */
export function stabilise(s: GameState, c: ActiveCondition, untilHour: number): number {
  const sev = Math.min(2, c.severity);
  const cost = DEF_MAP[c.id] ? DEF_MAP[c.id].treatment.cost[sev] : 0;
  s.conditions = s.conditions.map((x) => (x.id === c.id ? { ...x, severity: sev, diagnosed: true, treatedUntil: untilHour, untreatedHours: 0 } : x));
  return cost;
}

// ---- online advice ----
export function remedyProbs(condId: string, remedyId: string, severity: number): OutcomeProbs {
  const def = DEF_MAP[condId];
  const base = def?.remedies.find((r) => r.id === remedyId)?.probs || BAD;
  const penalty = MEDICAL_CONFIG.remedy.severityPenalty[Math.min(3, Math.max(0, severity))] || 0;
  const moved = (base[0] + base[1]) * penalty;
  const takeCure = base[0] * penalty;
  const takePartial = base[1] * penalty;
  return [base[0] - takeCure, base[1] - takePartial, base[2] + moved * 0.5, base[3] + moved * 0.5, base[4]];
}

/** Average chance that advice from this condition's pool does nothing, or worse, for a case of the given severity. */
export function remedyFailureChance(condId: string, severity: number): number {
  const def = DEF_MAP[condId];
  if (!def || def.remedies.length === 0) return 0;
  const total = def.remedies.reduce((sum, r) => {
    const p = remedyProbs(condId, r.id, severity);
    return sum + p[2] + p[3] + p[4];
  }, 0);
  return total / def.remedies.length;
}

export function remedyAvailability(s: GameState, c: ActiveCondition): { ok: boolean; reason: string } {
  const def = DEF_MAP[c.id];
  if (!def) return { ok: false, reason: "No advice found." };
  if (c.treatedUntil > 0) return { ok: false, reason: "You're already in treatment for this." };
  if (c.remediesTried.length >= MEDICAL_CONFIG.remedy.maxAttempts) return { ok: false, reason: "You've run out of online ideas for this. A doctor is your best option." };
  const wait = c.lastRemedyAt + MEDICAL_CONFIG.remedy.cooldownHours - nowOf(s);
  if (wait > 0) return { ok: false, reason: `Give the last attempt some time to work. You can try again in about ${wait} hour${wait === 1 ? "" : "s"}.` };
  if (!def.remedies.some((r) => !c.remediesTried.includes(r.id))) return { ok: false, reason: "You've already tried everything the internet suggested." };
  return { ok: true, reason: "" };
}

/** Offer the next untried piece of advice. The same advice is shown until it is tried, so searching can't re-roll it. */
export function searchRemedy(s: GameState, condId: string): { ok: boolean; message: string; remedy?: Remedy } {
  const c = s.conditions.find((x) => x.id === condId);
  const def = DEF_MAP[condId];
  if (!c || !def) return { ok: false, message: "You don't have any symptoms like that." };
  const avail = remedyAvailability(s, c);
  if (!avail.ok) return { ok: false, message: avail.reason };
  let remedy = def.remedies.find((r) => r.id === c.offeredRemedy && !c.remediesTried.includes(r.id));
  if (!remedy) {
    const untried = def.remedies.filter((r) => !c.remediesTried.includes(r.id));
    remedy = untried[Math.floor(Math.random() * untried.length)];
    const chosen = remedy;
    s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, offeredRemedy: chosen.id } : x));
  }
  return { ok: true, message: `Google says: ${remedy.advice}`, remedy };
}

/** Resolve the offered advice. `roll` is injectable for tests. */
export function tryRemedy(s: GameState, condId: string, logs: string[], roll: number = Math.random()): { ok: boolean; message: string; outcome?: RemedyOutcome } {
  const c = s.conditions.find((x) => x.id === condId);
  const def = DEF_MAP[condId];
  if (!c || !def) return { ok: false, message: "You don't have any symptoms like that." };
  const avail = remedyAvailability(s, c);
  if (!avail.ok) return { ok: false, message: avail.reason };
  const remedy = def.remedies.find((r) => r.id === c.offeredRemedy && !c.remediesTried.includes(r.id));
  if (!remedy) return { ok: false, message: "Search for advice first, then pick something to try." };

  const probs = remedyProbs(condId, remedy.id, c.severity);
  let acc = 0;
  let outcome: RemedyOutcome = "terrible";
  for (let i = 0; i < OUTCOMES.length; i++) {
    acc += probs[i];
    if (roll < acc) {
      outcome = OUTCOMES[i];
      break;
    }
  }

  const label = c.diagnosed ? def.name.toLowerCase() : def.symptomName;
  const now = nowOf(s);
  // Record the attempt first, so no outcome can be re-rolled.
  s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, remediesTried: [...x.remediesTried, remedy.id], offeredRemedy: "", lastRemedyAt: now } : x));
  const cur = () => s.conditions.find((x) => x.id === condId)!;
  let message = "";
  let tone: GameNotice["tone"] = "info";
  let title = "Online advice";

  if (outcome === "cure") {
    removeCondition(s, condId, "home remedy", logs, true);
    message = `After following the advice and resting, you feel much better. Your ${noArticle(label)} has disappeared.`;
    tone = "good";
    title = "It worked!";
  } else if (outcome === "partial") {
    const now2 = cur();
    if (now2.severity > 0) {
      s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, severity: x.severity - 1, untreatedHours: 0, recovery: 0 } : x));
    } else {
      s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, worsenDelayUntil: now + 12 } : x));
      s.health = clamp(s.health + 2);
    }
    message = "The advice helped a little. Your condition is improving, but you are not completely recovered.";
    tone = "info";
    title = "It helped a little";
  } else if (outcome === "nothing") {
    message = "You followed the instructions, but nothing changed. Your symptoms are still there.";
    title = "Nothing happened";
  } else if (outcome === "worse") {
    s.health = clamp(s.health - 5);
    s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, severity: Math.min(def.maxSeverity, x.severity + 1), untreatedHours: 0 } : x));
    message = "You tried the remedy you found online, but your symptoms became worse. You may need professional treatment.";
    tone = "warning";
    title = "It made things worse";
  } else {
    s.health = clamp(s.health - 15);
    s.conditions = s.conditions.map((x) => (x.id === condId ? { ...x, severity: Math.min(def.maxSeverity, x.severity + 1), untreatedHours: 0 } : x));
    if (def.complication) addCondition(s, def.complication, undefined, logs);
    message = "Your condition is getting worse. This advice has not helped, and you should consider visiting the hospital.";
    tone = "danger";
    title = "That was terrible advice";
  }
  pushNotice(s, { kind: "remedy", tone, title, body: `${remedy.advice}\n\n${message}` });
  return { ok: true, message, outcome };
}

// ---- persistence ----
export function hydrateMedical(source: any) {
  const known = (id: any) => typeof id === "string" && !!DEF_MAP[id];
  const num = (n: any, d = 0) => (Number.isFinite(n) ? Number(n) : d);
  const conditions: ActiveCondition[] = (Array.isArray(source.conditions) ? source.conditions : [])
    .filter((c: any) => c && known(c.id))
    .reduce((acc: ActiveCondition[], c: any) => {
      if (acc.some((x) => x.id === c.id)) return acc; // collapse accidental duplicates
      acc.push({
        id: c.id,
        severity: Math.max(0, Math.min(3, Math.floor(num(c.severity)))),
        since: num(c.since),
        diagnosed: !!c.diagnosed,
        untreatedHours: Math.max(0, num(c.untreatedHours)),
        recovery: Math.max(0, num(c.recovery)),
        treatedUntil: Math.max(0, num(c.treatedUntil)),
        worsenDelayUntil: Math.max(0, num(c.worsenDelayUntil)),
        remediesTried: Array.isArray(c.remediesTried) ? c.remediesTried.filter((r: any) => typeof r === "string") : [],
        offeredRemedy: typeof c.offeredRemedy === "string" ? c.offeredRemedy : "",
        lastRemedyAt: num(c.lastRemedyAt, -1000),
      });
      return acc;
    }, []);
  const history: HistoryEntry[] = (Array.isArray(source.medicalHistory) ? source.medicalHistory : []).filter((h: any) => h && typeof h.name === "string");
  const ex = source.exposure || {};
  const notices: GameNotice[] = (Array.isArray(source.notices) ? source.notices : []).filter((n: any) => n && typeof n.title === "string" && typeof n.body === "string");
  return {
    conditions,
    medicalHistory: history,
    exposure: { hunger: Math.max(0, num(ex.hunger)), mood: Math.max(0, num(ex.mood)), fatigue: Math.max(0, num(ex.fatigue)) },
    passOuts: (Array.isArray(source.passOuts) ? source.passOuts : []).filter((n: any) => Number.isFinite(n)),
    notices,
    noticeSeq: Math.max(num(source.noticeSeq), ...notices.map((n) => n.id || 0), 0),
    criticalWarned: !!source.criticalWarned,
  };
}
