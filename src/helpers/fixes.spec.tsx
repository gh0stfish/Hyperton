import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { arrest } from "./law";
import { COMPANY_VACANCIES } from "./companiesData";
import { JOBS } from "./jobsData";
import { CAREER_COURSES } from "./careerProgression";
import { CRIMES, crimeBlock } from "./crime";
import { canApply } from "./registration";

const base = (patch: Partial<GameState> = {}): GameState =>
  hydrate({ ...newGameState("Casey Morgan", generateLore("Casey Morgan"), { age: 25 }).state, tutorialStage: "complete", hour: 12, money: 500, energy: 90, ...patch });

describe("bug fixes from the simulation report", () => {
  it("B1: a prisoner rushed to hospital can be treated and is discharged back into custody", () => {
    let s = base();
    arrest(s, { name: "assault", severity: 3, framed: false }, "Caught.", () => 0.5);
    s.law = { ...s.law!, custody: { ...s.law!.custody!, stage: "prison", releaseDay: s.day + 20 } };
    s.location = "hospital";
    s.hospitalUntil = (s.day - 1) * 24 + s.hour + 6;
    const rest = performAction(s, 0, "hospital:bedrest");
    expect(rest.logs[0]).not.toContain("Not from in here");
    s = rest.state;
    s.hospitalUntil = (s.day - 1) * 24 + s.hour; // treatment finished
    const out = performAction(s, 0, "hospital:discharge").state;
    expect(out.hospitalUntil).toBe(0);
    expect(out.location).toBe("prison");
  });

  it("B5: household bills come out of savings before going into arrears", () => {
    const s = base({ money: 0, savings: 5000, hour: 22, location: "home" });
    const next = performAction(s, 0, "sleep").state;
    expect(next.rentArrears).toBe(0);
    expect(next.savings).toBeLessThan(5000);
  });

  it("B12: every job (except freelancing, which is Giglance) has a company that hires for it", () => {
    const hired = new Set(COMPANY_VACANCIES.map((v) => v.jobId));
    const missing = JOBS.filter((j) => j.id !== "freelance" && !hired.has(j.id)).map((j) => j.id);
    expect(missing).toEqual([]);
  });

  it("B13: every qualification a job requires can be earned on a course", () => {
    const granted = new Set(CAREER_COURSES.map((c) => c.qualificationId));
    const missing = JOBS.flatMap((j) => (j.req?.qualifications ?? []).filter((q) => !granted.has(q)));
    expect(missing).toEqual([]);
  });

  it("B22: the Crime menu doesn't offer jobs at closed places, except break-ins", () => {
    const s = base({ hour: 23, location: "salon" });
    s.crime = { ...s.crime!, rep: 50 };
    const extortion = CRIMES.find((c) => c.id === "extortion")!;
    expect(crimeBlock(s, extortion)).toContain("closed");
    const proto = CRIMES.find((c) => c.id === "prototype")!;
    expect(proto.breakIn).toBe(true);
  });

  it("B30: a revoked hero can apply again after 120 clean days", () => {
    let s = base({ powers: true });
    s = performAction(s, 0, `power:choose:${s.hero!.choices[0]}`).state;
    s = performAction(s, 0, "identity:create:Hero:domino:#2f6fe0:#ffe04a:1:Nightjar").state;
    s.registry = { ...s.registry!, status: "revoked", revokedDay: s.day } as never;
    expect(canApply(s).ok).toBe(false);
    s.day += 121;
    expect(canApply(s).ok).toBe(true);
  });
});
