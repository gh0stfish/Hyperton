// Scenario framework: a scenario is data (id, description, parameters with defaults) plus a run() that sets up a
// situation through real PULSE calls and lets the simulation carry on. The runner snapshots the whole simulation
// first, so a scenario can be reset, and re-run from the same snapshot to check that it reproduces exactly.
//
// To add a scenario: write a ScenarioDef (see scenarios/library.ts) and add it to SCENARIOS there.
import type { Belief } from "pulse-npc";
import type { Simulation, Snapshot } from "../sim/simulation";
import { Rng } from "../sim/rng";
import { ZONE, TILE_METRES } from "../world/town";

export type ParamDef =
  | { key: string; label: string; type: "npc"; default: string; allowPlayer?: boolean; allowNone?: boolean }
  | { key: string; label: string; type: "npcs"; default: string[] }
  | { key: string; label: string; type: "zone"; default: string }
  | { key: string; label: string; type: "number"; default: number; min?: number; max?: number; step?: number }
  | { key: string; label: string; type: "boolean"; default: boolean }
  | { key: string; label: string; type: "text"; default: string }
  | { key: string; label: string; type: "select"; default: string; options: string[] };

export type Params = Record<string, any>;

export interface Table {
  title: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}
export interface ScenarioReport {
  scenarioId: string;
  params: Params;
  startedAt: number;
  endedAt: number;
  lines: string[];
  tables: Table[];
  fingerprint: string;
}

export interface ScenarioCtx {
  sim: Simulation;
  p: Params;
  line(text: string): void;
  table(t: Table): void;
  /** Put NPCs in a place, `distances` metres from a centre spot, and keep them there for `hours`. */
  gather(ids: string[], zone: string, hours: number, distances?: Record<string, number>): void;
  /** Let the simulation run (routines, chats, host gossip, PULSE ticks). */
  follow(hours: number): void;
}

export interface ScenarioDef {
  id: string;
  name: string;
  summary: string;
  tests: string; // what PULSE behaviour this exercises
  params: ParamDef[];
  run(ctx: ScenarioCtx): void;
}

export function defaults(def: ScenarioDef): Params {
  return Object.fromEntries(def.params.map((p) => [p.key, Array.isArray(p.default) ? [...p.default] : p.default]));
}

export function makeCtx(sim: Simulation, p: Params, report: ScenarioReport): ScenarioCtx {
  return {
    sim,
    p,
    line: (text) => {
      report.lines.push(`${sim.clockLabel()}: ${text}`);
      sim.addLog("scenario", text, [], "SCENARIO");
    },
    table: (t) => report.tables.push(t),
    gather: (ids, zone, hours, distances = {}) => {
      const z = ZONE[zone];
      const cx = Math.floor(z.x + z.w / 2) + 0.5, cy = Math.floor(z.y + z.h / 2) + 0.5;
      const rng = new Rng(sim.host.rng);
      ids.forEach((id, i) => {
        if (id === "player") {
          sim.host.player.x = cx;
          sim.host.player.y = cy + 1;
          sim.host.player.away = false;
          return;
        }
        const d = (distances[id] ?? 2 + i * 2) / TILE_METRES;
        const ang = (i / Math.max(1, ids.length)) * Math.PI * 2 + rng.next() * 0.3;
        const x = clampTo(cx + Math.cos(ang) * d, z.x + 0.5, z.x + z.w - 0.5), y = clampTo(cy + Math.sin(ang) * d, z.y + 0.5, z.y + z.h - 0.5);
        sim.hold(id, zone, hours, { x, y });
      });
      sim.host.rng = rng.state;
    },
    follow: (hours) => {
      if (hours > 0) {
        report.lines.push(`${sim.clockLabel()}: the town carries on for ${hours} h`);
        // While the town runs on its own, what happens is the game's and the engine's, not the scenario's.
        const active = sim.activeScenario;
        sim.activeScenario = null;
        try {
          sim.advance(hours);
        } finally {
          sim.activeScenario = active;
        }
      }
    },
  };
}
const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Run a scenario on the live simulation. Returns the report and the snapshot taken just before it started. */
export function runScenario(sim: Simulation, def: ScenarioDef, params: Params): { report: ScenarioReport; before: Snapshot } {
  const before = sim.snapshot();
  const p = { ...defaults(def), ...params };
  const report: ScenarioReport = { scenarioId: def.id, params: p, startedAt: sim.now, endedAt: sim.now, lines: [], tables: [], fingerprint: "" };
  sim.addLog("scenario", `Scenario "${def.name}" started with ${JSON.stringify(p)}`, [], "SCENARIO");
  sim.activeScenario = def.id;
  try {
    def.run(makeCtx(sim, p, report));
  } finally {
    sim.activeScenario = null;
  }
  sim.collectEvents();
  report.endedAt = sim.now;
  report.fingerprint = sim.fingerprint();
  sim.addLog("scenario", `Scenario "${def.name}" finished. State fingerprint ${report.fingerprint}.`, [], "SCENARIO");
  sim.emit();
  return { report, before };
}

/** Restore the snapshot, run the scenario again with the same parameters, and compare the end state. */
export function rerunAndCompare(sim: Simulation, def: ScenarioDef, last: { report: ScenarioReport; before: Snapshot }) {
  sim.restore(last.before);
  const again = runScenario(sim, def, last.report.params);
  const same = again.report.fingerprint === last.report.fingerprint;
  sim.addLog("scenario", same ? `Re-run reproduced the same end state (fingerprint ${again.report.fingerprint}).` : `Re-run DIFFERED: ${last.report.fingerprint} then ${again.report.fingerprint}.`, [], "SCENARIO");
  return { ...again, same };
}

// ---------- reporting helpers (all read PULSE directly) ----------
export function holdersOf(sim: Simulation, f: { subject: string; relation: string; object?: string | null; negated?: boolean }, opts: { includeLies?: boolean } = {}) {
  const rows: Array<{ id: string; b: Belief }> = [];
  for (const id of sim.allNpcIds()) {
    const list = sim.pulse.beliefs(id, { subject: f.subject, relation: f.relation, ...(f.object != null ? { object: f.object } : {}), includeLies: opts.includeLies ?? true });
    for (const b of list) if (!!b.negated === !!f.negated) rows.push({ id, b });
  }
  return rows.sort((a, b) => b.b.confidence - a.b.confidence || (a.id < b.id ? -1 : 1));
}

export function beliefTable(sim: Simulation, title: string, f: { subject: string; relation: string; object?: string | null; negated?: boolean }): Table {
  return {
    title,
    columns: ["NPC", "confidence", "source", "from", "independent origins", "evidence", "flags"],
    rows: holdersOf(sim, f).map(({ id, b }) => [sim.nameOf(id), b.confidence, b.source, b.from ? sim.nameOf(b.from) : "", b.origins.join(" "), b.evidence, flags(b)]),
  };
}
export function flags(b: Belief): string {
  return [b.locked && "locked", b.secret && "secret", b.isLie && (b.exposed ? "lie (exposed)" : "lie"), b.rule && `rule ${b.rule}`].filter(Boolean).join(", ");
}
export function emotionLine(sim: Simulation, id: string): string {
  const e = sim.pulse.getEmotion(id, { now: sim.now });
  const top = Object.entries(e.values).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${Math.round(v)}`).join(", ");
  return `${e.label} (mood ${Math.round(e.mood)}; ${top || "nothing strong"})`;
}
