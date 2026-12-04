import { expect, afterEach, beforeEach, vi } from "vitest";

expect.extend({
  toBeTrue(received: unknown) {
    return { pass: received === true, message: () => `expected ${String(received)} to be true` };
  },
  toBeFalse(received: unknown) {
    return { pass: received === false, message: () => `expected ${String(received)} to be false` };
  },
});

// The game rolls dice everywhere. Give every test its own fixed seed (from its name) so a run is repeatable: a test
// either always passes or always fails, and a deploy is never blocked by an unlucky roll.
const realRandom = Math.random;
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
beforeEach(() => {
  const name = expect.getState().currentTestName ?? "";
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  Math.random = seeded(h);
});
afterEach(() => {
  Math.random = realRandom;
});

// Jasmine restores spies after every spec; match that.
afterEach(() => {
  vi.restoreAllMocks();
});

declare module "vitest" {
  interface Assertion<T = any> {
    toBeTrue(): T;
    toBeFalse(): T;
  }
}
