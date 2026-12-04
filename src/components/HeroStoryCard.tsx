import { storyBeat } from "../helpers/heroStory";
import type { GameState } from "../helpers/gameEngine";
import { HeroPortrait } from "./HeroPortrait";
import styles from "./HeroStoryCard.module.css";

/** A one-off comic moment with one of the city's capes: Leadtool, the Wraith or Sentinel. */
export function HeroStoryCard({ state, act }: { state: GameState; act: (id: string) => void }) {
  const beat = storyBeat(state);
  if (!beat) return null;
  const villain = beat.alignment === "Villain";
  return (
    <div className={styles.back}>
      <section className={`${styles.card} ${villain ? styles.dark : ""}`} role="dialog" aria-modal="true" aria-labelledby="story-title">
        <div className={styles.caption}>MEANWHILE…</div>
        <div className={styles.head}>
          <span className={styles.face}><HeroPortrait name={beat.speaker} seed={beat.speaker} alignment={beat.alignment} id={beat.speakerId} size={84} /></span>
          <div>
            <span className={styles.who}>{beat.speaker.toUpperCase()}</span>
            <h2 id="story-title" className={styles.title}>{beat.title}</h2>
          </div>
        </div>
        <p className={styles.text}>{beat.text}</p>
        <div className={styles.choices}>
          {beat.choices.map((c) => (
            <button key={c.id} type="button" className={styles.choice} onClick={() => act(`story:${beat.id}:${c.id}`)}>
              <strong>{c.label}</strong>
              <small>{c.hint}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
