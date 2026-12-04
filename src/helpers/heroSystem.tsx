// Superpowers: what you can do once your power awakens, how it grows, and what it costs you.
// Only TYPES come from gameEngine (no import cycle); the engine calls in here.
import type { GameState } from "./gameEngine";

export type PowerId = "speed" | "force" | "volt" | "illusion" | "strength" | "kinesis" | "flight" | "empath";

/** Passive bonuses that skill nodes grant. Each one is read by a specific part of the game. */
export interface Perks {
  /** Fights: the Wraith, patrols, city events. 0–1, added to your odds. */
  combat: number;
  /** Fewer and smaller injuries. 0–1, a fraction of the damage removed. */
  guard: number;
  /** Saving people (patrol rescues, emergencies). 0–1. */
  rescue: number;
  /** Travel: 0.5 = half the travel time, 1 = instant. */
  travel: number;
  /** Conversation outcome bonus (points on the P.U.L.S.E talk score). */
  talk: number;
  /** Extra pay at the studio, as a fraction. */
  perform: number;
  /** Extra pay for shifts, as a fraction. */
  work: number;
  /** Extra pay for coding, tech projects and freelancing, as a fraction. */
  tech: number;
  /** Less strain from using the power. 0–1. */
  control: number;
  /** Less suspicion and fewer sightings. 0–1. */
  stealth: number;
  /** 1 = you can read anyone's full P.U.L.S.E profile and true mood. */
  insight: number;
}

export interface PowerNode {
  id: string;
  name: string;
  desc: string;
  tier: 1 | 2 | 3 | 4;
  /** Unlocked if you have ANY of these. Tier 1 has none. */
  requires: string[];
  cost: number;
  perks: Partial<Perks>;
}

export interface PowerDef {
  id: PowerId;
  name: string;
  tagline: string;
  /** Icon key, mapped to a lucide icon by the UI. */
  icon: string;
  color: string;
  drawback: { name: string; desc: string };
  /** What a flare-up (an uncontrolled burst at high strain) does. */
  flare: string;
  nodes: PowerNode[];
}

const N = (id: string, name: string, desc: string, tier: PowerNode["tier"], requires: string[], perks: Partial<Perks>, cost = tier === 4 ? 2 : tier === 1 ? 0 : 1): PowerNode => ({ id, name, desc, tier, requires, cost, perks });

/** Shared by every power: learning to hold it in. */
const CONTROL: PowerNode[] = [
  N("control1", "Breathing room", "You learn to feel the power building before it spills. Strain builds 25% slower.", 2, ["core"], { control: 0.25 }),
  N("control2", "Iron will", "Calm under pressure. Strain builds another 25% slower and flare-ups are rarer.", 3, ["control1"], { control: 0.25, stealth: 0.1 }),
];

export const POWERS: Record<PowerId, PowerDef> = {
  speed: {
    id: "speed", name: "Hyperspeed", tagline: "The city moves in slow motion. You don't.", icon: "speed", color: "#42dcff",
    drawback: { name: "Burnout metabolism", desc: "Running hot burns through food. Every use costs extra fullness." },
    flare: "You blur across the room without meaning to, knock over a shelf and come to a stop starving.",
    nodes: [
      N("core", "Quick feet", "Short bursts of speed. Travel takes half the time.", 1, [], { travel: 0.5 }),
      N("a1", "Rapid strikes", "Ten punches before they blink. Better in fights.", 2, ["core"], { combat: 0.15 }),
      N("a2", "Afterimage", "They swing at where you were. Fewer injuries.", 3, ["a1"], { guard: 0.25, combat: 0.05 }),
      N("b1", "Errand runner", "Shifts go faster when you cheat a little. +15% pay.", 2, ["core"], { work: 0.15 }),
      N("b2", "Blur", "Too fast to film. Travel is instant and harder to spot.", 3, ["b1"], { travel: 0.5, stealth: 0.15 }),
      N("cap", "Lightspeed", "You catch falling people before they know they fell. Big rescue and fight boost.", 4, ["a2", "b2"], { rescue: 0.3, combat: 0.15 }),
      ...CONTROL,
    ],
  },
  force: {
    id: "force", name: "Force Fields", tagline: "Shimmering walls, on demand.", icon: "shield", color: "#d1a8ff",
    drawback: { name: "Pressure headaches", desc: "Every barrier pushes back on your skull. Strain hits your health." },
    flare: "A bubble snaps up around you in public, cracks the pavement and leaves you with a splitting migraine.",
    nodes: [
      N("core", "Barrier", "A palm-sized shield. Fewer injuries.", 1, [], { guard: 0.2 }),
      N("a1", "Dome", "Shield a whole crowd. Better rescues.", 2, ["core"], { rescue: 0.2 }),
      N("a2", "Sanctuary", "Nobody gets hurt on your watch. Much better rescues.", 3, ["a1"], { rescue: 0.2, guard: 0.1 }),
      N("b1", "Battering ram", "Push a field forward like a wall. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("b2", "Kinetic armour", "A skin-tight field under your clothes. Far fewer injuries.", 3, ["b1"], { guard: 0.3 }),
      N("cap", "Fortress", "You are the safest place in Hyperton.", 4, ["a2", "b2"], { guard: 0.2, rescue: 0.2, combat: 0.1 }),
      ...CONTROL,
    ],
  },
  volt: {
    id: "volt", name: "Electrokinesis", tagline: "Lightning in your fingertips, static in your hair.", icon: "zap", color: "#ffe04a",
    drawback: { name: "Short circuit", desc: "Electronics near you misbehave. Flare-ups can black out a block." },
    flare: "Every light on the street pops at once. Car alarms scream. You walk away fast, hands buzzing.",
    nodes: [
      N("core", "Spark", "You can feel current. Coding and tech work pays 10% more.", 1, [], { tech: 0.1 }),
      N("a1", "Taser touch", "One touch and they drop. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("a2", "Arc lightning", "Chain a bolt through three targets.", 3, ["a1"], { combat: 0.2 }),
      N("b1", "Wire whisperer", "Talk to machines. Tech pay +20%.", 2, ["core"], { tech: 0.2 }),
      N("b2", "Grid sense", "Feel the city's power lines. Instant-ish travel along the grid.", 3, ["b1"], { travel: 0.5, tech: 0.1 }),
      N("cap", "Storm caller", "The sky answers. Huge fight boost.", 4, ["a2", "b2"], { combat: 0.25, rescue: 0.1 }),
      ...CONTROL,
    ],
  },
  illusion: {
    id: "illusion", name: "Illusions", tagline: "Show them what you want them to see.", icon: "eye", color: "#ff647d",
    drawback: { name: "Unreal", desc: "Bending reality bends you. Strain hits your mood and sleep." },
    flare: "For an hour you can't tell which wall is real. People stare as you walk into one.",
    nodes: [
      N("core", "Mirage", "Small tricks of light. Studio performances pay 20% more.", 1, [], { perform: 0.2 }),
      N("a1", "Stage magic", "Your shows are impossible. Performances pay another 30% more.", 2, ["core"], { perform: 0.3 }),
      N("a2", "Glamour", "You look exactly how they hoped. Better conversations.", 3, ["a1"], { talk: 6 }),
      N("b1", "Decoy", "They chase a copy of you. Better in fights and fewer injuries.", 2, ["core"], { combat: 0.1, guard: 0.15 }),
      N("b2", "Unseen", "Bend light around yourself. Much harder to recognise.", 3, ["b1"], { stealth: 0.35 }),
      N("cap", "Mass hallucination", "A whole street sees your dream.", 4, ["a2", "b2"], { combat: 0.2, rescue: 0.15, stealth: 0.1 }),
      ...CONTROL,
    ],
  },
  strength: {
    id: "strength", name: "Titan Strength", tagline: "Lift the car. Then put it down gently.", icon: "dumbbell", color: "#ff4057",
    drawback: { name: "Fragile world", desc: "Door handles, mugs, phones: you break things. Flare-ups cost money." },
    flare: "You grab a railing to steady yourself and tear it clean off. Someone has to pay for that. You do.",
    nodes: [
      N("core", "Heavy lifting", "Physical work is easy. Shifts pay 10% more.", 1, [], { work: 0.1 }),
      N("a1", "Haymaker", "One punch. Better in fights.", 2, ["core"], { combat: 0.25 }),
      N("a2", "Thick skin", "Bullets sting. Far fewer injuries.", 3, ["a1"], { guard: 0.3 }),
      N("b1", "Crane arms", "Lift rubble off people. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Leaping", "Clear a building in one jump. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Unstoppable", "Nothing in Hyperton weighs too much.", 4, ["a2", "b2"], { combat: 0.2, rescue: 0.15, work: 0.1 }),
      ...CONTROL,
    ],
  },
  kinesis: {
    id: "kinesis", name: "Telekinesis", tagline: "Move things with a thought.", icon: "move", color: "#3ddc97",
    drawback: { name: "Nosebleeds", desc: "Your brain is doing heavy lifting. Strain costs health." },
    flare: "Cutlery lifts off every table in the room. Your nose starts bleeding. Everyone is looking at you.",
    nodes: [
      N("core", "Nudge", "Pens, keys, coffee cups. Shifts go smoother: +10% pay.", 1, [], { work: 0.1 }),
      N("a1", "Throw", "Fling whatever's nearby. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("a2", "Crush", "Bend a gun barrel from across the street.", 3, ["a1"], { combat: 0.2 }),
      N("b1", "Catch", "Stop a falling sign mid-air. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Float", "Lift yourself. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Puppeteer", "A hundred objects, all at once.", 4, ["a2", "b2"], { combat: 0.15, rescue: 0.2, tech: 0.1 }),
      ...CONTROL,
    ],
  },
  flight: {
    id: "flight", name: "Flight", tagline: "Hyperton looks better from above.", icon: "wind", color: "#79e8ff",
    drawback: { name: "Everyone looks up", desc: "Flying is hard to hide. Using it raises suspicion faster." },
    flare: "You drift off the ground in the middle of a conversation. You grab a lamppost. Too late; they saw.",
    nodes: [
      N("core", "Hover", "Feet off the floor. Travel takes half the time.", 1, [], { travel: 0.5 }),
      N("a1", "Swoop", "Pick people out of danger. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("a2", "Skyline patrol", "You see trouble from ten blocks away.", 3, ["a1"], { rescue: 0.15, combat: 0.1 }),
      N("b1", "Jet stream", "Travel is instant.", 2, ["core"], { travel: 0.5 }),
      N("b2", "Cloud cover", "Fly high enough nobody can tell who you are.", 3, ["b1"], { stealth: 0.3 }),
      N("cap", "Sonic dive", "Hit the ground like a meteor.", 4, ["a2", "b2"], { combat: 0.25, rescue: 0.15 }),
      ...CONTROL,
    ],
  },
  empath: {
    id: "empath", name: "Empathy", tagline: "You feel what everyone in the room feels.", icon: "heart", color: "#ff8bb0",
    drawback: { name: "Emotional echo", desc: "Other people's moods stick to you. Strain swings your happiness." },
    flare: "A stranger's grief hits you like a wave. You sit down on the kerb and cry for someone you never met.",
    nodes: [
      N("core", "Read the room", "See anyone's true mood and full P.U.L.S.E personality. Better conversations.", 1, [], { insight: 1, talk: 4 }),
      N("a1", "Soothe", "Calm a panicking crowd. Better rescues.", 2, ["core"], { rescue: 0.2 }),
      N("a2", "Heart to heart", "People open up to you. Much better conversations.", 3, ["a1"], { talk: 8 }),
      N("b1", "Dread", "Push fear into an attacker. Better in fights.", 2, ["core"], { combat: 0.15 }),
      N("b2", "Forget me", "Nudge people to not quite remember your face.", 3, ["b1"], { stealth: 0.3 }),
      N("cap", "Hive heart", "A whole block feels what you want it to.", 4, ["a2", "b2"], { talk: 6, rescue: 0.15, combat: 0.15 }),
      ...CONTROL,
    ],
  },
};

export const POWER_IDS = Object.keys(POWERS) as PowerId[];
export const MAX_POWER_LEVEL = 10;

export interface HeroState {
  v: 1;
  /** Null until you choose which power awakened. */
  power: PowerId | null;
  /** The three sparks offered at awakening, while you choose. */
  choices: PowerId[];
  level: number;
  xp: number;
  /** Unspent skill points. */
  points: number;
  nodes: string[];
  /** 0–100. Rises when you use or train the power, falls with time and sleep. High strain means flare-ups. */
  strain: number;
  awakenedDay: number;
  flares: number;
  /** Public sightings of your power: people talk. Feeds into suspicion. */
  sightings: number;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

export function xpToNext(level: number): number {
  return 30 + level * 20;
}

/** A seeded shuffle so the same character is offered the same sparks every time. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function createHero(s: Pick<GameState, "name" | "day">): HeroState {
  const rng = seeded(`${s.name}:${s.day}:spark`);
  const pool = [...POWER_IDS];
  const choices: PowerId[] = [];
  while (choices.length < 3) choices.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return { v: 1, power: null, choices, level: 1, xp: 0, points: 0, nodes: [], strain: 0, awakenedDay: s.day, flares: 0, sightings: 0 };
}

export function sanitizeHero(raw: unknown): HeroState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const h = raw as Partial<HeroState>;
  const power = typeof h.power === "string" && h.power in POWERS ? (h.power as PowerId) : null;
  const choices = Array.isArray(h.choices) ? h.choices.filter((c): c is PowerId => typeof c === "string" && c in POWERS) : [];
  const validNodes = power ? new Set(POWERS[power].nodes.map((n) => n.id)) : new Set<string>();
  return {
    v: 1,
    power,
    choices: power ? [] : choices.length ? choices : [...POWER_IDS].slice(0, 3),
    level: clamp(Math.round(Number(h.level) || 1), 1, MAX_POWER_LEVEL),
    xp: Math.max(0, Math.round(Number(h.xp) || 0)),
    points: Math.max(0, Math.round(Number(h.points) || 0)),
    nodes: Array.isArray(h.nodes) ? [...new Set(h.nodes.filter((n): n is string => typeof n === "string" && validNodes.has(n)))] : [],
    strain: clamp(Number(h.strain) || 0),
    awakenedDay: Math.max(1, Math.round(Number(h.awakenedDay) || 1)),
    flares: Math.max(0, Math.round(Number(h.flares) || 0)),
    sightings: Math.max(0, Math.round(Number(h.sightings) || 0)),
  };
}

/** Called after anything that may have awakened a power: makes sure an awakened character has hero state. */
export function syncHero(s: GameState): void {
  if (s.powers && !s.hero) s.hero = createHero(s);
}

export function powerOf(s: GameState): PowerDef | null {
  return s.powers && s.hero?.power ? POWERS[s.hero.power] : null;
}

/** All passive bonuses from unlocked nodes. Zero for civilians, and while the power is burnt out (strain 100). */
export function perksOf(s: GameState): Perks {
  const p: Perks = { combat: 0, guard: 0, rescue: 0, travel: 0, talk: 0, perform: 0, work: 0, tech: 0, control: 0, stealth: 0, insight: 0 };
  const def = powerOf(s);
  if (!def || !s.hero) return p;
  const levelBonus = (s.hero.level - 1) * 0.015;
  for (const node of def.nodes) {
    if (!s.hero.nodes.includes(node.id)) continue;
    for (const [k, v] of Object.entries(node.perks) as [keyof Perks, number][]) p[k] += v;
  }
  if (p.combat > 0 || p.rescue > 0) { p.combat += levelBonus; p.rescue += levelBonus; }
  p.travel = Math.min(1, p.travel);
  p.control = Math.min(0.75, p.control);
  p.stealth = Math.min(0.8, p.stealth);
  p.guard = Math.min(0.8, p.guard);
  p.insight = Math.min(1, p.insight);
  return p;
}

/** True when this node can be unlocked right now. Returns the reason it can't otherwise. */
export function nodeLock(s: GameState, node: PowerNode): string | null {
  const h = s.hero;
  if (!h || !h.power) return "No power yet";
  if (h.nodes.includes(node.id)) return null;
  if (node.requires.length && !node.requires.some((r) => h.nodes.includes(r))) {
    const def = POWERS[h.power];
    const names = node.requires.map((r) => def.nodes.find((n) => n.id === r)?.name ?? r);
    return `Needs ${names.join(" or ")}`;
  }
  if (h.points < node.cost) return `${node.cost} point${node.cost === 1 ? "" : "s"}`;
  return null;
}

/** Strain gained from a use, after control. */
export function strainCost(s: GameState, base: number): number {
  return Math.round(base * (1 - perksOf(s).control));
}

/** Add power XP; level-ups give skill points. Returns a log fragment. */
export function gainPowerXp(s: GameState, amount: number): string {
  const h = s.hero;
  if (!h || !h.power || amount <= 0) return "";
  if (h.level >= MAX_POWER_LEVEL) return "";
  let xp = h.xp + amount;
  let level = h.level;
  let points = h.points;
  while (level < MAX_POWER_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level++;
    points++;
  }
  const gained = level - h.level;
  s.hero = { ...h, xp: level >= MAX_POWER_LEVEL ? 0 : xp, level, points };
  const name = POWERS[h.power].name;
  return ` ${name} +${amount} XP.${gained ? ` ${name} reached level ${level}! +${gained} skill point${gained === 1 ? "" : "s"}.` : ""}`;
}

/** Add strain and, for public uses, a chance of being seen. */
export function usePower(s: GameState, baseStrain: number, publicUse: boolean): void {
  const h = s.hero;
  if (!h) return;
  let sightings = h.sightings;
  if (publicUse) {
    const p = perksOf(s);
    const chance = (h.power === "flight" ? 0.45 : 0.3) * (1 - p.stealth);
    if (Math.random() < chance) sightings++;
  }
  s.hero = { ...h, strain: clamp(h.strain + strainCost(s, baseStrain)), sightings };
}

export interface TrainSpot {
  place: string;
  label: string;
  xp: number;
  strain: number;
  /** Seen by the public? */
  exposed: boolean;
  blurb: string;
  done: string;
}

/** Where you can practise, and what each spot is like. */
export const TRAIN_SPOTS: TrainSpot[] = [
  { place: "home", label: "Practise in your apartment", xp: 8, strain: 16, exposed: false, blurb: "Safe and private, but there's only so much you can do between the sofa and the fridge.", done: "You draw the curtains and practise for two hours." },
  { place: "gym", label: "Push your limits at the gym", xp: 11, strain: 20, exposed: true, blurb: "Real resistance. Someone might notice the bench press bending.", done: "You push your power to its limits in the back of the gym." },
  { place: "park", label: "Cut loose in the park", xp: 13, strain: 22, exposed: true, blurb: "Space to really test it. Joggers have phones.", done: "You find a quiet corner of the park and cut loose." },
  { place: "lab", label: "Controlled tests at the lab", xp: 12, strain: 14, exposed: false, blurb: "Instruments, safety glass, and a scientist who signed an NDA. Costs $40.", done: "Behind safety glass, a scientist measures everything you can do." },
];

/** `power:choose:<id>`, `power:train`, `power:unlock:<node>` and `power:rest`. Returns null for anything else. */
export function runPower(s: GameState, a: string | undefined, b: string | undefined): { message: string; failed?: boolean; hours: number; energy: number } {
  const h = s.hero;
  if (!s.powers || !h) return { message: "You don't have any powers. Yet.", failed: true, hours: 0, energy: 0 };
  if (a === "choose") {
    if (h.power) return { message: "Your power has already shown itself.", failed: true, hours: 0, energy: 0 };
    const id = b as PowerId;
    if (!h.choices.includes(id)) return { message: "That isn't one of the sparks you felt.", failed: true, hours: 0, energy: 0 };
    s.hero = { ...h, power: id, choices: [], nodes: ["core"] };
    const def = POWERS[id];
    return { message: `${def.name}. ${def.tagline} It's yours now: train it, and watch the strain.`, hours: 0, energy: 0 };
  }
  if (!h.power) return { message: "Choose how your power shows itself first.", failed: true, hours: 0, energy: 0 };
  const def = POWERS[h.power];
  if (a === "unlock") {
    const node = def.nodes.find((n) => n.id === b);
    if (!node) return { message: "That technique doesn't exist.", failed: true, hours: 0, energy: 0 };
    if (h.nodes.includes(node.id)) return { message: `You already know ${node.name}.`, failed: true, hours: 0, energy: 0 };
    const lock = nodeLock(s, node);
    if (lock) return { message: `${node.name} is locked: ${lock}.`, failed: true, hours: 0, energy: 0 };
    s.hero = { ...h, points: h.points - node.cost, nodes: [...h.nodes, node.id] };
    return { message: `You've learned ${node.name}. ${node.desc}`, hours: 0, energy: 0 };
  }
  if (a === "train") {
    const spot = TRAIN_SPOTS.find((t) => t.place === s.location);
    if (!spot) return { message: "You can practise at home, the gym, the park or the lab.", failed: true, hours: 0, energy: 0 };
    if (h.strain >= 80) return { message: "Your power is straining too hard to train safely. Rest or sleep first.", failed: true, hours: 0, energy: 0 };
    if (s.energy < 12) return { message: `Training needs 12 energy, but you only have ${Math.floor(s.energy)}.`, failed: true, hours: 0, energy: 0 };
    if (spot.place === "lab" && s.money < 40) return { message: "The lab charges $40 for a controlled session.", failed: true, hours: 0, energy: 0 };
    if (spot.place === "lab") s.money -= 40;
    usePower(s, spot.strain, spot.exposed);
    let text = spot.done + gainPowerXp(s, spot.xp);
    if (h.power === "speed") { s.hunger = clamp(s.hunger - 8); text += " You're ravenous afterwards."; }
    if (h.power === "force" || h.power === "kinesis") s.health = clamp(s.health - 2);
    if (h.power === "empath") s.happiness = clamp(s.happiness + (Math.random() < 0.5 ? 3 : -3));
    if (s.hero!.sightings > h.sightings) text += " Someone saw you. Word may get around.";
    return { message: text, hours: 2, energy: 12 };
  }
  if (a === "rest") {
    if (h.strain <= 0) return { message: "Your power is perfectly calm.", failed: true, hours: 0, energy: 0 };
    s.hero = { ...h, strain: clamp(h.strain - 25) };
    s.happiness = clamp(s.happiness + 2);
    return { message: "You sit quietly and let the power settle. Strain -25.", hours: 1, energy: 0 };
  }
  return { message: "Nothing happens.", failed: true, hours: 0, energy: 0 };
}

/**
 * Hourly power upkeep, called by the clock: strain fades (faster at home), and at high strain the power can
 * flare out of control. Returns any log lines.
 */
export function tickPower(s: GameState, hours: number): string[] {
  const h = s.hero;
  if (!s.powers || !h || !h.power || hours <= 0) return [];
  const logs: string[] = [];
  const fade = (s.location === "home" ? 3 : 1.5) * hours;
  let strain = clamp(h.strain - fade);
  let flares = h.flares;
  let sightings = h.sightings;
  // A flare-up needs both high strain before the fade and a bit of bad luck.
  if (h.strain >= 70) {
    const p = perksOf(s);
    const chance = Math.min(0.6, ((h.strain - 60) / 100) * hours * (1 - p.control * 0.6));
    if (Math.random() < chance) {
      const def = POWERS[h.power];
      flares++;
      strain = clamp(strain - 30);
      logs.push(`Flare-up! ${def.flare}`);
      switch (h.power) {
        case "speed": s.hunger = clamp(s.hunger - 20); break;
        case "force": s.health = clamp(s.health - 8); s.happiness = clamp(s.happiness - 4); break;
        case "volt": s.happiness = clamp(s.happiness - 4); s.headline = `Breaking: Mystery power surge blacks out a block near ${s.location === "home" ? "a residential street" : "the city centre"}.`; break;
        case "illusion": s.happiness = clamp(s.happiness - 8); s.energy = clamp(s.energy - 8); break;
        case "strength": { const bill = Math.min(s.money, 40 + Math.floor(Math.random() * 80)); s.money -= bill; logs.push(`Damages: $${bill}.`); break; }
        case "kinesis": s.health = clamp(s.health - 6); break;
        case "flight": break;
        case "empath": s.happiness = clamp(s.happiness - 10); break;
      }
      if (s.location !== "home") sightings += h.power === "flight" ? 2 : 1;
    }
  }
  s.hero = { ...h, strain, flares, sightings };
  return logs;
}

/** Travel hours after the travel perk (base 1 hour), and whether the power was used. */
export function travelHours(s: GameState): { hours: number; powered: boolean } {
  const p = perksOf(s);
  if (p.travel <= 0 || !s.hero || s.hero.strain >= 80) return { hours: 1, powered: false };
  return { hours: p.travel >= 1 ? 0 : 0.5, powered: true };
}

/** A short status line for HUDs and the dossier. */
export function powerLabel(s: GameState): string {
  if (!s.powers) return "Civilian";
  const def = powerOf(s);
  return def ? `${def.name} · Lv ${s.hero!.level}` : "Awakened";
}
