// NPC registration and initialisation: every resident reaches PULSE with its personality, ties and knowledge, and
// the town's NPCs are genuinely different from one another.
import { RESIDENTS, TIES, peopleFor } from "../src/world/npcs";
import { quietSim } from "./helpers";

describe("registration", () => {
  const sim = quietSim("registration");
  const p = sim.pulse;

  test("all residents are registered, between 12 and 30, with unique ids", () => {
    const ids = RESIDENTS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(12);
    expect(ids.length).toBeLessThanOrEqual(30);
    expect(p.npcIds().sort()).toEqual([...ids].sort());
  });

  test("each NPC keeps its preset and traits in its PULSE profile", () => {
    for (const d of RESIDENTS) {
      const snap = p.getNpc(d.id);
      expect(snap.name).toBe(d.name);
      expect(snap.profile.presetId).toBe(d.presetId);
      for (const t of d.traits ?? []) expect(snap.profile.traits).toContain(t);
      expect(snap.relationship.value).toBe(d.relationship ?? 50);
    }
  });

  test("personalities differ: no two residents share the same personality sliders", () => {
    const keys = RESIDENTS.map((d) => JSON.stringify(p.getNpc(d.id).profile.personality));
    expect(new Set(keys).size).toBe(keys.length);
    // and the presets cover several archetypes, not one
    expect(new Set(RESIDENTS.map((d) => d.presetId)).size).toBeGreaterThanOrEqual(8);
  });

  test("who-knows-whom reaches PULSE people(), both ways, with different familiarity levels", () => {
    for (const d of RESIDENTS) expect(p.people(d.id)).toEqual(peopleFor(d.id));
    expect(p.people("mara").jonah).toEqual({ tie: "partner", trust: 90, closeness: 90 });
    expect(p.people("quinn")).toEqual({ victor: { tie: "acquaintance", trust: 45, closeness: 10 } }); // the newcomer knows only the landlord
    const ties = new Set(TIES.map((t) => t.tie));
    for (const t of ["partner", "family", "friend", "rival", "enemy", "coworker", "neighbour", "acquaintance"]) expect(ties).toContain(t);
  });

  test("backstory knowledge, secrets and locked story facts are PULSE beliefs with the right flags", () => {
    const secret = p.beliefs("victor", { subject: "victor", relation: "plans" })[0];
    expect(secret).toMatchObject({ object: "selling_apartments", secret: true, source: "backstory", confidence: 1 });
    const locked = p.beliefs("agnes", { subject: "fountain" })[0];
    expect(locked).toMatchObject({ relation: "built_by", object: "agnes", locked: true });
    expect(p.beliefs("felix", { subject: "sam" })[0]).toMatchObject({ relation: "is", object: "cheat", confidence: 0.5 });
    // NPCs know different things
    const knowledge = RESIDENTS.map((d) => JSON.stringify(p.beliefs(d.id).map((b) => [b.subject, b.relation, b.object])));
    expect(new Set(knowledge.filter((k) => k !== "[]")).size).toBe(knowledge.filter((k) => k !== "[]").length);
  });

  test("every resident starts somewhere on the map and starts with calm-ish, personality-specific emotions", () => {
    for (const d of RESIDENTS) {
      expect(sim.host.pos[d.id]).toBeDefined();
      const e = p.getEmotion(d.id, { now: sim.now });
      expect(e.values).toHaveProperty("happy");
    }
    const baselines = new Set(RESIDENTS.map((d) => JSON.stringify(p.getEmotion(d.id, { now: sim.now }).values)));
    expect(baselines.size).toBeGreaterThan(5);
  });

  test("NPCs react differently to the same player action", () => {
    const rs = sim.link.call("player", sim.now, "reactAll", RESIDENTS.map((d) => d.id), "took_tips", { now: sim.now, lines: 0, apply: false });
    expect(new Set(rs.map((r) => r.reaction)).size).toBeGreaterThan(1);
    expect(new Set(rs.map((r) => r.stance)).size).toBeGreaterThan(5);
  });
});
