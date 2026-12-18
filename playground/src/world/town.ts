// The town map. Everything here is game data (the host side): PULSE knows nothing about places, it only receives place
// names in observe() facts. Add a location by adding a zone; add an interactive object by adding to OBJECTS.

import { PERCEPTION } from "pulse-npc";

/** PULSE's own perception range (metres): past it, observe() witnesses are not even considered by the game. */
export const PERCEPTION_RANGE_M = PERCEPTION.range;
export const TILE_METRES = 2; // one map tile is 2 m, so PULSE's 40 m perception range is 20 tiles
export const MAP_W = 48;
export const MAP_H = 32;

export type ZoneKind = "outdoor" | "indoor" | "home";
export interface Zone {
  id: string;
  name: string;
  kind: ZoneKind;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  door?: { x: number; y: number }; // tile in front of the entrance (indoor and homes)
}

export const ZONES: Zone[] = [
  { id: "park", name: "Willow Park", kind: "outdoor", x: 1, y: 1, w: 19, h: 11, color: "#bfe3a8" },
  { id: "street", name: "Main Street", kind: "outdoor", x: 0, y: 13, w: 48, h: 5, color: "#d8d4cc" },
  { id: "plaza", name: "Lantern Plaza", kind: "outdoor", x: 17, y: 19, w: 14, h: 12, color: "#efe2c4" },
  { id: "diner", name: "Blue Kettle Diner", kind: "indoor", x: 31, y: 2, w: 15, h: 10, color: "#f4c9a8", door: { x: 38, y: 12 } },
  { id: "apartments", name: "Elm Apartments", kind: "home", x: 22, y: 2, w: 7, h: 10, color: "#c9c3e6", door: { x: 25, y: 12 } },
  { id: "house_rowan", name: "Rowan House", kind: "home", x: 1, y: 20, w: 7, h: 5, color: "#e6c3c3", door: { x: 4, y: 18 } },
  { id: "house_birch", name: "Birch House", kind: "home", x: 9, y: 20, w: 7, h: 5, color: "#c3dde6", door: { x: 12, y: 18 } },
  { id: "house_cedar", name: "Cedar House", kind: "home", x: 1, y: 26, w: 7, h: 5, color: "#e6dec3", door: { x: 4, y: 25 } },
  { id: "house_oak", name: "Oak House", kind: "home", x: 33, y: 20, w: 6, h: 5, color: "#d3e6c3", door: { x: 36, y: 18 } },
  { id: "house_pine", name: "Pine House", kind: "home", x: 40, y: 20, w: 7, h: 5, color: "#e6c3dc", door: { x: 43, y: 18 } },
  { id: "house_ash", name: "Ash House", kind: "home", x: 33, y: 26, w: 14, h: 5, color: "#c3c9e6", door: { x: 39, y: 25 } },
];
export const ZONE = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<string, Zone>;

export interface TownObject {
  id: string;
  name: string;
  zone: string;
  x: number;
  y: number;
  glyph: string;
  actions: Array<{ id: string; label: string }>;
}

// Object actions are resolved in sim/player.ts (each one becomes real PULSE calls: observe, react, inform...).
export const OBJECTS: TownObject[] = [
  { id: "tip_jar", name: "Tip jar", zone: "diner", x: 35, y: 4, glyph: "$", actions: [{ id: "leave_tip", label: "Leave a tip" }, { id: "take_tips", label: "Take the tips" }] },
  { id: "jukebox", name: "Jukebox", zone: "diner", x: 44, y: 3, glyph: "J", actions: [{ id: "play_music", label: "Play a song" }] },
  { id: "pond", name: "Duck pond", zone: "park", x: 8, y: 5, glyph: "~", actions: [{ id: "feed_ducks", label: "Feed the ducks" }] },
  { id: "bin", name: "Litter bin", zone: "park", x: 15, y: 9, glyph: "B", actions: [{ id: "pick_litter", label: "Pick up litter" }, { id: "litter", label: "Drop litter" }] },
  { id: "bench", name: "Park bench", zone: "park", x: 4, y: 9, glyph: "=", actions: [{ id: "sit_wait", label: "Sit and wait an hour" }] },
  { id: "notice_board", name: "Notice board", zone: "plaza", x: 19, y: 20, glyph: "N", actions: [{ id: "post_notice", label: "Post a notice (tell everyone here)" }] },
  { id: "fountain", name: "Fountain", zone: "plaza", x: 24, y: 25, glyph: "o", actions: [{ id: "toss_coin", label: "Toss a coin" }] },
  { id: "mailbox", name: "Mailbox", zone: "street", x: 30, y: 14, glyph: "M", actions: [{ id: "shout", label: "Shout at the mailbox" }] },
];

export function zoneAt(x: number, y: number): Zone {
  // Buildings first (they sit inside nothing else), then outdoor areas; anything else counts as the street.
  const inside = (z: Zone) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h;
  return ZONES.find((z) => z.kind !== "outdoor" && inside(z)) ?? ZONES.find((z) => z.kind === "outdoor" && inside(z)) ?? ZONE.street;
}

/** Distance in metres between two tile positions. */
export function metres(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y) * TILE_METRES;
}

/** Whether someone at `b` can see what happens at `a`: same building, or both outdoors within PULSE's perception range. */
export function canSee(aZone: Zone, bZone: Zone): boolean {
  if (aZone.kind === "outdoor" && bZone.kind === "outdoor") return true;
  return aZone.id === bZone.id;
}
