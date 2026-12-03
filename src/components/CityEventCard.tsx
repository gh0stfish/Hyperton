import { cityEvent } from "../helpers/cityEvents";
import type { GameState } from "../helpers/gameEngine";
import { Glyph } from "./Glyph";
import styles from "./CityEventCard.module.css";

interface Props {
  state: GameState;
  event: { type: "city"; id: string; where: string };
  onChoose: (choiceId: string) => void;
}

/** A pop-up comic panel for a location event: caption box, starburst icon, the situation, and your choices. */
export function CityEventCard({ state, event, onChoose }: Props) {
  const def = cityEvent(event.id);
  if (!def) return null;
  return (
    <div className={styles.back}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-labelledby="city-event-title">
        <div className={styles.caption}>{def.kicker === event.where.toUpperCase() ? def.kicker : `${def.kicker} · ${event.where.toUpperCase()}`}</div>
        <div className={styles.head}>
          <span className={styles.burst} aria-hidden="true"><Glyph e={def.icon} size={34} color="#17203c" strokeWidth={2.2} /></span>
          <h2 id="city-event-title" className={styles.title}>{def.title}</h2>
        </div>
        <p className={styles.text}>{def.text(state)}</p>
        <div className={styles.choices}>
          {def.choices.map((c) => {
            const lock = c.lock?.(state) ?? null;
            return (
              <button key={c.id} type="button" className={styles.choice} disabled={!!lock} onClick={() => onChoose(c.id)}>
                <span className={styles.choiceIcon}><Glyph e={c.icon} /></span>
                <span className={styles.choiceText}>
                  <strong>{c.label}</strong>
                  {(lock || c.hint) && <small>{lock || c.hint}</small>}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
