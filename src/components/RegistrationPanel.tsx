import type { GameState } from "../helpers/gameEngine";
import { BALANCE } from "../helpers/balance";
import { CHALLENGES, assess, canApply, challengeOdds, passNeeds, registryOf } from "../helpers/registration";
import { scannerCalls, missionDef, oddsLabel } from "../helpers/missions";
import { Block, Tile } from "./SceneTiles";
import styles from "./WorldPanels.module.css";

/**
 * Power Watch hero registration. At HQ (`here`) it runs the application and test; from the menu it shows your status,
 * your assessment and what you need.
 */
export function RegistrationPanel({ state, act, here, goHq }: { state: GameState; act: (id: string) => void; here: boolean; goHq?: () => void }) {
  const r = registryOf(state);
  const a = assess(state);
  const need = passNeeds(a.powered);
  const check = canApply(state);
  const R = BALANCE.registration;
  const official = scannerCalls(state).find((c) => c.id.includes("-pw-"));
  const officialDef = official ? missionDef(official.missionId) : undefined;

  return (
    <div className={styles.panel}>
      <div className={styles.statusCard}>
        <span className={styles.kicker}>HERO REGISTRATION</span>
        <strong>
          {r.status === "registered" ? `Registered hero · Licence ${r.licenseNo}` : r.status === "revoked" ? "Licence revoked" : r.status === "testing" ? "Test in progress" : "Not registered"}
        </strong>
        <small>
          {r.status === "registered"
            ? `${state.hero?.persona?.name ?? "You"} · since ${r.licensedDay ? `day ${r.licensedDay}` : "recently"} · critical failures ${r.criticalFailures}/${R.criticalFailuresToRevoke} · ${r.assignments} official assignment${r.assignments === 1 ? "" : "s"}`
            : r.status === "revoked" ? `${r.revokedReason}. You can still act as a vigilante.`
            : r.lastResult && !r.lastResult.passed ? `Last attempt: ${r.lastResult.wins}/3 challenges, assessment ${r.lastResult.score}. ${state.day < r.retakeDay ? `Retake in ${r.retakeDay - state.day} day${r.retakeDay - state.day === 1 ? "" : "s"}.` : "You can retake it now."}`
            : "Apply in person at Power Watch HQ, Downtown. Registered heroes get a licence, paid official assignments and a Registered badge on Power Watch."}
        </small>
      </div>

      {r.status === "testing" && r.test && here && CHALLENGES[r.test.stage] && (
        <Block title={`⚔ Practical test · ${r.test.stage + 1} of 3: ${CHALLENGES[r.test.stage].title}`} note={`${r.test.wins} passed so far`}>
          {r.test.log.map((l, i) => <p key={i} className={l.won ? styles.won : styles.lost}>{CHALLENGES[i].title}: {l.text}</p>)}
          <p className={styles.text}>{CHALLENGES[r.test.stage].text}</p>
          <div className={styles.grid}>
            {CHALLENGES[r.test.stage].options.map((o, i) => {
              const odds = challengeOdds(state, a, o);
              return <Tile key={i} emoji={o.edge ? "⚡" : i === 1 ? "💪" : "🧠"} title={o.label} hint={odds <= 0 ? "You have no power or gear" : `${oddsLabel(odds)} (${Math.round(odds * 100)}%) · 1 hour`} disabled={odds <= 0} onClick={() => act(`reg:act:${i}`)} />;
            })}
          </div>
          <button type="button" className={styles.link} onClick={() => act("reg:quit")}>Walk out (counts as a fail)</button>
        </Block>
      )}

      {r.status === "testing" && !here && (
        <>
          <p className={styles.text}>Your practical test is waiting at Power Watch HQ.</p>
          {goHq && <button type="button" className={styles.go} onClick={goHq}>Go back to Power Watch HQ</button>}
        </>
      )}

      {r.status === "registered" && here && (
        <Block title="📋 Official assignment" note="One a day">
          {official && officialDef
            ? <div className={styles.grid}><Tile emoji={officialDef.icon} title={officialDef.title} hint={`${"★".repeat(officialDef.danger)} · fee up to $${R.assignmentFee} · counts as a critical mission`} disabled={state.energy < 20} onClick={() => act(`patrol:respond:${official.id}`)} /></div>
            : <p className={styles.text}>No assignment left for you today. Come back tomorrow.</p>}
        </Block>
      )}

      <Block title="📊 Assessment" note={`Score ${a.score}/100 · pass mark ${need.score}${a.powered ? "" : " (no power)"}`}>
        <ul className={styles.bars}>
          {a.rows.map((row) => (
            <li key={row.key} title={row.note}>
              <span>{row.label}</span>
              <i><i style={{ width: `${row.value * 10}%` }} /></i>
              <b>{row.value.toFixed(1)}</b>
            </li>
          ))}
        </ul>
        <p className={styles.text}>
          To pass: {need.wins} of 3 practical challenges and an assessment score of {need.score}.
          {a.powered ? " A power gives you more options, never an automatic pass: judgment and discipline still count." : " Without a power the exam is harder, but exceptional skill, strength and experience can carry you."}
        </p>
      </Block>

      {r.status !== "registered" && r.status !== "testing" && r.status !== "revoked" && (
        here
          ? <div className={styles.grid}><Tile emoji="🛡" title={`Apply for registration · $${R.applicationFee}`} hint={check.ok ? "1 hour of forms and scans, then three practical challenges" : check.reason} disabled={!check.ok} onClick={() => act("reg:apply")} /></div>
          : <>
              <p className={styles.text}>{check.ok ? "You meet the requirements to apply." : check.reason}</p>
              {goHq && <button type="button" className={styles.go} onClick={goHq}>Go to Power Watch HQ</button>}
            </>
      )}
    </div>
  );
}
