import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, PhoneCall, PhoneIncoming, PhoneMissed, PhoneOff, PhoneOutgoing, Star } from "lucide-react";
import { buildContacts } from "../helpers/relationships";
import type { ContactRef } from "../helpers/relationships";
import type { GameState } from "../helpers/gameEngine";
import { formatGameTime } from "../helpers/gameEngine";
import { nowOf } from "../helpers/hypeMessaging";
import { STANCE_INFO, personInsight, targetFromKey } from "../helpers/pulseTalk";
import type { CallLogEntry } from "../helpers/pulseTalk";
import { ContactPortrait } from "./NpcViews";
import { TalkTranscript, TopicPicker, contactKind, contactTarget } from "./TalkView";
import styles from "./CallsApp.module.css";

type Tab = "favourites" | "recents" | "contacts";

interface CallsAppProps {
  state: GameState;
  act: (id: string) => void;
  onHome: () => void;
  /** Contact key to start dialling as soon as the app opens (from a profile's "Call" button). */
  dialKey?: string | null;
}

function allContacts(s: GameState): ContactRef[] {
  const c = buildContacts(s);
  return [...c.family, ...c.friends, ...c.work, ...c.locals];
}

function whenLabel(s: GameState, at: number): string {
  const now = nowOf(s);
  const dayDiff = Math.floor(now / 24) - Math.floor(at / 24);
  const hour = ((at % 24) + 24) % 24;
  const time = formatGameTime(hour, s.timeFormat);
  return dayDiff <= 0 ? time : dayDiff === 1 ? `Yesterday ${time}` : `${dayDiff} days ago`;
}

const RESULT: Record<CallLogEntry["result"], string> = { answered: "", missed: "Missed", declined: "Declined", voicemail: "Voicemail" };

/**
 * The Phone app. Unlike Friends & Family (where you meet people in person), this is about calls: favourites,
 * recent calls, everyone in your contacts (family far away, coworkers, your guide), a ringing screen, and the
 * live call itself, where PULSE decides whether they pick up, how they sound, and how each topic lands.
 */
export function CallsApp({ state, act, onHome, dialKey }: CallsAppProps) {
  const [tab, setTab] = useState<Tab>(state.talk?.favourites.length ? "favourites" : "recents");
  const [dialing, setDialing] = useState<string | null>(dialKey ?? null);
  const contacts = useMemo(() => allContacts(state), [state]);
  const byKey = useMemo(() => new Map(contacts.map((c) => [c.key, c])), [contacts]);
  const active = state.talk?.active?.mode === "call" ? state.talk.active : null;
  const favourites = (state.talk?.favourites ?? []).map((k) => byKey.get(k)).filter((c): c is ContactRef => !!c);
  const recents = [...(state.talk?.calls ?? [])].reverse().slice(0, 25);

  // The ringing screen plays for a moment, then PULSE decides whether they pick up.
  useEffect(() => {
    if (!dialing) return;
    const c = byKey.get(dialing);
    if (!c) { setDialing(null); return; }
    const timer = window.setTimeout(() => {
      act(`call:dial:${contactKind(c)}:${c.name}`);
      setDialing(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [dialing]); // eslint-disable-line react-hooks/exhaustive-deps

  const call = (c: ContactRef) => { if (!active) setDialing(c.key); };
  const toggleFav = (c: ContactRef) => act(`call:fav:${contactKind(c)}:${c.name}`);

  if (active) {
    const c = byKey.get(active.key);
    const target = targetFromKey(state, active.key);
    const minutes = active.topics.length * 30;
    return (
      <div className={`${styles.app} ${styles.onCall}`}>
        <div className={styles.callHead}>
          {c && <ContactPortrait contact={c} size={92} expression={active.expr} />}
          <h3>{active.display}</h3>
          <span className={styles.callTimer}>{active.dir === "in" ? "Incoming call" : "On call"} · {minutes ? `${minutes} min` : "just now"}</span>
        </div>
        <TalkTranscript lines={active.lines} them={active.display} compact />
        {target && <div className={styles.callTopics}><TopicPicker state={state} target={target} onPick={(id) => act(`call:say:${id}`)} disabled={state.energy < 1} /></div>}
        <button type="button" className={styles.hangup} onClick={() => act("call:hangup")} aria-label="Hang up">
          <PhoneOff size={22} />
        </button>
      </div>
    );
  }

  if (dialing) {
    const c = byKey.get(dialing);
    return (
      <div className={`${styles.app} ${styles.onCall}`}>
        <div className={styles.callHead}>
          {c && <div className={styles.rings}><ContactPortrait contact={c} size={110} /></div>}
          <h3>{c?.display ?? "Calling"}</h3>
          <span className={styles.callTimer}>Ringing…</span>
        </div>
        <div className={styles.spacer} />
        <button type="button" className={styles.hangup} onClick={() => setDialing(null)} aria-label="Cancel call">
          <PhoneOff size={22} />
        </button>
      </div>
    );
  }

  const row = (c: ContactRef) => {
    const t = contactTarget(state, c);
    const stance = t && (t.register === "coworker" || t.register === "boss") ? personInsight(state, t).stance : null;
    const fav = state.talk?.favourites.includes(c.key);
    return (
      <li key={c.key} className={styles.row}>
        <ContactPortrait contact={c} size={44} />
        <span className={styles.rowText}>
          <b>{c.display}</b>
          <small>{c.relation}{c.distant ? " · far away" : ""}{stance ? ` · ${STANCE_INFO[stance].label.toLowerCase()}` : ""}</small>
        </span>
        <button type="button" className={`${styles.star} ${fav ? styles.starOn : ""}`} onClick={() => toggleFav(c)} aria-label={fav ? `Remove ${c.display} from favourites` : `Add ${c.display} to favourites`} aria-pressed={!!fav}>
          <Star size={16} fill={fav ? "currentColor" : "none"} />
        </button>
        <button type="button" className={styles.dial} onClick={() => call(c)} aria-label={`Call ${c.display}`}>
          <PhoneCall size={16} />
        </button>
      </li>
    );
  };

  const groups = buildContacts(state);
  return (
    <div className={styles.app}>
      <header className={styles.bar}>
        <button type="button" className={styles.back} onClick={onHome}><ChevronLeft size={18} /> Home</button>
        <h3>Phone</h3>
        <span />
      </header>
      <div className={styles.tabs} role="tablist">
        {(["favourites", "recents", "contacts"] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? styles.tabOn : ""} onClick={() => setTab(t)}>
            {t === "favourites" ? "Favourites" : t === "recents" ? "Recents" : "Contacts"}
          </button>
        ))}
      </div>
      <div className={styles.body}>
        {tab === "favourites" && (
          favourites.length ? (
            <div className={styles.favGrid}>
              {favourites.map((c) => (
                <button key={c.key} type="button" className={styles.fav} onClick={() => call(c)}>
                  <ContactPortrait contact={c} size={72} />
                  <b>{c.display}</b>
                  <small>{c.relation}</small>
                </button>
              ))}
            </div>
          ) : <p className={styles.empty}>Star someone in Contacts to keep them here for quick calls.</p>
        )}
        {tab === "recents" && (
          recents.length ? (
            <ul className={styles.list}>
              {recents.map((r, i) => {
                const c = byKey.get(r.key);
                const Icon = r.result === "missed" ? PhoneMissed : r.dir === "in" ? PhoneIncoming : PhoneOutgoing;
                return (
                  <li key={`${r.key}-${r.at}-${i}`} className={styles.row}>
                    <Icon size={16} className={r.result === "answered" ? styles.ok : styles.bad} />
                    <span className={styles.rowText}>
                      <b className={r.result === "missed" ? styles.badText : ""}>{r.display}</b>
                      <small>{whenLabel(state, r.at)}{r.result === "answered" ? ` · ${r.minutes} min` : ` · ${RESULT[r.result]}`}</small>
                    </span>
                    {c && <button type="button" className={styles.dial} onClick={() => call(c)} aria-label={`Call ${r.display} back`}><PhoneCall size={16} /></button>}
                  </li>
                );
              })}
            </ul>
          ) : <p className={styles.empty}>No calls yet. Ring someone: family far away love hearing from you, and coworkers each have their own way of handling a call.</p>
        )}
        {tab === "contacts" && (
          <>
            {groups.family.length > 0 && <><h4 className={styles.section}>FAMILY</h4><ul className={styles.list}>{groups.family.map(row)}</ul></>}
            {groups.friends.length > 0 && <><h4 className={styles.section}>FRIENDS</h4><ul className={styles.list}>{groups.friends.map(row)}</ul></>}
            {groups.work.length > 0 && <><h4 className={styles.section}>WORK</h4><ul className={styles.list}>{groups.work.map(row)}</ul></>}
            {groups.locals.length > 0 && <><h4 className={styles.section}>AROUND TOWN</h4><ul className={styles.list}>{groups.locals.map(row)}</ul></>}
          </>
        )}
      </div>
    </div>
  );
}
