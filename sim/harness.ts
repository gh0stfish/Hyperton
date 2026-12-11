// Headless play-test harness for Hyperton. Drives the real game engine (no UI) with a scripted "player".
// Run a scenario with:  npx vite-node sim/<scenario>.ts
//
// What it does for every action:
//  * calls the same engine entry points the UI calls (performAction, travelTo, resolveCityEvent, resolveAttack);
//  * answers pop-ups the way a player would (city events, workplace events, story beats, confrontations);
//  * records every log line, a filtered "journal" of notable events, failed actions, and invariant violations
//    (NaN, out-of-range stats, negative money, clock problems, thrown exceptions).
import { writeFileSync, mkdirSync } from "node:fs";
import { generateLore } from "../src/helpers/generateLore";
import type { Lore } from "../src/helpers/generateLore";
import { newGameState, performAction, travelTo, resolveCityEvent, resolveAttack, totalHours, placeName } from "../src/helpers/gameEngine";
import type { GameState, StepResult, GameEvent } from "../src/helpers/gameEngine";
import { cityEvent } from "../src/helpers/cityEvents";
import { formatDate, DAYS_PER_YEAR } from "../src/helpers/hypertonCalendar";
import { storyBeat } from "../src/helpers/heroStory";
import { netWorth } from "../src/helpers/legacy";
import { sellValue, normalizeBusiness } from "../src/helpers/businessSystem";

/** Deterministic Math.random so a run can be reproduced. */
export function seedRandom(seed: number) {
  let a = seed >>> 0;
  Math.random = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOTABLE = /achievement|exposed|unmask|licence|license|arrest|sentenc|court|prison|blackwater|power watch|flare|kidnap|died|life has ended|promotion|wants to talk|detectives|summons|framed|set you up|awaken|superpower|something has woken|birthday|wraith|sentinel|leadtool|evict|repossess|closed after|hospital|collapse|pass out|black out|fugitive|recaptured|elbow clan|joins|walked out|you're a .* now|word gets around|is overdrawn|acquitted|not guilty|guilty|government|grey suit|halden|registers a new hero|enters the hero rankings|climbs to|wanted|investigation|suspicious|was that you|feeling ok|fired|terminated|warning|raise|moves into|retaliat|breakout|election|blackout|marathon|holiday|mortgage|keys to/i;

export interface JournalEntry { day: number; hour: number; text: string }

export class Sim {
  s: GameState;
  ni = 0;
  log: string[] = [];
  journal: JournalEntry[] = [];
  bugs = new Map<string, { count: number; first: string }>();
  failures = new Map<string, number>();
  counters: Record<string, number> = {};
  lastBugCheckDay = 0;

  constructor(public label: string, name: string, opts: { age?: number; lore?: Lore } = {}) {
    const lore = opts.lore ?? generateLore(name);
    const g = newGameState(name, lore, { age: opts.age ?? 24 });
    this.s = g.state;
    this.note(`New life: ${name}, age ${this.s.age}, background tier ${lore.tierIndex}, $${this.s.money}, from ${lore.hometown}. ${lore.ownedBusiness ? "Family business: " + lore.ownedBusiness.name : ""}`);
  }

  // ------------------------------------------------------------------------------------------------ bookkeeping
  get day() { return this.s.day; }
  get year() { return Math.floor((this.s.day - 1) / DAYS_PER_YEAR) + 1; }
  count(k: string, n = 1) { this.counters[k] = (this.counters[k] ?? 0) + n; }
  note(text: string) { this.journal.push({ day: this.s.day, hour: this.s.hour, text: `[SIM] ${text}` }); this.log.push(`D${this.s.day} ${this.s.hour}h [SIM] ${text}`); }
  bug(key: string, detail: string) {
    const b = this.bugs.get(key);
    if (b) b.count++; else this.bugs.set(key, { count: 1, first: `D${this.s.day} ${this.s.hour}h: ${detail}` });
  }
  private record(action: string, r: StepResult, before: GameState) {
    for (const l of r.logs) {
      if (!l) continue;
      this.log.push(`D${this.s.day} ${this.s.hour}h <${action}> ${l}`);
      if (NOTABLE.test(l)) this.journal.push({ day: this.s.day, hour: this.s.hour, text: l });
    }
    this.checkInvariants(action, before);
  }

  checkInvariants(action: string, before?: GameState) {
    const s = this.s;
    const nums: [string, number][] = [["money", s.money], ["savings", s.savings], ["loan", s.loan], ["health", s.health], ["energy", s.energy], ["hunger", s.hunger], ["happiness", s.happiness], ["reputation", s.reputation], ["looks", s.looks], ["hour", s.hour], ["day", s.day], ["medicalDebt", s.medicalDebt], ["rentArrears", s.rentArrears]];
    for (const [k, v] of nums) if (!Number.isFinite(v)) this.bug(`nan:${k}`, `${k} is ${v} after ${action}`);
    for (const k of ["health", "energy", "hunger", "happiness", "reputation", "looks"] as const) if (s[k] < 0 || s[k] > 100) this.bug(`range:${k}`, `${k}=${s[k]} after ${action}`);
    if (s.money < 0) this.bug("negative-money", `money=${s.money} after ${action}`);
    if (s.savings < 0) this.bug("negative-savings", `savings=${s.savings} after ${action}`);
    if (s.hour < 0 || s.hour >= 24) this.bug("clock", `hour=${s.hour} after ${action}`);
    if (before && totalHours(s) < totalHours(before)) this.bug("time-reversed", `time went backwards after ${action}`);
    if (s.hero) {
      for (const k of ["fame", "exposure", "strain"] as const) { const v = s.hero[k]; if (!Number.isFinite(v) || v < 0 || v > 100) this.bug(`hero-range:${k}`, `${k}=${v} after ${action}`); }
      if (s.hero.points < 0) this.bug("negative-skill-points", `points=${s.hero.points}`);
    }
    if (s.crime) for (const k of ["rep", "wanted"] as const) { const v = s.crime[k]; if (!Number.isFinite(v) || v < 0 || v > 100) this.bug(`crime-range:${k}`, `${k}=${v}`); }
    if (before && s.businesses.length < before.businesses.length && !action.startsWith("biz:sell")) this.bug("business-vanished", `${before.businesses.length} → ${s.businesses.length} businesses after ${action} (lost: ${before.businesses.filter((b) => !s.businesses.some((x) => x.id === b.id)).map((b) => b.name).join(", ")})`);
    for (const b of s.businesses) { const m = normalizeBusiness(b); if (!Number.isFinite(m.cash) || !Number.isFinite(m.stock)) this.bug("business-nan", `${b.name} cash=${m.cash} stock=${m.stock}`); }
  }

  // ------------------------------------------------------------------------------------------------ actions
  /** Perform an engine action. Returns true when it did not fail. */
  private wdDay = 0; private wdCount = 0;
  watchdog(what: string) {
    if (this.wdDay !== this.s.day) { this.wdDay = this.s.day; this.wdCount = 0; }
    if (++this.wdCount > 600) { try { this.write(process.env.SIM_OUT ?? "/tmp/claude-0/s/026852944177/scratchpad/sim-out"); } catch { /* */ } }
    if (this.wdCount > 600) throw new Error(`watchdog: 600 steps on day ${this.s.day} (last: ${what}, hour ${this.s.hour}, loc ${this.s.location}, energy ${this.s.energy}, hospitalUntil ${this.s.hospitalUntil}, now ${totalHours(this.s)})\n${this.log.slice(-12).join("\n")}`);
    if (process.env.TRACE) process.stderr.write(`  D${this.s.day} ${this.s.hour} ${what}\n`);
  }
  act(id: string): boolean {
    if (this.s.dead) return false;
    this.watchdog(id);
    const before = this.s;
    let r: StepResult;
    try { r = performAction(this.s, this.ni, id); }
    catch (e) { this.bug(`throw:${id.split(":").slice(0, 2).join(":")}`, `${id} threw ${(e as Error).message}`); return false; }
    this.s = r.state; this.ni = r.newsIndex;
    this.record(id, r, before);
    const msg = r.logs[0] ?? "";
    const ok = !isFailure(before, this.s, msg);
    if (!ok) this.failures.set(`${id.split(":").slice(0, 2).join(":")} :: ${msg.slice(0, 110)}`, (this.failures.get(`${id.split(":").slice(0, 2).join(":")} :: ${msg.slice(0, 110)}`) ?? 0) + 1);
    if (r.event) this.handleEvent(r.event);
    return ok;
  }

  go(place: string): boolean {
    if (this.s.dead) return false;
    if (this.s.location === place) return true;
    this.watchdog(`go:${place}`);
    const before = this.s;
    let r: StepResult;
    try { r = travelTo(this.s, place); }
    catch (e) { this.bug(`throw:travel`, `travel ${place} threw ${(e as Error).message}`); return false; }
    this.s = r.state;
    this.record(`go:${place}`, r, before);
    if (r.event) this.handleEvent(r.event);
    const ok = this.s.location === place;
    if (!ok) this.failures.set(`go:${place} :: ${(r.logs[0] ?? "").slice(0, 110)}`, (this.failures.get(`go:${place} :: ${(r.logs[0] ?? "").slice(0, 110)}`) ?? 0) + 1);
    return ok;
  }

  /** How the player answers a pop-up. Scenarios can override. */
  attackChoice: (s: GameState) => string = (s) => (s.powers && s.hero?.power ? "fight" : s.health > 60 ? "help" : "run");
  cityChoice: (s: GameState, id: string, options: string[]) => string = (_s, _id, options) => options[Math.floor(Math.random() * options.length)];

  handleEvent(ev: GameEvent) {
    const before = this.s;
    if (ev.type === "attack") {
      const choice = this.attackChoice(this.s);
      this.count(`wraith-attack:${choice}`);
      const r = resolveAttack(this.s, choice);
      this.s = r.state;
      this.journal.push({ day: this.s.day, hour: this.s.hour, text: `Wraith attack at ${ev.where}; I chose "${choice}".` });
      this.record(`attack:${choice}`, r, before);
      return;
    }
    const def = cityEvent(ev.id);
    if (!def) { this.bug("unknown-city-event", ev.id); return; }
    const options = def.choices.filter((c) => !c.lock || !c.lock(this.s)).map((c) => c.id);
    if (!options.length) { this.bug("city-event-no-options", `${ev.id} had no unlocked choices`); return; }
    const choice = this.cityChoice(this.s, ev.id, options);
    this.count(`city-event:${ev.id}`);
    const r = resolveCityEvent(this.s, ev.id, choice);
    this.s = r.state;
    this.record(`city:${ev.id}:${choice}`, r, before);
    if (/undefined|NaN|\[object/.test(r.logs.join(" "))) this.bug("city-event-text", `${ev.id}:${choice} → ${r.logs.join(" ").slice(0, 160)}`);
    if (!r.logs.join("").trim()) this.bug("city-event-empty", `${ev.id}:${choice} produced no text`);
  }

  /** Story beats, workplace prompts, confrontations and offers that need an answer. */
  storyChoice: (beat: string, choices: string[]) => string = (_b, c) => c[0];
  confrontChoice: () => string = () => "lie";

  handlePrompts() {
    for (let guard = 0; guard < 6; guard++) {
      const s = this.s;
      if (s.dead) return;
      if (s.pendingWorkplaceEvent) {
        const ch = s.pendingWorkplaceEvent.choices;
        let best = 0, bestScore = -1e9;
        ch.forEach((c, i) => { const sc = (c.workScore ?? 0) + (c.relationship ?? 0) * 0.5 - (c.warnings ?? 0) * 20 - (c.fireChance ?? 0) * 100 + (c.money ?? 0) / 20; if (sc > bestScore) { bestScore = sc; best = i; } });
        this.act(`workevent:${best}`); continue;
      }
      const beat = storyBeat(s);
      if (beat) {
        const choice = this.storyChoice(beat.id, beat.choices.map((c) => c.id));
        this.journal.push({ day: s.day, hour: s.hour, text: `STORY: ${beat.title} (${beat.speaker}) → I chose "${choice}".` });
        this.act(`story:${beat.id}:${choice}`); continue;
      }
      if (s.hero?.confront) {
        const who = s.hero.confront.display;
        const c = this.confrontChoice();
        this.journal.push({ day: s.day, hour: s.hour, text: `CONFRONTED by ${who} about the secret identity → "${c}".` });
        this.count("confrontations");
        this.act(`identity:answer:${c}`); continue;
      }
      if (s.pendingPromotion) { this.act("promotion:accept"); continue; }
      if (s.pendingSalaryRaise) { this.act("raise:accept"); continue; }
      if (s.powerOrigin?.offer && !s.powerOrigin.offer.accepted) { this.act(`origin:offer:${this.govOffer()}`); continue; }
      return;
    }
  }
  govOffer: () => string = () => "decline";

  // ------------------------------------------------------------------------------------------------ survival
  eat() {
    const s = this.s;
    const food = s.inventory.find((i) => i.category === "Food" && i.consumable);
    if (food) return this.act(`item:use:${food.id}`);
    if (s.location === "home" && s.groceries > 0) return this.act("cook");
    if (s.location === "restaurant") { this.act("restaurant:delivery_rice"); const f = this.s.inventory.find((i) => i.category === "Food"); return f ? this.act(`item:use:${f.id}`) : false; }
    if (s.location === "shop") return this.act("buy:ready");
    return false;
  }
  /** Keep hunger and energy out of the danger zone. */
  survive() {
    const s = this.s;
    if (s.dead) return;
    if (s.hunger < 45) {
      if (!this.eat()) {
        if (s.money >= 20) { if (this.go("restaurant") || this.go("shop")) this.eat(); }
        else if (s.groceries > 0 && this.go("home")) this.eat();
      }
    }
    if (this.s.energy < 18 && this.s.location !== "home" && this.s.hospitalUntil === 0) {
      if (this.s.location === "shop" && this.s.money > 7) this.act("buy:drink"); else this.go("home");
    }
    if (this.s.energy < 18 && this.s.location === "home") { if (this.s.hour >= 20 || this.s.hour < 6) this.sleep(); else this.act("rest"); }
  }
  stockUp() {
    if (this.s.money < 120) return;
    if (this.go("restaurant")) { for (let i = 0; i < 3; i++) this.act("restaurant:delivery_rice"); }
  }
  sleep() {
    if (this.s.location !== "home" && !this.go("home")) return;
    for (let g = 0; g < 40 && this.s.hour >= 6 && this.s.hour < 20 && !this.s.dead; g++) { if (!this.act("rest") && !this.act("wait")) { this.bug("cannot-pass-time-at-home", `hour ${this.s.hour}`); break; } }
    this.act("sleep");
  }

  get confined() { return this.s.dead || this.s.hospitalUntil > 0 || (!!this.s.law?.custody && this.s.law.custody.stage !== "fugitive"); }

  /** See a doctor about any symptoms: diagnose, then pay for treatment. */
  medical() {
    const s = this.s;
    const untreated = s.conditions.filter((c) => !(c.treatedUntil > totalHours(s)));
    if (!untreated.length || this.confined) return;
    if (s.money < 300 && s.savings > 300) this.act("mobilebank:withdraw:400");
    if (!this.go("hospital")) return;
    if (this.s.conditions.some((c) => !c.diagnosed)) { this.act("hospital:diagnose"); this.count("doctor-visits"); }
    for (const c of this.s.conditions) if (c.diagnosed && !(c.treatedUntil > totalHours(this.s))) this.act(`hospital:treat:${c.id}`);
  }

  /** Hospital stays and custody take over the day. Returns true if the day was consumed. */
  handleConfinement(): boolean {
    const s = this.s;
    if (s.hospitalUntil > 0 && s.law?.custody && s.law.custody.stage !== "fugitive") {
      // GAME BUG: hospital + custody at the same time blocks every action that passes time (softlock).
      this.bug("SOFTLOCK:hospital-while-in-custody", `admitted to hospital while custody=${s.law.custody.stage}; bedrest/wait/sleep/discharge all refused. Harness repaired state (hospitalUntil=0, back to ${s.law.custody.stage === "prison" ? "prison" : "police"}).`);
      this.journal.push({ day: s.day, hour: s.hour, text: "SOFTLOCK: admitted to hospital while in custody; the game would be stuck forever. (Harness repaired the save to continue.)" });
      this.s = { ...s, hospitalUntil: 0, location: s.law.custody.stage === "prison" ? "prison" : "police" };
      return true;
    }
    if (s.hospitalUntil > 0) {
      this.count("hospital-days");
      for (let i = 0; i < 20 && this.s.hospitalUntil > 0 && !this.s.dead; i++) {
        if (totalHours(this.s) >= this.s.hospitalUntil) { this.act("hospital:discharge"); break; }
        if (!this.act("hospital:bedrest")) { if (!this.act("wait")) { this.bug("hospital-stuck", "can't bedrest or wait in hospital"); break; } }
      }
      return true;
    }
    const c = s.law?.custody;
    if (c && c.stage !== "fugitive") {
      this.count(`custody-days:${c.stage}`);
      if (c.stage === "held") {
        if (!c.lawyer && s.money + s.savings > 800) { if (s.money < 400) this.act("mobilebank:withdraw:500"); this.act("law:hire"); }
        this.act("law:prison:eat");
        if (s.day >= c.courtDay && s.hour >= 9) { this.act(`law:plead:${this.plea(c)}`); return true; }
        // wait for court
        for (let i = 0; i < 30 && this.s.law?.custody?.stage === "held" && !(this.s.day >= c.courtDay && this.s.hour >= 9); i++) {
          if (this.s.hour >= 20 || this.s.hour < 6) this.act("sleep"); else this.act("wait");
        }
        if (this.s.law?.custody?.stage === "held") this.act(`law:plead:${this.plea(c)}`);
        return true;
      }
      // prison
      this.act("law:prison:eat"); this.act("law:prison:work"); this.act("law:prison:yard");
      if (this.tryEscape()) { this.act(`law:escape:${this.s.powers ? "power" : "tunnel"}`); return true; }
      for (let i = 0; i < 30 && this.s.law?.custody?.stage === "prison" && !(this.s.hour >= 20 || this.s.hour < 6); i++) this.act("wait");
      if (this.s.law?.custody) { if (this.s.hunger < 40) this.act("law:prison:eat"); this.act("sleep"); }
      return true;
    }
    return false;
  }
  plea: (c: NonNullable<NonNullable<GameState["law"]>["custody"]>) => string = (c) => (c.charge.framed || c.lawyer ? "notguilty" : "guilty");
  tryEscape: () => boolean = () => false;

  /** Answer a police summons. */
  handleSummons() {
    const su = this.s.law?.summons;
    if (!su || this.s.law?.custody) return;
    this.journal.push({ day: this.s.day, hour: this.s.hour, text: `Answering a police summons about ${su.charge.name}${su.charge.framed ? " (I was framed)" : ""}.` });
    if (this.go("police")) {
      if (su.charge.framed) { if (!this.act("law:clear")) {} }
      if (this.s.law?.summons) { if (this.s.money < 200 && this.s.savings > 200) this.act("mobilebank:withdraw:300"); this.act(`law:answer:${this.s.money >= 200 ? "lawyer" : "silent"}`); }
    }
  }

  // ------------------------------------------------------------------------------------------------ reporting
  trueNetWorth(): number {
    const biz = this.s.businesses.reduce((sum, b) => sum + (b.status === "setup" ? 0 : sellValue(normalizeBusiness(b))), 0);
    return netWorth(this.s) + biz;
  }
  snapshot(): string {
    const s = this.s;
    const h = s.hero;
    return [
      `${formatDate(s.day)} (day ${s.day}, year ${this.year}), age ${s.age}${s.dead ? " DEAD" : ""}`,
      `cash $${Math.round(s.money).toLocaleString()} savings $${Math.round(s.savings).toLocaleString()} loan $${s.loan} | game net worth $${netWorth(s).toLocaleString()} | incl. businesses $${this.trueNetWorth().toLocaleString()}`,
      `job ${s.employment ? `${s.employment.title} @ ${s.employment.employer} ($${s.employment.salary}/shift)` : "none"} | health ${Math.round(s.health)} happy ${Math.round(s.happiness)} rep ${s.reputation}`,
      h ? `hero: power ${h.power ?? "-"} lv${h.level} | persona ${h.persona ? `${h.persona.name} (${h.persona.alignment})` : "-"} | fame ${Math.round(h.fame)} exposure ${Math.round(h.exposure)}${h.exposed ? " EXPOSED" : ""} | heat ${h.heat ?? 0} | calls ${h.patrol?.done ?? 0} | knows ${h.knows.length} | top suspicion ${Math.max(0, ...Object.values(h.suspicion))}` : "hero: none",
      `registry ${s.registry?.status ?? "none"} | crime rep ${s.crime?.rep ?? 0} wanted ${s.crime?.wanted ?? 0} committed ${s.crime?.committed ?? 0} convictions ${s.crime?.convictions ?? 0} | org ${s.crime?.org ? `${s.crime.org.name} (${s.crime.org.members.length} members, ${s.crime.org.territory.length} blocks)` : "-"}`,
      `businesses ${s.businesses.length}: ${s.businesses.map((b) => { const m = normalizeBusiness(b); return `${b.name}[${b.status} L${m.level} cash $${m.cash}]`; }).join(", ")}`,
      `achievements ${Object.keys(s.legacy?.unlocked ?? {}).length} | home ${s.living?.home ?? s.housing?.name} | credit ${s.living?.credit}`,
    ].join("\n  ");
  }
  write(dir: string) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/${this.label}.log`, this.log.join("\n"));
    writeFileSync(`${dir}/${this.label}.journal.md`, this.journal.map((j) => `- D${j.day} ${formatDate(j.day)} ${String(Math.floor(j.hour)).padStart(2, "0")}:${j.hour % 1 ? "30" : "00"} — ${j.text}`).join("\n"));
    const bugs = [...this.bugs.entries()].map(([k, v]) => `- ${k} ×${v.count}: ${v.first}`).join("\n");
    const fails = [...this.failures.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ×${v} ${k}`).join("\n");
    writeFileSync(`${dir}/${this.label}.diagnostics.md`, `# Invariant violations\n${bugs || "none"}\n\n# Failed actions (most common first)\n${fails}\n\n# Counters\n${JSON.stringify(this.counters, null, 1)}\n`);
  }
}

/** The engine reports a failed action as a single message with no time passing; detect it. */
function isFailure(before: GameState, after: GameState, msg: string): boolean {
  if (after === before) return true;
  const noTime = totalHours(after) === totalHours(before);
  const same = after.money === before.money && after.energy === before.energy && after.hunger === before.hunger;
  return noTime && same && JSON.stringify(after.hero) === JSON.stringify(before.hero) && JSON.stringify(after.crime) === JSON.stringify(before.crime) && after.registry === before.registry && after.pendingPromotion === before.pendingPromotion && after.jobInterview === before.jobInterview && after.employment === before.employment && after.law === before.law && after.bonds === before.bonds && after.powerOrigin === before.powerOrigin && after.inventory.length === before.inventory.length && after.living === before.living && !/^You (accept|decline)/.test(msg);
}

export { placeName };
