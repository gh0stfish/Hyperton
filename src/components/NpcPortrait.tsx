import type { PortraitKind } from "../helpers/relationships";
import styles from "./NpcPortrait.module.css";

const SKIN = ["#f6d5b8", "#eab98f", "#d79a6c", "#b97a4f", "#8d5a3a", "#6b4128"];
const HAIR = ["#1f1a17", "#4a2e1b", "#8a5a2b", "#c99a3f", "#b5472e", "#3a3f52"];
const BACKDROP = ["#ff9aa8", "#8ad6ff", "#ffd36b", "#9be3a8", "#c8a8ff", "#ffb36b"];
const SHIRT = ["#e0243b", "#1593c4", "#2fa56b", "#7b4fd1", "#d98a00", "#34425f"];
const INK = "#080e20";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T,>(list: T[], h: number, shift: number): T => list[((h >>> shift) & 0xffff) % list.length];

interface PortraitProps {
  name: string;
  kind: PortraitKind;
  size?: number;
}

/** A comic-style portrait drawn from the person's name, so every character looks consistent and distinct. */
export function NpcPortrait({ name, kind, size = 56 }: PortraitProps) {
  const h = hash(name);
  const elder = kind === "grandmother" || kind === "grandfather";
  const feminine = kind === "mother" || kind === "grandmother" || kind === "sister" || (kind !== "father" && kind !== "grandfather" && kind !== "brother" && h % 2 === 0);
  const skin = pick(SKIN, h, 2);
  const hair = elder ? "#b9bdc9" : pick(HAIR, h, 5);
  const bg = pick(BACKDROP, h, 8);
  const shirt = pick(SHIRT, h, 11);
  const style = (h >>> 14) % 3; // hairstyle variant
  const glasses = elder || (h >>> 17) % 4 === 0;

  return (
    <span className={styles.frame} style={{ width: size, height: size }} role="img" aria-label={`Portrait of ${name}`}>
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <rect width="100" height="100" fill={bg} />
        <circle cx="18" cy="20" r="3" fill="#fff" opacity="0.5" />
        <circle cx="84" cy="30" r="2" fill="#fff" opacity="0.5" />
        {feminine && <path d="M25 48 Q22 86 36 88 L64 88 Q78 86 75 48 Q72 16 50 16 Q28 16 25 48Z" fill={hair} stroke={INK} strokeWidth="2" />}
        <path d="M8 100 Q12 74 50 72 Q88 74 92 100Z" fill={shirt} stroke={INK} strokeWidth="2.5" />
        <rect x="42" y="62" width="16" height="14" rx="4" fill={skin} stroke={INK} strokeWidth="2" />
        <ellipse cx="50" cy="46" rx="20" ry="23" fill={skin} stroke={INK} strokeWidth="2.5" />
        {style === 0 && <path d="M29 44 Q29 21 50 21 Q71 21 71 44 Q62 32 50 32 Q38 32 29 44Z" fill={hair} stroke={INK} strokeWidth="2" />}
        {style === 1 && <path d="M29 46 Q26 20 50 19 Q74 20 71 46 Q66 30 56 30 Q44 38 29 46Z" fill={hair} stroke={INK} strokeWidth="2" />}
        {style === 2 && (
          <g fill={hair} stroke={INK} strokeWidth="2">
            <circle cx="36" cy="28" r="9" />
            <circle cx="50" cy="23" r="10" />
            <circle cx="64" cy="28" r="9" />
          </g>
        )}
        <circle cx="42" cy="48" r="2.6" fill={INK} />
        <circle cx="58" cy="48" r="2.6" fill={INK} />
        {glasses && (
          <g fill="none" stroke={INK} strokeWidth="2">
            <circle cx="42" cy="48" r="6.5" />
            <circle cx="58" cy="48" r="6.5" />
            <path d="M48.5 48 H51.5" />
          </g>
        )}
        <path d="M43 58 Q50 65 57 58" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}