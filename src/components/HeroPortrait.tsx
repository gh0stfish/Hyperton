import { useMemo } from "react";
import { heroMaskFor } from "../helpers/heroMask";
import { SENTINEL_SPEC, WRAITH_SPEC, heroSpec, leadtoolSpec, ninjaSpec } from "../helpers/comicAvatar";
import type { AvatarSpec } from "../helpers/comicAvatar";
import { PortraitFrame } from "./PortraitFrame";

interface HeroPortraitProps {
  /** The character's name, for screen readers. */
  name: string;
  /** Their saved avatar seed (HeroRecord.avatarSeed). Falls back to the name. */
  seed?: string;
  alignment?: "Hero" | "Villain";
  /** The character id, so the canon characters keep their signature looks. */
  id?: string;
  size?: number;
}

/** Canon characters have hand-designed costumes; everyone else wears a mask in their own colours. */
export function heroAvatarSpec(id: string | undefined, seed: string, alignment?: "Hero" | "Villain"): AvatarSpec {
  switch (id?.toLowerCase()) {
    case "sentinel":
      return SENTINEL_SPEC;
    case "leadtool":
      return leadtoolSpec("smug");
    case "the-wraith":
      return WRAITH_SPEC;
    case "the-elbow":
      return ninjaSpec("the-elbow", true);
  }
  return heroSpec(seed, heroMaskFor(seed, alignment, id), alignment);
}

/** A Power Watch hero or villain portrait. */
export function HeroPortrait({ name, seed, alignment, id, size = 56 }: HeroPortraitProps) {
  const avatarSeed = seed || name;
  const spec = useMemo(() => heroAvatarSpec(id, avatarSeed, alignment), [id, avatarSeed, alignment]);
  return <PortraitFrame spec={spec} label={`Portrait of ${name}`} size={size} />;
}
