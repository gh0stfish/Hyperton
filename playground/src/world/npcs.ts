// The town's people. Identity, background, home, job and routine are game data (the playground's). Personality
// (preset + slider overrides + traits), the starting relationship with the player, who knows whom (PULSE `people`) and
// starting knowledge (PULSE backstory beliefs) are handed to PULSE at registration; from then on PULSE owns them.
//
// To add an NPC: add an entry to RESIDENTS. Ties are listed once per pair in TIES below and applied both ways.

export type Block = { from: number; to: number; place: string }; // place: a zone id, "home", "work", "social" or "away"

export interface NpcDef {
  id: string;
  name: string;
  age: number;
  job: string;
  home: string; // zone id
  work?: string; // zone id or "away"
  bio: string;
  presetId: string;
  personality?: Record<string, number>;
  traits?: string[];
  relationship?: number; // with the player, 0-100
  routine: Block[];
  beliefs?: Array<Record<string, unknown>>; // PULSE believe() specs: backstory knowledge, secrets, locked story facts
  color: string;
}

// Routines (game side). "social" asks PULSE decide(id, 'social_preference') which way the NPC leans this hour.
const DINER_DAY: Block[] = [{ from: 0, to: 6, place: "home" }, { from: 6, to: 15, place: "work" }, { from: 15, to: 21, place: "social" }, { from: 21, to: 24, place: "home" }];
const DINER_LATE: Block[] = [{ from: 0, to: 9, place: "home" }, { from: 9, to: 11, place: "social" }, { from: 11, to: 21, place: "work" }, { from: 21, to: 24, place: "social" }];
const AWAY_9_5: Block[] = [{ from: 0, to: 7, place: "home" }, { from: 7, to: 8, place: "diner" }, { from: 8, to: 17, place: "away" }, { from: 17, to: 21, place: "social" }, { from: 21, to: 24, place: "home" }];
const RETIRED: Block[] = [{ from: 0, to: 7, place: "home" }, { from: 7, to: 10, place: "park" }, { from: 10, to: 12, place: "diner" }, { from: 12, to: 14, place: "home" }, { from: 14, to: 18, place: "social" }, { from: 18, to: 24, place: "home" }];
const OUTDOOR_WORK: Block[] = [{ from: 0, to: 7, place: "home" }, { from: 7, to: 16, place: "work" }, { from: 16, to: 22, place: "social" }, { from: 22, to: 24, place: "home" }];
const NIGHT_OWL: Block[] = [{ from: 0, to: 2, place: "social" }, { from: 2, to: 10, place: "home" }, { from: 10, to: 18, place: "work" }, { from: 18, to: 24, place: "social" }];
const HOMEBODY: Block[] = [{ from: 0, to: 8, place: "home" }, { from: 8, to: 9, place: "diner" }, { from: 9, to: 16, place: "home" }, { from: 16, to: 18, place: "social" }, { from: 18, to: 24, place: "home" }];

export const RESIDENTS: NpcDef[] = [
  { id: "mara", name: "Mara Okafor", age: 54, job: "owns the Blue Kettle Diner", home: "house_rowan", work: "diner", presetId: "gentle_giant", traits: ["loyal", "work_focused"], relationship: 55, routine: DINER_DAY, color: "#b5523b",
    bio: "Opened the diner twenty years ago. Knows everyone's order and most of their troubles.",
    beliefs: [{ subject: "felix", relation: "is", object: "hot_tempered", confidence: 0.8 }, { subject: "tess", relation: "is", object: "hardworking", confidence: 0.9 }] },
  { id: "jonah", name: "Jonah Okafor", age: 56, job: "retired schoolteacher", home: "house_rowan", presetId: "homebody_sweetheart", traits: ["optimistic"], relationship: 50, routine: RETIRED, color: "#7a5c3b",
    bio: "Mara's husband. Taught half the town to read and still corrects their grammar.",
    beliefs: [{ subject: "mara", relation: "is", object: "overworked", confidence: 0.7 }] },
  { id: "tess", name: "Tess Varga", age: 19, job: "waitress at the diner", home: "apartments", work: "diner", presetId: "worrier", traits: ["shy", "perfectionist"], relationship: 50, routine: DINER_DAY, color: "#d98cb3",
    bio: "Saving every tip for college. Terrified of disappointing Mara.",
    beliefs: [{ subject: "tess", relation: "saving_for", object: "college", confidence: 1, secret: true }] },
  { id: "felix", name: "Felix Brandt", age: 31, job: "cook at the diner", home: "apartments", work: "diner", presetId: "hothead", traits: ["competitive", "sarcastic"], relationship: 45, routine: DINER_LATE, color: "#c0392b",
    bio: "Brilliant cook, short fuse. Has a long-running feud with Sam over a cooking contest.",
    beliefs: [{ subject: "sam", relation: "is", object: "cheat", confidence: 0.5 }] },
  { id: "priya", name: "Priya Shah", age: 38, job: "librarian", home: "house_birch", work: "plaza", presetId: "quiet_thinker", traits: ["secretive"], relationship: 50, routine: OUTDOOR_WORK, color: "#6c5ce7",
    bio: "Runs the book cart in the plaza. Secretly writes the anonymous 'Willow Whispers' column.",
    beliefs: [{ subject: "priya", relation: "writes", object: "willow_whispers", confidence: 1, secret: true }] },
  { id: "owen", name: "Owen Shah", age: 40, job: "accountant (works out of town)", home: "house_birch", work: "away", presetId: "stoic_professional", traits: ["work_focused"], relationship: 50, routine: AWAY_9_5, color: "#2d3436",
    bio: "Priya's husband. Commutes to the city. Notices numbers that don't add up.",
    beliefs: [{ subject: "victor", relation: "is", object: "in_debt", confidence: 0.4 }] },
  { id: "dev", name: "Dev Shah", age: 21, job: "musician between gigs", home: "house_birch", work: "plaza", presetId: "free_spirit", traits: ["spontaneous", "night_owl"], relationship: 55, routine: NIGHT_OWL, color: "#00b894",
    bio: "Priya's younger brother. Busks in the plaza, sleeps until noon." },
  { id: "rosa", name: "Rosa Delgado", age: 67, job: "retired nurse", home: "house_cedar", presetId: "walking_commentary", traits: ["gossip_lover", "talkative"], relationship: 60, routine: RETIRED, color: "#e17055",
    bio: "Knows what happened before it happens. Means well, mostly.",
    beliefs: [{ subject: "hugo", relation: "is", object: "grumpy", confidence: 0.9 }] },
  { id: "hugo", name: "Hugo Delgado", age: 70, job: "retired carpenter", home: "house_cedar", presetId: "hothead", traits: ["grudge_holder", "homebody"], relationship: 35, routine: HOMEBODY, color: "#8e5a2b",
    bio: "Rosa's brother. Built half the benches in the park and resents anyone who sits on them wrong." },
  { id: "ivy", name: "Ivy Chen", age: 29, job: "park gardener", home: "apartments", work: "park", presetId: "free_spirit", traits: ["fitness_enthusiast", "optimistic"], relationship: 55, routine: OUTDOOR_WORK, color: "#55a630",
    bio: "Talks to the ducks. Remembers every tree's planting date." },
  { id: "sam", name: "Sam Haddad", age: 45, job: "runs the flower stall", home: "house_oak", work: "plaza", presetId: "hustler", traits: ["opportunistic", "competitive"], relationship: 50, routine: OUTDOOR_WORK, color: "#fdcb6e",
    bio: "Can sell a cactus to a florist. Won the cooking contest Felix still disputes." },
  { id: "nell", name: "Nell Haddad", age: 44, job: "clinic nurse (works out of town)", home: "house_oak", work: "away", presetId: "homebody_sweetheart", traits: ["protective"], relationship: 50, routine: AWAY_9_5, color: "#fab1a0",
    bio: "Sam's wife. Calm in a crisis, worried about everything else." },
  { id: "quinn", name: "Quinn Albright", age: 26, job: "remote illustrator, new in town", home: "apartments", presetId: "quiet_thinker", traits: ["shy", "independent"], relationship: 50, routine: HOMEBODY, color: "#74b9ff",
    bio: "Moved in last week. Knows nobody except the landlord." },
  { id: "victor", name: "Victor Lang", age: 48, job: "landlord of Elm Apartments", home: "house_pine", presetId: "hustler", traits: ["secretive", "opportunistic"], relationship: 40, routine: RETIRED, color: "#636e72",
    bio: "Owns the apartments and acts like he owns the street. Planning to sell up.",
    beliefs: [{ subject: "victor", relation: "plans", object: "selling_apartments", confidence: 1, secret: true }, { subject: "rent", relation: "is", object: "rising", confidence: 1 }] },
  { id: "elsie", name: "Elsie Marsh", age: 33, job: "postal worker", home: "apartments", work: "street", presetId: "social_butterfly", traits: ["talkative", "friendly"], relationship: 60, routine: OUTDOOR_WORK, color: "#e84393",
    bio: "Delivers the mail and the news, in that order." },
  { id: "bram", name: "Bram Novak", age: 35, job: "handyman", home: "house_ash", work: "street", presetId: "walking_commentary", traits: ["spontaneous"], relationship: 55, routine: OUTDOOR_WORK, color: "#a29bfe",
    bio: "Fixes anything, narrates everything." },
  { id: "carmen", name: "Carmen Novak", age: 34, job: "town constable", home: "house_ash", work: "street", presetId: "stoic_professional", traits: ["protective", "loyal"], relationship: 50, routine: OUTDOOR_WORK, color: "#0984e3",
    bio: "Bram's partner. Takes the job seriously in a town where the biggest crime is parking.",
    beliefs: [{ subject: "theo", relation: "is", object: "reckless", confidence: 0.6, tags: ["reckless"] }] },
  { id: "theo", name: "Theo Park", age: 23, job: "delivery cyclist", home: "apartments", work: "street", presetId: "social_butterfly", traits: ["thrill_seeker", "opportunistic"], relationship: 55, routine: NIGHT_OWL, color: "#ff7675",
    bio: "Always in a hurry, always broke, always charming his way out of it." },
  { id: "agnes", name: "Agnes Whitfield", age: 81, job: "retired mayor", home: "house_ash", presetId: "quiet_thinker", traits: ["protective"], relationship: 50, routine: RETIRED, color: "#b2bec3",
    bio: "Rents the Novaks' annex. Built the fountain in her first term and will tell you so.",
    beliefs: [{ subject: "fountain", relation: "built_by", object: "agnes", confidence: 1, locked: true }] },
  { id: "lou", name: "Lou Fischer", age: 52, job: "mechanic", home: "apartments", work: "street", presetId: "gentle_giant", traits: ["loyal"], relationship: 50, routine: OUTDOOR_WORK, color: "#81ecec",
    bio: "Quiet, strong, and the person everyone calls at 2 a.m." },
];

// Who knows whom, applied both ways unless `back` differs. tie is one of PULSE's TIES (family, partner, friend, rival,
// enemy, coworker, neighbour, acquaintance). trust and closeness are 0-100. Pairs not listed have never met.
export const TIES: Array<{ a: string; b: string; tie: string; trust: number; closeness: number; back?: { tie?: string; trust?: number; closeness?: number } }> = [
  { a: "mara", b: "jonah", tie: "partner", trust: 90, closeness: 90 },
  { a: "mara", b: "tess", tie: "coworker", trust: 75, closeness: 55, back: { trust: 80, closeness: 50 } },
  { a: "mara", b: "felix", tie: "coworker", trust: 60, closeness: 45 },
  { a: "tess", b: "felix", tie: "coworker", trust: 50, closeness: 30 },
  { a: "priya", b: "owen", tie: "partner", trust: 85, closeness: 80 },
  { a: "priya", b: "dev", tie: "family", trust: 70, closeness: 75 },
  { a: "owen", b: "dev", tie: "family", trust: 45, closeness: 40 },
  { a: "rosa", b: "hugo", tie: "family", trust: 60, closeness: 70 },
  { a: "sam", b: "nell", tie: "partner", trust: 80, closeness: 85 },
  { a: "bram", b: "carmen", tie: "partner", trust: 85, closeness: 85 },
  { a: "felix", b: "sam", tie: "rival", trust: 20, closeness: 30 },
  { a: "rosa", b: "mara", tie: "friend", trust: 70, closeness: 65 },
  { a: "rosa", b: "elsie", tie: "friend", trust: 65, closeness: 60 },
  { a: "rosa", b: "agnes", tie: "friend", trust: 70, closeness: 55 },
  { a: "elsie", b: "theo", tie: "friend", trust: 55, closeness: 60 },
  { a: "theo", b: "dev", tie: "friend", trust: 60, closeness: 65 },
  { a: "ivy", b: "lou", tie: "friend", trust: 70, closeness: 50 },
  { a: "ivy", b: "jonah", tie: "acquaintance", trust: 60, closeness: 30 },
  { a: "victor", b: "quinn", tie: "acquaintance", trust: 40, closeness: 10, back: { trust: 45 } },
  { a: "victor", b: "tess", tie: "acquaintance", trust: 40, closeness: 15 },
  { a: "victor", b: "felix", tie: "acquaintance", trust: 35, closeness: 15 },
  { a: "victor", b: "elsie", tie: "acquaintance", trust: 40, closeness: 15 },
  { a: "victor", b: "hugo", tie: "enemy", trust: 15, closeness: 20 },
  { a: "carmen", b: "theo", tie: "acquaintance", trust: 35, closeness: 20, back: { trust: 50 } },
  { a: "carmen", b: "agnes", tie: "neighbour", trust: 75, closeness: 50 },
  { a: "bram", b: "agnes", tie: "neighbour", trust: 70, closeness: 45 },
  { a: "bram", b: "lou", tie: "coworker", trust: 70, closeness: 55 },
  { a: "sam", b: "priya", tie: "neighbour", trust: 55, closeness: 35 },
  { a: "sam", b: "dev", tie: "acquaintance", trust: 45, closeness: 25 },
  { a: "nell", b: "rosa", tie: "coworker", trust: 70, closeness: 45 },
  { a: "agnes", b: "jonah", tie: "friend", trust: 70, closeness: 50 },
  { a: "elsie", b: "mara", tie: "acquaintance", trust: 60, closeness: 35 },
  { a: "lou", b: "mara", tie: "acquaintance", trust: 60, closeness: 30 },
  { a: "hugo", b: "jonah", tie: "neighbour", trust: 50, closeness: 30 },
];

export function peopleFor(id: string): Record<string, { tie: string; trust: number; closeness: number }> {
  const out: Record<string, { tie: string; trust: number; closeness: number }> = {};
  for (const t of TIES) {
    if (t.a === id) out[t.b] = { tie: t.tie, trust: t.trust, closeness: t.closeness };
    else if (t.b === id) out[t.a] = { tie: t.back?.tie ?? t.tie, trust: t.back?.trust ?? t.trust, closeness: t.back?.closeness ?? t.closeness };
  }
  return out;
}

// Visitors show that not every NPC needs a full, permanent PULSE record (see docs/ARCHITECTURE.md, "NPC tiers").
//   returning: registered while in town; when they leave, exportNpc() is archived (dormant) and the live record removed;
//              importNpc() brings them back, memories intact, next visit.
//   transient: registered on arrival with small memory caps; removeNpc() on departure discards everything.
export interface VisitorDef {
  id: string;
  name: string;
  tier: "returning" | "transient";
  presetId: string;
  traits?: string[];
  bio: string;
  zone: string;
  from: number;
  to: number;
  everyDays: number;
  color: string;
}
export const VISITORS: VisitorDef[] = [
  { id: "kit", name: "Kit Moreau", tier: "returning", presetId: "social_butterfly", bio: "Courier who stops at the diner for lunch every day.", zone: "diner", from: 11, to: 13, everyDays: 1, color: "#ffeaa7" },
  { id: "tourist", name: "A tourist", tier: "transient", presetId: "free_spirit", bio: "Someone passing through. A new face every visit.", zone: "plaza", from: 14, to: 17, everyDays: 2, color: "#dfe6e9" },
];
export const TOURIST_NAMES = ["Ada", "Basil", "Cleo", "Dario", "Edda", "Femi", "Gus", "Hana", "Ilya", "Juno"];
