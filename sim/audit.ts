// Static audit of career data: which jobs can actually be reached, and which qualifications are wired up.
import { JOBS } from "../src/helpers/jobsData";
import { COMPANY_VACANCIES } from "../src/helpers/companiesData";
import { CAREER_COURSES } from "../src/helpers/careerProgression";

const vac = new Set(COMPANY_VACANCIES.map((v) => v.jobId));
const quals = new Set(CAREER_COURSES.map((c) => c.qualificationId));

console.log("Jobs with NO vacancy anywhere (cannot be applied for):");
for (const j of JOBS) if (!vac.has(j.id)) console.log("  " + j.id.padEnd(22) + " $" + j.pay);

// Promotions only happen into a role with a vacancy at the SAME company.
console.log("\nJobs reachable by internal promotion (progression + vacancy at same company):");
for (const v of COMPANY_VACANCIES) {
  const j = JOBS.find((x) => x.id === v.jobId);
  for (const next of j?.progression ?? []) {
    if (COMPANY_VACANCIES.some((w) => w.jobId === next && w.companyId === v.companyId)) console.log("  " + v.companyId + ": " + v.jobId + " -> " + next);
  }
}

console.log("\nQualifications required by jobs that no course grants:");
for (const j of JOBS) for (const q of j.req?.qualifications ?? []) if (!quals.has(q)) console.log("  " + j.id + ": " + q);

console.log("\nCourses whose qualification no job requires:");
const used = new Set(JOBS.flatMap((j) => j.req?.qualifications ?? []));
for (const c of CAREER_COURSES) if (!used.has(c.qualificationId)) console.log("  " + c.id + ": " + c.qualificationId);

console.log("\nEntry-level jobs whose skill requirements are ignored by jobLock:");
for (const j of JOBS) if (j.req?.entryLevel && j.req.skills && !j.req.qualifications?.length) console.log("  " + j.id + " $" + j.pay + " needs " + JSON.stringify(j.req.skills) + " vacancy=" + vac.has(j.id));

// Crimes whose time window never overlaps any of their places' opening hours.
import { CRIMES } from "../src/helpers/crime";
import { isOpenAt } from "../src/helpers/world";
console.log("\nCrime/place combos that can never happen (place closed for the whole crime window):");
for (const d of CRIMES) for (const p of d.places) {
  const hrs = Array.from({ length: 24 }, (_, h) => h).filter((h) => !d.when || (d.when === "night" ? h >= 20 || h < 5 : h >= 8 && h < 18));
  const ok = hrs.filter((h) => isOpenAt(p, h) && isOpenAt(p, h + d.hours - 0.01));
  if (!ok.length) console.log(`  ${d.id} @ ${p} (${d.when ?? "any"})`);
  else if (ok.length < hrs.length) console.log(`  (partial) ${d.id} @ ${p}: possible only at hours ${ok.join(",")}`);
}
