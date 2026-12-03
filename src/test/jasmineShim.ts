/**
 * The game's specs were written for Jasmine (the Floot test runner). This shim maps the small part of the
 * Jasmine API they use onto Vitest, so the specs run unchanged with `npm test`.
 */
import { vi, describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, type Mock } from "vitest";

export { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll };

export interface Spy extends Mock {
  and: {
    returnValue(v: unknown): Spy;
    callThrough(): Spy;
    callFake(fn: (...args: any[]) => any): Spy;
  };
  calls: { count(): number; argsFor(i: number): unknown[]; reset(): void };
}

function withAnd(mock: Mock, original?: (...args: any[]) => any): Spy {
  const spy = mock as Spy;
  spy.and = {
    returnValue(v) { mock.mockImplementation(() => v); return spy; },
    callThrough() {
      if (original) mock.mockImplementation(original);
      else mock.mockReset();
      return spy;
    },
    callFake(fn) { mock.mockImplementation(fn); return spy; },
  };
  spy.calls = {
    count: () => mock.mock.calls.length,
    argsFor: (i) => mock.mock.calls[i] ?? [],
    reset: () => mock.mockClear(),
  };
  return spy;
}

/** Jasmine's spyOn stubs the method (returns undefined) until `.and` says otherwise. */
export function spyOn<T extends object>(obj: T, method: keyof T & string): Spy {
  const original = (obj as any)[method] as (...args: any[]) => any;
  const mock = vi.spyOn(obj as any, method as any).mockImplementation(() => undefined) as unknown as Mock;
  return withAnd(mock, original.bind(obj));
}

export function fail(message?: string): never {
  throw new Error(message ?? "fail() was called");
}

export function pending(): void {
  /* no-op: Vitest has it.skip for this */
}

export const jasmine = {
  createSpy(_name?: string): Spy {
    return withAnd(vi.fn() as unknown as Mock);
  },
  any: (ctor: unknown) => expect.any(ctor as any),
  objectContaining: (o: object) => expect.objectContaining(o),
  arrayContaining: (a: unknown[]) => expect.arrayContaining(a),
  stringMatching: (s: string | RegExp) => expect.stringMatching(s),
};

// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace jasmine {
  type Spy = import("./jasmineShim").Spy;
}
