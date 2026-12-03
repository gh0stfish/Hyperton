import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { COMPANIES, COMPANY_VACANCIES, getCompany, getParentOwnedCompany, getVacanciesForJob, validateCompanyDatabase } from "./companiesData";

describe("Hyperton company and vacancy database", () => {
  it("has unique company and vacancy identifiers and valid vacancy references", () => {
    const result=validateCompanyDatabase();
    expect(result.duplicateCompanyIds).toBeFalse();
    expect(result.duplicateVacancyIds).toBeFalse();
    expect(result.invalidVacancies.length).toBe(0);
  });
  it("makes every Hyper-named company government-owned", () => {
    expect(resultHyperNames()).toBe(0);
  });
  function resultHyperNames() {
    return COMPANIES.filter(c=>c.name.toLowerCase().includes("hyper")&&!c.governmentOwned).length;
  }
  it("keeps Dwayne Enterprises privately owned by Clark Dwayne", () => {
    const dwayne=getCompany("dwayne-enterprises")!;
    expect(dwayne.governmentOwned).toBeFalse();
    expect(dwayne.ownedBy).toBe("Clark Dwayne");
  });
  it("finds parent-owned businesses without treating ordinary employers as family businesses", () => {
    expect(getParentOwnedCompany("Rivera's Diner")?.id).toBe("rivera-diner");
    expect(getParentOwnedCompany("Cobalt Software")).toBeUndefined();
  });
  it("keeps vacancies stable and role-specific", () => {
    expect(getVacanciesForJob("developer").length).toBeGreaterThan(0);
    expect(COMPANY_VACANCIES.some(v=>v.companyId==="dwayne-enterprises"&&v.jobId==="developer")).toBeTrue();
  });
});
