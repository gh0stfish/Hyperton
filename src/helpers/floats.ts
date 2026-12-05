/**
 * Floats ID for Hyperton: sign-in, cloud saves and achievements.
 *
 * The Floats SDK (public/floats-sdk.js, canonical copy in the FLOATS-ID repo) draws the sign-in
 * page, the corner account button, the "sign in or play as a guest" prompt and achievement toasts.
 * This module types it and holds Hyperton's achievement catalog. Ids and targets must match
 * public.achievement_defs (FLOATS-ID/supabase/migrations).
 */
import type { GameSnapshot, GameState } from "./gameEngine";

export interface FloatsAchievement { id: string; title: string; description: string; hint?: string; target: number }
export interface FloatsUser { id: string; email?: string }
export interface FloatsProfile { display_name: string; username: string; tag: string; avatar_url: string | null; floats_id: string }
export type AskResult = "signed-in" | "guest" | "cancel";

export interface FloatsSdk {
  version: string;
  LAUNCHER_URL: string;
  init(opts: { game: string; title: string; catalog: FloatsAchievement[]; corner?: "bottom-right" | "bottom-left" | false; prompt?: boolean | number }): FloatsSdk;
  ready: Promise<void>;
  client(): Promise<any>;
  readonly user: FloatsUser | null;
  readonly profile: FloatsProfile | null;
  readonly signedIn: boolean;
  displayName(): string;
  onAuth(fn: (user: FloatsUser | null, profile: FloatsProfile | null) => void): () => void;
  openAccount(): Promise<AskResult>;
  ask(opts?: { title?: string; message?: string; guestLabel?: string }): Promise<AskResult>;
  signOut(): Promise<void>;
  showCorner(on: boolean): void;
  setStatus(text: string): void;
  toast(text: string): void;
  achievements: { update(values: Record<string, number>, opts?: { silent?: boolean }): FloatsAchievement[]; list(): (FloatsAchievement & { progress: number; unlocked: boolean })[] };
  privacy?: { open(view?: "privacy" | "delete"): Promise<unknown>; readonly analytics: boolean; readonly decided: boolean; setAnalytics(on: boolean): void };
  legal?: { version: string; privacy: string; terms: string; storage: string; contact: string; ensure(): Promise<boolean> };
}

declare global { interface Window { Floats?: FloatsSdk } }

/** The SDK, or null when it could not load (the game then simply plays as a guest). */
export const floats = (): FloatsSdk | null => (typeof window !== "undefined" && window.Floats ? window.Floats : null);

export const SAVE_KEY = "super-city-save";
/** Cloud slot (hyperton_saves.id) the life in SAVE_KEY mirrors to. Absent = a guest life. */
export const ACTIVE_SLOT_KEY = "floats-active-save-slot";

export const HYPERTON_ACHIEVEMENTS: FloatsAchievement[] = [
  { id: "clock_in", title: "Clock In", description: "Get a job through Jobber and finish your first shift.", hint: "Open the phone, find a job on Jobber and go to work.", target: 1 },
  { id: "hard_worker", title: "Hard Worker", description: "Complete 20 work shifts.", hint: "Show up for your shifts. Missed shifts don't count.", target: 20 },
  { id: "moving_up", title: "Moving Up", description: "Earn a promotion at work.", hint: "Keep your work score high and accept the promotion when your boss offers it.", target: 1 },
  { id: "back_to_school", title: "Back to School", description: "Finish a career course and earn a qualification.", hint: "Courses unlock better jobs. Check the careers screen.", target: 1 },
  { id: "stacked", title: "Stacked", description: "Build up $5,000 more than you started with, between cash and savings.", hint: "Work, freelance and spend carefully.", target: 5000 },
  { id: "hyperton_rich", title: "Hyperton Rich", description: "Build up $50,000 more than you started with, between cash and savings.", hint: "A business or a senior job gets you there faster.", target: 50000 },
  { id: "social_circle", title: "Social Circle", description: "Make 3 new friends in the city.", hint: "Talk to people you meet around Hyperton.", target: 3 },
  { id: "its_a_match", title: "It's a Match", description: "Join P.U.L.S.E and match with someone.", hint: "Set up your P.U.L.S.E profile on the phone and start swiping.", target: 1 },
  { id: "going_steady", title: "Going Steady", description: "Make it official with someone you met on P.U.L.S.E.", hint: "Chat, go on dates and keep the spark alive.", target: 1 },
  { id: "getting_good", title: "Getting Good", description: "Train any skill to level 5.", hint: "Practise at home, the gym, or on the job.", target: 5 },
  { id: "local_legend", title: "Local Legend", description: "Reach player level 10.", hint: "Everything you do earns XP.", target: 10 },
  { id: "open_for_business", title: "Open for Business", description: "Start your own business.", hint: "Use the Entrepreneur app once you have savings.", target: 1 },
  { id: "awakened", title: "Awakened", description: "Awaken a superpower of your own.", hint: "Rumour says the city's labs have strange side effects.", target: 1 },
  { id: "one_month_in", title: "One Month In", description: "Live 30 days in Hyperton.", hint: "Eat, sleep and stay healthy. Days pass as you play.", target: 30 },
];

/** Current value for every achievement, read from a life. Progress never goes backwards in the SDK. */
export function achievementProgress(s: GameState): Record<string, number> {
  const jobs = [s.employment, ...(s.employmentHistory || [])].filter(Boolean) as NonNullable<GameState["employment"]>[];
  const shifts = jobs.reduce((n, j) => n + (j.shiftsCompleted || 0), 0);
  const promotions = jobs.reduce((n, j) => n + (j.promotions || 0), 0);
  // Money the family started you with doesn't count: a wealthy start shouldn't unlock "Stacked" on day one.
  const wealth = Math.max(0, (s.money || 0) + (s.savings || 0) - (s.lore?.money || 0));
  const newFriends = Math.max(0, (s.friends || []).length - (s.lore?.startingFriends || []).length);
  const social = s.pulseDating?.social;
  const bestSkill = Math.max(0, ...Object.values(s.skills || {}).map((k) => k?.level || 0));
  return {
    clock_in: shifts,
    hard_worker: shifts,
    moving_up: promotions,
    back_to_school: (s.qualifications || []).length,
    stacked: wealth,
    hyperton_rich: wealth,
    social_circle: newFriends,
    its_a_match: social?.matches?.length || 0,
    going_steady: social?.partner && (social.partner as { status?: string }).status === "partner" ? 1 : 0,
    getting_good: bestSkill,
    local_legend: s.level || 1,
    open_for_business: (s.businesses || []).length,
    awakened: s.powers ? 1 : 0,
    one_month_in: s.day || 1,
  };
}

/** Summary stored next to each cloud slot; the Floats launcher reads it. */
export function saveMeta(snap: GameSnapshot) {
  const s = snap.state;
  return {
    characterName: s.name,
    money: s.money,
    savings: s.savings,
    level: s.level,
    day: s.day,
    job: s.employment?.title || null,
    powers: !!s.powers,
    dead: !!s.dead,
    appearance: s.appearance,
  };
}
