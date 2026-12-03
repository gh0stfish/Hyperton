import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { History, Play } from "lucide-react";
import { Button } from "../components/Button";
import { HypertonLogo } from "../components/HypertonLogo";
import styles from "./_index.module.css";

/** Hyperton title screen: only the two ways to start or resume a life. */
export default function TitlePage() {
  const navigate = useNavigate();
  const [saved] = useState(hasSave);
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
        <Button size="lg" className={styles.wide} onClick={() => navigate("/floats-id?intent=new")}>
          <Play size={18} /> Begin a new life
        </Button>
        <Button size="lg" variant="outline" className={styles.wide} onClick={() => navigate("/floats-id?intent=continue")}>
          <History size={16} /> Continue saved life
        </Button>
      </div>
    </div>
  );
}

/** True when this browser holds a saved life (the local autosave or a Floats cloud slot marker). */
function hasSave(): boolean {
  try {
    return Boolean(localStorage.getItem("super-city-save") || localStorage.getItem("floats-active-save-slot"));
  } catch {
    return false;
  }
}
