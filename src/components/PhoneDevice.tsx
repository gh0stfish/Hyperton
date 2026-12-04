import { useEffect, useState } from "react";
import { ChevronLeft, Signal, Wifi, BatteryFull, Moon, Sun } from "lucide-react";
import { GameState, NEWS, formatGameTime } from "../helpers/gameEngine";
import { Giglance } from "./Giglance";
import { GiglanceLogo } from "./GiglanceLogo";
import { NewsApp } from "./NewsApp";
import { PowerWatch } from "./PowerWatch";
import { AppLogo } from "./AppIcons";
import type { PhoneAppId } from "./AppIcons";
import { BankApp } from "./BankApp";
import { CalendarApp } from "./CalendarApp";
import { HypeApp } from "./HypeApp";
import { PulseApp } from "./PulseApp";
import { formatDate } from "../helpers/hypertonCalendar";
import { hypeUnreadTotal } from "../helpers/hypeMessaging";
import { FoodApp } from "./FoodApp";
import { CallsApp } from "./CallsApp";
import { ScannerApp } from "./ScannerApp";
import styles from "./PhoneDevice.module.css";

export type AppId = "phone" | "messages" | "news" | "powerwatch" | "settings" | "bank" | "delivery" | "freelance" | "calendar" | "pulse" | "scanner";

interface PhoneProps {
  state: GameState;
  newsIndex: number;
  act: (id: string) => void;
  /** Pure state change with no time passing. Hype uses it: texting costs no time, energy or hunger. */
  hypeUpdate: (fn: (s: GameState) => GameState) => void;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  onClose: () => void;
  /** Open straight into an app (e.g. tapping the date in the HUD opens the Calendar). */
  initialApp?: AppId | null;
  /** Contact key to ring as soon as the Phone app opens. */
  initialDial?: string | null;
}

interface AppDef {
  id: AppId;
  label: string;
}

const GRID_APPS: AppDef[] = [
  { id: "calendar", label: "Calendar" },
  { id: "news", label: "News" },
  { id: "powerwatch", label: "Power Watch" },
  { id: "bank", label: "Bank" },
  { id: "delivery", label: "Food" },
  { id: "freelance", label: "Giglance" },
  { id: "pulse", label: "Pulse" },
  { id: "scanner", label: "Scanner" },
  { id: "settings", label: "Settings" },
];

const DOCK_APPS: AppDef[] = [
  { id: "phone", label: "Phone" },
  { id: "messages", label: "Hype" },
];

/** Apps that draw their own header, so the generic app bar and content area stay out of the way. */
const SELF_HEADED: AppId[] = ["phone", "freelance", "news", "powerwatch", "bank", "delivery", "calendar", "messages", "pulse", "scanner"];

export function PhoneDevice({ state, newsIndex, act, hypeUpdate, theme, setTheme, onClose, initialApp = null, initialDial = null }: PhoneProps) {
  const [app, setApp] = useState<AppId | null>(initialApp);
  const onCall = state.talk?.active?.mode === "call";
  // A call in progress always lives in the Phone app.
  useEffect(() => { if (onCall) setApp("phone"); }, [onCall]);
  // Locking the phone mid-call hangs up first.
  const close = () => { if (onCall) act("call:hangup"); onClose(); };

  const clock = formatGameTime(state.hour, state.timeFormat);
  const headline = state.headline || NEWS[newsIndex % NEWS.length];
  const unread = hypeUnreadTotal(state);

  const goHome = () => {
    setApp(null);
  };
  const openApp = (id: AppId) => setApp(id);

  const title = app === "news" ? "News" : app === "powerwatch" ? "Power Watch" : app === "bank" ? "Hyperton Bank" : app === "delivery" ? "Food Delivery" : app === "freelance" ? "Giglance" : "Settings";

  const renderIcon = (a: AppDef, showLabel: boolean) => (
    <button key={a.id} className={styles.app} aria-label={a.id === "messages" && unread > 0 ? `${a.label}, ${unread} unread` : a.label} onClick={() => openApp(a.id)}>
      <span className={styles.appIcon} style={{ ["--c" as string]: "transparent", padding: 0, overflow: "visible", position: "relative" }}>
        <span style={{ display: "block", overflow: "hidden", borderRadius: 14 }}>
          {a.id === "freelance" ? <GiglanceLogo size={54} /> : <AppLogo id={a.id as PhoneAppId} size={54} />}
        </span>
        {a.id === "messages" && unread > 0 && <span className={styles.iconBadge}>{unread > 9 ? "9+" : unread}</span>}
      </span>
      {showLabel && <span className={styles.appLabel}>{a.label}</span>}
    </button>
  );

  return (
    <div className={styles.backdrop} onClick={close}>
      <section className={styles.device} role="dialog" aria-modal="true" aria-label="Phone" onClick={(e) => e.stopPropagation()}>
        <span className={styles.volume} aria-hidden />
        <button className={styles.power} aria-label="Lock phone" onClick={close} />
        <div className={styles.screen}>
          <div className={styles.status}>
            <span className={styles.time}>{clock}</span>
            <span className={styles.island} aria-hidden />
            <span className={styles.statusIcons}>
              <Signal size={13} />
              <Wifi size={13} />
              <BatteryFull size={16} />
            </span>
          </div>

          {!app ? (
            <>
              <div className={styles.homeGrid}>{GRID_APPS.map((a) => renderIcon(a, true))}</div>
              <div className={styles.dock}>{DOCK_APPS.map((a) => renderIcon(a, false))}</div>
            </>
          ) : (
            <div className={styles.page} key={app} data-app={app}>
              {!SELF_HEADED.includes(app) && (
                <header className={styles.appBar}>
                  <button className={styles.back} onClick={goHome}>
                    <ChevronLeft size={18} />
                    Home
                  </button>
                  <h3>{title}</h3>
                  <span />
                </header>
              )}

              {app === "freelance" && <Giglance state={state} act={act} onHome={goHome} />}
              {app === "news" && <NewsApp state={state} onHome={goHome} />}
              {app === "powerwatch" && <PowerWatch state={state} onHome={goHome} />}
              {app === "bank" && <BankApp state={state} onHome={goHome} act={act} />}
              {app === "delivery" && <FoodApp state={state} act={act} onHome={goHome} />}
              {app === "calendar" && <CalendarApp state={state} onHome={goHome} />}
              {app === "messages" && <HypeApp state={state} hypeUpdate={hypeUpdate} act={act} onHome={goHome} />}
              {app === "phone" && <CallsApp state={state} act={act} onHome={goHome} dialKey={initialDial} />}
              {app === "pulse" && <PulseApp state={state} hypeUpdate={hypeUpdate} onHome={goHome} />}
              {app === "scanner" && <ScannerApp state={state} onHome={goHome} respond={(id) => { act(`patrol:respond:${id}`); onClose(); }} />}

              <div className={styles.content} hidden={SELF_HEADED.includes(app)}>


                {app === "news" && (
                  <div className={styles.newsCard}>
                    <span className={styles.sectionLabel}>BREAKING</span>
                    <p>{headline}</p>
                    <button className={styles.primaryBtn} onClick={() => act("news")}>Next headline · 1 hour</button>
                  </div>
                )}

                {app === "settings" && (
                  <>
                    <div className={styles.sectionLabel}>DISPLAY</div>
                    <div className={styles.segment} role="group" aria-label="Theme">
                      <button className={theme === "dark" ? styles.segOn : ""} onClick={() => setTheme("dark")}>
                        <Moon size={15} /> Dark
                      </button>
                      <button className={theme === "light" ? styles.segOn : ""} onClick={() => setTheme("light")}>
                        <Sun size={15} /> Light
                      </button>
                    </div>
                    <div className={styles.sectionLabel}>CLOCK FORMAT</div>
                    <div className={styles.segment} role="group" aria-label="Clock format">
                      <button className={state.timeFormat === "12h" ? styles.segOn : ""} onClick={() => act("clock:12h")}>12-hour</button>
                      <button className={state.timeFormat !== "12h" ? styles.segOn : ""} onClick={() => act("clock:24h")}>24-hour</button>
                    </div>
                    <div className={styles.sectionLabel}>ABOUT</div>
                    <div className={styles.row}>
                      <div className={styles.rowText}>
                        <strong>Hyperton</strong>
                        <span>{formatDate(state.day)} · {clock}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

            </div>
          )}

          <button className={styles.homeBar} aria-label={app ? "Go to home screen" : "Lock phone"} onClick={app ? (onCall ? close : goHome) : close}>
            <span />
          </button>
        </div>
      </section>
    </div>
  );
}
