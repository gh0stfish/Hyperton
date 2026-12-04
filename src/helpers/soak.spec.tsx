import { describe, it, expect } from "../test/jasmineShim";
import { LOCATIONS, RESTAURANT_MEALS, hydrate, newGameState, performAction, travelTo } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateLore } from "./generateLore";
import { CRIMES } from "./crime";
import { GEAR } from "./gear";

// Soak test: a bot lives several lives for weeks of game time, saving and reloading as it goes, and every step is
// checked (no crashes, stats in range, money a real number, a known place, sane dates, saves that stay small).
const SIMPLE = "bonds:movein call:answer call:decline chat cook crime:org:op crime:org:recruit exercise gear:scavenge groom:salon hospital:bedrest hospital:checkup hospital:discharge investigate jobber:accept learncoding lesson:coding lesson:cooking lesson:dancing lesson:music news origin:offer:accept origin:offer:ask origin:offer:decline origin:procedure origin:study patrol:end place:dojo:class place:dojo:meditate place:dojo:spar place:hideout:rumours place:rnd:demo place:workshop:tinker power:rest power:train practice:dancing practice:fighting practice:music project raise:request reg:apply relax rest sleep tour villain:laylow wait work youtube law:answer:cooperate law:answer:silent law:plead:guilty law:plead:notguilty law:prison:eat law:prison:work law:prison:yard law:escape:tunnel law:surrender law:watch law:clear buy:icecream".split(" ");

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const problems: string[] = [];
const note = (s: GameState, step: number, action: string, msg: string) => { if (problems.length < 60) problems.push(`[day ${s.day} ${s.hour}:00 step ${step} after "${action}" at ${s.location}] ${msg}`); };

function check(s: GameState, step: number, action: string) {
  for (const k of ["energy", "health", "happiness", "hunger"] as const) {
    const v = (s as any)[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) note(s, step, action, `${k} = ${v}`);
  }
  if (!Number.isFinite(s.money)) note(s, step, action, `money = ${s.money}`);
  if (!Number.isFinite(s.savings ?? 0)) note(s, step, action, `savings = ${s.savings}`);
  if (!LOCATIONS.some((l) => l.id === s.location)) note(s, step, action, `unknown location ${s.location}`);
  if (!Number.isInteger(s.day) || s.day < 1) note(s, step, action, `day = ${s.day}`);
  if (!(s.hour >= 0 && s.hour < 24)) note(s, step, action, `hour = ${s.hour}`);
  const txt = JSON.stringify(s);
  if (/NaN|undefined|\[object Object\]/.test(JSON.stringify((s as any).logs ?? "")) ) note(s, step, action, "bad text in logs");
  if (txt.length > 1_500_000) note(s, step, action, `save is ${Math.round(txt.length / 1024)} KB`);
}

function live(label: string, seed: number, steps: number, setup: (s: GameState) => GameState) {
  const rnd = seeded(seed);
  Math.random = seeded(seed * 7 + 1);
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  let s = setup(hydrate({ ...newGameState("Soak Bot", generateLore("Soak Bot"), { age: 20 + Math.floor(rnd() * 30) }).state, tutorialStage: "complete" }));
  let deaths = 0; let maxSave = 0; const texts = new Set<string>(); let stalled = 0; let longestStall = 0; let stallAt = "";
  for (let step = 0; step < steps; step++) {
    let action = "";
    try {
      if (s.dead) { deaths++; s = setup(hydrate({ ...newGameState("Soak Bot", generateLore("Soak Bot")).state, tutorialStage: "complete" })); continue; }
      const food = s.inventory.find((i: any) => /food|meal|snack|grocer/i.test(`${i.category ?? ""} ${i.kind ?? ""} ${i.type ?? ""} ${i.name}`));
      const r = rnd();
      const ok = stalled <= 3; // survival moves that keep failing: do something else
      if (ok && s.hunger < 30 && food) action = `item:use:${food.id}`;
      else if (ok && s.hunger < 30 && s.location === "restaurant") action = `restaurant:${RESTAURANT_MEALS[0].id}`;
      else if (ok && s.hunger < 30) action = "travel:restaurant";
      else if (ok && s.energy < 20) action = s.location === "home" ? "sleep" : "travel:home";
      else if (r < 0.25) action = `travel:${pick(LOCATIONS).id}`;
      else if (r < 0.32) action = `crime:do:${pick(CRIMES).id}`;
      else if (r < 0.36) action = `gear:${pick(["buy", "black", "build"])}:${pick(Object.keys(GEAR))}`;
      else if (r < 0.39) action = `reg:act:${Math.floor(rnd() * 3)}`;
      else if (r < 0.42 && s.inventory.length) action = `item:use:${pick(s.inventory).id}`;
      else action = pick(SIMPLE);
      const res = action.startsWith("travel:") ? travelTo(s, action.slice(7)) : performAction(s, 0, action);
      for (const l of res.logs) texts.add(l);
      const moved = res.state.day !== s.day || res.state.hour !== s.hour;
      stalled = moved ? 0 : stalled + 1;
      if (stalled > longestStall) { longestStall = stalled; stallAt = `day ${s.day} ${s.hour}h at ${s.location}: "${action}" -> ${res.logs[0]?.slice(0, 90)}`; }
      s = res.state;
      check(s, step, action);
      if (step % 25 === 0) {
        const json = JSON.stringify(s);
        maxSave = Math.max(maxSave, json.length);
        s = hydrate(JSON.parse(json));
        check(s, step, "save+load");
      }
    } catch (e) {
      note(s, step, action, `THREW ${(e as Error).message}\n${((e as Error).stack ?? "").split("\n").slice(1, 4).join("\n")}`);
      if (problems.length > 50) break;
    }
  }
  const bad = [...texts].filter((t) => /NaN|undefined|\$-|\[object/.test(t)).slice(0, 8);
  if (problems.length) console.log(`SOAK ${label}: day ${s.day}, money ${Math.round(s.money)}, deaths ${deaths}, powers ${s.powers}, crime rep ${s.crime?.rep ?? 0}, licence ${s.registry?.status ?? "none"}, custody ${s.law?.custody?.stage ?? "free"}, biggest save ${Math.round(maxSave / 1024)} KB, distinct messages ${texts.size}, longest stall ${longestStall} (${stallAt})`);
  if (bad.length) console.log(`SOAK ${label} BAD TEXT:\n  ` + bad.join("\n  "));
}

describe("soak", () => {
  it("four kinds of life survive weeks of play, saves and reloads", () => {
    live("civilian", 11, 3000, (s) => s);
    live("powered hero", 22, 3000, (s) => {
      let t = hydrate({ ...s, powers: true } as GameState);
      const choice = t.hero?.choices?.[0];
      if (choice) t = performAction(t, 0, `power:choose:${choice}`).state;
      return performAction(t, 0, "identity:create:Hero:domino:#2f6fe0:#ffe04a:1:Soakman").state;
    });
    live("criminal", 33, 3000, (s) => ({ ...s, money: 4000, crime: { ...(s.crime as any), rep: 40 } } as GameState));
    live("broke", 44, 2000, (s) => ({ ...s, money: 5, savings: 0 }));
    expect(problems).toEqual([]);
  });
});
