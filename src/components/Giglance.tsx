import { useEffect, useState } from "react";
import { Bike, Briefcase, Check, ChevronLeft, Clock, GraduationCap, Home, Laptop, Palette, Search, Star, User, Wallet, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SKILL_INFO, SKILL_KEYS, freelanceReputationLabel, freelanceSuccessChance, totalHours } from "../helpers/gameEngine";
import type { FreelanceArea, FreelanceRequest, GameState } from "../helpers/gameEngine";
import { GiglanceLogo } from "./GiglanceLogo";
import styles from "./Giglance.module.css";
import { Glyph } from "./Glyph";

type Tab = "home" | "find" | "jobs" | "profile";

const AREAS: { id: FreelanceArea; Icon: LucideIcon; blurb: string }[] = [
  { id: "Technology", Icon: Laptop, blurb: "Code, fixes, websites" },
  { id: "Creative", Icon: Palette, blurb: "Design, writing, media" },
  { id: "Business", Icon: Briefcase, blurb: "Admin, accounts, plans" },
  { id: "Education", Icon: GraduationCap, blurb: "Tutoring and training" },
  { id: "Domestic", Icon: Home, blurb: "Home help and repairs" },
  { id: "Delivery", Icon: Bike, blurb: "Errands and parcels" },
];
const AREA_ICON: Record<string, LucideIcon> = Object.fromEntries(AREAS.map((a) => [a.id, a.Icon]));

const CLIENT_COLORS = ["#12a8b8", "#3f6bff", "#8b4dff", "#e0843a", "#2fa56b", "#d6456b"];
const clientColor = (name: string) => CLIENT_COLORS[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % CLIENT_COLORS.length];
const money = (n: number) => `$${n.toLocaleString()}`;
const cleanName = (value: string) => value.replace(/[^a-zA-Z0-9_.-]/g, "");

function Stars({ rep }: { rep: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(rep / 20)));
  return (
    <span className={styles.stars} role="img" aria-label={`${filled} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => <Star key={i} size="1em" fill={i < filled ? "currentColor" : "none"} strokeWidth={2.2} aria-hidden="true" style={{ verticalAlign: "-0.12em", opacity: i < filled ? 1 : 0.35 }} />)}
    </span>
  );
}

interface GiglanceProps {
  state: GameState;
  act: (id: string) => void;
  onHome: () => void;
}

interface RequestCardProps {
  state: GameState;
  req: FreelanceRequest;
  expanded: boolean;
  full: boolean;
  onToggle: () => void;
  act: (id: string) => void;
}

function RequestCard({ state, req, expanded, full, onToggle, act }: RequestCardProps) {
  const level = state.skills[req.skill]?.level || 0;
  const meets = level >= req.requiredLevel;
  const chance = Math.round(freelanceSuccessChance(state, req) * 100);
  const Icon = AREA_ICON[req.category] || Briefcase;
  return (
    <article className={styles.job}>
      {req.special && <span className={styles.ribbon}>Priority</span>}
      <div className={styles.jobTop}>
        <span className={styles.client} style={{ background: clientColor(req.client) }} aria-hidden="true">{req.client[0]}</span>
        <div className={styles.jobTitle}>
          <strong>{req.title}</strong>
          <small>{req.client}</small>
        </div>
        <span className={styles.price}>{money(req.payment)}</span>
      </div>
      <div className={styles.chips}>
        <span className={styles.chip}><Icon size={12} /> {req.category}</span>
        <span className={`${styles.chip} ${styles[req.difficulty.toLowerCase()]}`}>{req.difficulty}</span>
        <span className={styles.chip}><Clock size={12} /> {req.durationHours}h</span>
      </div>
      <p className={expanded ? styles.desc : styles.descClamp}>{req.description}</p>
      <button className={styles.more} onClick={onToggle} aria-expanded={expanded}>{expanded ? "Show less" : "Read more"}</button>
      <div className={styles.match}>
        <span className={meets ? styles.matchOk : styles.matchLow}>
          {meets ? <Check size={13} /> : <X size={13} />} {SKILL_INFO[req.skill].name} Lv. {req.requiredLevel} {meets ? "· you qualify" : `· you're Lv. ${level}`}
        </span>
        <span className={styles.odds}>{chance}% success odds</span>
      </div>
      <div className={styles.meter} aria-hidden="true"><i style={{ width: `${chance}%` }} /></div>
      <div className={styles.jobActions}>
        <button className={styles.ghost} onClick={() => act(`freelance:decline:${req.id}`)}>Decline</button>
        <button className={styles.cta} disabled={full} onClick={() => act(`freelance:accept:${req.id}`)}>{full ? "Finish a job first (2/2)" : "Accept job"}</button>
      </div>
    </article>
  );
}

/** The Giglance phone app: a small freelance marketplace with a bottom tab bar. */
export function Giglance({ state, act, onHome }: GiglanceProps) {
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>("home");
  const [filter, setFilter] = useState<string>("All");
  const [open, setOpen] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [area, setArea] = useState<FreelanceArea>("Technology");

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 700);
    return () => clearTimeout(t);
  }, []);

  const profile = state.freelanceProfile;
  const now = totalHours(state);
  const activeCount = state.activeFreelanceJobs.length;
  const full = activeCount >= 2;

  if (booting) {
    return (
      <div className={styles.splash}>
        <GiglanceLogo size={84} />
        <strong>Giglance</strong>
        <small>Find gigs. Get paid.</small>
        <div className={styles.loadBar}><i /></div>
      </div>
    );
  }

  const header = (
    <header className={styles.header}>
      <button className={styles.back} onClick={onHome} aria-label="Back to home screen"><ChevronLeft size={18} /></button>
      <div className={styles.brand}>
        <GiglanceLogo size={26} />
        <strong>Giglance</strong>
      </div>
      {profile ? (
        <span className={styles.rating} aria-label={`Reputation ${profile.reputation} out of 100`}><Glyph e="★" /> {profile.reputation}</span>
      ) : <span />}
    </header>
  );

  // ---- onboarding ----
  if (!profile) {
    const valid = username.length >= 3;
    const skills = SKILL_KEYS.filter((k) => state.skills[k].level > 0).map((k) => `${SKILL_INFO[k].name} Lv. ${state.skills[k].level}`);
    return (
      <div className={styles.app}>
        {header}
        <div className={styles.body}>
          <section className={styles.hero}>
            <GiglanceLogo size={64} />
            <h2>Work on your terms.</h2>
            <p>Pick up client gigs that fit your skills. Free to join, no commitment.</p>
            <ul>
              <li><Check size={14} /> Choose gigs that match your skills</li>
              <li><Check size={14} /> Get paid for every completed job</li>
              <li><Check size={14} /> Build a reputation to unlock better work</li>
            </ul>
          </section>

          <section className={styles.card}>
            <h3 className={styles.cardTitle}>Create your profile</h3>
            <label className={styles.label} htmlFor="gl-username">Username</label>
            <div className={styles.field}>
              <span>@</span>
              <input id="gl-username" value={username} maxLength={24} placeholder="pixelpilot" autoCapitalize="none" autoCorrect="off" onChange={(e) => setUsername(cleanName(e.target.value))} />
            </div>
            <small className={valid || username.length === 0 ? styles.hint : styles.hintBad}>{valid ? "Looks good." : "At least 3 letters or numbers. Dots, dashes and underscores are fine."}</small>

            <span className={styles.label}>Main area of work</span>
            <div className={styles.areaGrid} role="radiogroup" aria-label="Main area of work">
              {AREAS.map(({ id, Icon, blurb }) => (
                <button key={id} role="radio" aria-checked={area === id} className={area === id ? styles.areaOn : styles.area} onClick={() => setArea(id)}>
                  <Icon size={18} />
                  <strong>{id}</strong>
                  <small>{blurb}</small>
                </button>
              ))}
            </div>

            <p className={styles.note}><strong>Your skills:</strong> {skills.join(" · ") || "None yet. Beginner-friendly gigs are available."}</p>
            <button className={styles.cta} disabled={!valid} onClick={() => act(`freelance:register:${username}:${area}`)}>Create free profile</button>
            <small className={styles.fine}>One-time registration. No subscription and no fees.</small>
          </section>
        </div>
      </div>
    );
  }

  // ---- signed-in screens ----
  const categories = ["All", ...Array.from(new Set(state.freelanceRequests.map((r) => r.category)))];
  const shown = state.freelanceRequests.filter((r) => filter === "All" || r.category === filter);

  const tabs: { id: Tab; label: string; Icon: LucideIcon; badge?: number }[] = [
    { id: "home", label: "Home", Icon: Home },
    { id: "find", label: "Find work", Icon: Search, badge: state.freelanceRequests.length },
    { id: "jobs", label: "My jobs", Icon: Briefcase, badge: activeCount },
    { id: "profile", label: "Profile", Icon: User },
  ];

  const recent = state.freelanceHistory.slice().reverse();
  const outcomeLabel = { successful: "Delivered", average: "Accepted", failed: "Unpaid" } as const;

  return (
    <div className={styles.app}>
      {header}
      <div className={styles.body}>
        {tab === "home" && (
          <>
            <section className={styles.welcome}>
              <div>
                <small>Welcome back</small>
                <h2>@{profile.username}</h2>
                <span className={styles.level}>{freelanceReputationLabel(profile.reputation)}</span>
              </div>
              <Stars rep={profile.reputation} />
            </section>
            <section className={styles.stats}>
              <div><Wallet size={16} /><strong>{money(profile.totalEarnings)}</strong><small>Earned</small></div>
              <div><Check size={16} /><strong>{profile.completedJobs}</strong><small>Completed</small></div>
              <div><Briefcase size={16} /><strong>{activeCount}/2</strong><small>Active</small></div>
            </section>

            <div className={styles.sectionHead}><h3>New for you</h3><button onClick={() => setTab("find")}>See all</button></div>
            {state.freelanceRequests.length === 0 ? (
              <p className={styles.empty}>No new requests right now. New gigs show up as time passes.</p>
            ) : (
              state.freelanceRequests.slice(0, 2).map((req) => (
                <button key={req.id} className={styles.mini} onClick={() => { setFilter("All"); setOpen(req.id); setTab("find"); }}>
                  <span className={styles.client} style={{ background: clientColor(req.client) }} aria-hidden="true">{req.client[0]}</span>
                  <span className={styles.jobTitle}><strong>{req.title}</strong><small>{req.client} · {req.difficulty} · {req.durationHours}h</small></span>
                  <span className={styles.price}>{money(req.payment)}</span>
                </button>
              ))
            )}

            <div className={styles.sectionHead}><h3>In progress</h3><button onClick={() => setTab("jobs")}>Open</button></div>
            {activeCount === 0 ? (
              <p className={styles.empty}>Nothing in progress. Accept a gig when you're ready.</p>
            ) : (
              state.activeFreelanceJobs.map((j) => (
                <div key={j.request.id} className={styles.mini}>
                  <span className={styles.client} style={{ background: clientColor(j.request.client) }} aria-hidden="true">{j.request.client[0]}</span>
                  <span className={styles.jobTitle}><strong>{j.request.title}</strong><small>Due in {Math.max(0, j.dueAt - now)}h</small></span>
                  <span className={styles.price}>{money(j.request.payment)}</span>
                </div>
              ))
            )}
          </>
        )}

        {tab === "find" && (
          <>
            <div className={styles.filters} role="tablist" aria-label="Categories">
              {categories.map((c) => (
                <button key={c} role="tab" aria-selected={filter === c} className={filter === c ? styles.filterOn : styles.filter} onClick={() => setFilter(c)}>{c}</button>
              ))}
            </div>
            {full && <p className={styles.banner}>You have 2 active jobs. Finish one before accepting another.</p>}
            {shown.length === 0 ? <p className={styles.empty}>{state.freelanceRequests.length ? "No gigs in this category." : "You're all caught up. New requests arrive from time to time."}</p> : shown.map((req) => <RequestCard key={req.id} state={state} req={req} expanded={open === req.id} full={full} onToggle={() => setOpen(open === req.id ? null : req.id)} act={act} />)}
          </>
        )}

        {tab === "jobs" && (
          <>
            <div className={styles.sectionHead}><h3>Active ({activeCount}/2)</h3></div>
            {activeCount === 0 ? (
              <p className={styles.empty}>No active jobs. Accept one from Find work.</p>
            ) : (
              state.activeFreelanceJobs.map((j) => {
                const total = Math.max(1, j.dueAt - j.acceptedAt);
                const left = Math.max(0, j.dueAt - now);
                const pct = Math.max(4, Math.min(100, ((total - left) / total) * 100));
                return (
                  <article key={j.request.id} className={styles.job}>
                    <div className={styles.jobTop}>
                      <span className={styles.client} style={{ background: clientColor(j.request.client) }} aria-hidden="true">{j.request.client[0]}</span>
                      <div className={styles.jobTitle}><strong>{j.request.title}</strong><small>{j.request.client}</small></div>
                      <span className={styles.price}>{money(j.request.payment)}</span>
                    </div>
                    <p className={styles.descClamp}>{j.request.description}</p>
                    <div className={styles.dueRow}><span><Clock size={12} /> {left > 0 ? `Due in ${left}h` : "Due now"}</span><span>{j.request.durationHours}h of work</span></div>
                    <div className={styles.meter} aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
                    <button className={styles.cta} onClick={() => act(`freelance:complete:${j.request.id}`)}>Complete assignment · {j.request.durationHours}h</button>
                  </article>
                );
              })
            )}
            <div className={styles.sectionHead}><h3>History</h3></div>
            {recent.length === 0 ? (
              <p className={styles.empty}>Finished jobs will show up here.</p>
            ) : (
              recent.slice(0, 8).map((h, i) => (
                <div key={h.request.id + i} className={styles.mini}>
                  <span className={styles.client} style={{ background: clientColor(h.request.client) }} aria-hidden="true">{h.request.client[0]}</span>
                  <span className={styles.jobTitle}><strong>{h.request.title}</strong><small>Day {h.completedDay} · <b className={styles[h.outcome]}>{outcomeLabel[h.outcome]}</b></small></span>
                  <span className={styles.price}>{h.payment > 0 ? money(h.payment) : "$0"}</span>
                </div>
              ))
            )}
          </>
        )}

        {tab === "profile" && (
          <>
            <section className={styles.me}>
              <span className={styles.meAvatar} aria-hidden="true">{profile.username[0].toUpperCase()}</span>
              <h2>@{profile.username}</h2>
              <span className={styles.level}>{freelanceReputationLabel(profile.reputation)}</span>
              <Stars rep={profile.reputation} />
              <small>{profile.primaryArea} · Member since day {profile.registeredDay}</small>
            </section>
            <section className={styles.stats}>
              <div><Wallet size={16} /><strong>{money(profile.totalEarnings)}</strong><small>Earned</small></div>
              <div><Check size={16} /><strong>{profile.completedJobs}</strong><small>Completed</small></div>
              <div><Search size={16} /><strong>{profile.experience}</strong><small>Experience</small></div>
            </section>
            <div className={styles.sectionHead}><h3>Skills</h3></div>
            <section className={styles.card}>
              {SKILL_KEYS.filter((k) => state.skills[k].level > 0).length === 0 ? <p className={styles.note}>No developed skills yet. Practise to unlock tougher gigs.</p> : SKILL_KEYS.filter((k) => state.skills[k].level > 0).map((k) => (
                <div key={k} className={styles.skill}>
                  <span>{SKILL_INFO[k].emoji} {SKILL_INFO[k].name}</span>
                  <span className={styles.pips} aria-label={`Level ${state.skills[k].level} of 6`}>{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < state.skills[k].level ? styles.pipOn : ""} />)}</span>
                </div>
              ))}
            </section>
            <div className={styles.sectionHead}><h3>Qualifications</h3></div>
            {state.qualifications.length === 0 ? <p className={styles.empty}>No formal qualifications yet.</p> : <div className={styles.chips}>{state.qualifications.map((q) => <span className={styles.chip} key={q}>{q.replaceAll("_", " ")}</span>)}</div>}
          </>
        )}
      </div>

      <nav className={styles.tabbar} aria-label="Giglance sections">
        {tabs.map(({ id, label, Icon, badge }) => (
          <button key={id} className={tab === id ? styles.tabOn : styles.tab} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}>
            <Icon size={19} />
            <span>{label}</span>
            {badge ? <i className={styles.badge}>{badge}</i> : null}
          </button>
        ))}
      </nav>
    </div>
  );
}
