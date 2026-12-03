import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { LOCATIONS, RESTAURANT_MEALS, SHOP_ITEMS, DELIVERY_MEALS, hydrate, newGameState, performAction, travelTo } from "./gameEngine";
import { generateLore } from "./generateLore";
import { getJobs } from "./jobsData";

// TEMPORARY audit harness: plays the engine at random and reports broken invariants and dead ends.
function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function deepFreeze(o: any, seen = new Set<any>()) {
  if (!o || typeof o !== "object" || seen.has(o)) return o;
  seen.add(o);
  Object.freeze(o);
  for (const k of Object.keys(o)) deepFreeze(o[k], seen);
  return o;
}

function badNumbers(o: any, path = "state", out: string[] = [], depth = 0): string[] {
  if (depth > 6 || out.length > 5) return out;
  if (typeof o === "number") {
    if (!Number.isFinite(o)) out.push(`${path}=${o}`);
  } else if (Array.isArray(o)) o.slice(0, 60).forEach((v, i) => badNumbers(v, `${path}[${i}]`, out, depth + 1));
  else if (o && typeof o === "object") for (const k of Object.keys(o)) badNumbers(o[k], `${path}.${k}`, out, depth + 1);
  return out;
}

const ACTIONS = [
  "rest", "relax", "sleep", "cook", "wait", "news", "chat", "work", "work", "work", "exercise", "tour", "investigate", "practice:music", "practice:fighting",
  "practice:dancing", "learncoding", "youtube", "advice", "hospital:bedrest", "hospital:discharge", "hospital:checkup", "hospital:diagnose",
  "bank:deposit:50", "bank:withdraw:all", "bank:loan:200", "bank:repay:all", "bank:rent:all", "bank:medical:all", "mobilebank:deposit:20", "mobilebank:loan:100",
  "groom:salon", "groom:spa", "delivery:order:delivery_burger", "freelance:register", "promotion:accept", "raise:ask", "parentjob:accept",
];

describe("AUDIT fuzz", () => {
  it("plays 40 lives", { timeout: 120000 }, () => {
    const issues = new Map<string, string>();
    const stats = { steps: 0, deaths: 0, shifts: 0, events: 0, hospital: 0, employedSteps: 0, maxDay: 0, errorsReturned: 0 };
    const note = (key: string, detail: string) => { if (!issues.has(key)) issues.set(key, detail); };

    for (let seed = 1; seed <= 40; seed++) {
      const rng = mulberry(seed * 7919);
      const spy = spyOn(Math, "random").and.callFake(rng);
      let snap: any;
      try {
        const lore = generateLore("Fuzz Person", { origin: (["home", "new", "returning"] as any[])[seed % 3], age: 18 + (seed % 40) });
        snap = newGameState("Fuzz Person", lore, seed % 2 ? { opening: undefined } : {}).state;
        if (seed % 4 !== 0) {
          const jobs = getJobs(lore);
          const pick = jobs[seed % jobs.length];
          snap = hydrate({ ...snap, job: pick.id, employment: undefined });
        }
      } catch (e: any) { note("newGame threw", String(e?.stack || e).slice(0, 300)); spy.and.callThrough(); continue; }
      let state = snap;
      // Give each life a fighting chance so the run reaches jobs, banks and hospitals.
      state = { ...state, money: state.money + 500 };
      let lastDay = state.day;
      const jobPlace = state.job ? getJobs(state.lore).find((j: any) => j.id === state.job)?.place : undefined;
      for (let step = 0; step < 1500 && !state.dead; step++) {
        const roll = rng();
        let id: string;
        let res: any;
        const before = state;
        deepFreeze(before);
        try {
          if (jobPlace && roll < 0.35) {
            if (before.location !== jobPlace) { res = travelTo(before, jobPlace); id = `travel:${jobPlace}`; }
            else { id = "work"; res = performAction(before, 0, id); }
          } else if (roll < 0.45) {
            id = rng() < 0.5 ? "rest" : "sleep"; if (before.location !== "home") { res = travelTo(before, "home"); id = "travel:home"; } else res = performAction(before, 0, id);
          } else if (roll < 0.55) {
            const loc = LOCATIONS[Math.floor(rng() * LOCATIONS.length)].id;
            res = travelTo(before, loc); id = `travel:${loc}`;
          } else if (roll < 0.62) {
            const meal = RESTAURANT_MEALS[Math.floor(rng() * RESTAURANT_MEALS.length)];
            id = `restaurant:${meal.id}`; res = performAction(before, 0, id);
          } else if (roll < 0.67) {
            const item = SHOP_ITEMS[Math.floor(rng() * SHOP_ITEMS.length)];
            id = `buy:${item.id}`; res = performAction(before, 0, id);
          } else if (roll < 0.73 && before.inventory.length) {
            const inv = before.inventory[Math.floor(rng() * before.inventory.length)];
            id = `item:${rng() < 0.7 ? "use" : "sell"}:${inv.id}`; res = performAction(before, 0, id);
          } else if (roll < 0.76) {
            id = `workevent:${Math.floor(rng() * 3)}`; res = performAction(before, 0, id);
          } else {
            id = ACTIONS[Math.floor(rng() * ACTIONS.length)]; res = performAction(before, 0, id);
          }
        } catch (e: any) {
          note(`THROW ${String(e?.message || e).slice(0, 80)}`, `seed ${seed} step ${step} action ${(id! as string) || "?"}: ${String(e?.stack || e).slice(0, 400)}`);
          break;
        }
        state = res.state;
        stats.steps++;
        stats.maxDay = Math.max(stats.maxDay, state.day);
        if (state.employment) stats.employedSteps++;
        if (id === "work" && before.lastWorkSlot !== state.lastWorkSlot) stats.shifts++;
        if (state.pendingWorkplaceEvent) stats.events++;
        if (state.hospitalUntil > 0) stats.hospital++;
        if (state.dead) stats.deaths++;
        const bn = badNumbers(state);
        if (bn.length) note(`NaN ${bn[0].replace(/\[\d+\]/g, "[]")}`, `seed ${seed} step ${step} action ${id}: ${bn.join(", ")}`);
        for (const k of ["health", "energy", "hunger", "happiness"]) {
          const v = (state as any)[k];
          if (v < 0 || v > 100) note(`range ${k}`, `seed ${seed} step ${step} action ${id}: ${k}=${v}`);
        }
        if (state.money < 0) note("negative money", `seed ${seed} step ${step} action ${id}: money=${state.money}`);
        if (state.savings < 0) note("negative savings", `seed ${seed} step ${step} action ${id}: savings=${state.savings}`);
        if (state.loan < 0) note("negative loan", `seed ${seed} step ${step} action ${id}: loan=${state.loan}`);
        if (state.hour < 0 || state.hour >= 24) note("hour range", `seed ${seed} step ${step} action ${id}: hour=${state.hour}`);
        if (state.day < lastDay) note("day went backwards", `seed ${seed} step ${step} action ${id}`);
        lastDay = state.day;

        // Dead-end checks.
        if (!state.dead && state.pendingWorkplaceEvent) {
          const t = performAction(deepFreeze(JSON.parse(JSON.stringify(state))), 0, "workevent:0");
          if (t.state.pendingWorkplaceEvent) note("SOFTLOCK workplace event cannot be resolved", `seed ${seed} step ${step} after ${id}: loc=${state.location} hour=${state.hour} energy=${state.energy} hospitalUntil=${state.hospitalUntil} employed=${!!state.employment}; reply: ${(t.logs || []).join(" | ").slice(0, 160)}`);
        }
        if (!state.dead && state.hospitalUntil > 0) {
          let probe: any = JSON.parse(JSON.stringify(state));
          let freed = false;
          for (let i = 0; i < 30 && !probe.dead; i++) {
            probe = performAction(probe, 0, probe.hospitalUntil - (probe.day - 1) * 24 - probe.hour > 0 ? "hospital:bedrest" : "hospital:discharge").state;
            if (probe.hospitalUntil === 0) { freed = true; break; }
          }
          if (!freed && !probe.dead) note("SOFTLOCK hospital stay never ends", `seed ${seed} step ${step} after ${id}: loc=${state.location}`);
        }
        if (!state.dead && state.energy <= 0.0001 && state.hospitalUntil === 0) {
          const t = performAction(JSON.parse(JSON.stringify(state)), 0, "rest");
          if (t.state.energy <= 0.0001 && !t.state.dead && t.state.hospitalUntil === 0) note("SOFTLOCK zero energy cannot recover", `seed ${seed} step ${step} after ${id}`);
        }
        // Serialisation round trip must survive hydrate.
        if (step % 25 === 0) {
          try {
            const h = hydrate(JSON.parse(JSON.stringify(state)));
            if (h.day !== state.day || h.money !== state.money) note("hydrate changes core numbers", `seed ${seed} step ${step}: day ${state.day}->${h.day} money ${state.money}->${h.money}`);
          } catch (e: any) { note("hydrate threw", String(e?.stack || e).slice(0, 300)); }
        }
        // Occasionally feed and rest so lives last long enough to be interesting.
        if (step % 40 === 39 && !state.dead && state.hospitalUntil === 0) {
          state = { ...state, hunger: 80, energy: Math.max(state.energy, 60), health: Math.max(state.health, 60) };
        }
      }
      spy.and.callThrough();
    }

    const report = [...issues.entries()].map(([k, v]) => `* ${k}\n    ${v}`).join("\n");
    if (report) console.log("STATS " + JSON.stringify(stats));
    expect(report).toBe("");
  });
});
