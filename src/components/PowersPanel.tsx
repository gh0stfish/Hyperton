import type { CSSProperties } from "react";
import { Check, CloudLightning, Cpu, Dumbbell, Eye, EyeOff, FastForward, Flame, Ghost, HandHeart, HeartHandshake, HeartPulse, Lock, Magnet, Move, Orbit, Shield, Snowflake, Sparkles, VenetianMask, Volume2, Wind, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { MAX_POWER_LEVEL, POWERS, TRAIN_SPOTS, nodeLock, perksOf, xpToNext } from "../helpers/heroSystem";
import type { Perks, PowerDef, PowerId, PowerNode } from "../helpers/heroSystem";
import type { GameState } from "../helpers/gameEngine";
import { isLocationOpen, placeName } from "../helpers/gameEngine";
import { IdentityPanel } from "./IdentityPanel";
import { edgeOf } from "../helpers/heroSystem";
import styles from "./PowersPanel.module.css";

const ICONS: Record<string, LucideIcon> = {
  speed: FastForward, shield: Shield, zap: Zap, eye: Eye, dumbbell: Dumbbell, move: Move, wind: Wind, heart: HeartHandshake,
  flame: Flame, snowflake: Snowflake, mask: VenetianMask, ghost: Ghost, orbit: Orbit, heartpulse: HeartPulse, cpu: Cpu, sound: Volume2,
  magnet: Magnet, handheart: HandHeart, storm: CloudLightning, eyeoff: EyeOff,
};

export function PowerIcon({ id, size = 22 }: { id: PowerId; size?: number }) {
  const Icon = ICONS[POWERS[id].icon] ?? Sparkles;
  return <Icon size={size} strokeWidth={2.2} />;
}

/** The comic reveal when a power awakens: three sparks, you pick the one that feels like you. */
export function PowerAwakening({ state, act }: { state: GameState; act: (id: string) => void }) {
  const choices = state.hero?.choices ?? [];
  if (!state.powers || state.hero?.power || !choices.length) return null;
  return (
    <div className={styles.back}>
      <section className={styles.reveal} role="dialog" aria-modal="true" aria-labelledby="awaken-title">
        <div className={styles.caption}>SOMETHING WAKES UP INSIDE YOU</div>
        <h2 id="awaken-title" className={styles.revealTitle}>Your power awakens!</h2>
        <p className={styles.revealText}>Three sparks flicker under your skin. Only one will catch. Which one feels like you?</p>
        <div className={styles.sparks}>
          {choices.map((id) => {
            const def = POWERS[id];
            return (
              <button key={id} type="button" className={styles.spark} style={{ "--power": def.color } as CSSProperties} onClick={() => act(`power:choose:${id}`)}>
                <span className={styles.sparkIcon}><PowerIcon id={id} size={26} /></span>
                <span className={styles.sparkText}>
                  <strong>{def.name}</strong>
                  <small>{def.tagline}</small>
                  <em>Drawback: {def.drawback.name}</em>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const PERK_LABELS: [keyof Perks, string, (v: number) => string][] = [
  ["combat", "Fighting", (v) => `+${Math.round(v * 100)}%`],
  ["guard", "Injuries", (v) => `−${Math.round(v * 100)}%`],
  ["rescue", "Rescues", (v) => `+${Math.round(v * 100)}%`],
  ["travel", "Travel", (v) => (v >= 1 ? "instant" : "half time")],
  ["talk", "Conversations", (v) => `+${Math.round(v)}`],
  ["perform", "Performance pay", (v) => `+${Math.round(v * 100)}%`],
  ["work", "Shift pay", (v) => `+${Math.round(v * 100)}%`],
  ["tech", "Tech pay", (v) => `+${Math.round(v * 100)}%`],
  ["control", "Strain", (v) => `−${Math.round(v * 100)}%`],
  ["stealth", "Being spotted", (v) => `−${Math.round(v * 100)}%`],
  ["insight", "Read people", () => "full P.U.L.S.E"],
];

function NodeButton({ state, node, def, act }: { state: GameState; node: PowerNode; def: PowerDef; act: (id: string) => void }) {
  const owned = state.hero?.nodes.includes(node.id);
  const lock = owned ? null : nodeLock(state, node);
  const reachable = !owned && (!node.requires.length || node.requires.some((r) => state.hero?.nodes.includes(r)));
  const cls = owned ? styles.nodeOwned : !lock ? styles.nodeReady : reachable ? styles.nodeNext : styles.nodeLocked;
  return (
    <button type="button" className={`${styles.node} ${cls}`} disabled={owned || !!lock} onClick={() => act(`power:unlock:${node.id}`)} title={lock ?? node.desc} style={{ "--power": def.color } as CSSProperties}>
      <span className={styles.nodeHead}>
        <span className={styles.nodeMark}>{owned ? <Check size={13} /> : lock ? <Lock size={12} /> : node.cost}</span>
        <strong>{node.name}</strong>
      </span>
      <small>{node.desc}</small>
      {!owned && <em>{lock ?? `Learn · ${node.cost} point${node.cost === 1 ? "" : "s"}`}</em>}
    </button>
  );
}

/** Menu page: your power, its level and strain, where to train, and the skill tree. */
export function PowersPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const h = state.hero;
  if (!state.powers || !h) {
    const edge = edgeOf(state);
    return (
      <>
        <div className={styles.civilian}>
          <Sparkles size={28} />
          <p><b>No powers{edge ? "" : ". Yet."}</b> {edge === "tech" ? "Your gear does the job a power would. Keep it repaired: it breaks, gets lost and gets stolen." : edge === "trained" ? "You've trained yourself into something extraordinary. That's your edge, and it's enough to wear a mask." : "Powers are rare. The Research Lab runs paid Aether studies that sometimes wake something up. Most people in Hyperton live their whole lives without one. Technology and training are other ways to stand out."}</p>
        </div>
        {(edge || h?.persona) && <IdentityPanel state={state} act={act} />}
      </>
    );
  }
  if (!h.power) return <p className={styles.civilian}>Your power is waiting for you to choose how it shows itself.</p>;
  const def = POWERS[h.power];
  const perks = perksOf(state);
  const next = xpToNext(h.level);
  const spot = TRAIN_SPOTS.find((t) => t.place === state.location);
  const tiers = [1, 2, 3, 4] as const;
  const perkRows = PERK_LABELS.filter(([k]) => perks[k] > 0);
  const strainTone = h.strain >= 70 ? styles.strainHot : h.strain >= 40 ? styles.strainWarm : "";
  return (
    <div className={styles.panel} style={{ "--power": def.color } as CSSProperties}>
      <section className={styles.hero}>
        <span className={styles.burst}><PowerIcon id={h.power} size={34} /></span>
        <div className={styles.heroText}>
          <span className={styles.kicker}>YOUR POWER · LEVEL {h.level}{h.level >= MAX_POWER_LEVEL ? " (MAX)" : ""}</span>
          <h3>{def.name}</h3>
          <p>{def.tagline}</p>
        </div>
      </section>

      <section className={styles.meters}>
        <div>
          <span className={styles.meterLabel}>POWER XP <b>{h.level >= MAX_POWER_LEVEL ? "MAX" : `${h.xp}/${next}`}</b></span>
          <div className={styles.meter}><span style={{ width: `${h.level >= MAX_POWER_LEVEL ? 100 : Math.min(100, (h.xp / next) * 100)}%`, background: def.color }} /></div>
        </div>
        <div>
          <span className={styles.meterLabel}>STRAIN <b>{Math.round(h.strain)}/100</b></span>
          <div className={`${styles.meter} ${strainTone}`}><span style={{ width: `${h.strain}%` }} /></div>
          {h.strain >= 70 && <p className={styles.warn}><Flame size={14} /> Running hot. Flare-ups can happen at any moment. Rest, sleep or go home.</p>}
        </div>
      </section>

      <section className={styles.drawback}>
        <span className={styles.kicker}>DRAWBACK · {def.drawback.name.toUpperCase()}</span>
        <p>{def.drawback.desc}</p>
        {(h.flares > 0 || h.sightings > 0) && <p className={styles.small}>{h.flares} flare-up{h.flares === 1 ? "" : "s"} so far · seen in public {h.sightings} time{h.sightings === 1 ? "" : "s"}</p>}
      </section>

      <section className={styles.train}>
        <h4>TRAINING</h4>
        {spot ? (
          <div className={styles.spot}>
            <div><strong>{spot.label}</strong><small>{spot.blurb} 2 hours · 12 energy · +{spot.xp} power XP{spot.exposed ? " · you may be seen" : ""}</small></div>
            <button type="button" className={styles.go} disabled={h.strain >= 80 || state.energy < 12 || (spot.place !== "home" && !isLocationOpen(spot.place, state.hour))} onClick={() => act("power:train")}>Train</button>
          </div>
        ) : (
          <p className={styles.small}>You can't train at {placeName(state.location)}. Try {TRAIN_SPOTS.map((t) => placeName(t.place)).join(", ")}.</p>
        )}
        <div className={styles.spot}>
          <div><strong>Let it settle</strong><small>1 hour of quiet. Strain −25. Strain also fades on its own, fastest at home and while you sleep.</small></div>
          <button type="button" className={styles.go} disabled={h.strain <= 0} onClick={() => act("power:rest")}>Rest</button>
        </div>
        {h.persona?.alignment === "Villain"
          ? <p className={styles.small}>Open the <b>Scanner</b> app on your phone: as a villain it picks up underworld tips. Every job raises your heat.{h.patrol?.done ? ` Jobs pulled: ${h.patrol.done}.` : ""}</p>
          : <p className={styles.small}>Ready to use it for real? Open the <b>Scanner</b> app on your phone and answer a call. Nights are busiest.{h.patrol?.done ? ` Calls answered: ${h.patrol.done} · people saved: ${h.patrol.saves}.` : ""}</p>}
      </section>

      <section className={styles.tree}>
        <h4>SKILL TREE <span className={styles.points}>{h.points} point{h.points === 1 ? "" : "s"} to spend</span></h4>
        {tiers.map((tier) => (
          <div key={tier} className={styles.tier}>
            <span className={styles.tierLabel}>{tier === 1 ? "CORE" : tier === 4 ? "MASTERY" : `TIER ${tier}`}</span>
            <div className={styles.tierNodes}>
              {def.nodes.filter((n) => n.tier === tier).map((n) => <NodeButton key={n.id} state={state} node={n} def={def} act={act} />)}
            </div>
          </div>
        ))}
        <p className={styles.small}>Every power level gives one point. Mastery needs either tier-3 technique and costs 2.</p>
      </section>

      <section>
        <h4>SECRET IDENTITY</h4>
        <IdentityPanel state={state} act={act} />
      </section>

      {perkRows.length > 0 && (
        <section className={styles.perks}>
          <h4>WHAT YOUR POWER DOES FOR YOU</h4>
          <dl>
            {perkRows.map(([k, label, fmt]) => (
              <div key={k}><dt>{label}</dt><dd>{fmt(perks[k])}</dd></div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
