import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { Zap, Radio, Map, MapPin, Users, ChartNoAxesCombined, Heart, BatteryCharging, Smile, Utensils, Menu as MenuIcon, Package, Home as HomeIcon, Settings } from "lucide-react";
import { Button } from "../components/Button";
import { LocationScene } from "../components/LocationScene";
import { PhoneDevice } from "../components/PhoneDevice";
import type { AppId } from "../components/PhoneDevice";
import { Entrepreneur } from "../components/Entrepreneur";
import { EmpirePanel } from "../components/EmpirePanel";
import { empireOf } from "../helpers/empire";
import { PeopleScreen } from "../components/PeopleScreen";
import { IncomingCall } from "../components/IncomingCall";
import { CityEventCard } from "../components/CityEventCard";
import { PowerAwakening, PowersPanel } from "../components/PowersPanel";
import { IdentityConfront } from "../components/IdentityPanel";
import { MissionCard } from "../components/MissionCard";
import { HeroStoryCard } from "../components/HeroStoryCard";
import { StoriesPanel, StorylineCard } from "../components/Storylines";
import { currentChapter, activeRuns } from "../helpers/storylines";
import { karmaLabel, karmaOf } from "../helpers/karma";
import { equipmentHint } from "../helpers/equipment";
import { NotebookPanel } from "../components/NotebookPanel";
import { HomeLifePanel } from "../components/BondsPanels";
import { HousingPanel } from "../components/HousingPanel";
import { creditOf } from "../helpers/housing";
import { exportSave, parseSaveFile, saveFileName } from "../helpers/saveFile";
import { play, setSoundOn, sfxFor, soundOn } from "../helpers/sound";
import { nextTextSize, reduceMotion, setReduceMotion, setTextSize, textSize } from "../helpers/prefs";
import { claimInheritance, clearInheritance, epithet, legacyOf, netWorth, passItOn } from "../helpers/legacy";
import { LifeStory } from "../components/LifeStory";
import { HeroPathGuide, HeroPathStrip } from "../components/HeroPath";
import { CrimePanel } from "../components/CrimePanel";
import { RegistrationPanel } from "../components/RegistrationPanel";
import { GovOfferCard } from "../components/GovOfferCard";
import { DISTRICTS, placeAccess, placeDisplayName, travelLock, hoursLabel } from "../helpers/world";
import { crimeOf, repTier } from "../helpers/crime";
import { registryOf } from "../helpers/registration";
import { nextStep } from "../helpers/heroPath";
import type { PathNav } from "../helpers/heroPath";
import { powerLabel } from "../helpers/heroSystem";
import { cityEvent } from "../helpers/cityEvents";
import { PlayerPortrait } from "../components/PlayerPortrait";
import { TutorialGuide } from "../components/TutorialGuide";
import { LoadingScreen } from "../components/LoadingScreen";
import type { ContactRef } from "../helpers/relationships";
import { buildContacts } from "../helpers/relationships";
import { ContactList, ContactProfile } from "../components/NpcViews";
import { TIERS } from "../helpers/generateLore";
import { AGE_STAGE_LABEL, getAgeStage, getAgeTraits } from "../helpers/ageTraits";
import { MONTHS, formatDateHud, formatDateShort, formatDate, holidayOn } from "../helpers/hypertonCalendar";
import { seasonOf, weatherOf } from "../helpers/cityLife";
import { getJob, getJobs, jobLock } from "../helpers/jobsData";
import { CAREER_COURSES, courseEligibility, nextCareerJobs } from "../helpers/careerProgression";
import {
  LOCATIONS,
  NEWS,
  GameEvent,
  GameSnapshot,
  GameState,
  StepResult,
  hydrate,
  newGameState,
  performAction,
  placeName,
  resolveAttack,
  resolveCityEvent,
  travelTo,
  isLocationOpen,
  SKILL_INFO,
  SKILL_KEYS,
  skillXpToNext,
  formatGameTime,
  formatNumber,
  resignFromJob,
} from "../helpers/gameEngine";
import styles from "./game.module.css";
import { toast } from "../helpers/toast";
import { getFloatsClient } from "../helpers/floatsClient";
import { ACTIVE_SLOT_KEY, achievementProgress, floats, saveMeta } from "../helpers/floats";
import { Glyph, IconText } from "../components/Glyph";

const SAVE_KEY = "super-city-save";
const PENDING_KEY = "super-city-pending";

function readSave(): GameSnapshot | null {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (data && data.state && data.state.lore) return { ...data, state: hydrate(data.state) } as GameSnapshot;
  } catch {
    // no usable save
  }
  return null;
}

/** The prologue hands the game everything the player decided; this turns it into a new life. */
let claimedInheritance = false;
function startFromPrologue(h: any): GameSnapshot {
  const snap = newGameState(h.name, h.lore, {
    gender: h.gender,
    age: h.age,
    origin: h.origin,
    nameDisclosure: h.nameDisclosure,
    guideNickname: h.guideNickname,
    birthday: h.birthday,
    leverChoice: h.leverChoice,
    appearance: h.appearance,
    opening: "prologue",
  });
  // Legacy mode: an heir picks up what the last life left behind.
  const letter = claimInheritance(snap.state);
  if (letter) { claimedInheritance = true; snap.entries = [...snap.entries, letter]; }
  return snap;
}

function loadInitial(routeState: any): GameSnapshot | null {
  if (routeState && routeState.lore) return startFromPrologue(routeState);
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    if (pending && pending.lore) return startFromPrologue(pending);
  } catch {
    // ignore
  }
  return readSave();
}

const clampPct = (n: number) => Math.max(0, Math.min(100, n));

interface Travel {
  emoji: string;
  label: string;
  msg: string;
  ms: number;
  key: number;
}

function GameScreen() {
  const location = useLocation();
  const navigate = useNavigate();
  const [snap, setSnap] = useState<GameSnapshot | null>(() => loadInitial(location.state));
  const snapRef = useRef<GameSnapshot | null>(snap);
  snapRef.current = snap;
  const [view, setView] = useState<"scene" | "map" | "people" | "menu">("scene");
  const [menuPage, setMenuPage] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<ContactRef | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">(() => { try { return localStorage.getItem("hyperton-theme") === "light" ? "light" : "dark"; } catch { return "dark"; } });
  const [traveling, setTraveling] = useState<Travel | null>(null);
  const [event, setEvent] = useState<GameEvent | null>(null);
  const [activityResult, setActivityResult] = useState<{ title: string; body: string; changes: string[] } | null>(null);
  const [phone, setPhone] = useState<{ open: boolean; app: AppId | null; dial?: string | null }>({ open: false, app: null });
  const [confirmNew, setConfirmNew] = useState(false);
  const [careerPerson, setCareerPerson] = useState<{ id: string; name: string; title: string; role: "boss" | "colleague" } | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  useEffect(() => {
    try {
      localStorage.removeItem(PENDING_KEY);
      if (claimedInheritance) { clearInheritance(); claimedInheritance = false; }
    } catch {
      // ignore
    }
    if (location.state) navigate("/game", { replace: true, state: null });
  }, []);

  useEffect(() => {
    if (!snap) navigate("/", { replace: true });
  }, [snap]);

  useEffect(() => {
    if (!snap) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
    } catch {
      // autosave unavailable
    }
  }, [snap]);

  // Floats ID: while signed in, mirror the autosave into this life's cloud slot (a moment after
  // the last change, so a burst of actions is one upload) and report achievement progress.
  const [floatsUser, setFloatsUser] = useState(() => floats()?.user ?? null);
  useEffect(() => {
    const sdk = floats();
    if (!sdk) return;
    return sdk.onAuth((user) => {
      // Signing in mid-life saves this life to the account from now on.
      if (user && !localStorage.getItem(ACTIVE_SLOT_KEY) && snapRef.current) {
        localStorage.setItem(ACTIVE_SLOT_KEY, crypto.randomUUID());
        toast.success("This life now saves to your Floats ID.");
      }
      setFloatsUser(user);
    });
  }, []);

  useEffect(() => {
    if (!snap) return;
    const timer = window.setTimeout(async () => {
      // The first time achievements run on a device, credit earlier progress quietly instead of a toast burst.
      floats()?.achievements.update(achievementProgress(snap.state), { silent: !localStorage.getItem("floats.achievements.hyperton") });
      const slotId = localStorage.getItem(ACTIVE_SLOT_KEY);
      const user = floats()?.user;
      if (!slotId || !user) return;
      try {
        const sb = await getFloatsClient();
        const { error } = await sb.from("hyperton_saves").upsert({
          id: slotId,
          user_id: user.id,
          save_data: snap,
          meta: saveMeta(snap),
          updated_at: new Date().toISOString(),
        }, { onConflict: "id" });
        if (error) console.error("Floats cloud save failed:", error.message);
      } catch (error) {
        console.error("Floats cloud sync unavailable:", error);
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [snap, floatsUser]);

  if (!snap) return null;
  const s: GameState = snap.state;
  const weather = weatherOf(s);
  const holiday = holidayOn(s.day);
  const lore = s.lore;
  const tier = TIERS[lore.tierIndex];
  const job = getJob(s.job, lore);
  const careerExperience = (s.employment?.experience || 0) + (s.employmentHistory || []).reduce((sum, record) => sum + (record.experience || 0), 0);
  const careers = getJobs(lore).map((option) => ({ job: option, lock: jobLock(option, { lore, reputation: s.reputation, fitness: s.fitness, skills: s.skills, qualifications: s.qualifications, experience: careerExperience }) }));
  const admitted = s.hospitalUntil > 0;
  const showMap = view === "map" && !admitted;
  const showPeople = view === "people";
  const showMenu = view === "menu";

  const commit = (res: StepResult, actionId = "") => {
    const cur = snapRef.current;
    if (!cur) return;
    const before = cur.state;
    const next: GameSnapshot = {
      state: res.state,
      newsIndex: res.newsIndex >= 0 ? res.newsIndex : cur.newsIndex,
      entries: [...cur.entries, ...res.logs].slice(-100),
    };
    snapRef.current = next;
    setSnap(next);
    if (actionId) { const s = sfxFor(before, res.state, { failed: res.state === before, event: !!res.event }); if (s) play(s); }
    const feedback = res.logs.filter(Boolean).slice(0, 2).join(" ");
    // Conversations and calls show their own results (speech bubbles); only surface problems and side effects.
    // A cape encounter's outcome reads best as a single long toast.
    if (actionId.startsWith("story:")) {
      if (feedback) toast(res.logs[0], { duration: 8000 });
      return;
    }
    const talkAction = res.quiet || actionId.startsWith("talk:") || actionId.startsWith("call:") || actionId.startsWith("patrol:");
    if (talkAction) {
      if (!res.quiet && feedback) toast.error(feedback, { duration: 4500 });
      else if (res.quiet && /didn't pick up|declined|No answer|hang up on|ended \(/.test(res.logs[0] || "")) toast(res.logs[0], { duration: 3500 });
      for (const extra of res.logs.slice(1).filter(Boolean)) toast(extra, { duration: 4500 });
      if (res.event) setEvent(res.event);
      return;
    }
    // Choosing a power or learning a technique takes no time: a toast is enough.
    if (/^power:(choose|unlock)/.test(actionId)) {
      if (res.state === before || /locked|isn't|doesn't|already|choose/i.test(feedback) && res.state.hero === before.hero) toast.error(feedback, { duration: 4000 });
      else toast.success(feedback, { duration: 5000 });
      return;
    }
    if (feedback) {
      const failed = /closed|too exhausted|too tired|needs? \d+ energy|needs? \$|need \$|can't|cannot|only .* at|already done|already a |not available|aren't qualified|no groceries|don't have|won't let|must finish|not open|not enough|travel to .* first|you are still being treated|doesn't offer|reach .* level/i.test(feedback);
      if (failed) toast.error(feedback, { duration: 5000 });
      else if (/\+\d+ XP|earn \$|earned \$|relationship|travel to|travel|complete a shift|perform|lesson|practis|practice|cook a meal|restored|discharged|meet /i.test(feedback)) toast.success(feedback, { duration: 4500 });
    }
    if (res.event) setEvent(res.event);
    // Turn the actual engine result into a single readable event card. This is presentation-only:
    // all stat changes have already been applied by the engine exactly once.
    if (res.logs.length && !res.event && res.state !== before) {
      const meaningful = res.logs.filter(Boolean);
      const changes: string[] = [];
      for (const [label, oldValue, newValue, suffix] of [
        ["Health", before.health, res.state.health, "%"], ["Energy", before.energy, res.state.energy, "%"],
        ["Fullness", before.hunger, res.state.hunger, "%"], ["Happiness", before.happiness, res.state.happiness, "%"],
        ["Money", before.money, res.state.money, ""], ["Reputation", before.reputation, res.state.reputation, ""]
      ] as [string, number, number, string][]) {
        // Stats are fractional under the hood (hourly drain); the report shows whole numbers only.
        const delta = Math.round(newValue - oldValue);
        if (delta) changes.push(`${delta > 0 ? "+" : "−"}${label === "Money" ? "$" : ""}${formatNumber(Math.abs(delta))}${suffix} ${label}`);
      }
      setActivityResult({ title: res.state.dead ? "LIFE-CHANGING EVENT" : /refus|scoff|reject|declin|doesn't|won't/i.test(meaningful.join(" ")) ? "EVENT OUTCOME" : "ACTIVITY COMPLETE", body: meaningful.join(" "), changes });
    }
    if (res.state.hospitalUntil > 0) setView("scene");
  };

  const act = (id: string) => {
    const cur = snapRef.current;
    if (!cur) return;
    const stage = cur.state.tutorialStage;
    if (cur.state.pendingWorkplaceEvent && !id.startsWith("workevent:")) { toast.error("Handle the workplace situation before continuing your day.", { duration: 3000 }); return; }
    // While Leadtool is treating you to breakfast, the only real decision is what to order.
    if (stage === "meal" && !id.startsWith("leadtool:") && !id.startsWith("item:inspect:") && id !== "news") { toast.error("Leadtool: breakfast first, everything else later.", { duration: 3000 }); return; }
    commit(performAction(cur.state, cur.newsIndex, id), id);
  };

  /** Open the phone and ring someone (from a profile's Call button). */
  const callContact = (c: ContactRef) => setPhone({ open: true, app: "phone", dial: c.key });

  /** Hype (texting): a pure state change. It never advances time and never touches energy or hunger. */
  const hypeUpdate = (fn: (state: GameState) => GameState) => {
    const cur = snapRef.current;
    if (!cur || cur.state.dead) return;
    const next = fn(cur.state);
    if (next === cur.state) return;
    const snapNext: GameSnapshot = { ...cur, state: next };
    snapRef.current = snapNext;
    setSnap(snapNext);
  };

  // The hero/villain path's buttons: do the action, travel, open a menu page or a phone app.
  const followPath = (nav: PathNav) => {
    if (nav.kind === "act") {
      act(nav.id);
      if (nav.id === "path:hide") toast("Hidden. The path is always under Menu, Hero or villain.", { duration: 4000 });
    }
    else if (nav.kind === "travel") { setView("scene"); goTo(nav.place); }
    else if (nav.kind === "menu") { setView("menu"); setMenuPage(nav.page); }
    else setPhone({ open: true, app: nav.app });
  };
  const openPathGuide = () => { setView("menu"); setMenuPage("Hero or villain"); };

  const goTo = (id: string) => {
    const cur = snapRef.current;
    if (!cur || traveling) return;
    const stage = cur.state.tutorialStage;
    const targetAllowed = stage === "meal" ? id === cur.state.location : stage === "jobber" ? id === "jobber" || id === cur.state.location : stage === "home" ? id === "home" || id === cur.state.location : true;
    if (!targetAllowed) { toast.error(stage === "meal" ? "Leadtool: eat first. The city isn't going anywhere." : stage === "jobber" ? "Leadtool: Jobber's Office first. I'll show you the rest after." : "Leadtool: home is where we're headed. Trust me.", { duration: 3000 }); return; }
    if (cur.state.hospitalUntil > 0) {
      commit({ state: cur.state, newsIndex: -1, logs: ["The doctors won't let you leave yet."] });
      return;
    }
    const loc = LOCATIONS.find((p) => p.id === id) || LOCATIONS[0];
    setTraveling({
      emoji: loc.emoji,
      label: id === cur.state.location ? `Heading back into ${loc.name}` : `Traveling to ${loc.name}`,
      msg: loc.travel[Math.floor(Math.random() * loc.travel.length)],
      ms: 1600,
      key: Date.now(),
    });
    setTimeout(() => {
      const c = snapRef.current;
      if (c) {
        commit(travelTo(c.state, id));
      }
      setView("scene");
      setTraveling(null);
    }, 1600);
  };

  const leave = () => {
    if (traveling) return;
    if (s.tutorialStage === "meal") { toast.error("Leadtool: eat first. The city isn't going anywhere.", { duration: 3000 }); return; }
    setTraveling({ emoji: "🗺️", label: "Heading to the city map", msg: "Checking the skyline…", ms: 900, key: Date.now() });
    setTimeout(() => {
      setView("map");
      setTraveling(null);
    }, 900);
  };

  const answerCityEvent = (choice: string) => {
    const cur = snapRef.current;
    const ev = event;
    setEvent(null);
    if (cur && ev?.type === "city") {
      commit(resolveCityEvent(cur.state, ev.id, choice));
      const title = cityEvent(ev.id)?.title.toUpperCase();
      if (title) setActivityResult((r) => (r ? { ...r, title } : r));
    }
  };

  const answerAttack = (choice: string) => {
    const cur = snapRef.current;
    setEvent(null);
    if (cur) commit(resolveAttack(cur.state, choice));
  };

  useEffect(() => {
    if (event || (snap?.state.notices.length ?? 0) > 0 || snap?.state.dead) setActivityResult(null);
  }, [event, snap?.state.notices.length, snap?.state.dead]);

  const log = (msg: string, state = s) => {
    const next = { ...snap, state, entries: [...snap.entries, msg].slice(-100) };
    snapRef.current = next;
    setSnap(next);
  };

  const save = () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
      log("Game saved in this browser.");
    } catch {
      log("Saving is not available in this browser session.");
    }
  };

  const dismissMedicalNotice = () => {
    const cur = snapRef.current;
    if (!cur || cur.state.notices.length === 0) return;
    const next: GameSnapshot = { ...cur, state: { ...cur.state, notices: cur.state.notices.slice(0, -1) } };
    snapRef.current = next;
    setSnap(next);
  };

  const load = () => {
    const data = readSave();
    if (data) {
      const next = { ...data, entries: ["Saved life loaded. Welcome back.", ...data.entries].slice(0, 100) };
      snapRef.current = next;
      setSnap(next);
      setView("scene");
    } else log("No saved game was found in this browser.");
  };

  const fileInput = useRef<HTMLInputElement | null>(null);
  const [sound, setSound] = useState(soundOn);
  const [size, setSize] = useState(textSize);
  const [calm, setCalm] = useState(reduceMotion);
  const downloadSave = () => {
    const cur = snapRef.current;
    if (!cur) return;
    try {
      const url = URL.createObjectURL(new Blob([exportSave(cur)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = saveFileName(cur);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      log("Save file downloaded. Keep it somewhere safe; you can load it on any device.");
    } catch {
      log("This browser couldn't create the save file.");
    }
  };
  const importSave = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseSaveFile(await file.text());
    if (!parsed.ok) { toast.error(parsed.error, { duration: 5000 }); return; }
    const next = { ...parsed.snapshot, entries: [`Loaded ${parsed.snapshot.state.name}'s life from a save file.`, ...parsed.snapshot.entries].slice(0, 100) };
    snapRef.current = next;
    setSnap(next);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(next)); } catch { /* Playing still works without the browser save. */ }
    toast.success(`Welcome back, ${next.state.name}.`, { duration: 4000 });
    setView("scene");
  };

  // Retire this life: into the Hall of Lives, the browser save is cleared so it can't be replayed for a second
  // inheritance, and the heir starts through the prologue.
  const passOn = () => {
    const cur = snapRef.current;
    if (!cur) return;
    passItOn(cur.state);
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem("floats-active-save-slot"); } catch { /* Ignore. */ }
    navigate("/");
  };

  const newLife = () => {
    if (!confirmNew) {
      setConfirmNew(true);
      setTimeout(() => setConfirmNew(false), 4000);
      return;
    }
    localStorage.removeItem(ACTIVE_SLOT_KEY);
    navigate("/");
  };

  const stats = [
    { icon: "💵", label: "Money", value: `$${s.money.toLocaleString()}`, meter: s.money <= 0 ? 0 : Math.min(100, Math.round(Math.log10(s.money + 1) * 20)), color: "var(--gold)" },
    { icon: "❤️", label: "Health", value: `${s.health}%`, meter: s.health, color: "var(--error)" },
    { icon: "⚡", label: "Energy", value: `${Math.round(s.energy)}%`, meter: s.energy, color: "var(--info)" },
    { icon: "🍽️", label: "Fullness", value: `${s.hunger}%`, meter: s.hunger, color: "var(--chart-color-4)" },
    { icon: "😊", label: "Happiness", value: `${s.happiness}%`, meter: s.happiness, color: "var(--success)" },
    { icon: "⭐", label: "Reputation", value: String(s.reputation), meter: s.reputation, color: "var(--violet)" },
    { icon: "💪", label: "Fitness", value: String(s.fitness), meter: Math.min(100, Math.max(0, s.fitness * 10)), color: "var(--info)" },
    { icon: "✨", label: "Powers", value: powerLabel(s), meter: s.hero?.power ? Math.round((s.hero.level / 10) * 100) : s.powers ? 10 : 0, color: "var(--violet)" },
  ];

  const attackChoices = [
    { id: "run", label: "🏃 Run for cover", hint: "Safest option" },
    { id: "help", label: "🆘 Help civilians", hint: "Big reputation, real risk" },
    { id: "film", label: "📱 Film it", hint: "Could go viral. Or not." },
    ...(s.powers ? [{ id: "fight", label: "✨ Use your power", hint: "Hold her off" }] : []),
  ];
  return (
    <div className={`${styles.wrap} ${theme === "light" ? "hx-light" : ""}`}>
      <Helmet>
        <title>{s.dead ? "Hyperton | Life Ended" : "Hyperton | Life"}</title>
      </Helmet>

      {s.dead && (
        <div className={styles.eventBack} style={{ zIndex: 1000, position: "fixed", inset: 0, background: "rgba(5,7,14,.96)", display: "grid", placeItems: "center", padding: 20 }}>
          <section className={styles.eventCard} role="dialog" aria-modal="true" aria-label="Life ended" style={{ width: "min(100%, 520px)", textAlign: "center", border: "1px solid rgba(255,90,90,.55)" }}>
            <div className={styles.role}>LIFE ENDED · {formatDate(s.deathDay || s.day).toUpperCase()}</div>
            <div style={{ fontSize: 54, margin: "8px 0" }}><Glyph e="🕯️" /></div>
            <h2 className={styles.h2}>The story ends here, {s.name}.</h2>
            <p className={styles.eventText}>You died from {s.deathCause || "a life-threatening condition"}. Ignoring severe health warnings for too long can end a life in Hyperton. This character's story is now permanently over.</p>
            <p className={styles.eventText}><b>{epithet(s)}</b> · {s.day} days · {Object.keys(legacyOf(s).unlocked).length} achievements · estate ${Math.max(0, netWorth(s)).toLocaleString()}</p>
            <div className={styles.eventChoices}>
              <Button onClick={passOn}>Pass it on to an heir</Button>
              <Button variant="outline" onClick={() => navigate("/")}>Start a new life</Button>
              <Button variant="outline" onClick={save}>Save this life record</Button>
            </div>
            <p className={styles.notice}>Your previous save remains available if you choose to load it, but this character cannot continue taking actions.</p>
          </section>
        </div>
      )}

      {traveling && !s.dead && (
        <div className={styles.travel} key={traveling.key}>
          <div className={styles.travelEmoji}><Glyph e={traveling.emoji} /></div>
          <div className={styles.travelLabel}>{traveling.label}</div>
          <div className={styles.travelMsg}>{traveling.msg}</div>
          <div className={styles.travelBar}>
            <div style={{ animationDuration: `${traveling.ms}ms` }} />
          </div>
        </div>
      )}

      {s.pendingWorkplaceEvent && !traveling && !s.dead && (
        <div className={styles.eventBack}>
          <section className={styles.eventCard} role="dialog" aria-modal="true" aria-label="Workplace event">
            <div className={styles.role}>WORKPLACE · {s.pendingWorkplaceEvent.kind.toUpperCase()} · {s.pendingWorkplaceEvent.severity.toUpperCase()}</div>
            <h2 className={styles.h2}>{s.pendingWorkplaceEvent.title}</h2>
            <p className={styles.eventText}>{s.pendingWorkplaceEvent.description}</p>
            <p className={styles.notice}>Your decision can affect your work score, relationships, reputation, warnings, and in serious cases, your employment.</p>
            <div className={styles.eventChoices}>
              {s.pendingWorkplaceEvent.choices.map((choice, index) => (
                <Button key={`${s.pendingWorkplaceEvent!.id}-${index}`} variant="secondary" className={styles.choice} onClick={() => act(`workevent:${index}`)}>
                  <strong><IconText text={choice.label} /></strong>
                </Button>
              ))}
            </div>
          </section>
        </div>
      )}

      {!s.dead && !traveling && !event && <PowerAwakening state={s} act={act} />}
      {!s.dead && !traveling && !event && s.hospitalUntil === 0 && s.hero?.patrol?.mission && <MissionCard state={s} act={act} />}
      {!s.dead && !traveling && !event && !s.pendingWorkplaceEvent && s.hero?.power && <IdentityConfront state={s} act={act} />}
      {!s.dead && !traveling && !event && s.hospitalUntil === 0 && !s.hero?.patrol?.mission && !s.hero?.confront && s.hero?.story?.beat && <HeroStoryCard state={s} act={act} />}
      {!s.dead && !traveling && !event && s.hospitalUntil === 0 && !s.pendingWorkplaceEvent && !s.hero?.patrol?.mission && !s.hero?.confront && !s.hero?.story?.beat && !activityResult && s.notices.length === 0 && currentChapter(s) && <StorylineCard state={s} act={act} />}

      {event && event.type === "city" && !traveling && (
        <CityEventCard state={s} event={event} onChoose={answerCityEvent} />
      )}

      {event && event.type === "attack" && !traveling && (
        <div className={styles.eventBack}>
          <div className={styles.eventCard}>
            <div className={styles.role}>BREAKING</div>
            <h2 className={styles.h2}><Glyph e="⚠️" /> The Wraith attacks {event.where}!</h2>
            <p className={styles.eventText}>Screams. Smoke. A shadowy figure tears a lamppost from the ground. Sentinel is on the way, but not yet. What do you do?</p>
            <div className={styles.eventChoices}>
              {attackChoices.map((c) => (
                <Button key={c.id} variant="secondary" className={styles.choice} onClick={() => answerAttack(c.id)}>
                  <strong><IconText text={c.label} /></strong>
                  <small>{c.hint}</small>
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activityResult && !traveling && !event && s.notices.length === 0 && !s.dead && (
        <div className={styles.eventBack} style={{ zIndex: 180, padding: "max(16px, env(safe-area-inset-top)) 16px max(96px, env(safe-area-inset-bottom))", overflowY: "auto" }}>
          <section className={styles.eventCard} role="dialog" aria-modal="true" aria-label={activityResult.title} style={{ width: "min(100%, 560px)", maxHeight: "min(82dvh, 760px)", overflowY: "auto", padding: "clamp(20px, 5vw, 32px)" }}>
            <div className={styles.role}>HYPERTON · EVENT REPORT</div>
            <h2 className={styles.h2} style={{ fontSize: "clamp(20px, 5vw, 28px)", lineHeight: 1.2, marginTop: 8 }}>{activityResult.title}</h2>
            <p className={styles.eventText} style={{ fontSize: "clamp(15px, 3.7vw, 18px)", lineHeight: 1.6 }}>{activityResult.body}</p>
            {activityResult.changes.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, margin: "18px 0" }}>
              {activityResult.changes.map((change) => <div key={change} style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 9, background: "var(--surface)" }}>{change}</div>)}
            </div>}
            <div className={styles.eventChoices}><Button onClick={() => setActivityResult(null)}>Continue</Button></div>
          </section>
        </div>
      )}

      {s.notices.length > 0 && !traveling && !event && (
        <div className={styles.eventBack}>
          <div className={styles.eventCard} role="dialog" aria-modal="true" aria-label={s.notices[s.notices.length - 1].title}>
            <div className={styles.role}>{s.notices[s.notices.length - 1].kind.toUpperCase()}</div>
            <h2 className={styles.h2}>{s.notices[s.notices.length - 1].title}</h2>
            <p className={styles.eventText}>{s.notices[s.notices.length - 1].body}</p>
            <div className={styles.eventChoices}>
              <Button onClick={dismissMedicalNotice}>Continue</Button>
              {s.notices[s.notices.length - 1].kind === "critical" && <Button variant="outline" onClick={() => { dismissMedicalNotice(); setView("map"); }}>Find help on map</Button>}
            </div>
          </div>
        </div>
      )}

      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.logoMark}>
            <Zap size={18} />
          </span>
          <div>
            <h1 className={styles.title}>HYPERTON</h1>
            <button className={styles.profileTrigger} onClick={() => setProfileOpen(true)} aria-label={`Open ${s.name}'s profile`}>
              <strong>{s.name}</strong><span className={styles.profileChevron}><Glyph e="↗" /></span>
            </button>
            <div className={styles.topIdentity}>
              <span>{s.hero?.power ? powerLabel(s).split(" · ")[0].toUpperCase() : s.powers ? "AWAKENED" : "CIVILIAN"} · LVL {s.level}</span>
              <span className={styles.topClass} style={{ color: tier.color }}>{tier.name}</span>
            </div>
          </div>
        </div>
        <div className={styles.hudChips}>
          <div className={styles.chipGold}><Glyph e="💵" /> ${s.money.toLocaleString()}</div>
          <div className={styles.pill} title={`${weather.label}, ${seasonOf(s.day)}${holiday ? ` · ${holiday.name}` : ""}. ${weather.line}`} aria-label={`Weather: ${weather.label}`}>
            <Glyph e={weather.icon} /> {weather.label.toUpperCase()}{holiday && <> · <Glyph e="🎉" /> {holiday.name.toUpperCase()}</>}
          </div>
          <button
            className={styles.pill}
            onClick={() => setPhone({ open: true, app: "calendar" })}
            aria-label={`${formatDate(s.day)}, ${formatGameTime(s.hour, s.timeFormat)}. Open Calendar`}
          >
            {formatDateHud(s.day).toUpperCase()} · {formatGameTime(s.hour, s.timeFormat)}
          </button>
        </div>
      </header>

      {profileOpen && <div className={styles.profileBackdrop} onClick={() => setProfileOpen(false)}>
        <section className={styles.profileModal} role="dialog" aria-modal="true" aria-label={`${s.name}'s profile`} onClick={(e) => e.stopPropagation()}>
          <div className={styles.profileModalHead}>
            {s.appearance ? <PlayerPortrait name={s.name} appearance={s.appearance} size={64} /> : <div className={styles.profileAvatar}>{s.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</div>}
            <div className={styles.profileModalName}><span className={styles.profileKicker}>CIVILIAN DOSSIER</span><h2>{s.name}</h2><p>{s.hero?.power ? powerLabel(s).toUpperCase() : s.powers ? "AWAKENED" : "CIVILIAN"} · LEVEL {s.level}</p></div>
            <button className={styles.profileClose} onClick={() => setProfileOpen(false)} aria-label="Close profile">×</button>
          </div>
          <div className={styles.profileStatsStrip}>
            <div><span>CLASS</span><strong style={{ color: tier.color }}>{tier.name}</strong></div>
            <div><span>CASH</span><strong>${s.money.toLocaleString()}</strong></div>
            <div><span>XP</span><strong>{s.xp}/30</strong></div>
          </div>
          <div className={styles.profileModalSection}><h3>CHARACTER DETAILS</h3><p>{[s.gender, `Age ${s.age}`, `Looks ${Math.round(s.looks)}/100`].filter(Boolean).join(" · ")}</p><p className={styles.profileMuted}>Birthday: {s.birthday.dayOfMonth} {MONTHS[s.birthday.monthIndex]} · {s.origin === "home" ? "Hyperton is home" : s.origin === "returning" ? "Returned to Hyperton" : "New to Hyperton"}</p></div>
          <div className={styles.profileModalSection}><h3>{AGE_STAGE_LABEL[getAgeStage(s.age)].toUpperCase()}</h3>{getAgeTraits(s.age).map((t) => <p key={t.id}><strong><Glyph e={t.emoji} /> {t.name}</strong> <span className={styles.profileMuted}>· {t.blurb}</span></p>)}</div>
          <div className={styles.profileModalSection}><h3>THE STORY SO FAR</h3><p>{lore.backstory}</p></div>
          <div className={styles.profileModalSection}><h3>WORK</h3><p><strong>{job.name}</strong> · ${s.employment?.salary ?? job.pay} per shift</p><p className={styles.profileMuted}>{job.place === "home" ? "Works from home" : `Workplace: ${placeName(job.place)}`}</p></div>
          <div className={styles.profileModalSection}><h3>FAMILY & HOUSEHOLD</h3><p>{lore.household}</p><p className={styles.profileMuted}>{lore.parents.join(" · ")}{lore.siblings.length ? ` · ${lore.siblings.map((x) => `${x.name} (${x.relation})`).join(" · ")}` : " · Only child"}</p></div>
          <div className={styles.profileXp}><div><span>EXPERIENCE</span><strong>{s.xp} / 30 XP</strong></div><div className={styles.xpTrack}><i style={{ width: `${Math.min(100, s.xp / 30 * 100)}%` }} /></div></div>
        </section>
      </div>}

      {view === "scene" && <div className={styles.ticker}>
        <Radio size={14} />
        <span>{s.headline || NEWS[snap.newsIndex % NEWS.length]}</span>
      </div>}

      <TutorialGuide state={s} act={act} />

      {showMenu ? (
        <section className={`${styles.card} ${styles.statsPage}`}>
          {menuPage ? <>
            <div className={styles.row}><Button size="sm" variant="ghost" onClick={() => setMenuPage(null)}><Glyph e="←" /> All menu items</Button><h2 className={styles.h2}>{menuPage}</h2></div>
            {menuPage === "Profile" && <div className={styles.menuSection}><div className={styles.inventoryItem}><span><Glyph e="🪪" /></span><div><strong>{s.name} · Level {s.level}</strong><small>{powerLabel(s)} · {tier.name} · {job.name}</small></div><Button size="sm" variant="outline" onClick={() => setProfileOpen(true)}>View profile</Button></div></div>}
            {menuPage === "Powers" && <div className={styles.menuSection}><PowersPanel state={s} act={act} /></div>}
            {menuPage === "Notebook" && <div className={styles.menuSection}><NotebookPanel state={s} act={act} /></div>}
            {menuPage === "Inventory" && <div className={styles.menuSection}>{s.inventory.length ? s.inventory.map((item, i) => <div className={styles.inventoryItem} key={`${item.id}-${i}`}><span><Glyph e={item.emoji} /></span><div><strong>{item.name}</strong><small>{item.desc}{item.faulty ? " · Faulty / unreliable" : ""} · {item.reusable ? "Reusable" : item.consumable ? "Consumable" : "Keepsake"}{equipmentHint(item) ? ` · ${equipmentHint(item)}` : ""}</small><div className={styles.contactActions}><Button size="sm" variant="outline" onClick={() => act(`item:inspect:${item.id}`)}>Inspect</Button>{(item.category === "Food" || item.id.startsWith("scratch-") || item.id.startsWith("pawn_guitar-") || item.id.startsWith("pawn_drum-") || item.id.startsWith("pawn_laptop-") || item.reusable || !!equipmentHint(item)) && <Button size="sm" onClick={() => act(`item:use:${item.id}`)}>{item.category === "Food" ? "Eat" : item.id.startsWith("pawn_guitar-") || item.id.startsWith("pawn_drum-") ? "Play / practise" : "Use"}</Button>}<Button size="sm" variant="ghost" onClick={() => act(`item:sell:${item.id}`)}>Sell · ${Math.max(1, Math.round(item.resaleValue ?? item.price * 0.35))}</Button></div></div></div>) : <p className={styles.menuHint}>Your inventory is empty. Instruments and other reusable items stay here until you sell or discard them.</p>}</div>}
            {menuPage === "Your diary" && <div className={styles.menuSection}>
              <p className={styles.menuHint}>A record of what you've done so far in this life. New entries appear as you take actions.</p>
              {snap.entries.length ? [...snap.entries].reverse().map((entry, i) => <div className={styles.inventoryItem} key={`${i}-${entry}`}><span><Glyph e="📖" /></span><div><strong>Past activity · {snap.entries.length - i}</strong><small>{entry}</small></div></div>) : <p className={styles.menuHint}>Your diary is empty for now. Go live a little.</p>}
            </div>}
            {menuPage === "Medical records" && <div className={styles.menuSection}>
              {s.conditions.length === 0 && <p className={styles.menuHint}>No active conditions recorded. Keep eating and sleeping regularly.</p>}
              {s.conditions.map((condition) => <div className={styles.inventoryItem} key={condition.id}><span><Glyph e="🩺" /></span><div><strong>{condition.diagnosed ? condition.id.replaceAll("_", " ") : "Unidentified symptoms"} · {(["mild", "moderate", "severe", "critical"] as const)[condition.severity]}</strong><small>{condition.diagnosed ? "Diagnosed" : "Not yet diagnosed"} · {condition.treatedUntil > 0 ? `Treatment until game hour ${condition.treatedUntil}` : "Not in treatment"} · Remedies tried: {condition.remediesTried.length}</small></div></div>)}
              {s.medicalHistory.slice().reverse().map((entry, i) => <div className={styles.inventoryItem} key={`${entry.id}-${entry.endedAt}-${i}`}><span><Glyph e="✓" /></span><div><strong>{entry.name} · treated</strong><small>{entry.how}</small></div></div>)}
              <p className={styles.menuHint}>Visit the hospital for a diagnosis and treatment recommendations. Unconfirmed conditions are shown as symptoms in the game.</p>
            </div>}
            {menuPage === "Properties & housing" && <div className={styles.menuSection}><HousingPanel state={s} act={act} /><HomeLifePanel state={s} act={act} /></div>}
            {menuPage === "Qualifications & training" && <div className={styles.menuSection}>
              <div className={styles.careerBlock}><h3>QUALIFICATIONS & TRAINING</h3>
                <p className={styles.menuHint}>Skills and formal credentials are separate. Complete courses at the listed institution to earn recognised qualifications. A dedicated School location will be added later; for now, this section keeps your training and credentials together.</p>
                <div className={styles.inventoryItem}><span><Glyph e="🎓" /></span><div><strong>Your qualifications</strong><small>{s.qualifications.length ? s.qualifications.map(id=>CAREER_COURSES.find(course=>course.qualificationId===id)?.name||id.replaceAll("_"," ")).join(" · ") : "No formal qualifications yet"}</small></div></div>
                {CAREER_COURSES.map(course=>{const earned=s.qualifications.includes(course.qualificationId);const missing=courseEligibility(course,s.skills,s.qualifications);return <div className={styles.inventoryItem} key={course.id}><span><Glyph e="📘" /></span><div><strong>{course.name}{earned?" · Earned":""}</strong><small>{course.institution} · {course.durationHours} study hours · ${course.cost} · {missing.length ? "Requires "+missing.join(", ") : "Entry requirements met"}</small><small>{course.mandatoryFor?.length ? "Required for "+course.mandatoryFor.join(", ") : course.preferredFor?.length ? "Preferred for "+course.preferredFor.join(", ") : "Optional professional development"}</small></div>{!earned && <Button size="sm" variant="outline" disabled={missing.length>0 || s.money<course.cost} onClick={()=>{if(s.location!==course.venue){goTo(course.venue);setView("scene");}else act("course:"+course.id);}}>{s.location===course.venue?"Enrol":"Go to institution"}</Button>}</div>;})}
              </div>
            </div>}
            {menuPage === "Entrepreneur" && <div className={styles.menuSection}><Entrepreneur state={s} onChange={(next, message) => { const cur = snapRef.current; if (!cur || cur.state.dead) return; const updated = { ...cur, state: next, entries: message ? [...cur.entries, message].slice(-100) : cur.entries }; snapRef.current = updated; setSnap(updated); }} /></div>}
            {menuPage === "Empire" && <div className={styles.menuSection}><EmpirePanel state={s} act={act} /></div>}
            {menuPage === "Career" && <div className={styles.menuSection}>
              {!s.job || !s.employment ? <div className={styles.careerEmpty}><div style={{fontSize:34}}><Glyph e="🧭" /></div><h3>Between jobs</h3><p className={styles.menuHint}>You're not currently employed. Visit Jobber's Office to explore available positions and apply for work.</p><Button onClick={() => { setMenuPage(null); setView("map"); }}>Explore the city map</Button><div className={styles.careerList}>{careers.slice(0,5).map(({job:option,lock})=><div className={styles.inventoryItem} key={option.id}><span><Glyph e="💼" /></span><div><strong>{option.name}</strong><small>${option.pay} per shift{lock ? ` · ${lock}` : " · Available through Jobber"}</small></div></div>)}</div></div> : careerPerson ? <div className={styles.careerPersonProfile}>
                {(() => {
                  const contact = buildContacts(s).work.find((c) => c.name === careerPerson.id);
                  return contact
                    ? <ContactProfile state={s} contact={contact} act={act} onBack={() => setCareerPerson(null)} backLabel="Back to Career" onCall={callContact} />
                    : <Button size="sm" variant="ghost" onClick={() => setCareerPerson(null)}><Glyph e="←" /> Back to Career</Button>;
                })()}
              </div> : <>
                <div className={styles.careerHero}><div><span className={styles.role}>CURRENT EMPLOYMENT</span><h3>{s.employment.title}</h3><p>{s.employment.employer}</p><small>{s.employment.industry}{s.employment.specialisation ? ` · ${s.employment.specialisation}` : ""}</small></div><span className={styles.careerBriefIcon}><Glyph e="💼" /></span></div>
                <div className={styles.careerFacts}><div><small>SALARY</small><strong>${s.employment.salary ?? job.pay}</strong><span>{job.paymentFrequency === "per shift" ? "Per completed shift" : job.paymentFrequency}</span></div><div><small>WORKPLACE</small><strong>{s.employment.employer}</strong><span>{placeName(job.place)} · Existing shift system</span></div><div><small>TIME EMPLOYED</small><strong>{Math.max(1,s.day-s.employment.startedDay+1)} days</strong><span>Since {formatDateShort(s.employment.startedDay)}</span></div></div>
                <div className={styles.careerBlock}><h3>CAREER PROGRESSION</h3>
                  <p className={styles.menuHint}>Career experience comes from completed shifts and professional development. Promotions are offers, not automatic rewards.</p>
                  <div className={styles.careerStatsGrid}><div><small>Career level</small><strong>{s.employment.promotions+1}</strong></div><div><small>Professional experience</small><strong>{s.employment.experience} XP</strong></div><div><small>Completed shifts</small><strong>{s.employment.shiftsCompleted}</strong></div></div>
                  {nextCareerJobs(job,getJobs(lore)).length ? nextCareerJobs(job,getJobs(lore)).map(option=>{const lock=jobLock(option,{lore,reputation:s.reputation,fitness:s.fitness,skills:s.skills,qualifications:s.qualifications,experience:s.employment!.experience});return <div className={styles.careerHistoryRow} key={option.id}><strong>Next route: {option.name}</strong><small>{lock ? "Still needed: "+lock : "Your skills, qualifications and experience meet the listed requirements."} · Salary reference: ${option.pay} per shift</small></div>;}) : <p className={styles.menuHint}>You've reached the end of this listed career route. Other professions may offer a different path.</p>}
                  {s.pendingPromotion && <div className={styles.careerConfirm}><strong>Promotion offer: {getJob(s.pendingPromotion.jobId,lore).name}</strong><p>New pay: ${s.pendingPromotion.salary} per completed shift. This is an internal promotion and keeps your current employer.</p><div className={styles.careerActions}><Button size="sm" variant="outline" onClick={()=>act("promotion:decline")}>Decline</Button><Button size="sm" onClick={()=>act("promotion:accept")}>Accept promotion</Button></div></div>}
                  {s.pendingSalaryRaise && <div className={styles.careerConfirm}><strong>Salary adjustment offered</strong><p>Your daily shift pay would increase to ${s.pendingSalaryRaise.amount} per completed shift.</p><div className={styles.careerActions}><Button size="sm" variant="outline" onClick={()=>act("raise:decline")}>Decline</Button><Button size="sm" onClick={()=>act("raise:accept")}>Accept raise</Button></div></div>}
                  {!s.pendingSalaryRaise && <Button size="sm" variant="outline" onClick={()=>act("raise:request")}>Request salary review</Button>}
                  {s.salaryHistory?.length>0 && <div className={styles.careerHistoryRow}><strong>Pay history</strong><small>{s.salaryHistory.slice(-4).map(x=>`${formatDateHud(x.day)}: $${x.amount} · ${x.reason}`).join(" | ")}</small></div>}
                </div>
                <div className={styles.careerScore}><div className={styles.careerScoreHead}><strong>Work score</strong><b>{s.employment.workScore}/100</b></div><div className={styles.meter}><div style={{width:`${s.employment.workScore}%`}} /></div><small>Based on completed shifts and performance. Reliable attendance and strong results build your score.</small></div>
                <div className={styles.careerBlock}><h3>WORKPLACE</h3><ContactList state={s} contacts={buildContacts(s).work} onSelect={(c) => setCareerPerson([s.employment!.boss, ...s.employment!.colleagues].find((p) => p.id === c.name) || null)} /></div>
                <div className={styles.careerBlock}><h3>JOB STATISTICS</h3><div className={styles.careerStatsGrid}><div><small>Days employed</small><strong>{Math.max(1,s.day-s.employment.startedDay+1)}</strong></div><div><small>Shifts completed</small><strong>{s.employment.shiftsCompleted}</strong></div><div><small>Shifts missed</small><strong>{s.employment.shiftsMissed}</strong></div><div><small>Promotions</small><strong>{s.employment.promotions}</strong></div><div><small>Warnings</small><strong>{s.employment.warnings}</strong></div><div><small>Total earnings</small><strong>${s.employment.totalEarnings.toLocaleString()}</strong></div><div><small>Job experience</small><strong>{s.employment.experience} XP</strong></div></div></div>
                <div className={styles.careerBlock}><h3>EMPLOYMENT HISTORY</h3>{s.employmentHistory.length ? [...s.employmentHistory].reverse().map((record,i)=><div className={styles.careerHistoryRow} key={`${record.id}-${i}`}><strong>{record.title}</strong><small>{record.employer} · {formatDateHud(record.startedDay)} – {record.endedDay ? formatDateHud(record.endedDay) : "Present"} · {record.shiftsCompleted} shifts · ${record.totalEarnings}</small></div>) : <p className={styles.menuHint}>Your previous jobs will appear here when you change jobs or resign.</p>}</div>
                {confirmQuit ? <div className={styles.careerConfirm}><strong>Resign from {s.employment.title}?</strong><p>This ends your current employment. Your work record and workplace relationships will be kept, but you will no longer earn this salary or attend shifts.</p><div className={styles.careerActions}><Button size="sm" variant="outline" onClick={() => setConfirmQuit(false)}>Keep job</Button><Button size="sm" onClick={() => { const cur=snapRef.current; if(!cur)return; const state=resignFromJob(cur.state); const next={...cur,state,entries:[...cur.entries,`You resign from ${s.employment!.title} at ${s.employment!.employer}. Your employment record has been archived.`].slice(-100)}; snapRef.current=next; setSnap(next); setConfirmQuit(false); setCareerPerson(null); }}>Confirm resignation</Button></div></div> : <Button variant="outline" onClick={() => setConfirmQuit(true)}>Quit Job</Button>}
              </>}
            </div>}
            {menuPage === "Settings" && <div className={styles.menuSection}><p className={styles.menuHint}>Choose the game palette.</p><Button variant="outline" onClick={() => { const next = theme === "dark" ? "light" : "dark"; setTheme(next); try { localStorage.setItem("hyperton-theme", next); } catch {} }}>{theme === "dark" ? <><Glyph e="☀️" /> Switch to light mode</> : <><Glyph e="🌙" /> Switch to dark mode</>}</Button><p className={styles.menuHint}>{floatsUser ? `Floats ID: signed in as ${floats()?.displayName()}. This life saves to the cloud as you play, and your achievements show in the Floats launcher.` : "Floats ID: you're playing as a guest, so this life is saved on this device only. Sign in to save it to the cloud and earn achievements."}</p><Button variant="outline" onClick={() => void floats()?.openAccount()} disabled={!floats()}>{floatsUser ? "Floats account & achievements" : "Sign in with Floats ID"}</Button><p className={styles.menuHint}>Sound and accessibility.</p><Button variant="outline" aria-pressed={sound} onClick={() => { setSoundOn(!sound); setSound(!sound); if (!sound) setTimeout(() => play("cash"), 0); }}><Glyph e="🔊" /> Sound effects: {sound ? "on" : "off"}</Button><Button variant="outline" onClick={() => { const n = nextTextSize(size); setTextSize(n); setSize(n); }}><Glyph e="🔎" /> Text size: {size}</Button><Button variant="outline" aria-pressed={calm} onClick={() => { setReduceMotion(!calm); setCalm(!calm); }}><Glyph e="🎞" /> Reduce motion: {calm ? "on" : "off"}</Button><Button onClick={() => setView("scene")}>Return to game</Button></div>}
            {menuPage === "Character stats" && <><section className={styles.stats}>{stats.filter((st) => st.label !== "Fitness").map((st) => <div key={st.label} className={styles.statCard}><div className={styles.statLabel}><Glyph e={st.icon} /> {st.label}</div><div className={styles.statValue}>{st.value}</div><div className={styles.meter}><div style={{ width: `${clampPct(st.meter)}%`, background: st.color }} /></div></div>)}</section><div className={styles.menuSection}><h3>LOOKS</h3><div className={styles.meter}><div style={{ width: `${clampPct(s.looks)}%` }} /></div><p>{Math.round(s.looks)}/100 · Slow-changing. Salon & Spa visits maintain and improve appearance.</p><h3>SKILLS · MAX LEVEL 6</h3>{SKILL_KEYS.map((key) => { const skill = s.skills[key]; const goal = skillXpToNext(skill.level); return <div className={styles.inventoryItem} key={key}><span><Glyph e={SKILL_INFO[key].emoji} /></span><div><strong>{SKILL_INFO[key].name} · Level {skill.level}/6</strong><small>{skill.level >= 6 ? "Maximum level reached" : `${skill.xp}/${goal} XP to next level`}</small><div className={styles.meter}><div style={{ width: `${skill.level >= 6 ? 100 : clampPct(skill.xp / goal * 100)}%` }} /></div></div></div>; })}</div></>}
            {menuPage === "Hero or villain" && <div className={styles.menuSection}><HeroPathGuide state={s} follow={followPath} /></div>}
            {menuPage === "Hero registration" && <div className={styles.menuSection}><RegistrationPanel state={s} act={act} here={s.location === "powerwatch"} goHq={() => goTo("powerwatch")} /></div>}
            {menuPage === "Stories & karma" && <div className={styles.menuSection}><StoriesPanel state={s} /></div>}
            {menuPage === "Crime" && <div className={styles.menuSection}><CrimePanel state={s} act={act} goTo={goTo} /></div>}
            {menuPage === "Life story" && <div className={styles.menuSection}><LifeStory state={s} onPassOn={passOn} /></div>}
            {menuPage === "Save & game" && <div className={styles.menuSection}><Button onClick={save}>Save game</Button><Button variant="outline" onClick={load}>Load game</Button><p className={styles.menuHint}>Saves live in this browser. Download a save file to back your life up or carry it to another device.</p><Button variant="outline" onClick={downloadSave}><Glyph e="💾" /> Download save file</Button><Button variant="outline" onClick={() => fileInput.current?.click()}><Glyph e="📄" /> Load from file</Button><input ref={fileInput} type="file" accept="application/json,.json" hidden aria-label="Choose a Hyperton save file" onChange={(e) => { void importSave(e.target.files?.[0]); e.target.value = ""; }} /><Button variant="outline" onClick={newLife}>{confirmNew ? "Tap again to confirm new life" : "Start a new life"}</Button></div>}
          </> : <>
            <div className={styles.row}><h2 className={styles.h2}>Menu</h2></div>
            <div className={styles.menuList}>
              {[
                { name: "Profile", emoji: "👤", hint: "Character dossier and backstory" },
                { name: "Hero or villain", emoji: "🎭", hint: nextStep(s) ? `Next: ${nextStep(s)!.title}` : s.hero?.persona ? `You are ${s.hero.persona.name}` : "Done" },
                { name: "Hero registration", emoji: "🛡", hint: registryOf(s).status === "registered" ? `Licence ${registryOf(s).licenseNo}` : registryOf(s).status === "revoked" ? "Licence revoked" : "Power Watch HQ · not registered" },
                { name: "Stories & karma", emoji: "🧭", hint: `${activeRuns(s).length} storyline${activeRuns(s).length === 1 ? "" : "s"} running · karma: ${karmaLabel(karmaOf(s).karma).label}` },
                { name: "Crime", emoji: "🕵", hint: `${repTier(crimeOf(s).rep).label}${s.law?.custody ? ` · ${s.law.custody.stage === "fugitive" ? "on the run" : s.law.custody.stage === "prison" ? "in prison" : "in custody"}` : s.law?.summons ? " · summoned" : ""}` },
                { name: "Powers", emoji: "✨", hint: s.powers ? `${powerLabel(s)}${s.hero?.points ? ` · ${s.hero.points} point${s.hero.points === 1 ? "" : "s"} to spend` : ""}` : "None yet" },
                ...(s.npcLife?.mystery.clues.length ? [{ name: "Notebook", emoji: "📓", hint: `${s.npcLife.mystery.clues.length} note${s.npcLife.mystery.clues.length === 1 ? "" : "s"} that don't add up` }] : []),
                { name: "Inventory", emoji: "🎒", hint: `${s.inventory.length} items and keepsakes` },
                { name: "Your diary", emoji: "📖", hint: `${snap.entries.length} past activities` },
                { name: "Medical records", emoji: "🩺", hint: `${s.conditions.length} active condition(s)` },
                { name: "Properties & housing", emoji: "🏠", hint: `${s.housing.name} · credit ${creditOf(s)}` },
                { name: "Career", emoji: "💼", hint: job.name },
                { name: "Entrepreneur", emoji: "🏢", hint: `${s.businesses?.length || 0} owned compan${s.businesses?.length === 1 ? "y" : "ies"}` },
                { name: "Empire", emoji: "💎", hint: `Net worth $${netWorth(s).toLocaleString("en-US")}${empireOf(s).venture ? ` · ${empireOf(s).venture!.name}` : ""}` },
                { name: "Qualifications & training", emoji: "🎓", hint: "Courses, skills and formal credentials" },
                { name: "Character stats", emoji: "📊", hint: "Health, energy, happiness and more" },
                { name: "Life story", emoji: "🏆", hint: `${Object.keys(legacyOf(s).unlocked).length} achievements · ${epithet(s)}` },
                { name: "Settings", emoji: "⚙️", hint: `${theme === "dark" ? "Dark" : "Light"} mode · ${floatsUser ? "Cloud save on" : "Guest"} · sound ${sound ? "on" : "off"}` },
                { name: "Save & game", emoji: "💾", hint: "Save, load or start a new life" },
              ].map((item) => <button key={item.name} className={styles.menuListItem} onClick={() => setMenuPage(item.name)}><span className={styles.menuListEmoji}><Glyph e={item.emoji} /></span><span className={styles.menuListText}><strong>{item.name}</strong><small>{item.hint}</small></span><span className={styles.menuArrow}>›</span></button>)}
            </div>
          </>}
        </section>
      ) : showMap ? (
        <>
          <section className={`${styles.card} ${styles.mapOnly}`}>
            {travelLock(s) && <p className={styles.menuHint}>{travelLock(s)}</p>}
            {DISTRICTS.map((d) => {
              const places = d.places.map((id) => LOCATIONS.find((p) => p.id === id)).filter((p): p is (typeof LOCATIONS)[number] => !!p && !placeAccess(s, p.id).hidden);
              if (!places.length) return null;
              return (
                <div key={d.id} className={styles.district}>
                  <h3 className={styles.districtName}>{d.name}</h3>
                  <div className={styles.map}>
                    {places.map((p) => {
                      const access = placeAccess(s, p.id);
                      const open = isLocationOpen(p.id, (s.hour + 1) % 24);
                      const here = p.id === s.location;
                      return (
                        <Button
                          key={p.id}
                          variant="outline"
                          title={`${p.desc}${hoursLabel(p.id) ? ` · ${hoursLabel(p.id)}` : ""}`}
                          className={`${styles.place} ${here ? styles.current : ""}`}
                          disabled={!here && (!open || !access.ok || !!travelLock(s))}
                          onClick={() => goTo(p.id)}
                        >
                          <span className={styles.emoji}><Glyph e={p.emoji} /></span>
                          <strong>{placeDisplayName(s, p.id, p.name)}</strong>
                          <small>{here ? "You're here" : !access.ok ? access.reason : open ? "Open · 1h travel" : "Closed at arrival"}</small>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      ) : showPeople ? (
        <section className={`${styles.card} ${styles.peoplePage}`}>
          <PeopleScreen state={s} selected={selectedContact} onSelect={setSelectedContact} act={act} onCall={callContact} />
        </section>
      ) : (
        <>
          <GovOfferCard state={s} act={act} />
          {!s.law?.custody || s.law.custody.stage === "fugitive" ? <HeroPathStrip state={s} follow={followPath} openGuide={openPathGuide} /> : null}
          <LocationScene key={s.location} state={s} newsIndex={snap.newsIndex} act={act} leave={leave} openPhone={() => setPhone({ open: true, app: null })} mapLocked={s.tutorialStage === "meal"} openMenu={(page) => { setView("menu"); setMenuPage(page); }} />
        </>
      )}

      {s.talk?.incoming && !s.dead && !traveling && !event && !s.pendingWorkplaceEvent && (
        <IncomingCall
          state={s}
          onAnswer={() => { act("call:answer"); setPhone((p) => (p.open ? p : { open: true, app: "phone" })); }}
          onDecline={() => act("call:decline")}
        />
      )}

      {phone.open && !s.dead && (
        <PhoneDevice
          key={phone.dial ? `dial-${phone.dial}` : "phone"}
          initialDial={phone.dial}
          state={s}
          newsIndex={snap.newsIndex}
          act={act}
          hypeUpdate={hypeUpdate}
          theme={theme}
          setTheme={(next) => { setTheme(next); try { localStorage.setItem("hyperton-theme", next); } catch {} }}
          initialApp={phone.app}
          onClose={() => setPhone({ open: false, app: null })}
        />
      )}

      {view === "scene" && <div className={styles.quickNeeds} aria-label="Quick character stats">
        <div><Heart size={14} /><span>Health</span><strong>{Math.round(s.health)}%</strong><i><b style={{ width: `${clampPct(s.health)}%` }} /></i></div>
        <div><BatteryCharging size={14} /><span>Energy</span><strong>{Math.round(s.energy)}%</strong><i><b style={{ width: `${clampPct(s.energy)}%` }} /></i></div>
        <div><Smile size={14} /><span>Happy</span><strong>{Math.round(s.happiness)}%</strong><i><b style={{ width: `${clampPct(s.happiness)}%` }} /></i></div>
        <div><Utensils size={14} /><span>Fullness</span><strong>{Math.round(s.hunger)}%</strong><i><b style={{ width: `${clampPct(s.hunger)}%` }} /></i></div>
      </div>}

      <nav className={styles.bottomNav} aria-label="Main navigation">
        <button className={`${styles.navItem} ${view === "scene" ? styles.navActive : ""}`} onClick={() => setView("scene")}>
          <MapPin size={21} /><span>Location</span><small>{placeName(s.location)}</small>
        </button>
        <button className={`${styles.navItem} ${view === "map" ? styles.navActive : ""}`} disabled={admitted || s.tutorialStage === "meal"} onClick={() => setView("map")}>
          <Map size={21} /><span>City map</span><small>Explore places</small>
        </button>
        <button className={`${styles.navItem} ${view === "people" ? styles.navActive : ""}`} disabled={s.tutorialStage === "meal"} onClick={() => setView("people")}>
          <Users size={21} /><span>People</span><small>{s.friends.length + s.lore.parents.length + s.lore.siblings.length} contacts</small>
        </button>
        <button className={`${styles.navItem} ${view === "menu" ? styles.navActive : ""}`} disabled={s.tutorialStage === "meal"} onClick={() => setView("menu")}>
          <MenuIcon size={21} /><span>Menu</span><small>Profile & items</small>
        </button>
      </nav>
    </div>
  );
}

/** How long the loading screen stays up at minimum, so the logo and progress bar get a proper moment. */
const BOOT_MS = 1800;

/** The game page: shows the Hyperton loading screen while the world warms up, then fades into the game. */
export default function GamePage() {
  const [phase, setPhase] = useState<"loading" | "leaving" | "done">("loading");

  useEffect(() => {
    let alive = true;
    const minWait = new Promise<void>((resolve) => window.setTimeout(resolve, BOOT_MS));
    // Wait for the web fonts too, but never hold the player up for more than a few seconds.
    const fontsReady = Promise.race([
      document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
    ]);
    Promise.all([minWait, fontsReady]).then(() => {
      if (alive) setPhase("leaving");
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "leaving") return;
    const id = window.setTimeout(() => setPhase("done"), 400);
    return () => window.clearTimeout(id);
  }, [phase]);

  return (
    <>
      <GameScreen />
      {phase !== "done" && <LoadingScreen leaving={phase === "leaving"} durationMs={BOOT_MS} />}
    </>
  );
}
