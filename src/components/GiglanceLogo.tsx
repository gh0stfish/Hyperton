import { useId } from "react";

interface LogoProps {
  size?: number;
  /** Draw just the mark (no rounded tile), for use on coloured backgrounds. */
  bare?: boolean;
}

/** Giglance logo: a "G" ring pierced by a golden lance, on a teal-to-violet tile. */
export function GiglanceLogo({ size = 56, bare = false }: LogoProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label="Giglance logo" style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`gl-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#12cdb9" />
          <stop offset="0.55" stopColor="#3f6bff" />
          <stop offset="1" stopColor="#8b4dff" />
        </linearGradient>
        <linearGradient id={`gl-lance-${id}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ffcf3a" />
          <stop offset="1" stopColor="#fff2a8" />
        </linearGradient>
      </defs>
      {!bare && <rect width="64" height="64" rx="16" fill={`url(#gl-bg-${id})`} />}
      {!bare && <path d="M0 40 Q20 30 40 44 T64 36 V64 H0Z" fill="#fff" opacity="0.08" />}
      {/* the G */}
      <path d="M45.9 22.3 A17 17 0 1 0 49 32 H35" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* the lance */}
      <path d="M22 47 L49 16" stroke={`url(#gl-lance-${id})`} strokeWidth="4" strokeLinecap="round" />
      <path d="M57 6 L45.5 12.5 L51.5 20Z" fill={`url(#gl-lance-${id})`} stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="15" cy="12" r="1.8" fill="#fff" opacity="0.7" />
      <circle cx="10" cy="20" r="1.1" fill="#fff" opacity="0.55" />
    </svg>
  );
}
