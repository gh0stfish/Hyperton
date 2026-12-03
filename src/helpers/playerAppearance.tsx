/**
 * The player's own look: a saved set of DiceBear "Adventurer" choices.
 *
 * Ordinary NPCs are drawn from a random seed (helpers/npcAvatar). The main character is different: the player picks
 * every part of the face, so the record stores the chosen parts themselves. `components/PlayerPortrait` turns it into
 * a portrait. This file has no DiceBear dependency on purpose: the engine only needs to read, validate and store it.
 */
export interface PlayerAppearance {
  /** "short01".."short19" or "long01".."long26". */
  hair: string;
  /** Six hex digits, no "#". */
  hairColor: string;
  skinColor: string;
  /** "variant01".."variant26". */
  eyes: string;
  /** "variant01".."variant15". */
  eyebrows: string;
  /** "variant01".."variant30". */
  mouth: string;
  /** "variant01".."variant05", or null for no glasses. */
  glasses: string | null;
  /** "variant01".."variant06", or null for no earrings. */
  earrings: string | null;
  /** "mustache" | "blush" | "birthmark" | "freckles", or null. */
  feature: string | null;
  /** Backdrop colour behind the portrait, six hex digits. */
  backdrop: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const range = (count: number, prefix: string) => Array.from({ length: count }, (_, i) => `${prefix}${pad(i + 1)}`);

export const SHORT_HAIR = range(19, "short");
export const LONG_HAIR = range(26, "long");
export const HAIR_STYLES = [...SHORT_HAIR, ...LONG_HAIR];

export const HAIR_COLORS: { hex: string; label: string }[] = [
  { hex: "0e0e0e", label: "Black" },
  { hex: "562306", label: "Dark brown" },
  { hex: "6a4e35", label: "Brown" },
  { hex: "796a45", label: "Mousy" },
  { hex: "ac6511", label: "Chestnut" },
  { hex: "cb6820", label: "Ginger" },
  { hex: "ab2a18", label: "Red" },
  { hex: "b9a05f", label: "Golden" },
  { hex: "e5d7a3", label: "Blond" },
  { hex: "afafaf", label: "Silver" },
  { hex: "dba3be", label: "Pink" },
  { hex: "592454", label: "Plum" },
  { hex: "85c2c6", label: "Teal" },
  { hex: "3eac2c", label: "Green" },
];

export const SKIN_TONES: { hex: string; label: string }[] = [
  { hex: "f2d3b1", label: "Fair" },
  { hex: "ecad80", label: "Light" },
  { hex: "d29a64", label: "Tan" },
  { hex: "9e5622", label: "Brown" },
  { hex: "763900", label: "Deep" },
  { hex: "4b2a14", label: "Dark" },
];

/** The comic backdrop palette the rest of the UI portraits use. */
export const BACKDROPS = ["ff9aa8", "8ad6ff", "ffd36b", "9be3a8", "c8a8ff", "ffb36b"];

export const EYES = range(26, "variant");
export const EYEBROWS = range(15, "variant");
export const MOUTHS = range(30, "variant");
export const GLASSES = range(5, "variant");
export const EARRINGS = range(6, "variant");
export const FEATURES: { id: string; label: string }[] = [
  { id: "freckles", label: "Freckles" },
  { id: "blush", label: "Blush" },
  { id: "birthmark", label: "Birthmark" },
  { id: "mustache", label: "Moustache" },
];

/** Random without touching Math.random, so existing game logic and seeded tests keep the exact same random sequence. */
function randomInt(max: number): number {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (c && typeof c.getRandomValues === "function") return c.getRandomValues(new Uint32Array(1))[0] % max;
  return Math.floor(((Date.now() * 9301 + 49297) % 233280) / 233280 * max);
}
const pickOne = <T,>(list: T[]): T => list[randomInt(list.length)];

/** A fresh random look: the starting point of the creator. */
export function randomAppearance(): PlayerAppearance {
  return {
    hair: pickOne(HAIR_STYLES),
    hairColor: pickOne(HAIR_COLORS.slice(0, 10)).hex,
    skinColor: pickOne(SKIN_TONES).hex,
    eyes: pickOne(EYES),
    eyebrows: pickOne(EYEBROWS),
    mouth: pickOne(MOUTHS),
    glasses: randomInt(5) === 0 ? pickOne(GLASSES) : null,
    earrings: randomInt(6) === 0 ? pickOne(EARRINGS) : null,
    feature: randomInt(5) === 0 ? pickOne(FEATURES).id : null,
    backdrop: pickOne(BACKDROPS),
  };
}

const HEX = /^[0-9a-fA-F]{6}$/;
const oneOf = (value: unknown, list: string[], fallback: string): string => (typeof value === "string" && list.includes(value) ? value : fallback);
const hexOr = (value: unknown, fallback: string): string => (typeof value === "string" && HEX.test(value) ? value.toLowerCase() : fallback);
const orNull = (value: unknown, list: string[]): string | null => (typeof value === "string" && list.includes(value) ? value : null);

/** A valid look from anything a save might contain, or null if there is no usable look saved. */
export function sanitizeAppearance(value: unknown): PlayerAppearance | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.hair !== "string" || !HAIR_STYLES.includes(v.hair)) return null;
  return {
    hair: v.hair,
    hairColor: hexOr(v.hairColor, "562306"),
    skinColor: hexOr(v.skinColor, "ecad80"),
    eyes: oneOf(v.eyes, EYES, "variant01"),
    eyebrows: oneOf(v.eyebrows, EYEBROWS, "variant01"),
    mouth: oneOf(v.mouth, MOUTHS, "variant01"),
    glasses: orNull(v.glasses, GLASSES),
    earrings: orNull(v.earrings, EARRINGS),
    feature: orNull(v.feature, FEATURES.map((f) => f.id)),
    backdrop: hexOr(v.backdrop, BACKDROPS[1]),
  };
}
