import { DAYS_PER_MONTH } from "./hypertonCalendar";

export type BusinessCategory = "Food & Hospitality" | "Retail" | "Technology" | "Services" | "Property";
export type PremisesClass = "Low Class" | "Mid Class" | "Fancy";
export type PremisesDeal = "rent" | "buy";
export type BusinessStatus = "setup" | "operating" | "closed";
export interface BusinessSupplier { id: string; name: string; unitPrice: number; quality: number; reputation: number; }
export interface BusinessDayReport { day: number; demand: number; sold: number; revenue: number; costs: number; profit: number; note: string; }
export interface OwnedBusiness {
  id: string; name: string; category: BusinessCategory; businessType: string; locationClass: PremisesClass;
  premisesDeal: PremisesDeal; premisesName: string; setupCost: number; startedDay: number;
  product: string; supplier: BusinessSupplier | null; status: BusinessStatus;
  /** Operating fields. All optional so older saves keep loading; use normalizeBusiness() to read them. */
  stock?: number; price?: number; staff?: number; cash?: number; level?: number; reputation?: number;
  campaignDays?: number; distressDays?: number; totalRevenue?: number; totalProfit?: number;
  lastTickDay?: number; ledger?: BusinessDayReport[];
  /** Reorders stock each night from company cash. */
  autoRestock?: boolean;
  /** Economy version the supplier prices were generated with. */
  econ?: number;
  /** Police seal (helpers/karma): no trading until this day. */
  sealedUntil?: number;
}
export type ManagedBusiness = Required<OwnedBusiness>;

export const BUSINESS_CATEGORIES: { name: BusinessCategory; examples: string[]; products: string[] }[] = [
  { name: "Food & Hospitality", examples: ["Restaurant", "Cafe", "Bakery", "Food shop", "Hotel"], products: ["Bread", "Pastries", "Coffee", "Meals", "Soft drinks"] },
  { name: "Retail", examples: ["Clothing store", "Supermarket", "Electronics shop", "Furniture store", "Beauty store"], products: ["Clothing", "Groceries", "Electronics", "Furniture", "Beauty products"] },
  { name: "Technology", examples: ["Software company", "Electronics manufacturer", "Computer store", "Game studio"], products: ["Software licences", "Computer accessories", "Electronics", "Games"] },
  { name: "Services", examples: ["Cleaning company", "Security company", "Logistics company", "Marketing agency", "Repair company"], products: ["Cleaning supplies", "Security equipment", "Packaging materials", "Office supplies", "Spare parts"] },
  { name: "Property", examples: ["Real estate agency", "Property management company", "Property development firm"], products: ["Property listings", "Maintenance materials", "Building materials"] },
];
const CATEGORY_NAMES: string[] = BUSINESS_CATEGORIES.map((c) => c.name);
export const CATEGORY_META: Record<BusinessCategory, { emoji: string; blurb: string }> = {
  "Food & Hospitality": { emoji: "🍽️", blurb: "Feed the city. Steady foot traffic, thin margins." },
  Retail: { emoji: "🛍️", blurb: "Stock shelves and sell to walk-in customers." },
  Technology: { emoji: "💻", blurb: "Build software and gadgets. High setup, high ceiling." },
  Services: { emoji: "🧰", blurb: "Sell expertise and labour to other businesses." },
  Property: { emoji: "🏘️", blurb: "Buy, manage and develop real estate." },
};
export const PREMISES_META: Record<PremisesClass, { emoji: string; blurb: string }> = {
  "Low Class": { emoji: "🏚️", blurb: "Affordable neighbourhood. Quiet, loyal locals." },
  "Mid Class": { emoji: "🏬", blurb: "Busy commercial district with steady footfall." },
  Fancy: { emoji: "🏙️", blurb: "Premium high-traffic district. Big spenders." },
};
/** Returns an error message, or null when the name is acceptable. */
export function validateCompanyName(name: string, existingNames: string[]): string | null {
  const clean = name.trim();
  if (clean.length < 3) return "Company names need at least 3 characters.";
  if (/hyper/i.test(clean)) return "Names containing “Hyper” are reserved for government-owned companies. Choose another name.";
  if (existingNames.some((n) => n.trim().toLowerCase() === clean.toLowerCase())) return "You already own a company with that name.";
  return null;
}

const PREMISES: Record<PremisesClass, { rent: number; buy: number; label: string }> = {
  "Low Class": { rent: 250, buy: 4200, label: "Neighbourhood unit" },
  "Mid Class": { rent: 650, buy: 10500, label: "Commercial storefront" },
  Fancy: { rent: 1500, buy: 28000, label: "Premium commercial space" },
};
const TYPE_SETUP: Record<string, number> = {
  Restaurant: 900, Cafe: 650, Bakery: 700, "Food shop": 450, Hotel: 5000,
  "Clothing store": 650, Supermarket: 1400, "Electronics shop": 1000, "Furniture store": 1200, "Beauty store": 550,
  "Software company": 900, "Electronics manufacturer": 3500, "Computer store": 1000, "Game studio": 1200,
  "Cleaning company": 400, "Security company": 900, "Logistics company": 1400, "Marketing agency": 500, "Repair company": 650,
  "Real estate agency": 900, "Property management company": 1200, "Property development firm": 4500,
};

/** Products that suit each kind of business. Selling one of these draws more customers. */
export const PRODUCT_FIT: Record<string, string[]> = {
  Restaurant: ["Meals", "Soft drinks"], Cafe: ["Coffee", "Pastries"], Bakery: ["Bread", "Pastries"], "Food shop": ["Meals", "Bread", "Soft drinks"], Hotel: ["Meals", "Coffee"],
  "Clothing store": ["Clothing"], Supermarket: ["Groceries"], "Electronics shop": ["Electronics"], "Furniture store": ["Furniture"], "Beauty store": ["Beauty products"],
  "Software company": ["Software licences"], "Electronics manufacturer": ["Electronics"], "Computer store": ["Computer accessories", "Electronics"], "Game studio": ["Games"],
  "Cleaning company": ["Cleaning supplies"], "Security company": ["Security equipment"], "Logistics company": ["Packaging materials"], "Marketing agency": ["Office supplies"], "Repair company": ["Spare parts"],
  "Real estate agency": ["Property listings"], "Property management company": ["Maintenance materials"], "Property development firm": ["Building materials"],
};
export const isGoodFit = (businessType: string, product: string) => (PRODUCT_FIT[businessType] || []).includes(product);
/** Average cost of one sale (a basket, a booking, a contract) from a mid-range supplier in a Low Class district. */
const TYPE_TICKET: Record<string, number> = {
  Restaurant: 14, Cafe: 14, Bakery: 14, "Food shop": 13, Hotel: 23,
  "Clothing store": 15, Supermarket: 17, "Electronics shop": 16, "Furniture store": 17, "Beauty store": 15,
  "Software company": 17, "Electronics manufacturer": 26, "Computer store": 18, "Game studio": 18,
  "Cleaning company": 14, "Security company": 16, "Logistics company": 17, "Marketing agency": 15, "Repair company": 15,
  "Real estate agency": 23, "Property management company": 24, "Property development firm": 45,
};
/** Customers in richer districts spend more on each sale. */
const CLASS_SPEND: Record<PremisesClass, number> = { "Low Class": 1, "Mid Class": 1.3, Fancy: 1.75 };
const SUPPLIER_PROFILES = [{ price: 0.8, quality: 58, reputation: 62 }, { price: 1, quality: 76, reputation: 79 }, { price: 1.25, quality: 94, reputation: 91 }];
export const ECON_VERSION = 2;
const typeForProduct = (product: string) => Object.keys(PRODUCT_FIT).find((t) => PRODUCT_FIT[t].includes(product)) || "";
/** Unit cost from the mid-range supplier. Off-brief products cost a little more to source. */
export function baseUnitCost(businessType: string, product: string, locationClass: PremisesClass = "Low Class") {
  const type = TYPE_TICKET[businessType] ? businessType : typeForProduct(product);
  const ticket = TYPE_TICKET[type] || 15;
  return Math.max(2, Math.round(ticket * CLASS_SPEND[locationClass] * (isGoodFit(type, product) ? 1 : 1.1)));
}

/* ---------- Tuning constants (shared with the UI so numbers never drift) ---------- */
export const MAX_BUSINESSES = 5;
export const MAX_LEVEL = 3;
export const STARTER_STOCK = 20;
export const TARGET_MARKUP = 1.8;
export const WAGE = 55;
export const HIRE_COST = 150;
export const CAMPAIGN_COST = 120;
export const CAMPAIGN_DAYS = 3;
const LOCATION_FOOTFALL: Record<PremisesClass, number> = { "Low Class": 6, "Mid Class": 11, Fancy: 18 };
const CATEGORY_DEMAND: Record<BusinessCategory, number> = { "Food & Hospitality": 1.15, Retail: 1, Technology: 0.75, Services: 0.85, Property: 0.5 };

const clampN = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export const stockCapacity = (level: number) => 120 * Math.max(1, level);
export const maxStaff = (level: number) => 2 + 2 * Math.max(1, level);
/** Customers one day of trading can serve. Staff and upgrades raise it. */
export const dailyCapacity = (staff: number, level: number) => Math.round((1 + staff) * 6 * (1 + 0.25 * (Math.max(1, level) - 1)));
export const suggestedPrice = (b: { supplier: BusinessSupplier | null }) => Math.max(1, Math.round((b.supplier?.unitPrice ?? 10) * TARGET_MARKUP));
export const priceRatio = (b: { supplier: BusinessSupplier | null; price: number }) => b.price / suggestedPrice(b);
/** What the premises cost upfront: two months of rent, or the purchase price. */
export const premisesOutlay = (b: { locationClass: PremisesClass; premisesDeal: PremisesDeal }) => b.premisesDeal === "buy" ? PREMISES[b.locationClass].buy : PREMISES[b.locationClass].rent * 2;
/** The fit-out part of the setup cost (everything except the premises). */
export const fitOutCost = (b: { setupCost: number; locationClass: PremisesClass; premisesDeal: PremisesDeal }) => Math.max(300, b.setupCost - premisesOutlay(b));
export const upgradeCost = (b: { setupCost: number; level: number; locationClass: PremisesClass; premisesDeal: PremisesDeal }) => Math.round(fitOutCost(b) * 0.8 * Math.max(1, b.level));
/** Owned premises keep most of their value; a rented fit-out sells for scrap. Stock sells at half cost; company cash (or debt) comes with it. */
export function sellBreakdown(b: ManagedBusiness) {
  const property = b.premisesDeal === "buy" ? Math.round(PREMISES[b.locationClass].buy * 0.85) : 0;
  const fitOut = Math.round(fitOutCost(b) * 0.3 * (1 + 0.5 * (b.level - 1)));
  const stock = Math.round(b.stock * (b.supplier?.unitPrice ?? 0) * 0.5);
  return { property, fitOut, stock, cash: b.cash, total: Math.max(0, property + fitOut + stock + b.cash) };
}
export const sellValue = (b: ManagedBusiness) => sellBreakdown(b).total;
export function dailyFixedCosts(b: { locationClass: PremisesClass; premisesDeal: PremisesDeal; staff: number }) {
  const p = PREMISES[b.locationClass];
  const upkeep = b.premisesDeal === "rent" ? Math.round(p.rent / DAYS_PER_MONTH) : Math.round(p.buy / 1500);
  const wages = b.staff * WAGE;
  return { upkeep, wages, total: upkeep + wages };
}
/** Company names containing "Hyper" are government-owned in Hyperton and cannot be registered by players. */
export const isRestrictedCompanyName = (name: string) => /hyper/i.test(name);
export function priceLabel(ratio: number): { text: string; tone: "good" | "ok" | "warn" | "bad" } {
  if (ratio < 0.85) return { text: "Bargain · crowds, thin margin", tone: "good" };
  if (ratio <= 1.15) return { text: "Fair market price", tone: "ok" };
  if (ratio <= 1.5) return { text: "Premium · fewer customers", tone: "warn" };
  return { text: "Overpriced · customers walk", tone: "bad" };
}

export function calculateBusinessSetupCost(type: string, locationClass: PremisesClass, deal: PremisesDeal) {
  const premises = PREMISES[locationClass];
  const premisesCost = deal === "rent" ? premises.rent * 2 : premises.buy;
  const setup = TYPE_SETUP[type] || 500;
  const registration = 150;
  const furnishing = locationClass === "Low Class" ? 180 : locationClass === "Mid Class" ? 450 : 1100;
  return { premisesCost, setup, registration, furnishing, total: premisesCost + setup + registration + furnishing, premisesName: premises.label };
}
export function generateBusinessSuppliers(product: string, businessId: string, businessType = "", locationClass: PremisesClass = "Low Class"): BusinessSupplier[] {
  const base = baseUnitCost(businessType, product, locationClass);
  const names = ["Northstar Wholesale", "Meridian Supply Co.", "Pioneer Distributors"];
  return SUPPLIER_PROFILES.map((profile, i) => ({
    id: `${businessId}-supplier-${i + 1}`, name: names[i], unitPrice: Math.max(1, Math.round(base * profile.price)),
    quality: profile.quality, reputation: profile.reputation,
  }));
}

/** Fill every operating field with a safe value. Legacy operating companies get a starter stock so they don't start broke. */
export function normalizeBusiness(b: OwnedBusiness): ManagedBusiness {
  const unit = b.supplier?.unitPrice ?? 10;
  const level = clampN(Math.floor(num(b.level, 1)), 1, MAX_LEVEL);
  return {
    ...b,
    supplier: b.supplier ?? null,
    stock: clampN(Math.floor(num(b.stock, b.status === "operating" ? STARTER_STOCK : 0)), 0, stockCapacity(level)),
    price: clampN(Math.round(num(b.price, unit * TARGET_MARKUP)), 1, Math.max(10, Math.round(unit * TARGET_MARKUP * 3))),
    staff: clampN(Math.floor(num(b.staff, 0)), 0, maxStaff(level)),
    cash: Math.round(num(b.cash, 0)),
    level,
    reputation: clampN(num(b.reputation, b.supplier ? 35 + Math.round(b.supplier.reputation * 0.2) : 40), 0, 100),
    campaignDays: Math.max(0, Math.floor(num(b.campaignDays, 0))),
    distressDays: Math.max(0, Math.floor(num(b.distressDays, 0))),
    totalRevenue: Math.max(0, num(b.totalRevenue, 0)),
    totalProfit: num(b.totalProfit, 0),
    lastTickDay: Math.floor(num(b.lastTickDay, b.startedDay)),
    ledger: Array.isArray(b.ledger) ? b.ledger.filter((r) => r && Number.isFinite(r.day) && Number.isFinite(r.profit)).slice(-14) : [],
    autoRestock: b.autoRestock === true,
    econ: num(b.econ, ECON_VERSION),
    sealedUntil: Math.max(0, Math.floor(num(b.sealedUntil, 0))),
  };
}

/** Validate one saved company. Returns null when it is too broken to keep. */
export function sanitizeBusiness(raw: any): OwnedBusiness | null {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || typeof raw.name !== "string" || typeof raw.businessType !== "string") return null;
  if (!CATEGORY_NAMES.includes(raw.category)) return null;
  const locationClass: PremisesClass = raw.locationClass === "Mid Class" || raw.locationClass === "Fancy" ? raw.locationClass : "Low Class";
  const sup = raw.supplier;
  const supplier: BusinessSupplier | null = sup && typeof sup === "object" && typeof sup.name === "string" && Number.isFinite(sup.unitPrice)
    ? { id: String(sup.id || ""), name: sup.name.slice(0, 40), unitPrice: Math.max(1, Math.round(sup.unitPrice)), quality: clampN(num(sup.quality, 60), 0, 100), reputation: clampN(num(sup.reputation, 60), 0, 100) }
    : null;
  const status: BusinessStatus = raw.status === "closed" ? "closed" : raw.status === "operating" && supplier ? "operating" : "setup";
  let price = raw.price;
  // Saves from before economy v2 priced goods by the length of the product's name. Re-quote the supplier and keep the player's markup.
  if (supplier && num(raw.econ, 1) < ECON_VERSION) {
    const tier = clampN(Number(String(supplier.id).match(/supplier-(\d)$/)?.[1] || 2) - 1, 0, 2);
    const fresh = generateBusinessSuppliers(typeof raw.product === "string" ? raw.product : "", raw.id, raw.businessType, locationClass)[tier];
    if (Number.isFinite(price)) price = Math.max(1, Math.round(price * fresh.unitPrice / supplier.unitPrice));
    supplier.unitPrice = fresh.unitPrice;
  }
  return normalizeBusiness({
    ...raw,
    price,
    econ: ECON_VERSION,
    name: raw.name.slice(0, 40),
    category: raw.category,
    locationClass,
    premisesDeal: raw.premisesDeal === "buy" ? "buy" : "rent",
    premisesName: typeof raw.premisesName === "string" ? raw.premisesName : PREMISES[locationClass].label,
    setupCost: Math.max(0, num(raw.setupCost, 0)),
    startedDay: Math.max(1, Math.floor(num(raw.startedDay, 1))),
    product: typeof raw.product === "string" ? raw.product : "",
    supplier,
    status,
  });
}
export const sanitizeBusinesses = (list: unknown): OwnedBusiness[] =>
  (Array.isArray(list) ? list : []).map(sanitizeBusiness).filter((b): b is OwnedBusiness => !!b).slice(0, 20);

/** Turn a setup-stage company into a trading one. Trading begins on the next day rollover. */
export function activateBusiness(b: OwnedBusiness, supplier: BusinessSupplier, day: number): ManagedBusiness {
  const base = normalizeBusiness({ ...b, supplier });
  return { ...base, supplier, status: "operating", stock: STARTER_STOCK, price: suggestedPrice({ supplier }), cash: 0, reputation: 35 + Math.round(supplier.reputation * 0.2), lastTickDay: day, ledger: [], econ: ECON_VERSION };
}

/* ---------- Daily simulation ---------- */
export function expectedDemand(b: ManagedBusiness, skillLevel = 0, rng: () => number = () => 0.5): number {
  const base = LOCATION_FOOTFALL[b.locationClass] * CATEGORY_DEMAND[b.category];
  const priceF = clampN(1.9 - 0.9 * priceRatio(b), 0.1, 1.6);
  const repF = 0.7 + (b.reputation / 100) * 0.7;
  const qualF = 0.85 + ((b.supplier?.quality ?? 60) / 100) * 0.3;
  const campF = b.campaignDays > 0 ? 1.3 : 1;
  const levelF = 1 + 0.25 * (b.level - 1);
  const fitF = isGoodFit(b.businessType, b.product) ? 1.15 : 0.8;
  const skillF = 1 + Math.max(0, skillLevel) * 0.03;
  const noise = 0.85 + rng() * 0.3;
  return Math.max(0, Math.round(base * priceF * repF * qualF * campF * levelF * fitF * skillF * noise));
}

export interface BusinessTickResult { businesses: OwnedBusiness[]; logs: string[]; profit: number; }
/** Runs one trading day for every operating company. `reportDay` is the day that just ended. */
export function tickBusinesses(list: OwnedBusiness[], reportDay: number, skillLevel = 0, rng: () => number = Math.random): BusinessTickResult {
  const logs: string[] = [];
  let profitTotal = 0;
  const businesses = list.map((raw) => {
    if (raw.status !== "operating") return raw;
    const b = normalizeBusiness(raw);
    if (b.lastTickDay >= reportDay) return raw;
    if (b.sealedUntil > reportDay) {
      logs.push(`${b.name} is sealed by the police until day ${b.sealedUntil}. No trading today.`);
      return { ...b, lastTickDay: reportDay };
    }
    const unit = b.supplier?.unitPrice ?? 0;
    const demand = expectedDemand(b, skillLevel, rng);
    const capacity = dailyCapacity(b.staff, b.level);
    const sold = Math.min(demand, capacity, b.stock);
    const revenue = sold * b.price;
    const fixed = dailyFixedCosts(b).total;
    const profit = revenue - sold * unit - fixed;
    let reputation = b.reputation;
    let note = "A steady day.";
    if (demand > b.stock && b.stock - sold <= 0) { reputation -= 2; note = `Ran out of stock — about ${demand - sold} sales lost.`; }
    else if (demand > capacity) { reputation -= 0.5; note = "Queues out the door — more staff would help."; }
    else if (sold >= demand && demand > 0) { reputation += 0.4; note = "Every customer was served."; }
    if (priceRatio(b) <= 1.1 && sold > 0) reputation += 0.2;
    let cash = b.cash + revenue - fixed;
    const distressDays = cash < 0 ? b.distressDays + 1 : 0;
    const closed = distressDays >= 5;
    let stock = b.stock - sold;
    if (b.autoRestock && !closed && unit > 0) {
      const target = Math.min(stockCapacity(b.level), Math.max(STARTER_STOCK, 4 * capacity));
      const want = Math.max(0, target - stock);
      const qty = Math.min(want, Math.floor(Math.max(0, cash) / unit));
      if (qty > 0) { stock += qty; cash -= qty * unit; note += ` Reordered ${qty} units.`; }
      if (qty < want) note += " Not enough company cash to reorder fully.";
    }
    if (closed) logs.push(`${b.name} has closed after five days of unpaid bills. You can sell off what remains.`);
    else if (cash < 0) logs.push(`${b.name} is overdrawn by $${Math.abs(Math.round(cash)).toLocaleString()}. Deposit money or it will close in ${5 - distressDays} day${5 - distressDays === 1 ? "" : "s"}.`);
    const report: BusinessDayReport = { day: reportDay, demand, sold, revenue, costs: sold * unit + fixed, profit, note };
    logs.push(`${b.name}: sold ${sold}, revenue $${revenue.toLocaleString()}, profit ${profit < 0 ? "−" : ""}$${Math.abs(profit).toLocaleString()}. ${note}`);
    profitTotal += profit;
    return {
      ...b, stock, cash: Math.round(cash), reputation: clampN(reputation, 0, 100),
      campaignDays: Math.max(0, b.campaignDays - 1), distressDays, status: (closed ? "closed" : "operating") as BusinessStatus,
      totalRevenue: b.totalRevenue + revenue, totalProfit: b.totalProfit + profit, lastTickDay: reportDay,
      ledger: [...b.ledger, report].slice(-14),
    };
  });
  return { businesses, logs, profit: profitTotal };
}

/* ---------- Player actions ---------- */
export type BusinessAction =
  | { type: "restock"; qty: number } | { type: "hire" } | { type: "fire" } | { type: "campaign" } | { type: "upgrade" }
  | { type: "withdraw" } | { type: "deposit"; amount: number } | { type: "price"; price: number }
  | { type: "supplier"; supplier: BusinessSupplier } | { type: "autorestock"; on: boolean } | { type: "sell" };
export interface BusinessActionResult { ok: boolean; money: number; business: OwnedBusiness | null; message: string; }

/** Spend from the company's cash first, then the owner's wallet. */
export function payForBusiness(money: number, cash: number, amount: number): { ok: boolean; money: number; cash: number } {
  const usableCash = Math.max(0, cash);
  if (usableCash + money < amount) return { ok: false, money, cash };
  const fromCash = Math.min(usableCash, amount);
  return { ok: true, money: money - (amount - fromCash), cash: cash - fromCash };
}

export function applyBusinessAction(money: number, raw: OwnedBusiness, action: BusinessAction): BusinessActionResult {
  const b = normalizeBusiness(raw);
  const fail = (message: string): BusinessActionResult => ({ ok: false, money, business: raw, message });
  const done = (next: ManagedBusiness, nextMoney: number, message: string): BusinessActionResult => ({ ok: true, money: nextMoney, business: next, message });
  const usd = (n: number) => `$${Math.round(n).toLocaleString()}`;
  if (b.status === "closed" && action.type !== "sell") return fail("This company has closed. You can only sell off what remains.");
  switch (action.type) {
    case "restock": {
      if (!b.supplier) return fail("Choose a supplier first.");
      const qty = Math.min(Math.max(0, Math.floor(action.qty)), stockCapacity(b.level) - b.stock);
      if (qty <= 0) return fail("Storage is full.");
      const cost = qty * b.supplier.unitPrice;
      const paid = payForBusiness(money, b.cash, cost);
      if (!paid.ok) return fail(`Ordering ${qty} units costs ${usd(cost)}. You don't have enough money.`);
      return done({ ...b, cash: paid.cash, stock: b.stock + qty }, paid.money, `${b.name} ordered ${qty} units of ${b.product} from ${b.supplier.name} for ${usd(cost)}.`);
    }
    case "hire": {
      if (b.staff >= maxStaff(b.level)) return fail(`Your premises only fit ${maxStaff(b.level)} staff. Upgrade to hire more.`);
      const paid = payForBusiness(money, b.cash, HIRE_COST);
      if (!paid.ok) return fail(`Hiring costs ${usd(HIRE_COST)}. You don't have enough money.`);
      return done({ ...b, cash: paid.cash, staff: b.staff + 1 }, paid.money, `${b.name} hired a new team member for ${usd(HIRE_COST)} (${usd(WAGE)} a day).`);
    }
    case "fire":
      if (b.staff <= 0) return fail("There is nobody to let go.");
      return done({ ...b, staff: b.staff - 1 }, money, `${b.name} let a team member go.`);
    case "campaign": {
      if (b.campaignDays > 0) return fail("A marketing campaign is already running.");
      const paid = payForBusiness(money, b.cash, CAMPAIGN_COST);
      if (!paid.ok) return fail(`A campaign costs ${usd(CAMPAIGN_COST)}. You don't have enough money.`);
      return done({ ...b, cash: paid.cash, campaignDays: CAMPAIGN_DAYS }, paid.money, `${b.name} launched a ${CAMPAIGN_DAYS}-day marketing campaign.`);
    }
    case "upgrade": {
      if (b.level >= MAX_LEVEL) return fail("This company is already fully upgraded.");
      const cost = upgradeCost(b);
      const paid = payForBusiness(money, b.cash, cost);
      if (!paid.ok) return fail(`The upgrade costs ${usd(cost)}. You don't have enough money.`);
      return done({ ...b, cash: paid.cash, level: b.level + 1 }, paid.money, `${b.name} upgraded to level ${b.level + 1} for ${usd(cost)}: more storage, staff room and customers.`);
    }
    case "withdraw":
      if (b.cash <= 0) return fail("The company has no cash to withdraw.");
      return done({ ...b, cash: 0 }, money + b.cash, `You withdrew ${usd(b.cash)} from ${b.name}.`);
    case "deposit": {
      const amount = Math.floor(action.amount);
      if (amount <= 0 || amount > money) return fail("You don't have that much to deposit.");
      return done({ ...b, cash: b.cash + amount, distressDays: b.cash + amount >= 0 ? 0 : b.distressDays }, money - amount, `You deposited ${usd(amount)} into ${b.name}.`);
    }
    case "price": {
      const cap = Math.max(10, Math.round(suggestedPrice(b) * 3));
      return done({ ...b, price: clampN(Math.round(action.price), 1, cap) }, money, "");
    }
    case "supplier":
      return done({ ...b, supplier: action.supplier, price: suggestedPrice({ supplier: action.supplier }) }, money, `${b.name} switched to ${action.supplier.name} (${usd(action.supplier.unitPrice)} a unit). Prices were reset to the fair market level.`);
    case "autorestock":
      return done({ ...b, autoRestock: action.on }, money, action.on ? `${b.name} will reorder stock every night from company cash.` : `${b.name} stopped automatic reordering.`);
    case "sell": {
      const value = sellValue(b);
      return { ok: true, money: money + value, business: null, message: `You sold ${b.name} for ${usd(value)}.` };
    }
  }
}
