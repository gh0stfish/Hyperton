// Equipment uses: the things you own do something.
//
// Pawn-shop finds, back-alley "miracle" products and your hero/villain gear each get a real use. Some change your
// stats, some prepare you for a job (scouting lowers the risk of being identified today), some repair other gear,
// and a few are the hidden doors into storylines: a pawn-shop coin can turn out to be genuine, and a cheap signal
// gadget picks something up at night. Mini-game bonuses for owning things live in helpers/minigames.
// Only TYPES come from gameEngine.

import type { GameState, Item, SkillKey } from "./gameEngine";
import { GEAR, type GearKind } from "./gear";
import { addFame } from "./heroSystem";
import { awaken } from "./origins";
import { flag, setFlag } from "./storylines";
import { shiftKarma } from "./karma";

export interface EquipDeps { gainSkill: (k: SkillKey, n: number) => string }
export interface EquipResult { message: string; hours: number; failed?: boolean }

const clamp = (x: number) => Math.max(0, Math.min(100, x));
const night = (s: GameState) => s.hour >= 20 || s.hour < 5;
/** Item id without its purchase suffix, and gear as its kind. */
export const baseId = (i: Item): string => (i.gear ? i.gear : i.id.replace(/-\d.*$/, ""));
const usedToday = (s: GameState, key: string) => flag(s, `used_${key}`) === s.day + 1;
const markUsed = (s: GameState, key: string) => setFlag(s, `used_${key}`, s.day + 1);
const once = (s: GameState, key: string, what: string): EquipResult | null =>
  usedToday(s, key) ? { message: `You've already ${what} today.`, hours: 0, failed: true } : null;

/** Scouting (drone, scanner, binoculars...) lowers the chance of being identified on a job today. */
export const scoutedToday = (s: GameState): boolean => (s.storylines?.flags?.scouted ?? 0) === s.day + 1;

/** A short line about what this item is good for, shown in the inventory. */
export function equipmentHint(i: Item): string | null {
  const id = baseId(i);
  return HINTS[id] ?? null;
}
const HINTS: Record<string, string> = {
  pawn_controller: "Sharpens your reflexes. Fight mini-games give you longer to react.",
  pawn_toolkit: "Field repairs for your gear. Helps with locks.",
  pawn_collectible: "Have a closer look. Some of these are older than they seem.",
  pawn_gadget: "Picks up strange signals, especially at night. Helps with hacks.",
  pawn_lamp: "A good light for studying at home.",
  pawn_watch: "Good timing. Timing mini-games are a little easier.",
  pawn_laptop: "Practice, and a shorter exploit in hacking mini-games.",
  pills: "A risky energy boost.",
  cape: "Wear it out. People notice.",
  serum: "Almost certainly fake.",
  watch: "Wear it to impress.",
  course: "One chapter of it is actually useful.",
  scanner: "Listen in at night to plan around the police.",
  drone: "Scout a place before a job.",
  cloak: "Passive: harder to identify. Helps sneaking mini-games.",
  lockpick: "Passive: shorter lock codes in break-in mini-games.",
  stunner: "Passive: one fewer hit needed in fights.",
  armor: "Passive: shrug off one mistake in a fight.",
  grapple: "Passive: you reach people faster in rescues.",
  exo: "Passive: stronger, faster. Run a diagnostic to keep it in shape.",
  suit1: "Run a diagnostic to keep it in shape.",
  suit2: "Run a diagnostic to keep it in shape.",
  suit3: "Run a diagnostic to keep it in shape.",
  coil: "Powers your other gear. Recharge a suit or exo-frame.",
};

/**
 * Use an item. Returns null for items this module doesn't handle (food, scratch cards, instruments and the laptop
 * keep their existing uses in gameEngine).
 */
export function useEquipment(s: GameState, item: Item, deps: EquipDeps, rng: () => number = Math.random): EquipResult | null {
  const id = baseId(item);
  if (item.gear) return useGear(s, item, id as GearKind, deps, rng);
  switch (id) {
    case "pawn_controller": {
      const block = once(s, id, "played");
      if (block) return block;
      markUsed(s, id);
      s.happiness = clamp(s.happiness + 4);
      return { message: "You play an hour of an old fighting game. The sticky button keeps you honest. Happiness +4. Your reflexes feel sharp." + deps.gainSkill("fighting", 1), hours: 1 };
    }
    case "pawn_toolkit": {
      const worn = s.inventory.filter((i) => i.gear && (i.condition ?? 100) < 100).sort((x, y) => (x.condition ?? 100) - (y.condition ?? 100))[0];
      if (worn) {
        const before = worn.condition ?? 100;
        const after = Math.min(100, before + 20);
        s.inventory = s.inventory.map((i) => (i.id === worn.id ? { ...i, condition: after } : i));
        return { message: `You patch up your ${worn.name.toLowerCase()} with the toolkit: condition ${Math.round(before)}% → ${after}%.` + deps.gainSkill("technology", 1), hours: 1 };
      }
      const block = once(s, id, "fixed things around the house");
      if (block) return block;
      markUsed(s, id);
      s.happiness = clamp(s.happiness + 2);
      return { message: "Nothing of yours needs fixing, so you fix the wobbly table and the squeaky door instead. Happiness +2." + deps.gainSkill("technology", 1), hours: 1 };
    }
    case "pawn_collectible": {
      if (flag(s, "coin_examined")) {
        return { message: flag(s, "coin_genuine") ? "The coin's edge is stamped with a tiny lighthouse and the year the city was founded. Someone, somewhere, wants this." : "A common replica. Pretty, though.", hours: 0 };
      }
      setFlag(s, "coin_examined");
      const knowsCoins = (s.skills.intelligence?.level ?? 0) >= 3 || (s.skills.business?.level ?? 0) >= 3;
      if (rng() < (knowsCoins ? 0.45 : 0.35)) {
        setFlag(s, "coin_genuine");
        return { message: "Under the lamp the coin looks different. The edge is stamped with a tiny lighthouse, and the year is wrong for a replica: it's from before Hyperton had that name. It's real. And there's a hole drilled through it, as if it was meant to be worn as a key.", hours: 1 };
      }
      return { message: "You check it against pictures online. A common replica, as the pawnbroker said. Still, it's a nice weight.", hours: 1 };
    }
    case "pawn_gadget": {
      if (item.faulty) return { message: "You try the faulty gadget. It buzzes, flashes once, and shuts off.", hours: 0 };
      if (!night(s)) return { message: "Daytime static and a talk-radio station. The man at the pawn shop said it's better at night.", hours: 0.5 };
      setFlag(s, "signal_heard", s.day + 1);
      return { message: "Past the static there's something repeating: three short tones, a pause, a string of numbers. It's coming from somewhere in the city, and it isn't any station you know.", hours: 1 };
    }
    case "pawn_lamp": {
      if (s.location !== "home") return { message: "The lamp is for your desk at home.", hours: 0, failed: true };
      const block = once(s, id, "studied under the lamp");
      if (block) return block;
      markUsed(s, id);
      const pick: SkillKey = (["intelligence", "business", "technology", "creativity"] as SkillKey[])[Math.floor(rng() * 4)];
      return { message: "You read under the warm light for two hours. Your mind feels clearer." + deps.gainSkill(pick, 3), hours: 2 };
    }
    case "pawn_watch":
    case "watch": {
      const block = once(s, "watch", "shown off your watch");
      if (block) return block;
      markUsed(s, "watch");
      s.happiness = clamp(s.happiness + 2);
      if (rng() < 0.25) { s.reputation = clamp(s.reputation - 1); return { message: "Someone at the bus stop squints at your watch and laughs. Reputation −1.", hours: 0 }; }
      s.reputation = clamp(s.reputation + 1);
      return { message: "You wear the watch where people can see it. At a glance, you look like someone with money. Reputation +1.", hours: 0 };
    }
    case "pawn_imitation_guitar":
      return { message: "It won't stay in tune for a whole song, but you learn something from the struggle." + deps.gainSkill("music", 1), hours: 1 };
    case "pills": {
      const block = once(s, id, "taken a pill");
      if (block) return block;
      markUsed(s, id);
      if (rng() < 0.5) { s.energy = clamp(s.energy + 12); s.health = clamp(s.health - 4); return { message: "Jittery, then wired. Energy +12, health −4.", hours: 0 }; }
      return { message: "Chalk again. You feel nothing.", hours: 0 };
    }
    case "cape": {
      const block = once(s, id, "worn the cape out");
      if (block) return block;
      markUsed(s, id);
      s.happiness = clamp(s.happiness + 3);
      if (s.hero?.persona) {
        addFame(s, 2);
        return { message: `You wear the cape on a walk through the city. Kids point. "Is that ${s.hero.persona.name}?" Fame +2.`, hours: 1 };
      }
      s.reputation = clamp(s.reputation + 1);
      return { message: "You wear the cape on a walk through the city. A kid salutes you. You salute back. Happiness +3, reputation +1.", hours: 1 };
    }
    case "serum": {
      s.inventory = s.inventory.filter((i) => i.id !== item.id);
      if (flag(s, "lantern_serum") && !s.powers && rng() < 0.5) {
        awaken(s, "serum");
        return { message: "This batch is different: the vial is warm, and the label has Lantern's mark. Your veins light up. A power awakens.", hours: 0 };
      }
      s.health = clamp(s.health - 8);
      return { message: flag(s, "lantern_serum") ? "The vial has Lantern's mark, but nothing happens except a fever. Health −8." : "Cough syrup and food colouring. Health −8.", hours: 0 };
    }
    case "course": {
      const read = flag(s, "course_read");
      if (read >= 5) return { message: "You've wrung every useful idea out of the course. The rest is upsells.", hours: 0 };
      const block = once(s, id, "worked through the course");
      if (block) return block;
      markUsed(s, id);
      setFlag(s, "course_read", read + 1);
      return { message: `Chapter ${read + 1} of the course is mostly sales pitch, but there's one real idea in it.` + deps.gainSkill("business", 2), hours: 2 };
    }
    default:
      return null;
  }
}

function useGear(s: GameState, item: Item, kind: GearKind, deps: EquipDeps, rng: () => number): EquipResult {
  const def = GEAR[kind];
  if (!def) return { message: "That doesn't do anything.", hours: 0, failed: true };
  if ((item.condition ?? 100) <= 0) return { message: `Your ${def.name.toLowerCase()} is broken. Repair it at the Maker Workshop.`, hours: 0, failed: true };
  if (kind === "scanner") {
    const wanted = Math.round(s.crime?.wanted ?? 0);
    const heat = Math.round(s.hero?.heat ?? 0);
    if (night(s)) {
      setFlag(s, "scouted", s.day + 1);
      setFlag(s, "signal_heard", s.day + 1);
    }
    const mood = wanted >= 60 ? "Your name comes up twice. They're looking hard." : wanted >= 30 ? "A patrol car is told to keep an eye out for someone matching your description." : "Nothing about you. Good.";
    return { message: `You listen to the scanner for an hour. ${mood} (Police attention ${wanted}/100${heat ? `, villain heat ${heat}/100` : ""}.)${night(s) ? " You note where the patrols are tonight: your jobs today are less likely to get you identified. Under the chatter there's a strange repeating tone." : ""}`, hours: 1 };
  }
  if (kind === "drone") {
    const block = once(s, "drone", "flown the drone");
    if (block) return block;
    markUsed(s, "drone");
    setFlag(s, "scouted", s.day + 1);
    return { message: "You fly the drone over the block: cameras, exits, the guard's smoke break. Jobs and rescues today are less likely to get you identified." + deps.gainSkill("technology", 1), hours: 1 };
  }
  if (kind === "coil") {
    const suit = s.inventory.find((i) => i.gear && ["suit1", "suit2", "suit3", "exo"].includes(i.gear) && (i.condition ?? 100) < 100);
    if (!suit) return { message: "The coil hums. Nothing you own needs charging.", hours: 0 };
    s.inventory = s.inventory.map((i) => (i.id === suit.id ? { ...i, condition: 100 } : i));
    return { message: `You hook the coil to your ${suit.name.toLowerCase()}. The lights come up green. Condition restored to 100%.`, hours: 1 };
  }
  if (kind === "exo" || kind.startsWith("suit")) {
    const block = once(s, kind, "run a diagnostic");
    if (block) return block;
    markUsed(s, kind);
    const before = item.condition ?? 100;
    const after = Math.min(100, before + 10);
    s.inventory = s.inventory.map((i) => (i.id === item.id ? { ...i, condition: after } : i));
    return { message: `You run a diagnostic and recalibrate the actuators. Condition ${Math.round(before)}% → ${after}%.` + deps.gainSkill("technology", 1), hours: 1 };
  }
  if (kind === "cloak" && s.hero?.persona?.alignment === "Villain") {
    const block = once(s, "cloak", "laid low");
    if (block) return block;
    markUsed(s, "cloak");
    s.hero = { ...s.hero, heat: Math.max(0, (s.hero.heat ?? 0) - 6) };
    return { message: "You spend the evening in the cloak, moving between safe spots. The trail goes cold. Villain heat −6.", hours: 2 };
  }
  if (kind === "stunner" && rng() < 0.05) {
    shiftKarma(s, -1, "Tested a stun gauntlet on a pigeon");
    return { message: "You test the gauntlet on a pigeon. It's fine. It's very confused. You feel bad.", hours: 0 };
  }
  return { message: `${def.name}: ${HINTS[kind] ?? def.desc}`, hours: 0 };
}

export const equipmentEventTag = (i: Item): string => baseId(i);
