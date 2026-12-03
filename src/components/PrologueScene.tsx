import { memo, useId, useMemo, type ReactNode } from "react";
import { ComicAvatar } from "./ComicAvatar";
import { avatarFromSeed, leadtoolSpec, ninjaSpec, withExpression } from "../helpers/comicAvatar";
import type { AvatarSpec, Expression, LeadtoolMood } from "../helpers/comicAvatar";
import type { ArtId } from "../helpers/prologueScript";

/**
 * Illustrated comic panels for the prologue. Every scene is original SVG art with the real cast placed in it:
 * the player's own designed face, Leadtool, the Elbow Clan and the passengers. Nothing is loaded from the network.
 */

const INK = "#231812";
const W = 400;
const H = 240;

const figure = (spec: AvatarSpec): AvatarSpec => ({ ...spec, backdrop: "none" });

function Person({ spec, x, y, size, expression, flip }: { spec: AvatarSpec; x: number; y: number; size: number; expression?: Expression; flip?: boolean }) {
  const s = useMemo(() => figure(expression ? withExpression(spec, expression) : spec), [spec, expression]);
  return <ComicAvatar spec={s} x={x} y={y} size={size} flip={flip} />;
}

function Lead({ x, y, size, mood }: { x: number; y: number; size: number; mood: LeadtoolMood }) {
  const s = useMemo(() => figure(leadtoolSpec(mood)), [mood]);
  return <ComicAvatar spec={s} x={x} y={y} size={size} />;
}

/** Comic sound-effect lettering: chunky Bangers type, ink outline, hard shadow. */
function Sfx({ x, y, text, size = 34, fill = "#ffe04a", rotate = -8 }: { x: number; y: number; text: string; size?: number; fill?: string; rotate?: number }) {
  const common = { x, y, fontSize: size, fontFamily: "'Bangers', 'Unbounded', system-ui, sans-serif", textAnchor: "middle" as const, letterSpacing: 1.5 };
  return (
    <g transform={`rotate(${rotate} ${x} ${y})`}>
      <text {...common} fill={INK} transform="translate(3 3)">{text}</text>
      <text {...common} fill={fill} stroke={INK} strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">{text}</text>
    </g>
  );
}

function SpeedLines({ cx, cy, color = "#fff", opacity = 0.18, count = 28 }: { cx: number; cy: number; color?: string; opacity?: number; count?: number }) {
  return (
    <g fill={color} opacity={opacity}>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const b = a + Math.PI / (count * 1.6);
        const r = 520;
        return <path key={i} d={`M${cx} ${cy} L${cx + Math.cos(a) * r} ${cy + Math.sin(a) * r} L${cx + Math.cos(b) * r} ${cy + Math.sin(b) * r} Z`} />;
      })}
    </g>
  );
}

function Halftone({ id, color = "#000", opacity = 0.14 }: { id: string; color?: string; opacity?: number }) {
  return (
    <>
      <defs>
        <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <circle cx="4" cy="4" r="1.6" fill={color} />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${id})`} opacity={opacity} />
    </>
  );
}

function Skyline({ y, color, windows = "#ffe9a6", seed = 0 }: { y: number; color: string; windows?: string; seed?: number }) {
  const blocks = [
    [0, 46, 40], [36, 70, 30], [62, 38, 34], [92, 92, 26], [114, 56, 40], [150, 80, 30], [176, 44, 28], [200, 104, 34],
    [230, 62, 30], [256, 84, 36], [288, 50, 26], [310, 96, 32], [338, 60, 30], [364, 78, 40],
  ];
  return (
    <g>
      {blocks.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={y - h} width={w} height={h + 200} fill={color} stroke={INK} strokeWidth="2" />
          {Array.from({ length: Math.floor(h / 16) }, (_, r) =>
            Array.from({ length: Math.max(1, Math.floor(w / 12)) }, (_, cIdx) =>
              (r * 7 + cIdx * 3 + i + seed) % 3 === 0 ? <rect key={`${r}-${cIdx}`} x={x + 5 + cIdx * 11} y={y - h + 8 + r * 15} width="5" height="7" fill={windows} opacity="0.85" /> : null,
            ),
          )}
        </g>
      ))}
    </g>
  );
}

function HandStraps({ y = 0 }: { y?: number }) {
  return (
    <g>
      <rect x="0" y={y} width={W} height="10" fill="#9aa3b5" stroke={INK} strokeWidth="2.5" />
      {[40, 110, 180, 250, 320, 380].map((x) => (
        <g key={x}>
          <path d={`M${x} ${y + 10} V${y + 34}`} stroke="#d8dde6" strokeWidth="4" />
          <path d={`M${x} ${y + 10} V${y + 34}`} stroke={INK} strokeWidth="1.2" />
          <path d={`M${x - 9} ${y + 34} h18 l-3 14 h-12 Z`} fill="#f3c93e" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      ))}
    </g>
  );
}

function TrainWindows({ children, tint = "#000" }: { children: ReactNode; tint?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const wins = [[16, 46], [146, 46], [276, 46]];
  return (
    <g>
      <defs>
        <clipPath id={`w${id}`}>
          {wins.map(([x, y]) => <rect key={x} x={x} y={y} width="110" height="96" rx="14" />)}
        </clipPath>
      </defs>
      <rect width={W} height={H} fill="#c9cfdb" />
      <rect x="0" y="150" width={W} height="90" fill="#9aa3b5" />
      <g clipPath={`url(#w${id})`}>{children}</g>
      <rect width={W} height={H} fill={tint} opacity="0" />
      {wins.map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="110" height="96" rx="14" fill="none" stroke={INK} strokeWidth="4" />
          <path d={`M${x + 14} ${y + 16} l26 -8`} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
        </g>
      ))}
    </g>
  );
}

function Seats() {
  return (
    <g>
      {[0, 132, 264].map((x) => (
        <g key={x}>
          <path d={`M${x + 8} 240 V178 C${x + 8} 168 ${x + 16} 162 ${x + 26} 162 H${x + 112} C${x + 122} 162 ${x + 128} 168 ${x + 128} 178 V240 Z`} fill="#2f74c9" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d={`M${x + 20} 176 H${x + 116}`} stroke="#5c96e0" strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

function Shards({ cx, cy }: { cx: number; cy: number }) {
  const pieces = [
    [-60, -40, -30, -70, -20, -30], [40, -60, 80, -40, 30, -20], [60, 20, 100, 40, 50, 50], [-80, 10, -50, 40, -90, 50],
    [-20, 50, 10, 70, -30, 80], [90, -10, 120, -30, 110, 10], [-110, -30, -90, -50, -80, -20],
  ];
  return (
    <g>
      {pieces.map((p, i) => (
        <path key={i} d={`M${cx + p[0]} ${cy + p[1]} L${cx + p[2]} ${cy + p[3]} L${cx + p[4]} ${cy + p[5]} Z`} fill="#dff3ff" stroke={INK} strokeWidth="2" strokeLinejoin="round" opacity="0.92" />
      ))}
    </g>
  );
}

function Katana({ x, y, angle, length = 120 }: { x: number; y: number; angle: number; length?: number }) {
  return (
    <g transform={`rotate(${angle} ${x} ${y})`}>
      <path d={`M${x} ${y} h${length} l12 -4 l-12 -4 h-${length} Z`} fill="#e9eef5" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <rect x={x - 6} y={y - 12} width="6" height="16" fill="#f3c93e" stroke={INK} strokeWidth="2" />
      <rect x={x - 34} y={y - 7} width="28" height="7" rx="2" fill="#26282f" stroke={INK} strokeWidth="2" />
    </g>
  );
}

function Sirens() {
  return (
    <g>
      <circle cx="40" cy="40" r="60" fill="#ff3b4a" opacity="0.28" />
      <circle cx="360" cy="40" r="60" fill="#3b7bff" opacity="0.28" />
    </g>
  );
}

function policeSpec(seed: string): AvatarSpec {
  const base = avatarFromSeed(`police:${seed}`);
  return { ...base, outfit: "jacket", outfitColor: "1d2d5c", accentColor: "1d2d5c", headwear: "cap", glasses: null, expression: "neutral" };
}

interface SceneProps {
  art: ArtId;
  /** The player's designed look (already in comic-avatar form). */
  player: AvatarSpec;
}

/** One full-width prologue panel. */
export const PrologueScene = memo(function PrologueScene({ art, player }: SceneProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const passengers = useMemo(() => [avatarFromSeed("passenger-a", "woman"), avatarFromSeed("passenger-b", "man"), avatarFromSeed("passenger-c")], []);
  const ninjas = useMemo(() => [ninjaSpec("n1"), ninjaSpec("leader", true), ninjaSpec("n3")], []);
  let scene: ReactNode;

  switch (art) {
    case "train":
      scene = (
        <g>
          <TrainWindows>
            <defs>
              <linearGradient id={`sky${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#3b2f7a" />
                <stop offset="0.55" stopColor="#c0569a" />
                <stop offset="1" stopColor="#f6a54a" />
              </linearGradient>
            </defs>
            <rect width={W} height={H} fill={`url(#sky${uid})`} />
            <circle cx="300" cy="120" r="26" fill="#ffd36b" />
            <Skyline y={150} color="#4a3a7a" seed={1} />
            <g stroke="#fff" strokeWidth="2" opacity="0.4">
              {[60, 80, 100, 120].map((y) => <path key={y} d={`M0 ${y} H400`} strokeDasharray="30 50" />)}
            </g>
          </TrainWindows>
          <HandStraps />
          <Seats />
          <Person spec={player} x={190} y={84} size={170} expression="neutral" />
        </g>
      );
      break;
    case "shatter":
      scene = (
        <g>
          <rect width={W} height={H} fill="#2a0a14" />
          <SpeedLines cx={130} cy={110} color="#ff4057" opacity={0.35} />
          <Shards cx={130} cy={100} />
          <Person spec={ninjas[0]} x={40} y={20} size={150} />
          <Person spec={ninjas[2]} x={150} y={60} size={130} />
          <Person spec={player} x={250} y={92} size={160} expression="surprised" />
          <Sfx x={270} y={58} text="CRASSSH!" size={38} fill="#ffe04a" />
        </g>
      );
      break;
    case "panic":
      scene = (
        <g>
          <TrainWindows>
            <rect width={W} height={H} fill="#1a1530" />
            <Skyline y={160} color="#2a2350" windows="#ff6b7a" />
          </TrainWindows>
          <HandStraps />
          <Person spec={passengers[0]} x={-10} y={100} size={150} expression="surprised" />
          <Person spec={passengers[1]} x={270} y={100} size={150} expression="nervous" flip />
          <Person spec={player} x={120} y={80} size={170} expression="nervous" />
          <Sfx x={70} y={70} text="AAAH!" size={30} fill="#fff" rotate={-12} />
        </g>
      );
      break;
    case "ninjas":
      scene = (
        <g>
          <rect width={W} height={H} fill="#140a10" />
          <SpeedLines cx={200} cy={110} color="#8d1426" opacity={0.6} />
          <Katana x={70} y={70} angle={-30} />
          <Katana x={300} y={40} angle={30} />
          <Person spec={ninjas[0]} x={-6} y={70} size={170} />
          <Person spec={ninjas[2]} x={236} y={70} size={170} flip />
          <Person spec={ninjas[1]} x={110} y={40} size={200} />
          <Sfx x={200} y={36} text="HOSTAGES!" size={30} fill="#ff4057" rotate={-4} />
        </g>
      );
      break;
    case "arrival":
      scene = (
        <g>
          <rect width={W} height={H} fill="#14203f" />
          <SpeedLines cx={200} cy={100} color="#ffe04a" opacity={0.3} />
          <circle cx="200" cy="100" r="92" fill="#ffd23a" stroke={INK} strokeWidth="4" />
          <circle cx="200" cy="100" r="80" fill="#3a1020" />
          <g fill="#ffe04a">
            {[0, 40, 80, 130, 200, 250, 300].map((a) => (
              <path key={a} d={`M${200 + Math.cos((a * Math.PI) / 180) * 92} ${100 + Math.sin((a * Math.PI) / 180) * 92} l6 -14 l6 14 Z`} transform={`rotate(${a} ${200 + Math.cos((a * Math.PI) / 180) * 92} ${100 + Math.sin((a * Math.PI) / 180) * 92})`} />
            ))}
          </g>
          <Lead x={110} y={40} size={190} mood="smug" />
          <Sfx x={78} y={60} text="SHHNK!" size={38} />
        </g>
      );
      break;
    case "meet":
      scene = (
        <g>
          <rect width={W} height={H} fill="#16224f" />
          <SpeedLines cx={200} cy={120} color="#ffffff" opacity={0.12} />
          <HandStraps />
          <Seats />
          <Lead x={10} y={64} size={190} mood="happy" />
          <Person spec={player} x={210} y={70} size={180} expression="surprised" />
          <g transform="translate(150 22)">
            <path d="M0 0 h96 a10 10 0 0 1 10 10 v24 a10 10 0 0 1 -10 10 h-58 l-16 14 l2 -14 h-24 a10 10 0 0 1 -10 -10 v-24 a10 10 0 0 1 10 -10 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" transform="translate(-10 0)" />
            <text x="38" y="28" textAnchor="middle" fontFamily="'Bangers', system-ui" fontSize="20" fill={INK}>OH HI!</text>
          </g>
        </g>
      );
      break;
    case "lever":
      scene = (
        <g>
          <rect width={W} height={H} fill="#2a0a14" />
          <SpeedLines cx={160} cy={120} color="#ff4057" opacity={0.3} />
          <rect x="60" y="30" width="200" height="180" rx="10" fill="#cfd5df" stroke={INK} strokeWidth="4" />
          <defs>
            <pattern id={`hz${uid}`} width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="20" fill="#f3c93e" />
              <rect x="10" width="10" height="20" fill="#1c1a22" />
            </pattern>
          </defs>
          <rect x="76" y="46" width="168" height="20" fill={`url(#hz${uid})`} stroke={INK} strokeWidth="2.5" />
          <text x="160" y="92" textAnchor="middle" fontFamily="'Bangers', system-ui" fontSize="17" fill="#c8202f" stroke={INK} strokeWidth="0.6">EMERGENCY RELEASE</text>
          <rect x="140" y="104" width="40" height="90" rx="8" fill="#5e636d" stroke={INK} strokeWidth="3" />
          <g transform="rotate(-28 160 180)">
            <rect x="153" y="96" width="14" height="88" rx="6" fill="#d8323f" stroke={INK} strokeWidth="3" />
            <rect x="138" y="86" width="44" height="18" rx="9" fill="#d8323f" stroke={INK} strokeWidth="3" />
          </g>
          <circle cx="226" cy="150" r="14" fill="#ff3b4a" stroke={INK} strokeWidth="3" />
          <circle cx="226" cy="150" r="24" fill="#ff3b4a" opacity="0.3" />
          <Person spec={player} x={250} y={80} size={160} expression="nervous" />
          <Sfx x={100} y={200} text="PULL!" size={34} />
        </g>
      );
      break;
    case "exit":
      scene = (
        <g>
          <rect width={W} height={H} fill="#0f3057" />
          <Sirens />
          <Skyline y={130} color="#163a66" seed={3} />
          <rect x="0" y="170" width={W} height="70" fill="#5b6475" stroke={INK} strokeWidth="3" />
          <path d="M0 182 H400" stroke="#f3c93e" strokeWidth="6" strokeDasharray="22 12" />
          <rect x="20" y="60" width="120" height="140" fill="#9aa3b5" stroke={INK} strokeWidth="3" />
          <rect x="44" y="80" width="72" height="120" fill="#2a2d34" stroke={INK} strokeWidth="3" />
          <Person spec={policeSpec("a")} x={130} y={70} size={160} />
          <Person spec={policeSpec("b")} x={250} y={84} size={150} flip />
          <g transform="translate(60 60)">
            <rect x="-30" y="-24" width="60" height="18" rx="3" fill="#3a9b5c" stroke={INK} strokeWidth="2" />
            <text x="0" y="-10" textAnchor="middle" fontFamily="'Bangers', system-ui" fontSize="13" fill="#fff">EXIT</text>
          </g>
        </g>
      );
      break;
    case "safe":
      scene = (
        <g>
          <defs>
            <linearGradient id={`morning${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7fb6ff" />
              <stop offset="1" stopColor="#ffd9a6" />
            </linearGradient>
          </defs>
          <rect width={W} height={H} fill={`url(#morning${uid})`} />
          <circle cx="330" cy="50" r="24" fill="#fff3c4" />
          <Skyline y={150} color="#8a95c9" windows="#fff" seed={5} />
          <rect x="0" y="190" width={W} height="50" fill="#9aa3b5" stroke={INK} strokeWidth="3" />
          <Lead x={20} y={56} size={190} mood="smug" />
          <Person spec={player} x={200} y={66} size={180} expression="smile" />
        </g>
      );
      break;
    case "breakfast":
      scene = (
        <g>
          <rect width={W} height={H} fill="#3a2a14" />
          <rect x="0" y="0" width={W} height="120" fill="#f6e2b8" />
          <g fill="#e07a6a" opacity="0.6">
            {Array.from({ length: 20 }, (_, i) => <rect key={i} x={i * 20} y="0" width="10" height="120" />)}
          </g>
          <g transform="translate(200 34)">
            <rect x="-64" y="-20" width="128" height="40" rx="8" fill="#1c1a22" stroke={INK} strokeWidth="3" />
            <text x="0" y="10" textAnchor="middle" fontFamily="'Bangers', system-ui" fontSize="28" fill="#ff5fa2" stroke="#ffd1e6" strokeWidth="0.8">DINER</text>
          </g>
          <Lead x={10} y={44} size={180} mood="happy" />
          <Person spec={player} x={220} y={48} size={176} expression="grin" />
          <rect x="0" y="196" width={W} height="44" fill="#c8202f" stroke={INK} strokeWidth="3" />
          <rect x="0" y="190" width={W} height="10" fill="#dfe3ea" stroke={INK} strokeWidth="2.5" />
          <g transform="translate(170 168)">
            <ellipse cx="0" cy="24" rx="40" ry="10" fill="#fff" stroke={INK} strokeWidth="2.5" />
            <ellipse cx="-10" cy="20" rx="14" ry="8" fill="#fff" stroke={INK} strokeWidth="2" />
            <circle cx="-10" cy="19" r="5" fill="#f3c93e" />
            <rect x="8" y="14" width="22" height="8" rx="3" fill="#a3542b" stroke={INK} strokeWidth="2" />
          </g>
          <g transform="translate(244 176)">
            <path d="M0 0 h22 v20 a6 6 0 0 1 -6 6 h-10 a6 6 0 0 1 -6 -6 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
            <path d="M22 5 a6 6 0 0 1 0 12" fill="none" stroke={INK} strokeWidth="2.5" />
            <path d="M6 -6 q3 -6 0 -10 M14 -6 q3 -6 0 -10" stroke="#fff" strokeWidth="2" fill="none" opacity="0.8" />
          </g>
        </g>
      );
      break;
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" width="100%" height="100%" role="img" aria-label={`Prologue scene: ${art}`} style={{ display: "block" }}>
      {scene}
      <Halftone id={`ht${uid}`} />
    </svg>
  );
});
