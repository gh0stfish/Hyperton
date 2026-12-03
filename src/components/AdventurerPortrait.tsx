import { useMemo, type ReactNode } from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import type { PortraitKind } from "../helpers/relationships";
import type { NpcAvatar } from "../helpers/npcAvatar";
import styles from "./AdventurerPortrait.module.css";

type AdventurerOptions = NonNullable<Parameters<typeof createAvatar<typeof adventurer>>[1]>;

const pad = (n: number) => String(n).padStart(2, "0");
const LONG_HAIR = Array.from({ length: 26 }, (_, i) => `long${pad(i + 1)}`);
const SHORT_HAIR = Array.from({ length: 19 }, (_, i) => `short${pad(i + 1)}`);
/** Natural hair colours only, so ordinary citizens never read as heroes or villains. */
const NATURAL_HAIR = ["ac6511", "cb6820", "ab2a18", "e5d7a3", "b9a05f", "796a45", "6a4e35", "562306", "0e0e0e"];
const GREY_HAIR = ["afafaf"];
/** The existing comic backdrop palette, so portraits keep the look of the rest of the UI. */
const BACKDROP = ["ff9aa8", "8ad6ff", "ffd36b", "9be3a8", "c8a8ff", "ffb36b"];

/** Relatives have a known gender in the data, so their look is steered by it. Everyone else is left to the seed. */
function lookFor(kind: PortraitKind): Partial<Record<string, unknown>> {
  const feminine = kind === "mother" || kind === "grandmother" || kind === "sister";
  const masculine = kind === "father" || kind === "grandfather" || kind === "brother";
  const elder = kind === "grandmother" || kind === "grandfather";
  return {
    ...(feminine ? { hair: LONG_HAIR, features: ["blush", "birthmark", "freckles"] } : {}),
    ...(masculine ? { hair: SHORT_HAIR, earringsProbability: 0 } : {}),
    // PULSE dating residents: a stronger, consistent female/male read (hair, earrings, blush vs stubble).
    ...(kind === "woman" ? { hair: LONG_HAIR, hairProbability: 100, features: ["blush", "birthmark", "freckles"], featuresProbability: 30, earringsProbability: 45 } : {}),
    ...(kind === "man" ? { hair: SHORT_HAIR, hairProbability: 100, features: ["mustache", "birthmark", "freckles"], featuresProbability: 25, earringsProbability: 0 } : {}),
    hairColor: elder ? GREY_HAIR : NATURAL_HAIR,
    ...(elder ? { glassesProbability: 60 } : {}),
  };
}

const CACHE_LIMIT = 400;
const cache = new Map<string, string>();

/** Portraits are generated locally (no network) and memoised, so a seed is only ever drawn once per session. */
function portraitUri(avatar: NpcAvatar, kind: PortraitKind): string {
  const key = `${avatar.style}:${avatar.version}:${avatar.seed}:${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const options = { seed: avatar.seed, backgroundColor: BACKDROP, radius: 0, ...lookFor(kind) } as AdventurerOptions;
  const uri = createAvatar(adventurer, options).toDataUri();
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, uri);
  return uri;
}

interface AdventurerPortraitProps {
  /** Shown to screen readers only. The face comes from `avatar`. */
  name: string;
  kind: PortraitKind;
  avatar: NpcAvatar;
  size?: number;
  /** Optional artwork drawn over the face in the same 762x762 space as the portrait (used for hero and villain masks). */
  overlay?: ReactNode;
}

/** Head-and-shoulders portrait of an ordinary NPC, drawn by DiceBear Adventurer from the NPC's saved avatar record. */
export function AdventurerPortrait({ name, kind, avatar, size = 56, overlay }: AdventurerPortraitProps) {
  const { style, version, seed } = avatar;
  const src = useMemo(() => portraitUri({ style, version, seed }, kind), [style, version, seed, kind]);
  return (
    <span className={styles.frame} style={{ width: size, height: size }} role="img" aria-label={`Portrait of ${name}`}>
      <img className={styles.image} src={src} width={size} height={size} alt="" draggable={false} />
      {overlay ? <span className={styles.overlay} aria-hidden="true">{overlay}</span> : null}
    </span>
  );
}