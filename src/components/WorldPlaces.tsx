import type { ReactNode } from "react";
import type { GameState } from "../helpers/gameEngine";
import { BALANCE } from "../helpers/balance";
import { GEAR, GEAR_KINDS, gearItems, partsOf, repairCost, techOf } from "../helpers/gear";
import { lawOf } from "../helpers/law";
import { govInvite, offerText, originOf, studyStatus } from "../helpers/origins";
import { crimeOf } from "../helpers/crime";
import { Block, Tile } from "./SceneTiles";
import { CrimeHere, OrgPanel } from "./CrimePanel";
import { RegistrationPanel } from "./RegistrationPanel";
import styles from "./WorldPanels.module.css";

type Act = (id: string) => void;
const night = (h: number) => h >= 20 || h < 6;

function SleepTile({ state, act }: { state: GameState; act: Act }) {
  return <Tile emoji="🛏" title={night(state.hour) ? "Sleep on the bunk" : "Sleep"} hint={night(state.hour) ? "Until 8 AM · it's not a good night's sleep" : "Lights out is at 8 PM"} disabled={!night(state.hour)} onClick={() => act("sleep")} />;
}

/** Police Station: summonses, custody, clearing your name, turning yourself in. */
function Police({ state, act }: { state: GameState; act: Act }) {
  const law = lawOf(state);
  const c = law.custody;
  const crime = crimeOf(state);
  if (c && c.stage === "held") {
    const courtReady = state.day > c.courtDay || (state.day === c.courtDay && state.hour >= 9);
    return (
      <Block title="🔒 In custody" note={`Charged with ${c.charge.name}`}>
        <p className={styles.text}>A cell, a bench and a door with no handle on your side. The case against you is {c.evidence >= 70 ? "strong" : c.evidence >= 45 ? "decent" : "thin"}{c.lawyer ? ", and you have a lawyer" : ""}.{c.charge.framed ? " You didn't do this." : ""} {courtReady ? "Court is in session." : `Court sits at 9 AM ${state.day < c.courtDay ? "tomorrow" : "today"}.`}</p>
        <div className={styles.grid}>
          <Tile emoji="⚖" title="Plead guilty" hint="A lighter sentence for honesty" disabled={!courtReady} onClick={() => act("law:plead:guilty")} />
          <Tile emoji="⚖" title="Plead not guilty" hint={`Go to trial · ${c.lawyer ? "your lawyer helps" : "no lawyer"} · full sentence if you lose`} disabled={!courtReady} onClick={() => act("law:plead:notguilty")} />
          <Tile emoji="💼" title={c.lawyer ? "Lawyer hired" : `Hire a lawyer · $${BALANCE.law.lawyerCost}`} hint="Weakens the prosecution's case" disabled={c.lawyer || state.money < BALANCE.law.lawyerCost} onClick={() => act("law:hire")} />
          {c.charge.framed && <Tile emoji="🔍" title="Prove you were framed" hint="3 hours · an alibi from someone close helps" onClick={() => act("law:clear")} />}
          <Tile emoji="🥪" title="Ask for food" hint="Fullness +30 · once a day" onClick={() => act("law:prison:eat")} />
          <SleepTile state={state} act={act} />
          <Tile emoji="⏱" title="Wait 30 minutes" hint="Stare at the wall" onClick={() => act("wait")} />
        </div>
      </Block>
    );
  }
  return (
    <>
      {law.summons && (
        <Block title="📋 You were summoned" note={`About ${law.summons.charge.name}`}>
          <p className={styles.text}>{law.summons.charge.framed ? "A detective lays out photos from a crime you didn't commit. Someone wanted it to look like you." : "A detective with tired eyes and a thick folder. She wants to know where you were."}</p>
          <div className={styles.grid}>
            <Tile emoji="🤝" title="Cooperate" hint="Charisma helps · honesty helps more if you're innocent" onClick={() => act("law:answer:cooperate")} />
            <Tile emoji="💼" title={`Lawyer up · $${BALANCE.law.lawyerCost / 2}`} hint="Best odds of walking out" disabled={state.money < BALANCE.law.lawyerCost / 2} onClick={() => act("law:answer:lawyer")} />
            <Tile emoji="🤐" title="Say nothing" hint="Intelligence helps" onClick={() => act("law:answer:silent")} />
            {law.summons.charge.framed && <Tile emoji="🔍" title="Prove you were framed" hint="3 hours · bring an alibi" onClick={() => act("law:clear")} />}
          </div>
        </Block>
      )}
      {c?.stage === "fugitive" && (
        <Block title="🚨 You're a fugitive" note="Wanted">
          <p className={styles.text}>Every officer in the building has your picture on their desk. You could end it now.</p>
          <div className={styles.grid}><Tile emoji="✊" title="Turn yourself in" hint="Back to custody, with a court date" onClick={() => act("law:surrender")} /></div>
        </Block>
      )}
      <div className={styles.grid}>
        <Tile emoji="🔎" title="Inform on the Elbow Clan" hint={crime.rep < 5 ? "You don't know anything worth telling" : "Police attention -15 · criminal rep -6 · once a week"} disabled={crime.rep < 5 || state.day - law.informDay < 7} onClick={() => act("law:inform")} />
      </div>
      <p className={styles.note}>Precinct 9 handles summonses, statements and arrests. {crime.wanted >= BALANCE.crime.investigateAt ? "The desk sergeant looks at you a beat too long." : "Nobody here is looking for you. Right now."}</p>
    </>
  );
}

function Court({ state, act }: { state: GameState; act: Act }) {
  const law = lawOf(state);
  return (
    <>
      <div className={styles.grid}>
        <Tile emoji="⚖" title="Watch a trial" hint="2 hours · Intelligence +8 XP" onClick={() => act("law:watch")} />
      </div>
      {law.history.length > 0 && (
        <Block title="📋 Your cases" note={`${law.history.length}`}>
          <ul className={styles.record}>{[...law.history].reverse().map((h, i) => <li key={i}><b>Day {h.day}</b> {h.charge}{h.framed ? " (framed)" : ""}: {h.outcome}</li>)}</ul>
        </Block>
      )}
      <p className={styles.note}>Trials, charges, fines and challenges to accusations. If you're arrested, your hearing happens here.</p>
    </>
  );
}

function Prison({ state, act }: { state: GameState; act: Act }) {
  const c = lawOf(state).custody;
  if (!c || c.stage !== "prison") return <p className={styles.note}>Visiting hours are over.</p>;
  const left = Math.max(0, c.releaseDay - state.day);
  const powered = state.powers && !!state.hero?.power;
  return (
    <>
      <Block title="🔒 Inmate" note={left ? `Release in ${left} day${left === 1 ? "" : "s"}` : "Release tomorrow morning"}>
        <p className={styles.text}>Sentenced for {c.charge.name}{c.charge.framed ? ", which you didn't do" : ""}. Your gear is in an evidence locker; your job, if you had one for long, may not wait.</p>
        <div className={styles.grid}>
          <Tile emoji="🍲" title="Mess hall" hint="1 hour · fullness +40" onClick={() => act("law:prison:eat")} />
          <Tile emoji="👕" title="Laundry shift" hint="4 hours · $10 · discipline" disabled={c.workedDay === state.day} onClick={() => act("law:prison:work")} />
          <Tile emoji="🏋" title="The yard" hint="2 hours · fighting · criminal contacts · trouble" onClick={() => act("law:prison:yard")} />
          <SleepTile state={state} act={act} />
          <Tile emoji="⏱" title="Wait 30 minutes" hint="Count the bricks" onClick={() => act("wait")} />
        </div>
      </Block>
      <Block title="🚨 Escape" note="Fail and your sentence grows">
        <div className={styles.grid}>
          <Tile emoji="⛏" title="Dig a tunnel" hint="Intelligence and fitness · 30 energy" disabled={state.energy < 30} onClick={() => act("law:escape:tunnel")} />
          <Tile emoji="💵" title="Bribe a guard · $800" hint="Charisma helps" disabled={state.energy < 30 || state.money < 800} onClick={() => act("law:escape:bribe")} />
          <Tile emoji="⚡" title="Use your power" hint={powered ? "Loud, fast, and everyone will know" : "You don't have one"} disabled={!powered || state.energy < 30} onClick={() => act("law:escape:power")} />
        </div>
      </Block>
    </>
  );
}

function Dojo({ state, act }: { state: GameState; act: Act }) {
  return (
    <>
      <div className={styles.grid}>
        <Tile emoji="⚔" title="Martial arts class · $25" hint="2 hours · Fighting +18 XP, Discipline +6" disabled={state.money < 25 || state.energy < 14} onClick={() => act("place:dojo:class")} />
        <Tile emoji="🥊" title="Spar" hint={state.dailyActivities.includes("place:dojo:spar") ? "Done today" : "1 hour · Fighting +14, Fitness +6 · you might get hurt"} disabled={state.dailyActivities.includes("place:dojo:spar") || state.energy < 18} onClick={() => act("place:dojo:spar")} />
        <Tile emoji="🧘" title="Meditate" hint={`1 hour · Discipline +10${state.hero?.power ? " · calms power strain" : ""}`} onClick={() => act("place:dojo:meditate")} />
      </div>
      <p className={styles.note}>Master Okonkwo has trained police, soldiers and at least one person who later wore a mask. Training makes you extraordinary. It will never make you superhuman.</p>
    </>
  );
}

function Rnd({ state, act }: { state: GameState; act: Act }) {
  return (
    <>
      <div className={styles.grid}>
        <Tile emoji="🔬" title="Public demo floor · $15" hint="1 hour · Technology +6 · see what's coming" disabled={state.money < 15} onClick={() => act("place:rnd:demo")} />
      </div>
      <p className={styles.note}>Behind the demo floor are labs you'll never be invited into. Some people get in anyway.</p>
      <CrimeHere state={state} act={act} />
    </>
  );
}

function GovLab({ state, act }: { state: GameState; act: Act }) {
  const o = originOf(state);
  if (!govInvite(state)) return <p className={styles.note}>{o.procedureDone ? "The guard at the barrier doesn't recognise you. Or pretends not to." : "A guard steps out of the booth. \"Restricted facility. Turn around.\""}</p>;
  const t = o.offer ? offerText(o.offer) : null;
  return (
    <Block title="🧬 The procedure" note={`Pass valid until day ${o.offer?.until}`}>
      <p className={styles.text}>A white room, a reclining chair, a tray of instruments under a cloth. In return: {t?.terms}. The outcome is not guaranteed. It may be nothing. It may be harm. It may be worse.</p>
      <div className={styles.grid}>
        <Tile emoji="🧬" title="Go through with it" hint="12+ hours · irreversible · could kill you" onClick={() => act("origin:procedure")} />
      </div>
      <p className={styles.note}>You can still walk away: the pass just expires.</p>
    </Block>
  );
}

function Workshop({ state, act }: { state: GameState; act: Act }) {
  const kit = gearItems(state);
  const tech = state.skills.technology?.level ?? 0;
  const parts = partsOf(state);
  return (
    <>
      <Block title="🛠 Build" note={`Technology ${tech} · ${parts} salvage part${parts === 1 ? "" : "s"}`}>
        <div className={styles.grid}>
          {GEAR_KINDS.filter((k) => GEAR[k].build).map((k) => {
            const b = GEAR[k].build!;
            const why = tech < b.tech ? `Needs Technology ${b.tech}` : parts < b.parts ? `Needs ${b.parts} parts (scrapyard)` : state.money < b.cash ? `Needs $${b.cash}` : null;
            return <Tile key={k} emoji={GEAR[k].icon} title={`Build: ${GEAR[k].name}`} hint={why ?? `6 hours · ${b.parts} parts + $${b.cash} · ${GEAR[k].desc}`} disabled={!!why} onClick={() => act(`gear:build:${k}`)} />;
          })}
        </div>
      </Block>
      {kit.length > 0 && (
        <Block title="🔧 Repair" note={`${kit.length} piece${kit.length === 1 ? "" : "s"} of gear`}>
          <div className={styles.grid}>
            {kit.map((i) => <Tile key={i.id} emoji={i.emoji} title={`${i.name} · ${i.condition ?? 100}%`} hint={(i.condition ?? 100) >= 100 ? "Perfect condition" : `2 hours · $${repairCost(i)}`} disabled={(i.condition ?? 100) >= 100 || state.money < repairCost(i)} onClick={() => act(`gear:repair:${i.id}`)} />)}
          </div>
        </Block>
      )}
      <div className={styles.grid}><Tile emoji="📻" title="Tinker · $10" hint="2 hours · Technology +10 XP" disabled={state.money < 10} onClick={() => act("place:workshop:tinker")} /></div>
    </>
  );
}

function Scrapyard({ state, act }: { state: GameState; act: Act }) {
  const lost = techOf(state).lost.length;
  return (
    <>
      <div className={styles.grid}>
        <Tile emoji="🔦" title="Scavenge the heaps" hint={`3 hours · 12 energy · salvage parts${lost ? `, maybe your lost gear (${lost})` : ""}`} disabled={state.energy < 14} onClick={() => act("gear:scavenge")} />
      </div>
      <p className={styles.note}>Everything the city throws away ends up here, including things it shouldn't have thrown away.</p>
      <CrimeHere state={state} act={act} />
    </>
  );
}

function Hideout({ state, act }: { state: GameState; act: Act }) {
  return (
    <>
      <div className={styles.grid}><Tile emoji="🍻" title="Buy a round and listen" hint="1 hour · rumours · criminal rep +1" onClick={() => act("place:hideout:rumours")} /></div>
      <CrimeHere state={state} act={act} />
      <OrgPanel state={state} act={act} />
    </>
  );
}

/** The Electronics counter (Tech Hub). */
export function ElectronicsCounter({ state, act }: { state: GameState; act: Act }) {
  return (
    <Block title="📻 Electronics counter" note="Legal, boxed, warrantied">
      <div className={styles.grid}>
        {GEAR_KINDS.filter((k) => GEAR[k].shop).map((k) => <Tile key={k} emoji={GEAR[k].icon} title={`${GEAR[k].name} · $${GEAR[k].shop}`} hint={GEAR[k].desc} disabled={state.money < GEAR[k].shop!} onClick={() => act(`gear:buy:${k}`)} />)}
      </div>
    </Block>
  );
}

/** The pawn shop's back room: Marrow's black market. */
export function BackRoom({ state, act }: { state: GameState; act: Act }) {
  const open = crimeOf(state).rep >= BALANCE.crime.backRoomRep || !!crimeOf(state).org;
  if (!open) return <p className={styles.note}>There's a door behind the counter marked PRIVATE. The owner sees you looking at it and shakes his head.</p>;
  return (
    <Block title="🚪 The back room" note="Marrow · cash only · no questions">
      <div className={styles.grid}>
        {GEAR_KINDS.filter((k) => GEAR[k].black).map((k) => <Tile key={k} emoji={GEAR[k].icon} title={`${GEAR[k].name} · $${GEAR[k].black}`} hint={`${GEAR[k].desc} Stolen: the police keep it if they find it.`} disabled={state.money < GEAR[k].black!} onClick={() => act(`gear:black:${k}`)} />)}
      </div>
    </Block>
  );
}

/** The Aether study tile at the Research Lab. */
export function StudyTile({ state, act }: { state: GameState; act: Act }) {
  const st = studyStatus(state);
  const o = originOf(state);
  if (state.powers) return null;
  if (!st.open) return <Tile emoji="⚡" title="Aether research study" hint={st.reason} disabled onClick={() => undefined} />;
  const today = o.lastSessionDay === state.day;
  return <Tile emoji="⚡" title={`Aether study · session ${st.session} of ${BALANCE.origins.studySessions}`} hint={today ? "Done for today. Come back tomorrow." : `3 hours · pays $${BALANCE.origins.studyPay} · 8 AM to 3 PM · most volunteers feel nothing`} disabled={today} onClick={() => act("origin:study")} />;
}

/** Bodies for the brief's new locations. Returns null for places LocationScene draws itself. */
export function worldPlaceBody(state: GameState, act: Act): ReactNode | null {
  switch (state.location) {
    case "powerwatch": return <RegistrationPanel state={state} act={act} here />;
    case "police": return <Police state={state} act={act} />;
    case "court": return <Court state={state} act={act} />;
    case "prison": return <Prison state={state} act={act} />;
    case "dojo": return <Dojo state={state} act={act} />;
    case "rnd": return <Rnd state={state} act={act} />;
    case "govlab": return <GovLab state={state} act={act} />;
    case "workshop": return <Workshop state={state} act={act} />;
    case "scrapyard": return <Scrapyard state={state} act={act} />;
    case "hideout": return <Hideout state={state} act={act} />;
    case "orghq": return <><CrimeHere state={state} act={act} /><OrgPanel state={state} act={act} /></>;
    default: return null;
  }
}
