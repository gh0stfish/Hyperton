import { useState } from "react";
import type { GameState } from "../helpers/gameEngine";
import { BALANCE } from "../helpers/balance";
import { CATEGORY_INFO, CRIMES, ROLES, TERRITORY, crimeBlock, crimeOdds, crimeOf, placeLabel, repTier, wantedLabel } from "../helpers/crime";
import type { CrimeCategory, CrimeDef, Role } from "../helpers/crime";
import { lawOf } from "../helpers/law";
import { oddsLabel } from "../helpers/missions";
import { placeAccess } from "../helpers/world";
import { crimeGame } from "../helpers/minigames";
import type { MiniGameSpec } from "../helpers/minigames";
import { MiniGame } from "./MiniGame";
import { Block, Tile } from "./SceneTiles";
import { Glyph } from "./Glyph";
import styles from "./WorldPanels.module.css";

function Meter({ label, value, tone, note }: { label: string; value: number; tone: string; note: string }) {
  return (
    <div className={styles.meter}>
      <span>{label}</span>
      <i><i style={{ width: `${value}%`, background: tone }} /></i>
      <b>{note}</b>
    </div>
  );
}

/** One crime: a "do it" tile where it happens, a "go there" tile elsewhere. */
export function CrimeTile({ state, def, act, goTo }: { state: GameState; def: CrimeDef; act: (id: string) => void; goTo?: (id: string) => void }) {
  const here = def.places.includes(state.location);
  const block = crimeBlock(state, def);
  const where = def.places.map(placeLabel).join(" or ");
  if (!here) {
    const target = def.places.find((p) => placeAccess(state, p).ok) ?? def.places[0];
    return <Tile emoji={CATEGORY_INFO[def.category].icon} title={def.name} hint={`At ${where}${def.when ? ` · ${def.when === "night" ? "after dark" : "daytime"}` : ""} · ${def.desc}`} disabled={!goTo || !placeAccess(state, target).ok} onClick={() => goTo?.(target)} />;
  }
  return <CrimeDoTile state={state} def={def} act={act} block={block} />;
}

/** The job itself: played as a mini-game (difficulty from your odds) or left to chance. */
function CrimeDoTile({ state, def, act, block }: { state: GameState; def: CrimeDef; act: (id: string) => void; block: string | null }) {
  const [spec, setSpec] = useState<MiniGameSpec | null>(null);
  const odds = crimeOdds(state, def);
  return (
    <>
      <Tile emoji={CATEGORY_INFO[def.category].icon} title={def.name} hint={block ?? `${oddsLabel(odds)} (${Math.round(odds * 100)}%) · ${def.hours}h · ${def.energy} energy · ${def.pay[1] ? `$${def.pay[0]}–${def.pay[1]}` : "loot"} · risk of arrest`} disabled={!!block} onClick={() => setSpec(crimeGame(state, def, odds))} />
      {spec && <MiniGame spec={spec} onCancel={() => setSpec(null)} onDone={(score) => { setSpec(null); act(score === null ? `crime:do:${def.id}` : `crime:do:${def.id}:mg:${score}`); }} />}
    </>
  );
}

/** Crimes you can attempt right where you are. */
export function CrimeHere({ state, act }: { state: GameState; act: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const here = CRIMES.filter((c) => c.places.includes(state.location));
  if (!here.length || state.age < 18) return null;
  if (!open) return (
    <button type="button" className={styles.shady} onClick={() => setOpen(true)}>
      <Glyph e="🕵" /> <span><b>The wrong side of the law</b><small>{here.length} way{here.length === 1 ? "" : "s"} to make dishonest money here · tap to look</small></span>
    </button>
  );
  return (
    <Block title="🕵 Crime here" note={`Criminal rep ${crimeOf(state).rep} · ${repTier(crimeOf(state).rep).label}`}>
      <p className={styles.text}>Every job risks police attention, arrest and court. It all goes on your criminal record, not your public reputation.</p>
      <div className={styles.grid}>{here.map((d) => <CrimeTile key={d.id} state={state} def={d} act={act} />)}</div>
      <button type="button" className={styles.link} onClick={() => setOpen(false)}>Put it out of your mind</button>
    </Block>
  );
}

/** Your organisation: members, roles, territory and the rival war. Actions only work at HQ. */
export function OrgPanel({ state, act, goTo }: { state: GameState; act: (id: string) => void; goTo?: (id: string) => void }) {
  const c = crimeOf(state);
  const org = c.org;
  const [name, setName] = useState("");
  const C = BALANCE.crime;
  const atHq = state.location === "orghq";
  if (!org) {
    const canFound = c.rep >= C.orgMinRep;
    return (
      <Block title="🚩 Criminal organisation" note="None">
        <p className={styles.text}>Found your own crew: a base by the scrapyard, members with roles, territory to hold and a rival (the Elbow Clan) who won't like it. Needs a criminal reputation of {C.orgMinRep} and ${C.orgCost.toLocaleString()}, founded at the Underpass.</p>
        {state.location === "hideout" ? (
          <div className={styles.row}>
            <input className={styles.input} value={name} maxLength={28} placeholder="Name your organisation" onChange={(e) => setName(e.target.value)} aria-label="Organisation name" />
            <button type="button" className={styles.go} disabled={!canFound || state.money < C.orgCost || name.trim().length < 3} onClick={() => act(`crime:org:found:${name.trim()}`)}>Found it · ${C.orgCost.toLocaleString()}</button>
          </div>
        ) : goTo && <button type="button" className={styles.go} disabled={!placeAccess(state, "hideout").ok} onClick={() => goTo("hideout")}>{placeAccess(state, "hideout").ok ? "Go to the Underpass" : `The Underpass: criminal rep ${C.hideoutRep} needed`}</button>}
      </Block>
    );
  }
  return (
    <Block title={`🚩 ${org.name}`} note={`Founded day ${org.foundedDay}`}>
      <Meter label="Influence" value={org.influence} tone="#d6577b" note={`${org.influence}`} />
      <Meter label="Elbow Clan rivalry" value={org.rivalry} tone="#ff4d5e" note={org.rivalry >= 60 ? "War" : org.rivalry >= 30 ? "Tense" : "Quiet"} />
      <p className={styles.text}>Territory: {org.territory.map(placeLabel).join(", ") || "none"}.</p>
      <ul className={styles.members}>
        {org.members.map((m) => (
          <li key={m.id}>
            <b>{m.name}</b>
            <select value={m.role} aria-label={`${m.name}'s role`} onChange={(e) => act(`crime:org:role:${m.id}:${e.target.value}`)}>
              {(Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
            </select>
            <small>loyalty {m.loyalty}</small>
          </li>
        ))}
        {!org.members.length && <li><small>No members yet. Recruit at your HQ or the Underpass.</small></li>}
      </ul>
      <p className={styles.text}>{(Object.keys(ROLES) as Role[]).map((r) => `${ROLES[r].label}: ${ROLES[r].note.toLowerCase()}`).join(". ")}.</p>
      {atHq || state.location === "hideout" ? (
        <div className={styles.grid}>
          <Tile emoji="🤝" title={`Recruit · $${C.recruitCost}`} hint={`${org.members.length}/${C.orgMaxMembers} members`} disabled={org.members.length >= C.orgMaxMembers || state.money < C.recruitCost} onClick={() => act("crime:org:recruit")} />
          {atHq && <Tile emoji="💰" title="Run today's operations" hint={org.lastOpDay === state.day ? "Done today" : "2 hours · income from members and territory · keeps the crew loyal"} disabled={org.lastOpDay === state.day || !org.members.length} onClick={() => act("crime:org:op")} />}
          {atHq && <Tile emoji="👊" title="Hit back at the Elbow Clan" hint={org.rivalry < 20 ? "Nothing to answer for" : "3 hours · risky · cools the war if it works"} disabled={org.rivalry < 20} onClick={() => act("crime:org:retaliate")} />}
          {atHq && TERRITORY.filter((t) => !org.territory.includes(t)).slice(0, 3).map((t) => (
            <Tile key={t} emoji="🚩" title={`Move in on ${placeLabel(t)}`} hint={`Needs influence ${org.territory.length * 15} and ${org.territory.length + 1} members · angers the Clan`} disabled={org.influence < org.territory.length * 15 || org.members.length < org.territory.length + 1} onClick={() => act(`crime:org:expand:${t}`)} />
          ))}
        </div>
      ) : goTo && <button type="button" className={styles.go} onClick={() => goTo("orghq")}>Go to {org.name} HQ</button>}
    </Block>
  );
}

/** Menu > Crime: reputation, police attention, legal status, every activity by category, and your organisation. */
export function CrimePanel({ state, act, goTo }: { state: GameState; act: (id: string) => void; goTo: (id: string) => void }) {
  const c = crimeOf(state);
  const tier = repTier(c.rep);
  const w = wantedLabel(c.wanted);
  const law = lawOf(state);
  const [cat, setCat] = useState<CrimeCategory>("financial");
  const status = law.custody
    ? law.custody.stage === "fugitive" ? `On the run, wanted for ${law.custody.charge.name}.` : law.custody.stage === "prison" ? `Serving a sentence for ${law.custody.charge.name}. Release on day ${law.custody.releaseDay}.` : `In custody, charged with ${law.custody.charge.name}. Court ${state.day < law.custody.courtDay ? "tomorrow" : "today"} at 9 AM.`
    : law.summons ? `Summoned to the Police Station about ${law.summons.charge.name}${law.summons.charge.framed ? " (a frame-up)" : ""}. Go within two days.` : null;
  return (
    <div className={styles.panel}>
      <div className={styles.statusCard}>
        <span className={styles.kicker}>CRIMINAL RECORD</span>
        <strong>{tier.label}</strong>
        <small>Criminal reputation is separate from your public reputation and fame. It fades if you stop. {c.convictions ? `${c.convictions} conviction${c.convictions === 1 ? "" : "s"}.` : "No convictions."}</small>
        <Meter label="Criminal reputation" value={c.rep} tone="#8f7bd6" note={tier.next !== null ? `${c.rep}/${tier.next}` : `${c.rep}`} />
        <Meter label="Police attention" value={c.wanted} tone={w.tone === "bad" ? "#ff4d5e" : w.tone === "warn" ? "#f3c93e" : "#3fbf6e"} note={w.label} />
        {status && <p className={styles.alert}>{status}</p>}
      </div>
      <div className={styles.tabs} role="tablist">
        {(Object.keys(CATEGORY_INFO) as CrimeCategory[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={cat === k} className={cat === k ? styles.tabOn : styles.tab} onClick={() => setCat(k)}><Glyph e={CATEGORY_INFO[k].icon} /> {CATEGORY_INFO[k].label.replace(" crimes", "").replace(" activities", "")}</button>
        ))}
      </div>
      <p className={styles.text}>{cat === "organized" ? "Organised crime: crew jobs at the Underpass, and your own organisation below." : cat === "super" ? "Powers or technology, used against the city. Registered heroes caught at this lose their licence." : "Tap a job to go where it happens; at the place, tap again to try it."}</p>
      <div className={styles.grid}>
        {CRIMES.filter((d) => d.category === cat).map((d) => <CrimeTile key={d.id} state={state} def={d} act={act} goTo={goTo} />)}
      </div>
      <OrgPanel state={state} act={act} goTo={goTo} />
      {(c.record.length > 0 || law.history.length > 0) && (
        <Block title="📋 Record" note="Most recent first">
          <ul className={styles.record}>
            {[...law.history].reverse().map((h, i) => <li key={`h${i}`}><b>Day {h.day}</b> {h.charge}{h.framed ? " (framed)" : ""}: {h.outcome}</li>)}
            {[...c.record].reverse().slice(0, 8).map((r, i) => <li key={`r${i}`}><b>Day {r.day}</b> {CRIMES.find((x) => x.id === r.id)?.name ?? r.id}: {r.ok ? "got away with it" : "botched"}{r.caught ? ", identified" : ""}</li>)}
          </ul>
        </Block>
      )}
      <p className={styles.text}>Summonses and arrests are handled at the Police Station, trials at the Courthouse, and sentences are served at Blackwater Correctional.</p>
    </div>
  );
}
