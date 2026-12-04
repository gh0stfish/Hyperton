/**
 * Hyperton Comic Avatar System (HCAS v2).
 *
 * Every face in the game (the player, family, friends, coworkers, dating residents, heroes and villains) is drawn
 * by one hand-built SVG renderer (`components/ComicAvatar`) from an `AvatarSpec`. This file holds the spec, the
 * part catalogues and the deterministic builders: the same seed always draws the same person, and nothing here
 * touches Math.random, so seeded game logic and tests keep their exact random sequence.
 *
 * No third-party avatar library is used: the art is original, ships with the code, and costs nothing to render.
 */

export type Presentation = "fem" | "masc" | "neutral";
export type AgeBand = "teen" | "adult" | "elder";

export type HairStyle =
  | "bob" | "pixie" | "long" | "wavy" | "ponytail" | "buns" | "curly" | "braids"
  | "crop" | "quiff" | "spiky" | "buzz" | "slick" | "curtains" | "mohawk" | "bald";

export type EyeStyle = "round" | "almond" | "sleepy" | "sharp" | "big" | "tired";
export type BrowStyle = "soft" | "flat" | "thick" | "arched";
export type NoseStyle = "line" | "button" | "pointed";
export type Expression = "smile" | "grin" | "neutral" | "smirk" | "nervous" | "surprised" | "sad" | "angry" | "laugh";
export type FaceFeature = "freckles" | "blush" | "mole" | "stubble" | "mustache" | "beard" | "goatee" | "scar";
export type Glasses = "round" | "square" | "shades" | "cateye";
export type Earrings = "hoops" | "studs";
export type Headwear = "headphones" | "cap" | "beanie" | "headband";
export type Outfit = "hoodie" | "tee" | "jacket" | "blazer" | "sweater" | "tank" | "scrubs" | "apron" | "suit" | "turtleneck";
/** "none" is for figures placed inside illustrated scenes (no square backdrop). */
export type Backdrop = "paper" | "halftone" | "burst" | "plain" | "city" | "none";

/** Costume layers for Power Watch characters and the named guide. */
export type Costume =
  | { kind: "none" }
  | { kind: "mask"; style: "domino" | "visor" | "cat" | "half" | "bandana" | "full"; color: string; trim: string; emblem?: string; cape?: string }
  | { kind: "sentinel" }
  | { kind: "wraith" }
  | { kind: "ninja"; band: string }
  | { kind: "leadtool"; mood: LeadtoolMood };

export type LeadtoolMood = "normal" | "happy" | "smug" | "angry" | "surprised" | "wink";

export interface AvatarSpec {
  presentation: Presentation;
  age: AgeBand;
  skin: string;
  hair: HairStyle;
  hairColor: string;
  eyes: EyeStyle;
  eyeColor: string;
  brows: BrowStyle;
  nose: NoseStyle;
  expression: Expression;
  features: FaceFeature[];
  glasses: Glasses | null;
  earrings: Earrings | null;
  headwear: Headwear | null;
  outfit: Outfit;
  outfitColor: string;
  accentColor: string;
  backdrop: Backdrop;
  backdropColor: string;
  costume: Costume;
}

// ---------- catalogues ----------

export const HAIR_STYLE_LIST: { id: HairStyle; label: string; lean: Presentation }[] = [
  { id: "bob", label: "Bob", lean: "fem" },
  { id: "pixie", label: "Pixie", lean: "fem" },
  { id: "long", label: "Long", lean: "fem" },
  { id: "wavy", label: "Wavy", lean: "fem" },
  { id: "ponytail", label: "Ponytail", lean: "fem" },
  { id: "buns", label: "Space buns", lean: "fem" },
  { id: "braids", label: "Braids", lean: "neutral" },
  { id: "curly", label: "Curls", lean: "neutral" },
  { id: "curtains", label: "Curtains", lean: "neutral" },
  { id: "crop", label: "Crop", lean: "masc" },
  { id: "quiff", label: "Quiff", lean: "masc" },
  { id: "spiky", label: "Spiky", lean: "masc" },
  { id: "slick", label: "Slick back", lean: "masc" },
  { id: "buzz", label: "Buzz", lean: "masc" },
  { id: "mohawk", label: "Mohawk", lean: "neutral" },
  { id: "bald", label: "Bald", lean: "masc" },
];
export const HAIR_STYLES_V2 = HAIR_STYLE_LIST.map((h) => h.id);

export const EYE_STYLES: { id: EyeStyle; label: string }[] = [
  { id: "round", label: "Round" },
  { id: "big", label: "Big" },
  { id: "almond", label: "Almond" },
  { id: "sharp", label: "Sharp" },
  { id: "sleepy", label: "Sleepy" },
  { id: "tired", label: "Tired" },
];
export const BROW_STYLES: { id: BrowStyle; label: string }[] = [
  { id: "soft", label: "Soft" },
  { id: "arched", label: "Arched" },
  { id: "flat", label: "Straight" },
  { id: "thick", label: "Thick" },
];
export const NOSE_STYLES: { id: NoseStyle; label: string }[] = [
  { id: "line", label: "Line" },
  { id: "button", label: "Button" },
  { id: "pointed", label: "Pointed" },
];
export const EXPRESSIONS: { id: Expression; label: string }[] = [
  { id: "smile", label: "Smile" },
  { id: "grin", label: "Grin" },
  { id: "smirk", label: "Smirk" },
  { id: "neutral", label: "Calm" },
  { id: "nervous", label: "Nervous" },
  { id: "laugh", label: "Laugh" },
  { id: "surprised", label: "Surprised" },
  { id: "sad", label: "Gloomy" },
  { id: "angry", label: "Fierce" },
];
export const FEATURE_LIST: { id: FaceFeature; label: string }[] = [
  { id: "freckles", label: "Freckles" },
  { id: "blush", label: "Blush" },
  { id: "mole", label: "Beauty mark" },
  { id: "stubble", label: "Stubble" },
  { id: "mustache", label: "Moustache" },
  { id: "beard", label: "Beard" },
  { id: "goatee", label: "Goatee" },
  { id: "scar", label: "Scar" },
];
export const GLASSES_LIST: { id: Glasses; label: string }[] = [
  { id: "round", label: "Round" },
  { id: "square", label: "Square" },
  { id: "cateye", label: "Cat-eye" },
  { id: "shades", label: "Shades" },
];
export const EARRING_LIST: { id: Earrings; label: string }[] = [
  { id: "studs", label: "Studs" },
  { id: "hoops", label: "Hoops" },
];
export const HEADWEAR_LIST: { id: Headwear; label: string }[] = [
  { id: "headphones", label: "Headphones" },
  { id: "cap", label: "Cap" },
  { id: "beanie", label: "Beanie" },
  { id: "headband", label: "Headband" },
];
export const OUTFIT_LIST: { id: Outfit; label: string }[] = [
  { id: "hoodie", label: "Hoodie" },
  { id: "tee", label: "T-shirt" },
  { id: "jacket", label: "Jacket" },
  { id: "sweater", label: "Sweater" },
  { id: "turtleneck", label: "Turtleneck" },
  { id: "blazer", label: "Blazer" },
  { id: "tank", label: "Tank top" },
];
export const BACKDROP_LIST: { id: Backdrop; label: string }[] = [
  { id: "paper", label: "Notebook" },
  { id: "halftone", label: "Halftone" },
  { id: "burst", label: "Burst" },
  { id: "city", label: "Skyline" },
  { id: "plain", label: "Plain" },
];

export const SKIN_TONES_V2: { hex: string; label: string }[] = [
  { hex: "fbe0cc", label: "Porcelain" },
  { hex: "f5cfae", label: "Fair" },
  { hex: "eab48a", label: "Light" },
  { hex: "d4976a", label: "Tan" },
  { hex: "b47549", label: "Olive brown" },
  { hex: "8d5534", label: "Brown" },
  { hex: "6a3d22", label: "Deep" },
  { hex: "4a2a17", label: "Ebony" },
];
export const NATURAL_HAIR: { hex: string; label: string }[] = [
  { hex: "1d1714", label: "Black" },
  { hex: "3b2416", label: "Dark brown" },
  { hex: "6b4127", label: "Brown" },
  { hex: "8a5a33", label: "Chestnut" },
  { hex: "b5652b", label: "Copper" },
  { hex: "a33a22", label: "Auburn" },
  { hex: "d9a95b", label: "Honey" },
  { hex: "ecd08e", label: "Blond" },
  { hex: "b9b6b2", label: "Silver" },
];
export const DYED_HAIR: { hex: string; label: string }[] = [
  { hex: "e66fa3", label: "Pink" },
  { hex: "8a5cd6", label: "Violet" },
  { hex: "3f8fd9", label: "Blue" },
  { hex: "2fa597", label: "Teal" },
  { hex: "62b24a", label: "Green" },
  { hex: "f0f0ea", label: "Platinum" },
];
export const HAIR_COLORS_V2 = [...NATURAL_HAIR, ...DYED_HAIR];
export const EYE_COLORS: { hex: string; label: string }[] = [
  { hex: "3a2518", label: "Dark brown" },
  { hex: "6b4428", label: "Brown" },
  { hex: "8a6a2f", label: "Hazel" },
  { hex: "3f7a45", label: "Green" },
  { hex: "3a6fa8", label: "Blue" },
  { hex: "6a7684", label: "Grey" },
  { hex: "7a3fb0", label: "Violet" },
];
export const OUTFIT_COLORS: { hex: string; label: string }[] = [
  { hex: "1f1d24", label: "Black" },
  { hex: "f2efe6", label: "White" },
  { hex: "d8323f", label: "Red" },
  { hex: "f39a2b", label: "Orange" },
  { hex: "f3c93e", label: "Yellow" },
  { hex: "3a9b5c", label: "Green" },
  { hex: "2f74c9", label: "Blue" },
  { hex: "26365e", label: "Navy" },
  { hex: "7b4fd1", label: "Purple" },
  { hex: "e57aa4", label: "Pink" },
  { hex: "8a6a4f", label: "Brown" },
  { hex: "8b96a6", label: "Grey" },
];
export const BACKDROP_COLORS = ["f6c25b", "8ad6ff", "ff9aa8", "9be3a8", "c8a8ff", "ffb36b", "f5ead2"];

// ---------- deterministic randomness ----------

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A tiny seeded PRNG (mulberry32), so a seed always rolls the same sequence of parts. */
export function seededRng(seed: string): () => number {
  let t = hashString(seed) || 1;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const pickWith = <T,>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length];

// ---------- colour helpers ----------

export function shade(hex: string, amount: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const ch = (shift: number) => {
    const v = (n >> shift) & 255;
    const out = amount < 0 ? v * (1 + amount) : v + (255 - v) * amount;
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export const hex = (h: string) => (h.startsWith("#") ? h : `#${h}`);

// ---------- builders ----------

/** Hints a caller can give about who the NPC is (from relationships.PortraitKind or the game data). */
export type PersonHint =
  | "mother" | "father" | "grandmother" | "grandfather" | "guardian" | "sister" | "brother"
  | "friend" | "woman" | "man" | "coworker" | "boss" | "child";

const FEM_HAIR: HairStyle[] = ["bob", "pixie", "long", "wavy", "ponytail", "buns", "curly", "braids", "curtains"];
const MASC_HAIR: HairStyle[] = ["crop", "quiff", "spiky", "slick", "buzz", "curtains", "curly", "mohawk", "bald", "braids"];
const ELDER_FEM_HAIR: HairStyle[] = ["bob", "pixie", "buns", "curly", "wavy"];
const ELDER_MASC_HAIR: HairStyle[] = ["crop", "slick", "bald", "buzz", "curtains"];
const CASUAL_OUTFITS: Outfit[] = ["hoodie", "tee", "jacket", "sweater", "turtleneck", "tank", "hoodie", "tee"];
const SMART_OUTFITS: Outfit[] = ["blazer", "sweater", "turtleneck", "jacket"];

function presentationFor(hint: PersonHint | undefined, rng: () => number): Presentation {
  switch (hint) {
    case "mother": case "grandmother": case "sister": case "woman": return "fem";
    case "father": case "grandfather": case "brother": case "man": return "masc";
    default: return rng() < 0.5 ? "fem" : "masc";
  }
}

/**
 * The look of an ordinary NPC from their permanent seed. Relatives and dating residents pass a hint, so a mother
 * reads as a mother and a grandfather has grey hair; everyone else is left to the seed.
 */
export function avatarFromSeed(seed: string, hint?: PersonHint, ageYears?: number): AvatarSpec {
  const rng = seededRng(`hcas2:${seed}`);
  const presentation = presentationFor(hint, rng);
  const elder = hint === "grandmother" || hint === "grandfather";
  // Always draw the roll, so the rest of the face stays the same whichever band wins.
  const oldRoll = rng() < 0.06;
  const relative = hint === "mother" || hint === "father" || hint === "sister" || hint === "brother";
  const age: AgeBand = ageYears !== undefined
    ? ageYears < 18 ? "teen" : ageYears >= 62 ? "elder" : "adult"
    : elder ? "elder" : hint === "child" ? "teen" : oldRoll && !relative ? "elder" : "adult";
  const fem = presentation === "fem";
  const hairPool = age === "elder" ? (fem ? ELDER_FEM_HAIR : ELDER_MASC_HAIR) : fem ? FEM_HAIR : MASC_HAIR;
  const hair = pickWith(rng, hairPool);
  const dyed = age !== "elder" && rng() < 0.1;
  const hairColor = age === "elder" ? pickWith(rng, ["c9c6c1", "b9b6b2", "e3e0da", "9a958f"]) : dyed ? pickWith(rng, DYED_HAIR).hex : pickWith(rng, NATURAL_HAIR.slice(0, 8)).hex;
  const features: FaceFeature[] = [];
  if (rng() < 0.22) features.push("freckles");
  if (fem && rng() < 0.45) features.push("blush");
  if (!fem && age !== "teen") {
    const facial = rng();
    if (facial < 0.18) features.push("beard");
    else if (facial < 0.3) features.push("stubble");
    else if (facial < 0.38) features.push("mustache");
    else if (facial < 0.43) features.push("goatee");
  }
  if (rng() < 0.08) features.push("mole");
  const smart = hint === "boss" || hint === "coworker" ? rng() < 0.7 : rng() < 0.2;
  return {
    presentation,
    age,
    skin: pickWith(rng, SKIN_TONES_V2).hex,
    hair,
    hairColor,
    eyes: pickWith(rng, fem ? ["round", "big", "almond", "round", "sleepy"] as EyeStyle[] : ["round", "almond", "sharp", "sleepy", "tired"] as EyeStyle[]),
    eyeColor: pickWith(rng, EYE_COLORS.slice(0, 6)).hex,
    brows: pickWith(rng, fem ? ["soft", "arched", "soft"] as BrowStyle[] : ["flat", "thick", "soft"] as BrowStyle[]),
    nose: pickWith(rng, ["line", "button", "pointed", "line"] as NoseStyle[]),
    expression: pickWith(rng, ["smile", "smile", "grin", "neutral", "smirk"] as Expression[]),
    features,
    glasses: age === "elder" ? (rng() < 0.6 ? pickWith(rng, ["round", "square"] as Glasses[]) : null) : rng() < 0.18 ? pickWith(rng, ["round", "square", "cateye", "round"] as Glasses[]) : null,
    earrings: fem && rng() < 0.4 ? pickWith(rng, ["studs", "hoops"] as Earrings[]) : !fem && rng() < 0.08 ? "studs" : null,
    headwear: age !== "elder" && rng() < 0.12 ? pickWith(rng, ["headphones", "cap", "beanie", "headband"] as Headwear[]) : null,
    outfit: pickWith(rng, smart ? SMART_OUTFITS : CASUAL_OUTFITS),
    outfitColor: pickWith(rng, OUTFIT_COLORS).hex,
    accentColor: pickWith(rng, OUTFIT_COLORS).hex,
    backdrop: pickWith(rng, ["paper", "halftone", "plain", "burst"] as Backdrop[]),
    backdropColor: pickWith(rng, BACKDROP_COLORS),
    costume: { kind: "none" },
  };
}

/** Swap the mood of a face without changing who it is (used to show NPC emotions in chats and calls). */
export function withExpression(spec: AvatarSpec, expression: Expression): AvatarSpec {
  if (spec.costume.kind === "leadtool") {
    const mood: LeadtoolMood = expression === "angry" ? "angry" : expression === "surprised" ? "surprised" : expression === "smirk" ? "smug" : expression === "grin" || expression === "laugh" || expression === "smile" ? "happy" : "normal";
    return { ...spec, costume: { kind: "leadtool", mood } };
  }
  return spec.expression === expression ? spec : { ...spec, expression };
}

// ---------- named characters ----------

/** Sentinel: Hyperton's number-one hero. A broad-jawed man in a navy cowl, crimson cape and gold chevron. */
export const SENTINEL_SPEC: AvatarSpec = {
  presentation: "masc",
  age: "adult",
  skin: "e2a87c",
  hair: "slick",
  hairColor: "16131a",
  eyes: "sharp",
  eyeColor: "3a6fa8",
  brows: "thick",
  nose: "pointed",
  expression: "smirk",
  features: ["stubble"],
  glasses: null,
  earrings: null,
  headwear: null,
  outfit: "suit",
  outfitColor: "1f3a78",
  accentColor: "c8202f",
  backdrop: "city",
  backdropColor: "8ad6ff",
  costume: { kind: "sentinel" },
};

/** Leadtool: the city's loudest mercenary-for-good. Full gunmetal mask, red eye patches, twin sword hilts. */
export function leadtoolSpec(mood: LeadtoolMood = "normal"): AvatarSpec {
  return {
    presentation: "masc",
    age: "adult",
    skin: "c98e6c",
    hair: "bald",
    hairColor: "16131a",
    eyes: "round",
    eyeColor: "3a2518",
    brows: "flat",
    nose: "line",
    expression: "grin",
    features: [],
    glasses: null,
    earrings: null,
    headwear: null,
    outfit: "suit",
    outfitColor: "4b5466",
    accentColor: "c8202f",
    backdrop: "burst",
    backdropColor: "ffd23a",
    costume: { kind: "leadtool", mood },
  };
}

export const WRAITH_SPEC: AvatarSpec = {
  ...avatarFromSeed("The Wraith", "man"),
  expression: "neutral",
  outfit: "suit",
  outfitColor: "17151f",
  accentColor: "8e6bff",
  backdrop: "halftone",
  backdropColor: "5b4a8a",
  headwear: null,
  glasses: null,
  costume: { kind: "wraith" },
};

export function ninjaSpec(seed: string, leader = false): AvatarSpec {
  const base = avatarFromSeed(`ninja:${seed}`, "man");
  return {
    ...base,
    eyes: "sharp",
    brows: "thick",
    expression: "angry",
    glasses: null,
    earrings: null,
    headwear: null,
    features: [],
    outfit: "suit",
    outfitColor: leader ? "2a1420" : "1b1d26",
    accentColor: "c8202f",
    backdrop: "burst",
    backdropColor: leader ? "c8202f" : "8d1426",
    costume: { kind: "ninja", band: leader ? "f3c93e" : "c8202f" },
  };
}

/** A Power Watch hero or villain: their seeded civilian face plus a mask and a costume in their colours. */
export function heroSpec(seed: string, mask: { style: "domino" | "visor" | "cat" | "half" | "bandana" | "full"; color: string; trim: string }, alignment: "Hero" | "Villain" | undefined, presentation?: Presentation): AvatarSpec {
  const base = avatarFromSeed(seed, presentation === "fem" ? "woman" : presentation === "masc" ? "man" : undefined);
  const villain = alignment === "Villain";
  return {
    ...base,
    age: base.age === "elder" ? "adult" : base.age,
    glasses: null,
    headwear: null,
    expression: villain ? (base.expression === "smile" ? "smirk" : "angry") : base.expression === "neutral" ? "smile" : base.expression,
    outfit: "suit",
    outfitColor: mask.color.replace("#", ""),
    accentColor: mask.trim.replace("#", ""),
    backdrop: villain ? "halftone" : "burst",
    backdropColor: villain ? "5b4a8a" : base.backdropColor,
    costume: { kind: "mask", style: mask.style, color: mask.color, trim: mask.trim, cape: villain ? undefined : shade(mask.color, -0.25) },
  };
}
