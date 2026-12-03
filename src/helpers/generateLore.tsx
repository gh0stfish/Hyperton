import { newNpcAvatar } from "./npcAvatar";
import type { NpcAvatar } from "./npcAvatar";

export type Sector =
  | "retail"
  | "food"
  | "garage"
  | "construction"
  | "health"
  | "shipping"
  | "nightlife"
  | "media"
  | "tech"
  | "legal"
  | "finance"
  | "research"
  | "hospitality"
  | "none";

export interface TierMods {
  happiness: number;
  health: number;
  reputation: number;
  fitness: number;
}

export interface Tier {
  id: string;
  name: string;
  weight: number;
  money: [number, number];
  livingCost: number;
  weeklyAllowance: number;
  mods: TierMods;
  color: string;
}

export const TIERS: Tier[] = [
  { id: "broke", name: "Broke", weight: 12, money: [50, 200], livingCost: 20, weeklyAllowance: 0, mods: { happiness: -8, health: -3, reputation: 0, fitness: 0 }, color: "#ff7777" },
  { id: "struggling", name: "Struggling", weight: 20, money: [200, 500], livingCost: 22, weeklyAllowance: 0, mods: { happiness: -4, health: -1, reputation: 0, fitness: 0 }, color: "#ff9d6e" },
  { id: "working", name: "Working Class", weight: 26, money: [400, 900], livingCost: 25, weeklyAllowance: 0, mods: { happiness: 0, health: 0, reputation: 0, fitness: 1 }, color: "#f1c36d" },
  { id: "middle", name: "Middle Class", weight: 22, money: [800, 1800], livingCost: 30, weeklyAllowance: 0, mods: { happiness: 3, health: 0, reputation: 1, fitness: 1 }, color: "#8fd6a0" },
  { id: "comfortable", name: "Comfortable", weight: 12, money: [1800, 4000], livingCost: 40, weeklyAllowance: 60, mods: { happiness: 6, health: 2, reputation: 2, fitness: 1 }, color: "#23c6b3" },
  { id: "wealthy", name: "Wealthy", weight: 6, money: [4000, 10000], livingCost: 70, weeklyAllowance: 200, mods: { happiness: 8, health: 3, reputation: 5, fitness: 2 }, color: "#82b9ff" },
  { id: "elite", name: "Elite", weight: 2, money: [10000, 30000], livingCost: 150, weeklyAllowance: 600, mods: { happiness: 10, health: 4, reputation: 12, fitness: 2 }, color: "#c9a2ff" },
];

export interface Sibling {
  name: string;
  age?: number;
  relation: string;
  trait: string;
  /** Persistent HCAS portrait record. Absent on older saves; the UI derives a stable one. */
  avatar?: NpcAvatar;
}

export interface OwnedBusiness {
  name: string;
  sector: Sector;
}

/** How the player relates to Hyperton - chosen in the prologue. */
export type Origin = "home" | "returning" | "new";

export interface StartingFriend {
  name: string;
  trait: string;
  bond: number;
  metAt: string;
  /** Persistent HCAS portrait record. */
  avatar?: NpcAvatar;
}

export interface Lore {
  tierIndex: number;
  household: string;
  parents: string[];
  sectors: Sector[];
  ownedBusiness: OwnedBusiness | null;
  siblings: Sibling[];
  hometown: string;
  backstory: string;
  money: number;
  /** Which prologue background this lore was generated from. Absent on older saves. */
  origin?: Origin;
  /** A short personal history line shown on the profile. */
  history?: string;
  /** Parent lines / sibling names who do not live in Hyperton. Absent = everyone is local. */
  livesElsewhere?: string[];
  /** Friends the player already has when the game begins. */
  startingFriends?: StartingFriend[];
  /** Starting relationship scores keyed exactly like state.relationshipScores. */
  bonds?: Record<string, number>;
  /** Persistent HCAS portrait records for the parent/guardian lines, keyed by the exact line in `parents`. */
  parentAvatars?: Record<string, NpcAvatar>;
}

export interface GenerateLoreOptions {
  origin?: Origin;
  /** The player's age; siblings are generated around it. */
  age?: number;
}

interface Biz {
  name: string;
  sector: Sector;
  owned: boolean;
  min: number;
  max: number;
}

const BUSINESSES: Biz[] = [
  { name: "a corner stall at the night market", sector: "retail", owned: true, min: 0, max: 1 },
  { name: "Dunmore Laundromat", sector: "retail", owned: false, min: 0, max: 1 },
  { name: "Harbor Street Diner", sector: "food", owned: false, min: 0, max: 2 },
  { name: "Rivera's Diner", sector: "food", owned: true, min: 1, max: 3 },
  { name: "Sunrise Bakery", sector: "food", owned: true, min: 2, max: 3 },
  { name: "Lucky Pawn & Loan", sector: "retail", owned: true, min: 1, max: 2 },
  { name: "Elmwood Hardware", sector: "retail", owned: true, min: 2, max: 3 },
  { name: "Ace Auto Repair", sector: "garage", owned: true, min: 1, max: 3 },
  { name: "Cityline Motors", sector: "garage", owned: true, min: 3, max: 4 },
  { name: "Gantry Construction", sector: "construction", owned: false, min: 0, max: 3 },
  { name: "Skyline Development Group", sector: "construction", owned: true, min: 5, max: 6 },
  { name: "St. Brigid Hospital", sector: "health", owned: false, min: 1, max: 4 },
  { name: "Metro Courier", sector: "shipping", owned: false, min: 0, max: 2 },
  { name: "Tri-County Transit", sector: "shipping", owned: false, min: 1, max: 3 },
  { name: "Northline Shipping", sector: "shipping", owned: false, min: 2, max: 4 },
  { name: "Dockside Cargo Co.", sector: "shipping", owned: true, min: 4, max: 6 },
  { name: "Neon Rose Lounge", sector: "nightlife", owned: false, min: 0, max: 2 },
  { name: "Neon Rose Lounge", sector: "nightlife", owned: true, min: 2, max: 4 },
  { name: "the City Ledger newspaper", sector: "media", owned: false, min: 1, max: 3 },
  { name: "Morrow Media Group", sector: "media", owned: true, min: 4, max: 6 },
  { name: "Cobalt Software", sector: "tech", owned: false, min: 2, max: 4 },
  { name: "Brightpath Apps", sector: "tech", owned: true, min: 3, max: 5 },
  { name: "Halvorsen & Pryce LLP", sector: "legal", owned: false, min: 3, max: 5 },
  { name: "Pryce Law Offices", sector: "legal", owned: true, min: 4, max: 5 },
  { name: "First Meridian Bank", sector: "finance", owned: false, min: 2, max: 4 },
  { name: "Meridian Capital", sector: "finance", owned: true, min: 5, max: 6 },
  { name: "Helix Research Labs", sector: "research", owned: false, min: 2, max: 5 },
  { name: "Voss Biotech", sector: "research", owned: true, min: 5, max: 6 },
  { name: "Aurelia Hotels", sector: "hospitality", owned: true, min: 5, max: 6 },
];

const FIRST_F = ["Maya", "Priya", "Elena", "Zoe", "Nia", "Camila", "Hana", "Ruth", "Tessa", "Lena", "Imani", "Sofia"];
const FIRST_M = ["Marcus", "Daniel", "Kai", "Theo", "Mateo", "Omar", "Eli", "Jonah", "Rafael", "Dev", "Caleb", "Andre"];

const FEMININE_NAMES = new Set([...FIRST_F, "Chloe", "Lucia", "Amara", "Nina", "Rosa", "Keiko", "Dalia", "Freya", "Mina", "Gabriela", "Ivy", "Noor", "Camille", "Delphine", "Yara", "Bianca", "Esme", "Talia", "Jobber"]);
const MASCULINE_NAMES = new Set([...FIRST_M, "Leo", "Kofi", "Diego", "Arjun", "Jin", "Felix", "Dante", "Cal", "Idris", "Hugo", "Ravi", "Soren", "Tobias", "Jamal", "Nico", "Anders", "Zane", "Elias", "Bruno", "Mike"]);

/** Portrait hint from a generated first name ("Maya Reyes" reads as a woman), or undefined when the name is not ours. */
export function genderHintForName(name: string): "woman" | "man" | undefined {
  const first = name.trim().split(/\s+/)[0];
  if (FEMININE_NAMES.has(first)) return "woman";
  if (MASCULINE_NAMES.has(first)) return "man";
  return undefined;
}
const LAST = ["Morgan", "Reyes", "Okafor", "Lindqvist", "Tanaka", "Brooks", "Castillo", "Novak", "Hayes", "Abara", "Whitfield", "Park"];
const TRAITS = [
  "the responsible one",
  "the family joker",
  "still lives at home",
  "works night shifts",
  "always asking for favors",
  "your biggest supporter",
  "barely talks to you",
  "dreams of being a hero",
  "got into some trouble once",
  "the family overachiever",
];
const HOMETOWNS = [
  "a quiet river town",
  "a fading factory town",
  "a loud, crowded suburb",
  "a coastal fishing village",
  "a high-rise block on the east side",
  "a rural farming community",
  "a busy college town",
  "a hillside neighborhood above the bay",
];
const INTRO = [
  "Money was always tight growing up. Rent came first and everything else came second.",
  "Your family got by, but one broken fridge could wreck the month.",
  "Nothing fancy, but the bills got paid and there was always food on the table.",
  "You had a steady, comfortable upbringing with the occasional family vacation.",
  "Your family had a nice house, good schools, and a safety net you rarely had to think about.",
  "You grew up in a big house with private schools and powerful family friends.",
  "Your surname opens doors in Hyperton, and it has been on buildings for generations.",
];

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function weighted<T extends { weight: number }>(list: T[]): number {
  const total = list.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < list.length; i++) {
    roll -= list[i].weight;
    if (roll <= 0) return i;
  }
  return list.length - 1;
}

export function randomName(): string {
  return `${pick([...FIRST_F, ...FIRST_M])} ${pick(LAST)}`;
}

function parentLine(role: string, biz: Biz | "jobless" | "caregiver"): string {
  if (biz === "jobless") return `${role} is out of work`;
  if (biz === "caregiver") return `${role} stays home and runs the household`;
  return `${role} ${biz.owned ? "owns" : "works at"} ${biz.name}`;
}

const DISTRICTS = ["the Harbor District", "Eastgate", "Lowmarket", "Kestrel Heights", "Old Foundry Row", "Brightwater"];
const FRIEND_TRAITS = [
  "a street artist", "a night-shift nurse", "a retired teacher", "a chess hustler", "a food-truck cook",
  "a college student", "a bike courier", "a Sentinel superfan", "a part-time musician", "a quiet bookworm",
];
const HOME_FRIEND_PLACES = ["school", "the neighbourhood", "the corner shop", "City Park", "the old block party"];
const RETURN_FRIEND_PLACES = ["school, years ago", "your old block", "summers in the city", "City Park, a long time back"];
const RETURN_REASONS = [
  "A job abroad fell through, so you came back.",
  "You missed the noise, the neon and the sirens.",
  "Something kept pulling you home.",
  "A long stretch away finally ran its course.",
  "Family news gave you the push you needed.",
];
const NEW_REASONS = [
  "You wanted a fresh start somewhere that never sleeps.",
  "A lead on work was reason enough to pack up.",
  "Every hero story you grew up on seemed to start in Hyperton.",
  "Staying put meant a dead end, so you left.",
  "You wanted a place of your own, far from home.",
];

function makeSiblings(count: number, surname: string, playerAge: number, used: Set<string>): Sibling[] {
  const list: Sibling[] = [];
  for (let i = 0; i < count; i++) {
    const female = Math.random() < 0.5;
    let first = pick(female ? FIRST_F : FIRST_M);
    while (used.has(first)) first = pick(female ? FIRST_F : FIRST_M);
    used.add(first);
    const older = Math.random() < 0.5;
    const gap = rand(1, 9);
    list.push({
      name: `${first} ${surname}`,
      age: older ? playerAge + gap : Math.max(8, playerAge - gap),
      relation: `${older ? "older" : "younger"} ${female ? "sister" : "brother"}`,
      trait: pick(TRAITS),
      avatar: newNpcAvatar(),
    });
  }
  return list;
}

export function generateLore(playerName: string, opts: GenerateLoreOptions = {}): Lore {
  const origin: Origin = opts.origin ?? "new";
  const playerAge = opts.age ?? 22;
  const tierIndex = weighted(TIERS);
  const tier = TIERS[tierIndex];
  const surname = playerName.trim().split(/\s+/).slice(-1)[0] || pick(LAST);
  const usedFirst = new Set<string>([playerName.trim().split(/\s+/)[0] || ""]);

  // money, rounded so it looks like real cash
  const raw = rand(tier.money[0], tier.money[1]);
  const step = raw >= 4000 ? 50 : 10;
  const money = Math.round(raw / step) * step;

  // household
  const hhRoll = rand(1, 100);
  const householdKind = hhRoll <= 58 ? 0 : hhRoll <= 82 ? 1 : hhRoll <= 92 ? 2 : 3;
  const household = ["Two-parent home", "Single-parent home", "Raised by a grandparent", "Raised by a guardian"][householdKind];
  const flip = Math.random() < 0.5;
  const roles =
    householdKind === 0
      ? flip ? ["Mom", "Dad"] : ["Dad", "Mom"]
      : householdKind === 1
        ? [pick(["Mom", "Dad"])]
        : householdKind === 2
          ? [pick(["Grandma", "Grandpa"])]
          : ["Your guardian"];

  const pool = BUSINESSES.filter((b) => tierIndex >= b.min && tierIndex <= b.max);
  const workPool = pool.filter((b) => !b.owned);

  const jobs: (Biz | "jobless" | "caregiver")[] = [];
  jobs.push(tierIndex <= 1 && Math.random() < 0.15 ? "jobless" : pick(pool));
  if (roles.length > 1) {
    const r = Math.random();
    if (r < 0.2 || workPool.length === 0) jobs.push("caregiver");
    else if (r < 0.3 && tierIndex <= 2) jobs.push("jobless");
    else jobs.push(pick(workPool));
  }
  const parents = roles.map((role, i) => parentLine(role, jobs[i]));
  const bizList = jobs.filter((j): j is Biz => typeof j !== "string");
  const sectors = Array.from(new Set(bizList.map((b) => b.sector)));
  const owned = bizList.find((b) => b.owned);
  const ownedBusiness = owned ? { name: owned.name.replace(/^the /, ""), sector: owned.sector } : null;

  // siblings
  const sibRoll = weighted([
    { weight: 20 }, { weight: 30 }, { weight: 25 }, { weight: 13 }, { weight: 8 }, { weight: 4 },
  ]);
  const siblings = makeSiblings(sibRoll, surname, playerAge, usedFirst);

  const hometown = origin === "new" ? pick(HOMETOWNS) : pick(DISTRICTS);

  // Who lives in Hyperton? Decided by the prologue background.
  const inCity = (): boolean => (origin === "home" ? true : origin === "returning" ? Math.random() < 0.6 : Math.random() < 0.3);
  const livesElsewhere: string[] = [];
  const withYou: string[] = [];
  for (const name of [...parents, ...siblings.map((s) => s.name)]) {
    if (inCity()) withYou.push(name);
    else livesElsewhere.push(name);
  }
  const parentsHere = parents.filter((p) => !livesElsewhere.includes(p));
  // A family business only helps if a parent is actually in the city to run it.
  const effectiveOwned = parentsHere.length > 0 ? ownedBusiness : null;

  // Starting relationships
  const bonds: Record<string, number> = {};
  const keyOf = (family: boolean, name: string) => `${family ? "family" : "friend"}:${name.trim().toLocaleLowerCase()}`;
  for (const name of [...parents, ...siblings.map((s) => s.name)]) {
    const here = !livesElsewhere.includes(name);
    bonds[keyOf(true, name)] =
      origin === "home" ? rand(45, 85) : origin === "returning" ? (here ? rand(35, 70) : rand(25, 60)) : here ? rand(50, 80) : rand(40, 75);
  }

  // Starting friends
  const startingFriends: StartingFriend[] = [];
  const friendCount = origin === "home" ? rand(1, 3) : origin === "returning" ? rand(0, 2) : 0;
  for (let i = 0; i < friendCount; i++) {
    const female = Math.random() < 0.5;
    let first = pick(female ? FIRST_F : FIRST_M);
    let guard = 0;
    while (usedFirst.has(first) && guard++ < 30) first = pick(female ? FIRST_F : FIRST_M);
    usedFirst.add(first);
    const name = `${first} ${pick(LAST)}`;
    const bond = origin === "home" ? rand(3, 4) : rand(1, 2);
    startingFriends.push({ name, trait: pick(FRIEND_TRAITS), bond, metAt: pick(origin === "home" ? HOME_FRIEND_PLACES : RETURN_FRIEND_PLACES), avatar: newNpcAvatar() });
    bonds[keyOf(false, name)] = origin === "home" ? rand(45, 75) : rand(20, 50);
  }

  const sibSentence =
    siblings.length === 0
      ? "You're an only child."
      : siblings.length === 1
        ? `You have one sibling, ${siblings[0].name.split(" ")[0]}, ${siblings[0].trait}.`
        : `You have ${siblings.length} siblings, including ${siblings[0].name.split(" ")[0]}, ${siblings[0].trait}.`;
  const tail =
    tierIndex >= 5
      ? " There is a trust fund too, but you can't touch most of it yet."
      : tierIndex === 0
        ? " It's not much, but it's yours."
        : "";
  const allFamily = livesElsewhere.length + withYou.length;
  const familyLine =
    allFamily === 0
      ? ""
      : livesElsewhere.length === 0
        ? origin === "new"
          ? "Your whole family made the move with you."
          : "Your family is still around the city."
        : withYou.length === 0
          ? origin === "home"
            ? ""
            : "Your family is still back where you came from."
          : origin === "new"
            ? `${withYou.map((n) => n.split(" ")[0]).slice(0, 2).join(" and ")} came along. The rest stayed behind.`
            : "Some of your family is still around. The rest have moved on.";
  const friendLine =
    startingFriends.length === 0
      ? origin === "new"
        ? "You don't know anyone here yet."
        : "You haven't kept in touch with anyone from the old days."
      : origin === "home"
        ? `You already know a few faces, like ${startingFriends[0].name.split(" ")[0]}.`
        : `${startingFriends[0].name.split(" ")[0]} might still remember you, if the years haven't gotten in the way.`;
  const originLine =
    origin === "home"
      ? `You have lived in ${hometown} for as long as you can remember.`
      : origin === "returning"
        ? `You grew up around ${hometown}, then spent years away. ${pick(RETURN_REASONS)}`
        : `You grew up in ${hometown}. ${pick(NEW_REASONS)}`;
  const history = [originLine, familyLine, friendLine].filter(Boolean).join(" ");
  const arrival =
    origin === "home"
      ? `You start the year with $${money.toLocaleString()} and no powers, just a plan.`
      : `You arrive in Hyperton with $${money.toLocaleString()} and no powers, just a plan.`;
  const backstory = `${INTRO[tierIndex]} ${history} ${parents.join(" and ")}. ${sibSentence} ${arrival}${tail}`;

  return {
    tierIndex,
    household,
    parents,
    sectors,
    ownedBusiness: effectiveOwned,
    siblings,
    hometown,
    backstory,
    money,
    origin,
    history,
    livesElsewhere,
    startingFriends,
    bonds,
    parentAvatars: Object.fromEntries(parents.map((line) => [line, newNpcAvatar()])),
  };
}