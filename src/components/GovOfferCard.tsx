import type { GameState } from "../helpers/gameEngine";
import { offerText, originOf } from "../helpers/origins";
import styles from "./WorldPanels.module.css";

/** The government's approach: shown wherever you are, until you answer or it expires. */
export function GovOfferCard({ state, act }: { state: GameState; act: (id: string) => void }) {
  const offer = originOf(state).offer;
  if (!offer || offer.accepted || state.dead) return null;
  const t = offerText(offer);
  return (
    <section className={styles.offer} role="dialog" aria-label={t.title}>
      <span className={styles.kicker}>A WOMAN IN A GREY SUIT · ANSWER BY DAY {offer.until}</span>
      <h3>{t.title}</h3>
      <p>{t.body}</p>
      <div className={styles.row}>
        <button type="button" className={styles.go} onClick={() => act("origin:offer:accept")}>Accept: I'll take the procedure</button>
        {!offer.asked && <button type="button" className={styles.go} onClick={() => act("origin:offer:ask")}>Ask what it does</button>}
        <button type="button" className={styles.go} onClick={() => act("origin:offer:decline")}>Decline</button>
      </div>
    </section>
  );
}
