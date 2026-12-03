/**
 * HCAS phase 1: the persistent appearance record for an ordinary NPC.
 *
 * The record lives on the NPC's own data (sibling, friend, coworker, parent line) and is saved with the game.
 * `components/AdventurerPortrait` turns it into a comic portrait (helpers/comicAvatar), so the same record always draws
 * the same face. This file has no rendering dependency on purpose: the engine only ever needs to mint or read the record.
 */
export interface NpcAvatar {
  /** Historical style tag kept for save compatibility ("adventurer" was the DiceBear style). */
  style: "adventurer";
  /** Permanent seed. Same style + version + seed always draws the same portrait. */
  seed: string;
  /** Bump only when an NPC's look is changed on purpose (the seed alone never changes by itself). */
  version: number;
}

let fallbackCounter = 0;

/** Random without touching Math.random, so existing game logic and seeded tests keep the exact same random sequence. */
function randomToken(): string {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c && typeof c.getRandomValues === "function") {
    const bytes = c.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  fallbackCounter += 1;
  const tick = typeof performance !== "undefined" ? Math.floor(performance.now() * 1000) : 0;
  return `${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${tick.toString(36)}`;
}

/** Mint the permanent avatar for a brand-new NPC. Call once, when the NPC is created. */
export function newNpcAvatar(): NpcAvatar {
  return { style: "adventurer", seed: `npc-${randomToken()}`, version: 1 };
}

export function isNpcAvatar(value: unknown): value is NpcAvatar {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<NpcAvatar>;
  return v.style === "adventurer" && typeof v.seed === "string" && v.seed.length > 0 && Number.isFinite(v.version);
}

/**
 * The NPC's stored avatar, or - for NPCs saved before HCAS existed - a seed derived from a stable identity
 * (their relationship key), so older saves draw the same face on every load without any migration.
 */
export function resolveNpcAvatar(stored: unknown, legacyIdentity: string): NpcAvatar {
  if (isNpcAvatar(stored)) return stored;
  return { style: "adventurer", seed: `legacy-${legacyIdentity.trim().toLocaleLowerCase()}`, version: 1 };
}