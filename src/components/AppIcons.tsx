import { useId } from "react";

export type PhoneAppId = "phone" | "messages" | "news" | "powerwatch" | "settings" | "bank" | "delivery" | "calendar" | "pulse" | "scanner";

const TILES: Record<PhoneAppId, [string, string]> = {
  news: ["#ff6a6a", "#c4122f"],
  powerwatch: ["#9b6bff", "#4c2fb8"],
  bank: ["#34d399", "#0f7d5a"],
  delivery: ["#ffb454", "#e2540c"],
  settings: ["#9aa5c2", "#4a5472"],
  phone: ["#4ade80", "#15a34a"],
  messages: ["#9b6bff", "#e0338f"],
  calendar: ["#ff8a5c", "#d6293a"],
  pulse: ["#ff3d81", "#7c4dff"],
  scanner: ["#3b4a6b", "#0d1428"],
};

const LABEL: Record<PhoneAppId, string> = {
  news: "News",
  powerwatch: "Power Watch",
  bank: "Bank",
  delivery: "Food",
  settings: "Settings",
  phone: "Phone",
  messages: "Hype",
  calendar: "Calendar",
  pulse: "Pulse",
  scanner: "Scanner",
};

function Glyph({ id }: { id: PhoneAppId }) {
  switch (id) {
    case "scanner":
      return (
        <g>
          <path d="M20 44 C20 30 25 22 32 22 C39 22 44 30 44 44Z" fill="#ff4057" stroke="#fff" strokeWidth="2.5" />
          <path d="M26 40 C26 33 28 28 32 28" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <rect x="15" y="44" width="34" height="7" rx="2" fill="#fff" />
          <path d="M32 9 V15 M14 17 L18.5 21 M50 17 L45.5 21 M8 31 H13 M51 31 H56" stroke="#ffe04a" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      );
    case "pulse":
      return (
        <g>
          <path d="M32 52 C10 38 8 26 8 22 C8 15 13 11 19 11 C25 11 29 14 32 19 C35 14 39 11 45 11 C51 11 56 15 56 22 C56 26 54 38 32 52Z" fill="#fff" />
          <path d="M14 30 H24 L28 20 L34 40 L38 30 H50" fill="none" stroke="#e0338f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "calendar":
      return (
        <g>
          <rect x="12" y="14" width="40" height="38" rx="6" fill="#fff" />
          <path d="M12 20 a6 6 0 0 1 6 -6 H46 a6 6 0 0 1 6 6 V25 H12Z" fill="#d6293a" />
          <rect x="20" y="9" width="4" height="10" rx="2" fill="#fff" stroke="#8d1426" strokeWidth="1" />
          <rect x="40" y="9" width="4" height="10" rx="2" fill="#fff" stroke="#8d1426" strokeWidth="1" />
          <g fill="#c9d0e2">
            <rect x="17" y="29" width="6" height="5" rx="1.2" />
            <rect x="25.5" y="29" width="6" height="5" rx="1.2" />
            <rect x="34" y="29" width="6" height="5" rx="1.2" />
            <rect x="42" y="29" width="6" height="5" rx="1.2" />
            <rect x="17" y="37" width="6" height="5" rx="1.2" />
            <rect x="34" y="37" width="6" height="5" rx="1.2" />
            <rect x="42" y="37" width="6" height="5" rx="1.2" />
          </g>
          <rect x="25.5" y="37" width="6" height="5" rx="1.2" fill="#d6293a" />
        </g>
      );
    case "news":
      return (
        <g>
          <rect x="14" y="15" width="36" height="35" rx="5" fill="#fff" />
          <rect x="19" y="20" width="26" height="7" rx="2" fill="#c4122f" />
          <rect x="19" y="31" width="11" height="9" rx="1.5" fill="#cfd5e4" />
          <path d="M34 32 H45 M34 36 H45 M34 40 H42 M19 45 H45" stroke="#9aa5c2" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "powerwatch":
      return (
        <g>
          <path d="M32 11 L50 18 V31 C50 42 42 50 32 54 C22 50 14 42 14 31 V18Z" fill="#fff" />
          <path d="M35 20 L25 34 H32 L29 45 L40 30 H33Z" fill="#6a3fe0" />
        </g>
      );
    case "bank":
      return (
        <g fill="#fff">
          <path d="M32 11 L52 22 V26 H12 V22Z" />
          <rect x="17" y="29" width="5.5" height="16" rx="1" />
          <rect x="29.2" y="29" width="5.5" height="16" rx="1" />
          <rect x="41.5" y="29" width="5.5" height="16" rx="1" />
          <rect x="12" y="48" width="40" height="5" rx="1.5" />
        </g>
      );
    case "delivery":
      return (
        <g>
          <path d="M13 32 H51 C51 43 43 51 32 51 C21 51 13 43 13 32Z" fill="#fff" />
          <rect x="11" y="29" width="42" height="5" rx="2.5" fill="#fff" />
          <path d="M24 21 C22 18 26 16 24 12 M33 21 C31 18 35 16 33 12 M42 21 C40 18 44 16 42 12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
        </g>
      );
    case "settings":
      return (
        <g>
          <circle cx="32" cy="32" r="15" fill="none" stroke="#fff" strokeWidth="7" strokeDasharray="5.9 5.9" />
          <circle cx="32" cy="32" r="12" fill="#fff" />
          <circle cx="32" cy="32" r="5" fill="#5b6684" />
        </g>
      );
    case "phone":
      return <path d="M21 14 L28 12 L33 23 L28.5 27.5 C31 33 35 37 40.5 39.5 L45 35 L55 40.5 L53 47 C51 51 47 53 42 52 C27 49 15 37 12 22 C11 17 15 14 21 14Z" fill="#fff" />;
    case "messages":
      return (
        <g>
          <path d="M16 15 H48 C51.3 15 54 17.7 54 21 V37 C54 40.3 51.3 43 48 43 H33 L22 52 V43 H16 C12.7 43 10 40.3 10 37 V21 C10 17.7 12.7 15 16 15Z" fill="#fff" />
          <path d="M34 18 L24 32 H31 L28.5 41 L40 26 H33Z" fill="#7c4dff" />
        </g>
      );
  }
}

/** A phone app icon: a rounded gradient tile with a white glyph. */
export function AppLogo({ id, size = 56 }: { id: PhoneAppId; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [from, to] = TILES[id];
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={`${LABEL[id]} app`} style={{ display: "block", flexShrink: 0 }}>
      <defs>
        <linearGradient id={`app-${uid}`} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#app-${uid})`} />
      <path d="M0 8 Q32 -6 64 8 V0 H0Z" fill="#fff" opacity="0.18" />
      <Glyph id={id} />
    </svg>
  );
}
