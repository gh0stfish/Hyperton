import { useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import { adventurer } from "@dicebear/collection";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import styles from "./PlayerPortrait.module.css";

type AdventurerOptions = NonNullable<Parameters<typeof createAvatar<typeof adventurer>>[1]>;

const CACHE_LIMIT = 300;
const cache = new Map<string, string>();

/** Drawn locally (no network) and memoised, so each combination of parts is only ever drawn once per session. */
function portraitUri(a: PlayerAppearance): string {
  const key = JSON.stringify(a);
  const hit = cache.get(key);
  if (hit) return hit;
  const options = {
    seed: "player",
    radius: 0,
    backgroundColor: [a.backdrop],
    hair: [a.hair],
    hairProbability: 100,
    hairColor: [a.hairColor],
    skinColor: [a.skinColor],
    eyes: [a.eyes],
    eyebrows: [a.eyebrows],
    mouth: [a.mouth],
    glasses: [a.glasses ?? "variant01"],
    glassesProbability: a.glasses ? 100 : 0,
    earrings: [a.earrings ?? "variant01"],
    earringsProbability: a.earrings ? 100 : 0,
    features: [a.feature ?? "blush"],
    featuresProbability: a.feature ? 100 : 0,
  } as unknown as AdventurerOptions;
  const uri = createAvatar(adventurer, options).toDataUri();
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
  cache.set(key, uri);
  return uri;
}

interface PlayerPortraitProps {
  /** Shown to screen readers only. */
  name: string;
  appearance: PlayerAppearance;
  size?: number;
  /** Hide the comic frame (border and shadow), e.g. for a thumbnail inside a button. */
  bare?: boolean;
}

/** The main character's portrait, built from the parts the player chose. */
export function PlayerPortrait({ name, appearance, size = 72, bare = false }: PlayerPortraitProps) {
  const src = useMemo(() => portraitUri(appearance), [appearance]);
  return (
    <span className={`${styles.frame} ${bare ? styles.bare : ""}`} style={{ width: size, height: size }} role="img" aria-label={`Portrait of ${name}`}>
      <img className={styles.image} src={src} width={size} height={size} alt="" draggable={false} />
    </span>
  );
}
