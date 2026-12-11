// Technology: equipment that gives superhero-like capability without changing your biology.
//
// Gear lives in the ordinary inventory (an Item with a `gear` kind and a `condition`). It can be bought (Tech Hub
// electronics counter, the pawn shop's back room), built or repaired (Maker Workshop), salvaged (Scrapyard) or stolen
// (Dwayne Enterprises R&D, via the Crime menu). It is never permanent: fights wear it down, failures can lose it,
// burglars take it, and the police confiscate it on arrest. Lost gear can turn up again at the scrapyard.
// Only TYPES come from gameEngine.

import type { GameState, Item } from "./gameEngine";
import { BALANCE } from "./balance";

export type GearKind = "scanner" | "grapple" | "armor" | "stunner" | "drone" | "cloak" | "lockpick" | "exo" | "suit1" | "suit2" | "suit3" | "coil";

/** What a piece of gear adds. Same scale as the power perks it stacks with. */
export interface GearPerks { combat: number; guard: number; rescue: number; stealth: number; crime: number }

export interface GearDef {
  kind: GearKind;
  name: string;
  icon: string;
  desc: string;
  perks: Partial<GearPerks>;
  /** Tech Hub price (legal), if sold there. */
  shop?: number;
  /** Back-room price (illicit), if sold there. */
  black?: number;
  /** Workshop build: technology level and salvage parts needed, plus cash for materials. */
  build?: { tech: number; parts: number; cash: number };
}

export const GEAR: Record<GearKind, GearDef> = {
  scanner: { kind: "scanner", name: "Police scanner radio", icon: "📻", desc: "Hear every call in the city. Lets anyone with an edge answer them.", perks: {}, shop: 90 },
  drone: { kind: "drone", name: "Recon drone", icon: "🚁", desc: "Eyes above the rooftops. Safer rescues, quieter approaches.", perks: { rescue: 0.12, stealth: 0.12 }, shop: 420, build: { tech: 2, parts: 2, cash: 60 } },
  grapple: { kind: "grapple", name: "Grapple launcher", icon: "🪝", desc: "Up a wall in two seconds. Reach people nobody else can.", perks: { rescue: 0.18, combat: 0.04 }, black: 380, build: { tech: 2, parts: 2, cash: 80 } },
  armor: { kind: "armor", name: "Kevlar weave suit", icon: "🦺", desc: "Under the costume, it stops a knife and slows a bullet.", perks: { guard: 0.25 }, black: 520, build: { tech: 3, parts: 3, cash: 120 } },
  stunner: { kind: "stunner", name: "Arc stun gauntlet", icon: "🥊", desc: "One touch and they sit down. Better in fights.", perks: { combat: 0.2 }, black: 460, build: { tech: 3, parts: 3, cash: 90 } },
  cloak: { kind: "cloak", name: "Optical camo cloak", icon: "🫥", desc: "Bends light around you, mostly. Harder to see, harder to identify.", perks: { stealth: 0.3, crime: 0.1 }, black: 950 },
  lockpick: { kind: "lockpick", name: "Electronic lockpick", icon: "🔑", desc: "Opens doors that were never meant to open. Useful on the wrong side of the law.", perks: { crime: 0.15 }, black: 240, build: { tech: 1, parts: 1, cash: 30 } },
  exo: { kind: "exo", name: "Prototype exo-frame", icon: "🦾", desc: "A Dwayne Enterprises prototype that was never meant to leave the lab. Big boost to fights and rescues.", perks: { combat: 0.3, rescue: 0.2, guard: 0.1 } },
  // Built in your own company's lab (helpers/empire): never sold, never stolen from anyone.
  suit1: { kind: "suit1", name: "Mark I powered suit", icon: "🤖", desc: "Your own design: armour plate, servos and a battery pack. Heavy, loud, and it works.", perks: { combat: 0.4, guard: 0.4, rescue: 0.3 } },
  suit2: { kind: "suit2", name: "Mark II powered suit", icon: "🤖", desc: "Reactor-powered and light enough to fly, briefly. Your lab keeps it running.", perks: { combat: 0.6, guard: 0.5, rescue: 0.5, stealth: 0.1 } },
  suit3: { kind: "suit3", name: "Mark III powered suit", icon: "🤖", desc: "Satellite-linked and self-repairing. The best suit on the planet, and it's yours.", perks: { combat: 0.8, guard: 0.6, rescue: 0.65, stealth: 0.2 } },
  // From Glimmer Labs (helpers/storylines): the only working room-temperature superconductor.
  coil: { kind: "coil", name: "Superconductor coil", icon: "🧲", desc: "Palm-sized, humming, cold as ice. Everything you wear works better with it.", perks: { combat: 0.1, guard: 0.1, rescue: 0.1, stealth: 0.05, crime: 0.05 } },
};
export const GEAR_KINDS = Object.keys(GEAR) as GearKind[];

/** Salvage parts are ordinary inventory items too. */
export const PART_ID = "salvage_part";

export interface TechState {
  /** Gear you lost or had stolen; it may turn up at the scrapyard. */
  lost: Item[];
  /** Gear held by the police after an arrest, released when you walk free. */
  evidence: Item[];
}
export const emptyTech = (): TechState => ({ lost: [], evidence: [] });
const isItem = (x: unknown): x is Item => !!x && typeof x === "object" && typeof (x as Item).id === "string" && typeof (x as Item).name === "string";
export function sanitizeTech(raw: unknown): TechState {
  const r = raw && typeof raw === "object" ? (raw as Partial<TechState>) : {};
  return {
    lost: Array.isArray(r.lost) ? r.lost.filter(isItem).slice(-12) : [],
    evidence: Array.isArray(r.evidence) ? r.evidence.filter(isItem).slice(-20) : [],
  };
}
export const techOf = (s: GameState): TechState => s.tech ?? emptyTech();

export const isGear = (i: Item): boolean => typeof i.gear === "string" && i.gear in GEAR;
export const gearItems = (s: GameState): Item[] => s.inventory.filter(isGear);
export const hasGear = (s: GameState, kind: GearKind): boolean => gearItems(s).some((i) => i.gear === kind);
export const partsOf = (s: GameState): number => s.inventory.filter((i) => i.id.startsWith(PART_ID)).length;

/** Combined gear bonuses. Broken gear (condition 0) does nothing; worn gear works a little less well. */
export function gearPerks(s: GameState): GearPerks {
  const p: GearPerks = { combat: 0, guard: 0, rescue: 0, stealth: 0, crime: 0 };
  const seen = new Set<string>();
  for (const i of gearItems(s)) {
    if (seen.has(i.gear!)) continue; // Two of the same thing doesn't help.
    seen.add(i.gear!);
    const cond = Math.max(0, Math.min(100, i.condition ?? 100));
    if (cond <= 0) continue;
    const eff = cond >= 50 ? 1 : 0.6;
    for (const [k, v] of Object.entries(GEAR[i.gear as GearKind].perks) as [keyof GearPerks, number][]) p[k] += v * eff;
  }
  return p;
}

/** Gear that actually helps in a fight or rescue (a scanner or lockpick doesn't count). */
export const combatGear = (s: GameState): Item[] => gearItems(s).filter((i) => (i.condition ?? 100) > 0 && Object.keys(GEAR[i.gear as GearKind].perks).some((k) => k === "combat" || k === "guard" || k === "rescue"));

export function makeGear(kind: GearKind, s: Pick<GameState, "day" | "hour">, opts: { illicit?: boolean; condition?: number; seq?: number } = {}): Item {
  const d = GEAR[kind];
  return {
    id: `gear_${kind}-${s.day}-${s.hour}-${opts.seq ?? Math.floor(Math.random() * 1e6)}`,
    emoji: d.icon,
    name: d.name,
    price: d.shop ?? d.black ?? 600,
    desc: d.desc,
    category: "Gear",
    reusable: true,
    resaleValue: Math.round((d.shop ?? d.black ?? 600) * (opts.illicit ? 0.25 : 0.4)),
    gear: kind,
    condition: opts.condition ?? 100,
    illicit: !!opts.illicit,
  };
}

const part = (s: GameState, n: number): Item => ({ id: `${PART_ID}-${s.day}-${s.hour}-${n}`, emoji: "⚙", name: "Salvage parts", price: 15, desc: "Motors, wiring and circuit boards. The Maker Workshop can turn these into gear.", category: "Parts", resaleValue: 6 });

// ---------------------------------------------------------------------------------------------------------------
// Wear, loss, theft and confiscation. Called by missions, crime, law and the daily tick.
// ---------------------------------------------------------------------------------------------------------------

/** A failed fight or rescue: gear in play takes damage, and now and then something is lost. Returns a log line. */
export function wearGear(s: GameState, rng: () => number = Math.random): string {
  const kit = combatGear(s);
  if (!kit.length) return "";
  const hit = kit[Math.floor(rng() * kit.length)];
  const condition = Math.max(0, (hit.condition ?? 100) - BALANCE.gear.wearOnFail);
  s.inventory = s.inventory.map((i) => (i.id === hit.id ? { ...i, condition } : i));
  if (rng() < BALANCE.gear.loseOnFailChance) {
    const gone = kit[Math.floor(rng() * kit.length)];
    s.inventory = s.inventory.filter((i) => i.id !== gone.id);
    const t = techOf(s);
    s.tech = { ...t, lost: [...t.lost, { ...gone, condition: Math.min(gone.id === hit.id ? condition : gone.condition ?? 100, 60) }].slice(-12) };
    return ` You lose your ${gone.name.toLowerCase()} in the chaos. Maybe it turns up at the scrapyard.`;
  }
  return condition <= 0 ? ` Your ${hit.name.toLowerCase()} is wrecked. The Maker Workshop can fix it.` : ` Your ${hit.name.toLowerCase()} takes a beating (${condition}%).`;
}

/** Arrested: the police take every piece of gear. Illicit gear is gone for good; the rest comes back on release. */
export function confiscateGear(s: GameState): number {
  const kit = gearItems(s);
  if (!kit.length) return 0;
  s.inventory = s.inventory.filter((i) => !isGear(i));
  const t = techOf(s);
  s.tech = { ...t, evidence: [...t.evidence, ...kit.filter((i) => !i.illicit)] };
  return kit.length;
}

/** Released or acquitted: lawful gear comes back from the evidence locker. */
export function releaseEvidence(s: GameState): string {
  const t = techOf(s);
  if (!t.evidence.length) return "";
  s.inventory = [...s.inventory, ...t.evidence];
  s.tech = { ...t, evidence: [] };
  return ` The evidence clerk hands back ${t.evidence.length === 1 ? "your " + t.evidence[0].name.toLowerCase() : `${t.evidence.length} pieces of gear`}.`;
}

/** Daily: in cheap housing, a break-in can take a piece of gear. */
export function tickGear(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const kit = gearItems(s);
  if (!kit.length) return;
  const cheap = !s.living?.home || s.living.home === "room";
  const rivals = !!s.crime?.org && (s.crime.org.rivalry ?? 0) >= 50;
  if ((!cheap && !rivals) || rng() >= BALANCE.gear.burglaryChance * (rivals ? 2 : 1)) return;
  const gone = kit[Math.floor(rng() * kit.length)];
  s.inventory = s.inventory.filter((i) => i.id !== gone.id);
  const t = techOf(s);
  s.tech = { ...t, lost: [...t.lost, gone].slice(-12) };
  logs.push(`Break-in! Someone got into your place while you were out and took your ${gone.name.toLowerCase()}.${rivals ? " A rival crew's tag is sprayed on the door." : ""}`);
}

// ---------------------------------------------------------------------------------------------------------------
// gear:buy:<kind>, gear:black:<kind>, gear:build:<kind>, gear:repair:<item id>, gear:scavenge
// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

export function repairCost(i: Item): number {
  const missing = 100 - Math.max(0, Math.min(100, i.condition ?? 100));
  return Math.max(20, Math.round((i.price || 300) * 0.4 * (missing / 100)));
}

export function runGear(s: GameState, parts: string[], deps: { gainSkill: (skill: "technology", n: number) => string; backRoomOpen: boolean }, rng: () => number = Math.random): Res {
  const [, a, b] = parts;
  const kind = b as GearKind;
  const def = GEAR[kind];
  if (a === "buy") {
    if (s.location !== "techhub") return no("The electronics counter is at the Technology Hub.");
    if (!def?.shop) return no("They don't sell that here.");
    if (s.money < def.shop) return no(`That costs $${def.shop}.`);
    s.money -= def.shop;
    s.inventory = [...s.inventory, makeGear(kind, s)];
    return { message: `You buy a ${def.name.toLowerCase()} for $${def.shop}. The clerk doesn't ask what it's for.`, hours: 0.5, energy: 0 };
  }
  if (a === "black") {
    if (s.location !== "pawnshop" || !deps.backRoomOpen) return no("You'd need to know the right door to ask about that.");
    if (!def?.black) return no("Nobody back here deals in that.");
    if (s.money < def.black) return no(`Marrow wants $${def.black}, cash.`);
    s.money -= def.black;
    s.inventory = [...s.inventory, makeGear(kind, s, { illicit: true, condition: 70 + Math.floor(rng() * 31) })];
    return { message: `Marrow wraps the ${def.name.toLowerCase()} in a bin bag. "Never seen it. Never seen you." -$${def.black}.`, hours: 0.5, energy: 0 };
  }
  if (a === "build") {
    if (s.location !== "workshop") return no("You need the Maker Workshop's tools and bench.");
    if (!def?.build) return no("That's beyond anything you can build on a workbench.");
    const tech = s.skills.technology?.level ?? 0;
    if (tech < def.build.tech) return no(`You need Technology level ${def.build.tech} to build that.`);
    if (partsOf(s) < def.build.parts) return no(`You need ${def.build.parts} salvage parts. Try the scrapyard.`);
    if (s.money < def.build.cash) return no(`Materials and bench time cost $${def.build.cash}.`);
    s.money -= def.build.cash;
    let used = 0;
    s.inventory = s.inventory.filter((i) => !(i.id.startsWith(PART_ID) && used++ < def.build!.parts));
    s.inventory = [...s.inventory, makeGear(kind, s)];
    return { message: `Six hours of soldering, swearing and one small fire later: a working ${def.name.toLowerCase()}. You made this.${deps.gainSkill("technology", 10)}`, hours: 6, energy: 18 };
  }
  if (a === "repair") {
    if (s.location !== "workshop") return no("Repairs need the Maker Workshop.");
    const item = s.inventory.find((i) => i.id === b && isGear(i));
    if (!item) return no("You don't have that with you.");
    if ((item.condition ?? 100) >= 100) return no("It's in perfect shape.");
    const cost = repairCost(item);
    if (s.money < cost) return no(`Parts for the repair cost $${cost}.`);
    s.money -= cost;
    s.inventory = s.inventory.map((i) => (i.id === item.id ? { ...i, condition: 100 } : i));
    return { message: `You strip the ${item.name.toLowerCase()} down and rebuild it. Good as new. -$${cost}.${deps.gainSkill("technology", 4)}`, hours: 2, energy: 6 };
  }
  if (a === "scavenge") {
    if (s.location !== "scrapyard") return no("Scavenging means the scrapyard.");
    const t = techOf(s);
    const roll = rng();
    if (t.lost.length && roll < BALANCE.gear.scrapFindLost) {
      const found = t.lost[t.lost.length - 1];
      s.tech = { ...t, lost: t.lost.slice(0, -1) };
      s.inventory = [...s.inventory, { ...found, condition: Math.min(found.condition ?? 100, 40) }];
      return { message: `Under a pile of washing machines: your ${found.name.toLowerCase()}. Battered (40%), but yours.`, hours: 3, energy: 12 };
    }
    // One in a long while, something that should never have been thrown out.
    if (roll > 0.985 && !hasGear(s, "exo")) {
      s.inventory = [...s.inventory, makeGear("exo", s, { condition: 15, illicit: true })];
      return { message: "A crate stamped DWAYNE ENTERPRISES · DESTROY. Inside, a prototype exo-frame, mostly in one piece (15%). The workshop could bring it back.", hours: 3, energy: 12 };
    }
    if (roll < BALANCE.gear.scrapFindLost + BALANCE.gear.scrapFindPart) {
      s.inventory = [...s.inventory, part(s, partsOf(s))];
      return { message: `Three hours in the heaps. You come away with a bag of usable salvage parts (${partsOf(s)} now).`, hours: 3, energy: 12 };
    }
    return { message: "Rust, broken glass and a very territorial cat. Nothing worth keeping today.", hours: 3, energy: 12 };
  }
  return no("Nothing happens.");
}

/** Steal from the Dwayne Enterprises R&D floor (crime): the gear itself. */
export function stealPrototype(s: GameState, rng: () => number): Item {
  const pool: GearKind[] = hasGear(s, "exo") ? ["stunner", "armor", "drone", "cloak"] : ["exo", "stunner", "armor", "cloak"];
  return makeGear(pool[Math.floor(rng() * pool.length)], s, { illicit: true, condition: 80 });
}
