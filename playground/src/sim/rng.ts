// The playground's own seeded randomness (movement, who chats with whom, the host gossip driver). Its state is part of
// every save and snapshot, so the same seed and the same inputs replay identically. PULSE has its own seeded RNG inside.

/** mulberry32 step: returns [value 0-1, next state]. */
export function step(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export function seedState(seed: string): number {
  return hash32(`host|${seed}`);
}

export class Rng {
  constructor(public state: number) {}
  next(): number {
    const [v, s] = step(this.state);
    this.state = s;
    return v;
  }
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  pick<T>(list: readonly T[]): T {
    return list[this.int(list.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

/** FNV-1a, 32 bit. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function fingerprint(value: unknown): string {
  return hash32(JSON.stringify(value)).toString(16).padStart(8, "0");
}
