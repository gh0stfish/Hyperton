import { expect, afterEach, vi } from "vitest";

expect.extend({
  toBeTrue(received: unknown) {
    return { pass: received === true, message: () => `expected ${String(received)} to be true` };
  },
  toBeFalse(received: unknown) {
    return { pass: received === false, message: () => `expected ${String(received)} to be false` };
  },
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
