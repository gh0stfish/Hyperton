import { useMemo } from "react";
import type { Expression } from "../helpers/comicAvatar";
import { appearanceToSpec } from "../helpers/playerAppearance";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import { PortraitFrame } from "./PortraitFrame";

interface PlayerPortraitProps {
  /** Shown to screen readers only. */
  name: string;
  appearance: PlayerAppearance;
  size?: number;
  /** Hide the comic frame (border and shadow), e.g. for a thumbnail inside a button. */
  bare?: boolean;
  /** Override the saved expression (the HUD shows the player's current mood). */
  expression?: Expression;
}

/** The main character's portrait, built from the parts the player chose. */
export function PlayerPortrait({ name, appearance, size = 72, bare = false, expression }: PlayerPortraitProps) {
  const spec = useMemo(() => appearanceToSpec(appearance, expression), [appearance, expression]);
  return <PortraitFrame spec={spec} label={`Portrait of ${name}`} size={size} variant={bare ? "bare" : "default"} />;
}
