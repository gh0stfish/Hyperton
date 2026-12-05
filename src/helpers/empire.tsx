// Wealth beyond a paycheck: how a character becomes a millionaire, and then a billionaire.
//
// * Savings pay realistic, tiered interest: they protect wealth, they don't create it.
// * Markets: a handful of Hyperton stocks and bonds that move every day, with dividends of growth and the odd crash.
// * Property: rental buildings, from a studio flat to a skyline tower, that pay rent and change in value.
// * Your company (the inventor's road): found a tech company, fund R&D, grow profits, build a powered suit in your
//   own lab, then take it public. Valued on earnings, so a great company is how you get very rich.
// * The family trust (the heir's road): a wealthy or elite family leaves you a fortune and a stake in the family firm
//   once you're 21. Draw on it, grow it, and use it to fund a life of training and gear.
// * Billionaire life: the rich list, philanthropy, audits when your money has a criminal smell, and the cost of staff.
// Only TYPES come from gameEngine.
import type { GameState } from "./gameEngine";
import { DAYS_PER_MONTH, DAYS_PER_YEAR } from "./hypertonCalendar";
import { normalizeBusiness } from "./businessSystem";
import { makeGear, type GearKind } from "./gear";
import { publishNewsArticle } from "./newsSystem";
import { pushNotice } from "./medical";

// ---------------------------------------------------------------------------------------------------------------
// Savings interest.
// ---------------------------------------------------------------------------------------------------------------

/** Daily savings interest, tiered: generous on the first $50k, modest to $1M, small above. About 8%, 3% and 1% a year. */
export function savingsInterest(savings: number): number {
  if (savings <= 0) return 0;
  const t1 = Math.min(savings, 50_000);
  const t2 = Math.min(Math.max(0, savings - 50_000), 950_000);
  const t3 = Math.max(0, savings - 1_000_000);
  return Math.round(t1 * 0.001 + t2 * 0.0004 + t3 * 0.0001);
}

// ---------------------------------------------------------------------------------------------------------------
// Catalogues.
// ---------------------------------------------------------------------------------------------------------------

export type Ticker = "HYX" | "DWYN" | "CBLT" | "BOND" | "GLMR";
export const TICKERS: Record<Ticker, { name: string; blurb: string; start: number; drift: number; vol: number; equity: boolean }> = {
  HYX: { name: "Hyperton 100 index", blurb: "The whole city's stock market in one fund. Slow, steady, boring. That's the point.", start: 100, drift: 0.0012, vol: 0.009, equity: true },
  DWYN: { name: "Dwayne Enterprises", blurb: "The city's biggest conglomerate: energy, defence, research. Solid, with secrets.", start: 240, drift: 0.0014, vol: 0.018, equity: true },
  CBLT: { name: "Cobalt Software", blurb: "Fast-growing software house. Big swings both ways.", start: 80, drift: 0.0018, vol: 0.028, equity: true },
  BOND: { name: "Hyperton city bonds", blurb: "Lend the city money. Barely moves, rises in a crash.", start: 50, drift: 0.0005, vol: 0.0015, equity: false },
  GLMR: { name: "Glimmer Labs", blurb: "A start-up promising room-temperature superconductors. Could go to zero. Could go to the moon.", start: 12, drift: 0.0008, vol: 0.06, equity: true },
};
export const TICKER_IDS = Object.keys(TICKERS) as Ticker[];
export const TRADE_FEE = 0.005;

export type PropertyKind = "flat" | "townhouse" | "block" | "office" | "skyline";
export const PROPERTIES: Record<PropertyKind, { name: string; emoji: string; price: number; yield: number; blurb: string }> = {
  flat: { name: "Studio flat", emoji: "🏢", price: 45_000, yield: 0.0011, blurb: "One tenant, one boiler, one phone call at 2 a.m." },
  townhouse: { name: "Townhouse", emoji: "🏘", price: 160_000, yield: 0.0011, blurb: "Split into three flats. Steady rent." },
  block: { name: "Apartment block", emoji: "🏬", price: 1_400_000, yield: 0.0012, blurb: "Forty units and a building manager." },
  office: { name: "Office tower", emoji: "🏙", price: 18_000_000, yield: 0.0012, blurb: "Corporate tenants on ten-year leases." },
  skyline: { name: "Skyline tower", emoji: "🌆", price: 150_000_000, yield: 0.0013, blurb: "Your name on the city's tallest building." },
};
export const PROPERTY_KINDS = Object.keys(PROPERTIES) as PropertyKind[];

type Skill = "technology" | "coding" | "intelligence" | "business";
export interface Project { id: string; name: string; desc: string; cost: number; days: number; needs: string[]; skills: Partial<Record<Skill, number>>; profit: number; suit?: 1 | 2 | 3; reputation?: number }
export const PROJECTS: Project[] = [
  { id: "battery", name: "Smart battery cell", desc: "A battery that lasts a week. Every phone maker in the city wants it.", cost: 20_000, days: 8, needs: [], skills: { technology: 2 }, profit: 350 },
  { id: "ai", name: "Industrial AI suite", desc: "Software that runs a factory floor by itself.", cost: 90_000, days: 12, needs: ["battery"], skills: { coding: 3 }, profit: 1_600 },
  { id: "suit1", name: "Mark I suit", desc: "Built in your own lab: armour, servos and a battery pack. Crude, heavy, and it works.", cost: 120_000, days: 14, needs: ["battery"], skills: { technology: 3 }, profit: 0, suit: 1 },
  { id: "reactor", name: "Arc micro-reactor", desc: "Clean power the size of a fist. This changes everything.", cost: 450_000, days: 18, needs: ["ai"], skills: { technology: 4, intelligence: 4 }, profit: 7_500 },
  { id: "suit2", name: "Mark II suit", desc: "Reactor-powered, lighter, faster. It can fly, briefly.", cost: 600_000, days: 16, needs: ["reactor", "suit1"], skills: { technology: 4 }, profit: 0, suit: 2 },
  { id: "drones", name: "Rescue-drone fleet", desc: "Disaster-relief drones for every city on the coast. The press loves you.", cost: 1_200_000, days: 20, needs: ["reactor"], skills: { business: 3 }, profit: 36_000, reputation: 6 },
  { id: "orbital", name: "Orbital network", desc: "Your own satellites. Internet, weather, eyes on the whole city.", cost: 12_000_000, days: 24, needs: ["drones"], skills: { intelligence: 5 }, profit: 160_000 },
  { id: "suit3", name: "Mark III suit", desc: "Satellite-linked, self-repairing, the best suit on the planet.", cost: 4_000_000, days: 18, needs: ["suit2", "orbital"], skills: { technology: 5 }, profit: 0, suit: 3 },
  { id: "fusion", name: "Fusion grid", desc: "Power for the whole country, from a building downtown.", cost: 25_000_000, days: 30, needs: ["orbital"], skills: { intelligence: 6 }, profit: 1_800_000, reputation: 10 },
];
export const projectDef = (id: string) => PROJECTS.find((p) => p.id === id);
export const VENTURE_FOUNDING = 15_000;
export const CTO_WAGE = 400;
/** A private or public company is valued at about this many days of profit. */
export const PROFIT_MULTIPLE = 600;
export const IPO_MIN = 25_000_000;
export const IPO_SHARE = 0.3;
export const SUIT_KINDS: Record<1 | 2 | 3, GearKind> = { 1: "suit1", 2: "suit2", 3: "suit3" };

// ---------------------------------------------------------------------------------------------------------------
// State.
// ---------------------------------------------------------------------------------------------------------------

export interface Holding { ticker: Ticker; shares: number; cost: number }
export interface Property { id: string; kind: PropertyKind; paid: number; value: number; boughtDay: number; vacantUntil: number }
export interface Venture {
  name: string;
  foundedDay: number;
  /** Profit a day, before your share. */
  profit: number;
  done: string[];
  active: { id: string; doneDay: number; chance: number } | null;
  /** Your share of the company, 0–1. */
  stake: number;
  public: boolean;
  /** How the market feels about it: multiplies the valuation, 0.6–1.6. */
  mood: number;
  invested: number;
  cto: boolean;
  /** Highest suit mark built. */
  suit: number;
}
export interface Trust { claimed: boolean; value: number; family: number; firm: string; lastDrawMonth: number }
export interface EmpireState {
  v: 1;
  prices: Record<Ticker, number>;
  /** The last 20 closing prices of each ticker, for charts. */
  history: Record<Ticker, number[]>;
  holdings: Holding[];
  properties: Property[];
  venture: Venture | null;
  trust: Trust;
  given: number;
  milestones: number[];
  lastAuditDay: number;
  lastCrashDay: number;
  seq: number;
  /** Yesterday's income from the empire, for the summary line. */
  lastIncome: number;
}

const startPrices = () => Object.fromEntries(TICKER_IDS.map((t) => [t, TICKERS[t].start])) as Record<Ticker, number>;
export const emptyEmpire = (): EmpireState => ({
  v: 1, prices: startPrices(), history: Object.fromEntries(TICKER_IDS.map((t) => [t, [TICKERS[t].start]])) as Record<Ticker, number[]>,
  holdings: [], properties: [], venture: null, trust: { claimed: false, value: 0, family: 0, firm: "", lastDrawMonth: -1 }, given: 0, milestones: [], lastAuditDay: -999, lastCrashDay: -999, seq: 0, lastIncome: 0,
});
const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
const pos = (x: unknown, d = 0) => Math.max(0, num(x, d));

export function sanitizeEmpire(raw: unknown): EmpireState {
  const e = emptyEmpire();
  if (!raw || typeof raw !== "object") return e;
  const r = raw as Partial<EmpireState>;
  const prices = { ...e.prices };
  const history = { ...e.history };
  for (const t of TICKER_IDS) {
    const p = num(r.prices?.[t], TICKERS[t].start);
    prices[t] = p > 0 ? p : TICKERS[t].start;
    const h = r.history?.[t];
    history[t] = Array.isArray(h) ? h.map((x) => num(x)).filter((x) => x > 0).slice(-20) : [prices[t]];
    if (!history[t].length) history[t] = [prices[t]];
  }
  const v = r.venture && typeof r.venture === "object" ? r.venture : null;
  const a = v?.active && typeof v.active === "object" && projectDef(String(v.active.id)) ? { id: String(v.active.id), doneDay: num(v.active.doneDay), chance: Math.max(0, Math.min(1, num(v.active.chance, 0.7))) } : null;
  const t = r.trust && typeof r.trust === "object" ? r.trust : e.trust;
  return {
    v: 1, prices, history,
    holdings: Array.isArray(r.holdings) ? r.holdings.filter((h) => h && TICKER_IDS.includes(h.ticker) && num(h.shares) > 0).map((h) => ({ ticker: h.ticker, shares: pos(h.shares), cost: pos(h.cost) })) : [],
    properties: Array.isArray(r.properties) ? r.properties.filter((p) => p && p.kind in PROPERTIES).map((p) => ({ id: String(p.id), kind: p.kind, paid: pos(p.paid), value: pos(p.value, PROPERTIES[p.kind].price), boughtDay: num(p.boughtDay), vacantUntil: num(p.vacantUntil) })).slice(0, 40) : [],
    venture: v && typeof v.name === "string" ? {
      name: v.name, foundedDay: num(v.foundedDay), profit: pos(v.profit), done: Array.isArray(v.done) ? v.done.filter((x) => typeof x === "string" && !!projectDef(x)) : [], active: a,
      stake: Math.max(0, Math.min(1, num(v.stake, 1))), public: v.public === true, mood: Math.max(0.6, Math.min(1.6, num(v.mood, 1))), invested: pos(v.invested), cto: v.cto === true, suit: Math.max(0, Math.min(3, Math.round(num(v.suit)))),
    } : null,
    trust: { claimed: t.claimed === true, value: pos(t.value), family: pos(t.family), firm: typeof t.firm === "string" ? t.firm : "", lastDrawMonth: num(t.lastDrawMonth, -1) },
    given: pos(r.given), milestones: Array.isArray(r.milestones) ? r.milestones.map((x) => num(x)).filter((x) => x > 0) : [],
    lastAuditDay: num(r.lastAuditDay, -999), lastCrashDay: num(r.lastCrashDay, -999), seq: pos(r.seq), lastIncome: num(r.lastIncome),
  };
}
export const empireOf = (s: GameState): EmpireState => s.empire ?? emptyEmpire();

// ---------------------------------------------------------------------------------------------------------------
// Valuation.
// ---------------------------------------------------------------------------------------------------------------

export const holdingValue = (e: EmpireState, h: Holding) => h.shares * e.prices[h.ticker];
export const portfolioValue = (e: EmpireState) => e.holdings.reduce((sum, h) => sum + holdingValue(e, h), 0);
export const propertyValue = (e: EmpireState) => e.properties.reduce((sum, p) => sum + p.value, 0);
/** The whole company's value: profit times a multiple, adjusted for mood; never less than half of what went in. */
export function ventureValuation(v: Venture | null): number {
  if (!v) return 0;
  return Math.max(v.invested * 0.5, v.profit * PROFIT_MULTIPLE * v.mood);
}
export const ventureStakeValue = (v: Venture | null) => (v ? ventureValuation(v) * v.stake : 0);
export const trustValue = (e: EmpireState) => (e.trust.claimed ? e.trust.value + e.trust.family : 0);

/** Your small businesses, valued on recent earnings (about 250 days of profit) plus the cash in their tills. */
export function businessesValue(s: GameState): number {
  return (s.businesses ?? []).reduce((sum, raw) => {
    const b = normalizeBusiness(raw);
    if (b.status === "closed") return sum;
    const recent = b.ledger.slice(-10);
    const avg = recent.length ? recent.reduce((x, r) => x + r.profit, 0) / recent.length : 0;
    return sum + Math.max(0, avg) * 250 + Math.max(0, b.cash);
  }, 0);
}

/** Everything the empire adds to net worth. */
export function empireValue(s: GameState): number {
  const e = empireOf(s);
  return Math.round(portfolioValue(e) + propertyValue(e) + ventureStakeValue(e.venture) + trustValue(e) + businessesValue(s));
}

/** Net worth without the home (housing equity is added by helpers/legacy). */
export const liquidWealth = (s: GameState) => s.money + s.savings - s.loan - s.rentArrears - s.medicalDebt;

// ---------------------------------------------------------------------------------------------------------------
// Actions.
// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });
const ok = (message: string, hours = 0, energy = 0): Res => ({ message, hours, energy });
export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const skillOf = (s: GameState, k: Skill) => s.skills[k]?.level ?? 0;
const ageOf = (s: GameState) => s.age ?? 0;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** What a trust would hold for this character, or null if the family has no fortune to leave. */
export function trustOffer(s: GameState): { value: number; family: number; firm: string } | null {
  const tier = s.lore?.tierIndex ?? 0;
  if (tier < 5) return null;
  const r1 = (hash(`${s.name}|trust`) % 1000) / 1000;
  const r2 = (hash(`${s.name}|firm`) % 1000) / 1000;
  const firm = s.lore.ownedBusiness?.name ? s.lore.ownedBusiness.name : `${s.name.trim().split(/\s+/).slice(-1)[0]} Holdings`;
  return tier >= 6
    ? { value: Math.round(150_000_000 + r1 * 150_000_000), family: Math.round(250_000_000 + r2 * 250_000_000), firm }
    : { value: Math.round(4_000_000 + r1 * 10_000_000), family: Math.round(3_000_000 + r2 * 9_000_000), firm };
}

/** Why a project can't start yet, or null. */
export function projectLock(s: GameState, p: Project): string | null {
  const v = empireOf(s).venture;
  if (!v) return "found a company first";
  if (v.done.includes(p.id)) return "already done";
  const missing = p.needs.filter((n) => !v.done.includes(n));
  if (missing.length) return `needs ${missing.map((n) => projectDef(n)!.name).join(" and ")}`;
  const boost = v.cto ? 2 : 0;
  for (const [k, lvl] of Object.entries(p.skills) as [Skill, number][]) {
    if (skillOf(s, k) + boost < lvl) return `needs ${k} ${lvl}${v.cto ? " (your CTO adds 2)" : " (or hire a CTO)"}`;
  }
  return null;
}

export function projectChance(s: GameState, p: Project): number {
  const v = empireOf(s).venture;
  const margin = Object.entries(p.skills).reduce((m, [k, lvl]) => Math.min(m, skillOf(s, k as Skill) + (v?.cto ? 2 : 0) - (lvl as number)), 6);
  return Math.max(0.35, Math.min(0.95, 0.6 + margin * 0.1 + skillOf(s, "intelligence") * 0.02));
}

/**
 * `empire:buy:<ticker>:<dollars>`, `empire:sell:<ticker>:<dollars|all>`, `empire:property:<kind>`, `empire:sellprop:<id>`,
 * `empire:found:<name>`, `empire:cto`, `empire:project:<id>`, `empire:ipo`, `empire:sellstake`, `empire:suit`,
 * `empire:trust`, `empire:draw`, `empire:sellfamily`, `empire:give:<dollars>`.
 */
export function runEmpire(s: GameState, parts: string[], rng: () => number = Math.random): Res {
  const [, a, b, c] = parts;
  const e = empireOf(s);
  const put = (patch: Partial<EmpireState>) => { s.empire = { ...empireOf(s), ...patch }; };

  if (a === "buy") {
    const t = b as Ticker;
    if (!TICKER_IDS.includes(t)) return no("No such stock.");
    const dollars = Math.floor(num(c));
    if (dollars < 50) return no("The minimum trade is $50.");
    if (s.money < dollars) return no(`You need ${money(dollars)} in cash. Move money out of savings first.`);
    const fee = Math.max(5, dollars * TRADE_FEE);
    const shares = (dollars - fee) / e.prices[t];
    s.money -= dollars;
    const existing = e.holdings.find((h) => h.ticker === t);
    put({ holdings: existing ? e.holdings.map((h) => (h.ticker === t ? { ...h, shares: h.shares + shares, cost: h.cost + dollars } : h)) : [...e.holdings, { ticker: t, shares, cost: dollars }] });
    return ok(`You buy ${shares.toFixed(2)} shares of ${TICKERS[t].name} at ${money(e.prices[t])} each (${money(fee)} fee).`);
  }
  if (a === "sell") {
    const t = b as Ticker;
    const h = e.holdings.find((x) => x.ticker === t);
    if (!h) return no("You don't own any of that.");
    const all = holdingValue(e, h);
    const dollars = c === "all" ? all : Math.min(all, Math.floor(num(c)));
    if (dollars <= 0) return no("Sell how much?");
    const fraction = dollars / all;
    const fee = Math.max(5, dollars * TRADE_FEE);
    s.money += Math.max(0, dollars - fee);
    const left = h.shares * (1 - fraction);
    put({ holdings: fraction >= 0.999 ? e.holdings.filter((x) => x.ticker !== t) : e.holdings.map((x) => (x.ticker === t ? { ...x, shares: left, cost: x.cost * (1 - fraction) } : x)) });
    const gain = dollars - h.cost * fraction;
    return ok(`You sell ${money(dollars)} of ${TICKERS[t].name}. ${gain >= 0 ? `A gain of ${money(gain)}.` : `A loss of ${money(-gain)}.`}`);
  }
  if (a === "property") {
    const kind = b as PropertyKind;
    const def = PROPERTIES[kind];
    if (!def) return no("That isn't for sale.");
    const price = Math.round(def.price * (e.prices.HYX / TICKERS.HYX.start) ** 0.5);
    if (s.money < price) return no(`${def.name} costs ${money(price)} in cash.`);
    s.money -= price;
    put({ seq: e.seq + 1, properties: [...e.properties, { id: `prop${e.seq + 1}`, kind, paid: price, value: price, boughtDay: s.day, vacantUntil: 0 }] });
    return ok(`You sign for a ${def.name.toLowerCase()} for ${money(price)}. Tenants pay about ${money(price * def.yield)} a day after upkeep.`, 1, 2);
  }
  if (a === "sellprop") {
    const p = e.properties.find((x) => x.id === b);
    if (!p) return no("You don't own that.");
    const net = Math.round(p.value * 0.97);
    s.money += net;
    put({ properties: e.properties.filter((x) => x.id !== p.id) });
    return ok(`You sell the ${PROPERTIES[p.kind].name.toLowerCase()} for ${money(net)} after fees (you paid ${money(p.paid)}).`, 1, 2);
  }
  if (a === "found") {
    if (e.venture) return no(`You already run ${e.venture.name}.`);
    const name = parts.slice(2).join(":").trim().slice(0, 40);
    if (name.length < 3) return no("Give your company a name.");
    if (/hyper/i.test(name)) return no("Names containing “Hyper” are reserved for government-owned companies.");
    if (skillOf(s, "technology") < 2 && skillOf(s, "coding") < 2 && skillOf(s, "intelligence") < 3) return no("Investors want a founder who knows the work: technology 2, coding 2 or intelligence 3.");
    if (s.money < VENTURE_FOUNDING) return no(`Founding a tech company costs ${money(VENTURE_FOUNDING)}: lab space, equipment and lawyers.`);
    s.money -= VENTURE_FOUNDING;
    put({ venture: { name, foundedDay: s.day, profit: 0, done: [], active: null, stake: 1, public: false, mood: 1, invested: VENTURE_FOUNDING, cto: false, suit: 0 } });
    return ok(`${name} is born in a rented lab at the Tech Hub, with one desk, one soldering iron and you. Fund research projects to give it something to sell.`, 2, 6);
  }
  const v = e.venture;
  if (a === "cto") {
    if (!v) return no("Found a company first.");
    if (v.cto) { put({ venture: { ...v, cto: false } }); return ok("Your CTO leaves for a rival with a handshake and a non-compete."); }
    put({ venture: { ...v, cto: true } });
    return ok(`You hire a chief technology officer for ${money(CTO_WAGE)} a day. Projects that were beyond you are now within reach.`, 1, 2);
  }
  if (a === "project") {
    if (!v) return no("Found a company first.");
    const p = projectDef(b ?? "");
    if (!p) return no("No such project.");
    if (v.active) return no(`Your lab is busy with ${projectDef(v.active.id)!.name}.`);
    const lock = projectLock(s, p);
    if (lock) return no(`${p.name}: ${lock}.`);
    if (s.money < p.cost) return no(`${p.name} needs ${money(p.cost)} of funding in cash.`);
    s.money -= p.cost;
    const chance = projectChance(s, p);
    put({ venture: { ...v, active: { id: p.id, doneDay: s.day + p.days, chance }, invested: v.invested + p.cost } });
    return ok(`${v.name} starts work on the ${p.name}. Results in ${p.days} days. Odds of a breakthrough: ${Math.round(chance * 100)}%.`, 2, 6);
  }
  if (a === "ipo") {
    if (!v) return no("Found a company first.");
    if (v.public) return no(`${v.name} is already public.`);
    const val = ventureValuation(v);
    if (val < IPO_MIN) return no(`Banks won't take ${v.name} public until it's worth ${money(IPO_MIN)}. It's worth ${money(val)}.`);
    const raised = Math.round(val * IPO_SHARE * 0.93);
    s.money += raised;
    put({ venture: { ...v, public: true, stake: v.stake * (1 - IPO_SHARE) } });
    try {
      publishNewsArticle(s as never, { headline: `${v.name} rings the opening bell`, outletId: "market-ledger", category: "Business", summary: `${s.name}'s company floats at ${money(val)}.`, body: `${v.name}, founded by ${s.name}, sold ${Math.round(IPO_SHARE * 100)}% of its shares on its first day of trading, valuing the company at ${money(val)}.`, eventKey: `player-ipo-${s.name}`, verified: true });
    } catch { /* News is flavour. */ }
    return ok(`${v.name} goes public. You sell ${Math.round(IPO_SHARE * 100)}% of the company and ${money(raised)} lands in your account. You still own ${Math.round(v.stake * (1 - IPO_SHARE) * 100)}%.`, 3, 10);
  }
  if (a === "sellstake") {
    if (!v?.public) return no("Only a public company's shares can be sold on the market.");
    if (v.stake <= 0.2) return no("Sell more and you lose control of your own company.");
    const share = 0.05;
    const cash = Math.round(ventureValuation(v) * share * 0.97);
    s.money += cash;
    put({ venture: { ...v, stake: v.stake - share, mood: Math.max(0.6, v.mood - 0.03) } });
    return ok(`You sell 5% of ${v.name} for ${money(cash)}. The market notices the founder selling.`);
  }
  if (a === "suit") {
    if (!v || v.suit <= 0) return no("You haven't built a suit yet.");
    const kind = SUIT_KINDS[v.suit as 1 | 2 | 3];
    const have = s.inventory.find((i) => i.gear === kind);
    const proj = projectDef(`suit${v.suit}`)!;
    const cost = Math.round(proj.cost * (have ? 0.03 : 0.12));
    if (s.money < cost) return no(`${have ? "Repairs" : "A replacement"} cost${have ? "" : "s"} ${money(cost)}.`);
    s.money -= cost;
    if (have) s.inventory = s.inventory.map((i) => (i.id === have.id ? { ...i, condition: 100 } : i));
    else s.inventory = [...s.inventory, { ...makeGear(kind, s), resaleValue: 0 }];
    return ok(have ? `Your lab rebuilds the Mark ${v.suit} overnight. Good as new.` : `Your lab builds a new Mark ${v.suit} from the plans.`, 2, 4);
  }
  if (a === "trust") {
    if (e.trust.claimed) return no("You've already come into your inheritance.");
    const offer = trustOffer(s);
    if (!offer) return no("Your family doesn't have a fortune to leave you. You'll have to make your own.");
    if (ageOf(s) < 21) return no("The trust vests when you turn 21.");
    put({ trust: { claimed: true, value: offer.value, family: offer.family, firm: offer.firm, lastDrawMonth: -1 } });
    return ok(`The family lawyer slides a folder across the desk. A trust worth ${money(offer.value)}, and shares in ${offer.firm} worth ${money(offer.family)}. "Your parents wanted you to have the means to do something that matters," she says.`, 2, 2);
  }
  if (a === "draw") {
    if (!e.trust.claimed) return no("You don't have a trust to draw on.");
    const month = Math.floor((s.day - 1) / DAYS_PER_MONTH);
    if (e.trust.lastDrawMonth === month) return no("The trustees release money once a month.");
    const amount = Math.round(e.trust.value * 0.05);
    if (amount <= 0) return no("The trust is empty.");
    s.money += amount;
    put({ trust: { ...e.trust, value: e.trust.value - amount, lastDrawMonth: month } });
    return ok(`The trustees release ${money(amount)}, a twentieth of the trust, into your account.`);
  }
  if (a === "sellfamily") {
    if (!e.trust.claimed || e.trust.family <= 0) return no("You don't hold any family shares.");
    const amount = Math.round(e.trust.family * 0.1);
    s.money += Math.round(amount * 0.97);
    put({ trust: { ...e.trust, family: e.trust.family - amount } });
    return ok(`You sell a tenth of your ${e.trust.firm} shares for ${money(amount * 0.97)}. The board is not pleased.`);
  }
  if (a === "give") {
    const amount = Math.floor(num(b));
    if (amount < 1000) return no("Charities take gifts of $1,000 or more here.");
    if (s.money < amount) return no(`You need ${money(amount)} in cash.`);
    s.money -= amount;
    const rep = Math.min(12, Math.max(1, Math.round(Math.log10(amount) * 3 - 8)));
    s.reputation = Math.min(100, s.reputation + rep);
    s.happiness = Math.min(100, s.happiness + Math.min(10, rep));
    put({ given: e.given + amount });
    if (amount >= 1_000_000) {
      try { publishNewsArticle(s as never, { headline: `${s.name} gives ${money(amount)} to the city`, outletId: "hyperton-daily", category: "Other", summary: "A record gift.", body: `${s.name} has donated ${money(amount)} to Hyperton charities: shelters, clinics and after-school clubs. "It's not about me," ${s.name} said, in front of a lot of cameras.`, eventKey: `player-gift-${s.name}-${s.day}`, verified: true }); } catch { /* News is flavour. */ }
    }
    return ok(`You give ${money(amount)} to the city's charities. Reputation +${rep}.`, 1, 1);
  }
  return no("Nothing happens.");
}

// ---------------------------------------------------------------------------------------------------------------
// Daily tick.
// ---------------------------------------------------------------------------------------------------------------

function gauss(rng: () => number): number {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const MILESTONES = [1_000_000, 10_000_000, 100_000_000, 1_000_000_000];

export function tickEmpire(s: GameState, logs: string[], totalWorth: () => number, rng: () => number = Math.random): void {
  const e = empireOf(s);
  // Markets move.
  const crash = e.holdings.length + e.properties.length > 0 || e.venture?.public || e.trust.claimed ? s.day - e.lastCrashDay >= 160 && rng() < 0.004 : false; // A real crash is rare: once every few years.
  const hit = crash ? 0.75 + rng() * 0.15 : 1;
  const prices = { ...e.prices };
  const history = { ...e.history };
  for (const t of TICKER_IDS) {
    const d = TICKERS[t];
    let p = prices[t] * Math.exp(d.drift - (d.vol * d.vol) / 2 + d.vol * gauss(rng));
    if (crash) p *= d.equity ? hit : 1.02;
    prices[t] = Math.max(0.5, Math.round(p * 100) / 100);
    history[t] = [...history[t], prices[t]].slice(-20);
  }
  if (crash) logs.push(`Market crash! Stocks fall ${Math.round((1 - hit) * 100)}% in a single day. City bonds rise as everyone runs for safety.`);
  const market = prices.HYX / e.prices.HYX;

  // Property: rent and value.
  let income = 0;
  const properties = e.properties.map((p) => {
    const def = PROPERTIES[p.kind];
    let value = p.value * Math.exp(0.0005 + 0.004 * gauss(rng)) * (crash ? 0.92 : 1);
    let vacantUntil = p.vacantUntil;
    if (s.day >= vacantUntil && rng() < 0.01) { vacantUntil = s.day + 5; logs.push(`A tenant moves out of your ${def.name.toLowerCase()}. It'll be empty for a few days.`); }
    if (s.day >= vacantUntil) income += Math.round(p.value * def.yield);
    value = Math.round(value);
    return { ...p, value, vacantUntil };
  });

  // Your company.
  let venture = e.venture;
  if (venture) {
    let v = { ...venture, mood: Math.max(0.6, Math.min(1.6, venture.mood * (market ** 1.4) * Math.exp(0.012 * gauss(rng)) + (1 - venture.mood) * 0.01)) };
    if (v.active && s.day >= v.active.doneDay) {
      const p = projectDef(v.active.id)!;
      if (rng() < v.active.chance) {
        v = { ...v, done: [...v.done, p.id], profit: v.profit + p.profit, active: null, mood: Math.min(1.6, v.mood + 0.05) };
        if (p.reputation) s.reputation = Math.min(100, s.reputation + p.reputation);
        let extra = "";
        if (p.suit) {
          const old = new Set(Object.values(SUIT_KINDS));
          s.inventory = [...s.inventory.filter((i) => !old.has(i.gear as GearKind)), { ...makeGear(SUIT_KINDS[p.suit], s), resaleValue: 0 }];
          v = { ...v, suit: p.suit };
          extra = p.suit === 1 ? " The suit stands in the corner of your lab, waiting. With it on, you can answer the police scanner." : ` It replaces the Mark ${p.suit - 1}.`;
        }
        const msg = `Breakthrough at ${v.name}: the ${p.name} works.${p.profit ? ` Profits rise by ${money(p.profit)} a day.` : ""}${extra}`;
        logs.push(msg);
        pushNotice(s, { kind: "report", tone: "good", title: `${p.name} complete`, body: msg });
      } else {
        v = { ...v, active: null };
        logs.push(`The ${p.name} fails its final test at ${v.name}. The money's gone, but the team learned a lot. You can try again.`);
      }
    }
    const share = Math.round(v.profit * v.stake);
    income += share;
    if (v.cto) income -= CTO_WAGE;
    venture = v;
  }

  // The trust grows.
  let trust = e.trust;
  if (trust.claimed) trust = { ...trust, value: Math.round(trust.value * Math.exp(0.0011 + 0.006 * gauss(rng)) * (crash ? 0.93 : 1)), family: Math.round(trust.family * Math.exp(0.0012 + 0.012 * gauss(rng)) * (crash ? hit : 1)) };

  // Staff, security and accountants: being rich costs money.
  const empireWorth = portfolioValue({ ...e, prices }) + properties.reduce((x, p) => x + p.value, 0) + ventureStakeValue(venture) + (trust.claimed ? trust.value + trust.family : 0);
  const upkeep = empireWorth >= 10_000_000 ? Math.round(empireWorth * 0.00002) : 0;
  income -= upkeep;
  s.money += income;
  // Bills the account can't cover come out of savings rather than sending you into the red.
  if (s.money < 0 && s.savings > 0) { const move = Math.min(s.savings, -s.money); s.savings -= move; s.money += move; }
  if (income !== 0 && (e.properties.length || venture)) logs.push(`Your holdings ${income >= 0 ? "paid you" : "cost you"} ${money(Math.abs(income))} today${upkeep ? ` (after ${money(upkeep)} for staff and security)` : ""}.`);

  s.empire = { ...e, prices, history, properties, venture, trust, lastCrashDay: crash ? s.day : e.lastCrashDay, lastIncome: income };

  // Audits: rich with a criminal record, or rich with a criminal reputation.
  const cr = s.crime;
  const worth = totalWorth();
  if (cr && (cr.convictions > 0 || cr.rep >= 20) && worth >= 1_000_000 && s.day - e.lastAuditDay >= 60 && rng() < 0.03) {
    const clean = (s.skills.business?.level ?? 0) >= 4;
    const fine = Math.round(Math.max(0, s.money + s.savings) * (clean ? 0.02 : 0.05));
    s.money -= fine;
    s.empire = { ...empireOf(s), lastAuditDay: s.day };
    logs.push(`The city tax office audits you: a lot of money, and a record that makes them curious. ${clean ? "Your books are spotless, mostly." : "Your books are a mess."} You settle for ${money(fine)}.`);
  }

  // The rich list.
  const hitNow = MILESTONES.filter((m) => worth >= m && !empireOf(s).milestones.includes(m));
  if (hitNow.length) {
    const top = hitNow[hitNow.length - 1];
    s.empire = { ...empireOf(s), milestones: [...empireOf(s).milestones, ...hitNow] };
    const label = top >= 1e9 ? "a billionaire" : top >= 1e8 ? "worth $100 million" : top >= 1e7 ? "worth $10 million" : "a millionaire";
    logs.push(`You are now ${label}. Net worth: ${money(worth)}.`);
    pushNotice(s, { kind: "report", tone: "good", title: top >= 1e9 ? "Billionaire" : "Rich list", body: `You are now ${label}.` });
    if (top >= 1e7) {
      try { publishNewsArticle(s as never, { headline: top >= 1e9 ? `${s.name} becomes Hyperton's newest billionaire` : `${s.name} joins the Hyperton rich list`, outletId: "market-ledger", category: "Business", summary: `Net worth: ${money(worth)}.`, body: `${s.name}, ${ageOf(s)}, is now ${label}, according to the Market Ledger's rich list. ${empireOf(s).venture ? `Most of it comes from ${empireOf(s).venture!.name}.` : empireOf(s).trust.claimed ? "Much of it is old family money." : "Friends say the money hasn't changed them. Much."}`, eventKey: `player-rich-${s.name}-${top}`, verified: true }); } catch { /* News is flavour. */ }
    }
  }
}

/** For the UI: a year of history in days. */
export const YEAR_DAYS = DAYS_PER_YEAR;
