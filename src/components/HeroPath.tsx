import { Check, ChevronRight, Sparkles, X } from "lucide-react";
import { heroPathOf, nextStep, pathSteps } from "../helpers/heroPath";
import type { PathNav } from "../helpers/heroPath";
import type { GameState } from "../helpers/gameEngine";
import styles from "./HeroPath.module.css";

/** Menu > Hero or villain: every step from civilian to cape, with a button for the next one. */
export function HeroPathGuide({ state, follow }: { state: GameState; follow: (nav: PathNav) => void }) {
  const steps = pathSteps(state);
  const current = steps.findIndex((x) => !x.done);
  const hidden = heroPathOf(state).hidden;
  return (
    <div className={styles.guide}>
      <p className={styles.intro}>Hyperton has room for one more cape. Follow these steps to become a hero, or a villain. Your choice comes at step 3.</p>
      <ol className={styles.steps}>
        {steps.map((step, i) => (
          <li key={step.id} className={step.done ? styles.done : i === current ? styles.current : styles.later}>
            <span className={styles.num}>{step.done ? <Check size={14} /> : i + 1}</span>
            <div>
              <strong>{step.title}</strong>
              <p>{step.detail}</p>
              {i === current && step.nav && (
                <button type="button" className={styles.go} onClick={() => follow(step.nav!)}>{step.nav.label} <ChevronRight size={14} /></button>
              )}
            </div>
          </li>
        ))}
      </ol>
      {current === -1 && <p className={styles.intro}>You've done it: the city knows your name. Keep climbing.</p>}
      {current !== -1 && hidden && (
        <button type="button" className={styles.link} onClick={() => follow({ kind: "act", id: "path:show", label: "" })}>Show the next step on my screen again</button>
      )}
    </div>
  );
}

/** One line on the main screen: the next step and a button for it. */
export function HeroPathStrip({ state, follow, openGuide }: { state: GameState; follow: (nav: PathNav) => void; openGuide: () => void }) {
  const step = nextStep(state);
  if (!step || heroPathOf(state).hidden || state.tutorialStage !== "complete") return null;
  const index = pathSteps(state).findIndex((x) => x.id === step.id) + 1;
  return (
    <div className={styles.strip} role="region" aria-label="Hero or villain: next step">
      <button type="button" className={styles.stripText} onClick={openGuide}>
        <Sparkles size={16} />
        <span><small>HERO OR VILLAIN · STEP {index} OF 5</small><b>{step.title}</b></span>
      </button>
      {step.nav && <button type="button" className={styles.stripGo} onClick={() => follow(step.nav!)}>{step.nav.label}</button>}
      <button type="button" className={styles.stripHide} aria-label="Hide the hero or villain path" onClick={() => follow({ kind: "act", id: "path:hide", label: "" })}><X size={14} /></button>
    </div>
  );
}
