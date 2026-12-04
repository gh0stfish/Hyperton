import { useMemo } from "react";
import type { PortraitKind } from "../helpers/relationships";
import type { NpcAvatar } from "../helpers/npcAvatar";
import { avatarFromSeed, withExpression } from "../helpers/comicAvatar";
import type { Expression } from "../helpers/comicAvatar";
import { PortraitFrame } from "./PortraitFrame";

interface AdventurerPortraitProps {
  /** Shown to screen readers only. The face comes from `avatar`. */
  name: string;
  kind: PortraitKind;
  avatar: NpcAvatar;
  size?: number;
  /** Show the NPC's current mood (PULSE emotion) instead of their resting face. */
  expression?: Expression;
  /** Age in years, when known, so relatives look their age. */
  age?: number;
}

/**
 * Head-and-shoulders portrait of an ordinary NPC, drawn by the comic avatar system from the NPC's saved avatar seed.
 * (The name is historical: these used to be DiceBear "Adventurer" portraits. Saved seeds still draw a stable face.)
 */
export function AdventurerPortrait({ name, kind, avatar, size = 56, expression, age }: AdventurerPortraitProps) {
  const { version, seed } = avatar;
  const spec = useMemo(() => {
    const base = avatarFromSeed(`${seed}:${version}`, kind, age);
    return expression ? withExpression(base, expression) : base;
  }, [seed, version, kind, expression, age]);
  return <PortraitFrame spec={spec} label={`Portrait of ${name}`} size={size} />;
}
