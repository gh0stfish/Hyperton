import type { ReactNode } from "react";
import { Button } from "./Button";
import { Glyph, IconText } from "./Glyph";
import styles from "./LocationScene.module.css";

/** One action at a location. */
export function Tile(props: { emoji: string; title: string; hint?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="secondary" className={styles.tile} disabled={props.disabled} onClick={props.onClick}>
      <strong>
        <Glyph e={props.emoji} /> {props.title}
      </strong>
      {props.hint && <small>{props.hint}</small>}
    </Button>
  );
}

/** A titled group of tiles or text. */
export function Block(props: { title: string; children: ReactNode; note?: string }) {
  return (
    <div className={styles.block}>
      <div className={styles.blockHead}>
        <h3><IconText text={props.title} /></h3>
        {props.note && <span>{props.note}</span>}
      </div>
      {props.children}
    </div>
  );
}

export const sceneStyles = styles;
