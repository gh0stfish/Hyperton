import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { EyeOff, Flame, Shuffle, Trophy, UserCheck } from "lucide-react";
import { MASK_STYLES, SUIT_COLORS, TRIM_COLORS, edgeOf, heroNameIdeas, heroNameProblem, secrecyLabel } from "../helpers/heroSystem";
import type { Suit } from "../helpers/heroSystem";
import type { GameState } from "../helpers/gameEngine";
import { buildContacts } from "../helpers/relationships";
import { SuitPortrait } from "./SuitPortrait";
import { ContactPortrait } from "./NpcViews";
import { playerStanding } from "../helpers/heroStory";
import { heatLabel, heatOf } from "../helpers/villainPath";
import { TURN_COOLDOWN_DAYS, falloutOf } from "../helpers/consequences";
import styles from "./IdentityPanel.module.css";

const swatch = (color: string): CSSProperties => ({ background: color });

/** The suit designer: name, side, mask, colours and cape, with a live preview. */
function IdentityCreator({ state, act }: { state: GameState; act: (id: string) => void }) {
  const [side, setSide] = useState<"Hero" | "Villain">("Hero");
  const ideas = heroNameIdeas(state.hero?.power ?? null, side === "Villain");
  const [name, setName] = useState(ideas[0]);
  const [suit, setSuit] = useState<Suit>({ style: "domino", color: SUIT_COLORS[1], trim: TRIM_COLORS[1], cape: true });
  const problem = heroNameProblem(name, state);
  const set = (patch: Partial<Suit>) => setSuit((x) => ({ ...x, ...patch }));
  const pickSide = (next: "Hero" | "Villain") => {
    setSide(next);
    setName(heroNameIdeas(state.hero?.power ?? null, next === "Villain")[0]);
    setSuit((x) => ({ ...x, color: next === "Villain" ? SUIT_COLORS[6] : SUIT_COLORS[1], trim: next === "Villain" ? TRIM_COLORS[3] : TRIM_COLORS[1] }));
  };
  return (
    <div className={styles.creator}>
      <p className={styles.lede}>Every hero in Hyperton has two faces. Design the one the city will see. Keep the other one safe.</p>
      <div className={styles.design}>
        <div className={styles.preview}>
          <SuitPortrait name={name || "You"} appearance={state.appearance} seed={state.name} suit={suit} villain={side === "Villain"} size={128} />
          <span className={styles.nameplate}>{name || "???"}</span>
        </div>
        <div className={styles.controls}>
          <div className={styles.toggle} role="radiogroup" aria-label="Hero or villain">
            {(["Hero", "Villain"] as const).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={side === x} className={side === x ? styles.on : ""} onClick={() => pickSide(x)}>{x}</button>
            ))}
          </div>
          <label className={styles.field}>
            <span>CODENAME</span>
            <input value={name} maxLength={22} onChange={(e) => setName(e.target.value)} aria-invalid={!!problem} />
          </label>
          <div className={styles.ideas}>
            {ideas.map((idea) => <button key={idea} type="button" onClick={() => setName(idea)}>{idea}</button>)}
          </div>
          {problem && <p className={styles.problem}>{problem}</p>}
        </div>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>MASK</span>
        <div className={styles.chips}>
          {MASK_STYLES.map((m) => <button key={m.id} type="button" className={suit.style === m.id ? styles.on : ""} onClick={() => set({ style: m.id })}>{m.label}</button>)}
        </div>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>SUIT</span>
        <div className={styles.swatches}>
          {SUIT_COLORS.map((c) => <button key={c} type="button" aria-label={`Suit colour ${c}`} aria-pressed={suit.color === c} className={suit.color === c ? styles.picked : ""} style={swatch(c)} onClick={() => set({ color: c })} />)}
        </div>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>TRIM</span>
        <div className={styles.swatches}>
          {TRIM_COLORS.map((c) => <button key={c} type="button" aria-label={`Trim colour ${c}`} aria-pressed={suit.trim === c} className={suit.trim === c ? styles.picked : ""} style={swatch(c)} onClick={() => set({ trim: c })} />)}
        </div>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>CAPE</span>
        <div className={styles.chips}>
          <button type="button" className={suit.cape ? styles.on : ""} onClick={() => set({ cape: true })}>Cape</button>
          <button type="button" className={!suit.cape ? styles.on : ""} onClick={() => set({ cape: false })}>No cape</button>
        </div>
      </div>
      {side === "Villain" && <p className={styles.warn}>Villains earn more and answer to nobody, but the police, Sentinel and the people who love you will see you very differently if the mask ever comes off.</p>}
      <button type="button" className={styles.create} disabled={!!problem} onClick={() => act(`identity:create:${side}:${suit.style}:${suit.color}:${suit.trim}:${suit.cape ? 1 : 0}:${name.trim()}`)}>
        Become {name.trim() || "someone new"}
      </button>
    </div>
  );
}

/** Your persona, fame, how safe your secret is, and who suspects or knows. */
export function IdentityPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const h = state.hero;
  const people = useMemo(() => {
    try { const c = buildContacts(state); return new Map([...c.family, ...c.friends, ...c.work, ...c.locals].map((x) => [x.key, x])); } catch { return new Map(); }
  }, [state]);
  if (!(state.powers && h?.power) && !edgeOf(state) && !h?.persona) return null;
  if (!h?.persona) return <IdentityCreator state={state} act={act} />;
  const p = h.persona;
  const secrecy = secrecyLabel(h);
  const suspects = Object.entries(h.suspicion).filter(([k, v]) => v >= 15 && !h.knows.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const knows = h.knows.map((k) => people.get(k)).filter(Boolean);
  const standing = playerStanding(state);
  const story = h.story;
  return (
    <div className={styles.persona}>
      <div className={styles.personaHead}>
        <SuitPortrait name={p.name} appearance={state.appearance} seed={state.name} suit={p.suit} villain={p.alignment === "Villain"} size={96} />
        <div>
          <span className={styles.label}>{p.alignment === "Villain" ? "VILLAIN" : "HERO"} · SINCE DAY {p.createdDay}</span>
          <h3 className={styles.personaName}>{p.name}</h3>
          <span className={`${styles.secrecy} ${styles[`tone_${secrecy.tone}`]}`}><EyeOff size={13} /> Secret identity: {secrecy.label}</span>
        </div>
      </div>
      <div className={styles.meters}>
        <div><span className={styles.label}>{p.alignment === "Villain" ? "NOTORIETY" : "FAME"} <b>{Math.round(h.fame)}</b></span><div className={styles.meter}><span style={{ width: `${h.fame}%` }} /></div></div>
        <div><span className={styles.label}>PRESS ON YOUR TRAIL <b>{h.exposed ? "EXPOSED" : `${Math.round(h.exposure)}%`}</b></span><div className={`${styles.meter} ${styles.danger}`}><span style={{ width: `${h.exposure}%` }} /></div></div>
        {p.alignment === "Villain" && (
          <div>
            <span className={styles.label}><span className={styles.heatTag}><Flame size={11} /> HEAT</span> <b>{heatOf(state)} · {heatLabel(heatOf(state)).label}</b></span>
            <div className={`${styles.meter} ${styles.danger}`}><span style={{ width: `${heatOf(state)}%` }} /></div>
            <button type="button" className={styles.layLow} disabled={state.location !== "home" || heatOf(state) <= 0} onClick={() => act("villain:laylow")}>Lie low at home · 3h · heat −12</button>
          </div>
        )}
      </div>
      <p className={styles.hint}><Trophy size={12} /> Power Watch: {standing.published ? <b>#{standing.published} this week</b> : "unranked"}{standing.projected && standing.projected !== standing.published ? ` · on track for #${standing.projected} at the next weekly update` : !standing.projected ? " · answer more calls to make the top 10" : ""}{story?.teamUp ? ` · Leadtool is tagging along (${story.teamUp} call${story.teamUp === 1 ? "" : "s"} left)` : ""}{story?.wraithCall ? " · The Wraith is waiting on the night scanner" : ""}{story?.pact ? ` · under the Wraith's protection (${story.pact} job${story.pact === 1 ? "" : "s"} left)` : ""}</p>
      <p className={styles.hint}>{h.exposed ? "Everyone knows who you are now. There's no going back, only forward." : "Using your power where people can see raises suspicion. Training at home or the lab, the right techniques and a costume keep it down."}</p>
      {suspects.length > 0 && (
        <div className={styles.list}>
          <span className={styles.label}>WHO SUSPECTS YOU</span>
          {suspects.map(([key, v]) => {
            const c = people.get(key);
            return (
              <div key={key} className={styles.person}>
                {c && <ContactPortrait contact={c} size={34} />}
                <span>{c?.display ?? key.split(":").pop()}</span>
                <span className={styles.bar}><span style={{ width: `${v}%` }} /></span>
                <button type="button" onClick={() => act(`identity:tell:${key}`)} title="Let them in on it"><UserCheck size={14} /> Tell</button>
              </div>
            );
          })}
        </div>
      )}
      {knows.length > 0 && <p className={styles.hint}><b>Knows your secret:</b> {knows.map((c) => c!.display).join(", ")}</p>}
      <details className={styles.restyle}>
        <summary><Shuffle size={14} /> Restyle the suit ($60, at home)</summary>
        <SuitRestyle state={state} act={act} />
      </details>
      <TurnSides state={state} act={act} />
    </div>
  );
}

/** Heel turn or redemption: change which side your persona is on. */
function TurnSides({ state, act }: { state: GameState; act: (id: string) => void }) {
  const p = state.hero?.persona;
  if (!p) return null;
  const f = falloutOf(state);
  const wait = TURN_COOLDOWN_DAYS - (state.day - f.turnDay);
  const villain = p.alignment === "Villain";
  const wanted = (state.crime?.wanted ?? 0) >= 50;
  const blocked = state.location !== "home" ? "Go home first" : wait > 0 ? `Wait ${wait} more days` : villain && wanted ? "Not while you're wanted" : null;
  return (
    <details className={styles.restyle}>
      <summary><Flame size={14} /> {villain ? "Come back to the light" : "Turn villain"}</summary>
      <p className={styles.hint}>
        {villain
          ? "Go straight: the scanner instead of the underworld. Your fame mostly resets, your criminal reputation halves, and nobody will trust you for a while."
          : "Burn the old suit and work for the other side. You lose your Power Watch licence and some reputation, and everyone who knows your secret will think less of you."}
      </p>
      <button type="button" className={styles.create} disabled={!!blocked} onClick={() => act("identity:turn")}>
        {blocked ?? (villain ? `Make ${p.name} a hero` : `Make ${p.name} a villain`)}
      </button>
    </details>
  );
}

function SuitRestyle({ state, act }: { state: GameState; act: (id: string) => void }) {
  const p = state.hero!.persona!;
  const [suit, setSuit] = useState<Suit>(p.suit);
  const set = (patch: Partial<Suit>) => setSuit((x) => ({ ...x, ...patch }));
  return (
    <div className={styles.creator}>
      <div className={styles.row}><span className={styles.label}>MASK</span><div className={styles.chips}>{MASK_STYLES.map((m) => <button key={m.id} type="button" className={suit.style === m.id ? styles.on : ""} onClick={() => set({ style: m.id })}>{m.label}</button>)}</div></div>
      <div className={styles.row}><span className={styles.label}>SUIT</span><div className={styles.swatches}>{SUIT_COLORS.map((c) => <button key={c} type="button" aria-label={`Suit colour ${c}`} className={suit.color === c ? styles.picked : ""} style={swatch(c)} onClick={() => set({ color: c })} />)}</div></div>
      <div className={styles.row}><span className={styles.label}>TRIM</span><div className={styles.swatches}>{TRIM_COLORS.map((c) => <button key={c} type="button" aria-label={`Trim colour ${c}`} className={suit.trim === c ? styles.picked : ""} style={swatch(c)} onClick={() => set({ trim: c })} />)}</div></div>
      <div className={styles.row}><span className={styles.label}>CAPE</span><div className={styles.chips}><button type="button" className={suit.cape ? styles.on : ""} onClick={() => set({ cape: true })}>Cape</button><button type="button" className={!suit.cape ? styles.on : ""} onClick={() => set({ cape: false })}>No cape</button></div></div>
      <button type="button" className={styles.create} disabled={state.location !== "home" || state.money < 60} onClick={() => act(`identity:suit:${suit.style}:${suit.color}:${suit.trim}:${suit.cape ? 1 : 0}`)}>
        {state.location !== "home" ? "Go home to sew" : state.money < 60 ? "Needs $60" : "Sew the new suit"}
      </button>
    </div>
  );
}

/** Someone close to you has put it together. Tell the truth, lie, or change the subject. */
export function IdentityConfront({ state, act }: { state: GameState; act: (id: string) => void }) {
  const c = state.hero?.confront;
  const contact = useMemo(() => {
    if (!c) return null;
    try { const all = buildContacts(state); return [...all.family, ...all.friends, ...all.work, ...all.locals].find((x) => x.key === c.key) ?? null; } catch { return null; }
  }, [state, c]);
  if (!c) return null;
  const persona = state.hero?.persona?.name;
  return (
    <div className={styles.back}>
      <section className={styles.confront} role="dialog" aria-modal="true" aria-labelledby="confront-title">
        <div className={styles.caption}>LATER THAT DAY…</div>
        <div className={styles.confrontHead}>
          {contact && <ContactPortrait contact={contact} size={84} expression="surprised" />}
          <h2 id="confront-title">{c.display} knows something</h2>
        </div>
        <p className={styles.bubble}>"I'm not stupid. The videos, the bruises, the way you keep disappearing. {persona ? `It's you, isn't it? You're ${persona}.` : "You've got powers. Haven't you?"} Just tell me the truth."</p>
        <div className={styles.answers}>
          <button type="button" onClick={() => act("identity:answer:truth")}><b>Tell the truth</b><small>They'll know. How they take it depends on who they are.</small></button>
          <button type="button" onClick={() => act("identity:answer:lie")}><b>Lie</b><small>Charisma helps. Suspicious people see through it.</small></button>
          <button type="button" onClick={() => act("identity:answer:deflect")}><b>Change the subject</b><small>Buys time. They won't stop wondering.</small></button>
        </div>
      </section>
    </div>
  );
}
