import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Activity, AlertTriangle, ChevronLeft, Crown, EyeOff, Lock, Minus, Search, Shield, Swords, TrendingDown, TrendingUp, Trophy, Users } from "lucide-react";
import type { GameState } from "../helpers/gameEngine";
import type { HeroRecord } from "../helpers/newsSystem";
import { PLAYER_HERO_ID, PROTECTED_POWERWATCH_NAMES } from "../helpers/powerWatchSystem";
import type { PowerWatchRank } from "../helpers/powerWatchSystem";
import { HeroPortrait } from "./HeroPortrait";
import { SuitPortrait } from "./SuitPortrait";
import styles from "./PowerWatch.module.css";

type Side = "hero" | "villain";
type Tab = "rank" | "directory" | "feed";

const STATUS_COLOR: Record<string, string> = {
  Active: "#3ddc97",
  Villain: "#ff4d6d",
  Wanted: "#ff4d6d",
  Missing: "#ffb84d",
  Retired: "#9aa0c7",
  Deceased: "#8a7fb8",
  Arrested: "#ff8a4d",
  Exposed: "#ff6fb1",
};

const sideOf = (h: HeroRecord): Side => (h.alignment === "Villain" ? "villain" : "hero");
const scoreOf = (h: HeroRecord): number => Math.max(0, Math.min(100, sideOf(h) === "villain" ? (h.threatLevel ?? h.reputation) : (h.recognition ?? h.reputation)));
const isProtected = (h: HeroRecord) => PROTECTED_POWERWATCH_NAMES.has(h.id.toLowerCase()) || PROTECTED_POWERWATCH_NAMES.has(h.name.toLowerCase());
/** Every ranked character wears a mask. Records without an explicit alignment (e.g. The Wraith) fall back to their status. */
const maskSide = (h: HeroRecord): "Hero" | "Villain" => h.alignment ?? (h.status === "Villain" || h.status === "Wanted" ? "Villain" : "Hero");
/** Draws the player's own persona in their actual suit rather than a generated face. */
const PlayerFace = createContext<((size: number) => ReactNode) | null>(null);
function Face({ hero, size }: { hero: HeroRecord; size: number }) {
  const player = useContext(PlayerFace);
  if (hero.id === PLAYER_HERO_ID && player) return <>{player(size)}</>;
  return <HeroPortrait name={hero.name} seed={hero.avatarSeed} alignment={maskSide(hero)} id={hero.id} size={size} />;
}

function Mover({ rank }: { rank?: PowerWatchRank }) {
  if (!rank) return null;
  if (rank.previousPosition === null) return <span className={`${styles.move} ${styles.mNew}`}>NEW</span>;
  const diff = rank.previousPosition - rank.position;
  if (diff > 0) return <span className={`${styles.move} ${styles.mUp}`}><TrendingUp size={11} /> {diff}</span>;
  if (diff < 0) return <span className={`${styles.move} ${styles.mDown}`}><TrendingDown size={11} /> {Math.abs(diff)}</span>;
  return <span className={`${styles.move} ${styles.mSame}`}><Minus size={11} /></span>;
}

function StatusPill({ status }: { status: string }) {
  return <span className={styles.status} style={{ ["--st" as string]: STATUS_COLOR[status] || "#9aa0c7" }}>{status}</span>;
}

function Gauge({ value, side, label }: { value: number; side: Side; label: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className={`${styles.gauge} ${side === "villain" ? styles.gaugeHot : ""}`}>
      <svg viewBox="0 0 80 80" width="92" height="92" role="img" aria-label={`${label} ${value} out of 100`}>
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} transform="rotate(-90 40 40)" />
      </svg>
      <b>{value}</b>
      <small>{label}</small>
    </div>
  );
}

function PodiumSlot({ hero, rank, place, onOpen }: { hero: HeroRecord; rank: PowerWatchRank; place: 1 | 2 | 3; onOpen: (h: HeroRecord) => void }) {
  return (
    <button className={`${styles.slot} ${styles[`p${place}`]}`} onClick={() => onOpen(hero)} aria-label={`Number ${place}: ${hero.name}`}>
      {place === 1 && <Crown className={styles.crown} size={20} />}
      <span className={styles.slotPic}><Face hero={hero} size={place === 1 ? 74 : 58} /></span>
      <strong>{hero.name}{hero.id === PLAYER_HERO_ID && <span className={styles.you}>YOU</span>}</strong>
      <span className={styles.slotScore}>{scoreOf(hero)}</span>
      <span className={styles.medal}>#{place}</span>
      <Mover rank={rank} />
    </button>
  );
}

function RankRow({ hero, rank, onOpen }: { hero: HeroRecord; rank?: PowerWatchRank; onOpen: (h: HeroRecord) => void }) {
  const side = sideOf(hero);
  return (
    <button className={`${styles.row} ${hero.id === PLAYER_HERO_ID ? styles.rowYou : ""}`} onClick={() => onOpen(hero)}>
      <span className={styles.pos}>{rank ? rank.position : "—"}</span>
      <Face hero={hero} size={42} />
      <span className={styles.rowText}>
        <strong>{hero.name}{hero.id === PLAYER_HERO_ID && <span className={styles.you}>YOU</span>}</strong>
        <small>{hero.powers.slice(0, 2).join(" · ") || "Abilities unknown"}</small>
        <span className={styles.bar}><i className={side === "villain" ? styles.hot : ""} style={{ width: `${scoreOf(hero)}%` }} /></span>
      </span>
      <span className={styles.rowEnd}>
        <b>{scoreOf(hero)}</b>
        <Mover rank={rank} />
      </span>
    </button>
  );
}

function Dossier({ hero, rank, news, onBack }: { hero: HeroRecord; rank?: PowerWatchRank; news: GameState["newsArticles"]; onBack: () => void }) {
  const side = sideOf(hero);
  const history = (hero.history || []).slice().reverse();
  return (
    <div className={styles.dossier}>
      <header className={styles.dBar}>
        <button className={styles.back} onClick={onBack}><ChevronLeft size={17} /> Back</button>
        <span className={styles.classified}>{side === "villain" ? "THREAT FILE" : "HERO FILE"}</span>
      </header>
      <section className={`${styles.banner} ${side === "villain" ? styles.bannerHot : ""}`}>
        <Face hero={hero} size={86} />
        <div>
          <span className={styles.kicker}>POWER WATCH DOSSIER</span>
          <h2>{hero.name}</h2>
          <StatusPill status={hero.status} />
          <small>{hero.affiliation || "Unknown affiliation"}</small>
        </div>
      </section>

      <section className={styles.metrics}>
        <Gauge value={scoreOf(hero)} side={side} label={side === "villain" ? "Threat" : "Recognition"} />
        <div className={styles.kv}>
          <span><small>Current rank</small><b>{rank ? `#${rank.position}` : "Unranked"}</b></span>
          <span><small>Previous rank</small><b>{rank && rank.previousPosition ? `#${rank.previousPosition}` : "—"}</b></span>
          <span><small>Reputation</small><b>{hero.reputation}/100</b></span>
        </div>
      </section>

      <section className={styles.block}>
        <h3>POWERS</h3>
        <div className={styles.chips}>{hero.powers.length ? hero.powers.map((p) => <span key={p}>{p}</span>) : <span>Not publicly documented</span>}</div>
      </section>

      <section className={styles.block}>
        <h3>IDENTITY</h3>
        <p className={styles.identity}>
          {hero.id === PLAYER_HERO_ID && !hero.identityPublic ? <><Lock size={14} /> Confidential. Only you know it's {hero.secretIdentity}.</> : hero.identityPublic ? <>{hero.secretIdentity || "Unknown"}</> : <><Lock size={14} /> {hero.secretIdentity ? "Confidential. Identity not public." : "Unknown"}</>}
        </p>
      </section>

      <section className={styles.counters}>
        <div><b>{hero.successfulRescues || 0}</b><small>Rescues</small></div>
        <div><b>{hero.crimeRecord || 0}</b><small>Incidents</small></div>
      </section>
      <p className={styles.activity}>{hero.activity || "No recent public activity."}</p>

      <section className={styles.block}>
        <h3>TIMELINE</h3>
        <ol className={styles.timeline}>
          {history.map((x, i) => <li key={i}><b>Day {x.day}</b><span>{x.text}</span></li>)}
        </ol>
      </section>

      <section className={styles.block}>
        <h3>IN THE NEWS</h3>
        {news.length ? news.map((x) => <p className={styles.newsLine} key={x.id}><b>Day {x.day}</b> {x.headline}</p>) : <p className={styles.muted}>No linked news coverage yet.</p>}
      </section>
    </div>
  );
}

/** Power Watch: a dark intelligence console that ranks heroes and villains. */
export function PowerWatch({ state, onHome }: { state: GameState; onHome: () => void }) {
  const [tab, setTab] = useState<Tab>("rank");
  const [side, setSide] = useState<Side>("hero");
  const [selected, setSelected] = useState<HeroRecord | null>(null);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");

  const heroes = (state.heroes || []).filter((h) => !isProtected(h) || ["sentinel", "the wraith"].includes(h.id.toLowerCase()));
  const byId = useMemo(() => new Map(heroes.map((h) => [h.id, h])), [heroes]);
  const heroRanks = state.heroRankings || [];
  const villainRanks = state.villainRankings || [];
  const allRanks = [...heroRanks, ...villainRanks];
  const ranks = side === "hero" ? heroRanks : villainRanks;
  const entries = ranks.map((r) => ({ rank: r, hero: byId.get(r.characterId) })).filter((e): e is { rank: PowerWatchRank; hero: HeroRecord } => !!e.hero);
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  const activity = (state.activityLog || []).slice().reverse().slice(0, 10);
  const statusChanges = heroes.filter((h) => ["Deceased", "Missing", "Retired", "Exposed", "Arrested"].includes(h.status)).slice().reverse().slice(0, 6);
  const filters = ["All", "Heroes", "Villains", "Active", "Wanted", "Missing", "Retired", "Deceased", "Arrested", "Exposed"];
  const listed = heroes.filter((h) => {
    const okFilter = filter === "All" || h.status === filter || (filter === "Villains" && h.alignment === "Villain") || (filter === "Heroes" && h.alignment !== "Villain");
    const okQuery = !query.trim() || h.name.toLowerCase().includes(query.trim().toLowerCase());
    return okFilter && okQuery;
  });

  const open = (h: HeroRecord) => setSelected(h);
  const selectedRank = selected ? allRanks.find((x) => x.characterId === selected.id) : undefined;
  const coverage = selected ? (state.newsArticles || []).filter((x) => x.relatedHeroId === selected.id).slice(0, 5) : [];

  const persona = state.hero?.persona;
  const playerFace = persona ? (size: number) => <SuitPortrait name={persona.name} appearance={state.appearance} seed={state.name} suit={persona.suit} villain={persona.alignment === "Villain"} size={size} /> : null;

  if (selected) {
    return (
      <PlayerFace.Provider value={playerFace}>
        <div className={styles.app}>
          <Dossier hero={selected} rank={selectedRank} news={coverage} onBack={() => setSelected(null)} />
        </div>
      </PlayerFace.Provider>
    );
  }

  return (
    <PlayerFace.Provider value={playerFace}>
    <div className={styles.app}>
      <header className={styles.header}>
        <button className={styles.iconBtn} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
        <div className={styles.brand}>
          <span className={styles.logo}><Shield size={16} /></span>
          <div>
            <strong>POWER WATCH</strong>
            <small>Week {Math.floor((state.day - 1) / 7) + 1} · Updated day {state.lastRankingDay}</small>
          </div>
        </div>
        <span className={styles.scan}><i /> LIVE</span>
      </header>

      <div className={styles.body}>
        {tab === "rank" && (
          <>
            <div className={styles.toggle} role="tablist" aria-label="Ranking side">
              <button role="tab" aria-selected={side === "hero"} className={side === "hero" ? styles.toggleHero : ""} onClick={() => setSide("hero")}><Trophy size={14} /> Heroes</button>
              <button role="tab" aria-selected={side === "villain"} className={side === "villain" ? styles.toggleVillain : ""} onClick={() => setSide("villain")}><AlertTriangle size={14} /> Villains</button>
            </div>
            <p className={styles.caption}>{side === "hero" ? "Top 10 heroes this week, ranked by public recognition." : "Top 10 villains this week, ranked by threat level."}</p>

            {podium.length > 0 && (
              <section className={`${styles.podium} ${side === "villain" ? styles.podiumHot : ""}`}>
                {podium[1] && <PodiumSlot hero={podium[1].hero} rank={podium[1].rank} place={2} onOpen={open} />}
                <PodiumSlot hero={podium[0].hero} rank={podium[0].rank} place={1} onOpen={open} />
                {podium[2] && <PodiumSlot hero={podium[2].hero} rank={podium[2].rank} place={3} onOpen={open} />}
              </section>
            )}
            {entries.length === 0 && <p className={styles.empty}>No ranked {side === "hero" ? "heroes" : "villains"} yet.</p>}
            <div className={styles.list}>
              {rest.map(({ hero, rank }) => <RankRow key={hero.id} hero={hero} rank={rank} onOpen={open} />)}
            </div>
          </>
        )}

        {tab === "directory" && (
          <>
            <label className={styles.search}>
              <Search size={15} />
              <input value={query} placeholder="Search characters" onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className={styles.filters} role="tablist" aria-label="Status filter">
              {filters.map((f) => <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? styles.fOn : ""} onClick={() => setFilter(f)}>{f}</button>)}
            </div>
            {listed.length === 0 ? <p className={styles.empty}>No characters match.</p> : (
              <div className={styles.grid}>
                {listed.map((h) => (
                  <button key={h.id} className={styles.tile} onClick={() => open(h)}>
                    <Face hero={h} size={56} />
                    <strong>{h.name}</strong>
                    <StatusPill status={h.status} />
                    <span className={styles.tileScore}>{sideOf(h) === "villain" ? "Threat" : "Recognition"} {scoreOf(h)}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "feed" && (
          <>
            <section className={styles.block}>
              <h3><Activity size={13} /> LIVE ACTIVITY</h3>
              {activity.length === 0 ? <p className={styles.muted}>Quiet so far. Activity appears as the city moves.</p> : (
                <ol className={styles.timeline}>{activity.map((x, i) => <li key={`${x.id}-${i}`}><b>Day {x.day}</b><span>{x.text}</span></li>)}</ol>
              )}
            </section>
            <section className={styles.block}>
              <h3><EyeOff size={13} /> STATUS BOARD</h3>
              {statusChanges.length === 0 ? <p className={styles.muted}>No missing, retired or fallen characters.</p> : (
                <div className={styles.board}>{statusChanges.map((h) => <button key={h.id} onClick={() => open(h)}><span>{h.name}</span><StatusPill status={h.status} /></button>)}</div>
              )}
            </section>
          </>
        )}
      </div>

      <nav className={styles.tabbar} aria-label="Power Watch sections">
        <button className={tab === "rank" ? styles.tabOn : styles.tab} onClick={() => setTab("rank")}><Trophy size={18} /><span>Rankings</span></button>
        <button className={tab === "directory" ? styles.tabOn : styles.tab} onClick={() => setTab("directory")}><Users size={18} /><span>Directory</span></button>
        <button className={tab === "feed" ? styles.tabOn : styles.tab} onClick={() => setTab("feed")}><Swords size={18} /><span>Activity</span></button>
      </nav>
    </div>
    </PlayerFace.Provider>
  );
}
