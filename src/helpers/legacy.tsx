// Achievements, the life recap and legacy mode.
//
// * Achievements: milestones across every system (money, homes, friends, powers, the city, the mystery).
//   Checked after every action; each unlock is noted once, with the day it happened.
// * Life recap: the story of a life in one card: an epithet, the numbers, the people, the moments.
// * Legacy: when a life ends (or you retire it), it goes into the Hall of Lives on this device, and the next
//   character can start as an heir with part of the estate and a keepsake.
// Only TYPES come from gameEngine. The Hall of Lives lives in localStorage, outside any one save.

import type { GameState, Item } from "./gameEngine";
import { livingOf, saleValue } from "./housing";
import { empireOf, empireValue } from "./empire";

// ---------------------------------------------------------------------------------------------------------------
// Achievements

export interface Achievement { id: string; name: string; desc: string; emoji: string; test: (s: GameState) => boolean }

const friendScores = (s: GameState) => Object.entries(s.relationshipScores || {}).filter(([k]) => k.startsWith("friend:")).map(([, v]) => v);
const attended = (s: GameState) => (s.bonds?.invites || []).filter((i) => i.status === "attended").length;

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_pay", name: "First paycheck", desc: "Work your first shift.", emoji: "💵", test: (s) => (s.employment?.shiftsCompleted ?? 0) >= 1 },
  { id: "saver", name: "Rainy-day fund", desc: "Have $1,000 in savings.", emoji: "🏦", test: (s) => s.savings >= 1000 },
  { id: "credit_good", name: "Good for it", desc: "Reach a credit score of 700.", emoji: "💳", test: (s) => livingOf(s).credit >= 700 },
  { id: "credit_top", name: "Bankers smile at you", desc: "Reach a credit score of 780.", emoji: "💳", test: (s) => livingOf(s).credit >= 780 },
  { id: "moved_up", name: "Moving up", desc: "Live in a loft, townhouse or penthouse.", emoji: "🏠", test: (s) => ["loft", "townhouse", "penthouse"].includes(livingOf(s).home ?? "") },
  { id: "homeowner", name: "Keys of your own", desc: "Buy a home.", emoji: "🔑", test: (s) => s.housing?.kind === "owned" && !!livingOf(s).home },
  { id: "penthouse", name: "View from the top", desc: "Live in the river penthouse.", emoji: "🌆", test: (s) => livingOf(s).home === "penthouse" },
  { id: "rock_bottom", name: "Rock bottom", desc: "Get evicted. It happens.", emoji: "📦", test: (s) => livingOf(s).evictions >= 1 },
  { id: "friend", name: "Not alone", desc: "Make a friend.", emoji: "🤝", test: (s) => s.friends.length >= 1 },
  { id: "popular", name: "Everyone knows you", desc: "Have five friends.", emoji: "🧑‍🤝‍🧑", test: (s) => s.friends.length >= 5 },
  { id: "best_friend", name: "Ride or die", desc: "Get a friendship to 90.", emoji: "💞", test: (s) => friendScores(s).some((v) => v >= 90) },
  { id: "good_guest", name: "Always shows up", desc: "Go to three invitations.", emoji: "🎉", test: (s) => attended(s) >= 3 },
  { id: "together", name: "Two toothbrushes", desc: "Move in with your partner.", emoji: "💑", test: (s) => !!s.bonds?.livingWith },
  { id: "awakened", name: "Something changed", desc: "Awaken your powers.", emoji: "⚡", test: (s) => !!s.powers },
  { id: "masked", name: "A name for the papers", desc: "Make a masked identity.", emoji: "🎭", test: (s) => !!s.hero?.persona },
  { id: "top10", name: "Power Watch top ten", desc: "Rank in the top ten.", emoji: "🏆", test: (s) => (s.hero?.story?.bestRank ?? 99) <= 10 },
  { id: "number_one", name: "Hyperton's finest", desc: "Rank number one on Power Watch.", emoji: "🏅", test: (s) => s.hero?.story?.bestRank === 1 },
  { id: "wanted", name: "Wanted", desc: "Get your heat to 70.", emoji: "🚨", test: (s) => (s.hero?.heat ?? 0) >= 70 },
  { id: "theory", name: "Two names, one line", desc: "Write down your theory about Clark Dwayne.", emoji: "📓", test: (s) => !!s.npcLife?.mystery?.theory },
  { id: "met_dwayne", name: "Thirty seconds", desc: "Put the theory to the man himself.", emoji: "🌬", test: (s) => !!s.npcLife?.mystery?.met },
  { id: "civic", name: "Civic duty", desc: "Vote in a city election.", emoji: "🗳", test: (s) => !!s.city?.vote },
  { id: "finisher", name: "Finisher", desc: "Run the Hyperton marathon.", emoji: "🏃", test: (s) => s.city?.racePlace != null },
  { id: "podium", name: "Podium", desc: "Finish the marathon in the top three.", emoji: "🥇", test: (s) => (s.city?.racePlace ?? 99) <= 3 },
  { id: "boss", name: "Your own boss", desc: "Own a business.", emoji: "🏢", test: (s) => (s.businesses?.length ?? 0) >= 1 },
  { id: "millionaire", name: "Millionaire", desc: "Reach a net worth of $1,000,000.", emoji: "💰", test: (s) => empireOf(s).milestones.includes(1_000_000) },
  { id: "billionaire", name: "Billionaire", desc: "Reach a net worth of $1,000,000,000.", emoji: "💎", test: (s) => empireOf(s).milestones.includes(1_000_000_000) },
  { id: "founder", name: "Founder", desc: "Take your own company public.", emoji: "🔔", test: (s) => !!empireOf(s).venture?.public },
  { id: "iron", name: "Built, not born", desc: "Build a powered suit in your own lab.", emoji: "🤖", test: (s) => (empireOf(s).venture?.suit ?? 0) >= 1 },
  { id: "heir", name: "The family fortune", desc: "Come into your inheritance.", emoji: "🏛", test: (s) => empireOf(s).trust.claimed },
  { id: "month", name: "One month in", desc: "Live 30 days.", emoji: "📅", test: (s) => s.day >= 30 },
  { id: "hundred", name: "A hundred days", desc: "Live 100 days.", emoji: "📅", test: (s) => s.day >= 100 },
  { id: "level10", name: "Seasoned", desc: "Reach level 10.", emoji: "⭐", test: (s) => s.level >= 10 },
];
export const achievementById = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);

export interface LegacyState { unlocked: Record<string, number> }
export const legacyOf = (s: GameState): LegacyState => s.legacy ?? { unlocked: {} };
export function sanitizeLegacy(raw: unknown): LegacyState {
  const r = raw && typeof raw === "object" ? (raw as Partial<LegacyState>) : {};
  const unlocked: Record<string, number> = {};
  if (r.unlocked && typeof r.unlocked === "object") for (const [k, v] of Object.entries(r.unlocked)) if (achievementById(k) && Number.isFinite(v)) unlocked[k] = Number(v);
  return { unlocked };
}

/** Run after every action and each morning. Returns the achievements unlocked just now. */
export function checkAchievements(s: GameState, logs: string[]): Achievement[] {
  const l = legacyOf(s);
  const fresh = ACHIEVEMENTS.filter((a) => !(a.id in l.unlocked) && (() => { try { return a.test(s); } catch { return false; } })());
  if (!fresh.length) return [];
  const unlocked = { ...l.unlocked };
  for (const a of fresh) { unlocked[a.id] = s.day; logs.push(`Achievement unlocked: ${a.name}. ${a.desc}`); }
  s.legacy = { unlocked };
  return fresh;
}

// ---------------------------------------------------------------------------------------------------------------
// Life recap

export function netWorth(s: GameState) {
  const sale = saleValue(s);
  const equity = sale ? sale.price - sale.owed : 0;
  // Businesses, stocks, property, your company and a family trust all count (helpers/empire).
  return Math.round(s.money + s.savings + equity - s.loan - s.rentArrears - s.medicalDebt + empireValue(s));
}

export function epithet(s: GameState): string {
  const story = s.hero?.story;
  const villain = s.hero?.persona?.alignment === "Villain";
  if (story?.bestRank === 1) return villain ? "The Terror of Hyperton" : "The Hero of Hyperton";
  if ((story?.bestRank ?? 99) <= 10) return villain ? "A Name the Police Knew" : "One of the City's Capes";
  if (s.npcLife?.mystery?.met) return "The One Who Asked";
  if (livingOf(s).home === "penthouse") return "Penthouse Royalty";
  if (netWorth(s) >= 20000) return "A Self-Made Fortune";
  if (s.bonds?.livingWith) return "Loved, and Loved Back";
  if (s.friends.length >= 5) return "Everybody's Friend";
  if (livingOf(s).evictions > 0) return "Knocked Down, Got Back Up";
  if (s.powers) return "Someone with a Secret";
  return "A Quiet Life in a Loud City";
}

export interface LifeRecord {
  name: string;
  heroName: string | null;
  epithet: string;
  days: number;
  age: number;
  ending: string;
  netWorth: number;
  home: string;
  job: string;
  achievements: number;
  closest: string | null;
  endedAt: string;
}

function closestPerson(s: GameState): string | null {
  const best = Object.entries(s.relationshipScores || {}).filter(([k]) => !k.startsWith("local:")).sort((a, b) => b[1] - a[1])[0];
  if (!best) return null;
  const key = best[0];
  const name = key.split(":").slice(1).join(":");
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : null;
}

export function lifeRecord(s: GameState, now = new Date()): LifeRecord {
  return {
    name: s.name,
    heroName: s.hero?.persona?.name ?? null,
    epithet: epithet(s),
    days: s.day,
    age: s.age,
    ending: s.dead ? `Died of ${s.deathCause || "a long illness"}` : "Retired and passed it on",
    netWorth: netWorth(s),
    home: s.housing?.name || "Rented apartment",
    job: s.employment?.title || "No job",
    achievements: Object.keys(legacyOf(s).unlocked).length,
    closest: closestPerson(s),
    endedAt: now.toISOString(),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Hall of Lives and inheritance (device storage, not part of any one save)

const HALL_KEY = "hyperton-hall";
const HEIR_KEY = "hyperton-heir-pending";

export interface Hall { lives: LifeRecord[]; earned: string[] }
export interface Inheritance { from: string; money: number; heirloom: Item; creditBonus: number; achievements: number }

const read = <T,>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* Private mode. */ } };

export function readHall(): Hall {
  const h = read<Partial<Hall>>(HALL_KEY, {});
  return { lives: Array.isArray(h.lives) ? h.lives.slice(0, 30) : [], earned: Array.isArray(h.earned) ? h.earned.filter((id) => achievementById(id)) : [] };
}

/** The keepsake a life leaves behind, picked from how it was lived. */
export function heirloomFor(s: GameState): Item {
  const first = s.name.split(" ")[0] || s.name;
  const [thing, emoji, desc] =
    s.hero?.persona ? ["old mask", "🎭", "Folded in tissue paper at the back of a drawer. You know exactly what it means."]
    : livingOf(s).home === "penthouse" || netWorth(s) >= 20000 ? ["gold watch", "⌚", "Still keeps perfect time. It ticks a little louder than it should."]
    : s.npcLife?.mystery?.theory ? ["notebook", "📓", "Pages of notes about Clark Dwayne. The last page just says: ask him."]
    : ["photo album", "📖", "Birthdays, nights out, the odd blurry sunrise. A whole life in plastic sleeves."];
  return { id: `heirloom-${Date.now().toString(36)}`, emoji, name: `${first}'s ${thing}`, price: 0, desc: `Left to you by ${s.name}. ${desc}`, category: "Keepsake", reusable: true, resaleValue: 0 };
}

export function inheritanceFor(s: GameState): Inheritance {
  const achievements = Object.keys(legacyOf(s).unlocked).length;
  return {
    from: s.name,
    money: Math.max(0, Math.min(20000, Math.round(netWorth(s) * 0.3))),
    heirloom: heirloomFor(s),
    creditBonus: Math.min(60, achievements * 3),
    achievements,
  };
}

/** Close a life: into the Hall of Lives, and set up the heir. Call once, then start a new life. */
export function passItOn(s: GameState): Inheritance {
  const hall = readHall();
  const earned = [...new Set([...hall.earned, ...Object.keys(legacyOf(s).unlocked)])];
  write(HALL_KEY, { lives: [lifeRecord(s), ...hall.lives].slice(0, 30), earned });
  const heir = inheritanceFor(s);
  write(HEIR_KEY, heir);
  return heir;
}

export const pendingInheritance = (): Inheritance | null => read<Inheritance | null>(HEIR_KEY, null);

/** Give the waiting inheritance to a brand-new life. Returns the log line, or null if there was none. */
export function claimInheritance(s: GameState): string | null {
  const heir = pendingInheritance();
  if (!heir || typeof heir.money !== "number" || !heir.heirloom) return null;
  s.money += heir.money;
  s.inventory = [...s.inventory, heir.heirloom];
  s.living = { ...livingOf(s), credit: Math.min(850, livingOf(s).credit + (heir.creditBonus || 0)) };
  return `A lawyer's letter: ${heir.from} left you $${heir.money.toLocaleString()} and ${heir.heirloom.name}.${heir.creditBonus ? " Their good name helps your credit, too." : ""}`;
}

/** Forget the waiting inheritance once a new life has claimed it. */
export function clearInheritance() { try { localStorage.removeItem(HEIR_KEY); } catch { /* Ignore. */ } }
