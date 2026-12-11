// Mini-games: rescues, fights, break-ins and hacks are played, not just rolled.
//
// The odds you'd have had on a dice roll set the difficulty: a long shot means a narrow window, a fast needle, a
// long code and targets that vanish quickly. Your power, gear and a few everyday items make specific games easier
// (a lockpick shortens a lock's code, a recon drone widens a rescue window, armour forgives a hit...).
// The result is a score from 0 to 100; 50 or more is a success. You can always skip and leave it to chance.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { CrimeDef } from "./crime";
import type { BeatKind } from "./missions";

export type MiniGameKind = "timing" | "sequence" | "reaction";
/** What the game is about, which decides which gear helps. */
export type MiniGameContext = "fight" | "rescue" | "talk" | "sleight" | "lock" | "hack" | "story";

export interface MiniGameSpec {
  kind: MiniGameKind;
  context: MiniGameContext;
  title: string;
  theme: string;
  /** The dice-roll odds this replaces, 0–1. */
  odds: number;
  /** 0 (easy) to 1 (brutal). */
  difficulty: number;
  // timing
  zone: number;
  speed: number;
  rounds: number;
  // sequence
  length: number;
  showMs: number;
  // reaction
  targets: number;
  lifeMs: number;
  /** Successes needed (timing rounds, reaction targets). */
  needed: number;
  /** Mistakes forgiven. */
  forgive: number;
  /** What made it easier, for the intro screen. */
  helps: string[];
}

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const owned = (s: GameState, kind: string) => s.inventory.some((i) => i.gear === kind && (i.condition ?? 100) > 0);
const ownsItem = (s: GameState, base: string) => s.inventory.some((i) => (i.id === base || i.id.startsWith(`${base}-`)) && !i.faulty);

export function difficultyLabel(d: number): string {
  return d < 0.25 ? "Easy" : d < 0.45 ? "Fair" : d < 0.65 ? "Hard" : d < 0.8 ? "Very hard" : "Brutal";
}

/** Build a game from the odds it replaces. */
export function buildSpec(s: GameState, kind: MiniGameKind, context: MiniGameContext, odds: number, title: string, theme: string): MiniGameSpec {
  const o = clamp(odds, 0.05, 0.95);
  const d = 1 - o;
  const spec: MiniGameSpec = {
    kind, context, title, theme, odds: o, difficulty: d,
    zone: clamp(0.3 - d * 0.24, 0.05, 0.4),
    speed: 0.55 + d * 1.35,
    rounds: 3,
    length: 3 + Math.round(d * 4),
    showMs: Math.round(900 - d * 450),
    targets: 6,
    lifeMs: Math.round(1500 - d * 900),
    needed: kind === "reaction" ? Math.ceil(6 * (0.4 + d * 0.3)) : 2,
    forgive: 0,
    helps: [],
  };
  applyHelps(s, spec);
  return spec;
}

/** Gear, everyday items and powers that make particular games easier. */
function applyHelps(s: GameState, g: MiniGameSpec): void {
  const help = (why: string, f: () => void) => { f(); g.helps.push(why); };
  const fightish = g.context === "fight";
  const rescueish = g.context === "rescue" || g.context === "story";
  const crimeish = g.context === "sleight" || g.context === "lock" || g.context === "hack";
  // Gear.
  if (owned(s, "drone") && (rescueish || g.context === "lock")) help("Recon drone: you can see it coming (wider window)", () => { g.zone *= 1.25; g.lifeMs *= 1.1; });
  if (owned(s, "grapple") && rescueish) help("Grapple launcher: you get there faster (slower needle)", () => { g.speed *= 0.85; g.lifeMs *= 1.1; });
  if (owned(s, "stunner") && fightish) help("Stun gauntlet: one touch drops them (one fewer hit needed)", () => { g.needed -= 1; });
  if (owned(s, "armor") && fightish) help("Kevlar weave: shrug off one mistake", () => { g.forgive += 1; });
  if (owned(s, "cloak") && crimeish) help("Camo cloak: nobody sees one slip-up", () => { g.forgive += 1; g.showMs *= 1.15; });
  if (owned(s, "lockpick") && g.context === "lock") help("Electronic lockpick: a shorter code", () => { g.length -= 2; });
  if (owned(s, "scanner") && (crimeish || rescueish)) help("Police scanner: you hear the police coming (wider window)", () => { g.zone *= 1.15; });
  if (owned(s, "exo") && (fightish || rescueish)) help("Exo-frame: stronger and faster", () => { g.lifeMs *= 1.15; g.zone *= 1.15; });
  const suit = ["suit3", "suit2", "suit1"].find((k) => owned(s, k));
  if (suit && (fightish || rescueish)) help("Your powered suit does half the work", () => { const m = suit === "suit3" ? 1.4 : suit === "suit2" ? 1.3 : 1.2; g.lifeMs *= m; g.zone *= m; g.needed -= 1; });
  if (owned(s, "coil")) help("Superconductor coil: everything runs smoother", () => { g.lifeMs *= 1.1; g.zone *= 1.1; g.showMs *= 1.1; });
  // Everyday things you own.
  if (ownsItem(s, "pawn_controller") && g.kind === "reaction") help("Old game controller: your reflexes are sharp", () => { g.lifeMs *= 1.1; });
  if (ownsItem(s, "pawn_laptop") && g.context === "hack") help("Your laptop: a shorter exploit", () => { g.length -= 1; });
  if (ownsItem(s, "pawn_toolkit") && g.context === "lock") help("Toolkit: you know your way round a lock", () => { g.length -= 1; });
  if (ownsItem(s, "pawn_gadget") && g.context === "hack") help("Signal gadget: you can hear the pattern (longer look)", () => { g.showMs *= 1.2; });
  if (ownsItem(s, "pawn_watch") && g.kind === "timing") help("Your watch: you're good with timing", () => { g.zone *= 1.05; });
  // Powers.
  const p = s.powers ? s.hero?.power : null;
  if (p === "speed" && g.kind !== "sequence") help("Hyperspeed: the world slows down", () => { g.lifeMs *= 1.25; g.speed *= 0.8; });
  if ((p === "strength" || p === "force") && fightish) help("Your power soaks up a hit", () => { g.forgive += 1; });
  if ((p === "kinesis" || p === "flight") && rescueish) help("Your power reaches what hands can't (wider window)", () => { g.zone *= 1.2; });
  if (p === "volt" && (g.context === "hack" || g.context === "lock")) help("Electrokinesis: you feel the current", () => { g.length -= 1; });
  if (p === "illusion" && crimeish) help("Illusions: they saw someone else", () => { g.forgive += 1; });
  if (p === "empath" && g.context === "talk") help("Empathy: you know what they need to hear", () => { g.zone *= 1.3; });
  if (p && EXTRA_HELPS[p]) EXTRA_HELPS[p](g, help);
  g.zone = clamp(g.zone, 0.05, 0.5);
  g.speed = clamp(g.speed, 0.4, 2.2);
  g.length = clamp(Math.round(g.length), 2, 8);
  g.showMs = Math.round(clamp(g.showMs, 350, 1200));
  g.lifeMs = Math.round(clamp(g.lifeMs, 450, 2200));
  g.needed = clamp(Math.round(g.needed), 1, g.kind === "reaction" ? g.targets : g.rounds);
}

type HelpFn = (g: MiniGameSpec, help: (why: string, f: () => void) => void) => void;
/** How the newer powers help in mini-games. */
export const EXTRA_HELPS: Record<string, HelpFn> = {
  pyro: (g, help) => { if (g.context === "fight") help("Pyrokinesis: they back off from the flames", () => { g.needed -= 1; }); },
  cryo: (g, help) => { if (g.kind === "timing") help("Cryokinesis: you slow everything down", () => { g.speed *= 0.8; }); },
  shift: (g, help) => { if (g.context === "sleight" || g.context === "talk") help("Shapeshifting: you look like someone they trust", () => { g.zone *= 1.25; g.forgive += 1; }); },
  phase: (g, help) => { if (g.context === "lock") help("Phasing: you walk through the door instead", () => { g.length -= 2; }); else if (g.context === "fight") help("Phasing: their hits pass through you", () => { g.forgive += 1; }); },
  teleport: (g, help) => { if (g.context === "rescue" || g.context === "story") help("Teleportation: you're there before it happens", () => { g.zone *= 1.25; g.speed *= 0.85; }); },
  regen: (g, help) => { if (g.context === "fight") help("Regeneration: you can take a few mistakes", () => { g.forgive += 2; }); },
  techno: (g, help) => { if (g.context === "hack" || g.context === "lock") help("Technopathy: the machine wants to help you", () => { g.length -= 2; g.showMs *= 1.2; }); },
  sonic: (g, help) => { if (g.kind === "reaction") help("Sonic scream: you can hit them from anywhere", () => { g.lifeMs *= 1.2; }); },
  gravity: (g, help) => { if (g.context === "rescue" || g.context === "fight") help("Gravity control: everything falls slower", () => { g.speed *= 0.8; g.lifeMs *= 1.15; }); },
  heal: (g, help) => { if (g.context === "rescue") help("Healing touch: you keep them alive while you work", () => { g.zone *= 1.3; g.needed -= 1; }); },
  weather: (g, help) => { if (g.context === "fight" || g.context === "rescue") help("Weather control: the storm is on your side", () => { g.zone *= 1.15; g.lifeMs *= 1.1; }); },
  invis: (g, help) => { if (g.context === "sleight" || g.context === "lock" || g.context === "hack") help("Invisibility: nobody sees a thing", () => { g.forgive += 1; g.zone *= 1.2; g.showMs *= 1.1; }); },
};

// ---------------------------------------------------------------------------------------------------------------
// What each crime or scanner beat plays as.
// ---------------------------------------------------------------------------------------------------------------

const CRIME_THEME: Record<string, string> = {
  pickpocket: "Lift the wallet while they're looking away",
  shoplift: "Pocket it between the camera sweeps",
  scam: "Keep them on the line: say the right thing at the right time",
  fraud: "Slide the forged papers past the clerk",
  extortion: "Hold their stare until they blink",
  robbery: "Control the room before anyone hits the alarm",
  mugging: "Get in, get the bag, get out",
  collect: "Make your point without starting a war",
  kidnap: "Take the courier before his escort notices",
  crewjob: "Hit every green light on the getaway",
  hack: "Repeat the exploit before the session times out",
  idtheft: "Grab the logins as they scroll past",
  datatheft: "Copy the files in the right order",
  prototype: "Crack the R&D door's code",
  sabotage: "Cut the wires in the right order",
  intimidate: "Show them what you are",
};

export function crimeGame(s: GameState, d: CrimeDef, odds: number): MiniGameSpec {
  const context: MiniGameContext = d.category === "cyber" ? "hack" : d.breakIn ? "lock" : d.category === "violent" || d.id === "robbery" || d.id === "intimidate" ? "fight" : "sleight";
  const kind: MiniGameKind = context === "hack" || context === "lock" ? "sequence" : context === "fight" ? "reaction" : "timing";
  return buildSpec(s, kind, context, odds, d.name, CRIME_THEME[d.id] ?? "Don't get caught");
}

export function beatGame(s: GameState, kindOfBeat: BeatKind, odds: number, title: string, label: string): MiniGameSpec {
  if (kindOfBeat === "fight") return buildSpec(s, "reaction", "fight", odds, title, label);
  if (kindOfBeat === "rescue") return buildSpec(s, "timing", "rescue", odds, title, label);
  return buildSpec(s, "timing", "talk", odds, title, label);
}

export function storyGame(s: GameState, kind: MiniGameKind, odds: number, title: string, theme: string): MiniGameSpec {
  const context: MiniGameContext = kind === "reaction" ? "fight" : kind === "sequence" ? "lock" : "story";
  return buildSpec(s, kind, context, odds, title, theme);
}

// ---------------------------------------------------------------------------------------------------------------
// Scoring (shared by the UI and the tests).
// ---------------------------------------------------------------------------------------------------------------

/** Timing: hits out of rounds, with how close to the centre each hit was (0–1). */
export function scoreTiming(spec: MiniGameSpec, accuracies: number[]): number {
  const hits = accuracies.filter((a) => a >= 0).length;
  if (hits < spec.needed) return Math.round(45 * hits / spec.needed);
  const avg = accuracies.filter((a) => a >= 0).reduce((x, y) => x + y, 0) / Math.max(1, hits);
  return Math.round(50 + 50 * (hits / spec.rounds) * (0.5 + avg / 2));
}

/** Sequence: did you finish, and how many mistakes did it take. */
export function scoreSequence(spec: MiniGameSpec, correct: number, mistakes: number): number {
  if (correct >= spec.length && mistakes <= spec.forgive) return Math.max(50, 100 - mistakes * 15);
  return Math.round(45 * correct / spec.length);
}

/** Reaction: targets hit out of the ones that appeared. Forgiveness lowers the bar. */
export function scoreReaction(spec: MiniGameSpec, hits: number): number {
  const need = Math.max(1, spec.needed - spec.forgive);
  if (hits < need) return Math.round(45 * hits / need);
  return Math.round(50 + 50 * Math.min(1, hits / spec.targets));
}

/** Engine side: the success test for a submitted score. */
export const passed = (score: number) => score >= 50;
/** Parse `...:mg:<score>` from an action's parts, starting at `at`. */
export function mgScore(parts: string[], at: number): number | null {
  if (parts[at] !== "mg") return null;
  const n = Number(parts[at + 1]);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
}
