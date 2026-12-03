import { useState } from "react";
import { ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import { Button } from "./Button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";
import { PlayerPortrait } from "./PlayerPortrait";
import {
  BACKDROPS,
  EARRINGS,
  EYEBROWS,
  EYES,
  FEATURES,
  GLASSES,
  HAIR_COLORS,
  LONG_HAIR,
  MOUTHS,
  SHORT_HAIR,
  SKIN_TONES,
  randomAppearance,
} from "../helpers/playerAppearance";
import type { PlayerAppearance } from "../helpers/playerAppearance";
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

interface StepperProps {
  label: string;
  options: string[];
  value: string;
  onPick: (id: string) => void;
}

function Stepper({ label, options, value, onPick }: StepperProps) {
  const index = Math.max(0, options.indexOf(value));
  const go = (delta: number) => onPick(options[(index + delta + options.length) % options.length]);
  return (
    <div className={styles.stepper}>
      <span className={styles.groupTitle}>{label}</span>
      <div className={styles.stepControls}>
        <Button variant="outline" size="icon-sm" aria-label={`Previous ${label.toLowerCase()}`} onClick={() => go(-1)}>
          <ChevronLeft size={16} />
        </Button>
        <b className={styles.stepValue} aria-live="polite">{index + 1} / {options.length}</b>
        <Button variant="outline" size="icon-sm" aria-label={`Next ${label.toLowerCase()}`} onClick={() => go(1)}>
          <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}

interface ChoiceRowProps {
  label: string;
  options: { id: string; label: string }[];
  value: string | null;
  onPick: (id: string | null) => void;
}

/** "None" plus a handful of named options. */
function ChoiceRow({ label, options, value, onPick }: ChoiceRowProps) {
  return (
    <div className={styles.group}>
      <h4 className={styles.groupTitle}>{label}</h4>
      <div className={styles.chips}>
        <Button size="sm" variant={value === null ? "primary" : "outline"} aria-pressed={value === null} onClick={() => onPick(null)}>None</Button>
        {options.map((o) => (
          <Button key={o.id} size="sm" variant={value === o.id ? "primary" : "outline"} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

const numbered = (ids: string[], noun: string) => ids.map((id, i) => ({ id, label: `${noun} ${i + 1}` }));

interface LooksCreatorProps {
  value: PlayerAppearance;
  onChange: (next: PlayerAppearance) => void;
  /** Name for screen readers. */
  name?: string;
}

/** The character looks editor: a live portrait on top, then Hair, Face and Extras tabs. */
export function LooksCreator({ value, onChange, name = "You" }: LooksCreatorProps) {
  const [hairGroup, setHairGroup] = useState<"short" | "long">(value.hair.startsWith("long") ? "long" : "short");
  const set = (patch: Partial<PlayerAppearance>) => onChange({ ...value, ...patch });
  const hairList = hairGroup === "short" ? SHORT_HAIR : LONG_HAIR;

  return (
    <div className={styles.creator}>
      <div className={styles.preview}>
        <PlayerPortrait name={name} appearance={value} size={136} />
        <Button variant="outline" size="sm" onClick={() => { const next = randomAppearance(); onChange(next); setHairGroup(next.hair.startsWith("long") ? "long" : "short"); }}>
          <Shuffle size={14} /> Shuffle everything
        </Button>
      </div>

      <Tabs defaultValue="hair">
        <TabsList className={styles.tabs}>
          <TabsTrigger value="hair">Hair</TabsTrigger>
          <TabsTrigger value="face">Face</TabsTrigger>
          <TabsTrigger value="extras">Extras</TabsTrigger>
        </TabsList>

        <TabsContent value="hair" className={styles.panel}>
          <div className={styles.group}>
            <h4 className={styles.groupTitle}>Hairstyle</h4>
            <div className={styles.chips}>
              <Button size="sm" variant={hairGroup === "short" ? "primary" : "outline"} aria-pressed={hairGroup === "short"} onClick={() => setHairGroup("short")}>Short · {SHORT_HAIR.length}</Button>
              <Button size="sm" variant={hairGroup === "long" ? "primary" : "outline"} aria-pressed={hairGroup === "long"} onClick={() => setHairGroup("long")}>Long · {LONG_HAIR.length}</Button>
            </div>
            <div className={styles.thumbs}>
              {hairList.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.thumb} ${value.hair === id ? styles.on : ""}`}
                  aria-pressed={value.hair === id}
                  aria-label={`${hairGroup === "short" ? "Short" : "Long"} hairstyle ${i + 1}`}
                  onClick={() => set({ hair: id })}
                >
                  <PlayerPortrait name="" appearance={{ ...value, hair: id }} size={60} bare />
                </button>
              ))}
            </div>
          </div>
          <Swatches label="Hair colour" options={HAIR_COLORS} value={value.hairColor} onPick={(hex) => set({ hairColor: hex })} />
        </TabsContent>

        <TabsContent value="face" className={styles.panel}>
          <Swatches label="Skin tone" options={SKIN_TONES} value={value.skinColor} onPick={(hex) => set({ skinColor: hex })} />
          <Stepper label="Eyes" options={EYES} value={value.eyes} onPick={(id) => set({ eyes: id })} />
          <Stepper label="Eyebrows" options={EYEBROWS} value={value.eyebrows} onPick={(id) => set({ eyebrows: id })} />
          <Stepper label="Mouth" options={MOUTHS} value={value.mouth} onPick={(id) => set({ mouth: id })} />
        </TabsContent>

        <TabsContent value="extras" className={styles.panel}>
          <ChoiceRow label="Glasses" options={numbered(GLASSES, "Pair")} value={value.glasses} onPick={(id) => set({ glasses: id })} />
          <ChoiceRow label="Earrings" options={numbered(EARRINGS, "Style")} value={value.earrings} onPick={(id) => set({ earrings: id })} />
          <ChoiceRow label="Facial detail" options={FEATURES} value={value.feature} onPick={(id) => set({ feature: id })} />
          <Swatches label="Backdrop" options={BACKDROPS.map((hex) => ({ hex, label: `Backdrop ${hex}` }))} value={value.backdrop} onPick={(hex) => set({ backdrop: hex })} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
