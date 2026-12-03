import { useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "./Button";
import { COMPANIES, COMPANY_VACANCIES } from "../helpers/companiesData";
import type { Company, Vacancy } from "../helpers/companiesData";
import { jobLock } from "../helpers/jobsData";
import type { CareerIndustry, Job } from "../helpers/jobsData";
import { SKILL_INFO, placeName } from "../helpers/gameEngine";
import type { GameState, SkillKey } from "../helpers/gameEngine";
import styles from "./JobberBoard.module.css";
import { Glyph } from "./Glyph";

const INDUSTRY_ICONS: Record<CareerIndustry, string> = {
  Technology: "💻",
  "Business & Finance": "💼",
  Healthcare: "🏥",
  "Law & Government": "⚖️",
  Education: "🎓",
  "Media & Entertainment": "🎬",
  "Engineering & Construction": "🏗️",
  "Hospitality & Retail": "🍽️",
  "Transportation & Logistics": "🚚",
  "Security & Emergency Services": "🛡️",
};

interface BoardProps {
  state: GameState;
  act: (id: string) => void;
  jobs: Job[];
  careerExperience: number;
}

interface Row {
  vacancy: Vacancy;
  company: Company;
  job: Job;
  openLeft: number;
}

function Bar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={styles.bar}>
      <span>{label}</span>
      <i aria-hidden="true"><b style={{ width: `${pct}%` }} /></i>
      <strong>{pct}/100</strong>
    </div>
  );
}

export function JobberBoard({ state, act, jobs, careerExperience }: BoardProps) {
  const industries = [...new Set(jobs.map((j) => j.industry))];
  const [industry, setIndustry] = useState<string>(industries.includes("Technology") ? "Technology" : industries[0] || "");
  const [openId, setOpenId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const rows: Row[] = [];
  for (const company of COMPANIES) {
    if (company.industry !== industry) continue;
    for (const vacancy of COMPANY_VACANCIES) {
      if (vacancy.companyId !== company.id) continue;
      const job = jobs.find((j) => j.id === vacancy.jobId);
      const openLeft = vacancy.openings - (state.vacancyFilledCounts?.[vacancy.id] || 0);
      if (job && openLeft > 0) rows.push({ vacancy, company, job, openLeft });
    }
  }
  const openRow = openId ? rows.find((r) => r.vacancy.id === openId) || null : null;

  useEffect(() => {
    if (!openRow) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openRow?.vacancy.id]);

  const lockFor = (job: Job) =>
    jobLock(job, { lore: state.lore, reputation: state.reputation, fitness: state.fitness, skills: state.skills, qualifications: state.qualifications, experience: careerExperience });

  // Mirrors the order of the checks in the engine's jobber:apply action, so the button never claims it will work when it won't.
  const applyBlock = (row: Row): string | null => {
    const lock = lockFor(row.job);
    const attempts = (state.recruitmentAttempts || []).filter((x) => x.day === state.day);
    if (lock) return `You aren't qualified yet: ${lock}.`;
    if (state.jobInterview) return "Finish your current interview first.";
    if (state.job === row.job.id) return `You're already working as a ${row.job.name}.`;
    if (state.job && state.employment && state.day - state.employment.startedDay < 3) return "Stay at least 3 days at your current job before switching.";
    if (attempts.length >= 5) return "You've used all 5 interviews for today.";
    if (attempts.some((x) => x.companyId === row.company.id && x.jobId === row.job.id)) return "You've already interviewed for this role today.";
    return null;
  };

  const requirementLines = (job: Job): string[] => {
    const req = job.req;
    if (!req) return ["No special requirements. Anyone can apply."];
    const lines: string[] = [];
    const skills = Object.entries(req.skills || {});
    if (skills.length) lines.push(`Skills: ${skills.map(([k, level]) => `${SKILL_INFO[k as SkillKey]?.name || k} ${level}`).join(" + ")}`);
    if (req.fitness !== undefined) lines.push(`Fitness ${req.fitness}`);
    if (req.rep !== undefined) lines.push(`Reputation ${req.rep}`);
    if (req.tier !== undefined) lines.push(`Family background tier ${req.tier + 1}+`);
    if (req.experience !== undefined) lines.push(`${req.experience} career experience`);
    if (req.qualifications?.length) lines.push(`Qualifications: ${req.qualifications.map((q) => q.replaceAll("_", " ")).join(", ")}`);
    const sectors = (req.sectors || []).filter((x) => x !== "none");
    if (sectors.length) lines.push(`Or a family connection in ${sectors.join(" / ")}`);
    if (req.entryLevel) lines.push("Entry-level friendly");
    return lines.length ? lines : ["No special requirements. Anyone can apply."];
  };

  const apply = (row: Row) => {
    setOpenId(null);
    act(`jobber:apply:${row.company.id}:${row.vacancy.id}`);
  };

  return (
    <div className={styles.board}>
      <div className={styles.tabs} role="tablist" aria-label="Industries">
        {industries.map((name) => (
          <button key={name} role="tab" aria-selected={industry === name} className={industry === name ? styles.tabActive : styles.tab} onClick={() => setIndustry(name)}>
            <span aria-hidden="true"><Glyph e={INDUSTRY_ICONS[name as CareerIndustry] || "💼"} /></span> {name}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className={styles.empty}>No open vacancies in {industry} right now. Check another industry or come back after the next hiring round.</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((row) => {
            const locked = !!lockFor(row.job);
            return (
              <li key={row.vacancy.id}>
                <button className={styles.row} onClick={() => setOpenId(row.vacancy.id)} aria-haspopup="dialog" aria-label={`${row.company.name}, ${row.job.name}, $${row.job.pay} per day. Open details`}>
                  <span className={styles.avatar} aria-hidden="true"><Glyph e={INDUSTRY_ICONS[row.company.industry]} /></span>
                  <span className={styles.rowText}>
                    <strong>{row.company.name}</strong>
                    <span>{row.job.name}</span>
                  </span>
                  <span className={styles.wage}>
                    <b>${row.job.pay}</b>
                    <small>per day</small>
                  </span>
                  {locked && <span className={styles.lock} role="img" aria-label="Requirements not met" title="Requirements not met"><Glyph e="🔒" /></span>}
                  <span className={styles.chevron} aria-hidden="true">›</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {openRow && (() => {
        const { company, job, vacancy, openLeft } = openRow;
        const lock = lockFor(job);
        const blocked = applyBlock(openRow);
        const progression = job.progression.map((id) => jobs.find((j) => j.id === id)?.name).filter(Boolean) as string[];
        return (
          <div className={styles.backdrop} onClick={() => setOpenId(null)}>
            <section className={styles.card} role="dialog" aria-modal="true" aria-label={`${job.name} at ${company.name}`} onClick={(e) => e.stopPropagation()}>
              <header className={styles.cardHead}>
                <span className={styles.cardIcon} aria-hidden="true"><Glyph e={INDUSTRY_ICONS[company.industry]} /></span>
                <div className={styles.cardTitle}>
                  <span className={styles.kicker}>{company.industry.toUpperCase()}</span>
                  <h3>{job.name}</h3>
                  <p>{company.name}{company.governmentOwned ? " · Government-owned" : ""}</p>
                </div>
                <button ref={closeRef} className={styles.close} onClick={() => setOpenId(null)} aria-label="Close job details">×</button>
              </header>

              <div className={styles.cardBody}>
                <div className={styles.facts}>
                  <div><span>DAILY WAGE</span><strong className={styles.gold}>${job.pay}</strong></div>
                  <div><span>ENERGY</span><strong>{job.energy}</strong></div>
                  <div><span>SHIFT</span><strong>3 hours</strong></div>
                  <div><span>OPENINGS</span><strong>{openLeft}</strong></div>
                  <div><span>DIFFICULTY</span><strong aria-label={`${job.difficulty} out of 5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size="1em" fill={i < job.difficulty ? "currentColor" : "none"} strokeWidth={2.2} aria-hidden="true" style={{ verticalAlign: "-0.12em" }} />)}</strong></div>
                  <div><span>WORKS AT</span><strong>{job.place === "home" ? "Home" : placeName(job.place)}</strong></div>
                </div>
                <p className={styles.small}>Paid per shift, one shift a day. {job.path}.</p>

                <section className={styles.section}>
                  <h4>THE ROLE</h4>
                  <ul>{job.responsibilities.map((x) => <li key={x}>{x}</li>)}</ul>
                  <p className={styles.small}><strong>Expected:</strong> {job.performanceExpectations.join(" · ")}</p>
                  {progression.length > 0 && <p className={styles.small}><strong>Can lead to:</strong> {progression.join(", ")}</p>}
                </section>

                <section className={styles.section}>
                  <h4>THE COMPANY</h4>
                  <p className={styles.small}>{company.type} · {company.size} · {company.location}</p>
                  <Bar label="Reputation" value={company.reputation} />
                  <Bar label="Stability" value={company.financialStability} />
                  <p className={styles.small}>{company.culture}. {company.managementStyle} management. Promotion: {company.promotionOpportunities}.</p>
                  <p className={styles.small}><strong>Hiring standard:</strong> {company.hiringStandards}.</p>
                </section>

                <section className={styles.section}>
                  <h4>PERKS</h4>
                  <p className={styles.small}>{company.benefits.join(", ")} · {company.paidLeaveDays} days paid leave · Health insurance: {company.healthInsurance ? "Yes" : "No"}</p>
                  <p className={styles.small}>{company.overtimePolicy}.</p>
                </section>

                <section className={styles.section}>
                  <h4>REQUIREMENTS</h4>
                  <ul>{requirementLines(job).map((x) => <li key={x}>{x}</li>)}</ul>
                  <p className={lock ? styles.bad : styles.good}>{lock ? <><Glyph e="🔒" color="currentColor" /> {lock}</> : <><Glyph e="✓" color="currentColor" /> You meet the requirements</>}</p>
                </section>

                <p className={styles.small}>Applying starts a short 3-question interview. Passing earns you an offer.</p>
              </div>

              <footer className={styles.cardFoot}>
                {blocked && <p className={styles.reason}>{blocked}</p>}
                <div className={styles.actions}>
                  <Button variant="outline" onClick={() => setOpenId(null)}>Close</Button>
                  <Button disabled={!!blocked} onClick={() => apply(openRow)}>Apply for this job</Button>
                </div>
              </footer>
            </section>
          </div>
        );
      })()}
    </div>
  );
}