import { useState } from "react";
import { Shuffle } from "lucide-react";
import { Button } from "./Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";
import { PlayerPortrait } from "./PlayerPortrait";
import {
  BACKDROPS,
  BACKDROP_LIST,
  BROW_STYLES,
  EARRING_LIST,
  EXPRESSIONS,
  EYE_COLORS,
  EYE_STYLES,
  FEATURE_LIST,
  GLASSES_LIST,
  HAIR_COLORS,
  HAIR_STYLES,
  HEADWEAR_LIST,
  NOSE_STYLES,
  OUTFIT_COLORS,
  OUTFIT_LIST,
  SKIN_TONES,
  randomAppearance,
} from "../helpers/playerAppearance";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import type { FaceFeature, Presentation } from "../helpers/comicAvatar";
import styles from "./LooksCreator.module.css";

interface SwatchesProps {
  label: string;
  options: { hex: string; label: string }[];
  value: string;
  onPick: (hex: string) => void;
}

function Swatches({ label, options, value, onPick }: SwatchesProps) {
  return (
    <div className={styles.group}>
      <h4 className={styles.groupTitle}>{label}</h4>
      <div className={styles.swatches}>
        {options.map((o) => (
          <button
            key={o.hex}
            type="button"
            className={`${styles.swatch} ${value === o.hex ? styles.on : ""}`}
            style={{ background: `#${o.hex}` }}
            aria-label={o.label}
            aria-pressed={value === o.hex}
            title={o.label}
            onClick={() => onPick(o.hex)}
          />
        ))}
      </div>
    </div>
  );
}

interface ChipsProps<T extends string> {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T | null;
  onPick: (id: T | null) => void;
  /** Offer a "None" chip (optional parts). */
  allowNone?: boolean;
}

function Chips<T extends string>({ label, options, value, onPick, allowNone }: ChipsProps<T>) {
  return (
    <div className={styles.group}>
      <h4 className={styles.groupTitle}>{label}</h4>
      <div className={styles.chips}>
        {allowNone && (
          <Button size="sm" variant={value === null ? "primary" : "outline"} aria-pressed={value === null} onClick={() => onPick(null)}>None</Button>
        )}
        {options.map((o) => (
          <Button key={o.id} size="sm" variant={value === o.id ? "primary" : "outline"} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

const PRESENTATIONS: { id: Presentation; label: string }[] = [
  { id: "fem", label: "Feminine" },
  { id: "neutral", label: "Neutral" },
  { id: "masc", label: "Masculine" },
];

interface LooksCreatorProps {
  value: PlayerAppearance;
  onChange: (next: PlayerAppearance) => void;
  /** Name for screen readers. */
  name?: string;
}

/** The character looks editor: a live portrait on top, then Hair, Face, Style and Extras tabs. */
export function LooksCreator({ value, onChange, name = "You" }: LooksCreatorProps) {
  const [tab, setTab] = useState("hair");
  const set = (patch: Partial<PlayerAppearance>) => onChange({ ...value, ...patch });
  const toggleFeature = (f: FaceFeature) =>
    set({ features: value.features.includes(f) ? value.features.filter((x) => x !== f) : [...value.features, f] });

  return (
    <div className={styles.creator}>
      <div className={styles.preview}>
        <PlayerPortrait name={name} appearance={value} size={176} />
        <div className={styles.previewActions}>
          <Button variant="outline" size="sm" onClick={() => onChange(randomAppearance(value.presentation))}>
            <Shuffle size={14} /> Shuffle
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onChange(randomAppearance())}>
            Surprise me
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className={styles.tabs}>
          <TabsTrigger value="hair">Hair</TabsTrigger>
          <TabsTrigger value="face">Face</TabsTrigger>
          <TabsTrigger value="style">Style</TabsTrigger>
          <TabsTrigger value="extras">Extras</TabsTrigger>
        </TabsList>

        <TabsContent value="hair" className={styles.panel}>
          <div className={styles.group}>
            <h4 className={styles.groupTitle}>Hairstyle</h4>
            <div className={styles.thumbs}>
              {HAIR_STYLES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`${styles.thumb} ${value.hair === h.id ? styles.on : ""}`}
                  aria-pressed={value.hair === h.id}
                  aria-label={`${h.label} hairstyle`}
                  title={h.label}
                  onClick={() => set({ hair: h.id })}
                >
                  <PlayerPortrait name="" appearance={{ ...value, hair: h.id, headwear: value.headwear === "headphones" ? "headphones" : null }} size={64} bare />
                  <span className={styles.thumbLabel}>{h.label}</span>
                </button>
              ))}
            </div>
          </div>
          <Swatches label="Hair colour" options={HAIR_COLORS} value={value.hairColor} onPick={(hex) => set({ hairColor: hex })} />
        </TabsContent>

        <TabsContent value="face" className={styles.panel}>
          <Chips label="Face shape" options={PRESENTATIONS} value={value.presentation} onPick={(id) => id && set({ presentation: id })} />
          <Swatches label="Skin tone" options={SKIN_TONES} value={value.skinColor} onPick={(hex) => set({ skinColor: hex })} />
          <Chips label="Eyes" options={EYE_STYLES} value={value.eyes} onPick={(id) => id && set({ eyes: id })} />
          <Swatches label="Eye colour" options={EYE_COLORS} value={value.eyeColor} onPick={(hex) => set({ eyeColor: hex })} />
          <Chips label="Eyebrows" options={BROW_STYLES} value={value.brows} onPick={(id) => id && set({ brows: id })} />
          <Chips label="Nose" options={NOSE_STYLES} value={value.nose} onPick={(id) => id && set({ nose: id })} />
          <div className={styles.group}>
            <h4 className={styles.groupTitle}>Resting expression</h4>
            <div className={styles.thumbs}>
              {EXPRESSIONS.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className={`${styles.thumb} ${value.expression === e.id ? styles.on : ""}`}
                  aria-pressed={value.expression === e.id}
                  aria-label={`${e.label} expression`}
                  onClick={() => set({ expression: e.id })}
                >
                  <PlayerPortrait name="" appearance={{ ...value, expression: e.id }} size={64} bare />
                  <span className={styles.thumbLabel}>{e.label}</span>
                </button>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="style" className={styles.panel}>
          <Chips label="Outfit" options={OUTFIT_LIST} value={value.outfit} onPick={(id) => id && set({ outfit: id })} />
          <Swatches label="Outfit colour" options={OUTFIT_COLORS} value={value.outfitColor} onPick={(hex) => set({ outfitColor: hex })} />
          <Swatches label="Accent colour (strings, lining, caps)" options={OUTFIT_COLORS} value={value.accentColor} onPick={(hex) => set({ accentColor: hex })} />
          <Chips label="Backdrop" options={BACKDROP_LIST} value={value.backdrop} onPick={(id) => id && set({ backdrop: id })} />
          <Swatches label="Backdrop colour" options={BACKDROPS.map((hex) => ({ hex, label: `Backdrop #${hex}` }))} value={value.backdropColor} onPick={(hex) => set({ backdropColor: hex })} />
        </TabsContent>

        <TabsContent value="extras" className={styles.panel}>
          <Chips label="Headwear" options={HEADWEAR_LIST} value={value.headwear} onPick={(id) => set({ headwear: id })} allowNone />
          <Chips label="Glasses" options={GLASSES_LIST} value={value.glasses} onPick={(id) => set({ glasses: id })} allowNone />
          <Chips label="Earrings" options={EARRING_LIST} value={value.earrings} onPick={(id) => set({ earrings: id })} allowNone />
          <div className={styles.group}>
            <h4 className={styles.groupTitle}>Details (pick any)</h4>
            <div className={styles.chips}>
              {FEATURE_LIST.map((f) => {
                const on = value.features.includes(f.id);
                return (
                  <Button key={f.id} size="sm" variant={on ? "primary" : "outline"} aria-pressed={on} onClick={() => toggleFeature(f.id)}>
                    {f.label}
                  </Button>
                );
              })}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
