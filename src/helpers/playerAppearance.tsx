/**
 * The player's own look: the parts they picked in the looks creator.
 *
 * Ordinary NPCs are drawn from a random seed (helpers/npcAvatar). The main character is different: the player picks
 * every part, so the record stores the chosen parts. `components/PlayerPortrait` turns it into a portrait through
 * the Hyperton Comic Avatar System (helpers/comicAvatar).
 *
 * Saves from the DiceBear era stored ids like "short07" / "variant12". `sanitizeAppearance` migrates those to the
 * new parts deterministically, so an old life keeps a stable (new-style) face on every load.
 */
import {
  BACKDROP_COLORS,
  BACKDROP_LIST,
  BROW_STYLES,
  EARRING_LIST,
  EXPRESSIONS,
  EYE_COLORS,
  EYE_STYLES,
  FEATURE_LIST,
  GLASSES_LIST,
  HAIR_COLORS_V2,
  HAIR_STYLE_LIST,
  HEADWEAR_LIST,
  NOSE_STYLES,
  OUTFIT_COLORS,
  OUTFIT_LIST,
  SKIN_TONES_V2,
  hashString,
} from "./comicAvatar";
import type {
  AvatarSpec,
  Backdrop,
  BrowStyle,
  Earrings,
  Expression,
  EyeStyle,
  FaceFeature,
  Glasses,
  HairStyle,
  Headwear,
  NoseStyle,
  Outfit,
  Presentation,
} from "./comicAvatar";

export interface PlayerAppearance {
  /** Format version. 2 = comic avatar parts. */
  v: 2;
  presentation: Presentation;
  hair: HairStyle;
  /** Six hex digits, no "#". */
  hairColor: string;
  skinColor: string;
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
}

// Re-exported catalogues for the creator UI.
export const HAIR_STYLES = HAIR_STYLE_LIST;
export const HAIR_COLORS = HAIR_COLORS_V2;
export const SKIN_TONES = SKIN_TONES_V2;
export const BACKDROPS = BACKDROP_COLORS;
export {
  BACKDROP_LIST,
  BROW_STYLES,
  EARRING_LIST,
  EXPRESSIONS,
  EYE_COLORS,
  EYE_STYLES,
  FEATURE_LIST,
  GLASSES_LIST,
  HEADWEAR_LIST,
  NOSE_STYLES,
  OUTFIT_COLORS,
  OUTFIT_LIST,
};

/** Random without touching Math.random, so existing game logic and seeded tests keep the exact same random sequence. */
function randomInt(max: number): number {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (c && typeof c.getRandomValues === "function") return c.getRandomValues(new Uint32Array(1))[0] % max;
  return Math.floor(((Date.now() * 9301 + 49297) % 233280) / 233280 * max);
}
const pickOne = <T,>(list: readonly T[]): T => list[randomInt(list.length)];

/** A fresh random look: the starting point of the creator. */
export function randomAppearance(presentation?: Presentation): PlayerAppearance {
  const pres: Presentation = presentation ?? pickOne(["fem", "masc", "neutral"] as Presentation[]);
  const hairPool = HAIR_STYLE_LIST.filter((h) => pres === "neutral" || h.lean === pres || h.lean === "neutral").map((h) => h.id);
  const features: FaceFeature[] = [];
  if (randomInt(3) === 0) features.push("freckles");
  if (pres !== "masc" && randomInt(2) === 0) features.push("blush");
  if (pres === "masc" && randomInt(4) === 0) features.push(pickOne(["stubble", "beard", "mustache", "goatee"] as FaceFeature[]));
  return {
    v: 2,
    presentation: pres,
    hair: pickOne(hairPool),
    hairColor: pickOne(HAIR_COLORS_V2.slice(0, 9)).hex,
    skinColor: pickOne(SKIN_TONES_V2).hex,
    eyes: pickOne(EYE_STYLES).id,
    eyeColor: pickOne(EYE_COLORS).hex,
    brows: pickOne(BROW_STYLES).id,
    nose: pickOne(NOSE_STYLES).id,
    expression: pickOne(["smile", "grin", "smirk", "nervous"] as Expression[]),
    features,
    glasses: randomInt(5) === 0 ? pickOne(GLASSES_LIST).id : null,
    earrings: randomInt(5) === 0 ? pickOne(EARRING_LIST).id : null,
    headwear: randomInt(3) === 0 ? "headphones" : randomInt(6) === 0 ? pickOne(HEADWEAR_LIST).id : null,
    outfit: pickOne(OUTFIT_LIST).id,
    outfitColor: pickOne(OUTFIT_COLORS).hex,
    accentColor: pickOne(OUTFIT_COLORS).hex,
    backdrop: pickOne(["paper", "halftone", "burst"] as Backdrop[]),
    backdropColor: pickOne(BACKDROP_COLORS),
  };
}

const HEX = /^[0-9a-fA-F]{6}$/;
const ids = <T extends { id: string }>(list: readonly T[]) => list.map((x) => x.id) as T["id"][];
const oneOf = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : fallback);
const orNull = <T extends string>(value: unknown, list: readonly T[]): T | null => (typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : null);
const hexOr = (value: unknown, fallback: string): string => (typeof value === "string" && HEX.test(value) ? value.toLowerCase() : fallback);

/** Map a DiceBear-era look ("short07", "variant12"...) onto the new parts, deterministically. */
function migrateLegacy(v: Record<string, unknown>): PlayerAppearance | null {
  if (typeof v.hair !== "string") return null;
  const m = /^(short|long)(\d\d)$/.exec(v.hair);
  if (!m) return null;
  const long = m[1] === "long";
  const n = Number(m[2]);
  const shortStyles: HairStyle[] = ["crop", "quiff", "spiky", "slick", "buzz", "curtains", "curly", "mohawk", "pixie"];
  const longStyles: HairStyle[] = ["long", "bob", "wavy", "ponytail", "buns", "braids", "curly"];
  const pool = long ? longStyles : shortStyles;
  const variant = (key: string, count: number) => {
    const vm = typeof v[key] === "string" ? /variant(\d\d)/.exec(v[key] as string) : null;
    return vm ? (Number(vm[1]) - 1) % count : 0;
  };
  const features: FaceFeature[] = [];
  if (v.feature === "freckles" || v.feature === "blush" || v.feature === "mustache") features.push(v.feature);
  if (v.feature === "birthmark") features.push("mole");
  const seed = hashString(JSON.stringify(v));
  return {
    v: 2,
    presentation: long ? "fem" : "masc",
    hair: pool[(n - 1) % pool.length],
    hairColor: hexOr(v.hairColor, "6b4127"),
    skinColor: hexOr(v.skinColor, "eab48a"),
    eyes: EYE_STYLES[variant("eyes", EYE_STYLES.length)].id,
    eyeColor: EYE_COLORS[seed % 5].hex,
    brows: BROW_STYLES[variant("eyebrows", BROW_STYLES.length)].id,
    nose: NOSE_STYLES[seed % NOSE_STYLES.length].id,
    expression: (["smile", "grin", "smirk", "neutral", "smile", "nervous"] as Expression[])[variant("mouth", 6)],
    features,
    glasses: typeof v.glasses === "string" ? GLASSES_LIST[variant("glasses", GLASSES_LIST.length)].id : null,
    earrings: typeof v.earrings === "string" ? (variant("earrings", 2) === 0 ? "studs" : "hoops") : null,
    headwear: null,
    outfit: OUTFIT_LIST[seed % OUTFIT_LIST.length].id,
    outfitColor: OUTFIT_COLORS[(seed >>> 4) % OUTFIT_COLORS.length].hex,
    accentColor: OUTFIT_COLORS[(seed >>> 9) % OUTFIT_COLORS.length].hex,
    backdrop: "halftone",
    backdropColor: hexOr(v.backdrop, BACKDROP_COLORS[1]),
  };
}

/** A valid look from anything a save might contain, or null if there is no usable look saved. */
export function sanitizeAppearance(value: unknown): PlayerAppearance | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.v !== 2) return migrateLegacy(v);
  if (typeof v.hair !== "string" || !HAIR_STYLE_LIST.some((h) => h.id === v.hair)) return null;
  const featureIds = ids(FEATURE_LIST);
  return {
    v: 2,
    presentation: oneOf(v.presentation, ["fem", "masc", "neutral"] as const, "neutral"),
    hair: v.hair as HairStyle,
    hairColor: hexOr(v.hairColor, "6b4127"),
    skinColor: hexOr(v.skinColor, "eab48a"),
    eyes: oneOf(v.eyes, ids(EYE_STYLES), "round"),
    eyeColor: hexOr(v.eyeColor, "3a2518"),
    brows: oneOf(v.brows, ids(BROW_STYLES), "soft"),
    nose: oneOf(v.nose, ids(NOSE_STYLES), "line"),
    expression: oneOf(v.expression, ids(EXPRESSIONS), "smile"),
    features: Array.isArray(v.features) ? [...new Set(v.features.filter((f): f is FaceFeature => typeof f === "string" && featureIds.includes(f as FaceFeature)))] : [],
    glasses: orNull(v.glasses, ids(GLASSES_LIST)),
    earrings: orNull(v.earrings, ids(EARRING_LIST)),
    headwear: orNull(v.headwear, ids(HEADWEAR_LIST)),
    outfit: oneOf(v.outfit, ids(OUTFIT_LIST), "hoodie"),
    outfitColor: hexOr(v.outfitColor, "1f1d24"),
    accentColor: hexOr(v.accentColor, "f39a2b"),
    backdrop: oneOf(v.backdrop, ids(BACKDROP_LIST), "paper"),
    backdropColor: hexOr(v.backdropColor, BACKDROP_COLORS[0]),
  };
}

/** The renderable spec for the player's look. */
export function appearanceToSpec(a: PlayerAppearance, expression?: Expression): AvatarSpec {
  return {
    presentation: a.presentation,
    age: "adult",
    skin: a.skinColor,
    hair: a.hair,
    hairColor: a.hairColor,
    eyes: a.eyes,
    eyeColor: a.eyeColor,
    brows: a.brows,
    nose: a.nose,
    expression: expression ?? a.expression,
    features: a.features,
    glasses: a.glasses,
    earrings: a.earrings,
    headwear: a.headwear,
    outfit: a.outfit,
    outfitColor: a.outfitColor,
    accentColor: a.accentColor,
    backdrop: a.backdrop,
    backdropColor: a.backdropColor,
    costume: { kind: "none" },
  };
}
