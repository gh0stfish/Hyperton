import { CalendarCheck, CalendarX, Gift, HeartHandshake, Home, MessageCircleHeart, Wind } from "lucide-react";
import { activeFights, canMoveIn, fightWith, livingWithOf, memoriesOf, openInvites, partnerOf } from "../helpers/bonds";
import { decayInfo, describeDecay } from "../helpers/relationshipDecay";
import { talkProfile } from "../helpers/pulseTalk";
import { placeName } from "../helpers/gameEngine";
import type { GameState } from "../helpers/gameEngine";
import type { ContactRef } from "../helpers/relationships";
import { formatDateShort } from "../helpers/hypertonCalendar";
import { PlanHangout } from "./PlanHangout";
import { planTargets } from "../helpers/bonds";
import styles from "./BondsPanels.module.css";

const at = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

function FightCard({ state, act, fight }: { state: GameState; act: (id: string) => void; fight: ReturnType<typeof activeFights>[number] }) {
  return (
    <div className={styles.fight}>
      <strong>{fight.display} is upset with you</strong>
      <small>{fight.reason} · since {formatDateShort(fight.day)}</small>
      <div className={styles.row}>
        <button type="button" disabled={fight.tried > 0} onClick={() => act(`bonds:apologise:${fight.id}`)}><MessageCircleHeart size={14} /> {fight.tried > 0 ? "Give it time" : "Apologise"}</button>
        <button type="button" disabled={state.money < 30} onClick={() => act(`bonds:gift:${fight.id}`)}><Gift size={14} /> Gift · $30</button>
        <button type="button" onClick={() => act(`bonds:space:${fight.id}`)}><Wind size={14} /> Give them space</button>
      </div>
    </div>
  );
}

/** Top of the People page: invitations waiting for an answer and arguments to settle. */
export function InvitesAndFights({ state, act }: { state: GameState; act: (id: string) => void }) {
  const invites = openInvites(state);
  const fights = activeFights(state);
  if (!invites.length && !fights.length) return null;
  return (
    <section className={styles.panel}>
      {fights.map((f) => <FightCard key={f.id} state={state} act={act} fight={f} />)}
      {invites.map((i) => (
        <div key={i.id} className={styles.invite}>
          <strong>{i.mine ? `You and ${i.display.split(" ")[0]}` : i.display}: {i.title}</strong>
          <small>{formatDateShort(i.day)} · {at(i.hour)}–{at(i.hour + 3)} · {placeName(i.place)}{i.cost ? ` · about $${i.cost}` : ""}</small>
          {i.status === "pending" ? (
            <div className={styles.row}>
              <button type="button" className={styles.yes} onClick={() => act(`bonds:accept:${i.id}`)}><CalendarCheck size={14} /> I'll be there</button>
              <button type="button" onClick={() => act(`bonds:decline:${i.id}`)}><CalendarX size={14} /> Can't make it</button>
            </div>
          ) : <span className={styles.going}>{i.mine ? "Your plan. Be there on time." : "You're going. Don't forget."}</span>}
        </div>
      ))}
    </section>
  );
}

/** On a contact's profile: how the bond is holding up, any argument, and the memories you share. */
export function ContactBonds({ state, contact, act }: { state: GameState; contact: ContactRef; act: (id: string) => void }) {
  if (contact.special) return null;
  const fight = fightWith(state, contact.key);
  const memories = memoriesOf(state, contact.key);
  let decay = "";
  try { decay = describeDecay(decayInfo(state, contact, talkProfile(state, contact.key))); } catch { /* Older saves. */ }
  return (
    <section className={styles.contact}>
      {fight && <FightCard state={state} act={act} fight={fight} />}
      {decay && <p className={styles.decay}>{decay}</p>}
      {planTargets(state).some((c) => c.key === contact.key) && <PlanHangout state={state} act={act} contactKey={contact.key} />}
      {memories.length > 0 && (
        <>
          <h3>MEMORIES</h3>
          <ul className={styles.memories}>
            {memories.map((m, i) => <li key={i}><b>{formatDateShort(m.day)}</b> {m.text}</li>)}
          </ul>
        </>
      )}
    </section>
  );
}

/** Housing page: living with your partner. */
export function HomeLifePanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const home = livingWithOf(state);
  const partner = partnerOf(state);
  if (!home && !partner) return null;
  const can = canMoveIn(state);
  return (
    <section className={styles.home}>
      <h3><Home size={14} /> LIVING TOGETHER</h3>
      {home ? (
        <>
          <p>You've lived with <b>{home.name}</b> since {formatDateShort(home.since)}. Household bills are split, and evenings are warmer.</p>
          <button type="button" onClick={() => act("bonds:moveout")}>Ask {home.name} to move out</button>
        </>
      ) : (
        <>
          <p>{can.ok ? `${partner!.name} already has a toothbrush at yours. Maybe it's time.` : can.why}</p>
          <button type="button" className={styles.yes} disabled={!can.ok} onClick={() => act("bonds:movein")}><HeartHandshake size={14} /> Ask {partner!.name} to move in</button>
        </>
      )}
    </section>
  );
}
