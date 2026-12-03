import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { CAREER_PATHS, getJobs, JOBS, jobLock } from "./jobsData";

describe("Hyperton career catalogue and eligibility", () => {
  const baseLore = () => ({ ...generateLore("Career Test"), sectors: [] as any[] });

  it("allows a character to qualify through skills without a family connection", () => {
    const lore = baseLore();
    const developer = getJobs(lore).find((item) => item.id === "developer")!;
    expect(jobLock(developer, { lore, reputation: 0, fitness: 0, skills: { coding: { level: 2, xp: 0 }, technology: { level: 1, xp: 0 } } })).toBeNull();
  });

  it("allows a relevant family connection to replace skill requirements, but not experience", () => {
    const lore = { ...baseLore(), sectors: ["tech"] as any[] };
    const senior = getJobs(lore).find((item) => item.id === "software_developer")!;
    expect(jobLock(senior, { lore, reputation: 0, fitness: 0, skills: {}, experience: 5 })).toBeNull();
    expect(jobLock(senior, { lore, reputation: 0, fitness: 0, skills: {}, experience: 0 })).toContain("career experience");
  });

  it("keeps entry-level roles accessible without wealth, skills or family connections", () => {
    const lore = baseLore();
    const entry = getJobs(lore).find((item) => item.id === "it_technician")!;
    expect(jobLock(entry, { lore, reputation: 0, fitness: 0, skills: {}, experience: 0 })).toBeNull();
  });

  it("never lets a family connection bypass a mandatory professional licence", () => {
    const lore = { ...baseLore(), sectors: ["health"] as any[] };
    const nurse = getJobs(lore).find((item) => item.id === "nurse")!;
    expect(jobLock(nurse, { lore, reputation: 0, fitness: 0, skills: {}, experience: 0 })).toContain("nursing license");
    expect(jobLock(nurse, { lore, reputation: 0, fitness: 0, skills: {}, qualifications: ["nursing_license"] })).toBeNull();
  });

  it("preserves legacy job IDs and has no duplicate job IDs or titles", () => {
    const ids = JOBS.map((item) => item.id);
    const titles = JOBS.map((item) => item.name.toLocaleLowerCase());
    expect(ids).toContain("retail");
    expect(ids).toContain("developer");
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("keeps career path references and per-shift pay data valid", () => {
    const ids = new Set(JOBS.map((item) => item.id));
    for (const path of CAREER_PATHS) for (const id of path.jobIds) expect(ids.has(id)).toBeTrue();
    for (const item of JOBS) {
      expect(item.pay).toBeGreaterThan(0);
      for (const next of item.progression) expect(ids.has(next)).toBeTrue();
    }
  });
});