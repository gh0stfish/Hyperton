// Observation and belief updates, information sharing and source provenance, locked facts and information
// restrictions. Every expectation is about what the real engine returns through the playground's own code paths.
import { tell, announce, playerAct } from "../src/sim/player";
import { beliefOrigin } from "../src/ui/inspector";
import { quietSim } from "./helpers";

describe("observation and belief updates", () => {
  test("a close witness of an NPC theft sees it (0.9) and infers thief/criminal at PULSE's inferred weight", () => {
    const sim = quietSim();
    const r = sim.link.call("scenario", sim.now, "observe", {
      facts: { actor: "theo", act: "steal", object: "tip_money", target: "tess", place: "diner", tags: ["theft", "crime"] },
      witnesses: [{ id: "mara", distance: 2 }],
    }, { now: sim.now });
    const w = r.witnesses[0];
    expect(w.noticed).toBe(true);
    const saw = sim.pulse.beliefs("mara", { subject: "theo", relation: "steal" })[0];
    expect(saw).toMatchObject({ object: "tess", source: "saw", confidence: 0.9 });
    const thief = sim.pulse.beliefs("mara", { subject: "theo", relation: "is", object: "thief" })[0];
    expect(thief).toMatchObject({ source: "inferred", rule: "thief" });
    expect(thief.confidence).toBeCloseTo(0.27, 5);
    // an episode memory with its source
    const ep = sim.pulse.recall("mara", { now: sim.now, subject: "theo", kinds: ["episode"], minStrength: 0 })[0];
    expect(ep.data).toMatchObject({ source: "saw" });
  });

  test("notice chance falls with distance: far witnesses can miss what near ones see", () => {
    const sim = quietSim();
    const r = sim.link.call("scenario", sim.now, "observe", {
      facts: { actor: "theo", act: "lurk", place: "street", tags: ["suspicious"] },
      witnesses: [{ id: "carmen", distance: 1 }, { id: "hugo", distance: 39 }],
    }, { now: sim.now });
    const near = r.witnesses.find((w) => w.npcId === "carmen")!, far = r.witnesses.find((w) => w.npcId === "hugo")!;
    expect(near.chance!).toBeGreaterThan(far.chance!);
  });

  test("repeated independent sightings strengthen a belief; the same event sent twice does not", () => {
    const sim = quietSim();
    const see = (id?: string) => sim.link.call("scenario", sim.now, "observe", { ...(id ? { id } : {}), facts: { actor: "theo", act: "lurk", place: "street", tags: ["suspicious"] }, witnesses: [{ id: "carmen", sure: true }] }, { now: sim.now });
    see("sighting-1");
    const c1 = sim.pulse.beliefs("carmen", { subject: "theo", relation: "is", object: "suspicious" })[0].confidence;
    const dup = see("sighting-1");
    expect(dup.witnesses[0].duplicate).toBe(true);
    expect(sim.pulse.beliefs("carmen", { subject: "theo", relation: "is", object: "suspicious" })[0].confidence).toBe(c1);
    see("sighting-2");
    const b = sim.pulse.beliefs("carmen", { subject: "theo", relation: "is", object: "suspicious" })[0];
    expect(b.confidence).toBeGreaterThan(c1);
    expect(b.origins.length).toBe(2);
  });

  test("the playground's witnesses are the NPCs who can see the player: same building, or outdoors in range; not asleep", () => {
    const sim = quietSim();
    sim.hold("tess", "diner", 2, { x: 34.5, y: 5.5 });
    sim.hold("hugo", "house_cedar", 2);
    sim.host.player.x = 35.5;
    sim.host.player.y = 4.5;
    const ids = sim.witnessesAt(sim.host.player).map((w) => w.id);
    expect(ids).toContain("tess");
    expect(ids).not.toContain("hugo");
    const rs = playerAct(sim, "took_tips", { act: "steal", object: "tip_money", tags: ["theft", "crime"] }, "took the tips");
    expect(rs.map((r) => r.npcId)).toContain("tess");
    expect(sim.pulse.beliefs("tess", { subject: "player", relation: "is", object: "thief" }).length).toBe(1);
  });
});

describe("information sharing and provenance", () => {
  test("hearsay from an NPC is weighed by the listener's trust in that teller (0.4 x trust)", () => {
    const sim = quietSim();
    const trust = sim.pulse.people("mara").rosa.trust!;
    const r = sim.link.call("scenario", sim.now, "inform", "mara", { from: "rosa", subject: "dev", relation: "dating", object: "tess" }, { now: sim.now });
    expect(r.ok).toBe(true);
    expect(r.source).toBe("heard");
    expect(r.weight).toBeCloseTo(0.4 * (trust / 100), 3);
    const b = sim.pulse.beliefs("mara", { subject: "dev" })[0];
    expect(b).toMatchObject({ from: "rosa", source: "heard" });
    expect(beliefOrigin(b).label).toBe("LEARNED");
  });

  test("being told something about the teller themselves is 'told' (0.6)", () => {
    const sim = quietSim();
    const r = sim.link.call("scenario", sim.now, "inform", "mara", { from: "tess", subject: "tess", relation: "likes", object: "jazz" }, { now: sim.now });
    expect(r.source).toBe("told");
  });

  test("repeats are not corroboration: the same teller again, or the story coming back round, changes nothing", () => {
    const sim = quietSim();
    const fact = { subject: "dev", relation: "dating", object: "tess" };
    sim.link.call("scenario", sim.now, "inform", "elsie", { from: "rosa", ...fact }, { now: sim.now });
    const again = sim.link.call("scenario", sim.now, "inform", "elsie", { from: "rosa", ...fact }, { now: sim.now });
    expect(again.beliefs![0].change).toBe("repeated");
    // Elsie passes it on to Bram; Bram's belief rests on Rosa's word, so Rosa telling Bram directly is a repeat too
    sim.link.call("scenario", sim.now, "inform", "bram", { from: "elsie", ...fact }, { now: sim.now });
    expect(sim.pulse.beliefs("bram", fact)[0].origins).toEqual(["rosa"]);
    const round = sim.link.call("scenario", sim.now, "inform", "bram", { from: "rosa", ...fact }, { now: sim.now });
    expect(round.beliefs![0].change).toBe("repeated");
  });

  test("an independent witness's telling counts as new evidence", () => {
    const sim = quietSim();
    const fact = { subject: "dev", relation: "dating", object: "tess" };
    sim.link.call("scenario", sim.now, "inform", "elsie", { from: "rosa", ...fact }, { now: sim.now });
    const c1 = sim.pulse.beliefs("elsie", fact)[0].confidence;
    sim.link.call("scenario", sim.now, "observe", { facts: { actor: "dev", act: "dating", target: "tess" }, witnesses: [{ id: "jonah", sure: true }] }, { now: sim.now });
    const r = sim.link.call("scenario", sim.now, "inform", "elsie", { from: "jonah", ...fact }, { now: sim.now });
    expect(r.beliefs![0].change).not.toBe("repeated");
    const b = sim.pulse.beliefs("elsie", fact)[0];
    expect(b.confidence).toBeGreaterThan(c1);
    expect(b.origins).toEqual(expect.arrayContaining(["rosa", expect.stringMatching(/^jonah:m/)]));
  });

  test("game-supplied, player-supplied and learned information are told apart", () => {
    const sim = quietSim();
    announce(sim, { subject: "festival", relation: "is", object: "saturday" }, ["ivy"]);
    tell(sim, "ivy", { subject: "victor", relation: "is", object: "in_debt" });
    sim.link.call("scenario", sim.now, "observe", { facts: { actor: "lou", act: "fix", object: "bike" }, witnesses: [{ id: "ivy", sure: true }] }, { now: sim.now });
    const bs = sim.pulse.beliefs("ivy");
    const by = (s: string) => bs.find((b) => b.subject === s)!;
    expect(by("festival")).toMatchObject({ source: "system" });
    expect(beliefOrigin(by("festival")).label).toBe("GAME");
    expect(by("victor")).toMatchObject({ from: "player" });
    expect(beliefOrigin(by("victor")).label).toBe("PLAYER");
    expect(beliefOrigin(by("lou")).label).toBe("LEARNED");
    expect(beliefOrigin(sim.pulse.beliefs("agnes")[0]).label).toBe("GAME"); // backstory
    // the event log carries the same provenance
    expect(sim.log.find((l) => l.kind === "announce")!.prov).toBe("GAME");
  });

  test("the host gossip driver only proposes; PULSE decides the listener's belief", () => {
    const sim = quietSim("g", { gossip: true });
    const cand = sim.gossipCandidate("felix", "lou");
    expect(cand).toMatchObject({ subject: "sam", relation: "is", object: "cheat" });
    sim.gossip("felix", "lou");
    const b = sim.pulse.beliefs("lou", { subject: "sam" })[0];
    expect(b).toMatchObject({ from: "felix", source: "heard" });
    expect(sim.log.at(-1)!.prov).toBe("ENGINE");
    expect(sim.gossipCandidate("felix", "lou")).not.toMatchObject({ subject: "sam", object: "cheat" }); // not proposed twice
  });
});

describe("locked facts and information restrictions", () => {
  test("an NPC cannot pass on its own secret: inform() is refused with rule 'secret' and the listener learns nothing", () => {
    const sim = quietSim();
    const r = sim.link.call("scenario", sim.now, "inform", "owen", { from: "victor", subject: "victor", relation: "plans", object: "selling_apartments" }, { now: sim.now });
    expect(r).toMatchObject({ ok: false, rule: "secret" });
    expect(sim.pulse.beliefs("owen", { subject: "victor", relation: "plans" })).toEqual([]);
    expect(sim.pulse.checkLine({ text: "Victor is selling", facts: [{ subject: "victor", relation: "plans", object: "selling_apartments" }] }, { speaker: "victor" }).ok).toBe(false);
  });

  test("the host gossip driver's attempts at secrets are blocked by PULSE and logged as such", () => {
    const sim = quietSim("s", { gossip: true });
    const secret = sim.pulse.beliefs("tess", { subject: "tess", relation: "saving_for" })[0];
    expect(sim.gossip("tess", "mara", secret)).toMatch(/blocked/);
    const last = sim.log.at(-1)!;
    expect(last).toMatchObject({ kind: "blocked", prov: "ENGINE" });
    expect(sim.pulse.beliefs("mara", { subject: "tess", relation: "saving_for" })).toEqual([]);
  });

  test("a locked story fact is not moved by contradicting evidence", () => {
    const sim = quietSim();
    const r = sim.link.call("scenario", sim.now, "inform", "agnes", { from: "player", subject: "fountain", relation: "built_by", object: "agnes", negated: true, source: "saw" }, { now: sim.now });
    expect(r.ok).toBe(true);
    const b = sim.pulse.beliefs("agnes", { subject: "fountain" }).find((x) => !x.negated)!;
    expect(b).toMatchObject({ locked: true, confidence: 1 });
  });

  test("canLie: false forbids a cover story against a locked truth; canLie: true allows it", () => {
    const sim = quietSim();
    sim.link.call("scenario", sim.now, "believe", "victor", { subject: "rent", relation: "is", object: "rising", locked: true }, { now: sim.now });
    const lie = { subject: "rent", relation: "is", object: "rising", negated: true };
    expect(sim.link.attempt("scenario", sim.now, "believe", "victor", { ...lie, isLie: true }, { now: sim.now })).toMatchObject({ ok: false, error: expect.stringMatching(/canLie/) });
    expect(sim.link.call("scenario", sim.now, "inform", "quinn", { from: "victor", ...lie }, { now: sim.now })).toMatchObject({ ok: false, rule: "canLie" });
    expect(sim.setSettings({ canLie: true }).ok).toBe(true);
    expect(sim.pulse.getWorld().rules.canLie).toBe(true);
    expect(sim.link.attempt("scenario", sim.now, "believe", "victor", { ...lie, isLie: true }, { now: sim.now }).ok).toBe(true);
    const told = sim.link.call("scenario", sim.now, "inform", "quinn", { from: "victor", ...lie }, { now: sim.now });
    expect(told.ok).toBe(true);
    // and PULSE refuses to switch canLie off again while Victor holds that lie
    expect(sim.setSettings({ canLie: false }).ok).toBe(false);
    expect(sim.host.settings.canLie).toBe(true);
  });

  test("a lie is hidden from beliefs() unless asked for, and wears down into 'exposed' under contradicting evidence", () => {
    const sim = quietSim();
    const lie = { subject: "rent", relation: "is", object: "rising", negated: true };
    sim.link.call("scenario", sim.now, "believe", "victor", { ...lie, isLie: true }, { now: sim.now });
    expect(sim.pulse.beliefs("victor", { subject: "rent" }).some((b) => b.isLie)).toBe(false);
    expect(sim.pulse.beliefs("victor", { subject: "rent", includeLies: true }).some((b) => b.isLie)).toBe(true);
    const r = sim.link.call("scenario", sim.now, "inform", "victor", { from: "quinn", subject: "rent", relation: "is", object: "rising", source: "saw" }, { now: sim.now });
    expect(r.cornered).toBe(true);
    expect(sim.pulse.beliefs("victor", { subject: "rent", includeLies: true }).find((b) => b.isLie)!.exposed).toBe(true);
  });
});
