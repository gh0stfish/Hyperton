import { Simulation, DEFAULT_SETTINGS, type Settings } from "../src/sim/simulation";

/** A quiet town: no host gossip or social rules unless a test turns them on, so PULSE's own behaviour is isolated. */
export function quietSim(seed = "test", settings: Partial<Settings> = {}) {
  return new Simulation(seed, { ...DEFAULT_SETTINGS, gossip: false, socialRules: false, chatChance: 0, ...settings });
}
export function liveSim(seed = "test", settings: Partial<Settings> = {}) {
  return new Simulation(seed, { ...DEFAULT_SETTINGS, ...settings });
}
