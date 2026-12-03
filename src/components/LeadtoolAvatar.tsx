import styles from "./LeadtoolAvatar.module.css";

const INK = "#080e20";
const LEAD = "#7a8499";
const LEAD_DARK = "#566074";
const SKIN = "#e8b088";

interface AvatarProps {
  size?: number;
}

/** Leadtool: a grinning lead-grey cowl, a red cape and a gold "Pb" on his chest (lead's symbol). */
export function LeadtoolAvatar({ size = 72 }: AvatarProps) {
  return (
    <span className={styles.frame} style={{ width: size, height: size }} role="img" aria-label="Leadtool, your guide">
      <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true">
        <rect width="120" height="120" fill="#ffd23a" />
        <g stroke="#fff" strokeWidth="7" opacity="0.4" strokeLinecap="round">
          <path d="M60 60 L60 -6" />
          <path d="M60 60 L126 60" />
          <path d="M60 60 L60 126" />
          <path d="M60 60 L-6 60" />
          <path d="M60 60 L112 8" />
          <path d="M60 60 L112 112" />
          <path d="M60 60 L8 112" />
          <path d="M60 60 L8 8" />
        </g>
        {/* cape */}
        <path d="M14 120 Q10 86 34 78 L86 78 Q110 86 106 120Z" fill="#e0243b" stroke={INK} strokeWidth="3" />
        {/* suit */}
        <path d="M26 120 Q28 92 46 86 L74 86 Q92 92 94 120Z" fill="#34425f" stroke={INK} strokeWidth="3" />
        <path d="M46 86 L60 100 L74 86" fill="none" stroke={LEAD} strokeWidth="5" strokeLinejoin="round" />
        {/* chest emblem */}
        <circle cx="60" cy="108" r="9" fill="#ffd23a" stroke={INK} strokeWidth="2.5" />
        <text x="60" y="112" textAnchor="middle" fontSize="10" fontWeight="900" fontFamily="'Unbounded', system-ui, sans-serif" fill={INK}>Pb</text>
        {/* neck and head */}
        <rect x="52" y="74" width="16" height="14" rx="5" fill={SKIN} stroke={INK} strokeWidth="2.5" />
        <ellipse cx="60" cy="52" rx="25" ry="28" fill={SKIN} stroke={INK} strokeWidth="3" />
        {/* cowl and ear fins */}
        <path d="M34 50 L26 34 L40 38Z" fill={LEAD_DARK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M86 50 L94 34 L80 38Z" fill={LEAD_DARK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M35 54 Q33 22 60 22 Q87 22 85 54 Q73 46 60 49 Q47 46 35 54Z" fill={LEAD} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M44 28 Q52 25 58 26" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
        {/* eyes */}
        <path d="M42 53 Q49 44 57 52 Q50 57 42 53Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M78 53 Q71 44 63 52 Q70 57 78 53Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="52" cy="52" r="2.6" fill={INK} />
        <circle cx="68" cy="52" r="2.6" fill={INK} />
        {/* nose and grin */}
        <path d="M60 56 L57.5 65 L62.5 65" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M42 72 Q60 92 78 72 Q60 78 42 72Z" fill="#fff" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M60 75 L60 82" stroke={INK} strokeWidth="1.6" />
        <path d="M70 70 L72 66 L74 70" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
      </svg>
    </span>
  );
}