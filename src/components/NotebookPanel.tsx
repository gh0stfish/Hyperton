import { CLUE_TEXT, THEORY_CLUES, mysteryOf } from "../helpers/npcLife";
import type { GameState } from "../helpers/gameEngine";
import styles from "./NotebookPanel.module.css";

/** Your private notebook: odd things you've noticed about Clark Dwayne. Entirely optional. */
export function NotebookPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const m = mysteryOf(state);
  return (
    <div className={styles.book}>
      <p className={styles.head}>Things that don't add up</p>
      {m.clues.length === 0 && <p className={styles.note}>Nothing yet. Keep your eyes open.</p>}
      <ol className={styles.list}>
        {m.clues.map((c) => <li key={c}>{CLUE_TEXT[c]}</li>)}
      </ol>
      {!m.theory && (
        m.clues.length >= THEORY_CLUES
          ? <button type="button" className={styles.connect} onClick={() => act("mystery:theory")}>Connect the dots</button>
          : <p className={styles.note}>{THEORY_CLUES - m.clues.length} more and you might see a pattern. Read the news, listen to gossip Downtown, keep your eyes open on big days.</p>
      )}
      {m.theory && (
        <p className={styles.theory}>
          <span className={styles.scrawl}>Clark Dwayne = ?</span>
          {m.met ? " You asked him. He laughed. The card in your wallet is still slightly singed." : " Dwayne Enterprises holds a public reception Downtown on Solen evenings, 6 to 10 PM. You could ask him."}
        </p>
      )}
    </div>
  );
}
