// The road from civilian to hero (or villain), laid out as steps the player can follow.
//
// 1. Get powers: the Aether trial at the Research Lab is the sure way (three paid sessions on three days).
//    The old long shots (a lucky lab tour, a dodgy serum) still exist.
// 2. Choose which power wakes up.
// 3. Pick a side: make a masked identity as a Hero or a Villain.
// 4. Make your name: answer a call on the Scanner app (heroes) or pull a job (villains).
// 5. Climb Power Watch to the top ten.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";

export const TRIAL_SESSIONS = 3;
const TRIAL_PAY = 40;

export interface HeroPathState { trial: number; trialDay: number; hidden: boolean }
export const emptyHeroPath = (): HeroPathState => ({ trial: 0, trialDay: 0, hidden: false });
export function sanitizeHeroPath(raw: unknown): HeroPathState {
  const r = raw && typeof raw === "object" ? (raw as Partial<HeroPathState>) : {};
  return {
    trial: Math.max(0, Math.min(TRIAL_SESSIONS, Math.round(Number(r.trial) || 0))),
    trialDay: Math.max(0, Math.round(Number(r.trialDay) || 0)),
    hidden: r.hidden === true,
  };
}
export const heroPathOf = (s: GameState): HeroPathState => s.heroPath ?? emptyHeroPath();

export type PathNav =
  | { kind: "act"; id: string; label: string }
  | { kind: "travel"; place: string; label: string }
  | { kind: "menu"; page: string; label: string }
  | { kind: "phone"; app: "scanner" | "powerwatch"; label: string };

export interface PathStep { id: string; title: string; detail: string; done: boolean; nav?: PathNav }

const trialOpen = (s: GameState) => s.hour >= 8 && s.hour <= 15;

export function pathSteps(s: GameState): PathStep[] {
  const p = heroPathOf(s);
  const h = s.hero;
  const villain = h?.persona?.alignment === "Villain";
  const rank = h?.story?.bestRank ?? null;
  const madeName = !!h?.story?.debut || (villain && (h?.heat ?? 0) > 0);

  // After today's session there's nothing to press: the step's text says to come back tomorrow.
  const trialNav: PathNav | undefined = p.trialDay === s.day
    ? undefined
    : s.location !== "lab"
      ? { kind: "travel", place: "lab", label: "Go to the Research Lab" }
      : { kind: "act", id: "path:trial", label: `Trial session ${p.trial + 1} of ${TRIAL_SESSIONS}` };

  return [
    {
      id: "powers",
      title: "Get your powers",
      detail: s.powers ? "Something in you woke up." : `Sign up for the Aether trial at the Research Lab: ${TRIAL_SESSIONS} sessions, one a day, between 8 AM and 3 PM. Each pays $${TRIAL_PAY} and needs 25 energy. Done so far: ${p.trial}/${TRIAL_SESSIONS}.${p.trialDay === s.day ? " That's today's session done: come back tomorrow." : ""}`,
      done: !!s.powers,
      nav: s.powers ? undefined : trialNav,
    },
    {
      id: "choose",
      title: "Choose your power",
      detail: h?.power ? "You know what you can do now." : "Three sparks, one choice. Pick the power that feels like you.",
      done: !!h?.power,
      nav: s.powers && !h?.power ? { kind: "menu", page: "Powers", label: "Choose a power" } : undefined,
    },
    {
      id: "side",
      title: "Pick a side",
      detail: h?.persona
        ? `You are ${h.persona.name}, ${villain ? "a villain" : "a hero"}.`
        : "Hero: answer police calls, save people, earn fame, and Sentinel starts to notice you. Villain: pull jobs for loot, but every job raises your heat and Leadtool comes looking. Either way you need a mask, a name and a suit.",
      done: !!h?.persona,
      nav: h?.power && !h?.persona ? { kind: "menu", page: "Powers", label: "Make your identity" } : undefined,
    },
    {
      id: "debut",
      title: villain ? "Pull your first job" : "Answer your first call",
      detail: villain
        ? "Open the Scanner app on your phone. As a villain it lists jobs: a bank vault, a gala, a data heist."
        : "Open the Scanner app on your phone and answer a police call. Most crime happens at night.",
      done: madeName,
      nav: h?.persona && !madeName ? { kind: "phone", app: "scanner", label: "Open the Scanner" } : undefined,
    },
    {
      id: "rank",
      title: "Climb Power Watch",
      detail: rank ? `Best rank so far: #${rank}. The top ten is where the city starts saying your name.` : "Every call (or job) moves you up the weekly Power Watch rankings. Aim for the top ten.",
      done: rank !== null && rank <= 10,
      nav: madeName && !(rank !== null && rank <= 10) ? { kind: "phone", app: "powerwatch", label: "Check Power Watch" } : undefined,
    },
  ];
}

export const nextStep = (s: GameState) => pathSteps(s).find((x) => !x.done) ?? null;

// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

const SESSION_LINES = [
  "Dr. Imani Osei tapes sensors to your wrists and temples and runs a current you can barely feel. \"Baseline's interesting,\" she says, which is not what you want to hear. \"Same time tomorrow.\"",
  "The Aether chamber hums like a fridge full of bees. For an hour afterwards your fingertips buzz, and a lightbulb in the corridor flickers when you walk past it.",
];

export function runHeroPath(s: GameState, parts: string[]): Res {
  const [, a] = parts;
  if (a === "hide" || a === "show") {
    s.heroPath = { ...heroPathOf(s), hidden: a === "hide" };
    return { message: a === "hide" ? "Path hidden. It's always under Menu, Hero or villain." : "Path shown on your screen again.", hours: 0, energy: 0 };
  }
  if (a !== "trial") return no("Nothing happens.");
  const p = heroPathOf(s);
  if (s.powers) return no("Dr. Osei looks at your readings and goes pale. \"You don't need the trial. You need a lawyer.\"");
  if (s.location !== "lab") return no("The Aether trial runs at the Research Lab.");
  if (!trialOpen(s)) return no("Trial sessions start between 8 AM and 3 PM.");
  if (s.age < 18) return no("The trial is for adults only.");
  if (p.trialDay === s.day) return no("One session a day. Your body needs to settle.");
  if (s.energy < 25) return no("You need at least 25 energy for a trial session.");
  if (s.health < 50) return no("The doctors won't run the trial while you're unwell.");
  const session = p.trial + 1;
  s.money += TRIAL_PAY;
  s.labVisits++;
  s.heroPath = { ...p, trial: session, trialDay: s.day };
  if (session < TRIAL_SESSIONS) {
    return { message: `Aether trial, session ${session} of ${TRIAL_SESSIONS}. ${SESSION_LINES[session - 1] ?? SESSION_LINES[1]} (+$${TRIAL_PAY})`, hours: 3, energy: 15 };
  }
  s.powers = true;
  s.level++;
  s.headline = "Breaking: Power cut at the Research Lab during a clinical trial. All volunteers safe.";
  return { message: `Aether trial, final session. The chamber lights go white, then out. When the emergency lights come on, every screen in the room is showing your heartbeat, and the needle on the Aether meter has snapped clean off. Something has woken up inside you. (+$${TRIAL_PAY})`, hours: 3, energy: 20 };
}
