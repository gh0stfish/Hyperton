import { useEffect, useState } from "react";
import { LeadtoolAvatar } from "./LeadtoolAvatar";
import { Button } from "./Button";
import { GUIDE_NAME } from "../helpers/npcRoster";
import { RESTAURANT_MEALS } from "../helpers/gameEngine";
import type { GameState } from "../helpers/gameEngine";
import styles from "./TutorialGuide.module.css";
import { Glyph } from "./Glyph";

const ORDER = ["meal", "jobber", "home"] as const;
type Stage = (typeof ORDER)[number];

const TREAT_LIMIT = 20;

interface GuideProps {
  state: GameState;
  act: (id: string) => void;
}

function goalFor(stage: Stage, here: boolean): string {
  if (stage === "meal") return "Choose something from the menu";
  if (stage === "jobber") return here ? "Take a look around Jobber's Office" : "Travel to Jobber's Office";
  return here ? "Take a look at your place" : "Head home";
}

/**
 * Leadtool's first-day guide. It picks up where the prologue left off: the player has already
 * met him on the train, so he talks to them like someone he already knows. Every step uses the
 * real game systems (the restaurant menu, the player's own money, the map, travel time).
 */
export function TutorialGuide({ state, act }: GuideProps) {
  const stage = state.tutorialStage;
  const index = ORDER.indexOf(stage as Stage);
  const [folded, setFolded] = useState(false);
  useEffect(() => setFolded(false), [stage, state.location]);

  if (index < 0) return null;
  const current = ORDER[index];
  const nick = state.guideNickname || "Buddy";
  const here = (current === "jobber" && state.location === "jobber") || (current === "home" && state.location === "home");

  const says = (): string => {
    if (current === "meal") {
      return `“Okay, ${nick}. Rule one of surviving Hyperton: never be a hero on an empty stomach. Your fullness is at ${state.hunger}% and it slips about 2% every hour, so don't ignore it. Have a look at the menu. I'm covering up to $${TREAT_LIMIT}; anything above that comes out of your own $${state.money.toLocaleString()}. Yes, that is how money works.”`;
    }
    if (current === "jobber") {
      return here
        ? `“This is Jobber's Office, ${nick}. Vacancies get posted here, you apply, you interview. No job, no pay. The woman at the desk looks like a retired librarian and runs half the city's paperwork. Take your time and have a look at the board.”`
        : `“Fed and watered. Your cash is $${state.money.toLocaleString()} now, so spend it like it matters. Next stop is Jobber's Office. Open the city map and pick it. Fair warning: travelling takes an hour, and the clock doesn't care about your feelings.”`;
    }
    const rented = state.housing.kind === "rented";
    return here
      ? `“So this is home: ${state.housing.name}. ${rented ? "Rent and household costs come out of your pocket, so a job is not optional." : "The family roof keeps costs low, but don't get comfy."} Sleep here to get your energy back. That's the tour. After this, nobody's writing your story but you.”`
      : `“Last stop, ${nick}. Let's see where you actually live. Head home from the map. I'd carry you, but I have a reputation to protect.”`;
  };

  return (
    <aside className={`${styles.guide} ${folded ? styles.folded : ""}`} aria-label={`${GUIDE_NAME}, your first-day guide`}>
      <div className={styles.top}>
        <LeadtoolAvatar size={folded ? 44 : 76} />
        <div className={styles.main}>
          <div className={styles.nameRow}>
            <div className={styles.name}>
              <strong>{GUIDE_NAME.toUpperCase()}</strong>
              <small>FIRST-DAY GUIDE · STEP {index + 1} OF {ORDER.length}</small>
            </div>
            <button className={styles.toggle} onClick={() => setFolded(!folded)} aria-expanded={!folded}>
              {folded ? "Show tip" : "Hide tip"}
            </button>
          </div>
          {!folded && (
            <div className={styles.bubble} aria-live="polite">
              <p>{says()}</p>
            </div>
          )}
        </div>
      </div>

      {!folded && current === "meal" && (
        <ul className={styles.menu} aria-label="Restaurant menu">
          {RESTAURANT_MEALS.map((meal) => {
            const covered = Math.min(meal.price, TREAT_LIMIT);
            const yours = meal.price - covered;
            const cantAfford = state.money < yours;
            return (
              <li key={meal.id}>
                <span className={styles.menuEmoji} aria-hidden><Glyph e={meal.emoji} /></span>
                <span className={styles.menuText}>
                  <strong>{meal.name}</strong>
                  <small>{meal.desc} · ${meal.price}{yours > 0 ? ` (you pay $${yours})` : ` (${GUIDE_NAME} pays)`}</small>
                </span>
                <Button size="sm" disabled={cantAfford} onClick={() => act(`leadtool:treat:${meal.id}`)}>
                  Order
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <div className={styles.objective}>
        <span aria-hidden="true"><Glyph e="🎯" /></span>
        <div>
          <small>YOUR OBJECTIVE</small>
          <strong>{goalFor(current, here)}</strong>
        </div>
        {here && (
          <Button size="sm" onClick={() => act("leadtool:advance")}>
            {current === "home" ? "Finish tour" : "Got it"}
          </Button>
        )}
      </div>

      <div className={styles.footRow}>
        <ol className={styles.steps} aria-hidden="true">
          {ORDER.map((id, i) => (
            <li key={id} className={i < index ? styles.done : i === index ? styles.now : ""} />
          ))}
        </ol>
        <button className={styles.skip} onClick={() => act("leadtool:skip")}>Skip tour</button>
      </div>
    </aside>
  );
}
