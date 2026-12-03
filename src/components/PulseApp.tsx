import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, Pencil, Check, X, Flame, UserRound, Heart, MessageCircle, ShieldCheck } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import { SLIDER_IDS, SLIDERS } from "../helpers/pulseData";
import {
  ASSESSMENT, DAILY_SWIPES, EXTRA_IDS, EXTRA_LABELS, HOBBIES, INTENT_INFO, INTENT_ORDER, INTEREST_LABEL, MAX_HOBBIES, MIN_HOBBIES,
  hobbyById, isComplete, joinPulse, scoreAssessment, summarizePersonality, swipesLeft, updatePulseProfile, validateProfileInput,
} from "../helpers/pulseDating";
import type { Answers, Interest, ProfileInput } from "../helpers/pulseDating";
import { PULSE_BRAND, PULSE_SYSTEM_NAME, PI_LINES } from "../helpers/pulseBrand";
import { catchUpPulsePartner, ensurePulseSocial } from "../helpers/pulseSocial";
import { PulseLikes, PulseChats, PulseFlags } from "./PulseSocial";
import { PiMascot, PulseWordmark } from "./PulseBrand";
import { PulseDiscover } from "./PulseDiscover";
import { PlayerPortrait } from "./PlayerPortrait";
import { NpcPortrait } from "./NpcPortrait";
import { Input } from "./Input";
import { Textarea } from "./Textarea";
import { Button } from "./Button";
import styles from "./PulseApp.module.css";
import { Glyph } from "./Glyph";

interface PulseAppProps {
  state: GameState;
  /** Pure state change with no time, energy or hunger cost (the same hook Hype uses). */
  hypeUpdate: (fn: (s: GameState) => GameState) => void;
  onHome: () => void;
}

const INTERESTS: Interest[] = ["women", "men", "everyone"];
const pretty = (id: string) => id.replace(/_/g, " ");

function Portrait({ state, size }: { state: GameState; size: number }) {
  return state.appearance ? <PlayerPortrait name={state.name} appearance={state.appearance} size={size} /> : <NpcPortrait name={state.name} kind="friend" size={size} />;
}

function Bar({ low, high, value }: { low: string; high: string; value: number }) {
  return (
    <div className={styles.attr}>
      <div className={styles.attrLabels}><span>{low}</span><span>{high}</span></div>
      <div className={styles.track} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={`${low} to ${high}`}>
        <span className={styles.fill} style={{ width: `${value}%` }} />
        <span className={styles.pip} style={{ left: `${value}%` }} />
      </div>
    </div>
  );
}

function ProfileForm({ draft, setDraft, showIntent }: { draft: ProfileInput; setDraft: (d: ProfileInput) => void; showIntent: boolean }) {
  const toggle = (id: string) => {
    const has = draft.hobbies.includes(id);
    if (!has && draft.hobbies.length >= MAX_HOBBIES) return;
    setDraft({ ...draft, hobbies: has ? draft.hobbies.filter((h) => h !== id) : [...draft.hobbies, id] });
  };
  return (
    <div className={styles.form}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Display name</span>
        <Input value={draft.displayName} maxLength={30} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} placeholder="What should matches call you?" />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Bio <em>{draft.bio.length}/200</em></span>
        <Textarea value={draft.bio} maxLength={200} rows={3} onChange={(e) => setDraft({ ...draft, bio: e.target.value })} placeholder="Two lines that make someone swipe right." />
      </label>
      <div className={styles.field}>
        <span className={styles.fieldLabel}>Hobbies &amp; interests <em>{draft.hobbies.length}/{MAX_HOBBIES} · pick at least {MIN_HOBBIES}</em></span>
        <div className={styles.chips}>
          {HOBBIES.map((h) => (
            <button key={h.id} type="button" aria-pressed={draft.hobbies.includes(h.id)} className={`${styles.chip} ${draft.hobbies.includes(h.id) ? styles.chipOn : ""}`} onClick={() => toggle(h.id)}>
              <span aria-hidden><Glyph e={h.emoji} /></span> {h.label}
            </button>
          ))}
        </div>
      </div>
      {showIntent && (
        <>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>What are you looking for?</span>
            <div className={styles.intentGrid}>
              {INTENT_ORDER.map((i) => (
                <button key={i} type="button" aria-pressed={draft.intent === i} className={`${styles.intent} ${draft.intent === i ? styles.intentOn : ""}`} onClick={() => setDraft({ ...draft, intent: i })}>
                  <span className={styles.intentEmoji} aria-hidden>{INTENT_INFO[i].emoji}</span>
                  <strong>{INTENT_INFO[i].label}</strong>
                  <small>{INTENT_INFO[i].blurb}</small>
                </button>
              ))}
            </div>
          </div>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>Show me</span>
            <div className={styles.segment} role="group" aria-label="Show me">
              {INTERESTS.map((i) => (
                <button key={i} type="button" aria-pressed={draft.interestedIn === i} className={draft.interestedIn === i ? styles.segOn : ""} onClick={() => setDraft({ ...draft, interestedIn: i })}>{INTEREST_LABEL[i]}</button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Header({ onBack, backLabel, right }: { onBack: () => void; backLabel: string; right?: React.ReactNode }) {
  return (
    <header className={styles.header}>
      <button className={styles.back} onClick={onBack} aria-label={backLabel}><ChevronLeft size={18} /></button>
      <PulseWordmark size={20} />
      <span className={styles.headerRight}>{right}</span>
    </header>
  );
}

// ---------- first-time account creation ----------
type Step = "welcome" | "profile" | "intent" | "quiz" | "result";

function Onboarding({ state, hypeUpdate, onHome }: PulseAppProps) {
  const [step, setStep] = useState<Step>("welcome");
  const [draft, setDraft] = useState<ProfileInput>({ displayName: state.name, bio: "", hobbies: [], intent: "love", interestedIn: "everyone" });
  const [answers, setAnswers] = useState<Answers>({});
  const [qi, setQi] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const scored = useMemo(() => (isComplete(answers) ? scoreAssessment(answers) : null), [answers]);
  const summary = useMemo(() => (scored ? summarizePersonality(scored.personality, scored.extras) : null), [scored]);

  const nextFromProfile = () => {
    const err = validateProfileInput(draft);
    setError(err);
    if (!err) setStep("intent");
  };
  const answer = (opt: number) => {
    const q = ASSESSMENT[qi];
    const next = { ...answers, [q.id]: opt };
    setAnswers(next);
    if (qi < ASSESSMENT.length - 1) setQi(qi + 1);
    else setStep("result");
  };
  const join = () => hypeUpdate((prev) => joinPulse(prev, draft, answers));

  const back = () => {
    setError(null);
    if (step === "welcome") onHome();
    else if (step === "profile") setStep("welcome");
    else if (step === "intent") setStep("profile");
    else if (step === "quiz") { if (qi > 0) setQi(qi - 1); else setStep("intent"); }
    else if (step === "result") { setQi(ASSESSMENT.length - 1); setStep("quiz"); }
  };

  return (
    <div className={styles.app}>
      <Header onBack={back} backLabel={step === "welcome" ? "Back to home screen" : "Previous step"} />
      <div className={styles.scroll}>
        {step === "welcome" && (
          <div className={styles.welcome}>
            <PiMascot size={116} />
            <h2 className={styles.tagline}>{PULSE_BRAND.tagline}</h2>
            <p className={styles.speech}><strong>P.I.</strong> {PI_LINES.welcome}</p>
            <ul className={styles.perks}>
              <li><Glyph e="🧠" /> Matches powered by {PULSE_SYSTEM_NAME} personality data</li>
              <li><Glyph e="🚩" /> P.I. flags the green, yellow and red stuff</li>
              <li><Glyph e="⏱️" /> Free to join. Creating a profile takes no game time.</li>
            </ul>
            <Button onClick={() => setStep("profile")} size="lg" className={styles.cta}>Create my profile</Button>
          </div>
        )}

        {step === "profile" && (
          <>
            <div className={styles.stepHead}><span className={styles.stepNo}>1 / 3</span><h3>Your profile</h3></div>
            <div className={styles.idRow}>
              <Portrait state={state} size={64} />
              <div><strong>{state.name}</strong><span>Age {state.age} · your character's avatar and age are used</span></div>
            </div>
            <ProfileForm draft={draft} setDraft={setDraft} showIntent={false} />
            {error && <p className={styles.error} role="alert">{error}</p>}
            <Button onClick={nextFromProfile} size="lg" className={styles.cta}>Next</Button>
          </>
        )}

        {step === "intent" && (
          <>
            <div className={styles.stepHead}><span className={styles.stepNo}>2 / 3</span><h3>What are you here for?</h3></div>
            <p className={styles.speech}><strong>P.I.</strong> Be honest. People with different intentions tend to notice.</p>
            <div className={styles.form}>
              <div className={styles.intentGrid}>
                {INTENT_ORDER.map((i) => (
                  <button key={i} type="button" aria-pressed={draft.intent === i} className={`${styles.intent} ${draft.intent === i ? styles.intentOn : ""}`} onClick={() => setDraft({ ...draft, intent: i })}>
                    <span className={styles.intentEmoji} aria-hidden>{INTENT_INFO[i].emoji}</span>
                    <strong>{INTENT_INFO[i].label}</strong>
                    <small>{INTENT_INFO[i].blurb}</small>
                  </button>
                ))}
              </div>
              <div className={styles.field}>
                <span className={styles.fieldLabel}>Show me</span>
                <div className={styles.segment} role="group" aria-label="Show me">
                  {INTERESTS.map((i) => (
                    <button key={i} type="button" aria-pressed={draft.interestedIn === i} className={draft.interestedIn === i ? styles.segOn : ""} onClick={() => setDraft({ ...draft, interestedIn: i })}>{INTEREST_LABEL[i]}</button>
                  ))}
                </div>
              </div>
            </div>
            <Button onClick={() => { setQi(0); setStep("quiz"); }} size="lg" className={styles.cta}>Start the assessment</Button>
          </>
        )}

        {step === "quiz" && (
          <>
            <div className={styles.stepHead}><span className={styles.stepNo}>3 / 3</span><h3>Personality assessment</h3></div>
            {qi === 0 && !answers.q1 && <p className={styles.speech}><strong>P.I.</strong> {PI_LINES.assessmentIntro}</p>}
            <div className={styles.progress} role="progressbar" aria-valuenow={qi + 1} aria-valuemin={1} aria-valuemax={ASSESSMENT.length}>
              <span style={{ width: `${((qi + 1) / ASSESSMENT.length) * 100}%` }} />
            </div>
            <div className={styles.qCard}>
              <span className={styles.qTheme}>{ASSESSMENT[qi].emoji} {ASSESSMENT[qi].theme} · {qi + 1}/{ASSESSMENT.length}</span>
              <h4>{ASSESSMENT[qi].prompt}</h4>
              <div className={styles.options}>
                {ASSESSMENT[qi].options.map((o, i) => (
                  <button key={i} type="button" className={`${styles.option} ${answers[ASSESSMENT[qi].id] === i ? styles.optionOn : ""}`} onClick={() => answer(i)}>{o.text}</button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === "result" && summary && scored && (
          <>
            <div className={styles.stepHead}><span className={styles.stepNo}>Done</span><h3>Your {PULSE_SYSTEM_NAME} profile</h3></div>
            <p className={styles.speech}><strong>P.I.</strong> {PI_LINES.assessmentDone}</p>
            <SummaryCard summary={summary} />
            <Button onClick={join} size="lg" className={styles.cta}>Join Pulse</Button>
          </>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ summary }: { summary: ReturnType<typeof summarizePersonality> }) {
  return (
    <div className={styles.summary}>
      <span className={styles.archetype}>{summary.archetype}</span>
      <p className={styles.headline}>{summary.headline}</p>
      {summary.strengths.length > 0 && (
        <ul className={styles.flagList}>
          {summary.strengths.map((s) => <li key={s} className={styles.good}><Glyph e="🟢" /> {s}</li>)}
        </ul>
      )}
      {summary.watchouts.length > 0 && (
        <ul className={styles.flagList}>
          {summary.watchouts.map((s) => <li key={s} className={styles.watch}><Glyph e="🟡" /> {s}</li>)}
        </ul>
      )}
    </div>
  );
}

// ---------- my profile ----------
function MyProfile({ state, hypeUpdate, onHome }: PulseAppProps) {
  const dating = state.pulseDating!;
  const profile = dating.profile!;
  const pulse = dating.playerPulse;
  const social = ensurePulseSocial(dating);
  const activeChats = Object.values(social.chats).filter((thread) => thread.status === "active").length;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileInput>({ displayName: profile.displayName, bio: profile.bio, hobbies: profile.hobbies, intent: profile.intent, interestedIn: profile.interestedIn });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const summary = useMemo(() => summarizePersonality(profile.personality, profile.extras), [profile.personality, profile.extras]);
  const left = swipesLeft(dating, state.day);

  const save = () => {
    const err = validateProfileInput(draft);
    setError(err);
    if (err) return;
    hypeUpdate((prev) => updatePulseProfile(prev, draft));
    setEditing(false);
    setSaved(true);
  };
  const startEdit = () => {
    setDraft({ displayName: profile.displayName, bio: profile.bio, hobbies: profile.hobbies, intent: profile.intent, interestedIn: profile.interestedIn });
    setError(null);
    setSaved(false);
    setEditing(true);
  };

  return (
      <div className={styles.scroll}>
        {!editing ? (
          <>
            <section className={styles.hero}>
              <Portrait state={state} size={92} />
              <div className={styles.heroText}>
                <h2>{profile.displayName}, {state.age}</h2>
                <span className={styles.intentPill}>{INTENT_INFO[profile.intent].emoji} {INTENT_INFO[profile.intent].label}</span>
                <span className={styles.muted}>Interested in {INTEREST_LABEL[profile.interestedIn].toLowerCase()} · joined day {profile.createdDay}</span>
                <button className={styles.editBtn} onClick={startEdit}><Pencil size={14} /> Edit profile</button>
              </div>
            </section>
            {saved && <p className={styles.speech}><strong>P.I.</strong> {PI_LINES.profileSaved}</p>}
            {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
            <div className={styles.chips}>
              {profile.hobbies.map((h) => <span key={h} className={`${styles.chip} ${styles.chipOn}`}>{hobbyById(h)?.emoji} {hobbyById(h)?.label}</span>)}
            </div>

            <h3 className={styles.sectionTitle}>{PULSE_SYSTEM_NAME} personality</h3>
            <SummaryCard summary={summary} />
            {pulse && <div className={styles.chips}>{pulse.traits.map((t) => <span key={t} className={styles.trait}>{pretty(t)}</span>)}</div>}
            <div className={styles.bars}>
              {SLIDER_IDS.map((id) => <Bar key={id} low={SLIDERS[id].low} high={SLIDERS[id].high} value={profile.personality[id]} />)}
              {EXTRA_IDS.map((id) => <Bar key={id} low={EXTRA_LABELS[id].low} high={EXTRA_LABELS[id].high} value={profile.extras[id]} />)}
            </div>

            <h3 className={styles.sectionTitle}>Activity</h3>
            <div className={styles.pool}>
              <ul>
                <li>Swipes left today<b>{left}/{DAILY_SWIPES}</b></li>
                <li>Liked<b>{dating.liked.length}</b></li>
                <li>Mutual matches<b>{social.matches.length}</b></li>
                <li>Active chats<b>{activeChats}</b></li>
                <li>Passed<b>{dating.passed.length}</b></li>
              </ul>
              <p className={styles.muted}>Your matches and conversations live in their own tabs.</p>
            </div>
          </>
        ) : (
          <>
            <div className={styles.stepHead}><span className={styles.stepNo}>Edit</span><h3>Your profile</h3></div>
            <p className={styles.muted}>Your personality results stay as assessed. Everything else is editable.</p>
            <ProfileForm draft={draft} setDraft={setDraft} showIntent />
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.row}>
              <Button variant="outline" onClick={() => setEditing(false)}><X size={16} /> Cancel</Button>
              <Button onClick={save}><Check size={16} /> Save</Button>
            </div>
          </>
        )}
      </div>
  );
}

export function PulseApp(props: PulseAppProps) {
  const [tab, setTab] = useState<"discover" | "likes" | "chats" | "me" | "flags">("discover");
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  useEffect(() => { if (props.state.pulseDating?.social?.partner) props.hypeUpdate((s) => catchUpPulsePartner(s)); }, [props.state.day, props.state.pulseDating?.social?.partner?.lastUpkeepDay]);
  if (!props.state.pulseDating?.profile) return <Onboarding {...props} />;
  const social = ensurePulseSocial(props.state.pulseDating);
  const swipes = swipesLeft(props.state.pulseDating, props.state.day);
  const openChat = (id: string) => { setActiveChatId(id); setTab("chats"); };
  return (
    <div className={styles.app}>
      <Header
        onBack={props.onHome}
        backLabel="Back to home screen"
        right={tab === "discover" ? <span className={styles.swipeChip} title={`Day ${props.state.day}`} aria-label={`${swipes} of ${DAILY_SWIPES} swipes left today`}><Glyph e="🔥" /> {swipes}/{DAILY_SWIPES}</span> : undefined}
      />
      {tab === "discover" && <PulseDiscover state={props.state} hypeUpdate={props.hypeUpdate} />}
      {tab === "likes" && <PulseLikes state={props.state} hypeUpdate={props.hypeUpdate} onOpenChat={openChat} />}
      {tab === "chats" && <PulseChats state={props.state} hypeUpdate={props.hypeUpdate} onOpenChat={openChat} activeChatId={activeChatId} setActiveChatId={setActiveChatId} />}
      {tab === "me" && <MyProfile {...props} />}
      {tab === "flags" && <PulseFlags state={props.state} hypeUpdate={props.hypeUpdate} onOpenChat={openChat} />}
      <nav className={styles.tabs} aria-label="Pulse sections">
        <button aria-current={tab === "discover"} className={tab === "discover" ? styles.tabOn : ""} onClick={() => setTab("discover")}><Flame size={17} />Discover</button>
        <button aria-current={tab === "likes"} className={tab === "likes" ? styles.tabOn : ""} onClick={() => setTab("likes")}><Heart size={17} />Likes</button>
        <button aria-current={tab === "chats"} className={tab === "chats" ? styles.tabOn : ""} onClick={() => setTab("chats")}><MessageCircle size={17} />Chats{social.matches.length > 0 && <small>{social.matches.length}</small>}</button>
        <button aria-current={tab === "me"} className={tab === "me" ? styles.tabOn : ""} onClick={() => setTab("me")}><UserRound size={17} />Profile</button>
        <button aria-current={tab === "flags"} className={tab === "flags" ? styles.tabOn : ""} onClick={() => setTab("flags")}><ShieldCheck size={17} />P.I.</button>
      </nav>
    </div>
  );
}
