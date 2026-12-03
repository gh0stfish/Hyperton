import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Helmet } from "../components/Helmet";
import { ChevronRight, Shuffle } from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { PrologueScene } from "../components/PrologueScene";
import { generateLore, randomName } from "../helpers/generateLore";
import { MAX_START_AGE, MIN_START_AGE, randomStartAge } from "../helpers/ageTraits";
import { randomBirthday } from "../helpers/hypertonCalendar";
import { appearanceToSpec, randomAppearance, sanitizeAppearance } from "../helpers/playerAppearance";
import { BEATS, FINISH, START_BEAT, disclosureFor, emptyCtx, nicknameFor, say } from "../helpers/prologueScript";
import type { Choice, PrologueCtx, Speaker } from "../helpers/prologueScript";
import styles from "./prologue.module.css";

const PENDING_KEY = "super-city-pending";
const NEW_LOOKS_KEY = "super-city-new-looks";

/** The look designed right after "Begin a new life": from the router, or from storage if the page was reloaded. */
function designedLook(routeState: unknown) {
  const fromRoute = sanitizeAppearance((routeState as { appearance?: unknown } | null)?.appearance);
  if (fromRoute) return fromRoute;
  try {
    return sanitizeAppearance(JSON.parse(localStorage.getItem(NEW_LOOKS_KEY) || "null"));
  } catch {
    return null;
  }
}

const SPEAKER_LABEL: Record<Speaker, string> = { narrator: "", you: "YOU", leadtool: "LEADTOOL", ninja: "ELBOW NINJA", leader: "ELBOW LEADER" };

export default function ProloguePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ctx, setCtx] = useState<PrologueCtx>(emptyCtx);
  const [beatId, setBeatId] = useState(START_BEAT);
  const [shown, setShown] = useState(1);
  const [nameText, setNameText] = useState("");
  const [typed, setTyped] = useState("");
  const [openText, setOpenText] = useState<string | null>(null);
  const [age, setAge] = useState(24);
  const [light] = useState(() => {
    try {
      return localStorage.getItem("hyperton-theme") === "light";
    } catch {
      return false;
    }
  });
  const endRef = useRef<HTMLDivElement>(null);

  const beat = BEATS[beatId];
  // The player's own designed face appears in every panel (a random one if the page was opened directly).
  const [playerSpec] = useState(() => appearanceToSpec(designedLook(location.state) ?? randomAppearance()));
  const done = shown >= beat.lines.length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [shown, beatId, openText]);

  const goto = (id: string, next: PrologueCtx) => {
    if (id === FINISH) {
      finish(next);
      return;
    }
    setBeatId(id);
    setShown(1);
    setOpenText(null);
    setTyped("");
  };

  const finish = (c: PrologueCtx) => {
    const finalAge = c.age ?? randomStartAge();
    const name = c.name.trim() || "Alex Morgan";
    const origin = c.origin ?? "new";
    const lore = generateLore(name, { origin, age: finalAge });
    const payload = {
      name,
      lore,
      gender: c.gender,
      age: finalAge,
      origin,
      nameDisclosure: disclosureFor(c),
      guideNickname: nicknameFor(c),
      birthday: randomBirthday(),
      leverChoice: c.leverChoice ?? undefined,
      appearance: designedLook(location.state) ?? undefined,
    };
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify(payload));
      localStorage.removeItem(NEW_LOOKS_KEY);
    } catch {
      // router state below still carries the character
    }
    navigate("/game", { state: payload });
  };

  const advance = () => {
    if (!done) setShown((n) => n + 1);
  };

  const apply = (patch: Partial<PrologueCtx>, next: string) => {
    const merged = { ...ctx, ...patch };
    setCtx(merged);
    goto(next, merged);
  };

  const pick = (choice: Choice) => {
    if (choice.textFor && openText !== choice.id) {
      setOpenText(choice.id);
      setTyped("");
      return;
    }
    const extra = beat.nameInput ? { name: nameText.trim() } : {};
    apply({ ...extra, ...(choice.patch ? choice.patch(ctx, typed) : {}) }, choice.next);
  };

  const nameMissing = beat.nameInput && !nameText.trim();

  return (
    <div className={`${styles.page} ${light ? "hx-light" : ""}`}>
      <Helmet>
        <title>Hyperton | Prologue: A New Year</title>
      </Helmet>

      <div className={styles.panelWrap}>
        <div key={beat.art} className={styles.art}>
          <PrologueScene art={beat.art} player={playerSpec} />
        </div>
        {beat.stamp && <div className={styles.stamp}>{beat.stamp}</div>}
        <div className={styles.kicker}>HYPERTON · PROLOGUE · A NEW YEAR</div>
      </div>

      <main className={styles.story} onClick={advance} aria-live="polite">
        {beat.lines.slice(0, shown).map((line, i) => {
          const text = say(line.text, ctx);
          const speaker = line.speaker;
          return (
            <div key={`${beat.id}-${i}`} className={`${styles.line} ${styles[speaker]}`}>
              {speaker !== "narrator" && <span className={styles.who}>{speaker === "you" ? "YOU" : SPEAKER_LABEL[speaker]}</span>}
              <p>{text}</p>
            </div>
          );
        })}
        <div ref={endRef} />
      </main>

      <section className={styles.controls}>
        {!done && (
          <Button size="lg" onClick={advance} className={styles.wide}>
            Continue <ChevronRight size={18} />
          </Button>
        )}

        {done && beat.nameInput && (
          <div className={styles.nameBox}>
            <label htmlFor="pname" className={styles.label}>YOUR NAME</label>
            <div className={styles.nameRow}>
              <Input id="pname" value={nameText} maxLength={28} placeholder="Type your name" autoComplete="off" onChange={(e) => setNameText(e.target.value)} />
              <Button variant="outline" size="icon-md" aria-label="Random name" onClick={() => setNameText(randomName())}>
                <Shuffle size={16} />
              </Button>
            </div>
            <p className={styles.hint}>Your name is yours. What you tell Leadtool is up to you.</p>
          </div>
        )}

        {done && beat.ageInput && (
          <div className={styles.ageBox}>
            <div className={styles.ageNum}>{age}</div>
            <input type="range" min={MIN_START_AGE} max={MAX_START_AGE} value={age} onChange={(e) => setAge(Number(e.target.value))} aria-label="Your age" />
            <div className={styles.ageEnds}><span>{MIN_START_AGE}</span><span>{MAX_START_AGE}</span></div>
            <div className={styles.stack}>
              <Button size="lg" className={styles.wide} onClick={() => apply({ age }, beat.next!)}>That’s my age</Button>
              <Button size="lg" variant="outline" className={styles.wide} onClick={() => apply({ age: randomStartAge() }, beat.next!)}>Surprise me</Button>
            </div>
          </div>
        )}

        {done && beat.choices && (
          <div className={styles.choices}>
            {beat.choices.map((choice, idx) => {
              const label = say(choice.label, ctx);
              const open = openText === choice.id;
              const blocked = !!nameMissing || (open && !typed.trim());
              return (
                <div key={choice.id} className={styles.choiceWrap}>
                  <button
                    type="button"
                    className={`${styles.choice} ${open ? styles.choiceOpen : ""}`}
                    disabled={!!nameMissing && !open}
                    onClick={() => pick(choice)}
                    aria-expanded={choice.textFor ? open : undefined}
                  >
                    <b>{String.fromCharCode(65 + idx)}</b>
                    <span>
                      {label}
                      {choice.sub && <small>{say(choice.sub, ctx)}</small>}
                    </span>
                  </button>
                  {open && choice.textFor && (
                    <div className={styles.inline}>
                      <Input
                        value={typed}
                        maxLength={40}
                        autoFocus
                        placeholder={choice.textFor === "alias" ? "The fake name you give him" : "In your own words"}
                        onChange={(e) => setTyped(e.target.value)}
                      />
                      <Button disabled={blocked} onClick={() => pick(choice)}>Confirm</Button>
                    </div>
                  )}
                </div>
              );
            })}
            {nameMissing && <p className={styles.hint}>Type a name above to answer him.</p>}
          </div>
        )}

        {done && !beat.choices && !beat.ageInput && beat.next && (
          <Button size="lg" className={styles.wide} onClick={() => goto(beat.next!, ctx)}>
            {beat.next === FINISH ? "Follow him ▸" : "Continue"}
          </Button>
        )}
      </section>
    </div>
  );
}
