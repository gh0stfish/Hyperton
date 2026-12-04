// Housing ladder, credit score and clothes.
//
// * Homes: from a shared room in Kettle Row to a penthouse on the river. Rent some, buy others with a mortgage.
//   Better homes sleep better and lift your mood; worse ones are cheap. Saves from before this keep their
//   original apartment (rent = the family tier's old living cost) until the player moves.
// * Credit: a 300–850 score. Bills paid on time nudge it up; arrears, overdue loans and evictions knock it down.
//   It gates the better homes and scales how much the bank will lend.
// * Clothes: a small wardrobe bought Downtown. What you wear matters: smart clothes at an office job pay a bit
//   more, a training kit makes gym sessions count, evening wear makes a good impression at invitations, and a
//   plain hoodie keeps your face out of the papers.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { TIERS } from "./generateLore";

const clampMood = (n: number) => Math.max(0, Math.min(100, n));

// ---------------------------------------------------------------------------------------------------------------
// Homes

export type HomeId = "room" | "studio" | "apartment" | "loft" | "townhouse" | "penthouse";

export interface Home {
  id: HomeId;
  name: string;
  area: string;
  /** Daily rent when renting. */
  rent: number;
  /** Purchase price, or 0 if it can't be bought. */
  price: number;
  /** Daily upkeep (utilities, service charge) once owned. */
  upkeep: number;
  /** Deposit to move in as a tenant. */
  deposit: number;
  /** Credit score needed to rent it (buying needs 30 more). */
  minCredit: number;
  /** Multiplies the energy you get back from a night's sleep. */
  sleep: number;
  /** Happiness after a full night here. */
  mood: number;
  blurb: string;
}

export const HOMES: Home[] = [
  { id: "room", name: "Shared room", area: "Kettle Row", rent: 14, price: 0, upkeep: 0, deposit: 0, minCredit: 0, sleep: 0.85, mood: -1, blurb: "A bunk, a locker and four housemates with opinions about the fridge." },
  { id: "studio", name: "Studio flat", area: "Maple Street", rent: 22, price: 0, upkeep: 0, deposit: 60, minCredit: 520, sleep: 1, mood: 0, blurb: "One room, one window, all yours." },
  { id: "apartment", name: "One-bed apartment", area: "Old Quarter", rent: 30, price: 0, upkeep: 0, deposit: 120, minCredit: 580, sleep: 1, mood: 1, blurb: "A proper door between the bed and the kitchen." },
  { id: "loft", name: "Canal loft", area: "Gasworks", rent: 55, price: 9000, upkeep: 12, deposit: 300, minCredit: 640, sleep: 1.1, mood: 2, blurb: "Exposed brick, tall windows, and a view of the water at sunrise." },
  { id: "townhouse", name: "Townhouse", area: "Elm Terrace", rent: 95, price: 18000, upkeep: 20, deposit: 600, minCredit: 690, sleep: 1.15, mood: 3, blurb: "Three floors, a little garden, neighbours who wave." },
  { id: "penthouse", name: "River penthouse", area: "Riverside", rent: 220, price: 60000, upkeep: 45, deposit: 1500, minCredit: 750, sleep: 1.2, mood: 5, blurb: "Floor-to-ceiling glass. On a clear night you can see Sentinel's patrol lights." },
];
export const homeById = (id: string | undefined) => HOMES.find((h) => h.id === id);

// ---------------------------------------------------------------------------------------------------------------
// Clothes

export type OutfitId = "everyday" | "smart" | "evening" | "training" | "hoodie";
export interface Outfit { id: OutfitId; name: string; price: number; effect: string }
export const OUTFITS: Outfit[] = [
  { id: "everyday", name: "Everyday clothes", price: 0, effect: "Comfortable. Nobody looks twice." },
  { id: "smart", name: "Smart office wear", price: 120, effect: "+8% pay at office jobs." },
  { id: "evening", name: "Evening wear", price: 260, effect: "Invitations and dates go better." },
  { id: "training", name: "Training kit", price: 60, effect: "Gym sessions build more fitness." },
  { id: "hoodie", name: "Plain hoodie and shades", price: 45, effect: "Harder to connect you to the hero." },
];
export const outfitById = (id: string | undefined) => OUTFITS.find((o) => o.id === id);
const OFFICE_INDUSTRIES = new Set(["Technology", "Business & Finance", "Law & Government", "Media & Entertainment", "Education"]);

// ---------------------------------------------------------------------------------------------------------------
// State

export interface LivingState {
  /** Undefined = the home the save started with (old rented apartment or family home). */
  home?: HomeId;
  /** Outstanding mortgage on an owned home, and its daily payment. */
  mortgage: number;
  mortgageDaily: number;
  credit: number;
  /** Days in a row with every bill paid. */
  streak: number;
  wardrobe: OutfitId[];
  outfit: OutfitId;
  movedDay: number;
  evictions: number;
}

export const startingCredit = (tierIndex: number) => 600 + Math.max(0, Math.min(6, tierIndex)) * 15;

export function emptyLiving(tierIndex = 2): LivingState {
  return { mortgage: 0, mortgageDaily: 0, credit: startingCredit(tierIndex), streak: 0, wardrobe: ["everyday"], outfit: "everyday", movedDay: 0, evictions: 0 };
}

export function sanitizeLiving(raw: unknown, tierIndex = 2): LivingState {
  const base = emptyLiving(tierIndex);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<LivingState>;
  const num = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);
  const wardrobe = Array.isArray(r.wardrobe) ? (r.wardrobe.filter((w) => outfitById(w)) as OutfitId[]) : [];
  if (!wardrobe.includes("everyday")) wardrobe.unshift("everyday");
  return {
    home: homeById(r.home) ? r.home : undefined,
    mortgage: Math.max(0, num(r.mortgage, 0)),
    mortgageDaily: Math.max(0, num(r.mortgageDaily, 0)),
    credit: Math.max(300, Math.min(850, num(r.credit, base.credit))),
    streak: Math.max(0, num(r.streak, 0)),
    wardrobe,
    outfit: r.outfit && wardrobe.includes(r.outfit) ? r.outfit : "everyday",
    movedDay: num(r.movedDay, 0),
    evictions: Math.max(0, num(r.evictions, 0)),
  };
}

export const livingOf = (s: GameState): LivingState => s.living ?? emptyLiving(s.lore?.tierIndex);
const setLiving = (s: GameState, patch: Partial<LivingState>) => { s.living = { ...livingOf(s), ...patch }; };

export const creditOf = (s: GameState) => livingOf(s).credit;
export function adjustCredit(s: GameState, delta: number) {
  setLiving(s, { credit: Math.max(300, Math.min(850, Math.round(livingOf(s).credit + delta))) });
}
export function creditLabel(score: number) {
  if (score >= 750) return "Excellent";
  if (score >= 670) return "Good";
  if (score >= 580) return "Fair";
  if (score >= 500) return "Poor";
  return "Very poor";
}
/** How much more (or less) the bank will lend than the old flat limit. */
export const creditFactor = (s: GameState) => Math.max(0.25, Math.min(1.75, (creditOf(s) - 400) / 200));

/** The home you live in now, or null for the save's original home. */
export const currentHome = (s: GameState) => homeById(livingOf(s).home) ?? null;
export const outfitOf = (s: GameState): Outfit => outfitById(livingOf(s).outfit) ?? OUTFITS[0];
export const wearing = (s: GameState, id: OutfitId) => livingOf(s).outfit === id;

/** Today's housing bill before any discounts: rent or upkeep, plus the mortgage payment. */
export function housingBill(s: GameState): { base: number; mortgage: number; rented: boolean } {
  const home = currentHome(s);
  const l = livingOf(s);
  const mortgage = s.housing?.kind === "owned" ? Math.min(l.mortgage, l.mortgageDaily) : 0;
  if (!home) return { base: TIERS[s.lore.tierIndex].livingCost, mortgage, rented: s.housing?.kind !== "owned" };
  if (s.housing?.kind === "owned") return { base: home.upkeep, mortgage, rented: false };
  return { base: home.rent, mortgage: 0, rented: true };
}

// ---------------------------------------------------------------------------------------------------------------
// Effects other systems read

/** Multiplier on energy back from a night's sleep, and the morning mood. */
export const sleepQuality = (s: GameState) => { const h = currentHome(s); return { energy: h?.sleep ?? 1, mood: h?.mood ?? 0 }; };

/** Extra pay share for a shift in the right clothes. */
export function outfitWorkBonus(s: GameState, industry: string | undefined) {
  if (!industry || !OFFICE_INDUSTRIES.has(industry)) return 0;
  if (wearing(s, "smart")) return 0.08;
  if (wearing(s, "evening")) return 0.04;
  return 0;
}
export const outfitGymBonus = (s: GameState) => (wearing(s, "training") ? 0.25 : 0);
export const outfitSocialBonus = (s: GameState) => (wearing(s, "evening") ? 2 : 0);
/** Multiplier on how fast people work out who the hero is. */
export const outfitDisguise = (s: GameState) => (wearing(s, "hoodie") ? 0.85 : 1);

// ---------------------------------------------------------------------------------------------------------------
// Daily

const EVICT_AFTER = 9;

/** Run once each morning after the household bill. Settles the mortgage, the credit score, and evictions. */
export function tickHousing(s: GameState, logs: string[], paidInFull: boolean, mortgagePaid: number) {
  const l = livingOf(s);
  // A little interest on what's left, then today's payment.
  if (l.mortgage > 0) setLiving(s, { mortgage: Math.max(0, Math.round(l.mortgage * 1.0005) - mortgagePaid) });
  if (l.mortgage > 0 && livingOf(s).mortgage === 0) {
    adjustCredit(s, 25);
    logs.push("That was the last mortgage payment. The house is yours, outright.");
  }
  // Credit drifts up slowly with clean days and down with every bad one.
  if (paidInFull && s.rentArrears <= 0 && s.loanOverdueDays <= 0) {
    const streak = livingOf(s).streak + 1;
    setLiving(s, { streak });
    if (streak % 3 === 0) adjustCredit(s, 2);
  } else {
    setLiving(s, { streak: 0 });
    if (!paidInFull) adjustCredit(s, -6);
    if (s.loanOverdueDays > 0) adjustCredit(s, -4);
  }
  if (s.medicalDebt > 500 && s.day % 7 === 0) adjustCredit(s, -3);

  // Eviction (or repossession, if you own) after long arrears. Nobody evicts you from the bottom rung.
  if (s.rentArrears > 0 && s.rentMissedDays >= EVICT_AFTER) {
    const home = currentHome(s);
    const owned = s.housing?.kind === "owned";
    if (owned && livingOf(s).mortgage <= 0) return;
    if (!owned && home?.id === "room") return;
    if (owned) {
      logs.push(`The bank repossesses ${home ? `the ${home.name.toLowerCase()}` : "your home"}. Your things go into bin bags and a van takes you to a shared room in Kettle Row.`);
      setLiving(s, { mortgage: 0, mortgageDaily: 0 });
    } else {
      logs.push("After nine days of unpaid rent, your landlord changes the locks. You end up in a shared room in Kettle Row. The arrears still follow you.");
    }
    moveTo(s, "room", "rented");
    setLiving(s, { evictions: livingOf(s).evictions + 1 });
    adjustCredit(s, -80);
    s.happiness = clampMood(s.happiness - 15);
    s.rentMissedDays = 0;
  }
}

function moveTo(s: GameState, id: HomeId, kind: "rented" | "owned") {
  const home = homeById(id)!;
  setLiving(s, { home: id, movedDay: s.day });
  s.housing = { kind, name: home.name };
}

// ---------------------------------------------------------------------------------------------------------------
// Actions

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

export function canRent(s: GameState, home: Home): { ok: boolean; why: string } {
  const here = currentHome(s);
  if (here?.id === home.id && s.housing?.kind === "rented") return { ok: false, why: "You already live here." };
  if (s.housing?.kind === "owned" && livingOf(s).mortgage > 0) return { ok: false, why: "Sell your home before you rent somewhere else." };
  if (s.rentArrears > 0) return { ok: false, why: "No landlord will take you with rent arrears. Clear them at the bank." };
  if (creditOf(s) < home.minCredit) return { ok: false, why: `Needs a credit score of ${home.minCredit}.` };
  if (s.money < home.deposit) return { ok: false, why: `Needs a $${home.deposit} deposit.` };
  return { ok: true, why: "" };
}

export function canBuy(s: GameState, home: Home): { ok: boolean; why: string; down: number } {
  const down = Math.round(home.price * 0.2);
  if (!home.price) return { ok: false, why: "Not for sale.", down };
  if (s.housing?.kind === "owned" && (livingOf(s).mortgage > 0 || currentHome(s))) return { ok: false, why: "Sell your current home first.", down };
  if (s.rentArrears > 0) return { ok: false, why: "Clear your rent arrears first.", down };
  if (s.loanOverdueDays > 0) return { ok: false, why: "The bank won't write a mortgage while your loan is overdue.", down };
  if (creditOf(s) < home.minCredit + 30) return { ok: false, why: `Needs a credit score of ${home.minCredit + 30}.`, down };
  if (s.money + s.savings < down) return { ok: false, why: `Needs a $${down.toLocaleString()} down payment.`, down };
  return { ok: true, why: "", down };
}

/** What you'd walk away with if you sold today. */
export function saleValue(s: GameState) {
  const home = currentHome(s);
  if (!home || s.housing?.kind !== "owned") return null;
  return { price: Math.round(home.price * 0.92), owed: livingOf(s).mortgage };
}

const OUTFIT_SHOP_HOURS = (h: number) => h >= 10 && h < 20;

export function runHousing(s: GameState, parts: string[]): Res {
  const [type, a, id] = parts;
  if (type === "wardrobe") {
    const outfit = outfitById(id);
    if (!outfit) return no("That isn't in the shop.");
    const l = livingOf(s);
    if (a === "buy") {
      if (s.location !== "downtown") return no("The Threadline boutique is Downtown.");
      if (!OUTFIT_SHOP_HOURS(s.hour)) return no("Threadline is open 10 AM to 8 PM.");
      if (l.wardrobe.includes(outfit.id)) return no("You already own that.");
      if (s.money < outfit.price) return no(`That costs $${outfit.price}.`);
      s.money -= outfit.price;
      setLiving(s, { wardrobe: [...l.wardrobe, outfit.id], outfit: outfit.id });
      s.happiness = clampMood(s.happiness + 2);
      return { message: `You buy ${outfit.name.toLowerCase()} for $${outfit.price} and wear them out of the shop. ${outfit.effect}`, hours: 1, energy: 2 };
    }
    if (a === "wear") {
      if (!l.wardrobe.includes(outfit.id)) return no("You don't own that.");
      if (s.location !== "home") return no("Your wardrobe is at home.");
      if (l.outfit === outfit.id) return no("You're already wearing it.");
      setLiving(s, { outfit: outfit.id });
      return { message: `You change into ${outfit.name.toLowerCase()}.`, hours: 0.5, energy: 0, };
    }
    return no("Nothing happens.");
  }

  // home:<rent|buy>:<id>, home:sell
  if (a === "sell") {
    const sale = saleValue(s);
    if (!sale) return no("You don't own a home you can sell.");
    const net = sale.price - sale.owed;
    s.money += net;
    setLiving(s, { mortgage: 0, mortgageDaily: 0 });
    moveTo(s, "studio", "rented");
    adjustCredit(s, 10);
    return { message: `The sale goes through at $${sale.price.toLocaleString()}. After the mortgage you walk away with $${net.toLocaleString()} and the keys to a studio flat on Maple Street while you work out what's next.`, hours: 4, energy: 15 };
  }
  const home = homeById(id);
  if (!home) return no("That place isn't on the market.");
  if (a === "rent") {
    const can = canRent(s, home);
    if (!can.ok) return no(can.why);
    s.money -= home.deposit;
    moveTo(s, home.id, "rented");
    s.happiness = clampMood(s.happiness + Math.max(1, home.mood + 2));
    return { message: `Moving day. You carry the last box into the ${home.name.toLowerCase()} in ${home.area}${home.deposit ? ` (deposit $${home.deposit})` : ""}. Rent is $${home.rent} a day.`, hours: 4, energy: 20 };
  }
  if (a === "buy") {
    const can = canBuy(s, home);
    if (!can.ok) return no(can.why);
    // Down payment comes out of cash first, then savings.
    const fromCash = Math.min(s.money, can.down);
    s.money -= fromCash;
    s.savings -= can.down - fromCash;
    const principal = home.price - can.down;
    setLiving(s, { mortgage: principal, mortgageDaily: Math.ceil(principal / 120) });
    moveTo(s, home.id, "owned");
    s.happiness = clampMood(s.happiness + 10);
    return { message: `You sign everything twice and get the keys to the ${home.name.toLowerCase()} in ${home.area}. $${can.down.toLocaleString()} down; the mortgage is $${Math.ceil(principal / 120)} a day.`, hours: 4, energy: 20 };
  }
  return no("Nothing happens.");
}
