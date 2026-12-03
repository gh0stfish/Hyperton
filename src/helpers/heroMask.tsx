/**
 * Power Watch masks: every hero and villain wears a mask drawn over their normal NPC portrait.
 * The mask is derived from the character's saved avatar seed, so the same person always wears the same mask,
 * and it never touches Math.random (existing game logic and seeded tests keep their exact random sequence).
 */
type MaskStyle = "domino" | "cat" | "visor" | "half" | "bandana" | "full";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Heroes lean toward open, eye-level masks. Villains lean toward masks that hide the whole face. */
const HERO_STYLES: MaskStyle[] = ["domino", "visor", "cat", "domino", "bandana", "full", "visor", "half"];
const VILLAIN_STYLES: MaskStyle[] = ["full", "half", "bandana", "visor", "half", "full", "domino", "cat"];

/** Bright, clean colours for heroes. Dark, heavy colours for villains. */
const HERO_COLORS = ["#e24b4a", "#378add", "#1d9e75", "#e6a817", "#7f77dd", "#ef6aa0"];
const VILLAIN_COLORS = ["#1c1c22", "#8f1d2c", "#3b1f5e", "#1f3d2b", "#4a4a52", "#5a1f1f"];
const HERO_TRIM = "#fff3c4";
const VILLAIN_TRIM = "#ff4d6d";

/** The two established characters keep a fixed signature mask. */
const SIGNATURE: Record<string, { style: MaskStyle; color: string; trim: string }> = {
  sentinel: { style: "domino", color: "#2f6fe0", trim: "#ffd36b" },
  "the-wraith": { style: "full", color: "#17171f", trim: "#8e6bff" },
};

/** The mask a Power Watch character wears: style, main colour and trim colour. */
export function heroMaskFor(seed: string, alignment: "Hero" | "Villain" | undefined, id?: string): { style: MaskStyle; color: string; trim: string } {
  const signature = id ? SIGNATURE[id.toLowerCase()] : undefined;
  if (signature) return signature;
  const villain = alignment === "Villain";
  const h = hash(`mask:${seed}`);
  const styles = villain ? VILLAIN_STYLES : HERO_STYLES;
  const colors = villain ? VILLAIN_COLORS : HERO_COLORS;
  return {
    style: styles[(h >>> 3) % styles.length],
    color: colors[(h >>> 11) % colors.length],
    trim: villain ? VILLAIN_TRIM : HERO_TRIM,
  };
}
