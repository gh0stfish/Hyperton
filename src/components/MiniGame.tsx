import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { difficultyLabel, scoreReaction, scoreSequence, scoreTiming } from "../helpers/minigames";
import type { MiniGameSpec } from "../helpers/minigames";
import styles from "./MiniGame.module.css";

/**
 * A rescue, fight, break-in or hack, played. The spec comes from helpers/minigames (difficulty from your odds, eased
 * by gear and powers). `onDone(score)` gets 0–100, or null when you leave it to chance.
 */
export function MiniGame({ spec, onDone, onCancel }: { spec: MiniGameSpec; onDone: (score: number | null) => void; onCancel: () => void }) {
  const [phase, setPhase] = useState<"intro" | "play" | "result">("intro");
  const [score, setScore] = useState(0);
  const finish = useCallback((n: number) => { setScore(Math.round(n)); setPhase("result"); }, []);
  const verb = spec.kind === "timing" ? "Hit the mark" : spec.kind === "sequence" ? "Repeat the pattern" : "Hit the targets";
  const how = spec.kind === "timing"
    ? `Press when the needle is in the green zone. ${spec.needed} of ${spec.rounds} hits to succeed.`
    : spec.kind === "sequence"
      ? `Watch ${spec.length} lights, then repeat them in order.${spec.forgive ? ` ${spec.forgive} mistake${spec.forgive > 1 ? "s" : ""} forgiven.` : ""}`
      : `Tap each target before it disappears. Hit ${Math.max(1, spec.needed - spec.forgive)} of ${spec.targets} to succeed.`;
  return createPortal(
    <div className={styles.back}>
      <section className={styles.card} role="dialog" aria-modal="true" aria-labelledby="mg-title">
        <div className={styles.caption}>{verb.toUpperCase()} · {difficultyLabel(spec.difficulty).toUpperCase()}</div>
        <h2 id="mg-title" className={styles.title}>{spec.title}</h2>
        <p className={styles.theme}>{spec.theme}</p>
        {phase === "intro" && (
          <>
            <p className={styles.how}>{how}</p>
            <p className={styles.odds}>Leaving it to chance: {Math.round(spec.odds * 100)}%</p>
            {spec.helps.length > 0 && (
              <ul className={styles.helps} aria-label="What's helping you">
                {spec.helps.map((h) => <li key={h}>{h}</li>)}
              </ul>
            )}
            <div className={styles.row}>
              <button type="button" className={styles.primary} onClick={() => setPhase("play")} autoFocus>Play it</button>
              <button type="button" className={styles.secondary} onClick={() => onDone(null)}>Leave it to chance</button>
              <button type="button" className={styles.ghost} onClick={onCancel}>Back</button>
            </div>
          </>
        )}
        {phase === "play" && spec.kind === "timing" && <Timing spec={spec} onEnd={finish} />}
        {phase === "play" && spec.kind === "sequence" && <Sequence spec={spec} onEnd={finish} />}
        {phase === "play" && spec.kind === "reaction" && <Reaction spec={spec} onEnd={finish} />}
        {phase === "result" && (
          <>
            <p className={`${styles.verdict} ${score >= 50 ? styles.win : styles.lose}`} role="status">
              {score >= 50 ? (score >= 85 ? "FLAWLESS!" : "DONE IT!") : "NOT QUITE…"} <span>{score}/100</span>
            </p>
            <p className={styles.how}>{score >= 50 ? (score >= 85 ? "Clean work: less chance anyone saw you." : "It worked.") : "It didn't go to plan."}</p>
            <div className={styles.row}>
              <button type="button" className={styles.primary} onClick={() => onDone(score)} autoFocus>Continue</button>
            </div>
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Timing: a needle sweeps a bar; press while it's in the zone.
// ---------------------------------------------------------------------------------------------------------------

function Timing({ spec, onEnd }: { spec: MiniGameSpec; onEnd: (score: number) => void }) {
  const [round, setRound] = useState(0);
  const [zoneAt, setZoneAt] = useState(() => 0.15 + Math.random() * (0.7 - spec.zone));
  const [flash, setFlash] = useState<"hit" | "miss" | null>(null);
  const acc = useRef<number[]>([]);
  const pos = useRef(0);
  const dir = useRef(1);
  const needle = useRef<HTMLDivElement>(null);
  const locked = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!locked.current) {
        pos.current += dir.current * spec.speed * dt;
        if (pos.current >= 1) { pos.current = 1; dir.current = -1; }
        if (pos.current <= 0) { pos.current = 0; dir.current = 1; }
        if (needle.current) needle.current.style.left = `${pos.current * 100}%`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [spec.speed]);

  const press = useCallback(() => {
    if (locked.current) return;
    locked.current = true;
    const p = pos.current;
    const inZone = p >= zoneAt && p <= zoneAt + spec.zone;
    const centre = zoneAt + spec.zone / 2;
    acc.current.push(inZone ? 1 - Math.abs(p - centre) / (spec.zone / 2) : -1);
    setFlash(inZone ? "hit" : "miss");
    window.setTimeout(() => {
      setFlash(null);
      const next = round + 1;
      if (next >= spec.rounds) { onEnd(scoreTiming(spec, acc.current)); return; }
      setRound(next);
      setZoneAt(0.08 + Math.random() * (0.84 - spec.zone));
      locked.current = false;
    }, 450);
  }, [onEnd, round, spec, zoneAt]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); press(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [press]);

  return (
    <div className={styles.game}>
      <p className={styles.counter}>Round {round + 1} of {spec.rounds} · hits {acc.current.filter((a) => a >= 0).length}</p>
      <div className={`${styles.bar} ${flash ? styles[flash] : ""}`} onPointerDown={press} role="button" tabIndex={0} aria-label="Press when the needle is in the zone (Space)">
        <div className={styles.zone} style={{ left: `${zoneAt * 100}%`, width: `${spec.zone * 100}%` }} />
        <div className={styles.needle} ref={needle} />
      </div>
      <button type="button" className={styles.primary} onClick={press}>NOW! <small>(Space)</small></button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Sequence: watch the lights, then repeat them.
// ---------------------------------------------------------------------------------------------------------------

const PADS = ["◆", "●", "▲", "■", "★", "✚", "⬟", "⬢", "✖"];

function Sequence({ spec, onEnd }: { spec: MiniGameSpec; onEnd: (score: number) => void }) {
  const seq = useMemo(() => Array.from({ length: spec.length }, () => Math.floor(Math.random() * PADS.length)), [spec.length]);
  const [showing, setShowing] = useState(true);
  const [lit, setLit] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [bad, setBad] = useState<number | null>(null);

  useEffect(() => {
    let i = 0;
    let timer = 0;
    const tick = () => {
      if (i >= seq.length) { setLit(null); setShowing(false); return; }
      setLit(seq[i]);
      timer = window.setTimeout(() => { setLit(null); i++; timer = window.setTimeout(tick, 180); }, spec.showMs);
    };
    timer = window.setTimeout(tick, 500);
    return () => window.clearTimeout(timer);
  }, [seq, spec.showMs]);

  const press = (pad: number) => {
    if (showing) return;
    if (pad === seq[correct]) {
      const n = correct + 1;
      setCorrect(n);
      setLit(pad);
      window.setTimeout(() => setLit(null), 150);
      if (n >= seq.length) window.setTimeout(() => onEnd(scoreSequence(spec, n, mistakes)), 250);
    } else {
      const m = mistakes + 1;
      setMistakes(m);
      setBad(pad);
      window.setTimeout(() => setBad(null), 300);
      if (m > spec.forgive) window.setTimeout(() => onEnd(scoreSequence(spec, correct, m)), 350);
    }
  };

  return (
    <div className={styles.game}>
      <p className={styles.counter} aria-live="polite">{showing ? "Watch…" : `Your turn: ${correct} of ${seq.length}${mistakes ? ` · mistakes ${mistakes}` : ""}`}</p>
      <div className={styles.pads}>
        {PADS.map((p, i) => (
          <button key={i} type="button" className={`${styles.pad} ${lit === i ? styles.lit : ""} ${bad === i ? styles.bad : ""}`} onClick={() => press(i)} disabled={showing} aria-label={`Pad ${i + 1}`}>{p}</button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Reaction: targets pop up; hit them before they vanish.
// ---------------------------------------------------------------------------------------------------------------

function Reaction({ spec, onEnd }: { spec: MiniGameSpec; onEnd: (score: number) => void }) {
  const [shown, setShown] = useState(0);
  const [hits, setHits] = useState(0);
  const [target, setTarget] = useState<{ x: number; y: number; id: number } | null>(null);
  const hitsRef = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    let n = 0;
    const spawn = () => {
      if (n >= spec.targets) { timers.current.push(window.setTimeout(() => onEnd(scoreReaction(spec, hitsRef.current)), 300)); return; }
      const id = n++;
      setShown(n);
      setTarget({ x: 8 + Math.random() * 78, y: 10 + Math.random() * 70, id });
      timers.current.push(window.setTimeout(() => {
        setTarget((t) => (t?.id === id ? null : t));
        timers.current.push(window.setTimeout(spawn, 250 + Math.random() * 350));
      }, spec.lifeMs));
    };
    timers.current.push(window.setTimeout(spawn, 600));
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, [onEnd, spec]);

  const hit = () => {
    if (!target) return;
    hitsRef.current += 1;
    setHits(hitsRef.current);
    setTarget(null);
  };

  return (
    <div className={styles.game}>
      <p className={styles.counter}>Target {shown} of {spec.targets} · hits {hits}</p>
      <div className={styles.arena}>
        {target && (
          <button key={target.id} type="button" className={styles.target} style={{ left: `${target.x}%`, top: `${target.y}%`, animationDuration: `${spec.lifeMs}ms` }} onPointerDown={hit} aria-label="Hit">
            💥
          </button>
        )}
      </div>
    </div>
  );
}
