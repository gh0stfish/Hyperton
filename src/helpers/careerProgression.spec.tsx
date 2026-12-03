import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { newGameState, performAction, hydrate } from "./gameEngine";
import { CAREER_COURSES, courseEligibility } from "./careerProgression";
import { getJobs, jobLock } from "./jobsData";

describe("Career qualifications and progression",()=>{
  it("offers data-driven courses with institutions, duration, cost and career links",()=>{
    expect(CAREER_COURSES.length).toBeGreaterThan(8);
    expect(CAREER_COURSES.every(course=>course.institution && course.durationHours>0 && course.cost>=0 && course.qualificationId)).toBeTrue();
    expect(CAREER_COURSES.find(course=>course.qualificationId==="nursing_license")?.mandatoryFor).toContain("nurse");
  });

  it("awards a qualification only after completing the course at its institution",()=>{
    const state=newGameState("Student",generateLore("Student")).state;
    state.location="techhub";
    const result=performAction(state,0,"course:basic-computing");
    expect(result.state.qualifications).toContain("basic_computer_certificate");
    expect(result.state.skills.technology.level).toBe(1);
    expect(result.state.hour).toBe(state.hour+3);
    expect(result.state.money).toBe(state.money-35);
    const duplicate=performAction(result.state,0,"course:basic-computing");
    expect(duplicate.state.qualifications.filter(id=>id==="basic_computer_certificate").length).toBe(1);
  });

  it("does not award credentials when the player is at the wrong institution or cannot afford training",()=>{
    const state=newGameState("Student",generateLore("Student")).state;
    const wrongPlace=performAction(state,0,"course:first-aid");
    expect(wrongPlace.state.qualifications).not.toContain("first_aid_certificate");
    state.location="hospital";
    state.money=0;
    const unaffordable=performAction(state,0,"course:first-aid");
    expect(unaffordable.state.qualifications).not.toContain("first_aid_certificate");
  });

  it("keeps legally mandatory credentials separate from skills and family connections",()=>{
    const lore=generateLore("Applicant");
    lore.sectors=["health"];
    const nurse=getJobs(lore).find(job=>job.id==="nurse")!;
    expect(jobLock(nurse,{lore,reputation:100,fitness:100,skills:{intelligence:{level:6,xp:0}},experience:100})).toContain("nursing license");
    const qualified=courseEligibility(CAREER_COURSES.find(course=>course.qualificationId==="nursing_license")!,{...newGameState("Applicant",lore).state.skills,intelligence:{level:2,xp:0}},[]);
    expect(qualified.length).toBe(0);
  });

  it("migrates new career state without resetting older qualification and employment data",()=>{
    const state=newGameState("Legacy",generateLore("Legacy")).state;
    const legacy=hydrate({...state,qualifications:["nursing_license"],employment:{jobId:"retail",experience:25,startedDay:1}});
    expect(legacy.qualifications).toEqual(["nursing_license"]);
    expect(legacy.pendingPromotion).toBeNull();
    expect(legacy.pendingSalaryRaise).toBeNull();
    expect(legacy.salaryHistory).toEqual([]);
    expect(legacy.employment?.experience).toBe(25);
  });

  it("keeps a perfect interview bonus separate from professional career experience",()=>{
    const lore=generateLore("Applicant");
    lore.tierIndex=6;
    lore.sectors=["tech","research","finance"];
    const state=newGameState("Applicant",lore).state;
    state.location="jobber";
    for(const key of Object.keys(state.skills) as (keyof typeof state.skills)[]) state.skills[key].level=6;
    let applied=performAction(state,0,"jobber:apply:dwayne-enterprises:v-dwayne-dev").state;
    for(const answer of [0,1,0]) applied=performAction(applied,0,"jobber:answer:"+answer).state;
    const accepted=performAction(applied,0,"jobber:accept").state;
    expect(accepted.employment?.interviewStartingXp).toBe(5);
    expect(accepted.employment?.experience).toBe(0);
  });

  it("offers an internal promotion after service, experience, performance and relationship requirements are met",()=>{
    const lore=generateLore("Developer");
    lore.tierIndex=6;
    lore.sectors=["tech"];
    const state=newGameState("Developer",lore).state;
    state.job="developer";
    state.day=4;
    state.hour=9;
    state.location="techhub";
    state.skills.coding={level:3,xp:0};
    state.skills.technology={level:2,xp:0};
    state.employment={id:"employment-promo",jobId:"developer",companyId:"cobalt-software",title:"Junior developer",employer:"Cobalt Software",industry:"Technology",startedDay:1,endedDay:null,salary:180,workScore:75,shiftsCompleted:3,shiftsMissed:0,promotions:0,warnings:0,totalEarnings:540,experience:30,boss:{id:"boss",name:"Manager",title:"Manager",role:"boss"},colleagues:[]};
    state.relationshipScores["workplace:employment-promo:boss"]=70;
    spyOn(Math,"random").and.returnValue(0);
    const offered=performAction(state,0,"work").state;
    expect(offered.pendingPromotion?.jobId).toBe("software_developer");
    const accepted=performAction(offered,0,"promotion:accept").state;
    expect(accepted.job).toBe("software_developer");
    expect(accepted.employment?.employer).toBe("Cobalt Software");
    expect(accepted.employment?.promotions).toBe(1);
    expect(accepted.employment?.salary).toBe(230);
    expect(accepted.employmentHistory.length).toBe(0);
  });

  it("keeps promotion and raise offers distinct from changing companies",()=>{
    const state=newGameState("Worker",generateLore("Worker")).state;
    state.job="developer";
    state.day=10;
    state.location="techhub";
    state.employment={id:"employment-test",jobId:"developer",companyId:"cobalt-software",title:"Junior developer",employer:"Cobalt Software",industry:"Technology",startedDay:1,endedDay:null,salary:180,workScore:90,shiftsCompleted:9,shiftsMissed:0,promotions:0,warnings:0,totalEarnings:1620,experience:50,boss:{id:"boss",name:"Manager",title:"Manager",role:"boss"},colleagues:[]};
    state.relationshipScores["workplace:employment-test:boss"]=90;
    spyOn(Math,"random").and.returnValue(0);
    const offered=performAction(state,0,"raise:request").state;
    expect(offered.pendingSalaryRaise?.amount).toBeGreaterThan(180);
    const accepted=performAction(offered,0,"raise:accept").state;
    expect(accepted.employment?.salary).toBe(offered.pendingSalaryRaise?.amount);
    expect(accepted.salaryHistory.length).toBe(1);
    expect(accepted.employment?.employer).toBe("Cobalt Software");
  });
});
