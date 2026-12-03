import { useEffect, useState } from "react";
import { HypertonLogo } from "./HypertonLogo";
import styles from "./LoadingScreen.module.css";

const CAPTIONS = [
  "Charging the city grid…",
  "Waking up Sentinel…",
  "Checking where The Wraith is hiding…",
  "Squeezing onto the morning train…",
  "Pretending to be a normal day…",
  "Rolling up for another shift…",
];

interface LoadingScreenProps {
  /** Fade the screen out; the parent unmounts it afterwards. */
  leaving?: boolean;
  /** How long the progress bar takes to fill. */
  durationMs?: number;
}

function readLight(): boolean {
  try {
    return localStorage.getItem("hyperton-theme") === "light";
  } catch {
    return false;
  }
}

/** Full-screen Hyperton loading screen: animated logo, a comic progress bar and rotating captions. */
export function LoadingScreen({ leaving = false, durationMs = 1800 }: LoadingScreenProps) {
  const [light] = useState(readLight);
  const [caption, setCaption] = useState(() => Math.floor(Math.random() * CAPTIONS.length));

  useEffect(() => {
    const id = window.setInterval(() => setCaption((c) => (c + 1) % CAPTIONS.length), 900);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className={`${styles.screen} ${light ? "hx-light" : ""} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading Hyperton"
    >
      <HypertonLogo size={116} layout="stacked" animated />
      <div className={styles.meter} aria-hidden="true">
        <div className={styles.fill} style={{ animationDuration: `${durationMs}ms, 0.6s` }} />
      </div>
      <p className={styles.caption}>{CAPTIONS[caption]}</p>
    </div>
  );
}