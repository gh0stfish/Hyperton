import { useMemo } from "react";
import { avatarFromSeed, shade } from "../helpers/comicAvatar";
import type { AvatarSpec } from "../helpers/comicAvatar";
import { appearanceToSpec } from "../helpers/playerAppearance";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import type { Suit } from "../helpers/heroSystem";
import { PortraitFrame } from "./PortraitFrame";

/** Your own face, in your own suit: mask, colours, trim and (optionally) a cape. */
export function suitSpec(appearance: PlayerAppearance | null, seed: string, suit: Suit, villain: boolean): AvatarSpec {
  const base = appearance ? appearanceToSpec(appearance, villain ? "smirk" : "grin") : avatarFromSeed(seed);
  return {
    ...base,
    glasses: null,
    headwear: null,
    earrings: null,
    outfit: "suit",
    outfitColor: suit.color.replace("#", ""),
    accentColor: suit.trim.replace("#", ""),
    backdrop: villain ? "halftone" : "burst",
    backdropColor: villain ? "5b4a8a" : base.backdropColor,
    costume: { kind: "mask", style: suit.style, color: suit.color, trim: suit.trim, cape: suit.cape ? shade(suit.color, -0.25) : undefined },
  };
}

interface Props {
  name: string;
  appearance: PlayerAppearance | null;
  seed: string;
  suit: Suit;
  villain?: boolean;
  size?: number;
}

export function SuitPortrait({ name, appearance, seed, suit, villain = false, size = 96 }: Props) {
  const spec = useMemo(() => suitSpec(appearance, seed, suit, villain), [appearance, seed, suit, villain]);
  return <PortraitFrame spec={spec} label={`${name} in costume`} size={size} />;
}
