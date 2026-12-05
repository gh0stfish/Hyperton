import { useState } from "react";
import { ACTIVE_SLOT_KEY, SAVE_KEY, floats } from "../helpers/floats";
import { useNavigate } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { History, Play } from "lucide-react";
import { Button } from "../components/Button";
import { HypertonLogo } from "../components/HypertonLogo";
import styles from "./_index.module.css";

/** Hyperton title screen: only the two ways to start or resume a life. */
export default function TitlePage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  /**
   * Before a life starts or resumes, ask: sign in with Floats ID (cloud save) or play as a guest.
   * Already signed in (here, in the launcher or in another Floats game) skips the question.
   */
  const start = async (intent: "new" | "continue") => {
    if (busy) return;
    setNote("");
    setBusy(true);
    const sdk = floats();
    const choice = sdk
      ? await sdk.ask(intent === "new"
        ? { title: "Before your new life begins", message: "Sign in with your Floats ID to keep this life saved in the cloud and earn achievements, or play as a guest and keep it on this device only.", guestLabel: "Start as a guest" }
        : { title: "Continue your life", message: "Sign in to open the lives saved to your Floats ID on any device, or continue as a guest with the life saved on this device.", guestLabel: "Continue as a guest" })
      : "guest";
    setBusy(false);
    if (choice === "cancel") return;
    if (choice === "signed-in") {
      if (intent === "new") {
        localStorage.setItem(ACTIVE_SLOT_KEY, crypto.randomUUID());
        navigate("/looks?new=1");
      } else navigate("/floats-id");
      return;
    }
    // Guest
    if (intent === "new") {
      localStorage.removeItem(ACTIVE_SLOT_KEY);
      navigate("/looks?new=1");
    } else if (hasLocalLife()) {
      navigate("/game");
    } else setNote("There is no life saved on this device yet. Begin a new life, or sign in to open one from the cloud.");
  };
  const [light] = useState(() => {
    try { return localStorage.getItem("hyperton-theme") === "light"; } catch { return false; }
  });

  return (
    <div className={`${styles.page} ${light ? "hx-light" : ""}`}>
      <Helmet><title>Hyperton</title></Helmet>
      <div className={styles.cover}>
        <div className={styles.masthead}>
          <span className={styles.issue}>ISSUE #1</span>
          <span className={styles.price}>FREE · ALL AGES</span>
        </div>
        <div className={styles.hero}>
          <div className={styles.burst} aria-hidden="true" />
          <h1 className={styles.title}><HypertonLogo size={120} layout="stacked" animated /></h1>
          <span className={`${styles.sfx} ${styles.sfxA}`} aria-hidden="true">KRAKA-THOOM!</span>
          <span className={`${styles.sfx} ${styles.sfxB}`} aria-hidden="true">WHOOSH</span>
        </div>
        <p className={styles.sub}>The city of heroes and villains. Your life starts on the morning train.</p>
      </div>
      <div className={styles.actions}>
        <Button size="lg" className={styles.wide} onClick={() => void start("new")} disabled={busy}>
          <Play size={18} /> Begin a new life
        </Button>
        <Button size="lg" variant="outline" className={styles.wide} onClick={() => void start("continue")} disabled={busy}>
          <History size={16} /> Continue saved life
        </Button>
        {note && <p className={styles.note} role="status">{note}</p>}
      </div>
      <LegalLinks />
    </div>
  );
}

/** Privacy and Terms are one tap away from the title screen (they live in the Floats launcher). */
function LegalLinks() {
  const sdk = floats();
  const base = sdk?.LAUNCHER_URL ?? `${location.origin}/FLOATS-ID/`;
  return (
    <nav className={styles.legal} aria-label="Legal">
      <a href={sdk?.legal?.privacy ?? `${base}legal/privacy.html`} target="_blank" rel="noopener">Privacy</a>
      <a href={sdk?.legal?.terms ?? `${base}legal/terms.html`} target="_blank" rel="noopener">Terms</a>
      {sdk?.privacy && <button type="button" onClick={() => void sdk.privacy?.open()}>Privacy choices</button>}
    </nav>
  );
}

/** True when this browser holds a playable life. */
function hasLocalLife(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    return Boolean(v?.state?.lore);
  } catch {
    return false;
  }
}
