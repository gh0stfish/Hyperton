import { useState } from "react";
import { Brain, Hand, MessageCircle, Sparkles } from "lucide-react";
import { beatGame } from "../helpers/minigames";
import type { MiniGameSpec } from "../helpers/minigames";
import { MiniGame } from "./MiniGame";
import { combatGear } from "../helpers/gear";
import type { LucideIcon } from "lucide-react";
import { missionDef, oddsLabel, optionOdds } from "../helpers/missions";
import type { Approach } from "../helpers/missions";
import type { GameState } from "../helpers/gameEngine";
import { placeName } from "../helpers/gameEngine";
import { POWERS } from "../helpers/heroSystem";
import { Glyph } from "./Glyph";
import { SuitPortrait } from "./SuitPortrait";
import styles from "./MissionCard.module.css";

const APPROACH: Record<Approach, { icon: LucideIcon; label: string }> = {
  power: { icon: Sparkles, label: "Power" },
  fight: { icon: Hand, label: "Fists" },
  talk: { icon: MessageCircle, label: "Words" },
  care: { icon: Brain, label: "Brains" },
};

/** A scanner call in progress: two comic beats, then the aftermath. */
export function MissionCard({ state, act }: { state: GameState; act: (id: string) => void }) {
  const m = state.hero?.patrol?.mission;
  const def = m ? missionDef(m.missionId) : undefined;
  const [game, setGame] = useState<{ spec: MiniGameSpec; action: string } | null>(null);
  if (!m || !def) return null;
  const beat = m.done ? null : def.beats[m.stage];
  const persona = state.hero?.persona;
  const power = state.hero?.power ? POWERS[state.hero.power] : null;
  return (
    <div className={styles.back}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-labelledby="mission-title">
        <div className={styles.caption}>{def.villain ? "THE JOB" : "SCANNER CALL"} · {placeName(m.place).toUpperCase()} · {"★".repeat(def.danger)}</div>
        <div className={styles.head}>
          {persona
            ? <SuitPortrait name={persona.name} appearance={state.appearance} seed={state.name} suit={persona.suit} villain={persona.alignment === "Villain"} size={64} />
            : <span className={styles.burst}><Glyph e={def.icon} size={30} color="#17203c" strokeWidth={2.2} /></span>}
          <h2 id="mission-title" className={styles.title}>{def.title}</h2>
        </div>
        <div className={styles.panels}>
          {m.log.map((l, i) => (
            <p key={i} className={`${styles.result} ${l.won ? styles.won : styles.lost}`}><span className={styles.sfx}>{l.won ? (i === 0 ? "POW!" : "WHAM!") : (i === 0 ? "OOF!" : "ARGH!")}</span>{l.text}</p>
          ))}
          {beat && <p className={styles.beat}>{beat.text}</p>}
          {m.done && <p className={styles.summary}>{m.summary}</p>}
        </div>
        {beat ? (
          <div className={styles.options}>
            {beat.options.map((o, i) => {
              const A = APPROACH[o.approach];
              const odds = optionOdds(state, def, beat, o);
              const tag = o.approach === "power" ? (power ? power.name : combatGear(state).length ? "Your gear" : "No power or gear") : A.label;
              return (
                <button key={i} type="button" className={styles.option} onClick={() => setGame({ spec: beatGame(state, beat.kind, odds, def.title, o.label), action: `patrol:act:${i}` })} disabled={state.energy < 8}>
                  <span className={styles.approach} title={tag}><A.icon size={16} /></span>
                  <span className={styles.optText}>
                    <strong>{o.label}</strong>
                    <small>{tag} · {oddsLabel(odds)} ({Math.round(odds * 100)}%)</small>
                  </span>
                </button>
              );
            })}
            <button type="button" className={styles.leave} onClick={() => act("patrol:end")}>Walk away</button>
          </div>
        ) : (
          <button type="button" className={styles.done} onClick={() => act("patrol:end")}>Back to your life</button>
        )}
      </section>
      {game && <MiniGame spec={game.spec} onCancel={() => setGame(null)} onDone={(score) => { const action = game.action; setGame(null); act(score === null ? action : `${action}:mg:${score}`); }} />}
    </div>
  );
}
