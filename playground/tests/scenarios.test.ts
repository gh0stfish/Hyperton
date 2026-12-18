// Scenarios: each runs on the real engine, can be reset exactly, re-runs to the same end state, and shows the PULSE
// behaviour it is meant to exercise.
import { SCENARIOS, SCENARIO } from "../src/scenarios/library";
import { runScenario, rerunAndCompare, holdersOf } from "../src/scenarios/framework";
import { liveSim } from "./helpers";

describe("every scenario", () => {
  for (const def of SCENARIOS) {
    test(`${def.name}: runs, resets exactly, and reproduces`, () => {
      const sim = liveSim(`scn-${def.id}`);
      sim.advance(3);
      const fp0 = sim.fingerprint();
      const first = runScenario(sim, def, {});
      expect(first.report.lines.length).toBeGreaterThan(0);
      expect(sim.log.some((l) => l.prov === "SCENARIO")).toBe(true);
      const again = rerunAndCompare(sim, def, first);
      expect(again.same).toBe(true);
      sim.restore(first.before);
      expect(sim.fingerprint()).toBe(fp0);
    });
  }
  test("there are nine, with configurable parameters", () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(["theft", "rumour", "lying", "argument", "gift", "secret", "suspicion", "absence", "acquaintance"]);
    for (const s of SCENARIOS) expect(s.params.length).toBeGreaterThan(0);
  });
});

describe("what the scenarios show", () => {
  test("Theft: witnesses who notice believe the thief stole; the far witness may not notice", () => {
    const sim = liveSim("theft");
    const { report } = runScenario(sim, SCENARIO.theft, { followHours: 0 });
    const holders = holdersOf(sim, { subject: "theo", relation: "steal", object: "tess" }).map((h) => h.id);
    expect(holders).toEqual(expect.arrayContaining(["theo", "tess"]));
    expect(report.lines.some((l) => /Hugo: (noticed|did not notice) \(chance 0\.\d+\)/.test(l))).toBe(true);
  });

  test("Theft by the player runs PULSE reactions for the witnesses", () => {
    const sim = liveSim("ptheft");
    runScenario(sim, SCENARIO.theft, { thief: "player", followHours: 0 });
    expect(sim.log.some((l) => l.kind === "reaction" && l.prov === "ENGINE")).toBe(true);
    expect(holdersOf(sim, { subject: "player", relation: "is", object: "thief" }).length).toBeGreaterThan(0);
  });

  test("Rumour: the repeat is reported as 'repeated'; the independent witness strengthens it", () => {
    const sim = liveSim("rumour");
    const { report } = runScenario(sim, SCENARIO.rumour, { followHours: 0 });
    expect(report.lines.find((l) => l.includes("again"))).toMatch(/repeated/);
    expect(report.lines.find((l) => l.includes("saw it for themselves"))).toMatch(/stronger/);
  });

  test("Rumour without the host gossip driver does not spread beyond who was told", () => {
    const sim = liveSim("rumour-quiet", { gossip: false });
    runScenario(sim, SCENARIO.rumour, { followHours: 48, secondSource: "" });
    const holders = holdersOf(sim, { subject: "dev", relation: "dating", object: "tess" }).map((h) => h.id).sort();
    expect(holders).toEqual(["elsie", "rosa"]);
  });

  test("Lying with a locked truth and canLie false: PULSE refuses the cover story and the telling", () => {
    const sim = liveSim("lie-locked");
    const { report } = runScenario(sim, SCENARIO.lying, { lockTruth: true, canLie: false, followHours: 0 });
    expect(report.lines.join("\n")).toMatch(/PULSE refused the cover story/);
    expect(report.lines.join("\n")).toMatch(/refused \(rule canLie\)/);
    expect(holdersOf(sim, { subject: "rent", relation: "is", object: "rising", negated: true }).filter((h) => h.id === "quinn")).toEqual([]);
  });

  test("Lying with canLie true: the dupe believes it until shown proof; the liar is cornered", () => {
    const sim = liveSim("lie-open");
    const { report } = runScenario(sim, SCENARIO.lying, { lockTruth: true, canLie: true, followHours: 0 });
    expect(report.lines.join("\n")).toMatch(/cornered: true/);
    const lie = sim.pulse.beliefs("victor", { subject: "rent", includeLies: true }).find((b) => b.isLie)!;
    expect(lie.exposed).toBe(true);
  });

  test("Secret: the promised keeper is refused by PULSE; the secret stays with those who overheard it", () => {
    const sim = liveSim("secret");
    const { report } = runScenario(sim, SCENARIO.secret, { followHours: 0 });
    expect(report.lines.join("\n")).toMatch(/refused \(rule secret\)/);
    expect(holdersOf(sim, { subject: "victor", relation: "plans", object: "selling_apartments" }).map((h) => h.id).sort()).toEqual(["owen", "rosa", "victor"]);
  });

  test("Suspicion: confidence never falls between sightings and grows with each one noticed", () => {
    const sim = liveSim("susp");
    const { report } = runScenario(sim, SCENARIO.suspicion, { sightings: 5, distance: 5 });
    const rows = report.tables[0].rows;
    const conf = rows.map((r) => Number(r[4]));
    for (let i = 1; i < conf.length; i++) expect(conf[i]).toBeGreaterThanOrEqual(conf[i - 1]);
    expect(conf.at(-1)!).toBeGreaterThan(conf[0]);
  });

  test("Argument: both decisions come from PULSE decide('disagreement') and are traced", () => {
    const sim = liveSim("arg");
    runScenario(sim, SCENARIO.argument, { followHours: 0 });
    const ds = sim.link.trace.filter((t) => t.method === "decide" && t.args[1] === "disagreement" && t.origin === "scenario");
    expect(ds.map((t) => t.npcIds[0]).sort()).toEqual(["felix", "sam"]);
  });

  test("Absence: the player away means no witnessing by the player; days pass", () => {
    const sim = liveSim("abs");
    const t0 = sim.now;
    runScenario(sim, SCENARIO.absence, { days: 2 });
    expect(sim.now).toBeCloseTo(t0 + 48, 6);
    expect(sim.host.player.away).toBe(false);
  });
});
