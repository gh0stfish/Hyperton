import { Button } from "./Button";
import { AdventurerPortrait } from "./AdventurerPortrait";
import { LeadtoolAvatar } from "./LeadtoolAvatar";
import { contactActionId, describeContact, interactionOptions, relationshipScore, relationshipStatus } from "../helpers/relationships";
import type { ContactRef, InteractionOption } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import styles from "./NpcViews.module.css";
import { Glyph } from "./Glyph";

/** Portrait for any NPC: Leadtool has his own drawn avatar, everyone else gets their saved Adventurer portrait. */
export function ContactPortrait({ contact, size }: { contact: ContactRef; size: number }) {
  if (contact.special === "leadtool") return <LeadtoolAvatar size={size} />;
  return <AdventurerPortrait name={contact.display} kind={contact.kind} avatar={contact.avatar} size={size} />;
}

export function LevelMeter({ score, tone }: { score: number; tone: "bad" | "neutral" | "good" }) {
  return (
    <div className={styles.level}>
      <div className={styles.meter} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label="Relationship level">
        <i className={styles[tone]} style={{ width: `${score}%` }} />
      </div>
      <strong>{score}%</strong>
    </div>
  );
}

/** A list row: portrait, name, relationship level (%) and status. Tapping it opens the profile page. */
export function ContactCard({ state, contact, onSelect }: { state: GameState; contact: ContactRef; onSelect: (c: ContactRef) => void }) {
  const score = relationshipScore(state, contact);
  const status = relationshipStatus(score, contact.family);
  return (
    <li>
      <button className={styles.entry} onClick={() => onSelect(contact)} aria-label={`${contact.display}, ${contact.relation}. Relationship ${score} percent, ${status.label}. Open profile`}>
        <ContactPortrait contact={contact} size={60} />
        <span className={styles.entryBody}>
          <span className={styles.nameRow}>
            <strong>{contact.display}</strong>
            <small>{contact.relation}</small>
          </span>
          <LevelMeter score={score} tone={status.tone} />
          <span className={`${styles.pill} ${styles[status.tone]}`}>{status.label}</span>
        </span>
        <span className={styles.chevron} aria-hidden="true">›</span>
      </button>
    </li>
  );
}

export function ContactList({ state, contacts, onSelect }: { state: GameState; contacts: ContactRef[]; onSelect: (c: ContactRef) => void }) {
  return (
    <ul className={styles.list}>
      {contacts.map((c) => (
        <ContactCard key={c.key} state={state} contact={c} onSelect={onSelect} />
      ))}
    </ul>
  );
}

const GROUP_LABEL: Record<ContactRef["group"], string> = { family: "FAMILY", friend: "FRIEND", work: "WORK", local: "LOCAL" };

/** The person's own page: hero, a written description, then their interactions underneath. */
export function ContactProfile({ state, contact, act, onBack, backLabel }: { state: GameState; contact: ContactRef; act: (id: string) => void; onBack: () => void; backLabel: string }) {
  const score = relationshipScore(state, contact);
  const status = relationshipStatus(score, contact.family);
  const { positive, negative } = interactionOptions(state, contact);
  const group = (items: InteractionOption[]) => (
    <div className={styles.actions}>
      {items.map((item) => (
        <Button key={item.id} variant="secondary" className={styles.action} disabled={!!item.why} onClick={() => act(contactActionId(contact, item.id))}>
          <span className={styles.actionTop}><span aria-hidden="true"><Glyph e={item.emoji} /></span> {item.label}</span>
          <small>{item.why || item.cost}</small>
        </Button>
      ))}
    </div>
  );

  return (
    <div className={styles.profile}>
      <Button size="sm" variant="ghost" className={styles.back} onClick={onBack}><Glyph e="←" /> {backLabel}</Button>

      <section className={styles.hero}>
        <ContactPortrait contact={contact} size={104} />
        <div className={styles.heroText}>
          <span className={styles.kicker}>{GROUP_LABEL[contact.group]} · {contact.relation.toUpperCase()}</span>
          <h2>{contact.display}</h2>
          <span className={`${styles.pill} ${styles[status.tone]}`}>{status.label}</span>
          <LevelMeter score={score} tone={status.tone} />
        </div>
      </section>

      <section className={styles.about}>
        <h3>ABOUT</h3>
        <p>{describeContact(state, contact, score)}</p>
        <dl className={styles.facts}>
          <div><dt>RELATIONSHIP</dt><dd>{score}%</dd></div>
          <div><dt>STATUS</dt><dd>{status.label}</dd></div>
          <div><dt>{contact.group === "family" ? "DETAILS" : contact.group === "friend" ? "MET" : "WHO"}</dt><dd>{contact.detail || "Family"}</dd></div>
        </dl>
      </section>

      <section className={styles.interactions}>
        <h3>INTERACTIONS</h3>
        <p className={styles.hint}>Opening this page is free. Nothing happens until you choose something.</p>
        <h4>Positive</h4>
        {group(positive)}
        <h4>Negative</h4>
        {group(negative)}
      </section>
    </div>
  );
}
