// Little synthesised sound effects. No audio files: everything is a few WebAudio oscillator notes,
// so it works offline and adds nothing to the download. Off with one switch in Settings.

export type Sfx = "tap" | "fail" | "cash" | "levelup" | "alert";

const KEY = "hyperton-sound";
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return false; }
}
export function setSoundOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* Private mode: stays at the default. */ }
}

// [frequency Hz, start s, length s, wave]
type Note = [number, number, number, OscillatorType];
const PATTERNS: Record<Sfx, Note[]> = {
  tap: [[660, 0, 0.05, "triangle"]],
  fail: [[220, 0, 0.12, "square"], [165, 0.1, 0.16, "square"]],
  cash: [[988, 0, 0.07, "triangle"], [1319, 0.07, 0.12, "triangle"]],
  levelup: [[523, 0, 0.1, "triangle"], [659, 0.1, 0.1, "triangle"], [784, 0.2, 0.1, "triangle"], [1047, 0.3, 0.22, "triangle"]],
  alert: [[880, 0, 0.09, "sawtooth"], [660, 0.12, 0.09, "sawtooth"], [880, 0.24, 0.12, "sawtooth"]],
};

export function play(sfx: Sfx, volume = 0.08) {
  if (!soundOn()) return;
  try {
    const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = ctx ?? new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    for (const [freq, start, len, wave] of PATTERNS[sfx]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(volume, now + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + len + 0.02);
    }
  } catch { /* Sound is a nicety: never let it break an action. */ }
}

/** Which sound an action deserves, from the state before and after it. */
export function sfxFor(before: { money: number; level: number }, after: { money: number; level: number } | null, opts: { failed: boolean; event: boolean }): Sfx | null {
  if (opts.event) return "alert";
  if (opts.failed || !after) return "fail";
  if (after.level > before.level) return "levelup";
  if (after.money > before.money) return "cash";
  return "tap";
}
