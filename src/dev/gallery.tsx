// Dev-only visual check for the comic avatar renderer: open /gallery.html on the Vite dev server.
import { createRoot } from "react-dom/client";
import { ComicAvatar } from "../components/ComicAvatar";
import { PrologueScene } from "../components/PrologueScene";
import { avatarFromSeed, SENTINEL_SPEC, leadtoolSpec, WRAITH_SPEC, ninjaSpec, heroSpec, withExpression, HAIR_STYLES_V2, EXPRESSIONS } from "../helpers/comicAvatar";
import type { AvatarSpec } from "../helpers/comicAvatar";

const params = new URLSearchParams(location.search);
const mode = params.get("mode") || "seeds";
const size = Number(params.get("size") || 150);

const reference: AvatarSpec = {
  presentation: "fem", age: "adult", skin: "f5cfae", hair: "bob", hairColor: "8a5a33", eyes: "tired", eyeColor: "3a2518",
  brows: "soft", nose: "button", expression: "nervous", features: ["freckles", "blush"], glasses: null, earrings: null,
  headwear: "headphones", outfit: "hoodie", outfitColor: "1f1d24", accentColor: "f39a2b", backdrop: "paper", backdropColor: "f6c25b",
  costume: { kind: "none" },
};

let specs: { label: string; spec: AvatarSpec }[] = [];
if (mode === "seeds") specs = Array.from({ length: 24 }, (_, i) => ({ label: `seed ${i}`, spec: avatarFromSeed(`npc-${i * 7919}`) }));
if (mode === "hair") specs = HAIR_STYLES_V2.map((h, i) => ({ label: h, spec: { ...reference, hair: h, expression: "smile", features: [], headwear: null, presentation: i > 8 ? "masc" : "fem" } }));
if (mode === "expr") specs = EXPRESSIONS.map((e) => ({ label: e.id, spec: withExpression(reference, e.id) }));
if (mode === "cast") specs = [
  { label: "reference", spec: reference },
  { label: "sentinel", spec: SENTINEL_SPEC },
  { label: "leadtool", spec: leadtoolSpec() },
  { label: "leadtool happy", spec: leadtoolSpec("happy") },
  { label: "leadtool angry", spec: leadtoolSpec("angry") },
  { label: "leadtool surprised", spec: leadtoolSpec("surprised") },
  { label: "wraith", spec: WRAITH_SPEC },
  { label: "ninja", spec: ninjaSpec("a") },
  { label: "elbow", spec: ninjaSpec("leader", true) },
  { label: "hero domino", spec: heroSpec("Blaze", { style: "domino", color: "#e24b4a", trim: "#fff3c4" }, "Hero") },
  { label: "hero visor", spec: heroSpec("Volt", { style: "visor", color: "#378add", trim: "#fff3c4" }, "Hero") },
  { label: "hero cat", spec: heroSpec("Kit", { style: "cat", color: "#7f77dd", trim: "#fff3c4" }, "Hero") },
  { label: "villain full", spec: heroSpec("Hex", { style: "full", color: "#3b1f5e", trim: "#ff4d6d" }, "Villain") },
  { label: "villain half", spec: heroSpec("Gravemind", { style: "half", color: "#8f1d2c", trim: "#ff4d6d" }, "Villain") },
  { label: "villain bandana", spec: heroSpec("Red", { style: "bandana", color: "#1f3d2b", trim: "#ff4d6d" }, "Villain") },
  { label: "grandma", spec: avatarFromSeed("g1", "grandmother") },
  { label: "grandpa", spec: avatarFromSeed("g2", "grandfather") },
  { label: "mom", spec: avatarFromSeed("m1", "mother") },
  { label: "dad", spec: avatarFromSeed("d1", "father") },
  { label: "boss", spec: avatarFromSeed("b1", "boss") },
];

const SCENES = ["train", "shatter", "panic", "ninjas", "arrival", "meet", "lever", "exit", "safe", "breakfast"] as const;
if (mode === "scenes") {
  createRoot(document.getElementById("root")!).render(
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 400px)", gap: 10, padding: 10 }}>
      {SCENES.map((a) => (
        <div key={a} style={{ width: 400, height: 240, border: "4px solid #000" }}><PrologueScene art={a} player={reference} /></div>
      ))}
    </div>,
  );
} else createRoot(document.getElementById("root")!).render(
  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: 10 }}>
    {specs.map(({ label, spec }) => (
      <figure key={label} style={{ margin: 0, color: "#fff", font: "11px monospace", textAlign: "center" }}>
        <div style={{ border: "3px solid #000", borderRadius: 12, overflow: "hidden", boxShadow: "4px 4px 0 #000" }}><ComicAvatar spec={spec} size={size} /></div>
        <figcaption>{label}</figcaption>
      </figure>
    ))}
  </div>,
);
