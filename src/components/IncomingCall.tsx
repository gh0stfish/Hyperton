import { Phone, PhoneOff } from "lucide-react";
import { buildContacts } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import { ContactPortrait } from "./NpcViews";
import styles from "./IncomingCall.module.css";

interface IncomingCallProps {
  state: GameState;
  onAnswer: () => void;
  onDecline: () => void;
}

/** Someone is calling you. A comic "RING RING" panel: answer to open the call, or decline (they'll remember). */
export function IncomingCall({ state, onAnswer, onDecline }: IncomingCallProps) {
  const inc = state.talk?.incoming;
  if (!inc) return null;
  const c = buildContacts(state);
  const contact = [...c.family, ...c.friends, ...c.work, ...c.locals].find((x) => x.key === inc.key);
  return (
    <div className={styles.wrap} role="alertdialog" aria-label={`${inc.display} is calling`}>
      <div className={styles.card}>
        <span className={styles.sfx} aria-hidden="true">RING RING!</span>
        <div className={styles.shake}>{contact && <ContactPortrait contact={contact} size={64} />}</div>
        <div className={styles.text}>
          <small>INCOMING CALL</small>
          <strong>{inc.display}</strong>
          <span>{contact?.relation ?? "Contact"}</span>
        </div>
        <div className={styles.buttons}>
          <button type="button" className={styles.decline} onClick={onDecline} aria-label="Decline call"><PhoneOff size={20} /></button>
          <button type="button" className={styles.answer} onClick={onAnswer} aria-label="Answer call"><Phone size={20} /></button>
        </div>
      </div>
    </div>
  );
}
