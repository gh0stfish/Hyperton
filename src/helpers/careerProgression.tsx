import type { CareerIndustry, Job } from "./jobsData";
import type { SkillKey, SkillSet } from "./gameEngine";

export interface CareerCourse {
  id: string;
  name: string;
  qualificationId: string;
  category: string;
  industry: CareerIndustry;
  institution: string;
  venue: string;
  durationHours: number;
  cost: number;
  skillRequirements?: Partial<Record<SkillKey, number>>;
  prerequisites?: string[];
  skillAwards?: Partial<Record<SkillKey, number>>;
  recognisedByEmployers: boolean;
  expiresAfterDays?: number;
  mandatoryFor?: string[];
  preferredFor?: string[];
  optionalFor?: string[];
}

export const CAREER_COURSES: CareerCourse[] = [
  {id:"basic-computing",name:"Basic Computer Skills",qualificationId:"basic_computer_certificate",category:"Certificate",industry:"Technology",institution:"Hyperton Community Learning Centre",venue:"techhub",durationHours:3,cost:35,skillRequirements:{technology:0},skillAwards:{technology:1},recognisedByEmployers:true,preferredFor:["it_technician","developer"]},
  {id:"it-support",name:"IT Support Certification",qualificationId:"it_support_certification",category:"Professional certificate",industry:"Technology",institution:"Hyperton Technical Institute",venue:"techhub",durationHours:6,cost:90,skillRequirements:{technology:1},skillAwards:{technology:1},recognisedByEmployers:true,preferredFor:["it_technician"]},
  {id:"software-dev",name:"Software Development Certificate",qualificationId:"software_development_certificate",category:"Professional certificate",industry:"Technology",institution:"Hyperton Technical Institute",venue:"techhub",durationHours:8,cost:120,skillRequirements:{coding:1},skillAwards:{coding:1,technology:1},recognisedByEmployers:true,preferredFor:["developer","software_developer"]},
  {id:"first-aid",name:"First Aid Certificate",qualificationId:"first_aid_certificate",category:"Safety certificate",industry:"Healthcare",institution:"St. Brigid Training Centre",venue:"hospital",durationHours:3,cost:30,skillAwards:{intelligence:1},recognisedByEmployers:true,preferredFor:["aide"],optionalFor:["security"]},
  {id:"nursing",name:"Nursing Qualification",qualificationId:"nursing_license",category:"Professional licence",industry:"Healthcare",institution:"St. Brigid Hospital School of Nursing",venue:"hospital",durationHours:24,cost:350,skillRequirements:{intelligence:2},skillAwards:{intelligence:1,discipline:1},recognisedByEmployers:true,mandatoryFor:["nurse","senior_nurse","clinical_manager"]},
  {id:"medical",name:"Medical Degree and Licence",qualificationId:"medical_license",category:"Professional licence",industry:"Healthcare",institution:"Hyperton Medical College",venue:"hospital",durationHours:40,cost:650,skillRequirements:{intelligence:4},skillAwards:{intelligence:1},recognisedByEmployers:true,mandatoryFor:["doctor","surgeon","hospital_director"]},
  {id:"accounting",name:"Accounting Certificate",qualificationId:"accounting_certificate",category:"Certificate",industry:"Business & Finance",institution:"Meridian Business School",venue:"bank",durationHours:8,cost:100,skillRequirements:{business:1},skillAwards:{business:1,intelligence:1},recognisedByEmployers:true,preferredFor:["accountant","financial_analyst"]},
  {id:"business-admin",name:"Business Administration Diploma",qualificationId:"business_administration_diploma",category:"Diploma",industry:"Business & Finance",institution:"Meridian Business School",venue:"bank",durationHours:16,cost:220,skillRequirements:{business:2},skillAwards:{business:1},recognisedByEmployers:true,preferredFor:["business_manager","business_director"]},
  {id:"law",name:"Law Degree and Practice Qualification",qualificationId:"law_license",category:"Professional licence",industry:"Law & Government",institution:"Hyperton Civic Law College",venue:"jobber",durationHours:40,cost:600,skillRequirements:{intelligence:3},skillAwards:{intelligence:1,charisma:1},recognisedByEmployers:true,mandatoryFor:["lawyer"]},
  {id:"police-academy",name:"Police Academy Certificate",qualificationId:"police_academy",category:"Public-service certificate",industry:"Law & Government",institution:"Hyperton Public Safety Academy",venue:"jobber",durationHours:16,cost:180,skillRequirements:{fitness:2},skillAwards:{discipline:1,fitness:1},recognisedByEmployers:true,mandatoryFor:["police_officer"]},
  {id:"teaching",name:"Teaching Certificate",qualificationId:"teaching_certificate",category:"Professional certificate",industry:"Education",institution:"Hyperton Community Learning Centre",venue:"techhub",durationHours:12,cost:150,skillRequirements:{intelligence:2},skillAwards:{intelligence:1,charisma:1},recognisedByEmployers:true,mandatoryFor:["teacher","lecturer"]},
  {id:"engineering",name:"Engineering Diploma",qualificationId:"engineering_diploma",category:"Diploma",industry:"Engineering & Construction",institution:"Hyperton Technical Institute",venue:"techhub",durationHours:18,cost:240,skillRequirements:{technology:2},skillAwards:{technology:1,intelligence:1},recognisedByEmployers:true,preferredFor:["construction","mechanic"]},
  {id:"engineering-licence",name:"Professional Engineering Licence",qualificationId:"engineering_license",category:"Professional licence",industry:"Engineering & Construction",institution:"Hyperton Technical Institute",venue:"techhub",durationHours:24,cost:420,skillRequirements:{technology:3,intelligence:3},prerequisites:["engineering_diploma"],skillAwards:{technology:1,intelligence:1},recognisedByEmployers:true,mandatoryFor:["civil_engineer"]},
  {id:"architecture",name:"Architecture Degree and Licence",qualificationId:"architecture_license",category:"Professional licence",industry:"Engineering & Construction",institution:"Hyperton Technical Institute",venue:"techhub",durationHours:36,cost:560,skillRequirements:{creativity:3,intelligence:3},skillAwards:{creativity:1,intelligence:1},recognisedByEmployers:true,mandatoryFor:["architect"]},
  {id:"surgical",name:"Surgical Residency",qualificationId:"surgical_license",category:"Professional licence",industry:"Healthcare",institution:"Hyperton Medical College",venue:"hospital",durationHours:48,cost:900,skillRequirements:{intelligence:5,discipline:3},prerequisites:["medical_license"],skillAwards:{discipline:1},recognisedByEmployers:true,mandatoryFor:["surgeon"]},
  {id:"fire-academy",name:"Fire Academy",qualificationId:"fire_academy",category:"Public-service certificate",industry:"Security & Emergency Services",institution:"Hyperton Public Safety Academy",venue:"jobber",durationHours:16,cost:160,skillRequirements:{fitness:2},skillAwards:{fitness:1,discipline:1},recognisedByEmployers:true,mandatoryFor:["firefighter"]},
  {id:"paramedic",name:"Emergency Medical Certification",qualificationId:"emergency_certification",category:"Safety certificate",industry:"Security & Emergency Services",institution:"St. Brigid Training Centre",venue:"hospital",durationHours:12,cost:200,skillRequirements:{intelligence:2},prerequisites:["first_aid_certificate"],skillAwards:{intelligence:1,fitness:1},recognisedByEmployers:true,mandatoryFor:["emergency_responder"]},
];

export function getCareerCourse(id:string) { return CAREER_COURSES.find(course=>course.id===id); }
export function courseEligibility(course:CareerCourse,skills:SkillSet,qualifications:string[]) {
  const missingSkills=Object.entries(course.skillRequirements||{}).filter(([key,level])=>skills[key as SkillKey]?.level<(level||0)).map(([key,level])=>`${key} level ${level}`);
  const missingQualifications=(course.prerequisites||[]).filter(id=>!qualifications.includes(id));
  return [...missingSkills,...missingQualifications.map(id=>`qualification: ${id}`)];
}
export function nextCareerJobs(current:Job,jobs:Job[]) {
  return (current.progression||[]).map(id=>jobs.find(job=>job.id===id)).filter((job):job is Job=>!!job);
}
