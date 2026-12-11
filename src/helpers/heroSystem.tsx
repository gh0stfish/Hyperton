// Superpowers: what you can do once your power awakens, how it grows, and what it costs you.
// Only TYPES come from gameEngine (no import cycle); the engine calls in here.
import type { GameState } from "./gameEngine";
import { buildContacts } from "./relationships";
import { relationshipOf, talkProfile, targetFromKey } from "./pulseTalk";
import { publishNewsArticle } from "./newsSystem";
import { sanitizePatrol } from "./missions";
import type { PatrolState } from "./missions";
import { sanitizeStory } from "./heroStory";
import { weatherTravelDelay } from "./cityLife";
import { outfitDisguise } from "./housing";
import { intimateContacts } from "./romance";
import { BALANCE } from "./balance";
import { combatGear, gearPerks } from "./gear";
import type { HeroStory } from "./heroStory";

export type PowerId = "speed" | "force" | "volt" | "illusion" | "strength" | "kinesis" | "flight" | "empath"
  | "pyro" | "cryo" | "shift" | "phase" | "teleport" | "regen" | "techno" | "sonic" | "gravity" | "heal" | "weather" | "invis";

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

  pyro: {
    id: "pyro", name: "Pyrokinesis", tagline: "You don't light fires. You ARE one.", icon: "flame", color: "#ff7a2f",
    drawback: { name: "Running hot", desc: "Your body burns fuel like a furnace. Strain makes you hungry and short-tempered." },
    flare: "The bin next to you bursts into flames. Then the awning. The fire brigade is very polite about it.",
    nodes: [
      N("core", "Ember", "Warm hands, warm heart. Cooking and kitchen shifts pay 10% more.", 1, [], { work: 0.1 }),
      N("a1", "Fireball", "Throw what you're feeling. Much better in fights.", 2, ["core"], { combat: 0.25 }),
      N("a2", "Firewall", "A line of flame nobody wants to cross.", 3, ["a1"], { guard: 0.2, combat: 0.1 }),
      N("b1", "Heat sight", "See people through smoke. Better rescues.", 2, ["core"], { rescue: 0.2 }),
      N("b2", "Rocket jump", "Push off the ground with fire. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Supernova", "A second sun over Hyperton, for about four seconds.", 4, ["a2", "b2"], { combat: 0.25, rescue: 0.1 }),
      ...CONTROL,
    ],
  },
  cryo: {
    id: "cryo", name: "Cryokinesis", tagline: "Everything slows down when it's cold enough.", icon: "snowflake", color: "#9fe8ff",
    drawback: { name: "Cold blood", desc: "Ice gets into your mood. Strain makes you feel distant and low." },
    flare: "Frost races across the floor. Every pipe in the building bursts at once.",
    nodes: [
      N("core", "Chill", "Ice in your palm. You stay calm under pressure: strain builds slower.", 1, [], { control: 0.1 }),
      N("a1", "Ice shackles", "Freeze their feet to the ground. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("a2", "Ice armour", "A shell that cracks so you don't. Fewer injuries.", 3, ["a1"], { guard: 0.3 }),
      N("b1", "Ice bridge", "Build a way across anything. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Slide", "Ride your own ice down the streets. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Absolute zero", "The whole block stops. Except you.", 4, ["a2", "b2"], { combat: 0.2, rescue: 0.2 }),
      ...CONTROL,
    ],
  },
  shift: {
    id: "shift", name: "Shapeshifting", tagline: "Anyone, anywhere, any face.", icon: "mask", color: "#b48cff",
    drawback: { name: "Identity drift", desc: "Wear too many faces and you forget your own. Strain hits your happiness." },
    flare: "Mid-sentence, your face becomes someone else's. The person you're talking to screams.",
    nodes: [
      N("core", "Borrowed face", "Small changes: hair, eyes, voice. Much harder to recognise.", 1, [], { stealth: 0.2 }),
      N("a1", "Mimic", "Sound like anyone. Better conversations.", 2, ["core"], { talk: 6 }),
      N("a2", "Doppelgänger", "Become someone they trust. Much better conversations.", 3, ["a1"], { talk: 6, stealth: 0.1 }),
      N("b1", "Claws", "Not everything has to be human. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("b2", "Bird form", "Wings, briefly. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Thousand faces", "Nobody knows what you look like. Not even you.", 4, ["a2", "b2"], { stealth: 0.25, combat: 0.1, talk: 4 }),
      ...CONTROL,
    ],
  },
  phase: {
    id: "phase", name: "Phasing", tagline: "Walls are a suggestion.", icon: "ghost", color: "#c9d6ff",
    drawback: { name: "Loose grip", desc: "Half in, half out of the world. Strain leaves you drained and clumsy." },
    flare: "You sink through the floor up to your knees and get stuck. Someone films it.",
    nodes: [
      N("core", "Fade", "Bullets, fists and doors pass through you. Fewer injuries.", 1, [], { guard: 0.2 }),
      N("a1", "Reach through", "Grab someone from the other side of a wall. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("a2", "Ghost walk", "Through the building, not around it. Faster travel.", 3, ["a1"], { travel: 0.5 }),
      N("b1", "Phase strike", "Hit them from inside their own guard. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("b2", "Unseen", "Nobody sees you come in. Harder to recognise.", 3, ["b1"], { stealth: 0.3 }),
      N("cap", "Between worlds", "You step out of reality and back where you like.", 4, ["a2", "b2"], { guard: 0.2, stealth: 0.1, combat: 0.1 }),
      ...CONTROL,
    ],
  },
  teleport: {
    id: "teleport", name: "Teleportation", tagline: "Here. Now there.", icon: "orbit", color: "#7cf0c6",
    drawback: { name: "Displacement sickness", desc: "Your stomach never quite arrives with you. Strain costs energy and fullness." },
    flare: "You blink across the street, then across the river, then back. You throw up in a bin.",
    nodes: [
      N("core", "Blink", "A few metres at a time. Travel takes half the time.", 1, [], { travel: 0.5 }),
      N("a1", "Porter", "Take someone with you. Much better rescues.", 2, ["core"], { rescue: 0.3 }),
      N("a2", "Evac", "A whole family out of a burning building in one go.", 3, ["a1"], { rescue: 0.2 }),
      N("b1", "Jaunt", "Anywhere in the city, instantly.", 2, ["core"], { travel: 0.5 }),
      N("b2", "Behind you", "Always where they're not looking. Better in fights.", 3, ["b1"], { combat: 0.25, stealth: 0.1 }),
      N("cap", "Everywhere at once", "You're the reason Hyperton's emergency times are the best in the country.", 4, ["a2", "b2"], { rescue: 0.2, combat: 0.15 }),
      ...CONTROL,
    ],
  },
  regen: {
    id: "regen", name: "Regeneration", tagline: "Whatever they do to you, it doesn't last.", icon: "heartpulse", color: "#6bff9e",
    drawback: { name: "Bottomless hunger", desc: "Healing takes fuel. Strain burns through your fullness." },
    flare: "Your skin heals over a paper cut, then over your watch strap. Getting it off takes an hour.",
    nodes: [
      N("core", "Quick healing", "Cuts close in minutes. Fewer injuries.", 1, [], { guard: 0.25 }),
      N("a1", "Take a hit", "You can walk through a fight others can't. Better in fights.", 2, ["core"], { combat: 0.15, guard: 0.1 }),
      N("a2", "Unkillable", "They keep hitting you. You keep getting up.", 3, ["a1"], { guard: 0.25, combat: 0.1 }),
      N("b1", "Into the fire", "Go where nobody else can survive. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Tireless", "Double shifts don't touch you. +15% pay.", 3, ["b1"], { work: 0.15 }),
      N("cap", "Immortal", "As far as anyone can tell.", 4, ["a2", "b2"], { guard: 0.2, rescue: 0.15, combat: 0.1 }),
      ...CONTROL,
    ],
  },
  techno: {
    id: "techno", name: "Technopathy", tagline: "Every machine in the city is listening to you.", icon: "cpu", color: "#4dffcf",
    drawback: { name: "Static in your head", desc: "A thousand devices whispering. Strain makes it hard to sleep and harder to smile." },
    flare: "Every phone in the café starts playing what you're thinking. Out loud.",
    nodes: [
      N("core", "Handshake", "Machines like you. Tech and coding pay 15% more.", 1, [], { tech: 0.15 }),
      N("a1", "Camera blind", "The cameras look the other way. Harder to recognise.", 2, ["core"], { stealth: 0.25 }),
      N("a2", "Ghost in the grid", "You don't show up anywhere. Much harder to trace.", 3, ["a1"], { stealth: 0.2, tech: 0.1 }),
      N("b1", "Hijack", "Their car, their drone, their door: yours now. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("b2", "Green lights", "Every traffic light turns for you. Faster travel.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "City mind", "Hyperton's systems are an extension of you.", 4, ["a2", "b2"], { tech: 0.2, rescue: 0.15, combat: 0.1 }),
      ...CONTROL,
    ],
  },
  sonic: {
    id: "sonic", name: "Sonic Scream", tagline: "When you raise your voice, buildings listen.", icon: "sound", color: "#ff5cd1",
    drawback: { name: "Ringing ears", desc: "The sound comes back to you. Strain costs health." },
    flare: "You sneeze. Every window on the street shatters.",
    nodes: [
      N("core", "Projection", "You're heard over anything. Performances pay 20% more.", 1, [], { perform: 0.2 }),
      N("a1", "Shockwave", "Knock them flat. Better in fights.", 2, ["core"], { combat: 0.25 }),
      N("a2", "Resonance", "Shatter weapons with the right note.", 3, ["a1"], { combat: 0.2 }),
      N("b1", "Echolocation", "Hear people trapped under rubble. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Soothing tone", "A voice people trust. Better conversations.", 3, ["b1"], { talk: 6 }),
      N("cap", "Thunderclap", "The loudest thing that has ever happened in Hyperton.", 4, ["a2", "b2"], { combat: 0.2, rescue: 0.15 }),
      ...CONTROL,
    ],
  },
  gravity: {
    id: "gravity", name: "Gravity Control", tagline: "Down is whatever you say it is.", icon: "magnet", color: "#8f7bff",
    drawback: { name: "Heavy heart", desc: "Gravity pulls on you too. Strain costs health and energy." },
    flare: "Everything in the room floats for ten seconds, then falls. Including you.",
    nodes: [
      N("core", "Lighten", "Lift anything. Heavy labour pays 15% more.", 1, [], { work: 0.15 }),
      N("a1", "Crush", "Make them weigh a tonne. Better in fights.", 2, ["core"], { combat: 0.25 }),
      N("a2", "Event horizon", "Bullets bend around you. Fewer injuries.", 3, ["a1"], { guard: 0.25 }),
      N("b1", "Catch", "Slow a falling car to a feather. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Fall upwards", "Faster travel, straight over the rooftops.", 3, ["b1"], { travel: 0.5 }),
      N("cap", "Singularity", "The whole fight falls towards you.", 4, ["a2", "b2"], { combat: 0.25, guard: 0.1, rescue: 0.1 }),
      ...CONTROL,
    ],
  },
  heal: {
    id: "heal", name: "Healing Touch", tagline: "You take the pain away. Some of it stays with you.", icon: "handheart", color: "#ff9fb0",
    drawback: { name: "Borrowed pain", desc: "Every wound you close, you feel. Strain costs health." },
    flare: "You brush past a man with a broken arm and fix it. Then you collapse on the bus.",
    nodes: [
      N("core", "Mend", "Close a cut with a touch. Hospital shifts pay 15% more.", 1, [], { work: 0.15 }),
      N("a1", "Triage", "Keep people alive until help comes. Much better rescues.", 2, ["core"], { rescue: 0.3 }),
      N("a2", "Second chance", "You've brought people back. Better rescues still.", 3, ["a1"], { rescue: 0.2 }),
      N("b1", "Bedside manner", "People trust healers. Better conversations.", 2, ["core"], { talk: 6 }),
      N("b2", "Self-mend", "Fix yourself too. Fewer injuries.", 3, ["b1"], { guard: 0.25 }),
      N("cap", "Miracle worker", "Hyperton's hospitals have a waiting list just for you.", 4, ["a2", "b2"], { rescue: 0.25, guard: 0.1, talk: 4 }),
      ...CONTROL,
    ],
  },
  weather: {
    id: "weather", name: "Weather Control", tagline: "The forecast is whatever you feel like.", icon: "storm", color: "#7fb3ff",
    drawback: { name: "Mood skies", desc: "The sky reflects your mood. Strain makes it rain on you, mostly." },
    flare: "A hailstorm hits one street, and only one street: yours.",
    nodes: [
      N("core", "Breeze", "Clear skies when you need them. Faster travel.", 1, [], { travel: 0.5 }),
      N("a1", "Lightning rod", "Call a strike down on them. Better in fights.", 2, ["core"], { combat: 0.25 }),
      N("a2", "Hurricane", "Wind nobody can stand up in.", 3, ["a1"], { combat: 0.2, guard: 0.1 }),
      N("b1", "Rain on the fire", "Put out a blaze with a cloudburst. Better rescues.", 2, ["core"], { rescue: 0.25 }),
      N("b2", "Fog bank", "Nobody sees a thing. Harder to recognise.", 3, ["b1"], { stealth: 0.3 }),
      N("cap", "Eye of the storm", "The city's weather is yours.", 4, ["a2", "b2"], { combat: 0.2, rescue: 0.2 }),
      ...CONTROL,
    ],
  },
  invis: {
    id: "invis", name: "Invisibility", tagline: "Nobody sees you. Sometimes that's the problem.", icon: "eyeoff", color: "#a0a0c0",
    drawback: { name: "Fading", desc: "Stay unseen too long and people forget you're there. Strain costs happiness." },
    flare: "You vanish halfway through ordering a coffee. The barista gives it to the next person.",
    nodes: [
      N("core", "Flicker", "A few seconds unseen. Much harder to recognise.", 1, [], { stealth: 0.25 }),
      N("a1", "Ambush", "They never see you coming. Better in fights.", 2, ["core"], { combat: 0.2 }),
      N("a2", "Cloak others", "Hide the people you're saving. Better rescues.", 3, ["a1"], { rescue: 0.25 }),
      N("b1", "Eavesdrop", "Hear what people really think. Better conversations.", 2, ["core"], { talk: 5, insight: 1 }),
      N("b2", "Vanish", "Gone for as long as you like.", 3, ["b1"], { stealth: 0.25 }),
      N("cap", "Nobody", "There's no record you exist.", 4, ["a2", "b2"], { stealth: 0.2, combat: 0.1, rescue: 0.1 }),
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
  /** Your masked identity, once you've made one. */
  persona: Persona | null;
  /** How well-known your masked identity is, 0–100. */
  fame: number;
  /** How close the press is to unmasking you, 0–100. At 100 you are exposed. */
  exposure: number;
  /** True once the whole city knows who is under the mask. */
  exposed: boolean;
  /** How suspicious each contact is that you're the masked one, 0–100. Keyed by contact key. */
  suspicion: Record<string, number>;
  /** Contact keys of people you've told (or who figured it out and you admitted it). */
  knows: string[];
  /** Someone is confronting you about it right now. */
  confront: { key: string; display: string } | null;
  /** Contacts who have already texted you a suspicious question. */
  asked: string[];
  /** Sightings already counted by the daily suspicion tick. */
  seenTally: number;
  /** Police-scanner calls: the one you're on, and your record (helpers/missions). */
  patrol?: PatrolState;
  /** Power Watch standing and how the city's capes react to you (helpers/heroStory). */
  story?: HeroStory;
  /** Villains only: how hard the police and heroes are looking for you, 0–100 (helpers/villainPath). */
  heat?: number;
}

export type MaskStyle = "domino" | "visor" | "cat" | "half" | "bandana" | "full";
export interface Suit {
  style: MaskStyle;
  color: string;
  trim: string;
  cape: boolean;
}
export interface Persona {
  name: string;
  alignment: "Hero" | "Villain";
  suit: Suit;
  createdDay: number;
}

export const MASK_STYLES: { id: MaskStyle; label: string }[] = [
  { id: "domino", label: "Domino" },
  { id: "visor", label: "Visor" },
  { id: "cat", label: "Cat ears" },
  { id: "half", label: "Half mask" },
  { id: "bandana", label: "Bandana" },
  { id: "full", label: "Full cowl" },
];
export const SUIT_COLORS = ["#e24b4a", "#2f6fe0", "#1d9e75", "#e6a817", "#7f77dd", "#ef6aa0", "#17171f", "#8f1d2c", "#3b1f5e", "#f2f2f2"];
export const TRIM_COLORS = ["#fff3c4", "#ffe04a", "#42dcff", "#ff4d6d", "#3ddc97", "#17171f"];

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
  return { v: 1, power: null, choices, level: 1, xp: 0, points: 0, nodes: [], strain: 0, awakenedDay: s.day, flares: 0, sightings: 0, persona: null, fame: 0, exposure: 0, exposed: false, suspicion: {}, knows: [], confront: null, asked: [], seenTally: 0 };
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
    choices: power ? [] : choices,
    level: clamp(Math.round(Number(h.level) || 1), 1, MAX_POWER_LEVEL),
    xp: Math.max(0, Math.round(Number(h.xp) || 0)),
    points: Math.max(0, Math.round(Number(h.points) || 0)),
    nodes: Array.isArray(h.nodes) ? [...new Set(h.nodes.filter((n): n is string => typeof n === "string" && validNodes.has(n)))] : [],
    strain: clamp(Number(h.strain) || 0),
    awakenedDay: Math.max(1, Math.round(Number(h.awakenedDay) || 1)),
    flares: Math.max(0, Math.round(Number(h.flares) || 0)),
    sightings: Math.max(0, Math.round(Number(h.sightings) || 0)),
    persona: sanitizePersona(h.persona),
    fame: clamp(Number(h.fame) || 0),
    exposure: clamp(Number(h.exposure) || 0),
    exposed: h.exposed === true,
    suspicion: h.suspicion && typeof h.suspicion === "object" ? Object.fromEntries(Object.entries(h.suspicion).filter(([k, v]) => typeof k === "string" && Number.isFinite(v)).map(([k, v]) => [k, clamp(Number(v))])) : {},
    knows: Array.isArray(h.knows) ? [...new Set(h.knows.filter((k): k is string => typeof k === "string"))] : [],
    confront: h.confront && typeof h.confront.key === "string" && typeof h.confront.display === "string" ? { key: h.confront.key, display: h.confront.display } : null,
    asked: Array.isArray(h.asked) ? h.asked.filter((k): k is string => typeof k === "string") : [],
    seenTally: Math.max(0, Math.round(Number(h.seenTally) || Number(h.sightings) || 0)),
    patrol: sanitizePatrol(h.patrol),
    story: sanitizeStory(h.story),
    heat: clamp(Number(h.heat) || 0),
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
function sanitizePersona(raw: unknown): Persona | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<Persona>;
  const name = cleanHeroName(String(p.name ?? ""));
  if (!name) return null;
  const suit = (p.suit ?? {}) as Partial<Suit>;
  return {
    name,
    alignment: p.alignment === "Villain" ? "Villain" : "Hero",
    suit: {
      style: MASK_STYLES.some((m) => m.id === suit.style) ? (suit.style as MaskStyle) : "domino",
      color: typeof suit.color === "string" && HEX.test(suit.color) ? suit.color : SUIT_COLORS[0],
      trim: typeof suit.trim === "string" && HEX.test(suit.trim) ? suit.trim : TRIM_COLORS[0],
      cape: suit.cape !== false,
    },
    createdDay: Math.max(1, Math.round(Number(p.createdDay) || 1)),
  };
}

/** Letters, numbers, spaces, hyphens and apostrophes; 2–22 characters; no clashing with the city's legends. */
export function cleanHeroName(raw: string): string {
  const name = raw.replace(/[^\p{L}\p{N} '\-.]/gu, "").replace(/\s+/g, " ").trim().slice(0, 22);
  return name.length >= 2 ? name : "";
}

const RESERVED = ["sentinel", "the wraith", "wraith", "leadtool", "jobber", "the elbow", "elbow"];
export function heroNameProblem(raw: string, s?: GameState): string | null {
  const name = cleanHeroName(raw);
  if (!name) return "Pick a name with at least two letters.";
  const low = name.toLocaleLowerCase();
  if (RESERVED.includes(low)) return `${name} is already taken. Very taken.`;
  if (s && low === s.name.toLocaleLowerCase()) return "That's your real name. That's the one thing a secret identity can't be.";
  if (s && s.name.toLocaleLowerCase().split(" ").some((part) => part.length > 2 && low.includes(part))) return "Too close to your real name. People will put it together.";
  return null;
}

/** Name ideas that suit your power. */
export function heroNameIdeas(power: PowerId | null, villain: boolean): string[] {
  const byPower: Record<PowerId, [string[], string[]]> = {
    speed: [["Quickstep", "Afterburn", "Slipstream", "Dash"], ["Rush", "Whiplash", "Blur", "Skid"]],
    force: [["Bulwark", "Aegis", "Prism", "Haven"], ["Crush", "Vise", "Lockdown", "Pressure"]],
    volt: [["Spark", "Livewire", "Static", "Arclight"], ["Overload", "Brownout", "Shock Jock", "Surge"]],
    illusion: [["Mirage", "Glimmer", "Facet", "Daydream"], ["Smoke", "Mirrorman", "Lie", "Phantasm"]],
    strength: [["Bedrock", "Girder", "Anvil", "Mountain"], ["Wrecker", "Sledge", "Crusher", "Rubble"]],
    kinesis: [["Lift", "Gravity", "Mindful", "Tether"], ["Puppet", "Grip", "Snatch", "Hex"]],
    flight: [["Skyline", "Updraft", "Kite", "Swift"], ["Vulture", "Downdraft", "Plummet", "Squall"]],
    empath: [["Kindred", "Heartbeat", "Echo", "Solace"], ["Dread", "Heartbreak", "Nerve", "Pang"]],
    pyro: [["Kindle", "Beacon", "Hearth", "Torchlight"], ["Scorch", "Cinder", "Arson", "Blaze"]],
    cryo: [["Frostguard", "Glacier", "Winterlight", "Thaw"], ["Rime", "Blackice", "Frostbite", "Numb"]],
    shift: [["Chameleon", "Mosaic", "Kin", "Masque"], ["Changeling", "Impostor", "Facecloth", "Mimicry"]],
    phase: [["Wisp", "Threshold", "Passage", "Glide"], ["Wraithwalk", "Seep", "Hollow", "Breach"]],
    teleport: [["Waypoint", "Hopscotch", "Courier", "Relay"], ["Blink", "Vanishing Act", "Snatch", "Jumpcut"]],
    regen: [["Evergreen", "Second Wind", "Phoenix", "Mender"], ["Undying", "Scar", "Relapse", "Rot"]],
    techno: [["Firewall", "Uplink", "Patch", "Signal"], ["Malware", "Backdoor", "Glitch", "Rootkit"]],
    sonic: [["Chorus", "Resonance", "Anthem", "Echo"], ["Banshee", "Feedback", "Shriek", "Static"]],
    gravity: [["Anchor", "Orbit", "Keystone", "Zenith"], ["Sinkhole", "Freefall", "Deadweight", "Crater"]],
    heal: [["Mercy", "Lifeline", "Balm", "Triage"], ["Blight", "Fever", "Leech", "Ache"]],
    weather: [["Forecast", "Monsoon", "Clearsky", "Gale"], ["Tempest", "Squall", "Hailstorm", "Blackfront"]],
    invis: [["Unseen", "Hush", "Glass", "Murmur"], ["Nobody", "Vanish", "Blindspot", "Shade"]],
  };
  return power ? byPower[power][villain ? 1 : 0] : ["Nightlight", "Bolt", "Halcyon", "Vector"];
}

/** Called after anything that may have awakened a power: makes sure an awakened character has hero state. */
export function syncHero(s: GameState): void {
  if (s.powers && !s.hero) s.hero = createHero(s);
  // An unpowered vigilante whose power later wakes up gets their three sparks to choose from.
  else if (s.powers && s.hero && !s.hero.power && !s.hero.choices.length) s.hero = { ...s.hero, choices: createHero(s).choices };
}

/**
 * What lets this character do hero (or villain) work: a power, combat-ready gear, or serious training.
 * Training and technology never grant powers; they're their own routes.
 */
export type Edge = "power" | "tech" | "trained";
export function edgeOf(s: GameState): Edge | null {
  if (s.powers && s.hero?.power) return "power";
  if (combatGear(s).length) return "tech";
  if ((s.skills.fighting?.level ?? 0) >= BALANCE.gear.trainedFighting && (s.skills.fitness?.level ?? 0) >= BALANCE.gear.trainedFitness) return "trained";
  return null;
}
export const edgeLabel = (e: Edge | null) => (e === "power" ? "Powered" : e === "tech" ? "Technology" : e === "trained" ? "Peak human training" : "Civilian");

/** Hero state for someone without a power: no sparks, no strain, but room for a mask. */
export function heroShell(s: Pick<GameState, "name" | "day">): HeroState {
  return { ...createHero(s), choices: [] };
}

export function powerOf(s: GameState): PowerDef | null {
  return s.powers && s.hero?.power ? POWERS[s.hero.power] : null;
}

/** All passive bonuses from unlocked nodes. Zero for civilians, and while the power is burnt out (strain 100). */
export function perksOf(s: GameState): Perks {
  const p: Perks = { combat: 0, guard: 0, rescue: 0, travel: 0, talk: 0, perform: 0, work: 0, tech: 0, control: 0, stealth: 0, insight: 0 };
  // Gear works for anyone, powered or not.
  const g = gearPerks(s);
  p.combat += g.combat; p.guard += g.guard; p.rescue += g.rescue; p.stealth += g.stealth;
  const def = powerOf(s);
  if (!def || !s.hero) return { ...p, guard: Math.min(0.8, p.guard), stealth: Math.min(0.8, p.stealth) };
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
  // A power from an unstable procedure runs hot: same power, harder to hold.
  return Math.round(base * (1 - perksOf(s).control) * (s.powerOrigin?.unstable ? 1.3 : 1));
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

/** Add strain and, for public uses, a chance of being seen. A mask hides your face, not your power: masked uses are seen less often, but still seen. */
export function usePower(s: GameState, baseStrain: number, publicUse: boolean, masked = false): void {
  const h = s.hero;
  if (!h) return;
  let sightings = h.sightings;
  if (publicUse) {
    const p = perksOf(s);
    const chance = (h.power === "flight" ? 0.45 : 0.3) * (1 - p.stealth) * (masked ? 0.45 : 1);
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
    if (h.power === "pyro" || h.power === "regen" || h.power === "teleport") { s.hunger = clamp(s.hunger - 6); text += " You're starving afterwards."; }
    if (h.power === "sonic" || h.power === "heal" || h.power === "gravity") s.health = clamp(s.health - 2);
    if (h.power === "shift" || h.power === "invis" || h.power === "cryo") s.happiness = clamp(s.happiness - 2);
    if (h.power === "phase" || h.power === "techno") s.energy = clamp(s.energy - 3);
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
        case "pyro":
        case "sonic":
        case "gravity": { const bill = Math.min(s.money, 60 + Math.floor(Math.random() * 120)); s.money -= bill; logs.push(`Damages: $${bill}.`); break; }
        case "cryo": s.health = clamp(s.health - 4); s.happiness = clamp(s.happiness - 4); break;
        case "shift": s.happiness = clamp(s.happiness - 8); break;
        case "phase": s.energy = clamp(s.energy - 10); break;
        case "teleport": s.energy = clamp(s.energy - 10); s.hunger = clamp(s.hunger - 10); break;
        case "regen": s.hunger = clamp(s.hunger - 15); break;
        case "techno": s.happiness = clamp(s.happiness - 5); s.headline = "Breaking: Every phone in a downtown café plays the same stranger's thoughts. Police baffled."; break;
        case "heal": s.health = clamp(s.health - 8); s.energy = clamp(s.energy - 10); break;
        case "weather": s.happiness = clamp(s.happiness - 4); s.headline = "Breaking: Freak hailstorm hits a single street. Meteorologists 'have no explanation'."; break;
        case "invis": s.happiness = clamp(s.happiness - 6); break;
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
  if (p.travel <= 0 || !s.hero || s.hero.strain >= 80) return { hours: 1 + weatherTravelDelay(s), powered: false };
  return { hours: p.travel >= 1 ? 0 : 0.5, powered: true };
}

/** A short status line for HUDs and the dossier. */
export function powerLabel(s: GameState): string {
  if (!s.powers) return "Civilian";
  const def = powerOf(s);
  return def ? `${def.name} · Lv ${s.hero!.level}` : "Awakened";
}


// ---------------------------------------------------------------------------------------------------------------------
// Secret identity: your masked persona, fame, suspicion from people close to you, and public exposure.
// ---------------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

/**
 * `identity:create:<Hero|Villain>:<style>:<color>:<trim>:<cape 0|1>:<name>` makes your persona;
 * `identity:suit:<style>:<color>:<trim>:<cape>` restyles it; `identity:answer:<truth|lie|deflect>` answers a confrontation;
 * `identity:tell:<contact key>` lets someone in on the secret.
 */
export function runIdentity(s: GameState, parts: string[]): Res {
  const h = s.hero;
  const edge = edgeOf(s);
  const [, a, ...rest] = parts;
  if (!edge && !h?.persona) return no("A mask needs something behind it: a power, combat gear, or serious training (fighting 3, fitness 2).");
  if (!h) { s.hero = heroShell(s); return runIdentity(s, parts); }
  if (a === "create" || a === "suit") {
    const [alignment, style, color, trim, cape, ...nameParts] = a === "create" ? rest : ["", ...rest];
    if (!MASK_STYLES.some((m) => m.id === style)) return no("Pick a mask.");
    if (!HEX.test(color ?? "") || !HEX.test(trim ?? "")) return no("Pick your colours.");
    const suit: Suit = { style: style as MaskStyle, color, trim, cape: cape === "1" };
    if (a === "suit") {
      if (!h.persona) return no("Create your identity first.");
      if (s.location !== "home") return no("Do your sewing at home, away from prying eyes.");
      if (s.money < 60) return no("A new suit costs $60 in fabric and late-night sewing.");
      s.money -= 60;
      s.hero = { ...h, persona: { ...h.persona, suit } };
      return { message: `You spend the evening at the sewing machine. ${h.persona.name}'s new look is ready.`, hours: 2, energy: 4 };
    }
    if (h.persona) return no(`You're already ${h.persona.name}.`);
    const name = nameParts.join(":");
    const problem = heroNameProblem(name, s);
    if (problem) return no(problem);
    if (alignment !== "Hero" && alignment !== "Villain") return no("Hero or villain?");
    const persona: Persona = { name: cleanHeroName(name), alignment, suit, createdDay: s.day };
    s.hero = { ...h, persona };
    return {
      message: alignment === "Hero"
        ? `You stitch the mask yourself, try it on in the mirror, and say the name out loud for the first time: ${persona.name}. It sounds ridiculous. It sounds right.`
        : `In the mirror, a stranger in a mask grins back at you. ${persona.name}. Hyperton doesn't know it yet, but it's going to learn that name.`,
      hours: 1,
      energy: 2,
    };
  }
  if (a === "answer") {
    const c = h.confront;
    if (!c) return no("Nobody is asking you anything right now.");
    const choice = rest[0];
    const t = targetFromKey(s, c.key);
    const rel = t ? relationshipOf(s, t) : 50;
    const profile = talkProfile(s, c.key);
    const trust = profile.personality.trust;
    const bump = (n: number) => { s.relationshipScores = { ...s.relationshipScores, [c.key]: clamp((s.relationshipScores[c.key] ?? rel) + n) }; };
    const suspicion = { ...h.suspicion };
    let text: string;
    if (choice === "truth") {
      const warm = rel + (trust - 50) * 0.4 + Math.random() * 30 > 60;
      bump(warm ? 8 : -4);
      delete suspicion[c.key];
      s.hero = { ...h, confront: null, suspicion, knows: [...new Set([...h.knows, c.key])] };
      text = warm
        ? `You tell ${c.display} everything. There's a long silence. Then: "I knew it. I KNEW it." They hug you. Your secret is safe with them.`
        : `You tell ${c.display} everything. They go quiet. "I need a minute with this." They'll keep the secret, but things are a little strange between you.`;
    } else if (choice === "lie") {
      const believed = Math.random() < 0.35 + s.skills.charisma.level * 0.08 - (100 - trust) / 250;
      if (believed) {
        suspicion[c.key] = 20;
        s.hero = { ...h, confront: null, suspicion };
        text = `"Me? With powers? I can barely work the microwave." ${c.display} laughs. They believe you. For now.`;
      } else {
        suspicion[c.key] = 85;
        bump(-10);
        s.hero = { ...h, confront: null, suspicion };
        text = `${c.display} doesn't buy it. "Fine. Don't tell me." The hurt in their voice stings more than any punch.`;
      }
    } else if (choice === "deflect") {
      suspicion[c.key] = 60;
      bump(-2);
      s.hero = { ...h, confront: null, suspicion };
      text = `You change the subject. ${c.display} lets it go, but you can tell they haven't stopped wondering.`;
    } else return no("Tell the truth, lie, or change the subject.");
    s.happiness = clamp(s.happiness + (choice === "truth" ? 4 : -3));
    return { message: text, hours: 0.5, energy: 0 };
  }
  if (a === "tell") {
    const key = rest.join(":");
    const t = targetFromKey(s, key);
    if (!t) return no("Who?");
    if (h.knows.includes(key)) return no(`${t.display} already knows.`);
    const suspicion = { ...h.suspicion };
    delete suspicion[key];
    s.hero = { ...h, knows: [...h.knows, key], suspicion };
    s.relationshipScores = { ...s.relationshipScores, [key]: clamp((s.relationshipScores[key] ?? relationshipOf(s, t)) + 5) };
    return { message: `You tell ${t.display} about your power. They take it better than you feared, and promise to keep it between you.`, hours: 0.5, energy: 0 };
  }
  return no("Nothing happens.");
}

/** Raise your persona's fame (from heroics) and nudge exposure. */
export function addFame(s: GameState, amount: number): void {
  if (!s.hero?.persona) return;
  s.hero = { ...s.hero, fame: clamp(s.hero.fame + amount) };
}

/** Public sightings since the last daily tick. */
function freshSightings(h: HeroState): number {
  return Math.max(0, h.sightings - h.seenTally);
}

/**
 * Once a day: people close to you notice things. New sightings push the press closer to unmasking you and make
 * perceptive, close contacts suspicious; suspicious ones text you, and the most suspicious one confronts you.
 */
export function tickIdentity(s: GameState, logs: string[]): void {
  const h = s.hero;
  if (!h || (!(s.powers && h.power) && !h.persona)) return;
  const fresh = freshSightings(h);
  const p = perksOf(s);
  // Exposure follows what you do, not just how famous you are: sightings, and detectives working your real-name crimes.
  const heat = h.persona ? Math.max(0, (s.crime?.wanted ?? 0) - 30) / 40 : 0;
  let exposure = h.exposed ? 100 : clamp(h.exposure + fresh * (h.persona ? 2.5 : 7) * (1 - p.stealth) + (h.persona ? h.fame / 150 : 0) + heat - 1.5);
  // Partners are the people most likely to notice: the bruises, the missed dinners, the 3 a.m. return.
  const close = new Map(intimateContacts(s).map((x) => [x.key, x.weight]));
  const nightOut = (h.patrol?.today.day ?? -1) >= s.day - 1 && (h.patrol?.today.count ?? 0) > 0;
  const suspicion = { ...h.suspicion };
  let confront = h.confront;
  const asked = [...h.asked];
  const contacts = (() => { try { const c = buildContacts(s); return [...c.family, ...c.friends, ...c.work]; } catch { return []; } })();
  for (const c of contacts) {
    if (h.knows.includes(c.key) || h.exposed) continue;
    const t = targetFromKey(s, c.key);
    const rel = t ? relationshipOf(s, t) : 40;
    if (rel < 30) continue;
    const prof = talkProfile(s, c.key).personality;
    const perceptive = (prof.empathy + (100 - prof.trust)) / 200;
    const near = c.distant ? 0.35 : 1;
    const weight = close.get(c.key) ?? 1;
    const absence = weight > 1 && nightOut ? 2 + 3 * perceptive : 0;
    const gain = (fresh * (2 + 7 * perceptive) * (rel / 100) * near * (1 - p.stealth) * outfitDisguise(s) + absence) * weight;
    const before = suspicion[c.key] ?? 0;
    const next = clamp(gain > 0 ? before + gain + Math.random() * 3 : before - 1);
    if (next > 0) suspicion[c.key] = Math.round(next); else delete suspicion[c.key];
    if (next >= 45 && before < 45 && !asked.includes(c.key) && s.hype) {
      asked.push(c.key);
      const now = (s.day - 1) * 24 + s.hour;
      const line = c.family
        ? "Random question. Have you been feeling ok? You seem... different lately. Call me."
        : c.group === "work" ? "Weird one, but was that you on the news last night? The person in the video looked SO like you." : "ok this is gonna sound insane but... was that you in that video??";
      s.hype = { ...s.hype, seq: s.hype.seq + 1, pending: [...s.hype.pending, { id: `sus${s.hype.seq}`, key: c.key, dueAt: now + 3, text: line, kind: "text" }] };
    }
  }
  if (!confront) {
    const top = Object.entries(suspicion).filter(([k]) => !h.knows.includes(k)).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 75) {
      const who = contacts.find((c) => c.key === top[0]);
      if (who) {
        confront = { key: who.key, display: who.display };
        logs.push(`${who.display} wants to talk. Privately. They've put it together, or think they have.`);
      }
    }
  }
  let exposed = h.exposed;
  if (!exposed && exposure >= 100) {
    exposed = true;
    const masked = h.persona ? `${h.persona.name} is ${s.name}` : `${s.name} has superpowers`;
    logs.push(`Exposed! A HeroWatch reporter has pieced it together from the sightings: ${masked}. The whole city knows.`);
    s.headline = `Unmasked: ${masked}, says HeroWatch.`;
    s.reputation = clamp(s.reputation + (h.persona?.alignment === "Villain" ? -15 : 10));
    try {
      publishNewsArticle(s as never, {
        headline: `Unmasked: ${masked}`,
        outletId: "herowatch",
        category: "Superheroes" as never,
        summary: "A string of sightings has led HeroWatch to a name.",
        body: `After weeks of blurry videos and eyewitness accounts, HeroWatch can reveal that ${masked}. Neighbours describe ${s.name} as "normal, honestly". Friends and family declined to comment.`,
        relatedNpc: s.name,
        eventKey: `player-unmasked-${s.name}`,
        verified: true,
      });
    } catch { /* The news feed is a side effect. */ }
  }
  s.hero = { ...h, exposure, exposed, suspicion, confront, asked, seenTally: h.sightings };
}

/** A one-word read on how safe your secret is. */
export function secrecyLabel(h: HeroState): { label: string; tone: "good" | "warn" | "bad" } {
  if (h.exposed) return { label: "Exposed", tone: "bad" };
  const top = Math.max(0, ...Object.values(h.suspicion));
  const risk = Math.max(h.exposure, top);
  return risk >= 70 ? { label: "On thin ice", tone: "bad" } : risk >= 35 ? { label: "People are talking", tone: "warn" } : { label: "Safe", tone: "good" };
}
