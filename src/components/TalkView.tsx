import { useEffect, useRef } from "react";
import { Lock, PhoneCall } from "lucide-react";
import { Glyph, IconText } from "./Glyph";
import { followupsFor, resolveTarget, topicsFor } from "../helpers/pulseTalk";
import type { TalkLine, TalkTarget } from "../helpers/pulseTalk";
import type { ContactRef } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import styles from "./TalkView.module.css";

/** The `kind` part of engine action ids (`talk:<topic>:<kind>:<name>`) for a contact. */
export const contactKind = (c: ContactRef) => (c.group === "family" ? "family" : c.group === "friend" ? "friend" : c.group === "work" ? "workplace" : "local");
export const contactTarget = (s: GameState, c: ContactRef): TalkTarget | null => resolveTarget(s, contactKind(c), c.name);

/** Comic speech bubbles: them on the left, you on the right, results as little caption boxes. */
export function TalkTranscript({ lines, them, compact }: { lines: TalkLine[]; them: string; compact?: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [lines.length]);
  return (
    <div className={`${styles.transcript} ${compact ? styles.compact : ""}`} aria-live="polite">
      {lines.map((l, i) =>
        l.from === "note" ? (
          <p key={i} className={styles.note}>{l.text}</p>
        ) : (
          <div key={i} className={`${styles.bubble} ${l.from === "me" ? styles.me : styles.them}`}>
            <span className={styles.who}>{l.from === "me" ? "YOU" : them.toUpperCase()}</span>
            <IconText text={l.text} />
          </div>
        ),
      )}
      <div ref={end} />
    </div>
  );
}

interface TopicPickerProps {
  state: GameState;
  target: TalkTarget;
  onPick: (topicId: string) => void;
  disabled?: boolean;
}

/** Conversation topics as comic "thought" chips. Locked ones say why. */
export function TopicPicker({ state, target, onPick, disabled }: TopicPickerProps) {
  const topics = topicsFor(state, target);
  const fu = followupsFor(state, target);
  return (
    <>
    {fu?.question && (
      <div className={styles.followups} role="group" aria-label="Answer them">
        <span className={styles.fuLabel}>They asked you something</span>
        {fu.question.answers.map((a) => (
          <button key={a.id} type="button" className={`${styles.fu} ${styles.answer}`} disabled={disabled} onClick={() => onPick(`fu.answer.${a.id}`)}>
            <IconText text={a.label} />
          </button>
        ))}
      </div>
    )}
    {fu && fu.moves.length > 0 && (
      <div className={styles.followups} role="group" aria-label="Keep the conversation going">
        <span className={styles.fuLabel}>Keep it going</span>
        {fu.moves.map((m) => (
          <button key={m.id} type="button" className={styles.fu} disabled={disabled} onClick={() => onPick(m.id)}>
            <Glyph e={m.icon} /> {m.label}
          </button>
        ))}
      </div>
    )}
    {fu && <span className={styles.fuLabel}>Or change the subject</span>}
    <div className={styles.topics} role="group" aria-label="Conversation topics">
      {topics.map((t) => (
        <button key={t.id} type="button" className={`${styles.topic} ${t.hint ? styles.topicWarn : ""}`} disabled={disabled || !!t.why} onClick={() => onPick(t.id)} title={t.why || t.hint || t.label}>
          <span className={styles.topicIcon}>{t.why ? <Lock size={14} /> : <Glyph e={t.icon} />}</span>
          <span className={styles.topicText}>
            <b>{t.label}</b>
            {(t.why || t.hint) && <small>{t.why || t.hint}</small>}
          </span>
        </button>
      ))}
    </div>
    </>
  );
}

interface TalkPanelProps {
  state: GameState;
  contact: ContactRef;
  act: (id: string) => void;
  onCall?: (c: ContactRef) => void;
}

/** In-person conversation on a person's profile page. Calls are offered when you can't talk face to face. */
export function TalkPanel({ state, contact, act, onCall }: TalkPanelProps) {
  const target = contactTarget(state, contact);
  if (!target) return null;
  const active = state.talk?.active;
  const live = active && active.mode === "person" && active.key === target.key && active.place === state.location ? active : null;
  const onCallNow = active?.mode === "call";
  const kind = contactKind(contact);
  const blocked = target.distant
    ? `${contact.display} lives outside Hyperton, so you can only talk on the phone.`
    : contact.group === "local" && target.local?.place && state.location !== target.local.place
      ? `${contact.display} is somewhere else right now.`
      : null;
  return (
    <div className={styles.panel}>
      {live ? (
        <TalkTranscript lines={live.lines} them={contact.display} />
      ) : (
        <p className={styles.prompt}>{blocked ?? (contact.group === "work" ? "Pick something to talk about. Coworkers answer according to their P.U.L.S.E: some open up, some keep it strictly professional." : "Pick something to talk about. Each topic takes about an hour, and how it lands depends on their P.U.L.S.E personality and mood.")}</p>
      )}
      {!blocked && <TopicPicker state={state} target={target} disabled={onCallNow} onPick={(id) => act(`talk:${id}:${kind}:${contact.name}`)} />}
      <div className={styles.panelActions}>
        {onCall && (
          <button type="button" className={styles.callBtn} onClick={() => onCall(contact)} disabled={onCallNow}>
            <PhoneCall size={15} /> Call {contact.display}
          </button>
        )}
        {live && (
          <button type="button" className={styles.leaveBtn} onClick={() => act(`talk:leave:${kind}:${contact.name}`)}>
            Say goodbye
          </button>
        )}
      </div>
    </div>
  );
}
