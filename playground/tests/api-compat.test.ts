// Compatibility with the real, installed PULSE: the package is the GitHub one, every method the playground calls exists,
// and the return shapes the playground's type declarations describe match what the engine actually returns.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as pulseNpc from "pulse-npc";
import { Pulse, PULSE_VERSION } from "pulse-npc";
import { TRACED } from "../src/pulse/link";
import { detectCapabilities } from "../src/pulse/capabilities";
import { quietSim } from "./helpers";

const READS = ["getNpc", "hasNpc", "npcIds", "getEmotion", "opinionOf", "attitudes", "memorySummary", "explain", "recall", "facts", "beliefs", "people",
  "inspectInitiation", "pendingInitiation", "currentConversation", "getWorld", "checkLine", "exportState", "importState", "drainEvents", "clockInfo"];

describe("the installed PULSE package", () => {
  test("is pulse-npc from github.com/gh0stfish/PULSE, resolved to a commit by the lockfile", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(pkg.dependencies["pulse-npc"]).toMatch(/github\.com\/gh0stfish\/PULSE\.git#main$/);
    const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
    expect(lock.packages["node_modules/pulse-npc"].resolved).toMatch(/gh0stfish\/PULSE\.git#[0-9a-f]{40}$/);
    const req = createRequire(import.meta.url);
    expect(req.resolve("pulse-npc/package.json")).toMatch(/node_modules[\\/]pulse-npc[\\/]package\.json$/);
    expect(typeof PULSE_VERSION).toBe("string");
  });

  test("the playground's Simulation runs on a real Pulse instance, not a stand-in", () => {
    const sim = quietSim();
    expect(sim.link.pulse).toBeInstanceOf(Pulse);
    expect(Object.getPrototypeOf(sim.link.pulse)).toBe(pulseNpc.Pulse.prototype);
  });

  test("every method the playground calls exists on Pulse", () => {
    const missing = [...TRACED, ...READS].filter((m) => typeof (Pulse.prototype as any)[m] !== "function");
    expect(missing).toEqual([]);
  });

  test("capabilities are detected from the engine, and the missing 3.0 steps are reported as missing", () => {
    const caps = Object.fromEntries(detectCapabilities(quietSim().pulse).map((c) => [c.id, c.available]));
    for (const id of ["npcs", "save", "reactions", "interact", "emotions", "memory", "decide", "initiation", "world", "beliefs", "people"]) expect(caps[id]).toBe(true);
    // These are not in PULSE main yet (3.0 build steps 3 and 5, and tiers). If PULSE adds them, update the inspector and this test.
    expect(caps.intentions).toBe(false);
    expect(caps.gossip).toBe(false);
    expect(caps.tiers).toBe(false);
  });

  test("return shapes match the declarations the playground relies on", () => {
    const sim = quietSim();
    const p = sim.pulse, now = sim.now;
    const snap = p.getNpc("mara");
    expect(Object.keys(snap)).toEqual(expect.arrayContaining(["id", "name", "profile", "relationship", "emotions", "contact", "initiation", "people", "memoryCount", "beliefCount"]));
    expect(Object.keys(snap.profile)).toEqual(expect.arrayContaining(["presetId", "personality", "traits", "communication"]));
    expect(Object.keys(p.getEmotion("mara", { now }))).toEqual(expect.arrayContaining(["values", "mood", "emotion", "intensity", "mode", "visibility", "label"]));
    const b = p.beliefs("mara")[0];
    expect(Object.keys(b)).toEqual(expect.arrayContaining(["id", "subject", "relation", "object", "negated", "confidence", "source", "from", "locked", "isLie", "secret", "tags", "evidence", "episodes", "origins", "rule"]));
    const obs = sim.link.call("scenario", now, "observe", { facts: { actor: "theo", act: "wave", target: "mara" }, witnesses: ["mara"] }, { now });
    expect(Object.keys(obs)).toEqual(expect.arrayContaining(["eventId", "understood", "facts", "witnesses"]));
    expect(Object.keys(obs.witnesses[0])).toEqual(expect.arrayContaining(["npcId", "noticed", "chance", "source", "memoryId", "beliefs"]));
    const ep = p.recall("mara", { now, subject: null, kinds: ["episode"], minStrength: 0 })[0];
    expect(Object.keys(ep)).toEqual(expect.arrayContaining(["id", "kind", "summary", "strength", "importance", "tags", "data", "at"]));
    expect(ep.data?.source).toBe("saw");
    const d = sim.link.call("scenario", now, "decide", "mara", "disagreement", { severity: 50, key: "x" }, { now });
    expect(Object.keys(d)).toEqual(expect.arrayContaining(["kind", "choice", "probabilities"]));
    const r = sim.link.call("scenario", now, "react", "mara", "took_tips", { now, lines: 1 });
    expect(Object.keys(r)).toEqual(expect.arrayContaining(["reaction", "stance", "intensity", "behaviour", "lines", "factors", "applied"]));
    const it = sim.link.call("player", now, "interact", "mara", "greet", { now });
    expect(Object.keys(it)).toEqual(expect.arrayContaining(["outcome", "tone", "text", "explanation", "effects", "relationship", "events"]));
    const ins = p.inspectInitiation("mara", { now });
    expect(Object.keys(ins)).toEqual(expect.arrayContaining(["limits", "state", "slot", "candidates", "blocked"]));
  });

  test("the playground pack and world card pass PULSE's own validation", () => {
    const sim = quietSim();
    const content = sim.pulse.describeContent() as any;
    expect(content.packs).toContain("pulse-playground");
    expect(content.customStimuli).toEqual(expect.arrayContaining(["power_cut", "festival", "storm", "theft_witnessed"]));
    const w = sim.pulse.getWorld();
    expect(w.rules.canLie).toBe(false);
    expect(w.implies.map((i: any) => i.id)).toContain("suspicious");
  });

  test("PulseLink traces calls with the engine's real results and rethrows engine errors", () => {
    const sim = quietSim();
    const before = sim.link.trace.length;
    const res = sim.link.call("player", sim.now, "interact", "tess", "compliment", { now: sim.now });
    const entry = sim.link.trace[sim.link.trace.length - 1];
    expect(sim.link.trace.length).toBe(before + 1);
    expect(entry.method).toBe("interact");
    expect(entry.origin).toBe("player");
    expect(entry.npcIds).toEqual(["tess"]);
    expect(entry.result).toEqual(JSON.parse(JSON.stringify(res)));
    expect(() => sim.link.call("player", sim.now, "interact", "nobody", "greet", { now: sim.now })).toThrow(/Unknown NPC/);
    expect(sim.link.trace[sim.link.trace.length - 1].error).toMatch(/Unknown NPC/);
  });
});
