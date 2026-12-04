import { useEffect, useState, ReactNode } from "react";
import { Heart, Lock, Map as MapIcon, Phone } from "lucide-react";
import { Button } from "./Button";
import { DAYS_PER_WEEK, formatDateHud, formatDateShort } from "../helpers/hypertonCalendar";
import { JobberBoard } from "./JobberBoard";
import { InterviewCard } from "./InterviewCard";
import {
  GameState,
  Item,
  LOCATIONS,
  NEWS,
  PHARMACY_ITEMS,
  SHADY_ITEMS,
  SHOP_ITEMS,
  RESTAURANT_MEALS,
  creditLimit,
  placeName,
  totalHours,
} from "../helpers/gameEngine";
import { getJob, getJobs } from "../helpers/jobsData";
import { conditionDef, conditionLabel, remedyAvailability, severityName, treatmentCost } from "../helpers/medical";
import { holidayActivityAt, isElectionDay, isRaceDay } from "../helpers/cityLife";
import { isReceptionTime, mysteryOf, peopleHere } from "../helpers/npcLife";
import { inviteHere } from "../helpers/bonds";
import { leadtoolHint } from "../helpers/hints";
import { TRIAL_SESSIONS, heroPathOf } from "../helpers/heroPath";
import type { Hint } from "../helpers/hints";
import { LeadtoolAvatar } from "./LeadtoolAvatar";
import { OUTFITS, creditLabel, creditOf, livingOf, outfitOf } from "../helpers/housing";
import { holidayOn } from "../helpers/hypertonCalendar";
import styles from "./LocationScene.module.css";
import { Glyph, IconText } from "./Glyph";

interface SceneProps {
  state: GameState;
  newsIndex: number;
  act: (id: string) => void;
  leave: () => void;
  /** Opens the phone (which now lives in the game screen so the HUD can open it too). */
  openPhone: () => void;
  /** True while the tutorial still needs the player at this location. */
  mapLocked?: boolean;
  /** Opens a menu page (housing, wardrobe and so on) from a shortcut tile. */
  openMenu?: (page: string) => void;
}

function Tile(props: { emoji: string; title: string; hint?: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="secondary" className={styles.tile} disabled={props.disabled} onClick={props.onClick}>
      <strong>
        <Glyph e={props.emoji} /> {props.title}
      </strong>
      {props.hint && <small>{props.hint}</small>}
    </Button>
  );
}

function Block(props: { title: string; children: ReactNode; note?: string }) {
  return (
    <div className={styles.block}>
      <div className={styles.blockHead}>
        <h3><IconText text={props.title} /></h3>
        {props.note && <span>{props.note}</span>}
      </div>
      {props.children}
    </div>
  );
}

function Items(props: { items: Item[]; money: number; act: (id: string) => void }) {
  return (
    <div className={styles.grid}>
      {props.items.map((i) => (
        <Tile
          key={i.id}
          emoji={i.emoji}
          title={`${i.name} · $${i.price}`}
          hint={props.money < i.price ? `Need $${i.price} · you have $${props.money}` : i.desc}
          disabled={props.money < i.price}
          onClick={() => props.act(`buy:${i.id}`)}
        />
      ))}
    </div>
  );
}

function Computer({ state, newsIndex, act }: { state: GameState; newsIndex: number; act: (id: string) => void }) {
  const [on, setOn] = useState(false);
  const [app, setApp] = useState<string | null>(null);
  const job = getJob(state.job, state.lore);
  const apps = [
    { id: "news", emoji: "📰", name: "News" },
    { id: "friends", emoji: "👥", name: "Friends" },
    { id: "medical", emoji: "🩺", name: "Medical advice" },
  ];

  return (
    <div className={styles.monitor}>
      <div className={styles.screen}>
        {!on ? (
          <div className={styles.off}>
            <Button size="sm" onClick={() => setOn(true)}><Glyph e="⏻" /> Turn on computer</Button>
          </div>
        ) : (
          <>
            <div className={styles.desktop}>
              {!app && (
                <div className={styles.icons}>
                  {apps.map((a) => (
                    <button key={a.id} className={styles.icon} onClick={() => setApp(a.id)}>
                      <span><Glyph e={a.emoji} /></span>
                      {a.name}
                    </button>
                  ))}
                </div>
              )}
              {app === "news" && (
                <div className={styles.window}>
                  <div className={styles.winBar}><Glyph e="📰" /> City News</div>
                  <p>{state.headline || NEWS[newsIndex % NEWS.length]}</p>
                  <Button size="sm" variant="outline" onClick={() => act("news")}>Next story</Button>
                </div>
              )}
              {app === "friends" && (
                <div className={styles.window}>
                  <div className={styles.winBar}><Glyph e="👥" /> Friends</div>
                  {state.friends.length === 0 ? (
                    <p className={styles.note}>No contacts yet. Meet people at the Park, Gym or Downtown.</p>
                  ) : (
                    state.friends.map((f) => (
                      <div key={f.name + f.metAt} className={styles.friend}>
                        <b>{f.name}</b> <span>{f.trait} · met at {f.metAt}</span>
                        <em aria-label={`Bond ${f.bond}`}>{Array.from({ length: Math.min(f.bond, 8) }, (_, i) => <Heart key={i} size={11} fill="currentColor" strokeWidth={0} aria-hidden="true" />)}</em>
                      </div>
                    ))
                  )}
                </div>
              )}
              {app === "medical" && (
                <div className={styles.window}>
                  <div className={styles.winBar}><Glyph e="🩺" /> Online symptom search</div>
                  <p className={styles.note}>Fictional game advice. Each condition has limited attempts; serious conditions are less likely to improve online.</p>
                  {state.conditions.map((condition) => {
                    const def = conditionDef(condition.id);
                    const availability = remedyAvailability(state, condition);
                    return <div className={styles.friend} key={condition.id}>
                      <b>{conditionLabel(condition)} · {severityName(condition.severity)}</b>
                      <span>Search: {def?.searchQuery || "symptoms"}</span>
                      {condition.offeredRemedy && <p>{def?.remedies.find((r) => r.id === condition.offeredRemedy)?.advice}</p>}
                      <div className={styles.contactActions}>
                        <Button size="sm" variant="outline" disabled={!availability.ok || !!condition.offeredRemedy} onClick={() => act(`advice:search:${condition.id}`)}>Search advice</Button>
                        <Button size="sm" disabled={!availability.ok || !condition.offeredRemedy} onClick={() => act(`advice:try:${condition.id}`)}>Try this advice</Button>
                      </div>
                      {!availability.ok && <small>{availability.reason}</small>}
                    </div>;
                  })}
                  {state.conditions.length === 0 && <p className={styles.note}>No symptoms to search for right now.</p>}
                </div>
              )}
            </div>
            <div className={styles.taskbar}>
              <button onClick={() => setApp(null)}><Glyph e="🏠" /> Desktop</button>
              <button onClick={() => { setApp(null); setOn(false); }}><Glyph e="⏻" /> Off</button>
            </div>
          </>
        )}
      </div>
      <div className={styles.stand} />
    </div>
  );
}

function BankPanel({ state, act }: { state: GameState; act: (id: string) => void }) {
  const room = Math.max(0, creditLimit(state) - state.loan);
  const row = (label: string, kind: string, opts: (number | "all")[]) => (
    <div className={styles.bankRow}>
      <span>{label}</span>
      <div>
        {opts.map((o) => (
          <Button key={o} size="sm" variant="outline" onClick={() => act(`bank:${kind}:${o}`)}>
            {o === "all" ? "All" : `$${o.toLocaleString()}`}
          </Button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      <p className={styles.note}>Each successful branch transaction takes 1 hour. Savings earn 0.5% daily; loans accrue 1.5% daily interest. You can make partial payments on each balance.</p>
      <div className={styles.balances}>
        <div><small>Cash</small><b>${state.money.toLocaleString()}</b></div>
        <div><small>Savings · 0.5%/day</small><b>${state.savings.toLocaleString()}</b></div>
        <div><small>Loan · 1.5%/day</small><b className={state.loan > 0 ? styles.debt : ""}>${state.loan.toLocaleString()}</b><small>{state.loan > 0 ? `Due ${formatDateShort(state.loanDueDay)}${state.loanOverdueDays > 0 ? ` · ${state.loanOverdueDays} days overdue` : ""}` : "No loan balance"}</small></div>
        <div><small>Rent arrears</small><b className={state.rentArrears > 0 ? styles.debt : ""}>${state.rentArrears.toLocaleString()}</b><small>{state.rentArrears > 0 ? `${state.rentMissedDays} days overdue` : "Up to date"}</small></div>
        <div><small>Medical debt</small><b className={state.medicalDebt > 0 ? styles.debt : ""}>${state.medicalDebt.toLocaleString()}</b></div>
        <div><small>Credit score</small><b>{creditOf(state)}</b><small>{creditLabel(creditOf(state))} · repaying in full helps</small></div>
      </div>
      {row("Deposit", "deposit", [100, 500, "all"])}
      {row("Withdraw", "withdraw", [100, 500, "all"])}
      {row(`Borrow (up to $${room.toLocaleString()} more)`, "loan", [100, 500, 1000, 2500])}
      {row("Repay loan", "repay", [100, 500, "all"])}
      {state.rentArrears > 0 && row("Pay rent arrears", "rent", [100, 500, "all"])}
      {state.medicalDebt > 0 && row("Pay medical debt", "medical", [100, 500, "all"])}
    </>
  );
}

export function LocationScene({ state, act, leave, openPhone, mapLocked, openMenu }: SceneProps) {
  const [shady, setShady] = useState(false);
  const [threads, setThreads] = useState(false);
  const [hint, setHint] = useState<Hint | null>(null);
  const [computerOpen, setComputerOpen] = useState(false);
  const [interviewHidden, setInterviewHidden] = useState(false);
  // A new interview always opens its card again.
  useEffect(() => {
    if (!state.jobInterview) setInterviewHidden(false);
  }, [state.jobInterview]);
  const place = LOCATIONS.find((p) => p.id === state.location) || LOCATIONS[0];
  const job = getJob(state.job, state.lore);
  const careerExperience = (state.employment?.experience || 0) + (state.employmentHistory || []).reduce((sum, record) => sum + (record.experience || 0), 0);
  const availableJobs = getJobs(state.lore);
  const admitted = state.hospitalUntil > 0;
  const left = state.hospitalUntil - totalHours(state);
  const workHere = job.place === state.location && state.location !== "home";
  const work = workHere && (
    <Tile emoji="💼" title={state.dailyActivities.includes("work") ? "Shift complete today" : "Work a shift"} hint={`${job.name} · $${job.pay} · ${job.energy} energy · 3h${state.dailyActivities.includes("work") ? " · Available tomorrow" : ""}`} disabled={state.dailyActivities.includes("work")} onClick={() => act("work")} />
  );

  // Holidays and the city's story arcs add a special tile where they happen.
  const holidayAct = holidayActivityAt(state, state.location);
  const city = state.city;
  const special: ReactNode[] = [];
  if (holidayAct) {
    const done = city?.holidaysDone.includes(state.day);
    special.push(<Tile key="holiday" emoji={holidayAct.icon} title={done ? "Celebrated today" : holidayAct.title} hint={holidayAct.hint} disabled={done || state.money < holidayAct.cost || state.energy < holidayAct.energy} onClick={() => act("city:holiday")} />);
  }
  if (state.location === "downtown" && isElectionDay(state)) {
    if (city?.vote) special.push(<Tile key="voted" emoji="🗳️" title="You voted" hint="Results tomorrow morning" disabled onClick={() => undefined} />);
    else {
      special.push(<Tile key="quill" emoji="🗳️" title="Vote Mara Quill" hint="All-weather trams: storms and snow never slow travel" onClick={() => act("city:vote:quill")} />);
      special.push(<Tile key="brandt" emoji="🗳️" title="Vote Otto Brandt" hint="Rent cap: household bills 15% cheaper" onClick={() => act("city:vote:brandt")} />);
    }
  }
  if (state.location === "park" && isRaceDay(state)) {
    special.push(<Tile key="race" emoji="🏃" title={city?.racePlace ? `You finished #${city.racePlace}` : "Run the Hyperton Marathon"} hint="6 AM–2 PM starts · 4 hours · 35 energy · top 3 win prizes" disabled={!!city?.racePlace || state.energy < 40} onClick={() => act("city:race")} />);
  }
  // The Aether trial: the sure way to powers.
  if (state.location === "lab" && !state.powers) {
    const trial = heroPathOf(state);
    const today = trial.trialDay === state.day;
    special.push(<Tile key="trial" emoji="⚡" title={`Aether trial · session ${Math.min(TRIAL_SESSIONS, trial.trial + 1)} of ${TRIAL_SESSIONS}`} hint={today ? "Done for today. Come back tomorrow." : "3 hours · pays $40 · 8 AM to 3 PM · the sure way to powers"} disabled={today} onClick={() => act("path:trial")} />);
  }
  // An invitation you accepted, happening here right now.
  const invite = inviteHere(state);
  if (invite) {
    special.push(<Tile key="invite" emoji="🎉" title={`${invite.display}: ${invite.title}`} hint={`2 hours${invite.cost ? ` · $${invite.cost}` : ""} · you said you'd come`} disabled={state.money < invite.cost} onClick={() => act(`bonds:attend:${invite.id}`)} />);
  }
  // The Dwayne notebook: once you have a theory, the Solen evening reception is your chance.
  const mystery = mysteryOf(state);
  if (state.location === "downtown" && isReceptionTime(state) && mystery.theory && !mystery.met) {
    special.push(<Tile key="dwayne" emoji="🏢" title="Dwayne Enterprises reception" hint="1 hour · put your theory to Clark Dwayne" onClick={() => act("mystery:ask")} />);
  }
  const here = peopleHere(state, state.employment ? job.place : null);
  const greeted = state.npcLife?.greeted.day === state.day ? state.npcLife.greeted.keys : [];
  const alsoHere = here.length > 0 && (
    <Block title="👋 Also here" note={`${here.length} ${here.length === 1 ? "person" : "people"} you know`}>
      <div className={styles.grid}>
        {here.map(({ contact, where }) => (
          <Tile key={contact.key} emoji="👋" title={greeted.includes(contact.key) ? `Caught up with ${contact.display}` : `Say hi to ${contact.display}`} hint={`${contact.relation} · ${where.label.toLowerCase()} · 30 min · relationship +3`} disabled={greeted.includes(contact.key)} onClick={() => act(`npc:hi:${contact.key}`)} />
        ))}
      </div>
    </Block>
  );
  const today = special.length > 0 && (
    <Block title="🎉 Today in Hyperton" note={holidayOn(state.day)?.name ?? "City event"}>
      <div className={styles.grid}>{special}</div>
    </Block>
  );

  let body: ReactNode = null;
  switch (state.location) {
    case "home":
      body = computerOpen ? (
        <Block title="🖥️ Apartment computer" note="Personal desktop">
          <Button variant="ghost" size="sm" onClick={() => setComputerOpen(false)}><Glyph e="←" /> Back to apartment</Button>
          <div className={styles.grid}>
            <Tile emoji="👨‍💻" title="Learn coding" hint="2 hours · build experience · 3 action energy + hourly drain" disabled={state.energy < 3} onClick={() => act("learncoding")} />
            <Tile emoji="🎵" title="Practise music" hint="2 hours · Music +12 XP · 3 energy" disabled={state.energy < 3} onClick={() => act("practice:music")} />
            <Tile emoji="💃" title="Practise dancing" hint="2 hours · Dancing +12 XP · 3 energy" disabled={state.energy < 3} onClick={() => act("practice:dancing")} />
            <Tile emoji="▶️" title="Watch YouTube" hint="1 hour · happiness +6 · 1 action energy + hourly drain" disabled={state.energy < 1} onClick={() => act("youtube")} />
            <Tile emoji="📰" title="Read city news" hint="1 hour · check what's happening around Hyperton" onClick={() => act("news")} />
            {job.place === "home" && <Tile emoji="💼" title={state.dailyActivities.includes("work") ? "Shift complete today" : `Remote shift · $${job.pay}`} hint={`${job.name} · 3 hours · ${job.energy} energy`} disabled={state.dailyActivities.includes("work") || state.energy < job.energy} onClick={() => act("work")} />}
          </div>
        </Block>
      ) : (
        <>
          <div className={styles.grid}>
            <Tile emoji="⏱️" title="Wait 30 minutes" hint="Advance the clock by half an hour" onClick={() => act("wait")} />
            <Tile emoji="🛋️" title="Rest" hint="2 hours · energy +15, health +2 (hourly drain applies)" onClick={() => act("rest")} />
            <Tile emoji="🛏️" title={state.hour >= 20 || state.hour < 6 ? `Sleep ${state.hour >= 20 ? 32 - state.hour : 8 - state.hour} hours` : "Sleep"} hint={state.hour >= 20 || state.hour < 6 ? "Wake at 08:00 · energy +15 and health +2 for every hour slept" : "Unavailable during daytime · sleep opens at 8 PM"} disabled={!(state.hour >= 20 || state.hour < 6)} onClick={() => act("sleep")} />
            <Tile emoji="🎧" title="Unwind" hint="2 hours · costs 2 energy + hourly drain · happiness +8" onClick={() => act("relax")} />
            <Tile emoji="🍳" title="Cook a meal" hint={`${state.groceries} meals · 1 hour · fullness +35`} disabled={state.groceries < 1} onClick={() => act("cook")} />
            {openMenu && <Tile emoji="🔑" title="Move house" hint={`Rent or buy a new place · credit ${livingOf(state).credit}`} onClick={() => openMenu("Properties & housing")} />}
            {openMenu && <Tile emoji="🧥" title="Wardrobe" hint={`Wearing ${outfitOf(state).name.toLowerCase()} · change outfit`} onClick={() => openMenu("Properties & housing")} />}
          </div>
          <button className={styles.storefront} onClick={() => setComputerOpen(true)}><span><Glyph e="🖥️" /></span><div><b>APARTMENT COMPUTER</b><small>Side hustles, coding, YouTube and more · click to use</small></div></button>
        </>
      );
      break;
    case "park":
      body = (
        <>
          <div className={styles.grid}>
            <Tile emoji="🧑‍🤝‍🧑" title="Meet people" hint="1 hour · 3 energy" onClick={() => act("chat")} />
            <Tile emoji="🍦" title="Buy ice cream" hint={state.money < 5 ? `Need $5 · you have $${state.money}` : "$5 · fullness +8 · happiness +12"} disabled={state.money < 5 || state.energy < 1} onClick={() => act("buy:icecream")} />
          </div>
          <p className={styles.note}>Joggers, dog walkers, and the occasional supervillain. The Wraith has been spotted nearby.</p>
        </>
      );
      break;
    case "shop":
      body = (
        <Block title="Shelves" note={`Groceries at home: ${state.groceries}`}>
          <Items items={SHOP_ITEMS} money={state.money} act={act} />
        </Block>
      );
      break;
    case "lab":
      body =
        state.job === "lab" ? (
          <div className={styles.grid}>
            {work}
            <Tile emoji="🔬" title="Investigate the anomaly" hint="Staff only · tiny chance of powers" onClick={() => act("investigate")} />
          </div>
        ) : (
          <>
            <div className={styles.grid}>
              <Tile emoji="🎫" title="Public tour · $10" hint="Visitors only. See the safe parts." onClick={() => act("tour")} />
            </div>
            <p className={styles.note}>You're here as a visitor. Only lab staff can enter the restricted wing.</p>
          </>
        );
      break;
    case "hospital":
      body = admitted ? (
        <Block title="🛏️ You are admitted" note={left > 0 ? `Discharge in about ${left}h` : "Cleared for discharge"}>
          <div className={styles.grid}>
            <Tile emoji="😴" title="Bed rest" hint={left > 0 ? "3 hours · health +10, energy +20, fullness +12 (meals)" : "You've recovered. Ask to be discharged."} disabled={left <= 0} onClick={() => act("hospital:bedrest")} />
            <Tile emoji="✅" title="Discharge" hint={left > 0 ? "Not yet" : "You can leave now"} disabled={left > 0} onClick={() => act("hospital:discharge")} />
          </div>
          <p className={styles.note}>The doctors won't let you leave until they say so.</p>
        </Block>
      ) : (
        <>
          <div className={styles.grid}>
            <Tile emoji="🩺" title="Full checkup · $120" hint="Health +55 · 2 hours" onClick={() => act("hospital:checkup")} />
            <Tile emoji="📋" title={`Medical records · ${state.conditions.length} active`} hint="Review diagnoses, treatment status and history" onClick={() => setComputerOpen(!computerOpen)} />
            {work}
          </div>
          {computerOpen && <Block title="📋 Medical records" note="Conditions are shown as symptoms until a check-up identifies them.">
            {state.conditions.length === 0 && <p className={styles.note}>No active conditions recorded.</p>}
            {state.conditions.map((condition) => {
              const def = conditionDef(condition.id);
              return <div className={styles.friend} key={condition.id}>
                <b>{conditionLabel(condition)} · {severityName(condition.severity)}</b>
                <span>{def?.symptoms[condition.severity] || "Symptoms are being monitored."}</span>
                {condition.diagnosed && <small>{def?.nextStep} Treatment: ${treatmentCost(condition)}.</small>}
                <div className={styles.contactActions}>
                  {condition.diagnosed ? <Button size="sm" disabled={state.money < treatmentCost(condition) || condition.treatedUntil > totalHours(state)} onClick={() => act(`hospital:treat:${condition.id}`)}>{condition.treatedUntil > totalHours(state) ? "Treatment in progress" : `Treat · $${treatmentCost(condition)}`}</Button> : <small>Undiagnosed · check-up required</small>}
                </div>
              </div>;
            })}
            {state.medicalHistory.length > 0 && <><b>Previously treated</b>{state.medicalHistory.slice().reverse().map((entry, i) => <p className={styles.note} key={`${entry.id}-${entry.endedAt}-${i}`}>{entry.name} · {entry.how}</p>)}</>}
            <Button size="sm" variant="ghost" onClick={() => setComputerOpen(false)}>Close records</Button>
          </Block>}
          <Block title="Pharmacy" note="Medicine heals far better than food">
            <Items items={PHARMACY_ITEMS} money={state.money} act={act} />
          </Block>
        </>
      );
      break;
    case "gym":
      body = (
        <div className={styles.grid}>
          <Tile emoji="🏋️" title="Exercise" hint={state.dailyActivities.includes("exercise") ? "Already done today · available tomorrow" : "1 hour · 10 energy (needs 12 to start)"} disabled={state.dailyActivities.includes("exercise")} onClick={() => act("exercise")} />
          <Tile emoji="🥊" title={state.dailyActivities.includes("practice:fighting") ? "Fighting training complete today" : "Train fighting"} hint={state.dailyActivities.includes("practice:fighting") ? "Available tomorrow" : "1 hour · Fighting +10 XP · 8 energy · once per day"} disabled={state.dailyActivities.includes("practice:fighting") || state.energy < 8} onClick={() => act("practice:fighting")} />
          <Tile emoji="🧑‍🤝‍🧑" title="Chat with regulars" hint="1 hour · 3 energy" onClick={() => act("chat")} />
        </div>
      );
      break;
    case "studio":
      body = (
        <div className={styles.grid}>
          <Tile emoji="🎵" title="Music lesson · $25" hint="2 hours · Music +18 XP" disabled={state.money < 25} onClick={() => act("lesson:music")} />
          <Tile emoji="💃" title="Dance lesson · $25" hint="2 hours · Dancing +18 XP" disabled={state.money < 25} onClick={() => act("lesson:dancing")} />
          <Tile emoji="🎤" title="Practise music" hint="2 hours · Music +12 XP" onClick={() => act("practice:music")} />
          <Tile emoji="🪩" title="Practise dancing" hint="2 hours · Dancing +12 XP" onClick={() => act("practice:dancing")} />
          <Tile emoji="🌟" title="Perform for an audience" hint="2 hours · Requires Music or Dancing level 1 · earn money and reputation" disabled={Math.max(state.skills.music.level, state.skills.dancing.level) < 1} onClick={() => act(`perform:${state.skills.music.level >= state.skills.dancing.level ? "music" : "dancing"}`)} />
          {work}
          <Tile emoji="🧑‍🤝‍🧑" title="Meet performers" hint="1 hour · meet people and build connections" onClick={() => act("chat")} />
        </div>
      );
      break;
    case "techhub":
      body = (
        <div className={styles.grid}>
          <Tile emoji="👨‍💻" title="Coding workshop · $25" hint="2 hours · Coding +18 XP" disabled={state.money < 25} onClick={() => act("lesson:coding")} />
          <Tile emoji="🧩" title="Build a team project" hint="2 hours · Coding +10 XP · earn a small stipend" onClick={() => act("project")} />
          <Tile emoji="💻" title="Practise coding" hint="2 hours · Coding +12 XP" onClick={() => act("learncoding")} />
          {work}
          <Tile emoji="🤝" title="Network with developers" hint="1 hour · meet people and build connections" onClick={() => act("chat")} />
        </div>
      );
      break;
    case "restaurant":
      body = (
        <Block title="🍽️ Community Restaurant" note="Dine in · meals are cheaper than delivery">
          <p className={styles.note}>Order at the counter, then eat whenever you're ready. Purchases are instant; travelling here is what advances the clock.</p>
          <div className={styles.grid}>{RESTAURANT_MEALS.map((meal) => <Tile key={meal.id} emoji={meal.emoji} title={`${meal.name} · $${meal.price}`} hint={`${meal.desc} · add to inventory`} disabled={state.money < meal.price} onClick={() => act(`restaurant:${meal.id}`)} />)}</div>
          <div className={styles.grid}>
            <Tile emoji="🍳" title="Cooking class · $25" hint="2 hours · Cooking +18 XP" disabled={state.money < 25} onClick={() => act("lesson:cooking")} />
            {work}
            <Tile emoji="🧑‍🍳" title="Meet kitchen staff" hint="1 hour · make a contact" onClick={() => act("chat")} />
          </div>
        </Block>
      );
      break;
    case "downtown":
      body = threads ? (
        <Block title="🧥 Threadline" note="Open 10 AM – 8 PM">
          <p className={styles.note}>What you wear changes how the city treats you. Change outfits from your wardrobe at home.</p>
          <div className={styles.grid}>
            {OUTFITS.filter((o) => o.price > 0).map((o) => {
              const owned = livingOf(state).wardrobe.includes(o.id);
              return <Tile key={o.id} emoji="🧥" title={o.name} hint={owned ? "In your wardrobe" : `$${o.price} · ${o.effect}`} disabled={owned || state.money < o.price} onClick={() => act(`wardrobe:buy:${o.id}`)} />;
            })}
          </div>
          <Button variant="ghost" size="sm" onClick={() => setThreads(false)}><Glyph e="←" /> Back to the street</Button>
        </Block>
      ) : shady ? (
        <Block title="🏪 Lucky Deals Emporium" note="All sales final">
          <Items items={SHADY_ITEMS} money={state.money} act={act} />
          <Button variant="ghost" size="sm" onClick={() => setShady(false)}><Glyph e="←" /> Back to the street</Button>
        </Block>
      ) : (
        <>
          <div className={styles.grid}>
            <Tile emoji="🧑‍🤝‍🧑" title="Meet people" hint="Make friends · small risk of trouble" onClick={() => act("chat")} />
            {work}
          </div>
          <button className={styles.storefront} onClick={() => setShady(true)}>
            <span><Glyph e="🏪" /></span>
            <div>
              <b>LUCKY DEALS EMPORIUM</b>
              <small>"Everything must go! Guaranteed results!" · tap to enter</small>
            </div>
          </button>
          <button className={styles.storefront} onClick={() => setThreads(true)}>
            <span><Glyph e="🧥" /></span>
            <div>
              <b>THREADLINE</b>
              <small>Clothes for every part of your life · tap to enter</small>
            </div>
          </button>
        </>
      );
      break;
    case "pawnshop":
      body = <Block title="🪙 The Pawn Shop" note={`Stock rotates every ${DAYS_PER_WEEK} days · ${formatDateHud(state.day)}`}>
        <p className={styles.note}>Second-hand finds, questionable collectibles, and the occasional bargain. Check descriptions before buying; prices and stock change over time.</p>
        {state.pawnShopStock.length ? <Items items={state.pawnShopStock} money={state.money} act={act} /> : <p className={styles.note}>The shelves are empty. Come back after the next stock refresh.</p>}
      </Block>;
      break;
    case "salon":
      body = <Block title="💇 Salon & Spa" note={`Looks: ${Math.round(state.looks)}/100`}>
        <div className={styles.grid}>
          <Tile emoji="💈" title="Salon visit · $45" hint="2 hours · Looks +9 · resets maintenance timer" disabled={state.money < 45} onClick={() => act("groom:salon")} />
          <Tile emoji="🧖" title="Spa treatment · $80" hint="3 hours · Looks +14 · resets maintenance timer" disabled={state.money < 80} onClick={() => act("groom:spa")} />
        </div>
        <p className={styles.note}>Looks changes slowly. Six days without grooming gradually lowers it; appearance influences some first impressions but never decides every social outcome.</p>
      </Block>;
      break;
    case "bank":
      body = (
        <>
          <BankPanel state={state} act={act} />
          {workHere && <div className={styles.grid}>{work}</div>}
        </>
      );
      break;
    case "jobber":
      body = (
        <Block title="💼 Jobber's Employment Office" note="Career advice · No powers, just paperwork">
          <p className={styles.note}>Jobber is an elderly employment consultant with a reputation that somehow makes the whole city think she's a superhero. She insists she's just very good at finding people jobs.</p>
          {!state.job && <p className={styles.note}>You're currently unemployed. Browse the vacancies below and apply to a company; every ordinary hire now goes through its interview.</p>}
          {state.job && <p className={styles.note}>Current position: <strong>{getJob(state.job, state.lore).name}</strong> at <strong>{state.employment?.employer || "Local Employer"}</strong>. You must stay at least 3 days before changing jobs.</p>}
          {state.jobInterview && (interviewHidden
            ? <div className={styles.friend}><b>Interview in progress</b><span>Your place is saved. Pick up where you left off.</span><Button size="sm" onClick={() => setInterviewHidden(false)}>Resume interview</Button></div>
            : <InterviewCard state={state} act={act} onMinimise={() => setInterviewHidden(true)} />)}
          <p className={styles.note}>Pick an industry, then tap a job to see the full details before you apply. You can interview for up to five roles a day.</p>
          <JobberBoard state={state} act={act} jobs={availableJobs} careerExperience={careerExperience} />
        </Block>
      );
      break;
  }

  return (
    <section className={styles.scene} style={{ ["--tone" as string]: place.tone }}>
      <div className={styles.banner}>
        <div className={styles.bannerEmoji}><Glyph e={place.emoji} /></div>
        <div className={styles.bannerText}>
          <h2>{place.name}</h2>
          <p>{place.desc} {place.id !== "home" && place.id !== "hospital" ? `· ${place.id === "park" ? "Open 5 AM–10 PM" : place.id === "shop" ? "Open 7 AM–10 PM" : place.id === "lab" ? "Open 8 AM–6 PM" : place.id === "gym" ? "Open 6 AM–11 PM" : place.id === "bank" ? "Open 9 AM–4 PM" : place.id === "studio" ? "Open 9 AM–11 PM" : place.id === "techhub" ? "Open 8 AM–9 PM" : place.id === "restaurant" ? "Open 7 AM–11 PM" : "Open 8 AM–2 AM"}` : ""}</p>
        </div>
        <div className={styles.bannerActions}>
          <Button variant="outline" size="sm" className={styles.phoneButton} onClick={openPhone} aria-label="Open phone"><Phone size={17} /><span>Phone</span></Button>
          <Button variant="outline" size="sm" aria-expanded={!!hint} onClick={() => setHint(hint ? null : leadtoolHint(state))}><Glyph e="💡" /> {hint ? "Thanks" : "Hint"}</Button>
          <Button variant="outline" size="sm" disabled={admitted || mapLocked} onClick={leave}>
            {admitted || mapLocked ? <Lock size={15} /> : <MapIcon size={15} />} {admitted ? "Can't leave" : mapLocked ? "Finish your meal" : "City map"}
          </Button>
        </div>
      </div>
      {hint && (
        <div className={`${styles.hint} ${styles[`hint_${hint.tone}`]}`} role="status">
          <LeadtoolAvatar size={44} mood={hint.tone === "urgent" ? "angry" : "happy"} />
          <p><b>Leadtool:</b> {hint.text}</p>
        </div>
      )}
      <div className={styles.body}>{today}{alsoHere}{body}</div>
    </section>
  );
}