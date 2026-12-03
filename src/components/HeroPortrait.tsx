import { heroMaskFor } from "../helpers/heroMask";
import { AdventurerPortrait } from "./AdventurerPortrait";

const INK = "#080e20";
/** Eye centres in the Adventurer portrait's 762x762 space. The face looks slightly to the left of centre. */
const EYE_L = "M180 410 a58 54 0 1 0 116 0 a58 54 0 1 0 -116 0Z";
const EYE_R = "M340 410 a58 54 0 1 0 116 0 a58 54 0 1 0 -116 0Z";
const DOMINO = "M146 405 Q198 330 318 358 Q438 330 490 405 Q492 484 424 496 Q364 502 318 456 Q272 502 212 496 Q144 484 146 405Z";

type Mask = ReturnType<typeof heroMaskFor>;

function Shapes({ style, color, trim }: Mask) {
  const line = { stroke: INK, strokeWidth: 12, strokeLinejoin: "round" as const };
  switch (style) {
    case "domino":
      return <path fillRule="evenodd" fill={color} {...line} d={`${DOMINO} ${EYE_L} ${EYE_R}`} />;
    case "cat":
      return (
        <g {...line}>
          <path fill={color} d="M168 372 L150 226 L270 318Z" />
          <path fill={color} d="M468 372 L486 226 L366 318Z" />
          <path fill={trim} stroke="none" opacity="0.55" d="M176 336 L168 262 L226 312Z" />
          <path fill={trim} stroke="none" opacity="0.55" d="M460 336 L468 262 L410 312Z" />
          <path fillRule="evenodd" fill={color} d={`${DOMINO} ${EYE_L} ${EYE_R}`} />
        </g>
      );
    case "visor":
      return (
        <g {...line}>
          <rect x="140" y="340" width="356" height="150" rx="64" fill={color} />
          <rect x="176" y="368" width="284" height="22" rx="11" fill={trim} stroke="none" opacity="0.5" />
          <path d="M318 340 V490" fill="none" opacity="0.4" />
        </g>
      );
    case "half":
      return (
        <g {...line}>
          <path fill={color} d="M150 478 Q320 430 496 478 Q504 590 330 650 Q158 590 150 478Z" />
          <g stroke={trim} strokeWidth="9" strokeLinecap="round" opacity="0.6" fill="none">
            <path d="M250 520 H400" />
            <path d="M236 556 H414" />
            <path d="M256 592 H394" />
          </g>
        </g>
      );
    case "bandana":
      return (
        <g {...line}>
          <path fill={color} d="M146 470 Q320 520 496 470 L476 580 Q330 680 170 580Z" />
          <path fill={color} d="M496 470 L560 440 L548 520 L488 512Z" />
          <g fill={trim} stroke="none" opacity="0.7">
            <circle cx="236" cy="528" r="12" />
            <circle cx="322" cy="552" r="12" />
            <circle cx="408" cy="528" r="12" />
            <circle cx="280" cy="596" r="12" />
            <circle cx="364" cy="596" r="12" />
          </g>
        </g>
      );
    case "full":
      return (
        <g {...line}>
          <ellipse cx="326" cy="400" rx="206" ry="252" fill={color} />
          <path d="M326 170 V318" stroke={trim} strokeWidth="26" strokeLinecap="round" opacity="0.55" fill="none" />
          <path d="M196 392 Q236 352 292 404 Q240 430 196 392Z" fill={INK} stroke="none" />
          <path d="M456 392 Q416 352 360 404 Q412 430 456 392Z" fill={INK} stroke="none" />
          <path d="M266 560 Q326 592 386 560" stroke={trim} strokeWidth="14" strokeLinecap="round" opacity="0.5" fill="none" />
        </g>
      );
  }
}

interface HeroPortraitProps {
  /** The character's name, for screen readers. */
  name: string;
  /** Their saved avatar seed (HeroRecord.avatarSeed). Falls back to the name. */
  seed?: string;
  alignment?: "Hero" | "Villain";
  /** The character id, so Sentinel and The Wraith keep their signature masks. */
  id?: string;
  size?: number;
}

/** A Power Watch hero or villain: the normal NPC portrait for their seed, with their own mask drawn over it. */
export function HeroPortrait({ name, seed, alignment, id, size = 56 }: HeroPortraitProps) {
  const avatarSeed = seed || name;
  const mask = heroMaskFor(avatarSeed, alignment, id);
  return (
    <AdventurerPortrait
      name={name}
      kind="friend"
      avatar={{ style: "adventurer", seed: avatarSeed, version: 1 }}
      size={size}
      overlay={
        <svg viewBox="0 0 762 762" focusable="false">
          <Shapes {...mask} />
        </svg>
      }
    />
  );
}
