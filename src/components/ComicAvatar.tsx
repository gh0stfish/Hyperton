import { memo, useId, type ReactNode } from "react";
import { hex, shade } from "../helpers/comicAvatar";
import type { AvatarSpec, Expression, LeadtoolMood } from "../helpers/comicAvatar";

/**
 * Hand-drawn comic portrait (head and shoulders) for every character in Hyperton.
 * One 200x200 SVG, flat cel colours, thick warm ink outlines: original art, no image files, no network.
 */

const INK = "#231812";
const W = 2.6; // standard outline weight

const FACE_SOFT = "M100 42 C125 42 141 59 141 88 C141 113 133 130 118 141 C111 146 105 148 100 148 C95 148 89 146 82 141 C67 130 59 113 59 88 C59 59 75 42 100 42 Z";
const FACE_SQUARE = "M100 42 C126 42 142 59 142 88 C142 110 139 125 129 137 C121 145 110 150 100 150 C90 150 79 145 71 137 C61 125 58 110 58 88 C58 59 74 42 100 42 Z";

const EAR = "M61 94 C52 88 47 103 53 111 C56 116 60 117 63 113";
const EAR_INNER = "M57 99 C54 102 54 106 57 109";

interface Ctx {
  spec: AvatarSpec;
  skin: string;
  skinShade: string;
  hair: string;
  hairShade: string;
  ink: string;
  uid: string;
}

/** Draw `children` once as-is and once mirrored across the face's centre line. */
function Mirror({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <g transform="translate(200 0) scale(-1 1)">{children}</g>
    </>
  );
}

// ---------- backdrop ----------

function Backdrop({ spec, uid }: { spec: AvatarSpec; uid: string }) {
  const color = hex(spec.backdropColor);
  switch (spec.backdrop) {
    case "paper":
      return (
        <g>
          <rect width="200" height="200" fill="#f4e9cf" />
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={`M0 ${14 + i * 15} H200`} stroke="#9cc3d5" strokeWidth="1.2" opacity="0.8" />
          ))}
          <path d="M24 0 V200" stroke="#e07a6a" strokeWidth="1.6" />
          <g transform="rotate(-7 100 92)">
            <rect x="38" y="22" width="132" height="128" fill="#000" opacity="0.12" transform="translate(4 5)" />
            <rect x="38" y="22" width="132" height="128" fill={color} stroke={INK} strokeWidth="2" />
          </g>
          <g fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round">
            <path d="M160 26 C170 18 182 26 176 34 C171 40 164 34 170 30" />
            <path d="M22 150 l6 -8 l2 10 l7 -6" />
            <path d="M176 120 l4 4 m0 -4 l-4 4" />
          </g>
        </g>
      );
    case "halftone":
      return (
        <g>
          <defs>
            <pattern id={`${uid}-dots`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
              <circle cx="4.5" cy="4.5" r="2" fill={shade(color, -0.22)} />
            </pattern>
          </defs>
          <rect width="200" height="200" fill={color} />
          <rect width="200" height="200" fill={`url(#${uid}-dots)`} />
        </g>
      );
    case "burst":
      return (
        <g>
          <rect width="200" height="200" fill={color} />
          <g fill={shade(color, 0.35)} opacity="0.75">
            {Array.from({ length: 14 }, (_, i) => {
              const a = (i / 14) * Math.PI * 2;
              const b = a + Math.PI / 14;
              const r = 190;
              return <path key={i} d={`M100 92 L${100 + Math.cos(a) * r} ${92 + Math.sin(a) * r} L${100 + Math.cos(b) * r} ${92 + Math.sin(b) * r} Z`} />;
            })}
          </g>
        </g>
      );
    case "city":
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={shade(color, 0.25)} />
              <stop offset="1" stopColor={shade(color, -0.25)} />
            </linearGradient>
          </defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          <g fill={shade(color, -0.55)} opacity="0.55">
            <path d="M0 200 V128 H18 V104 H34 V136 H48 V92 H66 V120 H80 V100 H96 V130 H112 V84 H128 V116 H140 V96 H158 V124 H172 V108 H188 V132 H200 V200 Z" />
          </g>
          <g fill="#ffe9a6" opacity="0.6">
            {[22, 26, 52, 56, 116, 120, 146, 150].map((x, i) => (
              <rect key={i} x={x} y={i % 2 ? 112 : 104} width="3" height="4" />
            ))}
          </g>
        </g>
      );
    case "none":
      return null;
    default:
      return <rect width="200" height="200" fill={color} />;
  }
}

// ---------- hair ----------

const CURLY_BACK: [number, number, number][] = [
  [56, 64, 18], [68, 44, 18], [88, 32, 18], [112, 32, 18], [132, 44, 18], [144, 64, 18],
  [148, 86, 16], [52, 86, 16], [150, 106, 13], [50, 106, 13],
];
const CURLY_FRONT: [number, number, number][] = [
  [64, 72, 10], [76, 61, 11], [91, 55, 11], [109, 55, 11], [124, 61, 11], [136, 72, 10],
];

function Blob({ circles, fill, ink }: { circles: [number, number, number][]; fill: string; ink: string }) {
  // Outline pass first, then a fill pass on top: only the outer silhouette keeps its ink.
  return (
    <g>
      {circles.map(([x, y, r], i) => <circle key={`o${i}`} cx={x} cy={y} r={r + W / 2} fill={ink} />)}
      {circles.map(([x, y, r], i) => <circle key={`f${i}`} cx={x} cy={y} r={r - W / 2} fill={fill} />)}
      {circles.map(([x, y, r], i) => (
        <path key={`h${i}`} d={`M${x - r * 0.45} ${y - r * 0.2} q${r * 0.3} ${-r * 0.35} ${r * 0.7} ${-r * 0.1}`} stroke="#fff" strokeOpacity="0.22" strokeWidth="2" fill="none" strokeLinecap="round" />
      ))}
    </g>
  );
}

function HairBack({ c }: { c: Ctx }) {
  const p = { fill: c.hair, stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  switch (c.spec.hair) {
    case "bob":
      return <path {...p} d="M54 96 C48 56 70 32 100 32 C130 32 152 56 146 96 C146 112 148 128 153 142 C139 149 126 147 118 140 L82 140 C74 147 61 149 47 142 C52 128 54 112 54 96 Z" />;
    case "long":
      return <path {...p} d="M50 92 C46 50 70 28 100 28 C130 28 154 50 150 92 C150 128 156 160 162 188 C145 196 128 192 120 182 L80 182 C72 192 55 196 38 188 C44 160 50 128 50 92 Z" />;
    case "wavy":
      return <path {...p} d="M50 92 C44 50 70 28 100 28 C130 28 156 50 150 92 C158 112 146 128 156 146 C164 160 150 176 160 190 C142 198 130 190 122 184 L78 184 C70 190 58 198 40 190 C50 176 36 160 44 146 C54 128 42 112 50 92 Z" />;
    case "ponytail":
      return (
        <g>
          <path {...p} d="M128 56 C160 50 174 86 166 124 C162 144 152 156 140 160 C150 130 150 98 136 76 Z" />
          <path d="M140 90 C148 104 150 120 146 138" stroke={c.hairShade} strokeWidth="2" fill="none" />
        </g>
      );
    case "buns":
      return (
        <g>
          <circle cx="64" cy="42" r="17" {...p} />
          <circle cx="136" cy="42" r="17" {...p} />
          <path d="M56 36 q8 -8 16 -2 M128 34 q8 -6 16 2" stroke={c.hairShade} strokeWidth="2" fill="none" />
        </g>
      );
    case "curly":
      return <Blob circles={CURLY_BACK} fill={c.hair} ink={c.ink} />;
    case "braids":
      return (
        <g>
          <path {...p} d="M52 94 C48 54 72 30 100 30 C128 30 152 54 148 94 L146 122 L54 122 Z" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <ellipse cx={55 - i * 0.4} cy={120 + i * 12} rx="8" ry="7.5" {...p} />
              <ellipse cx={145 + i * 0.4} cy={120 + i * 12} rx="8" ry="7.5" {...p} />
            </g>
          ))}
          <circle cx="53" cy="192" r="4" fill={hex(c.spec.accentColor)} stroke={c.ink} strokeWidth="2" />
          <circle cx="147" cy="192" r="4" fill={hex(c.spec.accentColor)} stroke={c.ink} strokeWidth="2" />
        </g>
      );
    case "curtains":
      return <path {...p} d="M54 100 C50 54 72 32 100 32 C128 32 150 54 146 100 C146 110 147 118 150 127 L139 124 L61 124 L50 127 C53 118 54 110 54 100 Z" />;
    case "pixie":
      return <path {...p} d="M57 90 C55 106 57 118 62 126 L67 106 Z M143 90 C145 106 143 118 138 126 L133 106 Z" />;
    default:
      return null;
  }
}

function HairFront({ c }: { c: Ctx }) {
  const p = { fill: c.hair, stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  const shine = { fill: "none", stroke: "#fff", strokeOpacity: 0.28, strokeWidth: 3, strokeLinecap: "round" as const };
  const strand = { fill: "none", stroke: c.hairShade, strokeWidth: 1.8, strokeLinecap: "round" as const };
  switch (c.spec.hair) {
    case "bob":
      return (
        <g>
          <path {...p} d="M56 108 C50 62 72 35 102 34 C131 33 149 56 145 100 C141 88 136 80 128 74 C124 88 112 98 90 104 C98 96 102 88 103 80 C92 92 76 100 62 102 C59 104 57 106 56 108 Z" />
          <path {...strand} d="M118 50 C116 66 110 80 100 90 M92 52 C88 66 80 80 68 92" />
          <path {...shine} d="M74 50 C86 42 104 40 120 46" />
          <path {...p} d="M56 106 C55 122 58 134 64 142 C58 128 60 116 62 100 Z" />
          <path {...p} d="M145 100 C146 118 144 132 138 142 C140 128 140 114 138 98 Z" />
        </g>
      );
    case "pixie":
      return (
        <g>
          <path {...p} d="M58 96 C53 58 74 36 102 36 C128 36 147 56 143 92 C139 79 132 71 122 66 C114 75 100 78 84 74 C88 71 90 67 90 62 C80 71 68 78 62 86 C60 90 59 93 58 96 Z" />
          <path {...shine} d="M76 50 C88 42 106 42 120 48" />
        </g>
      );
    case "long":
    case "braids":
      return (
        <g>
          <path {...p} d="M58 98 C54 58 74 36 100 36 C126 36 146 58 142 98 C136 78 124 62 104 56 C104 60 102 64 100 67 C98 64 96 60 96 56 C76 62 64 78 58 98 Z" />
          {c.spec.hair === "long" && <path {...p} d="M58 96 C55 118 57 136 64 152 C61 132 62 114 66 92 Z M142 96 C145 118 143 136 136 152 C139 132 138 114 134 92 Z" />}
          <path {...shine} d="M72 52 C82 44 94 42 98 42 M106 42 C114 43 124 48 130 54" />
        </g>
      );
    case "wavy":
      return (
        <g>
          <path {...p} d="M58 102 C53 60 74 36 102 36 C129 36 149 58 143 102 C139 84 129 71 115 64 C102 75 82 80 65 94 C62 97 60 99 58 102 Z" />
          <path {...p} d="M58 100 C52 116 62 126 56 140 C64 132 66 118 64 96 Z" />
          <path {...shine} d="M76 50 C90 42 110 42 124 50" />
        </g>
      );
    case "ponytail":
      return (
        <g>
          <path {...p} d="M58 92 C55 56 76 36 100 36 C126 36 145 56 142 92 C136 72 120 58 100 58 C82 58 66 70 58 92 Z" />
          <path {...strand} d="M70 64 C82 52 100 48 118 52 M84 46 C100 42 116 46 128 56" />
          <rect x="128" y="54" width="9" height="12" rx="3" fill={hex(c.spec.accentColor)} stroke={c.ink} strokeWidth="2" transform="rotate(-30 132 60)" />
          <path {...shine} d="M74 50 C88 42 106 42 120 48" />
        </g>
      );
    case "buns":
      return (
        <g>
          <path {...p} d="M58 94 C55 56 76 36 100 36 C126 36 145 56 142 94 C138 80 130 70 118 66 C108 72 92 72 80 66 C70 72 62 82 58 94 Z" />
          <path {...shine} d="M76 50 C88 43 106 42 120 47" />
        </g>
      );
    case "curly":
      return <Blob circles={CURLY_FRONT} fill={c.hair} ink={c.ink} />;
    case "curtains":
      return (
        <g>
          <path {...p} d="M57 100 C53 58 74 34 100 34 C126 34 147 58 143 100 C140 84 132 70 114 62 C108 64 104 70 100 77 C96 70 92 64 86 62 C68 70 60 84 57 100 Z" />
          <path {...strand} d="M88 46 C80 52 72 62 66 76 M112 46 C120 52 128 62 134 76" />
          <path {...shine} d="M78 46 C90 40 110 40 122 46" />
        </g>
      );
    case "crop":
      return (
        <g>
          <path {...p} d="M58 88 C55 54 76 36 100 36 C126 36 145 54 142 88 C140 76 136 68 128 64 L122 68 L118 61 L110 66 L104 59 L96 66 L90 60 L84 67 L76 62 L72 68 C64 72 60 80 58 88 Z" />
          <path {...shine} d="M78 46 C90 40 110 40 122 46" />
        </g>
      );
    case "quiff":
      return (
        <g>
          <path {...p} d="M58 88 C54 58 68 32 94 24 C112 18 136 22 142 40 C148 56 144 74 142 88 C140 76 134 68 124 64 C108 60 88 62 72 68 C64 72 60 80 58 88 Z" />
          <path {...strand} d="M78 40 C94 30 118 28 134 38 M74 54 C90 44 114 42 136 50" />
          <path {...shine} d="M86 30 C100 24 116 24 128 30" />
        </g>
      );
    case "spiky":
      return (
        <g>
          <path {...p} d="M58 90 L52 62 L66 66 L62 42 L80 52 L84 28 L98 46 L110 24 L116 46 L134 32 L132 54 L150 52 L142 90 C138 74 124 64 100 64 C80 64 64 74 58 90 Z" />
          <path {...shine} d="M82 44 L90 36 M106 40 L112 32" />
        </g>
      );
    case "buzz":
      return (
        <g>
          <path d="M60 84 C60 54 78 42 100 42 C122 42 140 54 140 84 C130 70 116 64 100 64 C84 64 70 70 60 84 Z" fill={c.hair} opacity="0.88" stroke={c.ink} strokeWidth="1.8" />
          <g fill={c.hairShade} opacity="0.6">
            {[[76, 54], [88, 50], [100, 48], [112, 50], [124, 54], [82, 60], [96, 56], [108, 56], [120, 60], [70, 66], [130, 66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1" />)}
          </g>
        </g>
      );
    case "slick":
      return (
        <g>
          <path {...p} d="M58 86 C55 52 78 34 102 34 C128 34 146 52 142 86 C138 70 128 60 112 58 C96 58 80 60 68 68 C63 72 60 78 58 86 Z" />
          <path {...strand} d="M74 50 C88 42 110 40 128 46 M70 60 C86 50 112 48 134 56" />
          <path {...shine} d="M80 42 C94 37 112 37 124 42" />
        </g>
      );
    case "mohawk":
      return (
        <g>
          <path d="M60 84 C60 56 78 44 100 44 C122 44 140 56 140 84 C130 70 116 64 100 64 C84 64 70 70 60 84 Z" fill={c.hair} opacity="0.3" />
          <path {...p} d="M86 62 L80 22 L92 32 L95 14 L104 30 L110 14 L114 32 L124 22 L114 62 C106 57 94 57 86 62 Z" />
        </g>
      );
    case "bald":
      return <ellipse cx="84" cy="56" rx="10" ry="5" fill="#fff" opacity="0.35" transform="rotate(-20 84 56)" />;
  }
}

// ---------- outfit ----------

function Outfit({ c }: { c: Ctx }) {
  const color = hex(c.spec.outfitColor);
  const accent = hex(c.spec.accentColor);
  const dark = shade(color, -0.2);
  const body = { fill: color, stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  const torso = "M22 200 C24 174 46 160 82 154 L118 154 C154 160 176 174 178 200 Z";
  const seams = <path d="M52 174 C56 184 57 192 57 200 M148 174 C144 184 143 192 143 200" stroke={dark} strokeWidth="2" fill="none" />;
  switch (c.spec.outfit) {
    case "tee":
      return (
        <g>
          <path {...body} d="M22 200 C24 174 46 160 84 155 C88 167 112 167 116 155 C154 160 176 174 178 200 Z" />
          <path d="M86 157 C91 166 109 166 114 157" stroke={dark} strokeWidth="3" fill="none" />
          {seams}
        </g>
      );
    case "hoodie":
      return (
        <g>
          <path {...body} d={torso} />
          {seams}
          <path d="M64 168 C60 150 80 142 92 152 C96 158 104 158 108 152 C120 142 140 150 136 168 C126 179 112 174 100 174 C88 174 74 179 64 168 Z" fill={dark} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          <path d="M74 162 C78 151 89 151 93 158 C97 165 103 165 107 158 C111 151 122 151 126 162" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />
          <g stroke={c.ink} strokeWidth="1.6">
            <path d="M92 168 C91 178 90 186 90 194" stroke={accent} strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M108 168 C109 178 110 186 110 194" stroke={accent} strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <rect x="87.5" y="192" width="5" height="7" rx="1.5" fill="#d9d9de" />
            <rect x="107.5" y="192" width="5" height="7" rx="1.5" fill="#d9d9de" />
          </g>
        </g>
      );
    case "jacket":
    case "blazer": {
      const blazer = c.spec.outfit === "blazer";
      return (
        <g>
          <path {...body} d={torso} />
          {seams}
          <path d="M84 155 L100 198 L116 155 C108 161 92 161 84 155 Z" fill={blazer ? "#f4f2ec" : accent} stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />
          {blazer && <path d="M97 166 L103 166 L106 190 L100 198 L94 190 Z" fill={accent} stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />}
          <Mirror>
            <path d="M84 154 L70 160 L80 176 L73 181 L95 200 L100 198 Z" fill={dark} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          </Mirror>
          {!blazer && <path d="M100 198 V200" stroke={c.ink} strokeWidth="2" />}
        </g>
      );
    }
    case "sweater":
      return (
        <g>
          <path {...body} d={torso} />
          {seams}
          <path d="M83 156 C89 168 111 168 117 156" stroke={dark} strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d="M83 156 C89 168 111 168 117 156" stroke={c.ink} strokeWidth="1.4" fill="none" opacity="0.6" />
          <g stroke={dark} strokeWidth="1.5" opacity="0.7">
            {[70, 80, 120, 130].map((x) => <path key={x} d={`M${x} 178 v10`} />)}
          </g>
        </g>
      );
    case "turtleneck":
      return (
        <g>
          <path {...body} d={torso} />
          {seams}
          <path d="M84 136 C94 141 106 141 116 136 L118 160 C107 167 93 167 82 160 Z" fill={color} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          <path d="M84 145 C94 150 106 150 116 145 M83 153 C94 158 106 158 117 153" stroke={dark} strokeWidth="2" fill="none" />
        </g>
      );
    case "tank":
      return (
        <g>
          <path fill={c.skin} stroke={c.ink} strokeWidth={W} d={torso} />
          <path d="M44 172 C52 168 56 178 58 186" stroke={c.skinShade} strokeWidth="2" fill="none" />
          <path {...body} d="M62 200 C64 180 70 168 74 158 L84 158 C88 173 112 173 116 158 L126 158 C130 168 136 180 138 200 Z" />
        </g>
      );
    case "scrubs":
      return (
        <g>
          <path {...body} d="M22 200 C24 174 46 160 84 155 L100 180 L116 155 C154 160 176 174 178 200 Z" />
          {seams}
          <rect x="120" y="180" width="18" height="14" rx="2" fill={dark} stroke={c.ink} strokeWidth="2" />
        </g>
      );
    case "apron":
      return (
        <g>
          <path {...body} d="M22 200 C24 174 46 160 84 155 C88 167 112 167 116 155 C154 160 176 174 178 200 Z" />
          <path d="M76 166 L124 166 L128 200 L72 200 Z" fill={accent} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
          <path d="M76 166 L84 156 M124 166 L116 156" stroke={c.ink} strokeWidth="3" />
        </g>
      );
    case "suit":
      return (
        <g>
          <path {...body} d={torso} />
          <path d="M40 168 C52 160 66 157 80 156 L78 170 C64 172 52 176 40 182 Z M160 168 C148 160 134 157 120 156 L122 170 C136 172 148 176 160 182 Z" fill={shade(color, 0.18)} stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />
          <path d="M84 155 C89 163 111 163 116 155" stroke={dark} strokeWidth="4" fill="none" />
        </g>
      );
  }
}

// ---------- face parts ----------

interface EyeDef {
  white: string;
  lid: string;
  iris: number;
  irisY: number;
}
const EYES: Record<AvatarSpec["eyes"], EyeDef> = {
  round: { white: "M-10 0 C-10 -8 -5 -11 0 -11 C5 -11 10 -8 10 0 C10 7 5 10 0 10 C-5 10 -10 7 -10 0 Z", lid: "M-11.5 -1 C-10 -9 -3 -13 3 -12.5 C8 -12 11 -8 12 -4", iris: 6.6, irisY: 1 },
  big: { white: "M-11 0 C-11 -9 -6 -13 0 -13 C6 -13 11 -9 11 0 C11 8 6 12 0 12 C-6 12 -11 8 -11 0 Z", lid: "M-12.5 -1 C-11 -11 -3 -15 3 -14.5 C9 -14 12 -9 13 -4", iris: 8, irisY: 1 },
  almond: { white: "M-12 1 C-8 -8 4 -10 12 -2 C8 6 -4 8 -12 1 Z", lid: "M-13 1.5 C-8 -9 5 -11 13 -2", iris: 6, irisY: 0 },
  sharp: { white: "M-12 3 C-8 -6 2 -9 12 -5 C9 5 -2 8 -12 3 Z", lid: "M-13 3.5 C-8 -7 3 -10.5 13 -6", iris: 5.6, irisY: 0 },
  sleepy: { white: "M-11 0 C-6 -4 6 -4 11 0 C7 7 -7 7 -11 0 Z", lid: "M-12.5 0.5 C-6 -5.5 6 -5.5 12.5 -0.5", iris: 5.6, irisY: 2 },
  tired: { white: "M-10 -1 C-9 -8 -4 -10 1 -10 C6 -10 10 -7 10 -1 C10 6 5 9 0 9 C-5 9 -10 6 -10 -1 Z", lid: "M-11.5 -3 C-8 -9 0 -11.5 6 -10.5 C9 -10 11 -7 12 -5", iris: 6.2, irisY: 1 },
};

function Eye({ c, expression }: { c: Ctx; expression: Expression }) {
  const fem = c.spec.presentation === "fem";
  const clip = `${c.uid}-eye`;
  if (expression === "laugh") {
    return <path d="M-10 3 C-5 -6 5 -6 10 3" stroke={c.ink} strokeWidth="3.4" fill="none" strokeLinecap="round" />;
  }
  const def = EYES[c.spec.eyes];
  const surprised = expression === "surprised";
  const iris = surprised ? def.iris * 0.72 : def.iris;
  const irisColor = hex(c.spec.eyeColor);
  return (
    <g>
      <clipPath id={clip}>
        <path d={def.white} />
      </clipPath>
      <path d={def.white} fill="#fffdf8" />
      <g clipPath={`url(#${clip})`}>
        <circle cx="1" cy={def.irisY} r={iris} fill={irisColor} />
        <circle cx="1" cy={def.irisY + iris * 0.35} r={iris * 0.7} fill={shade(irisColor, 0.25)} opacity="0.55" />
        <circle cx="1" cy={def.irisY} r={iris * 0.45} fill="#120c0a" />
        <path d={def.white} fill="none" stroke={c.skinShade} strokeWidth="3" opacity="0.35" transform="translate(0 -2)" />
      </g>
      <circle cx={-1.8} cy={def.irisY - iris * 0.4} r={Math.max(1.6, iris * 0.32)} fill="#fff" />
      <circle cx={3.2} cy={def.irisY + iris * 0.35} r="1.1" fill="#fff" />
      <path d={def.lid} stroke={c.ink} strokeWidth={fem ? 3.6 : 3.1} fill="none" strokeLinecap="round" />
      {fem && <path d="M-11.5 -2 L-15.5 -5.5 M-11 0 L-15.5 -1.5" stroke={c.ink} strokeWidth="2" strokeLinecap="round" />}
      {c.spec.eyes === "tired" && <path d="M-8 12 C-3 14 3 14 8 12" stroke={c.skinShade} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
      {c.spec.age === "elder" && <path d="M-14 -1 L-18 -3 M-14 3 L-18 4" stroke={c.skinShade} strokeWidth="1.4" strokeLinecap="round" />}
    </g>
  );
}

const BROWS: Record<AvatarSpec["brows"], { d: string; filled?: boolean; w?: number }> = {
  soft: { d: "M-11 3 C-5 -3 5 -3 11 1", w: 3.4 },
  arched: { d: "M-11 4 C-6 -5 4 -6 11 0", w: 3.2 },
  flat: { d: "M-11 1.5 C-4 -1 4 -1 11 0", w: 3.9 },
  thick: { d: "M-12 3 C-6 -5 6 -5 12 -1 L12 3 C5 0 -5 1 -12 6 Z", filled: true },
};

function Brow({ c, expression }: { c: Ctx; expression: Expression }) {
  const def = BROWS[c.spec.brows];
  const color = c.spec.hair === "bald" ? shade(c.skin, -0.55) : shade(c.hair, -0.35);
  let transform = "";
  if (expression === "nervous" || expression === "sad") transform = "rotate(-14)";
  else if (expression === "angry") transform = "translate(0 2) rotate(16)";
  else if (expression === "surprised") transform = "translate(0 -4)";
  else if (expression === "smirk") transform = "";
  return def.filled ? (
    <path d={def.d} fill={color} stroke={color} strokeWidth="1" strokeLinejoin="round" transform={transform} />
  ) : (
    <path d={def.d} stroke={color} strokeWidth={def.w} fill="none" strokeLinecap="round" transform={transform} />
  );
}

function Nose({ c }: { c: Ctx }) {
  const s = { stroke: c.skinShade, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (c.spec.nose) {
    case "button":
      return (
        <g>
          <path {...s} d="M96 114 C98 117 102 117 104 114" />
          <circle cx="98" cy="110" r="1.4" fill="#fff" opacity="0.5" />
        </g>
      );
    case "pointed":
      return <path {...s} d="M101 101 L96 115 L102 116" />;
    default:
      return <path {...s} d="M101 105 C99 110 97 114 100 116" />;
  }
}

function Mouth({ c, expression }: { c: Ctx; expression: Expression }) {
  const fem = c.spec.presentation === "fem";
  const line = { stroke: c.ink, strokeWidth: 2.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const inside = "#7a2230";
  let art: ReactNode;
  switch (expression) {
    case "grin":
      art = (
        <g>
          <path d="M-11 -3 C-6 9 6 9 11 -3 C4 -1 -4 -1 -11 -3 Z" fill={inside} stroke={c.ink} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M-9 -2 C-4 -0.6 4 -0.6 9 -2 L8 1.2 C3 2.2 -3 2.2 -8 1.2 Z" fill="#fff" />
          <path d="M-4 5 C-1 3.5 1 3.5 4 5" stroke="#e86b7a" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
      break;
    case "laugh":
      art = (
        <g>
          <path d="M-12 -4 C-8 13 8 13 12 -4 Z" fill={inside} stroke={c.ink} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M-10 -3.2 L10 -3.2 L9 0 C3 1 -3 1 -9 0 Z" fill="#fff" />
          <path d="M-6 6.5 C-2 2.5 2 2.5 6 6.5 C3 9 -3 9 -6 6.5 Z" fill="#e86b7a" />
        </g>
      );
      break;
    case "neutral":
      art = <path {...line} d="M-6 0 C-2 1 2 1 6 0" />;
      break;
    case "smirk":
      art = <path {...line} d="M-7 1 C-2 2 4 1 9 -4" />;
      break;
    case "nervous":
      art = (
        <g>
          <path d="M-10 -2 C-4 -5 4 -5 10 -2 C7 5 -7 5 -10 -2 Z" fill="#fff" stroke={c.ink} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M-9 0.6 C-3 1.4 3 1.4 9 0.6 M-4 -3.5 V3.2 M0 -3.7 V3.4 M4 -3.5 V3.2" stroke={c.ink} strokeWidth="1" fill="none" />
        </g>
      );
      break;
    case "surprised":
      art = <ellipse cx="0" cy="1" rx="5" ry="6" fill={inside} stroke={c.ink} strokeWidth="2.4" />;
      break;
    case "sad":
      art = <path {...line} d="M-8 3 C-3 -3 3 -3 8 3" />;
      break;
    case "angry":
      art = (
        <g>
          <path d="M-9 2 C-4 -2 4 -2 9 2 L8 4.5 C3 2.5 -3 2.5 -8 4.5 Z" fill="#fff" stroke={c.ink} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      );
      break;
    default:
      art = (
        <g>
          <path {...line} d="M-10 -2 C-5 5 5 5 10 -2" />
          <path d="M-11 -3.5 L-9 -1 M11 -3.5 L9 -1" stroke={c.ink} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
  }
  return (
    <g transform="translate(100 128)">
      {art}
      {fem && (expression === "smile" || expression === "neutral" || expression === "smirk") && (
        <path d="M-4 5 C-1 6.6 1 6.6 4 5" stroke={shade(c.skin, -0.3)} strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.7" />
      )}
    </g>
  );
}

function Features({ c, over }: { c: Ctx; over: boolean }) {
  const f = new Set(c.spec.features);
  const hair = c.hair;
  if (over) {
    return (
      <g>
        {f.has("mustache") && <path d="M87 122 C91 117 98 118 100 120.5 C102 118 109 117 113 122 C109 125 103 124 100 122.5 C97 124 91 125 87 122 Z" fill={hair} stroke={c.ink} strokeWidth="1.8" strokeLinejoin="round" />}
        {f.has("goatee") && <path d="M92 137 C96 142 104 142 108 137 C106 145 102 149 100 149 C98 149 94 145 92 137 Z" fill={hair} stroke={c.ink} strokeWidth="1.8" strokeLinejoin="round" />}
      </g>
    );
  }
  return (
    <g>
      {f.has("blush") && (
        <Mirror>
          <ellipse cx="73" cy="116" rx="8.5" ry="4.5" fill="#ff6f7d" opacity="0.35" />
          <path d="M67 118 L69.5 113.5 M71.5 118.5 L74 114 M76 118.5 L78.5 114" stroke="#e0505f" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />
        </Mirror>
      )}
      {f.has("freckles") && (
        <g fill={shade(c.skin, -0.38)}>
          <Mirror>
            {[[69, 112], [74, 115], [78, 111], [72, 109], [82, 115], [77, 118]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.15" />)}
          </Mirror>
          <circle cx="96" cy="108" r="1" />
          <circle cx="104" cy="108" r="1" />
        </g>
      )}
      {f.has("stubble") && (
        <path d="M63 112 C66 130 80 145 100 148 C120 145 134 130 137 112 C132 126 122 134 114 136 C108 131 92 131 86 136 C78 134 68 126 63 112 Z M88 121 C94 118 106 118 112 121 C108 124 92 124 88 121 Z" fill={hair} opacity="0.2" />
      )}
      {f.has("beard") && (
        <path d="M59 100 C59 128 72 152 100 158 C128 152 141 128 141 100 C137 113 131 121 122 126 C116 120 108 119 100 121 C92 119 84 120 78 126 C69 121 63 113 59 100 Z" fill={hair} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      )}
      {f.has("mole") && <circle cx="124" cy="125" r="1.6" fill={c.ink} />}
      {f.has("scar") && <path d="M121 90 L130 108 M122.5 96 L127 94 M125 101 L129.5 99" stroke="#b95858" strokeWidth="2" strokeLinecap="round" />}
      {c.spec.age === "elder" && <path d="M88 66 C94 64 106 64 112 66 M90 118 C87 122 87 126 90 130 M110 118 C113 122 113 126 110 130" stroke={c.skinShade} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />}
    </g>
  );
}

function GlassesArt({ c }: { c: Ctx }) {
  const g = c.spec.glasses;
  if (!g) return null;
  const frame = { stroke: c.ink, strokeWidth: 2.6, strokeLinejoin: "round" as const };
  return (
    <g>
      <path d="M93 100 C97 96.5 103 96.5 107 100" {...frame} fill="none" />
      <path d="M67 98 L59 95 M133 98 L141 95" {...frame} fill="none" strokeLinecap="round" />
      <Mirror>
        {g === "round" && <circle cx="80" cy="101" r="13" fill="#dff2ff" fillOpacity="0.18" {...frame} />}
        {g === "square" && <rect x="66" y="91" width="27" height="20" rx="4" fill="#dff2ff" fillOpacity="0.18" {...frame} />}
        {g === "cateye" && <path d="M65 94 C72 88 88 88 94 92 L92 106 C86 112 72 112 68 105 Z M65 94 L60 89" fill="#ffd1e6" fillOpacity="0.22" {...frame} />}
        {g === "shades" && (
          <g>
            <path d="M66 93 C74 90 88 90 94 93 L92 106 C86 112 72 112 68 106 Z" fill="#1c1a22" {...frame} />
            <path d="M72 96 L80 96" stroke="#fff" strokeOpacity="0.5" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
        {g !== "shades" && <path d="M71 95 L75 92" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />}
      </Mirror>
    </g>
  );
}

function HeadwearArt({ c, layer }: { c: Ctx; layer: "behind" | "neck" | "front" }) {
  const hw = c.spec.headwear;
  if (!hw) return null;
  const accent = hex(c.spec.accentColor);
  if (hw === "headphones") {
    if (layer === "behind") {
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M70 170 C70 142 130 142 130 170" stroke={c.ink} strokeWidth="10" />
          <path d="M70 170 C70 142 130 142 130 170" stroke="#8a8f99" strokeWidth="5.5" />
        </g>
      );
    }
    if (layer !== "neck") return null;
    return (
      <Mirror>
        <g transform="rotate(-18 74 170)">
          <ellipse cx="74" cy="170" rx="12" ry="15" fill="#9ca2ac" stroke={c.ink} strokeWidth={W} />
          <ellipse cx="78" cy="170" rx="6.5" ry="10" fill="#5e636d" stroke={c.ink} strokeWidth="1.6" />
          <path d="M67 162 C66 166 66 172 67 176" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      </Mirror>
    );
  }
  if (layer !== "front") return null;
  const p = { stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  switch (hw) {
    case "cap":
      return (
        <g>
          <path {...p} fill={accent} d="M55 78 C53 44 76 28 100 28 C124 28 147 44 145 78 C130 72 70 72 55 78 Z" />
          <path {...p} fill={shade(accent, -0.2)} d="M52 78 C70 70 130 70 146 78 C153 82 158 86 160 92 C132 85 76 84 52 84 Z" />
          <path d="M100 30 V72 M76 34 C72 48 70 60 70 72 M124 34 C128 48 130 60 130 72" stroke={shade(accent, -0.25)} strokeWidth="1.6" fill="none" />
          <circle cx="100" cy="29" r="3.5" fill={shade(accent, -0.2)} stroke={c.ink} strokeWidth="1.6" />
        </g>
      );
    case "beanie":
      return (
        <g>
          <circle cx="100" cy="22" r="9" fill="#f2efe6" stroke={c.ink} strokeWidth={W} />
          <path {...p} fill={accent} d="M54 82 C52 44 76 26 100 26 C124 26 148 44 146 82 Z" />
          <path {...p} fill={shade(accent, -0.18)} d="M52 70 C80 62 120 62 148 70 L148 86 C120 78 80 78 52 86 Z" />
          <g stroke={shade(accent, -0.3)} strokeWidth="1.6">
            {[64, 76, 88, 100, 112, 124, 136].map((x) => <path key={x} d={`M${x} 69 V82`} />)}
          </g>
        </g>
      );
    case "headband":
      return <path {...p} fill={accent} d="M57 74 C74 54 126 54 143 74 L143 82 C126 63 74 63 57 82 Z" />;
    default:
      return null;
  }
}

function Extras({ c, expression }: { c: Ctx; expression: Expression }) {
  if (expression === "nervous") {
    return (
      <g fill="#c9ecff" stroke={c.ink} strokeWidth="1.6" strokeLinejoin="round">
        <path d="M140 70 C135 79 136 86 141 86 C146 86 147 79 140 70 Z" />
        <path d="M132 120 C129 126 130 130 133 130 C136 130 137 126 132 120 Z" />
        <path d="M142 72 C141 76 141 79 142 81" stroke="#fff" strokeWidth="1.4" fill="none" />
      </g>
    );
  }
  if (expression === "angry") {
    return (
      <g stroke="#d8323f" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M142 46 q4 4 0 8 M150 46 q-4 4 0 8 M141 58 q4 -4 8 0 M141 42 q4 4 8 0" />
      </g>
    );
  }
  if (expression === "surprised") {
    return (
      <g stroke={c.ink} strokeWidth="2.4" strokeLinecap="round">
        <path d="M60 30 L66 38 M100 16 V26 M140 30 L134 38" />
      </g>
    );
  }
  return null;
}

// ---------- costumes ----------

function Cape({ color, ink }: { color: string; ink: string }) {
  return (
    <g>
      <path d="M14 200 C16 166 40 148 78 144 L122 144 C160 148 184 166 186 200 Z" fill={color} stroke={ink} strokeWidth={W} strokeLinejoin="round" />
      <Mirror>
        <path d="M76 154 L64 128 L90 146 Z" fill={shade(color, -0.15)} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
      </Mirror>
    </g>
  );
}

function Emblem({ color, trim, ink }: { color: string; trim: string; ink: string }) {
  return (
    <g>
      <path d="M100 170 L112 180 L100 196 L88 180 Z" fill={trim} stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M100 176 L106 181 L100 189 L94 181 Z" fill={color} />
    </g>
  );
}

function MaskArt({ c, layer }: { c: Ctx; layer: "underEyes" | "overEyes" | "overMouth" }) {
  const costume = c.spec.costume;
  if (costume.kind !== "mask") return null;
  const color = hex(costume.color);
  const trim = hex(costume.trim);
  const p = { fill: color, stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  if (layer === "underEyes") {
    if (costume.style === "domino" || costume.style === "cat") {
      return (
        <g>
          {costume.style === "cat" && (
            <Mirror>
              <path {...p} d="M64 64 L58 34 L82 52 Z" />
              <path d="M64 56 L62 42 L74 50 Z" fill={trim} opacity="0.6" />
            </Mirror>
          )}
          <path {...p} d="M55 98 C60 84 80 82 100 92 C120 82 140 84 145 98 C147 113 132 119 118 115 C110 113 104 107 100 105 C96 107 90 113 82 115 C68 119 53 113 55 98 Z" />
          <path d="M66 92 C74 88 84 88 90 90" stroke="#fff" strokeOpacity="0.35" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    }
    if (costume.style === "full") {
      return (
        <g>
          <path {...p} d="M100 40 C127 40 144 58 144 88 C144 113 135 131 119 142 C111 148 105 150 100 150 C95 150 89 148 81 142 C65 131 56 113 56 88 C56 58 73 40 100 40 Z" />
          <path d="M100 42 V86" stroke={trim} strokeWidth="6" strokeLinecap="round" opacity="0.55" />
        </g>
      );
    }
    return null;
  }
  if (layer === "overEyes") {
    if (costume.style === "visor") {
      return (
        <g>
          <rect x="55" y="88" width="90" height="25" rx="12.5" {...p} />
          <rect x="66" y="94" width="68" height="6" rx="3" fill={trim} opacity="0.55" />
        </g>
      );
    }
    if (costume.style === "full") {
      return (
        <Mirror>
          <path d="M68 96 C74 88 88 88 94 98 C88 106 74 106 68 96 Z" fill="#fff" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        </Mirror>
      );
    }
    return null;
  }
  // overMouth: lower-face masks
  if (costume.style === "half") {
    return (
      <g>
        <path {...p} d="M59 112 C80 106 120 106 141 112 C141 136 124 151 100 153 C76 151 59 136 59 112 Z" />
        <g stroke={trim} strokeWidth="3" strokeLinecap="round" opacity="0.6">
          <path d="M86 124 H114 M84 132 H116 M88 140 H112" />
        </g>
      </g>
    );
  }
  if (costume.style === "bandana") {
    return (
      <g>
        <path {...p} d="M57 110 C80 118 120 118 143 110 L137 136 C120 158 80 158 63 136 Z" />
        <path {...p} d="M141 112 L160 104 L156 124 Z" />
        <g fill={trim} opacity="0.7">
          {[[84, 128], [100, 132], [116, 128], [92, 142], [108, 142]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" />)}
        </g>
      </g>
    );
  }
  return null;
}

function SentinelCowl({ c }: { c: Ctx }) {
  const cowl = "#18264f";
  return (
    <g>
      <path d="M57 106 C52 58 74 36 100 36 C126 36 148 58 143 106 C139 114 132 118 124 118 C116 118 110 113 106 108 L100 119 L94 108 C90 113 84 118 76 118 C68 118 61 114 57 106 Z" fill={cowl} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <Mirror>
        <path d="M66 56 L62 36 L78 48 Z" fill={cowl} stroke={c.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M68 100 C74 92 86 92 93 100 C86 105 75 105 68 100 Z" fill="#f2f8ff" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      </Mirror>
      <path d="M74 48 C86 40 108 39 124 46" stroke="#5c78c4" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M100 141 V147" stroke={c.skinShade} strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

function SentinelSuit({ c }: { c: Ctx }) {
  return (
    <g>
      <path d="M22 200 C24 174 46 160 82 154 L118 154 C154 160 176 174 178 200 Z" fill="#1f3a78" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <path d="M40 168 C54 160 68 157 82 156 L80 172 C64 174 52 178 40 184 Z M160 168 C146 160 132 157 118 156 L120 172 C136 174 148 178 160 184 Z" fill="#9fb0cf" stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />
      <path d="M84 154 C89 162 111 162 116 154" stroke="#16295a" strokeWidth="4" fill="none" />
      <path d="M86 172 L100 164 L114 172 L114 184 L100 196 L86 184 Z" fill="#f3c93e" stroke={c.ink} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M92 182 L100 176 L108 182" stroke="#1f3a78" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M93 188 L100 183 L107 188" stroke="#1f3a78" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function WraithArt({ c, uid }: { c: Ctx; uid: string }) {
  return (
    <g>
      <defs>
        <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <path d="M40 200 C36 146 42 74 68 46 C82 30 118 30 132 46 C158 74 164 146 160 200 Z" fill="#17151f" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <path d="M66 108 C64 72 80 56 100 56 C120 56 136 72 134 108 C132 132 120 148 100 152 C80 148 68 132 66 108 Z" fill="#05040a" />
      <path d="M58 70 C70 50 86 44 100 44" stroke="#3b3550" strokeWidth="3" fill="none" strokeLinecap="round" />
      <g filter={`url(#${uid}-glow)`} fill="#b69bff">
        <path d="M74 100 L94 106 L88 110 Z" />
        <path d="M126 100 L106 106 L112 110 Z" />
      </g>
      <g fill="#efe8ff">
        <path d="M76 101 L93 106 L88 108.5 Z" />
        <path d="M124 101 L107 106 L112 108.5 Z" />
      </g>
      <path d="M50 200 C60 180 56 168 66 158 M150 200 C140 180 144 168 134 158" stroke="#3b3550" strokeWidth="2" fill="none" />
    </g>
  );
}

function NinjaHood({ c, band, layer }: { c: Ctx; band: string; layer: "hood" | "band" }) {
  if (layer === "hood") {
    return (
      <g>
        <path d="M55 102 C51 56 74 33 100 33 C126 33 149 56 145 102 C147 130 132 152 100 156 C68 152 53 130 55 102 Z" fill="#1b1d26" stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
        <path d="M63 90 C80 84 120 84 137 90 L135 110 C120 106 80 106 65 110 Z" fill={c.skin} stroke={c.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M70 128 C84 134 116 134 130 128" stroke="#2c2f3b" strokeWidth="2" fill="none" />
      </g>
    );
  }
  return (
    <g>
      <path d="M55 74 C80 66 120 66 145 74 L145 85 C120 77 80 77 55 85 Z" fill={hex(band)} stroke={c.ink} strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M143 78 L170 70 L160 82 L174 88 L144 84 Z" fill={hex(band)} stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />
    </g>
  );
}

const LEAD = "#4b5466";
const LEAD_DARK = "#363d4b";
const LEAD_RED = "#c8202f";

function LeadtoolHilts({ ink }: { ink: string }) {
  return (
    <Mirror>
      <g transform="rotate(-24 54 150)">
        <rect x="49" y="100" width="10" height="44" rx="3" fill="#2a2d34" stroke={ink} strokeWidth="2.2" />
        <path d="M49 108 H59 M49 116 H59 M49 124 H59 M49 132 H59" stroke="#6c7280" strokeWidth="1.6" />
        <rect x="42" y="140" width="24" height="7" rx="2.5" fill="#b9bfca" stroke={ink} strokeWidth="2.2" />
        <circle cx="54" cy="98" r="5" fill="#b9bfca" stroke={ink} strokeWidth="2" />
      </g>
    </Mirror>
  );
}

function LeadtoolSuit({ c }: { c: Ctx }) {
  return (
    <g>
      <path d="M22 200 C24 174 46 160 82 154 L118 154 C154 160 176 174 178 200 Z" fill={LEAD} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <path d="M40 170 C54 162 68 158 82 157 L80 172 C66 174 52 178 40 186 Z M160 170 C146 162 132 158 118 157 L120 172 C134 174 148 178 160 186 Z" fill={LEAD_RED} stroke={c.ink} strokeWidth="2" strokeLinejoin="round" />
      <path d="M62 160 L134 200 M138 160 L66 200" stroke={c.ink} strokeWidth="9" strokeLinecap="round" />
      <path d="M62 160 L134 200 M138 160 L66 200" stroke="#26282f" strokeWidth="6" strokeLinecap="round" />
      <circle cx="100" cy="181" r="11" fill="#f3c93e" stroke={c.ink} strokeWidth="2.4" />
      <text x="100" y="185.5" textAnchor="middle" fontSize="12" fontWeight="900" fontFamily="'Bangers', 'Unbounded', system-ui, sans-serif" fill={c.ink}>Pb</text>
    </g>
  );
}

function LeadtoolMask({ c, mood }: { c: Ctx; mood: LeadtoolMood }) {
  const lens = { fill: "#fffdf8", stroke: c.ink, strokeWidth: W, strokeLinejoin: "round" as const };
  const lensFor = (m: LeadtoolMood, side: "l" | "r"): ReactNode => {
    switch (m) {
      case "happy":
        return <path {...lens} d="M70 103 C74 92 86 92 90 103 C85 99 75 99 70 103 Z" />;
      case "smug":
        return <path {...lens} d="M70 99 C76 95.5 85 95.5 90 98 C87 104 75 105 70 99 Z" />;
      case "angry":
        return <path {...lens} d="M69 93 L91 101 C87 107 74 107 69 93 Z" />;
      case "surprised":
        return <circle {...lens} cx="80" cy="99" r="9" />;
      case "wink":
        return side === "r" ? <path d="M70 101 C75 96 85 96 90 101" stroke={c.ink} strokeWidth="3.4" fill="none" strokeLinecap="round" /> : <ellipse {...lens} cx="80" cy="99" rx="9" ry="6.5" transform="rotate(-8 80 99)" />;
      default:
        return <ellipse {...lens} cx="80" cy="99" rx="9" ry="6.5" transform="rotate(-8 80 99)" />;
    }
  };
  return (
    <g>
      <path d="M100 36 C129 36 146 56 146 88 C146 114 136 132 120 143 C112 149 106 151 100 151 C94 151 88 149 80 143 C64 132 54 114 54 88 C54 56 71 36 100 36 Z" fill={LEAD} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      <path d="M100 37 V150" stroke={LEAD_DARK} strokeWidth="2.4" />
      <path d="M72 50 C84 41 104 40 118 44" stroke="#fff" strokeOpacity="0.3" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <Mirror>
        <path d="M60 98 C60 81 77 76 93 87 C98 95 96 108 87 113 C74 118 60 111 60 98 Z" fill={LEAD_RED} stroke={c.ink} strokeWidth={W} strokeLinejoin="round" />
      </Mirror>
      {lensFor(mood, "l")}
      <g transform="translate(200 0) scale(-1 1)">{lensFor(mood, "r")}</g>
      {(mood === "happy" || mood === "smug") && <path d="M86 131 C94 137 106 137 114 131" stroke={LEAD_DARK} strokeWidth="2.6" fill="none" strokeLinecap="round" />}
      {mood === "angry" && <path d="M88 136 C96 132 104 132 112 136" stroke={LEAD_DARK} strokeWidth="2.6" fill="none" strokeLinecap="round" />}
      {mood === "surprised" && <ellipse cx="100" cy="134" rx="5" ry="6" fill={LEAD_DARK} />}
    </g>
  );
}

// ---------- the portrait ----------

function headPath(spec: AvatarSpec) {
  return spec.presentation === "masc" && spec.age !== "teen" ? FACE_SQUARE : FACE_SOFT;
}

function Portrait({ spec, uid }: { spec: AvatarSpec; uid: string }) {
  const skin = hex(spec.skin);
  const c: Ctx = {
    spec,
    skin,
    skinShade: shade(skin, -0.32),
    hair: hex(spec.hairColor),
    hairShade: shade(hex(spec.hairColor), -0.3),
    ink: INK,
    uid,
  };
  const costume = spec.costume;
  const expression = spec.expression;
  const hood = costume.kind === "wraith";
  const ninja = costume.kind === "ninja";
  const leadtool = costume.kind === "leadtool";
  const sentinel = costume.kind === "sentinel";
  const fullMask = costume.kind === "mask" && costume.style === "full";
  const hideHair = hood || ninja || leadtool || sentinel || fullMask;
  const face = headPath(spec);

  return (
    <g>
      <Backdrop spec={spec} uid={uid} />
      {sentinel && <Cape color="#b5192a" ink={INK} />}
      {costume.kind === "mask" && costume.cape && <Cape color={hex(costume.cape)} ink={INK} />}
      {leadtool && <LeadtoolHilts ink={INK} />}
      {hood ? (
        <WraithArt c={c} uid={uid} />
      ) : (
        <>
          {!hideHair && <HairBack c={c} />}
          {!hideHair && <HeadwearArt c={c} layer="behind" />}
          <path d="M87 126 L87 168 C94 172 106 172 113 168 L113 126 Z" fill={skin} stroke={INK} strokeWidth={W} />
          <path d="M87 133 C95 146 105 146 113 133 L113 147 C105 156 95 156 87 147 Z" fill={c.skinShade} opacity="0.55" />
          {sentinel ? <SentinelSuit c={c} /> : leadtool ? <LeadtoolSuit c={c} /> : <Outfit c={c} />}
          {costume.kind === "mask" && <Emblem color={hex(costume.color)} trim={hex(costume.trim)} ink={INK} />}
          {!hideHair && <HeadwearArt c={c} layer="neck" />}
          {!leadtool && (
            <Mirror>
              <path d={EAR} fill={skin} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
              <path d={EAR_INNER} stroke={c.skinShade} strokeWidth="1.8" fill="none" strokeLinecap="round" />
              {spec.earrings === "studs" && <circle cx="56" cy="115.5" r="2.4" fill="#f3c93e" stroke={INK} strokeWidth="1.2" />}
              {spec.earrings === "hoops" && <circle cx="56" cy="120" r="4.4" fill="none" stroke="#e9b43a" strokeWidth="2" />}
            </Mirror>
          )}
          {leadtool ? (
            <LeadtoolMask c={c} mood={costume.mood} />
          ) : ninja ? (
            <>
              <NinjaHood c={c} band={costume.band} layer="hood" />
              <g transform="translate(80 100)"><Eye c={c} expression={expression} /></g>
              <g transform="translate(120 100) scale(-1 1)"><Eye c={c} expression={expression} /></g>
              <g transform="translate(80 86)"><Brow c={c} expression={expression} /></g>
              <g transform="translate(120 86) scale(-1 1)"><Brow c={c} expression={expression} /></g>
              <NinjaHood c={c} band={costume.band} layer="band" />
            </>
          ) : (
            <>
              <path d={face} fill={skin} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
              <path d="M133 100 C133 120 125 134 111 143 C121 132 128 118 129 100 Z" fill={c.skinShade} opacity="0.35" />
              <Features c={c} over={false} />
              <MaskArt c={c} layer="underEyes" />
              {!fullMask && !sentinel && (
                <>
                  <g transform="translate(80 100)"><Eye c={c} expression={expression} /></g>
                  <g transform="translate(120 100) scale(-1 1)"><Eye c={c} expression={expression} /></g>
                </>
              )}
              <MaskArt c={c} layer="overEyes" />
              {!fullMask && !sentinel && (
                <>
                  <g transform="translate(80 85)"><Brow c={c} expression={expression} /></g>
                  <g transform="translate(120 85) scale(-1 1)"><Brow c={c} expression={expression} /></g>
                  <Nose c={c} />
                </>
              )}
              {!fullMask && <Mouth c={c} expression={expression} />}
              <Features c={c} over />
              <MaskArt c={c} layer="overMouth" />
              {sentinel && <SentinelCowl c={c} />}
              {!hideHair && <HairFront c={c} />}
              {!hideHair && <HeadwearArt c={c} layer="front" />}
              <GlassesArt c={c} />
              <Extras c={c} expression={expression} />
            </>
          )}
        </>
      )}
    </g>
  );
}

interface ComicAvatarProps {
  spec: AvatarSpec;
  size?: number;
  /** Accessible name. Omit for decorative use. */
  label?: string;
  className?: string;
  /** Show only the face area (zoomed), for tiny chips. */
  crop?: "bust" | "face";
  /** Position when nested inside a larger SVG scene. */
  x?: number;
  y?: number;
  /** Mirror the figure horizontally (to face the other way in a scene). */
  flip?: boolean;
}

/** The SVG portrait. Pure and memoised: the same spec always draws the same picture. */
export const ComicAvatar = memo(function ComicAvatar({ spec, size = 72, label, className, crop = "bust", x, y, flip }: ComicAvatarProps) {
  const uid = `hx${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const viewBox = crop === "face" ? "30 20 140 140" : "0 0 200 200";
  return (
    <svg
      className={className}
      viewBox={viewBox}
      width={size}
      height={size}
      x={x}
      y={y}
      overflow="hidden"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={x === undefined ? { display: "block" } : undefined}
    >
      <defs>
        <clipPath id={`${uid}-frame`}>
          <rect width="200" height="200" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-frame)`} transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
        <Portrait spec={spec} uid={uid} />
      </g>
    </svg>
  );
});

