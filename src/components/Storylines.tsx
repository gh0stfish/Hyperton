import { useState } from "react";
import { arcSummaries, currentChapter, storylinesOf } from "../helpers/storylines";
import { karmaLabel, karmaOf, looming } from "../helpers/karma";
import { storyGame } from "../helpers/minigames";
import type { MiniGameSpec } from "../helpers/minigames";
import type { GameState } from "../helpers/gameEngine";
import { HeroPortrait } from "./HeroPortrait";
import { MiniGame } from "./MiniGame";
import card from "./HeroStoryCard.module.css";
import styles from "./Storylines.module.css";

const GAME_LABEL = { timing: "Timing", sequence: "Pattern", reaction: "Reflexes" } as const;

/** A chapter of one of the city's storylines, waiting for your decision. */
export function StorylineCard({ state, act }: { state: GameState; act: (id: string) => void }) {
  const ch = currentChapter(state);
  const [game, setGame] = useState<{ spec: MiniGameSpec; action: string } | null>(null);
  if (!ch) return null;
  const villain = ch.alignment === "Villain";
  const others = storylinesOf(state).queue.length - 1;
  return (
    <div className={card.back}>
      <section className={`${card.card} ${villain ? card.dark : ""}`} role="dialog" aria-modal="true" aria-labelledby="arc-title">
        <div className={card.caption}>{ch.arcTitle.toUpperCase()} · CHAPTER {ch.step + 1} OF {ch.total}</div>
        <div className={card.head}>
          <span className={card.face}><HeroPortrait name={ch.speaker} seed={ch.speaker} alignment={ch.alignment} id={ch.speakerId} size={84} /></span>
          <div>
            <span className={card.who}>{ch.speaker.toUpperCase()}</span>
            <h2 id="arc-title" className={card.title}>{ch.title}</h2>
          </div>
        </div>
        <p className={card.text}>{ch.text}</p>
        <div className={card.choices}>
          {ch.choices.map((c) => {
            const action = `arc:${ch.arc}:${c.id}`;
            return (
              <button
                key={c.id}
                type="button"
                className={`${card.choice} ${styles.choice}`}
                disabled={!!c.locked}
                onClick={() => (c.game ? setGame({ spec: storyGame(state, c.game.kind, c.game.odds, c.label, c.game.theme), action }) : act(action))}
              >
                <strong>{c.label}</strong>
                <small>{c.locked ?? c.hint}</small>
                {c.game && !c.locked && <span className={styles.badge}>{GAME_LABEL[c.game.kind]} · {Math.round(c.game.odds * 100)}%</span>}
              </button>
            );
          })}
        </div>
        <button type="button" className={styles.later} onClick={() => act(`arc:${ch.arc}:later`)}>Not now{others > 0 ? ` · ${others} more waiting` : ""}</button>
      </section>
      {game && <MiniGame spec={game.spec} onCancel={() => setGame(null)} onDone={(score) => { const action = game.action; setGame(null); act(score === null ? action : `${action}:mg:${score}`); }} />}
    </div>
  );
}

/** Menu page: karma, trouble on its way, and every storyline (running, finished, or how to find it). */
export function StoriesPanel({ state }: { state: GameState }) {
  const k = karmaOf(state);
  const label = karmaLabel(k.karma);
  const trouble = looming(state);
  const arcs = arcSummaries(state);
  const journal = storylinesOf(state).journal.slice(-12).reverse();
  const deeds = k.deeds.slice(-6).reverse();
  return (
    <div className={styles.panel}>
      <section className={styles.karma}>
        <div className={styles.karmaHead}><strong>Karma</strong><span className={styles[label.tone]}>{label.label} ({k.karma > 0 ? "+" : ""}{Math.round(k.karma)})</span></div>
        <div className={styles.scale} aria-hidden="true"><div className={styles.marker} style={{ left: `${(k.karma + 100) / 2}%` }} /></div>
        <small>What you do comes back around. Good karma tips the odds your way; bad karma puts a witness in the wrong place.{k.goodwill ? ` Goodwill: ${k.goodwill} (people who'd cover for you).` : ""}</small>
        {trouble.length > 0 && <ul className={styles.trouble}>{trouble.map((t) => <li key={t}>⚠ {t}</li>)}</ul>}
        {deeds.length > 0 && <details><summary>Recent deeds</summary><ul className={styles.list}>{deeds.map((d) => <li key={d.id} className={d.good ? styles.good : styles.bad}>Day {d.day}: {d.label}</li>)}</ul></details>}
      </section>
      <h3 className={styles.h3}>Storylines</h3>
      <p className={styles.hint}>Several can run at once, and what happens in one changes the others.</p>
      <div className={styles.arcs}>
        {arcs.map((a) => (
          <article key={a.id} className={`${styles.arc} ${styles[a.status]}`}>
            <header><strong>{a.title}</strong><span className={styles.kind}>{a.kind}</span></header>
            <p>{a.blurb}</p>
            {a.status === "active" && <p className={styles.next}><b>{a.chapter}</b><br />{a.next}</p>}
            {a.status === "done" && <p className={styles.next}><b>Ended:</b> {a.ending}</p>}
            {a.status === "locked" && <p className={styles.next}><b>How it starts:</b> {a.next}</p>}
          </article>
        ))}
      </div>
      {journal.length > 0 && (
        <>
          <h3 className={styles.h3}>Journal</h3>
          <ul className={styles.list}>{journal.map((j, i) => <li key={i}>Day {j.day} · {arcs.find((a) => a.id === j.arc)?.title}: {j.text}</li>)}</ul>
        </>
      )}
    </div>
  );
}
