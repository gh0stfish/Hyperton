import { useId } from "react";
import { PULSE_BRAND } from "../helpers/pulseBrand";

/** P.I., the face of Pulse: a glossy heart-shaped robot head. Kept as plain SVG so ads and 3D can lift it as-is. */
export function PiMascot({ size = 64, mood = "happy" }: { size?: number; mood?: "happy" | "smug" | "alarmed" }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} role="img" aria-label="P.I., the Pulse assistant" style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`pi-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff6aa0" />
          <stop offset="1" stopColor="#7c4dff" />
        </linearGradient>
      </defs>
      <line x1="40" y1="14" x2="40" y2="5" stroke={PULSE_BRAND.colors.ink} strokeWidth="3" strokeLinecap="round" />
      <circle cx="40" cy="5" r="4" fill={PULSE_BRAND.colors.yellow} stroke={PULSE_BRAND.colors.ink} strokeWidth="2.5" />
      <path d="M40 72 C10 52 6 36 6 28 C6 18 14 12 22 12 C30 12 36 16 40 22 C44 16 50 12 58 12 C66 12 74 18 74 28 C74 36 70 52 40 72Z" fill={`url(#pi-${uid})`} stroke={PULSE_BRAND.colors.ink} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M14 22 C18 16 26 15 31 19" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      <rect x="17" y="27" width="46" height="18" rx="9" fill="#fff" stroke={PULSE_BRAND.colors.ink} strokeWidth="3" />
      <circle cx="30" cy={mood === "alarmed" ? 36 : 36} r={mood === "alarmed" ? 5 : 4} fill={PULSE_BRAND.colors.ink} />
      <circle cx="50" cy="36" r={mood === "alarmed" ? 5 : 4} fill={PULSE_BRAND.colors.ink} />
      <circle cx="31.5" cy="34.5" r="1.4" fill="#fff" />
      <circle cx="51.5" cy="34.5" r="1.4" fill="#fff" />
      {mood === "smug" && <path d="M24 29 L36 31 M44 31 L56 29" stroke={PULSE_BRAND.colors.ink} strokeWidth="2.5" strokeLinecap="round" />}
      <path d={mood === "alarmed" ? "M32 57 L36 53 L40 59 L44 53 L48 57" : "M30 55 L35 55 L38 49 L42 60 L45 55 L50 55"} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The Pulse wordmark: bold display type with a heartbeat line through it. */
export function PulseWordmark({ size = 22 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: size * 0.3, fontFamily: "var(--font-family-display)", fontWeight: 800, fontSize: size, letterSpacing: "-0.04em", lineHeight: 1 }}>
      <span style={{ background: PULSE_BRAND.gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{PULSE_BRAND.name}</span>
      <svg viewBox="0 0 28 14" width={size * 1.1} height={size * 0.55} aria-hidden="true">
        <path d="M1 8 H8 L11 2 L15 13 L18 7 H27" fill="none" stroke={PULSE_BRAND.colors.hot} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
