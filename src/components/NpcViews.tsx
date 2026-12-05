import { Button } from "./Button";
import { RomancePanel } from "./RomancePanel";
import { AdventurerPortrait } from "./AdventurerPortrait";
import { LeadtoolAvatar } from "./LeadtoolAvatar";
import { contactActionId, describeContact, interactionOptions, relationshipScore, relationshipStatus } from "../helpers/relationships";
import type { ContactRef, InteractionOption } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import { personInsight, STANCE_INFO } from "../helpers/pulseTalk";
import { lifeEventsFor, whereabouts } from "../helpers/npcLife";
import { placeName } from "../helpers/gameEngine";
import { getJob } from "../helpers/jobsData";
import type { Expression, LeadtoolMood } from "../helpers/comicAvatar";
import styles from "./NpcViews.module.css";
import { Glyph } from "./Glyph";
import { TalkPanel, contactTarget } from "./TalkView";
import { ContactBonds } from "./BondsPanels";

/** Portrait for any NPC: Leadtool has his own drawn avatar, everyone else gets their saved Adventurer portrait. */
export function ContactPortrait({ contact, size, expression }: { contact: ContactRef; size: number; expression?: Expression }) {
  if (contact.special === "leadtool") return <LeadtoolAvatar size={size} mood={leadtoolMood(expression)} />;
  return <AdventurerPortrait name={contact.display} kind={contact.kind} avatar={contact.avatar} size={size} expression={expression} age={contact.ageYears} />;
}

const leadtoolMood = (e?: Expression): LeadtoolMood =>
  e === "angry" ? "angry" : e === "surprised" ? "surprised" : e === "smirk" ? "smug" : e === "laugh" || e === "grin" ? "happy" : e === "smile" ? "wink" : "normal";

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

const TONE_LABEL: Record<string, string> = { warm: "Warm", shy: "Shy", sarcastic: "Sarcastic", blunt: "Blunt", playful: "Playful", formal: "Formal", lazy: "Laid-back", neutral: "Even" };

/** The person's own page: a mood-reactive portrait, what P.U.L.S.E lets you read about them, a live conversation, then things to do. */
export function ContactProfile({ state, contact, act, onBack, backLabel, onCall }: { state: GameState; contact: ContactRef; act: (id: string) => void; onBack: () => void; backLabel: string; onCall?: (c: ContactRef) => void }) {
  const score = relationshipScore(state, contact);
  const status = relationshipStatus(score, contact.family);
  const where = contact.special ? null : whereabouts(state, contact, state.employment && state.job ? getJob(state.job, state.lore).place : null);
  const news = lifeEventsFor(state, contact.key);
  const { positive, negative } = interactionOptions(state, contact);
  const target = contactTarget(state, contact);
  const insight = target ? personInsight(state, target) : null;
  const active = state.talk?.active;
  const talking = !!target && !!active && active.key === target.key && (active.mode === "call" || active.place === state.location);
  const face = talking ? active!.expr : insight?.expr;
  const relation = insight?.stance === "friendly" && contact.group === "work" && contact.relation === "Coworker" ? "Work friend" : contact.relation;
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
        <ContactPortrait contact={contact} size={112} expression={face} />
        <div className={styles.heroText}>
          <span className={styles.kicker}>{GROUP_LABEL[contact.group]} · {relation.toUpperCase()}</span>
          <h2>{contact.display}</h2>
          <span className={`${styles.pill} ${styles[status.tone]}`}>{status.label}</span>
          <LevelMeter score={score} tone={status.tone} />
          {insight && <span className={styles.moodLine}>Mood: <b>{insight.mood}</b></span>}
        </div>
      </section>

      <section className={styles.about}>
        <h3>ABOUT</h3>
        <p>{describeContact(state, contact, score)}</p>
        <dl className={styles.facts}>
          <div><dt>RELATIONSHIP</dt><dd>{score}%</dd></div>
          <div><dt>STATUS</dt><dd>{status.label}</dd></div>
          <div><dt>{contact.group === "family" ? "DETAILS" : contact.group === "friend" ? "MET" : "WHO"}</dt><dd>{contact.detail || "Family"}</dd></div>
          {where && <div><dt>RIGHT NOW</dt><dd>{where.label}{where.place ? ` · ${placeName(where.place)}` : ""}</dd></div>}
        </dl>
        <ContactBonds state={state} contact={contact} act={act} />
        <RomancePanel state={state} contact={contact} act={act} />
        {news.length > 0 && (
          <ul className={styles.lifeNews}>
            {news.map((n, i) => <li key={i}><b>Day {n.day}</b> {contact.display} {n.text}</li>)}
          </ul>
        )}
      </section>

      {insight && (
        <section className={styles.pulse}>
          <h3>P.U.L.S.E READ</h3>
          <div className={styles.pulseGrid}>
            <div><span>VOICE</span><b>{TONE_LABEL[insight.tone] ?? insight.tone}</b></div>
            {insight.stance && <div><span>AT WORK</span><b>{STANCE_INFO[insight.stance].label}</b></div>}
            <div className={styles.pulseWide}><span>ENJOYS</span><b>{insight.likes}</b></div>
            <div className={styles.pulseWide}>
              <span>TRAITS</span>
              <b>{insight.traits.length ? insight.traits.join(" · ") : "Unknown yet"}{insight.hiddenTraits > 0 && <em> · {insight.hiddenTraits} more to discover</em>}</b>
            </div>
          </div>
          {insight.stance && <p className={styles.hint}>{STANCE_INFO[insight.stance].blurb}</p>}
          {insight.sliders && (
            <div className={styles.sliders} aria-label="Personality, felt through your Empathy power">
              <span className={styles.sliderKicker}>FELT THROUGH YOUR EMPATHY</span>
              {insight.sliders.map((sl) => (
                <div key={sl.low} className={styles.slider}>
                  <small>{sl.low}</small>
                  <span className={styles.sliderTrack}><span style={{ left: `${sl.value}%` }} /></span>
                  <small>{sl.high}</small>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className={styles.interactions}>
        <h3>CONVERSATION</h3>
        <TalkPanel state={state} contact={contact} act={act} onCall={onCall} />
      </section>

      <section className={styles.interactions}>
        <h3>DO SOMETHING</h3>
        {group(positive.filter((o) => o.id !== "talk"))}
        {state.hero?.power && contact.group !== "local" && (
          state.hero.knows.includes(contact.key)
            ? <p className={styles.hint}>{contact.display} knows about your power{state.hero.persona ? ` and that you're ${state.hero.persona.name}` : ""}.</p>
            : <details className={styles.drama}>
                <summary>Your secret</summary>
                <p className={styles.hint}>Tell {contact.display} about your power{state.hero.persona ? ` and ${state.hero.persona.name}` : ""}? Once they know, they can't un-know it, but they'll stop wondering.</p>
                <button type="button" className={styles.secretBtn} onClick={() => act(`identity:tell:${contact.key}`)}>Tell {contact.display} the truth</button>
              </details>
        )}
        <details className={styles.drama}>
          <summary>Cause drama</summary>
          {group(negative)}
        </details>
      </section>
    </div>
  );
}
