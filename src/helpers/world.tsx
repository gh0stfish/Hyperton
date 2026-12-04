// Where things are, when they're open, and who gets in. The map is grouped by district; some places are restricted
// (invitation, reputation, a court order) and some only exist for you once you've earned them.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { BALANCE } from "./balance";
import { govInvite } from "./origins";
import { inCustody, isFugitive, lawOf } from "./law";

export const DISTRICTS: { id: string; name: string; places: string[] }[] = [
  { id: "home", name: "Your neighbourhood", places: ["home", "park", "shop", "restaurant", "salon"] },
  { id: "downtown", name: "Downtown", places: ["downtown", "bank", "jobber", "pawnshop", "powerwatch", "police", "court"] },
  { id: "research", name: "Research district", places: ["lab", "hospital", "techhub", "rnd", "govlab"] },
  { id: "training", name: "Training & studios", places: ["gym", "dojo", "studio"] },
  { id: "edge", name: "Industrial edge", places: ["workshop", "scrapyard", "hideout", "orghq", "prison"] },
];

const HOURS: Record<string, [number, number] | "always"> = {
  home: "always", hospital: "always", police: "always", prison: "always", govlab: "always", orghq: "always",
  park: [5, 22], shop: [7, 22], lab: [8, 18], gym: [6, 23], studio: [9, 23], techhub: [8, 21], restaurant: [7, 23],
  bank: [9, 16], jobber: [8, 19], downtown: [8, 26], pawnshop: [9, 20], salon: [9, 19],
  powerwatch: [8, 20], court: [9, 17], dojo: [7, 22], workshop: [9, 21], scrapyard: [7, 19], rnd: [9, 18], hideout: [18, 28],
};

/** Opening hours, as [open, close) with close past 24 meaning after midnight. */
export function placeHours(id: string): [number, number] | "always" {
  return HOURS[id] ?? "always";
}

export function isOpenAt(id: string, hour: number): boolean {
  const h = placeHours(id);
  if (h === "always") return true;
  const x = ((hour % 24) + 24) % 24;
  const [o, c] = h;
  return c > 24 ? x >= o || x < c - 24 : x >= o && x < c;
}

const fmt = (h: number) => { const x = h % 24; return x === 0 ? "midnight" : x === 12 ? "noon" : x < 12 ? `${x} AM` : `${x - 12} PM`; };
export function hoursLabel(id: string): string {
  const h = placeHours(id);
  if (h === "always") return id === "home" ? "" : "Open 24 hours";
  return `Open ${fmt(h[0])}–${fmt(h[1])}`;
}

export interface Access { ok: boolean; reason?: string; hidden?: boolean }

/** Whether you may travel to a place at all (opening hours are checked separately). */
export function placeAccess(s: GameState, id: string): Access {
  const c = s.crime;
  const rep = c?.rep ?? 0;
  switch (id) {
    case "prison":
      return inCustody(s) && lawOf(s).custody!.stage === "prison" ? { ok: true } : { ok: false, reason: "Only by court order" };
    case "govlab":
      return govInvite(s) ? { ok: true } : { ok: false, reason: "Restricted · invitation only" };
    case "hideout":
      return rep >= BALANCE.crime.hideoutRep || !!c?.org ? { ok: true } : { ok: false, reason: `Nobody there talks to strangers · criminal rep ${BALANCE.crime.hideoutRep}` };
    case "orghq":
      return c?.org ? { ok: true } : { ok: false, hidden: true, reason: "You don't run an organisation" };
    case "police":
    case "court":
    case "powerwatch":
      if (isFugitive(s) && id !== "police") return { ok: false, reason: "You'd be arrested on sight" };
      return { ok: true };
    default:
      return { ok: true };
  }
}

/** Display name: your organisation's HQ is named after it. */
export function placeDisplayName(s: GameState, id: string, fallback: string): string {
  if (id === "orghq" && s.crime?.org) return `${s.crime.org.name} HQ`;
  return fallback;
}

/** While held or in prison, you go nowhere. */
export function travelLock(s: GameState): string | null {
  if (!inCustody(s)) return null;
  return lawOf(s).custody!.stage === "prison" ? "You're serving a sentence. The only way out is the gate, or over the wall." : "You're in police custody until your court hearing.";
}
