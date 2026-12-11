// Reusable "player habits" for the scenarios: careers, training, powers, patrols, registration and crime.
import type { Sim } from "./harness";
import { getJobs, jobLock, getInterviewQuestions } from "../src/helpers/jobsData";
import { COMPANY_VACANCIES, getCompany } from "../src/helpers/companiesData";
import { scannerCalls, missionDef, optionOdds } from "../src/helpers/missions";
import { POWERS, nodeLock, edgeOf } from "../src/helpers/heroSystem";
import { assess, challengeOdds, CHALLENGES, canApply } from "../src/helpers/registration";
import { CRIMES, crimeBlock, crimeOdds, crimeRisk } from "../src/helpers/crime";
import { studyStatus } from "../src/helpers/origins";
import { isOpenAt } from "../src/helpers/world";

const careerXp = (sim: Sim) => (sim.s.employment?.experience || 0) + (sim.s.employmentHistory || []).reduce((a, r) => a + (r.experience || 0), 0);

/** Best open vacancy this character qualifies for, or null. */
export function bestVacancy(sim: Sim) {
  const s = sim.s;
  const jobs = getJobs(s.lore);
  const tried = new Set((s.recruitmentAttempts || []).filter((x) => x.day === s.day).map((x) => `${x.companyId}:${x.jobId}`));
  let best: { companyId: string; vacancyId: string; jobId: string; pay: number } | null = null;
  for (const v of COMPANY_VACANCIES) {
    const job = jobs.find((j) => j.id === v.jobId);
    if (!job || job.id === s.job) continue;
    if ((s.vacancyFilledCounts?.[v.id] || 0) >= v.openings) continue;
    if (tried.has(`${v.companyId}:${v.jobId}`)) continue;
    if (jobLock(job, { lore: s.lore, reputation: s.reputation, fitness: s.fitness, skills: s.skills, qualifications: s.qualifications, experience: careerXp(sim) })) continue;
    if (!best || job.pay > best.pay) best = { companyId: v.companyId, vacancyId: v.id, jobId: job.id, pay: job.pay };
  }
  return best;
}

/** Visit Jobber and interview for the best-paying job that beats the current salary. A player gets ~80% of answers right. */
export function jobHunt(sim: Sim, accuracy = 0.8) {
  const s = sim.s;
  const current = s.employment?.salary ?? 0;
  if (s.employment && s.day - s.employment.startedDay < 3) return;
  for (let tries = 0; tries < 3; tries++) {
    const v = bestVacancy(sim);
    if (!v || v.pay <= current) return;
    if (!isOpenAt("jobber", sim.s.hour) || !isOpenAt("jobber", sim.s.hour + 1)) return;
    if (!sim.go("jobber")) return;
    if (!sim.act(`jobber:apply:${v.companyId}:${v.vacancyId}`)) return;
    const job = getJobs(sim.s.lore).find((j) => j.id === v.jobId)!;
    const qs = getInterviewQuestions(job.industry);
    for (let q = 0; q < 3 && sim.s.jobInterview && !sim.s.jobInterview.offerReady; q++) {
      const qq = qs[sim.s.jobInterview.questionIndex];
      const pickIdx = Math.random() < accuracy ? qq.answer : (qq.answer + 1) % qq.options.length;
      sim.act(`jobber:answer:${pickIdx}`);
    }
    if (sim.s.jobInterview?.offerReady) {
      sim.act("jobber:accept");
      sim.journal.push({ day: sim.s.day, hour: sim.s.hour, text: `Hired: ${job.name} at ${getCompany(v.companyId)?.name} for $${job.pay}/shift.` });
      sim.count("jobs-taken");
      return;
    }
    sim.count("interviews-failed");
  }
}

/** Go to work if a shift is possible now. */
export function workShift(sim: Sim) {
  const s = sim.s;
  if (!s.job || s.dailyActivities.includes("work")) return;
  const place = getJobs(s.lore).find((j) => j.id === s.job)?.place ?? "downtown";
  if (place !== "home" && (!isOpenAt(place, s.hour + 1) || !isOpenAt(place, s.hour + 3))) return;
  if (!sim.go(place)) return;
  sim.survive();
  if (sim.s.location !== place) sim.go(place);
  if (sim.act("work")) sim.count("shifts");
}

/** Ask for a raise once in a while. */
export function maybeRaise(sim: Sim) {
  const e = sim.s.employment;
  if (e && e.workScore >= 80 && e.shiftsCompleted >= 8 && sim.s.day % 7 === 0) sim.act("raise:request");
}

/** The once-in-a-lifetime routes to a power: public lab tours (any day) and Aether studies. */
export function powerHunt(sim: Sim) {
  const s = sim.s;
  if (s.powers) return;
  const study = studyStatus(s);
  if (study.open && s.hour >= 8 && s.hour <= 14 && s.energy > 35 && s.health >= 50 && s.powerOrigin?.lastSessionDay !== s.day) {
    if (sim.go("lab")) { if (sim.act("origin:study")) sim.count("study-sessions"); }
  }
  if (!sim.s.powers && sim.s.hour >= 8 && sim.s.hour < 16 && !sim.s.dailyActivities.includes("tour") && sim.s.money > 30) {
    if (sim.go("lab")) { if (sim.act("tour")) sim.count("lab-tours"); }
  }
  if (sim.s.powers) sim.note(`POWER AWAKENED via ${sim.s.powerOrigin?.source}.`);
}

/** Choose a spark and spend skill points (combat and stealth first). */
export function managePower(sim: Sim, prefer: string[] = ["speed", "illusion", "empath", "strength", "kinesis", "volt", "force", "flight"]) {
  const h = sim.s.hero;
  if (!sim.s.powers || !h) return;
  if (!h.power && h.choices.length) {
    const pick = prefer.find((p) => h.choices.includes(p as never)) ?? h.choices[0];
    sim.act(`power:choose:${pick}`);
    sim.note(`Chose power: ${POWERS[pick as keyof typeof POWERS].name} (offered: ${h.choices.join(", ")}).`);
  }
  const hh = sim.s.hero!;
  if (!hh.power) return;
  const order = ["control1", "b1", "a1", "b2", "a2", "control2", "cap"];
  for (const id of order) {
    const node = POWERS[hh.power].nodes.find((n) => n.id === id);
    if (node && !sim.s.hero!.nodes.includes(id) && !nodeLock(sim.s, node)) sim.act(`power:unlock:${id}`);
  }
}

/** Get physically ready for hero work: gym + dojo. */
export function train(sim: Sim) {
  const s = sim.s;
  if (s.hour >= 6 && s.hour < 21 && !s.dailyActivities.includes("exercise") && s.energy > 30 && sim.go("gym")) {
    sim.act("exercise");
    if (sim.s.energy > 25) sim.act("practice:fighting");
  }
  if ((sim.s.skills.fighting.level < 4 || sim.s.skills.discipline.level < 4) && sim.s.money > 60 && sim.s.energy > 30 && sim.s.hour >= 7 && sim.s.hour < 19 && sim.go("dojo")) {
    sim.act("place:dojo:class");
  }
}

export function trainPower(sim: Sim) {
  const h = sim.s.hero;
  if (!h?.power || h.strain >= 50 || sim.s.energy < 30) return;
  if (sim.s.location === "home" || sim.go("home")) sim.act("power:train");
}

/** Answer up to `max` scanner calls, picking the best option each beat. */
export function patrol(sim: Sim, max = 2) {
  for (let n = 0; n < max; n++) {
    const s = sim.s;
    if (s.dead || s.hospitalUntil > 0 || s.law?.custody) return;
    if (s.energy < 30 || s.health < 45) return;
    if ((s.hero?.strain ?? 0) >= 70) { sim.act("power:rest"); }
    const calls = scannerCalls(sim.s);
    if (!calls.length) return;
    // Prefer official assignments, then the Wraith, then the lowest danger.
    const sorted = [...calls].sort((a, b) => (b.id.includes("-pw-") ? 10 : 0) + (b.id.includes("wraith") ? 5 : 0) - ((a.id.includes("-pw-") ? 10 : 0) + (a.id.includes("wraith") ? 5 : 0)) || missionDef(a.missionId)!.danger - missionDef(b.missionId)!.danger);
    const call = sorted[0];
    if (!sim.act(`patrol:respond:${call.id}`)) return;
    const def = missionDef(call.missionId)!;
    for (let beat = 0; beat < 2; beat++) {
      const m = sim.s.hero?.patrol?.mission;
      if (!m || m.done) break;
      const b = def.beats[m.stage];
      let bi = 0, bo = -1;
      b.options.forEach((o, i) => { const odds = optionOdds(sim.s, def, b, o); if (odds > bo) { bo = odds; bi = i; } });
      sim.act(`patrol:act:${bi}`);
    }
    const m = sim.s.hero?.patrol?.mission;
    if (m?.done) { sim.count(`calls:${def.villain ? "villain" : "hero"}:${m.wins}wins`); }
    sim.act("patrol:end");
    sim.handlePrompts();
  }
}

/** Register with Power Watch once the assessment is good enough. */
export function tryRegister(sim: Sim) {
  const s = sim.s;
  if (!canApply(s).ok) return;
  const a = assess(s);
  if (a.score < (a.powered ? 45 : 58) || s.energy < 50 || s.money < 80) return;
  if (s.hour < 8 || s.hour > 17 || !sim.go("powerwatch")) return;
  if (!sim.act("reg:apply")) return;
  sim.count("registration-attempts");
  for (let i = 0; i < 3 && sim.s.registry?.status === "testing"; i++) {
    const ch = CHALLENGES[sim.s.registry.test!.stage];
    const as = assess(sim.s);
    let bi = 0, bo = -1;
    ch.options.forEach((o, k) => { const odds = challengeOdds(sim.s, as, o); if (odds > bo) { bo = odds; bi = k; } });
    sim.act(`reg:act:${bi}`);
  }
  sim.note(`Power Watch test result: ${sim.s.registry?.status} (assessment ${a.score}).`);
}

/** Commit the crime with the best expected payout per unit of risk that is possible here, within a wanted budget. */
export function commitCrime(sim: Sim, opts: { maxWanted: number; places?: string[] } = { maxWanted: 35 }) {
  const s = sim.s;
  if (s.law?.custody || s.law?.summons) return false;
  if ((s.crime?.wanted ?? 0) > opts.maxWanted) return false;
  let best: { id: string; place: string; score: number } | null = null;
  for (const d of CRIMES) {
    for (const place of d.places) {
      if (place === "home" && s.location !== "home") continue;
      if (!isOpenAt(place, s.hour + 1) || !isOpenAt(place, s.hour + 0.5)) { sim.count(`crime-listed-but-place-closed:${d.id}@${place}`); continue; }
      const probe = { ...s, location: place };
      if (crimeBlock(probe as never, d)) continue;
      const odds = crimeOdds(s, d);
      const risk = crimeRisk(s, d, true) * odds + crimeRisk(s, d, false) * (1 - odds);
      const ev = odds * (d.pay[0] + d.pay[1]) / 2 + (d.id === "prototype" ? 500 : 0);
      const score = ev * (1 - risk * 1.5) - risk * d.severity * 150 + d.rep * 15;
      if (!best || score > best.score) best = { id: d.id, place, score };
    }
  }
  if (!best) return false;
  if (best.place !== s.location && !sim.go(best.place)) return false;
  const ok = sim.act(`crime:do:${best.id}`);
  if (ok) sim.count(`crime:${best.id}`);
  return ok;
}

/** Run the criminal organisation: found it, recruit, run rackets, expand. */
export function runOrg(sim: Sim, name: string) {
  const s = sim.s;
  const c = s.crime;
  if (!c || s.law?.custody) return;
  if (!c.org) {
    if (c.rep >= 30 && s.money + s.savings > 2200 && (s.hour >= 18 || s.hour < 4)) {
      if (s.money < 1600) sim.act("mobilebank:withdraw:1700");
      if (sim.go("hideout") && sim.act(`crime:org:found:${name}`)) sim.note(`Founded the organisation "${name}".`);
    }
    return;
  }
  if (!sim.go("orghq")) return;
  for (let i = 0; i < 2 && (sim.s.crime?.org?.members.length ?? 0) < 6 && sim.s.money > 500; i++) sim.act("crime:org:recruit");
  // Give each role a job: one lookout, one hacker, the rest muscle/driver.
  const org = sim.s.crime!.org!;
  if (org.members.length >= 3 && !org.members.some((m) => m.role === "lookout")) sim.act(`crime:org:role:${org.members[0].id}:lookout`);
  if (sim.s.crime!.org!.lastOpDay !== sim.s.day) sim.act("crime:org:op");
  const o = sim.s.crime!.org!;
  const free = ["downtown", "pawnshop", "restaurant", "salon", "park", "techhub", "shop"].find((p) => !o.territory.includes(p));
  if (free && o.influence >= o.territory.length * 15 && o.members.length >= o.territory.length + 1) sim.act(`crime:org:expand:${free}`);
  if (o.rivalry >= 50) sim.act("crime:org:retaliate");
}

export function hasEdge(sim: Sim) { return !!edgeOf(sim.s); }
