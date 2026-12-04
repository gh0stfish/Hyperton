// Save files: download a life as a .json file and load it back, on this device or another.
// The file wraps the same snapshot the browser save uses, so anything hydrate() can read, this can too.

import { hydrate } from "./gameEngine";
import type { GameSnapshot } from "./gameEngine";

export const SAVE_FORMAT = "hyperton-save";
export const SAVE_FILE_VERSION = 1;

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  savedAt: string;
  snapshot: GameSnapshot;
}

export function exportSave(snap: GameSnapshot, now = new Date()): string {
  const file: SaveFile = { format: SAVE_FORMAT, version: SAVE_FILE_VERSION, savedAt: now.toISOString(), snapshot: snap };
  return JSON.stringify(file);
}

export function saveFileName(snap: GameSnapshot): string {
  const who = (snap.state.name || "life").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "life";
  return `hyperton-${who}-day-${snap.state.day}.json`;
}

export type ParsedSave = { ok: true; snapshot: GameSnapshot } | { ok: false; error: string };

/** Read a save file (or a raw snapshot copied out of the browser) back into a playable snapshot. */
export function parseSaveFile(text: string): ParsedSave {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: "That file isn't a Hyperton save (it isn't valid JSON)." }; }
  if (!data || typeof data !== "object") return { ok: false, error: "That file isn't a Hyperton save." };
  const wrapped = data as Partial<SaveFile>;
  if (wrapped.format === SAVE_FORMAT && typeof wrapped.version === "number" && wrapped.version > SAVE_FILE_VERSION) {
    return { ok: false, error: "That save comes from a newer version of Hyperton. Update the game and try again." };
  }
  const snap = (wrapped.format === SAVE_FORMAT ? wrapped.snapshot : data) as Partial<GameSnapshot> | undefined;
  if (!snap || typeof snap !== "object" || !snap.state || typeof snap.state !== "object" || !(snap.state as { lore?: unknown }).lore) {
    return { ok: false, error: "That file doesn't contain a life to load." };
  }
  try {
    const state = hydrate(snap.state);
    return { ok: true, snapshot: { ...(snap as GameSnapshot), state, entries: Array.isArray(snap.entries) ? snap.entries : [] } };
  } catch {
    return { ok: false, error: "That save is damaged and can't be loaded." };
  }
}
