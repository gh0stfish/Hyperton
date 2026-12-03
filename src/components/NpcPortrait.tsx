import { useMemo } from "react";
import type { PortraitKind } from "../helpers/relationships";
import { avatarFromSeed } from "../helpers/comicAvatar";
import { PortraitFrame } from "./PortraitFrame";

interface PortraitProps {
  name: string;
  kind: PortraitKind;
  size?: number;
}

/** A comic-style portrait drawn from the person's name, so every character looks consistent and distinct. */
export function NpcPortrait({ name, kind, size = 56 }: PortraitProps) {
  const spec = useMemo(() => avatarFromSeed(`name:${name}`, kind), [name, kind]);
  return <PortraitFrame spec={spec} label={`Portrait of ${name}`} size={size} />;
}
