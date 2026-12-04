// Display preferences that apply to the whole app: larger text and reduced motion.
// Stored in localStorage and applied to <html> before the first render (see main.tsx).

export type TextSize = "normal" | "large" | "larger";
const TEXT_KEY = "hyperton-text-size";
const MOTION_KEY = "hyperton-reduce-motion";
const ZOOM: Record<TextSize, string> = { normal: "", large: "1.12", larger: "1.25" };

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* Private mode. */ } };

export const textSize = (): TextSize => { const v = read(TEXT_KEY); return v === "large" || v === "larger" ? v : "normal"; };
export const reduceMotion = (): boolean => read(MOTION_KEY) === "on";

export function applyPrefs() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("zoom", ZOOM[textSize()]);
  root.classList.toggle("hx-reduce-motion", reduceMotion());
}
export function setTextSize(size: TextSize) { write(TEXT_KEY, size); applyPrefs(); }
export function setReduceMotion(on: boolean) { write(MOTION_KEY, on ? "on" : "off"); applyPrefs(); }
export const nextTextSize = (size: TextSize): TextSize => (size === "normal" ? "large" : size === "large" ? "larger" : "normal");
