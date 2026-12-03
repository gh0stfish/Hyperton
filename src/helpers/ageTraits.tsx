/**
 * Age in Hyperton: players start between 18 and 37 and grow older on their birthday.
 * Traits are never picked - they come from the stage of life the character is in and change
 * automatically as the character ages. (Replaces the old pick-a-talent starting traits.)
 */

export const MIN_START_AGE = 18;
export const MAX_START_AGE = 37;

export type AgeStage = "young" | "prime" | "seasoned";

export interface AgeTrait {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
  /** Multiplier applied to skill XP gains. */
  xpMult?: number;
  /** Multiplier applied to energy spent on actions. */
  energyMult?: number;
}

export function clampStartAge(age: number): number {
  if (!Number.isFinite(age)) return MIN_START_AGE;
  return Math.min(MAX_START_AGE, Math.max(MIN_START_AGE, Math.round(age)));
}

export function randomStartAge(rng: () => number = Math.random): number {
  return MIN_START_AGE + Math.floor(rng() * (MAX_START_AGE - MIN_START_AGE + 1));
}

export function getAgeStage(age: number): AgeStage {
  if (age <= 24) return "young";
  if (age <= 31) return "prime";
  return "seasoned";
}

export const AGE_STAGE_LABEL: Record<AgeStage, string> = {
  young: "Young adult",
  prime: "In your prime",
  seasoned: "Seasoned",
};

const TRAITS: Record<AgeStage, AgeTrait[]> = {
  young: [
    { id: "quick_study", name: "Quick Study", emoji: "📚", blurb: "Skills sink in fast: +12% skill XP.", xpMult: 1.12 },
    { id: "restless_energy", name: "Restless Energy", emoji: "⚡", blurb: "Actions cost 8% less energy.", energyMult: 0.92 },
  ],
  prime: [
    { id: "steady_hands", name: "Steady Hands", emoji: "🛠️", blurb: "Peak form. No bonuses and no penalties: the baseline everyone else is measured against." },
    { id: "well_rounded", name: "Well Rounded", emoji: "⚖️", blurb: "Balanced energy and learning. Your stage of life will change when you turn 32." },
  ],
  seasoned: [
    { id: "worldly", name: "Worldly", emoji: "🧭", blurb: "You have been around: a bigger nest egg and a little more name recognition to start." },
    { id: "creaky_joints", name: "Creaky Joints", emoji: "🦴", blurb: "Actions cost 6% more energy.", energyMult: 1.06 },
  ],
};

export function getAgeTraits(age: number): AgeTrait[] {
  return TRAITS[getAgeStage(age)];
}

export function ageXpMultiplier(age: number | undefined): number {
  if (age === undefined) return 1;
  return getAgeTraits(age).reduce((m, t) => m * (t.xpMult ?? 1), 1);
}

export function ageEnergyMultiplier(age: number | undefined): number {
  if (age === undefined) return 1;
  return getAgeTraits(age).reduce((m, t) => m * (t.energyMult ?? 1), 1);
}

/** One-time adjustments to a brand-new character, by stage of life. */
export function startingAgeBonuses(age: number): { moneyMult: number; reputation: number } {
  const stage = getAgeStage(age);
  if (stage === "seasoned") return { moneyMult: 1.15, reputation: 3 };
  if (stage === "prime") return { moneyMult: 1, reputation: 0 };
  return { moneyMult: 1, reputation: 0 };
}
