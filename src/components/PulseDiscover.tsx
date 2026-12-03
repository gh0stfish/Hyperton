import { useMemo, useRef, useState } from "react";
import { Heart, X, Info, ChevronDown } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import { SLIDER_IDS, SLIDERS } from "../helpers/pulseData";
import { DAILY_SWIPES, EXTRA_IDS, EXTRA_LABELS, INTENT_INFO, compatibility, hobbyById, peekDeck, summarizePersonality, swipesLeft } from "../helpers/pulseDating";
import { swipePulseDeck } from "../helpers/pulseSocial";
import { PULSE_SYSTEM_NAME } from "../helpers/pulseBrand";
import type { DatingNpc } from "../helpers/pulseDating";
import { PiMascot } from "./PulseBrand";
import { AdventurerPortrait } from "./AdventurerPortrait";
import styles from "./PulseDiscover.module.css";
import { Glyph } from "./Glyph";

interface Props {
  state: GameState;
  hypeUpdate: (fn: (s: GameState) => GameState) => void;
}

const THRESHOLD = 90;
const pretty = (id: string) => id.replace(/_/g, " ");

function Details({ npc, state }: { npc: DatingNpc; state: GameState }) {
  const profile = state.pulseDating!.profile!;
  const compat = compatibility(profile, npc);
  const summary = summarizePersonality(npc.pulse.personality, npc.extras);
  return (
    <div className={styles.details}>
      <div className={styles.compatRow}>
        <div className={styles.compatBox}><strong>{compat.percent}%</strong><span>{PULSE_SYSTEM_NAME} compatibility</span></div>
        <ul>
          <li>Personality <b>{Math.round(compat.personality * 100)}</b></li>
          <li>Interests <b>{Math.round(compat.hobbies * 100)}</b></li>
          <li>Intentions <b>{Math.round(compat.intent * 100)}</b></li>
        </ul>
      </div>
      <p className={styles.note}>{compat.note}</p>
      <h4>{summary.archetype}</h4>
      <p className={styles.headline}>{summary.headline}</p>
      <div className={styles.tags}>{npc.pulse.traits.map((t) => <span key={t}>{pretty(t)}</span>)}</div>
      {summary.strengths.map((s) => <p key={s} className={styles.line}><Glyph e="🟢" /> {s}</p>)}
      {summary.watchouts.map((s) => <p key={s} className={styles.line}><Glyph e="🟡" /> {s}</p>)}
      <div className={styles.bars}>
        {SLIDER_IDS.map((id) => <Bar key={id} low={SLIDERS[id].low} high={SLIDERS[id].high} v={npc.pulse.personality[id]} />)}
        {EXTRA_IDS.map((id) => <Bar key={id} low={EXTRA_LABELS[id].low} high={EXTRA_LABELS[id].high} v={npc.extras[id]} />)}
      </div>
    </div>
  );
}

function Bar({ low, high, v }: { low: string; high: string; v: number }) {
  return (
    <div className={styles.bar}>
      <div><span>{low}</span><span>{high}</span></div>
      <div className={styles.track}><i style={{ left: `${v}%` }} /></div>
    </div>
  );
}

function Card({ npc, state, interactive, dx, leaving, open, onOpen }: { npc: DatingNpc; state: GameState; interactive: boolean; dx: number; leaving: 0 | 1 | -1; open: boolean; onOpen: () => void }) {
  const profile = state.pulseDating!.profile!;
  const compat = useMemo(() => compatibility(profile, npc), [profile, npc]);
  const summary = useMemo(() => summarizePersonality(npc.pulse.personality, npc.extras), [npc]);
  const x = leaving ? leaving * 520 : dx;
  const shown = interactive ? { transform: `translateX(${x}px) rotate(${x / 18}deg)`, transition: leaving ? "transform 0.22s ease-in" : dx === 0 ? "transform 0.2s" : "none" } : { transform: "scale(0.95) translateY(10px)" };
  const like = Math.min(1, Math.max(0, x / THRESHOLD)), nope = Math.min(1, Math.max(0, -x / THRESHOLD));
  return (
    <article className={styles.card} style={shown} aria-label={`${npc.name}, ${npc.age}`}>
      {open ? (
        <div className={styles.scrollCard}>
          <button className={styles.closeInfo} onClick={onOpen}><ChevronDown size={16} /> Back to photo</button>
          <h3 className={styles.name}>{npc.name}, {npc.age}</h3>
          <p className={styles.bio}>{npc.bio}</p>
          <Details npc={npc} state={state} />
        </div>
      ) : (
        <>
          <div className={styles.photo}>
            <AdventurerPortrait name={npc.name} kind={npc.kind} avatar={npc.avatar} size={118} />
            <span className={styles.badge} aria-label={`${compat.percent} percent ${PULSE_SYSTEM_NAME} compatibility`}><strong>{compat.percent}%</strong><small>match</small></span>
            <span className={styles.stampLike} style={{ opacity: like }}>LIKE</span>
            <span className={styles.stampNope} style={{ opacity: nope }}>NOPE</span>
          </div>
          <div className={styles.info}>
            <h3 className={styles.name}>{npc.name}, {npc.age}</h3>
            <span className={styles.intent}>{INTENT_INFO[npc.intent].emoji} {INTENT_INFO[npc.intent].label}</span>
            <p className={styles.bio}>{npc.bio}</p>
            <div className={styles.tags}>{npc.hobbies.map((h) => <span key={h} className={profile.hobbies.includes(h) ? styles.shared : ""}>{hobbyById(h)?.emoji} {hobbyById(h)?.label}</span>)}</div>
            <p className={styles.headline}><Glyph e="🧠" /> {summary.archetype}: {summary.headline.toLowerCase()}</p>
          </div>
        </>
      )}
    </article>
  );
}

export function PulseDiscover({ state, hypeUpdate }: Props) {
  const dating = state.pulseDating!;
  const profile = dating.profile!;
  const left = swipesLeft(dating, state.day);
  const deck = useMemo(() => peekDeck(dating, profile.interestedIn, 2), [dating, profile.interestedIn]);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const [open, setOpen] = useState(false);
  const start = useRef<number | null>(null);
  const busy = useRef(false);

  const top = deck[0], next = deck[1];

  const commit = (dir: "like" | "pass") => {
    if (busy.current || left <= 0 || !top) return;
    busy.current = true;
    setOpen(false);
    setLeaving(dir === "like" ? 1 : -1);
    window.setTimeout(() => {
      hypeUpdate((prev) => swipePulseDeck(prev, dir));
      setLeaving(0);
      setDx(0);
      busy.current = false;
    }, 220);
  };

  const onDown = (e: React.PointerEvent) => {
    if (open || busy.current || left <= 0) return;
    start.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => { if (start.current !== null) setDx(e.clientX - start.current); };
  const onUp = () => {
    if (start.current === null) return;
    start.current = null;
    if (dx > THRESHOLD) commit("like");
    else if (dx < -THRESHOLD) commit("pass");
    else setDx(0);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") commit("like");
    else if (e.key === "ArrowLeft") commit("pass");
  };

  return (
    <div className={styles.wrap}>
      {top && left > 0 ? (
        <>
          <div className={styles.stack}>
            {next && <Card key={next.id} npc={next} state={state} interactive={false} dx={0} leaving={0} open={false} onOpen={() => {}} />}
            <div className={styles.top} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey} tabIndex={0}>
              <Card key={top.id} npc={top} state={state} interactive dx={dx} leaving={leaving} open={open} onOpen={() => setOpen(!open)} />
            </div>
          </div>
          <div className={styles.actions}>
            <button className={styles.pass} onClick={() => commit("pass")} aria-label="Pass"><X size={26} /></button>
            <button className={styles.infoBtn} onClick={() => setOpen(!open)} aria-label={open ? "Close profile details" : "Open profile details"}><Info size={20} /></button>
            <button className={styles.like} onClick={() => commit("like")} aria-label="Like"><Heart size={26} fill="currentColor" /></button>
          </div>
        </>
      ) : (
        <div className={styles.empty}>
          <PiMascot size={84} mood={left <= 0 ? "smug" : "alarmed"} />
          {left <= 0 ? (
            <>
              <h3>That's your {DAILY_SWIPES} for day {state.day}.</h3>
              <p><strong>P.I.</strong> Quality over quantity. Come back tomorrow, when new people have joined. You liked {dating.liked.length} so far.</p>
            </>
          ) : (
            <>
              <h3>Nobody new matches your filters.</h3>
              <p><strong>P.I.</strong> Try changing who you want to see in your profile.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
