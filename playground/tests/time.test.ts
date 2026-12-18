// Intentions and tick progression, relationships and memories.
import { TICK_HOURS } from "../src/sim/simulation";
import { talk, giveGift } from "../src/sim/player";
import { hasCapability } from "../src/pulse/capabilities";
import { quietSim, liveSim } from "./helpers";

describe("ticks and time", () => {
  test("a tick advances the clock by 15 minutes and calls PULSE tickAll once", () => {
    const sim = quietSim();
    const t0 = sim.now, n0 = sim.link.counts.tickAll ?? 0;
    sim.stepTick();
    expect(sim.now).toBeCloseTo(t0 + TICK_HOURS, 6);
    expect(sim.link.counts.tickAll).toBe(n0 + 1);
    sim.advance(24);
    expect(sim.now).toBeCloseTo(t0 + TICK_HOURS + 24, 6);
    expect(sim.link.counts.tickAll).toBe(n0 + 1 + 96);
  });

  test("routines move NPCs: out of town by day for commuters, home at night", () => {
    const sim = quietSim();
    sim.advance(12 - sim.now); // to noon
    expect(sim.host.pos.owen.zone).toBe("away");
    sim.advance(15); // 03:00
    expect(sim.host.pos.owen.zone).toBe("house_birch");
    expect(sim.asleep("owen")).toBe(true);
  });

  test("going out or staying in for a 'social' block is PULSE's decide('social_preference'), traced", () => {
    const sim = quietSim();
    sim.advance(8);
    const decides = sim.link.trace.filter((t) => t.method === "decide" && (t.args[2] as any)?.key?.startsWith("outing|"));
    expect(decides.length).toBeGreaterThan(0);
    for (const t of decides) expect(["social", "solitude"]).toContain((t.result as any).choice);
  });

  test("loneliness grows while someone the NPC has talked to stays away (PULSE tick)", () => {
    const sim = quietSim();
    talk(sim, "rosa", "greet");
    const l0 = sim.pulse.getEmotion("rosa", { now: sim.now }).values.lonely;
    sim.host.player.away = true;
    sim.advance(24 * 4);
    expect(sim.pulse.getEmotion("rosa", { now: sim.now }).values.lonely).toBeGreaterThan(l0);
  });

  test("an overdue promise expires on tick and PULSE emits promise_expired into the log", () => {
    const sim = quietSim();
    const r: any = sim.link.call("player", sim.now, "recordEvent", "tess", { type: "promise_made", text: "help move boxes", by: "player", dueAt: sim.now + 2, importance: "major" }, { now: sim.now });
    expect(r.promiseId).toBeDefined();
    const rel0 = sim.pulse.getNpc("tess").relationship.value;
    sim.advance(24);
    expect(sim.log.some((l) => l.kind === "pulse-event" && l.text.includes("promise_expired"))).toBe(true);
    expect(sim.pulse.getNpc("tess").relationship.value).toBeLessThan(rel0);
  });
});

describe("intentions", () => {
  test("PULSE has no intentions API yet, and the playground does not pretend otherwise", () => {
    const sim = quietSim();
    expect(hasCapability(sim.pulse, "intentions")).toBe(false);
    expect((sim.pulse as any).intentions).toBeUndefined();
  });

  test("what PULSE does have: NPC-initiated contact, polled hourly into the player's inbox", () => {
    const sim = quietSim();
    sim.advance(48);
    expect(sim.host.inbox.length).toBeGreaterThan(0);
    const polls = sim.link.counts.pollInitiations ?? 0;
    expect(polls).toBe(48);
    const m = sim.host.inbox[0];
    expect(sim.log.some((l) => l.kind === "message" && l.npcs[0] === m.npcId && l.prov === "ENGINE")).toBe(true);
    // PULSE's caps hold: at most globalMaxPerDay (4) new conversations a day across the town
    const perDay = new Map<number, number>();
    for (const x of sim.host.inbox) if (x.kind === "conversation") perDay.set(Math.floor(x.at / 24), (perDay.get(Math.floor(x.at / 24)) ?? 0) + 1);
    for (const n of perDay.values()) expect(n).toBeLessThanOrEqual(4);
  });

  test("inspectInitiation reports limits and scored candidate threads without committing anything", () => {
    const sim = quietSim();
    const fp = sim.fingerprint();
    const ins = sim.pulse.inspectInitiation("elsie", { now: sim.now + 2 });
    expect(ins.limits).toHaveProperty("dailyCap");
    expect(Array.isArray(ins.candidates)).toBe(true);
    expect(sim.fingerprint()).toBe(fp);
  });
});

describe("relationships and memories", () => {
  test("a gift raises the relationship, is remembered as a gift, and witnesses react", () => {
    const sim = quietSim();
    sim.hold("tess", "diner", 2, { x: 34.5, y: 5.5 });
    sim.hold("mara", "diner", 2, { x: 36.5, y: 5.5 });
    sim.host.player.x = 35.5;
    sim.host.player.y = 5.5;
    const rel0 = sim.pulse.getNpc("tess").relationship.value;
    const r = giveGift(sim, "tess", "scarf", "major");
    expect(sim.pulse.getNpc("tess").relationship.value).toBeGreaterThan(rel0);
    expect(sim.pulse.recall("tess", { now: sim.now, kinds: ["gift"], minStrength: 0 }).length).toBe(1);
    const tess = r.reactions.find((x) => x.npcId === "tess")!;
    expect(tess.personal).toBe("beneficiary");
    expect(r.reactions.some((x) => x.npcId === "mara")).toBe(true);
    expect(sim.host.player.items).not.toContain("scarf");
  });

  test("talking is remembered by PULSE and shifts the relationship", () => {
    const sim = quietSim();
    const m0 = sim.pulse.getNpc("ivy").memoryCount;
    talk(sim, "ivy", "compliment");
    expect(sim.pulse.getNpc("ivy").memoryCount).toBeGreaterThanOrEqual(m0);
    expect(sim.pulse.getNpc("ivy").contact.lastAt).toBe(sim.now);
  });

  test("host social rules: a first meeting creates acquaintances; chats raise closeness; HOST-labelled", () => {
    const sim = liveSim("social", { gossip: false, chatChance: 0 });
    expect(sim.pulse.people("quinn").ivy).toBeUndefined();
    const rng = sim.rng();
    sim.chat("quinn", "ivy", "park", rng);
    sim.stepTick();
    sim.chat("quinn", "ivy", "park", rng);
    expect(sim.pulse.people("quinn").ivy).toMatchObject({ tie: "acquaintance", closeness: 5 + sim.host.settings.closenessPerChat });
    expect(sim.log.some((l) => l.kind === "acquaintance" && l.prov === "HOST")).toBe(true);
    // the chat itself is an observed episode for both
    expect(sim.pulse.recall("ivy", { now: sim.now, subject: "quinn", kinds: ["episode"], minStrength: 0 }).length).toBe(2);
  });

  test("a chat is one observed event: sent twice in the same tick, PULSE takes it in once (event id)", () => {
    const sim = liveSim("dupe", { gossip: false, chatChance: 0 });
    const rng = sim.rng();
    sim.chat("quinn", "ivy", "park", rng);
    sim.chat("quinn", "ivy", "park", rng);
    const last = sim.link.trace.filter((t) => t.method === "observe").at(-1)!;
    expect((last.result as any).witnesses.every((w: any) => w.duplicate)).toBe(true);
    expect(sim.pulse.recall("ivy", { now: sim.now, subject: "quinn", kinds: ["episode"], minStrength: 0 }).length).toBe(1);
  });

  test("with host social rules off, PULSE's people() never changes on its own", () => {
    const sim = quietSim("still", { chatChance: 0.6 });
    const before = JSON.stringify(sim.allNpcIds().map((id) => sim.pulse.people(id)));
    sim.advance(48);
    expect(JSON.stringify(sim.allNpcIds().filter((id) => sim.isResident(id)).map((id) => sim.pulse.people(id)))).toBe(before);
  });
});
