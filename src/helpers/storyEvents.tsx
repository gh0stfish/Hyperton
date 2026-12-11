// Story events: what an action actually DID, read off the state before and after it.
//
// Storylines (helpers/storylines) and karma (helpers/karma) listen for these instead of parsing action ids, so a
// crime that went wrong, a rescue that worked or an arrest that happened on the way home all count the same way,
// whichever menu they came from. Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";

export type StoryEventKind =
  | "crime"          // a crime attempt: id, ok, identified
  | "mission"        // a scanner call finished: id, wins, villain, place
  | "arrested"       // taken into custody
  | "prison"         // sentenced
  | "released"
  | "exposed"        // the city learned who is under the mask
  | "awakened"       // a power awakened
  | "persona"        // a masked identity was created (alignment in `tag`)
  | "org"            // founded a crime organisation
  | "business"       // opened a business
  | "company"        // founded a company in the Empire screen
  | "ipo"
  | "bought"         // bought an item (id in `tag`)
  | "used"           // used an item (id in `tag`)
  | "married"
  | "visit";         // arrived somewhere (place in `place`)

export interface StoryEvent {
  kind: StoryEventKind;
  /** Crime id, mission id, item id, alignment... */
  tag?: string;
  ok?: boolean;
  identified?: boolean;
  wins?: number;
  villain?: boolean;
  place?: string;
  /** For crimes: 1–5. */
  severity?: number;
  /** The player was masked (a persona on a scanner call or a villain job). */
  masked?: boolean;
}

const itemBase = (id: string) => id.replace(/-\d.*$/, "").replace(/^gear_/, "");

/** Everything that happened between `prev` and `s` because of `actionId`. Never throws. */
export function deriveEvents(prev: GameState, s: GameState, actionId: string, failed: boolean): StoryEvent[] {
  const out: StoryEvent[] = [];
  try {
    const [type, a, b] = actionId.split(":");
    // Crimes: a new record entry.
    const before = prev.crime?.record?.length ?? 0;
    const rec = s.crime?.record ?? [];
    if ((s.crime?.committed ?? 0) > (prev.crime?.committed ?? 0) && rec.length) {
      const last = rec[rec.length - 1];
      if (rec.length !== before || last.day === s.day) out.push({ kind: "crime", tag: last.id, ok: last.ok, identified: last.caught, place: prev.location, masked: !!s.hero?.persona && s.hero.persona.alignment === "Villain" });
    }
    // Scanner calls and villain jobs: the mission just finished.
    const pm = prev.hero?.patrol?.mission;
    const nm = s.hero?.patrol?.mission;
    if (nm?.done && (!pm || !pm.done || pm.callId !== nm.callId)) {
      out.push({ kind: "mission", tag: nm.missionId, wins: nm.wins, place: nm.place, villain: s.hero?.persona?.alignment === "Villain", masked: !!s.hero?.persona });
    }
    // Law.
    const pc = prev.law?.custody?.stage ?? null;
    const nc = s.law?.custody?.stage ?? null;
    if (!pc && nc && nc !== "fugitive") out.push({ kind: "arrested", tag: s.law?.custody?.charge?.name, severity: s.law?.custody?.charge?.severity });
    if (pc !== "prison" && nc === "prison") out.push({ kind: "prison", tag: s.law?.custody?.charge?.name, severity: s.law?.custody?.charge?.severity });
    if (pc && pc !== "fugitive" && !nc) out.push({ kind: "released" });
    // Identity and powers.
    if (!prev.hero?.exposed && s.hero?.exposed) out.push({ kind: "exposed", tag: s.hero.persona?.alignment ?? "Hero" });
    if (!prev.hero?.power && s.hero?.power && s.powers) out.push({ kind: "awakened", tag: s.hero.power });
    if (!prev.hero?.persona && s.hero?.persona) out.push({ kind: "persona", tag: s.hero.persona.alignment });
    // Money and work.
    if (!prev.crime?.org && s.crime?.org) out.push({ kind: "org", tag: s.crime.org.name });
    if ((s.businesses?.length ?? 0) > (prev.businesses?.length ?? 0)) out.push({ kind: "business", tag: s.businesses[s.businesses.length - 1]?.category });
    if (!prev.empire?.venture && s.empire?.venture) out.push({ kind: "company", tag: s.empire.venture.name });
    if (!prev.empire?.venture?.public && s.empire?.venture?.public) out.push({ kind: "ipo" });
    // Items.
    if (!failed && type === "buy") out.push({ kind: "bought", tag: a });
    if (!failed && type === "item" && a === "use" && b) out.push({ kind: "used", tag: itemBase(b) });
    if (!failed && type === "use" && a) out.push({ kind: "used", tag: itemBase(a) });
    // Love.
    const wasMarried = prev.romance?.bonds?.some((x) => x.stage === "married");
    if (!wasMarried && s.romance?.bonds?.some((x) => x.stage === "married")) out.push({ kind: "married" });
    // Places.
    if (s.location !== prev.location) out.push({ kind: "visit", place: s.location });
  } catch { /* Events are best-effort. */ }
  return out;
}
