import { useMemo } from "react";
import { leadtoolSpec } from "../helpers/comicAvatar";
import type { LeadtoolMood } from "../helpers/comicAvatar";
import { PortraitFrame } from "./PortraitFrame";

interface AvatarProps {
  size?: number;
  mood?: LeadtoolMood;
}

/**
 * Leadtool, your guide: Hyperton's loudest sword-for-hire. Full gunmetal mask with red eye patches and white
 * lenses that emote, twin sword hilts over the shoulders and a gold "Pb" (lead's symbol) on the harness.
 */
export function LeadtoolAvatar({ size = 72, mood = "normal" }: AvatarProps) {
  const spec = useMemo(() => leadtoolSpec(mood), [mood]);
  return <PortraitFrame spec={spec} label="Leadtool, your guide" size={size} variant="bold" />;
}
