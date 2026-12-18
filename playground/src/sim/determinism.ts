// Determinism check: replay the same stretch of time from the same state three ways and compare fingerprints.
//   A: straight through.  B: straight through again.  C: half way, then a full save/load round trip (JSON), then the rest.
// The live simulation is not touched.
import { Simulation, type Snapshot } from "./simulation";

export function fromSnapshot(s: Snapshot): Simulation {
  const sim = new Simulation(s.host.seed, s.host.settings);
  sim.restore(s, { keepLog: true });
  return sim;
}

export function checkDeterminism(live: Simulation, hours: number): { same: boolean; fingerprints: string[] } {
  const start = live.snapshot();
  const a = fromSnapshot(start);
  a.advance(hours);
  const b = fromSnapshot(JSON.parse(JSON.stringify(start)));
  b.advance(hours);
  const c = fromSnapshot(start);
  c.advance(hours / 2);
  const saved = JSON.parse(JSON.stringify(c.save("check")));
  const c2 = new Simulation(start.host.seed, start.host.settings);
  c2.load(saved);
  c2.advance(hours / 2);
  const fingerprints = [a.fingerprint(), b.fingerprint(), c2.fingerprint()];
  return { same: fingerprints.every((f) => f === fingerprints[0]), fingerprints };
}
