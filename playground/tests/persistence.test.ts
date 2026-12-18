// PULSE state persistence and restoration, determinism, and NPC tiers (dormant and transient visitors).
import { Simulation } from "../src/sim/simulation";
import { checkDeterminism, fromSnapshot } from "../src/sim/determinism";
import { tell } from "../src/sim/player";
import { liveSim } from "./helpers";

describe("save and restore", () => {
  test("a save file round-trips through JSON and the town carries on exactly as if never saved", () => {
    const a = liveSim("persist");
    a.advance(30);
    tell(a, "rosa", { subject: "victor", relation: "is", object: "in_debt" });
    const save = JSON.parse(JSON.stringify(a.save("test")));
    const b = new Simulation("something-else");
    b.load(save);
    expect(b.fingerprint()).toBe(a.fingerprint());
    a.advance(36);
    b.advance(36);
    expect(b.fingerprint()).toBe(a.fingerprint());
    expect(b.pulse.exportState()).toEqual(a.pulse.exportState());
  });

  test("a save keeps PULSE's full NPC state: beliefs with provenance, episodes, people, emotions, world rules", () => {
    const a = liveSim("full");
    a.advance(20);
    a.setSettings({ canLie: true });
    const b = new Simulation("x");
    b.load(JSON.parse(JSON.stringify(a.save("t"))));
    for (const id of a.allNpcIds()) {
      expect(b.pulse.beliefs(id, { includeLies: true })).toEqual(a.pulse.beliefs(id, { includeLies: true }));
      expect(b.pulse.people(id)).toEqual(a.pulse.people(id));
      expect(b.pulse.recall(id, { now: a.now, subject: null, limit: 1000, minStrength: 0 })).toEqual(a.pulse.recall(id, { now: a.now, subject: null, limit: 1000, minStrength: 0 }));
      expect(b.pulse.getEmotion(id, { now: a.now })).toEqual(a.pulse.getEmotion(id, { now: a.now }));
    }
    expect(b.pulse.getWorld().rules.canLie).toBe(true);
  });

  test("loading refuses something that is not a playground save", () => {
    const s = liveSim();
    expect(() => s.load({ nope: true } as any)).toThrow(/Not a PULSE Playground save/);
  });
});

describe("determinism", () => {
  test("the same seed and the same inputs give the same town, day after day", () => {
    const a = liveSim("same-seed"), b = liveSim("same-seed");
    for (let d = 0; d < 3; d++) {
      a.advance(24);
      b.advance(24);
      expect(a.fingerprint()).toBe(b.fingerprint());
    }
    expect(a.log.map((l) => l.text)).toEqual(b.log.map((l) => l.text));
  });

  test("a different seed gives a different town", () => {
    const a = liveSim("seed-a"), b = liveSim("seed-b");
    a.advance(24);
    b.advance(24);
    expect(a.fingerprint()).not.toBe(b.fingerprint());
  });

  test("the built-in determinism check: straight, again, and through a save/load half way", () => {
    const sim = liveSim("check");
    sim.advance(10);
    const fp = sim.fingerprint();
    const r = checkDeterminism(sim, 24);
    expect(r.same).toBe(true);
    expect(sim.fingerprint()).toBe(fp); // the live town is untouched
  });

  test("simulation speed cannot matter: ticking one at a time equals advancing in one go", () => {
    const a = liveSim("speed"), b = liveSim("speed");
    for (let i = 0; i < 96; i++) a.stepTick();
    b.advance(24);
    expect(a.fingerprint()).toBe(b.fingerprint());
  });

  test("snapshots restore exactly", () => {
    const sim = liveSim("snap");
    sim.advance(5);
    const s = sim.snapshot(), fp = sim.fingerprint();
    sim.advance(12);
    expect(sim.fingerprint()).not.toBe(fp);
    sim.restore(s);
    expect(sim.fingerprint()).toBe(fp);
    const other = fromSnapshot(s);
    expect(other.fingerprint()).toBe(fp);
  });
});

describe("NPC tiers: not every NPC is a permanent full PULSE record", () => {
  test("a returning visitor is archived with exportNpc when leaving and comes back with memories via importNpc", () => {
    const sim = liveSim("visitors");
    sim.advance(11.25 - sim.now); // Kit arrives at the diner at 11:00
    expect(sim.pulse.hasNpc("kit")).toBe(true);
    tell(sim, "kit", { subject: "diner", relation: "has", object: "new_menu" });
    const before = sim.pulse.beliefs("kit");
    sim.advance(2.5); // leaves at 13:00
    expect(sim.pulse.hasNpc("kit")).toBe(false);
    expect(sim.host.visitors.archive.kit).toBeDefined();
    expect(sim.log.some((l) => l.kind === "visitor" && l.text.includes("archived"))).toBe(true);
    sim.advance(22.5); // next day, 11:00
    expect(sim.pulse.hasNpc("kit")).toBe(true);
    expect(sim.host.visitors.archive.kit).toBeUndefined();
    expect(sim.pulse.beliefs("kit", { subject: "diner" })).toEqual(before.filter((b) => b.subject === "diner"));
  });

  test("a transient visitor gets small memory caps and is discarded on leaving", () => {
    const sim = liveSim("tourists");
    sim.advance(14.25 - sim.now); // day 1 is even (day 0): the tourist comes 14:00-17:00
    const id = Object.keys(sim.host.visitors.present).find((x) => x.startsWith("tourist_"))!;
    expect(id).toBeDefined();
    const rec: any = sim.pulse.exportNpc(id);
    expect(rec.memory.maxMemories).toBe(30);
    expect(rec.memory.maxEpisodes).toBe(30);
    sim.advance(3);
    expect(sim.pulse.hasNpc(id)).toBe(false);
    expect(sim.host.visitors.archive[id]).toBeUndefined();
    expect(sim.pulse.npcIds()).not.toContain(id);
    expect((sim.pulse.exportState().npcs as any[]).map((n) => n.id)).not.toContain(id);
  });
});
