// The town simulation: the game side of the PULSE integration ("PULSE decides; the game acts").
//
// The game owns: the clock, the map, where people are, who is near whom, visitors arriving and leaving, the player's
// inbox and the event log. PULSE owns: personality, emotions, memories, beliefs, who-knows-whom values, decisions,
// reactions and conversations. Everything the playground adds on top of PULSE (routines, the chat scheduler, the host
// gossip driver, the host social rules) is in this file, is seeded, and is labelled HOST in the log.
import type { Pulse, Belief, Initiation } from "pulse-npc";
import { makePulse, PulseLink, type Origin } from "../pulse/link";
import { RESIDENTS, VISITORS, TOURIST_NAMES, peopleFor, type NpcDef, type Block } from "../world/npcs";
import { ZONE, ZONES, zoneAt, metres, canSee, PERCEPTION_RANGE_M } from "../world/town";
import { worldCard } from "../pulse/content";
import { Rng, seedState, fingerprint } from "./rng";

export const TICK_HOURS = 0.25; // one tick is 15 game minutes
export const TICKS_PER_DAY = 24 / TICK_HOURS;
export const START_NOW = 7; // day 0, 07:00

export interface Settings {
  /** Host gossip driver: when two NPCs chat, the initiator may tell the other one thing it believes (stand-in for PULSE 3.0 step 5). */
  gossip: boolean;
  gossipChance: number;
  /** Host social rules: first meetings create an acquaintance; chats raise closeness (PULSE never changes `people` itself). */
  socialRules: boolean;
  /** Host social rule: how much each chat raises closeness. */
  closenessPerChat: number;
  /** Chance per tick that an idle NPC tries to start a chat with someone nearby. */
  chatChance: number;
  /** World rule passed to PULSE: may NPCs lie about locked story facts? */
  canLie: boolean;
}
export const DEFAULT_SETTINGS: Settings = { gossip: true, gossipChance: 0.45, socialRules: true, closenessPerChat: 2, chatChance: 0.3, canLie: false };

export interface NpcPos {
  x: number;
  y: number;
  px: number; // previous tick's position, for smooth drawing
  py: number;
  zone: string; // a zone id, or "away"
  doing: string;
}
export interface Hold {
  zone: string;
  until: number;
  x?: number;
  y?: number;
}
export interface InboxItem {
  at: number;
  npcId: string;
  threadId: string;
  kind: string;
  preview: string;
  opened: boolean;
}
export interface VisitorPresence {
  defId: string;
  name: string;
  tier: "returning" | "transient";
  leaveAt: number;
}
export interface HostState {
  seed: string;
  now: number;
  tick: number;
  rng: number;
  settings: Settings;
  pos: Record<string, NpcPos>;
  holds: Record<string, Hold>;
  outings: Record<string, { key: string; zone: string }>;
  lastChat: Record<string, number>;
  told: Record<string, number>;
  visitors: { archive: Record<string, unknown>; present: Record<string, VisitorPresence>; touristSeq: number };
  player: { x: number; y: number; items: string[]; away: boolean };
  inbox: InboxItem[];
}

/** Where a log line's information comes from. ENGINE = PULSE's own output; GAME/PLAYER/SCENARIO = supplied to PULSE; HOST = a playground rule. */
export type Provenance = "ENGINE" | "GAME" | "PLAYER" | "HOST" | "SCENARIO";
export interface LogEntry {
  seq: number;
  now: number;
  kind: string;
  text: string;
  npcs: string[];
  prov: Provenance;
  detail?: unknown;
}

export interface Snapshot {
  pulse: ReturnType<Pulse["exportState"]>;
  host: HostState;
  trace: ReturnType<PulseLink["exportTrace"]>;
  logLen: number;
  logSeq: number;
}

export interface SaveFile {
  format: "pulse-playground-save";
  version: 1;
  pulseVersion: string;
  pulseCommit: string;
  savedAt: number;
  pulse: ReturnType<Pulse["exportState"]>;
  host: HostState;
  log: LogEntry[];
  logSeq: number;
  trace: ReturnType<PulseLink["exportTrace"]>;
}

const BORING_RELATIONS = new Set(["seen_at", "chat_with", "argue_with"]);
const NEWS_TAGS = new Set(["theft", "crime", "suspicious", "violence", "conflict", "kindness", "generosity", "reckless", "secret", "rumour"]);
const PUBLIC_ZONES: Array<[string, number]> = [["plaza", 3], ["park", 3], ["diner", 2], ["street", 1]];
const QUIET_FROM = 23;
const QUIET_TO = 6;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const DEF = Object.fromEntries(RESIDENTS.map((d) => [d.id, d])) as Record<string, NpcDef>;

export class Simulation {
  link!: PulseLink;
  host!: HostState;
  log: LogEntry[] = [];
  logSeq = 0;
  private listeners = new Set<() => void>();
  /** Set while a scenario runs, so log lines and PULSE calls carry SCENARIO provenance. */
  activeScenario: string | null = null;

  constructor(seed = "willow-bend", settings: Partial<Settings> = {}) {
    this.reset(seed, settings);
  }

  // ---------- setup ----------
  reset(seed: string, settings: Partial<Settings> = {}) {
    const s = { ...DEFAULT_SETTINGS, ...(this.host?.settings ?? {}), ...settings };
    this.link = new PulseLink(makePulse(seed, { canLie: s.canLie }));
    this.log = [];
    this.logSeq = 0;
    this.host = {
      seed, now: START_NOW, tick: 0, rng: seedState(seed), settings: s, pos: {}, holds: {}, outings: {}, lastChat: {}, told: {},
      visitors: { archive: {}, present: {}, touristSeq: 0 }, player: { x: 24.5, y: 23.5, items: ["flowers", "book", "scarf", "pie"], away: false }, inbox: [],
    };
    for (const d of RESIDENTS) {
      this.link.call("game", this.now, "registerNpc", {
        id: d.id, name: d.name, presetId: d.presetId, personality: d.personality, traits: d.traits, relationship: d.relationship ?? 50,
        people: peopleFor(d.id), beliefs: d.beliefs ?? [], now: this.now,
      });
    }
    const rng = this.rng();
    for (const d of RESIDENTS) {
      const zone = this.routineZone(d.id, rng);
      const p = this.spotIn(zone, rng);
      this.host.pos[d.id] = { ...p, px: p.x, py: p.y, zone, doing: this.doing(d.id, zone) };
    }
    this.saveRng(rng);
    this.addLog("system", `New simulation, seed "${seed}". ${RESIDENTS.length} residents registered with PULSE ${this.link.version}.`, [], "GAME");
    this.emit();
  }

  get now() {
    return this.host.now;
  }
  get pulse(): Pulse {
    return this.link.read;
  }
  get day() {
    return Math.floor(this.now / 24);
  }
  get hour() {
    return this.now - this.day * 24;
  }
  clockLabel(now = this.now): string {
    const d = Math.floor(now / 24), h = now - d * 24, hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    return `Day ${d + 1}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit() {
    for (const fn of this.listeners) fn();
  }

  // ---------- names ----------
  isResident(id: string) {
    return !!DEF[id];
  }
  def(id: string): NpcDef | undefined {
    return DEF[id];
  }
  presentIds(): string[] {
    return this.pulse.npcIds().filter((id) => this.host.pos[id]).sort();
  }
  allNpcIds(): string[] {
    return this.pulse.npcIds().slice().sort();
  }
  nameOf(id: string | null | undefined): string {
    if (id == null) return "?";
    if (id === "player") return "You";
    if (DEF[id]) return DEF[id].name.split(" ")[0];
    const v = this.host.visitors.present[id];
    if (v) return v.name;
    const vd = VISITORS.find((x) => x.id === id);
    if (vd) return vd.name;
    return id;
  }
  /** A belief or fact as a readable sentence, with ids turned into names. */
  factText(f: { subject: string; relation: string; object?: string | null; negated?: boolean }): string {
    const n = (s: string | null | undefined) => (s == null ? "" : this.pulse.hasNpc(s) || s === "player" || DEF[s] ? this.nameOf(s) : s.replace(/_/g, " "));
    return `${n(f.subject)} ${f.negated ? "NOT " : ""}${f.relation.replace(/_/g, " ")}${f.object ? " " + n(f.object) : ""}`;
  }

  // ---------- log ----------
  addLog(kind: string, text: string, npcs: string[], prov: Provenance, detail?: unknown) {
    const p: Provenance = this.activeScenario && prov !== "ENGINE" && prov !== "HOST" ? "SCENARIO" : prov;
    this.log.push({ seq: ++this.logSeq, now: this.now, kind, text, npcs, prov: p, detail });
    if (this.log.length > 3000) this.log.splice(0, this.log.length - 3000);
  }
  origin(o: Origin): Origin {
    return this.activeScenario && o !== "host" ? "scenario" : o;
  }

  // ---------- randomness ----------
  rng(): Rng {
    return new Rng(this.host.rng);
  }
  saveRng(r: Rng) {
    this.host.rng = r.state;
  }

  // ---------- places ----------
  spotIn(zoneId: string, rng: Rng): { x: number; y: number } {
    if (zoneId === "away") return { x: -3, y: 15 };
    const z = ZONE[zoneId];
    return { x: z.x + 1 + rng.int(Math.max(1, z.w - 2)) + 0.5, y: z.y + 1 + rng.int(Math.max(1, z.h - 2)) + 0.5 };
  }
  private block(def: { routine: Block[] }, hour: number): Block {
    return def.routine.find((b) => hour >= b.from && hour < b.to) ?? def.routine[0];
  }
  /** Where an NPC's routine puts it now. "social" asks PULSE which way the NPC leans for that part of the day. */
  routineZone(id: string, rng: Rng): string {
    const hold = this.host.holds[id];
    if (hold && hold.until > this.now) return hold.zone;
    if (hold) delete this.host.holds[id];
    const v = this.host.visitors.present[id];
    if (v) return VISITORS.find((x) => x.id === v.defId)!.zone;
    const d = DEF[id];
    const b = this.block(d, this.hour);
    if (b.place === "home") return d.home;
    if (b.place === "work") return d.work ?? d.home;
    if (b.place !== "social") return b.place;
    const key = `${this.day}|${b.from}`;
    const o = this.host.outings[id];
    if (o?.key === key) return o.zone;
    const choice = this.link.call("host", this.now, "decide", id, "social_preference", { key: `outing|${b.from}` }, { now: this.now });
    let zone = d.home;
    if (choice.choice === "social") {
      const total = PUBLIC_ZONES.reduce((s, [, w]) => s + w, 0);
      let r = rng.next() * total;
      zone = PUBLIC_ZONES.find(([, w]) => (r -= w) < 0)?.[0] ?? "plaza";
    }
    this.host.outings[id] = { key, zone };
    return zone;
  }
  doing(id: string, zone: string): string {
    if (zone === "away") return "out of town";
    const d = DEF[id];
    if (d && zone === d.home) return this.quiet() ? "asleep" : "at home";
    if (d && zone === d.work) return "working";
    if (this.host.holds[id]) return "here for a scenario";
    if (this.host.visitors.present[id]) return "visiting";
    return "out and about";
  }
  quiet(now = this.now): boolean {
    const h = now % 24;
    return h >= QUIET_FROM || h < QUIET_TO;
  }
  asleep(id: string): boolean {
    const p = this.host.pos[id];
    return !!p && this.quiet() && !!DEF[id] && p.zone === DEF[id].home && !this.host.holds[id];
  }
  availability(id: string): string {
    const p = this.host.pos[id];
    if (!p || p.zone === "away") return "busy";
    if (this.asleep(id)) return "sleeping";
    if (DEF[id] && p.zone === DEF[id].work) return "working";
    return "free";
  }
  zoneOf(id: string): string | null {
    if (id === "player") return zoneAt(this.host.player.x, this.host.player.y).id;
    return this.host.pos[id]?.zone ?? null;
  }
  npcsIn(zoneId: string): string[] {
    return this.presentIds().filter((id) => this.host.pos[id].zone === zoneId);
  }
  /** Who could witness something happening at (x, y): same building, or outdoors within PULSE's perception range. Asleep NPCs do not. */
  witnessesAt(at: { x: number; y: number }, exclude: string[] = []): Array<{ id: string; distance: number }> {
    const where = zoneAt(at.x, at.y);
    const out: Array<{ id: string; distance: number }> = [];
    for (const id of this.presentIds()) {
      if (exclude.includes(id) || this.asleep(id)) continue;
      const p = this.host.pos[id];
      if (p.zone === "away") continue;
      const z = ZONE[p.zone];
      if (!canSee(where, z)) continue;
      const d = Math.round(metres(at, p) * 10) / 10;
      if (where.kind === "outdoor" && d > PERCEPTION_RANGE_M) continue;
      out.push({ id, distance: d });
    }
    return out;
  }

  /** Make an NPC stay somewhere (for scenarios) until `until`. */
  hold(id: string, zone: string, hours: number, at?: { x: number; y: number }) {
    this.host.holds[id] = { zone, until: this.now + hours, ...(at ? { x: at.x, y: at.y } : {}) };
    const rng = this.rng();
    const spot = at ?? this.spotIn(zone, rng);
    this.saveRng(rng);
    const p = this.host.pos[id];
    if (p) Object.assign(p, { px: p.x, py: p.y, x: spot.x, y: spot.y, zone, doing: this.doing(id, zone) });
  }

  // ---------- time ----------
  stepTick() {
    const rng = this.rng();
    this.host.now = Math.round((this.host.now + TICK_HOURS) * 100) / 100;
    this.host.tick++;
    this.visitorsStep(rng);
    this.moveStep(rng);
    this.link.call("game", this.now, "tickAll", { now: this.now });
    this.chatStep(rng);
    if (this.host.tick % (1 / TICK_HOURS) === 0) this.initiationStep();
    this.collectEvents();
    this.saveRng(rng);
  }
  advance(hours: number) {
    const n = Math.round(hours / TICK_HOURS);
    for (let i = 0; i < n; i++) this.stepTick();
    this.emit();
  }

  private moveStep(rng: Rng) {
    for (const id of this.presentIds()) {
      const p = this.host.pos[id];
      p.px = p.x;
      p.py = p.y;
      const hold = this.host.holds[id];
      const zone = this.routineZone(id, rng);
      if (zone !== p.zone) {
        const spot = hold && hold.until > this.now && hold.x != null ? { x: hold.x, y: hold.y! } : this.spotIn(zone, rng);
        Object.assign(p, spot, { zone });
      } else if (zone !== "away" && !(hold && hold.x != null) && !this.asleep(id) && rng.chance(0.25)) {
        const spot = this.spotIn(zone, rng);
        p.x = p.x + Math.sign(spot.x - p.x) * Math.min(2, Math.abs(spot.x - p.x));
        p.y = p.y + Math.sign(spot.y - p.y) * Math.min(2, Math.abs(spot.y - p.y));
      }
      p.doing = this.doing(id, p.zone);
    }
  }

  private visitorsStep(rng: Rng) {
    const hour = this.hour, day = this.day;
    const vs = this.host.visitors;
    for (const v of VISITORS) {
      const due = day % v.everyDays === 0 && hour >= v.from && hour < v.to;
      const presentId = Object.keys(vs.present).find((id) => vs.present[id].defId === v.id);
      if (due && !presentId) {
        if (v.tier === "returning") {
          const archived = vs.archive[v.id];
          if (archived) {
            this.link.call("game", this.now, "importNpc", archived, { now: this.now });
            delete vs.archive[v.id];
            this.addLog("visitor", `${v.name} is back in town. Dormant PULSE record restored with importNpc() (memories kept).`, [v.id], "GAME");
          } else {
            this.link.call("game", this.now, "registerNpc", { id: v.id, name: v.name, presetId: v.presetId, traits: v.traits, now: this.now });
            this.addLog("visitor", `${v.name} arrives for the first time (returning visitor: will be archived when they leave).`, [v.id], "GAME");
          }
          vs.present[v.id] = { defId: v.id, name: v.name, tier: "returning", leaveAt: day * 24 + v.to };
          this.placeVisitor(v.id, v.zone, rng);
        } else {
          const id = `tourist_${++vs.touristSeq}`;
          const name = `${rng.pick(TOURIST_NAMES)} (tourist)`;
          this.link.call("game", this.now, "registerNpc", { id, name, presetId: v.presetId, maxEpisodes: 30, maxMemories: 30, now: this.now });
          vs.present[id] = { defId: v.id, name, tier: "transient", leaveAt: day * 24 + v.to };
          this.placeVisitor(id, v.zone, rng);
          this.addLog("visitor", `${name} wanders into ${ZONE[v.zone].name} (transient: small memory caps, discarded on leaving).`, [id], "GAME");
        }
      }
    }
    for (const [id, pr] of Object.entries(vs.present).sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (this.now < pr.leaveAt) continue;
      if (pr.tier === "returning") {
        vs.archive[pr.defId] = this.link.call("game", this.now, "exportNpc", id);
        this.addLog("visitor", `${pr.name} leaves. PULSE record archived with exportNpc() and removed (dormant until next visit).`, [id], "GAME");
      } else {
        const b = this.pulse.beliefs(id).length;
        this.addLog("visitor", `${pr.name} leaves town. Transient PULSE record removed with removeNpc() (${b} beliefs discarded).`, [id], "GAME");
      }
      this.link.call("game", this.now, "removeNpc", id);
      delete vs.present[id];
      delete this.host.pos[id];
      delete this.host.lastChat[id];
    }
  }
  private placeVisitor(id: string, zone: string, rng: Rng) {
    const p = this.spotIn(zone, rng);
    this.host.pos[id] = { ...p, px: -3, py: 15, zone, doing: "visiting" };
  }

  /** Chats between NPCs who are in the same place. Both must lean social (PULSE decide) for a chat to happen. */
  private chatStep(rng: Rng) {
    const s = this.host.settings;
    const byZone = new Map<string, string[]>();
    for (const id of this.presentIds()) {
      const z = this.host.pos[id].zone;
      if (z === "away" || this.asleep(id)) continue;
      if (!byZone.has(z)) byZone.set(z, []);
      byZone.get(z)!.push(id);
    }
    const busy = new Set<string>();
    const free = (id: string) => !busy.has(id) && this.now - (this.host.lastChat[id] ?? -99) >= 1.5;
    for (const zone of [...byZone.keys()].sort()) {
      const ids = byZone.get(zone)!;
      if (ids.length < 2) continue;
      for (const a of ids) {
        if (!free(a) || !rng.chance(s.chatChance)) continue;
        const cands = ids.filter((b) => b !== a && free(b));
        if (!cands.length) continue;
        const known = this.pulse.people(a);
        const weights = cands.map((b) => 1 + (known[b]?.closeness ?? 0) / 20);
        let r = rng.next() * weights.reduce((x, y) => x + y, 0);
        const b = cands[weights.findIndex((w) => (r -= w) < 0)] ?? cands[cands.length - 1];
        busy.add(a);
        busy.add(b);
        this.host.lastChat[a] = this.now;
        this.host.lastChat[b] = this.now;
        const da = this.link.call("host", this.now, "decide", a, "social_preference", { key: `chat|${this.host.tick}` }, { now: this.now });
        const db = this.link.call("host", this.now, "decide", b, "social_preference", { key: `chat|${this.host.tick}` }, { now: this.now });
        if (da.choice !== "social" || db.choice !== "social") continue;
        this.chat(a, b, zone, rng);
      }
    }
  }

  /** Two NPCs talk. Recorded in PULSE as an observed event for both; HOST rules may update who-knows-whom and pass on gossip. */
  chat(a: string, b: string, zone: string, rng: Rng, opts: { gossip?: boolean } = {}) {
    const s = this.host.settings;
    const place = zone;
    this.link.call(this.origin("host"), this.now, "observe", {
      id: `chat:${this.host.tick}:${a}:${b}`,
      text: `${this.nameOf(a)} chatted with ${this.nameOf(b)} at ${ZONE[zone]?.name ?? zone}`,
      facts: { actor: a, act: "chat_with", target: b, place, importance: 10 },
      witnesses: [{ id: a, sure: true }, { id: b, sure: true }],
    }, { now: this.now });
    const parts = [`${this.nameOf(a)} and ${this.nameOf(b)} chatted at ${ZONE[zone]?.name ?? zone}.`];
    if (s.socialRules) {
      const pa = this.pulse.people(a)[b], pb = this.pulse.people(b)[a];
      if (!pa && !pb) {
        this.link.call("host", this.now, "setPerson", a, b, { tie: "acquaintance", closeness: 5 });
        this.link.call("host", this.now, "setPerson", b, a, { tie: "acquaintance", closeness: 5 });
        parts.push("They had never met: host rule adds each as an acquaintance (setPerson).");
        this.addLog("acquaintance", `${this.nameOf(a)} and ${this.nameOf(b)} met for the first time.`, [a, b], "HOST");
      } else {
        for (const [x, y, e] of [[a, b, pa], [b, a, pb]] as const) {
          if (!e) this.link.call("host", this.now, "setPerson", x, y, { tie: "acquaintance", closeness: 5 });
          else {
            const closeness = Math.min(100, (e.closeness ?? 0) + s.closenessPerChat);
            const upgrade = e.tie === "acquaintance" && closeness >= 50;
            this.link.call("host", this.now, "setPerson", x, y, { closeness, ...(upgrade ? { tie: "friend" } : {}) });
            if (upgrade) this.addLog("acquaintance", `${this.nameOf(x)} now counts ${this.nameOf(y)} as a friend (host rule: closeness reached 50).`, [x, y], "HOST");
          }
        }
      }
    }
    const doGossip = opts.gossip ?? (s.gossip && rng.chance(s.gossipChance));
    if (doGossip) {
      const g = this.gossip(a, b);
      if (g) parts.push(g);
    }
    this.addLog("chat", parts.join(" "), [a, b], "HOST");
  }

  /** Host gossip driver: the teller passes on its most newsworthy belief the listener has not heard from it. PULSE decides the rest. */
  gossip(teller: string, listener: string, pick?: Belief): string | null {
    const cand = pick ?? this.gossipCandidate(teller, listener);
    if (!cand) return null;
    this.host.told[this.toldKey(teller, listener, cand)] = this.now;
    const fact = { from: teller, subject: cand.subject, relation: cand.relation, object: cand.object ?? undefined, negated: cand.negated || undefined, tags: cand.tags.length ? cand.tags : undefined };
    const r = this.link.call(this.origin("host"), this.now, "inform", listener, fact, { now: this.now });
    const what = this.factText(cand);
    if (!r.ok) {
      this.addLog("blocked", `${this.nameOf(teller)} tried to tell ${this.nameOf(listener)} "${what}". PULSE refused (rule: ${r.rule}): ${r.reason}`, [teller, listener], "ENGINE", r);
      return `${this.nameOf(teller)} tried to pass on "${what}" but PULSE blocked it (${r.rule}).`;
    }
    const ch = r.beliefs?.[0];
    const conf = ch ? `${ch.change}${ch.confidence != null ? `, confidence ${ch.before ?? 0} → ${ch.confidence}` : ""}` : "no change";
    this.addLog("rumour", `${this.nameOf(teller)} told ${this.nameOf(listener)} "${what}"${cand.isLie ? " (a lie)" : ""}. ${this.nameOf(listener)}'s belief: ${conf} (source ${r.source}, weight ${r.weight}).`, [teller, listener], "ENGINE", r);
    return `${this.nameOf(teller)} passed on "${what}".`;
  }
  toldKey(a: string, b: string, f: { subject: string; relation: string; object?: string | null; negated?: boolean }) {
    return `${a}>${b}|${f.subject}|${f.negated ? "!" : ""}${f.relation}|${f.object ?? ""}`;
  }
  gossipCandidate(teller: string, listener: string): Belief | null {
    const all = this.pulse.beliefs(teller, { includeLies: true, minConfidence: 0.2 });
    let best: Belief | null = null, bestScore = -1;
    for (const b of all) {
      if (BORING_RELATIONS.has(b.relation) || b.subject === listener) continue;
      if (b.isLie && b.exposed) continue;
      if (this.host.told[this.toldKey(teller, listener, b)] != null) continue;
      const news = b.tags.filter((t) => NEWS_TAGS.has(t)).length + (b.relation === "is" ? 0.3 : 0);
      const fresh = b.updatedAt > this.now - 48 ? 0.5 : 0;
      const score = b.confidence * (1 + news) + fresh + (b.isLie ? 0.6 : 0) + (b.secret ? 0.3 : 0);
      if (score > bestScore || (score === bestScore && best && b.id < best.id)) {
        best = b;
        bestScore = score;
      }
    }
    return best;
  }

  private initiationStep() {
    const list: Initiation[] = this.link.call("game", this.now, "pollInitiations", {
      now: this.now, elapsedHours: 1, availability: (npc: { id: string }) => this.availability(npc.id),
    });
    for (const i of list) {
      this.host.inbox.push({ at: this.now, npcId: i.npcId, threadId: i.threadId, kind: i.kind, preview: i.preview?.text ?? "", opened: false });
      this.addLog("message", `${this.nameOf(i.npcId)} messaged you (${i.kind}, thread "${i.threadId}"): "${i.preview?.text ?? ""}"`, [i.npcId], "ENGINE", i);
    }
    if (this.host.inbox.length > 60) this.host.inbox.splice(0, this.host.inbox.length - 60);
  }

  collectEvents() {
    for (const e of this.pulse.drainEvents()) {
      if (e.type === "npc_initiated") continue; // logged with the inbox
      this.addLog("pulse-event", `PULSE event ${e.type} from ${this.nameOf(e.npcId)}${eventDetail(e)}`, [e.npcId], "ENGINE", e);
    }
  }

  // ---------- snapshots, saves, determinism ----------
  snapshot(): Snapshot {
    return { pulse: this.pulse.exportState(), host: clone(this.host), trace: this.link.exportTrace(), logLen: this.log.length, logSeq: this.logSeq };
  }
  restore(s: Snapshot, opts: { keepLog?: boolean } = {}) {
    const link = new PulseLink(makePulse(s.host.seed, { canLie: s.host.settings.canLie }));
    link.importState(s.pulse, s.host.now);
    link.importTrace(s.trace);
    this.link = link;
    this.host = clone(s.host);
    if (!opts.keepLog) {
      this.log = this.log.slice(0, s.logLen);
      this.logSeq = s.logSeq;
    }
    this.emit();
  }
  /** Hash of everything that determines the future: PULSE state plus host state (not the log or trace). */
  fingerprint(): string {
    return fingerprint({ pulse: this.pulse.exportState(), host: this.host });
  }
  save(commit: string): SaveFile {
    return { format: "pulse-playground-save", version: 1, pulseVersion: this.link.version, pulseCommit: commit, savedAt: this.now, pulse: this.pulse.exportState(), host: clone(this.host), log: clone(this.log), logSeq: this.logSeq, trace: this.link.exportTrace() };
  }
  load(save: SaveFile) {
    if (save?.format !== "pulse-playground-save") throw new Error("Not a PULSE Playground save file");
    this.restore({ pulse: save.pulse, host: save.host, trace: save.trace, logLen: 0, logSeq: 0 }, { keepLog: true });
    this.log = clone(save.log ?? []);
    this.logSeq = save.logSeq ?? this.log.length;
    this.addLog("system", `Loaded a save from ${this.clockLabel(save.savedAt)} (made with PULSE ${save.pulseVersion} @ ${save.pulseCommit.slice(0, 7)}).`, [], "GAME");
    this.emit();
  }

  /** Change settings. canLie goes to PULSE through setWorld, which refuses a card an NPC already breaks. */
  setSettings(patch: Partial<Settings>): { ok: boolean; error?: string } {
    if (patch.canLie != null && patch.canLie !== this.host.settings.canLie) {
      const r = this.link.attempt(this.origin("game"), this.now, "setWorld", worldCard({ canLie: patch.canLie }));
      if (!r.ok) {
        this.addLog("blocked", `PULSE refused the world rule change canLie: ${patch.canLie}: ${r.error}`, [], "ENGINE");
        return { ok: false, error: r.error };
      }
      this.addLog("system", `World rule canLie set to ${patch.canLie} (setWorld).`, [], "GAME");
    }
    Object.assign(this.host.settings, patch);
    this.emit();
    return { ok: true };
  }
}

function eventDetail(e: Record<string, unknown>): string {
  const skip = new Set(["type", "npcId", "at"]);
  const rest = Object.entries(e).filter(([k, v]) => !skip.has(k) && v != null && typeof v !== "object");
  return rest.length ? ` (${rest.map(([k, v]) => `${k}: ${v}`).join(", ")})` : "";
}

// Re-exported so the UI does not need to know where geometry lives.
export { ZONES };
