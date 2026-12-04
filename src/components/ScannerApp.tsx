import { ChevronLeft, Flame, Radio, ShieldAlert, Skull, Star } from "lucide-react";
import { MAX_MISSIONS_PER_DAY, canPatrol, heroLevel, isNight, missionDef, scannerCalls } from "../helpers/missions";
import type { GameState } from "../helpers/gameEngine";
import { placeName } from "../helpers/gameEngine";
import { heatLabel, heatOf, isVillain } from "../helpers/villainPath";
import { Glyph } from "./Glyph";
import styles from "./ScannerApp.module.css";

interface Props {
  state: GameState;
  /** Answer a call: the phone closes and the mission card opens. */
  respond: (callId: string) => void;
  onHome: () => void;
}

/** The police scanner: what's being called in across Hyperton right now. Heroes can answer; everyone can listen. */
export function ScannerApp({ state, respond, onHome }: Props) {
  const calls = scannerCalls(state);
  const h = state.hero;
  const powered = canPatrol(state);
  const level = heroLevel(state);
  const patrol = h?.patrol;
  const today = patrol?.today.day === state.day ? patrol.today.count : 0;
  const onCall = !!patrol?.mission && !patrol.mission.done;
  const night = isNight(state.hour);
  const villain = isVillain(state);
  const heat = heatOf(state);
  const heatInfo = heatLabel(heat);
  return (
    <div className={`${styles.app} ${villain ? styles.villain : ""}`}>
      <header className={styles.bar}>
        <button type="button" className={styles.back} onClick={onHome}><ChevronLeft size={18} /> Home</button>
        <h3>{villain ? <><Skull size={14} /> Underworld</> : <><Radio size={14} /> Scanner</>}</h3>
        <span className={styles.live}>LIVE</span>
      </header>
      <div className={styles.status}>
        {powered ? (
          <>
            {villain && <span className={styles.heat}><Flame size={13} /> HEAT <b>{heat}</b> · {heatInfo.label}<i className={styles.heatBar}><i style={{ width: `${heat}%` }} /></i></span>}
            <span>{villain ? <>Working as <b>{h!.persona!.name}</b></> : h?.persona ? <>Responding as <b>{h.persona.name}</b></> : <><ShieldAlert size={13} /> No mask: people will see your face</>}</span>
            <span>{today}/{MAX_MISSIONS_PER_DAY} {villain ? "jobs" : "calls"} today · {patrol?.done ?? 0} {villain ? "pulled" : "answered"}{villain ? "" : ` · ${patrol?.saves ?? 0} saves`}</span>
          </>
        ) : (
          <span>Listening in. Leave it to Sentinel and the police, unless you've got something they don't: a power, combat gear, or serious training.</span>
        )}
      </div>
      <div className={styles.body}>
        <p className={styles.band}>{villain ? (night ? "NIGHT · the city sleeps, you don't" : "DAY · crowds make good cover") : night ? "NIGHT SHIFT · the city is busy" : "DAY SHIFT · quieter streets"} · new {villain ? "tips" : "calls"} every 3 hours</p>
        {calls.length === 0 && <p className={styles.empty}>{villain ? "No tips right now. Even crime takes a break." : "Static. Nothing on the scanner right now. Check back in a bit."}</p>}
        {calls.map((c) => {
          const def = missionDef(c.missionId)!;
          const locked = powered && def.minLevel > level + 1 && !c.id.includes("-pw-") ? `${state.powers ? "Power" : "Street"} level ${def.minLevel - 1}+` : null;
          return (
            <article key={c.id} className={styles.call}>
              <span className={styles.icon}><Glyph e={def.icon} size={20} /></span>
              <div className={styles.text}>
                <span className={styles.code}>{placeName(c.place).toUpperCase()} · {"★".repeat(def.danger)}{"☆".repeat(5 - def.danger)}</span>
                <strong>{c.id.includes("-pw-") ? "POWER WATCH ASSIGNMENT · " : ""}{def.title}</strong>
                <small>{def.dispatch}</small>
              </div>
              {powered && (
                <button type="button" className={styles.respond} disabled={!!locked || onCall || today >= MAX_MISSIONS_PER_DAY || state.energy < 20 || (h?.strain ?? 0) >= 85} onClick={() => respond(c.id)} title={locked ?? undefined}>
                  {locked ?? (villain ? "Pull the job" : "Respond")}
                </button>
              )}
            </article>
          );
        })}
        {powered && (state.energy < 20 || (h?.strain ?? 0) >= 85) && <p className={styles.warn}><Star size={12} /> {state.energy < 20 ? "You need at least 20 energy to answer a call." : "Your power is too strained to risk a call."}</p>}
      </div>
    </div>
  );
}
