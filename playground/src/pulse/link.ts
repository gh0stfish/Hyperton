// PulseLink: the only place the playground talks to the PULSE engine.
//
// Every call that can change PULSE state, or that asks PULSE to decide something, goes through `call()`, which records
// it in a trace (method, arguments, the engine's actual return value, who asked: player, scenario, host rule or game).
// The inspector reads that trace for "recent decisions and reactions" and "interaction history", so what it shows is
// exactly what PULSE returned. Read-only inspection goes through `read()`, which is not traced.
import { Pulse, PULSE_VERSION } from "pulse-npc";
import { playgroundPack, worldCard, type WorldOptions } from "./content";

/** Who caused a PULSE call. Shown as a provenance badge everywhere. */
export type Origin = "player" | "scenario" | "host" | "game";

export interface TraceEntry {
  seq: number;
  now: number;
  origin: Origin;
  method: string;
  npcIds: string[];
  args: unknown[];
  result?: unknown;
  error?: string;
  note?: string;
}

// Methods whose calls are traced. Everything else must go through read().
export const TRACED = [
  "registerNpc", "removeNpc", "importNpc", "setRelationship", "setCircumstances", "setFlags", "setAttitudes",
  "react", "reactAll", "interact", "decide", "startConversation", "chooseOption", "endConversation",
  "updateEmotion", "recordEvent", "tick", "tickAll", "pollInitiations", "openInitiation",
  "setWorld", "observe", "inform", "believe", "setPerson", "remember", "exportNpc",
] as const;
export type TracedMethod = (typeof TRACED)[number];

const TRACE_LIMIT = 4000;

export function makePulse(seed: string, world: WorldOptions): Pulse {
  // globalMaxPerDay 4 (PULSE default 8): 20 residents otherwise flood the player's inbox on the first morning.
  return new Pulse({ seed, packs: [playgroundPack()], world: worldCard(world), globalMaxPerDay: 4 });
}

function idsOf(method: string, args: unknown[]): string[] {
  const a0 = args[0] as any;
  switch (method) {
    case "observe":
      return ((a0?.witnesses ?? []) as any[]).map((w) => (typeof w === "string" ? w : w.id));
    case "reactAll":
      return Array.isArray(a0) ? a0 : [];
    case "inform": {
      const from = (args[1] as any)?.from;
      return from && from !== "player" ? [a0, from] : [a0];
    }
    case "setPerson":
      return [a0, args[1] as string];
    case "registerNpc":
      return [a0?.id];
    case "importNpc":
      return [a0?.id];
    case "tickAll":
    case "pollInitiations":
    case "setWorld":
      return [];
    default:
      return typeof a0 === "string" ? [a0] : [];
  }
}

export class PulseLink {
  pulse: Pulse;
  trace: TraceEntry[] = [];
  private seq = 0;
  /** Calls whose results are too bulky or too frequent to keep (tickAll every 15 minutes) are counted, not stored. */
  quiet = new Set<string>(["tickAll"]);
  counts: Record<string, number> = {};

  constructor(pulse: Pulse) {
    this.pulse = pulse;
  }

  get version(): string {
    return PULSE_VERSION;
  }

  /** Call a PULSE method and record it. Errors are recorded and rethrown. */
  call<M extends TracedMethod>(origin: Origin, now: number, method: M, ...args: Parameters<Pulse[M]>): ReturnType<Pulse[M]> {
    this.counts[method] = (this.counts[method] ?? 0) + 1;
    const fn = (this.pulse as any)[method] as (...a: unknown[]) => unknown;
    if (typeof fn !== "function") throw new Error(`PULSE has no method ${method} (installed version ${PULSE_VERSION})`);
    const entry: TraceEntry = { seq: ++this.seq, now, origin, method, npcIds: idsOf(method, args), args: clone(args) };
    try {
      const result = fn.apply(this.pulse, args);
      if (!this.quiet.has(method)) {
        entry.result = clone(result);
        this.push(entry);
      }
      return result as ReturnType<Pulse[M]>;
    } catch (e) {
      entry.error = e instanceof Error ? e.message : String(e);
      this.push(entry);
      throw e;
    }
  }

  /** Same as call(), but a thrown PULSE error comes back as { error } instead (the error is still traced). */
  attempt<M extends TracedMethod>(origin: Origin, now: number, method: M, ...args: Parameters<Pulse[M]>): { ok: true; value: ReturnType<Pulse[M]> } | { ok: false; error: string } {
    try {
      return { ok: true, value: this.call(origin, now, method, ...args) };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Load a PULSE save into this instance (snapshots, save files). */
  importState(state: unknown, now: number): string[] {
    const ids = this.pulse.importState(state, { now });
    this.push({ seq: ++this.seq, now, origin: "game", method: "importState", npcIds: [], args: ["(state)"], result: ids });
    return ids;
  }

  /** Untraced, read-only access for the inspector and the UI. */
  get read(): Pulse {
    return this.pulse;
  }

  private push(e: TraceEntry) {
    this.trace.push(e);
    if (this.trace.length > TRACE_LIMIT) this.trace.splice(0, this.trace.length - TRACE_LIMIT);
  }

  traceFor(npcId: string, limit = 60): TraceEntry[] {
    const out: TraceEntry[] = [];
    for (let i = this.trace.length - 1; i >= 0 && out.length < limit; i--) if (this.trace[i].npcIds.includes(npcId)) out.push(this.trace[i]);
    return out;
  }

  exportTrace(): { seq: number; trace: TraceEntry[]; counts: Record<string, number> } {
    return { seq: this.seq, trace: this.trace.slice(-1000), counts: { ...this.counts } };
  }
  importTrace(t: { seq: number; trace: TraceEntry[]; counts: Record<string, number> } | undefined) {
    this.seq = t?.seq ?? 0;
    this.trace = t?.trace ? [...t.trace] : [];
    this.counts = t?.counts ? { ...t.counts } : {};
  }
}

function clone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}
