import { useState } from "react";
import type { ReactNode } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { Button } from "../components/Button";
import { LeadtoolAvatar } from "../components/LeadtoolAvatar";
import { LooksCreator } from "../components/LooksCreator";
import { PlayerPortrait } from "../components/PlayerPortrait";
import { hydrate } from "../helpers/gameEngine";
import type { GameSnapshot } from "../helpers/gameEngine";
import { randomAppearance } from "../helpers/playerAppearance";
import type { PlayerAppearance } from "../helpers/playerAppearance";
import styles from "./looks.module.css";

const SAVE_KEY = "super-city-save";
/** A look designed on the title screen waits here until the prologue hands it to the new life. */
const NEW_LOOKS_KEY = "super-city-new-looks";

function readSave(): GameSnapshot | null {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (data && data.state && data.state.lore) return { ...data, state: hydrate(data.state) } as GameSnapshot;
  } catch {
    // no usable save
  }
  return null;
}

/**
 * Character looks. Two ways in:
 *  - /looks?new=1  designing a brand-new character, right after "Begin a new life" (leads into the prologue);
 *  - /looks        Leadtool's one-time makeover for a life that was started before the creator existed.
 */
export default function LooksPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const [snap] = useState<GameSnapshot | null>(() => (isNew ? null : readSave()));
  const [draft, setDraft] = useState<PlayerAppearance>(() => randomAppearance());
  const [confirming, setConfirming] = useState(false);
  const [light] = useState(() => {
    try {
      return localStorage.getItem("hyperton-theme") === "light";
    } catch {
      return false;
    }
  });

  // An older life: no save means nothing to edit.
  if (!isNew && !snap) return <Navigate to="/" replace />;

  const frame = (children: ReactNode, title: string) => (
    <div className={`${styles.page} ${light ? "hx-light" : ""}`}>
      <Helmet>
        <title>{title}</title>
      </Helmet>
      {children}
    </div>
  );

  if (isNew) {
    const start = () => {
      try {
        localStorage.setItem(NEW_LOOKS_KEY, JSON.stringify(draft));
      } catch {
        // router state below still carries the look
      }
      navigate("/prologue", { state: { appearance: draft } });
    };
    return frame(
      <>
        <header className={styles.head}>
          <span className={styles.kicker}>HYPERTON · NEW LIFE</span>
          <h1 className={styles.title}>Who are you?</h1>
          <p className={styles.sub}>Design the face you will wear through the city. You can shuffle until it feels right.</p>
        </header>
        <LooksCreator value={draft} onChange={setDraft} name="Your character" />
        <footer className={styles.actions}>
          <Button size="lg" className={styles.wide} onClick={start}>That’s me. Start my story</Button>
          <Button size="lg" variant="ghost" className={styles.wide} onClick={() => navigate("/")}>Back</Button>
        </footer>
      </>,
      "Hyperton | Your look",
    );
  }

  const state = snap!.state;
  const nick = state.guideNickname;

  // The makeover has been used (or this life already has a look): the face is locked.
  if (state.looksOffer !== "open" && state.appearance) {
    return frame(
      <>
        <header className={styles.head}>
          <span className={styles.kicker}>LOOK LOCKED IN</span>
          <h1 className={styles.title}>You’re all set, {nick}.</h1>
        </header>
        <div className={styles.locked}>
          <PlayerPortrait name={state.name} appearance={state.appearance} size={150} />
          <p className={styles.sub}>This is your face for good. The mirror guy has officially retired and he is not taking questions.</p>
        </div>
        <footer className={styles.actions}>
          <Button size="lg" className={styles.wide} onClick={() => navigate("/game", { replace: true })}>Back to the city</Button>
        </footer>
      </>,
      "Hyperton | Your look",
    );
  }

  const lockIn = () => {
    if (!confirming) {
      setConfirming(true);
      window.setTimeout(() => setConfirming(false), 5000);
      return;
    }
    const next: GameSnapshot = {
      ...snap!,
      state: { ...state, appearance: draft, looksOffer: "used" },
      entries: [...snap!.entries, "Leadtool’s mystery guy gave you a new look. Strictly one visit only."].slice(-100),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    } catch {
      // cannot save in this browser session
    }
    navigate("/game", { replace: true });
  };

  return frame(
    <>
      <header className={styles.head}>
        <div className={styles.guide}>
          <LeadtoolAvatar size={64} />
          <p className={styles.bubble}>
            Hold still, {nick}. My guy only has one slot in his schedule for you, so pick something you can live with.
          </p>
        </div>
      </header>
      <LooksCreator value={draft} onChange={setDraft} name={state.name} />
      <footer className={styles.actions}>
        <p className={styles.warn}>This can only be done once. After you lock it in, your face cannot be edited again.</p>
        <Button size="lg" className={styles.wide} onClick={lockIn}>{confirming ? "Tap again to lock it in forever" : "Lock in this look"}</Button>
        <Button size="lg" variant="ghost" className={styles.wide} onClick={() => navigate("/game", { replace: true })}>Not now</Button>
      </footer>
    </>,
    "Hyperton | Makeover",
  );
}
