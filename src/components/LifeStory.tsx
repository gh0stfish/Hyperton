import { useState } from "react";
import { BookHeart, Crown, Gift, Lock, Trophy } from "lucide-react";
import { ACHIEVEMENTS, epithet, inheritanceFor, legacyOf, netWorth, readHall } from "../helpers/legacy";
import { livingOf } from "../helpers/housing";
import type { GameState } from "../helpers/gameEngine";
import { formatDateShort } from "../helpers/hypertonCalendar";
import { Glyph } from "./Glyph";
import styles from "./LifeStory.module.css";

const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString()}`;

/** Menu > Life story: the recap of this life, its achievements, the Hall of Lives and retiring. */
export function LifeStory({ state, onPassOn }: { state: GameState; onPassOn: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const unlocked = legacyOf(state).unlocked;
  const count = Object.keys(unlocked).length;
  const hall = readHall();
  const heir = inheritanceFor(state);
  const memories = [...(state.bonds?.memories || [])].sort((a, b) => b.day - a.day).slice(0, 3);
  return (
    <div className={styles.wrap}>
      <section className={styles.cover}>
        <small>THE LIFE OF</small>
        <h2>{state.name}{state.hero?.persona ? <span> · {state.hero.persona.name}</span> : null}</h2>
        <p className={styles.epithet}>"{epithet(state)}"</p>
        <div className={styles.facts}>
          <div><b>{state.day}</b><small>days</small></div>
          <div><b>{state.age}</b><small>years old</small></div>
          <div><b>{money(netWorth(state))}</b><small>net worth</small></div>
          <div><b>{count}/{ACHIEVEMENTS.length}</b><small>achievements</small></div>
        </div>
        <p className={styles.line}>{state.housing.name} · {state.employment?.title || "between jobs"} · credit {livingOf(state).credit} · {state.friends.length} friend{state.friends.length === 1 ? "" : "s"}</p>
      </section>

      {memories.length > 0 && (
        <>
          <h3><BookHeart size={14} /> MOMENTS</h3>
          <ul className={styles.moments}>
            {memories.map((m, i) => <li key={i}><b>{formatDateShort(m.day)}</b> {m.text}</li>)}
          </ul>
        </>
      )}

      <h3><Trophy size={14} /> ACHIEVEMENTS</h3>
      <ul className={styles.grid}>
        {ACHIEVEMENTS.map((a) => {
          const day = unlocked[a.id];
          const earnedBefore = day === undefined && hall.earned.includes(a.id);
          return (
            <li key={a.id} className={day !== undefined ? styles.got : styles.locked} title={a.desc}>
              <span className={styles.badge}>{day !== undefined ? <Glyph e={a.emoji} /> : <Lock size={14} />}</span>
              <span>
                <strong>{a.name}</strong>
                <small>{day !== undefined ? `Day ${day}` : earnedBefore ? `${a.desc} Earned in a past life.` : a.desc}</small>
              </span>
            </li>
          );
        })}
      </ul>

      <h3><Crown size={14} /> HALL OF LIVES</h3>
      {hall.lives.length ? (
        <ul className={styles.hall}>
          {hall.lives.map((l, i) => (
            <li key={i}>
              <strong>{l.name}{l.heroName ? ` · ${l.heroName}` : ""}</strong>
              <em>"{l.epithet}"</em>
              <small>{l.days} days · age {l.age} · {l.ending} · left {money(Math.max(0, l.netWorth))} · {l.achievements} achievements{l.closest ? ` · closest to ${l.closest}` : ""}</small>
            </li>
          ))}
        </ul>
      ) : <p className={styles.hint}>Past lives you finish on this device are remembered here.</p>}

      {!state.dead && (
        <section className={styles.retire}>
          <h3><Gift size={14} /> PASS IT ON</h3>
          <p>Retire {state.name} and start a new character as their heir. The heir inherits {money(heir.money)}, {heir.heirloom.name}{heir.creditBonus ? `, and a +${heir.creditBonus} credit score from the family name` : ""}. This life goes into the Hall of Lives and its browser save is cleared, so download a save file first if you want to keep it.</p>
          <button type="button" className={confirm ? styles.danger : ""} onClick={() => { if (confirm) onPassOn(); else { setConfirm(true); setTimeout(() => setConfirm(false), 4000); } }}>
            {confirm ? "Tap again to retire this life" : "Retire and pass it on"}
          </button>
        </section>
      )}
    </div>
  );
}
