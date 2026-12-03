import type { CareerIndustry, Job } from "./jobsData";

export type CompanyType = "startup" | "established" | "corporation" | "family business" | "government institution";
export interface Company {
  id: string; name: string; industry: CareerIndustry; size: "small" | "medium" | "large";
  type: CompanyType; location: string; reputation: number; financialStability: number;
  culture: string; managementStyle: string; hiringStandards: string;
  promotionOpportunities: string; governmentOwned: boolean; benefits: string[]; paidLeaveDays: number; healthInsurance: boolean; overtimePolicy: string; ownedBy?: string;
}
export interface Vacancy { id: string; companyId: string; jobId: string; openings: number; }
const company = (id:string,name:string,industry:CareerIndustry,size:Company["size"],type:CompanyType,location:string,reputation:number,financialStability:number,culture:string,managementStyle:string,hiringStandards:string,promotionOpportunities:string,ownedBy?:string):Company => ({
  id,name,industry,size,type,location,reputation,financialStability,culture,managementStyle,hiringStandards,promotionOpportunities,
  governmentOwned: name.toLowerCase().includes("hyper") || type === "government institution", benefits: type === "corporation" ? ["Paid annual leave","Performance bonus","Health insurance"] : type === "government institution" ? ["Paid annual leave","Public-service benefits","Health coverage"] : type === "established" ? ["Paid leave after probation","Staff discounts"] : ["Staff meals or discounts"], paidLeaveDays: type === "corporation" ? 20 : type === "government institution" ? 18 : type === "established" ? 12 : 8, healthInsurance: type === "corporation" || type === "government institution", overtimePolicy: type === "startup" ? "Occasional overtime; time off in lieu where possible" : type === "corporation" ? "Approved overtime is paid" : type === "government institution" ? "Overtime requires approval and follows public-service rules" : "Overtime is agreed with the manager", ...(ownedBy ? {ownedBy}: {})
});
export const COMPANIES: Company[] = [
  company("night-market-stall","a corner stall at the night market","Hospitality & Retail","small","family business","Night Market",40,58,"Family-run and informal","Owner-led","Reliability and basic customer service","Possible stall supervisor"),
  company("dunmore-laundry","Dunmore Laundromat","Hospitality & Retail","small","family business","Old Town",48,65,"Neighbourly and practical","Owner-led","Flexible for reliable applicants","Learn operations and supervise a second branch"),
  company("harbor-diner","Harbor Street Diner","Hospitality & Retail","small","established","Harbor District",63,72,"Friendly, busy service","Hands-on manager","Customer service matters","Shift lead and assistant manager"),
  company("rivera-diner","Rivera's Diner","Hospitality & Retail","small","family business","Maple Street",58,70,"Close-knit family atmosphere","Family-run","Personal recommendation helps","Possible path to co-managing the diner"),
  company("sunrise-bakery","Sunrise Bakery","Hospitality & Retail","small","family business","West End",61,76,"Early starts, supportive team","Owner-led","Reliability and care","Lead baker and shop manager"),
  company("lucky-pawn","Lucky Pawn & Loan","Business & Finance","small","family business","Downtown",43,62,"Fast-paced, informal","Owner-led","Trust and numeracy","Store supervisor"),
  company("elmwood-hardware","Elmwood Hardware","Hospitality & Retail","medium","established","Elmwood",67,80,"Helpful and community-minded","Structured supervisors","Customer service and product knowledge","Department supervisor and store manager"),
  company("ace-auto","Ace Auto Repair","Engineering & Construction","small","family business","Garage Row",55,68,"Practical, hands-on","Master mechanic-led","Safety and basic tool knowledge","Workshop supervisor"),
  company("cityline-motors","Cityline Motors","Transportation & Logistics","medium","established","South Avenue",70,82,"Professional and target-driven","Department managers","Driving or mechanical credentials where required","Service manager"),
  company("gantry-construction","Gantry Construction","Engineering & Construction","medium","established","Riverside",66,75,"Team-focused site work","Project-led","Safety awareness and role qualifications","Site supervisor and project manager"),
  company("skyline-development","Skyline Development Group","Engineering & Construction","large","corporation","Central Business District",82,88,"Ambitious and deadline-driven","Formal hierarchy","Strong experience and qualifications","Project leadership"),
  company("st-brigid","St. Brigid Hospital","Healthcare","large","government institution","Medical Quarter",86,91,"Patient-first and disciplined","Clinical hierarchy","Mandatory healthcare licences are enforced","Senior clinical and administrative roles"),
  company("metro-courier","Metro Courier","Transportation & Logistics","medium","established","Transit Yard",59,70,"Fast-moving and practical","Dispatch-led","Reliability and safe handling","Dispatch supervisor"),
  company("tri-county","Tri-County Transit","Transportation & Logistics","large","government institution","Transit Yard",78,90,"Public-service focused","Formal procedures","Relevant licences and safety checks","Operations management"),
  company("northline-shipping","Northline Shipping","Transportation & Logistics","large","corporation","Harbor District",74,83,"International and process-driven","Structured management","Experience preferred","Logistics management"),
  company("dockside-cargo","Dockside Cargo Co.","Transportation & Logistics","medium","family business","Harbor District",64,73,"Hard-working, loyal crews","Owner-led","Safety and reliability","Yard manager"),
  company("neon-rose","Neon Rose Lounge","Hospitality & Retail","medium","established","Arts District",60,66,"Creative late-night atmosphere","Floor-manager led","Customer care and discretion","Venue manager"),
  company("city-ledger","The City Ledger","Media & Entertainment","medium","established","Press Row",72,78,"Curious and deadline-driven","Editor-led","Writing samples and accuracy","Section editor"),
  company("morrow-media","Morrow Media Group","Media & Entertainment","large","corporation","Central Business District",79,85,"Creative and competitive","Department heads","Portfolio and experience","Editorial and production leadership"),
  company("cobalt-software","Cobalt Software","Technology","medium","established","Technology Hub",76,82,"Collaborative engineering culture","Team-led","Practical skills and learning mindset","Senior engineer and team lead"),
  company("brightpath-apps","Brightpath Apps","Technology","small","startup","Technology Hub",69,65,"Flexible, experimental","Founder-led","Portfolio and adaptability","Technical lead or product ownership"),
  company("halvorsen-pryce","Halvorsen & Pryce LLP","Law & Government","medium","established","Civic Centre",81,86,"Formal and detail-oriented","Partner-led","Relevant legal qualifications","Associate and partner track"),
  company("pryce-law","Pryce Law Offices","Law & Government","small","family business","Civic Centre",68,77,"Personal and client-focused","Owner-led","Trust and professional standards","Office management"),
  company("first-meridian","First Meridian Bank","Business & Finance","large","corporation","Financial District",88,94,"Measured and professional","Formal hierarchy","Background checks and role skills","Analyst and branch leadership"),
  company("meridian-capital","Meridian Capital","Business & Finance","large","corporation","Financial District",84,90,"High performance","Executive-led","Strong qualifications and experience","Investment leadership"),
  company("helix-research","Helix Research Labs","Technology","large","government institution","Research District",87,93,"Scientific and careful","Research director-led","Relevant qualifications for restricted roles","Research leadership"),
  company("voss-biotech","Voss Biotech","Healthcare","medium","corporation","Research District",75,80,"Innovative and methodical","Project-led","Role-specific credentials","Lab and project leadership"),
  company("aurelia-hotels","Aurelia Hotels","Hospitality & Retail","large","corporation","Uptown",80,88,"Guest-focused and polished","Department managers","Service experience","Hotel operations leadership"),
  company("hyperton-transit","Hyperton Transit Authority","Transportation & Logistics","large","government institution","Civic Centre",83,96,"Public-service and safety-first","Civil-service hierarchy","Formal screening and licences","Public operations leadership"),
  company("hyperton-public-works","Hyperton Public Works","Engineering & Construction","large","government institution","Civic Centre",82,95,"Community infrastructure","Formal hierarchy","Safety and relevant qualifications","Works and project management"),
  company("hyperton-technology","Hyperton Technology Bureau","Technology","large","government institution","Civic Centre",85,97,"Mission-focused and confidential","Civil-service hierarchy","Formal screening","Technical and administrative leadership"),
  company("dwayne-enterprises","Dwayne Enterprises","Technology","large","corporation","Dwayne Tower, Central Business District",96,99,"Innovative, discreet and ambitious","Professional executive leadership","Selective, role-specific hiring","Exceptional internal mobility","Clark Dwayne"),
];
export const COMPANY_VACANCIES: Vacancy[] = [
  {id:"v-dunmore-retail",companyId:"dunmore-laundry",jobId:"retail",openings:1},
  {id:"v-harbor-barista",companyId:"harbor-diner",jobId:"barista",openings:2},
  {id:"v-rivera-kitchen",companyId:"rivera-diner",jobId:"kitchen",openings:1},
  {id:"v-sunrise-kitchen",companyId:"sunrise-bakery",jobId:"kitchen",openings:1},
  {id:"v-lucky-teller",companyId:"lucky-pawn",jobId:"sales",openings:1},
  {id:"v-elmwood-retail",companyId:"elmwood-hardware",jobId:"retail",openings:2},
  {id:"v-ace-mechanic",companyId:"ace-auto",jobId:"mechanic",openings:1},
  {id:"v-cityline-mechanic",companyId:"cityline-motors",jobId:"mechanic",openings:2},
  {id:"v-gantry-construction",companyId:"gantry-construction",jobId:"construction",openings:2},
  {id:"v-skyline-engineer",companyId:"skyline-development",jobId:"construction",openings:1},
  {id:"v-brigid-aide",companyId:"st-brigid",jobId:"aide",openings:2},
  {id:"v-metro-delivery",companyId:"metro-courier",jobId:"delivery",openings:3},
  {id:"v-tricounty-driver",companyId:"tri-county",jobId:"taxi",openings:2},
  {id:"v-northline-delivery",companyId:"northline-shipping",jobId:"delivery",openings:2},
  {id:"v-dockside-delivery",companyId:"dockside-cargo",jobId:"delivery",openings:1},
  {id:"v-neon-bar",companyId:"neon-rose",jobId:"bartender",openings:2},
  {id:"v-ledger-journalist",companyId:"city-ledger",jobId:"journalist",openings:1},
  {id:"v-cobalt-dev",companyId:"cobalt-software",jobId:"developer",openings:2},
  {id:"v-cobalt-software-dev",companyId:"cobalt-software",jobId:"software_developer",openings:1},
  {id:"v-cobalt-engineer",companyId:"cobalt-software",jobId:"software_engineer",openings:1},
  {id:"v-cobalt-manager",companyId:"cobalt-software",jobId:"engineering_manager",openings:1},
  {id:"v-brightpath-it",companyId:"brightpath-apps",jobId:"it_technician",openings:1},
  {id:"v-hp-legal",companyId:"halvorsen-pryce",jobId:"legal_assistant",openings:1},
  {id:"v-pryce-legal",companyId:"pryce-law",jobId:"legal_assistant",openings:1},
  {id:"v-meridian-teller",companyId:"first-meridian",jobId:"teller",openings:2},
  {id:"v-capital-analyst",companyId:"meridian-capital",jobId:"financial_analyst",openings:1},
  {id:"v-helix-lab",companyId:"helix-research",jobId:"lab",openings:2},
  {id:"v-voss-lab",companyId:"voss-biotech",jobId:"lab",openings:1},
  {id:"v-aurelia-hospitality",companyId:"aurelia-hotels",jobId:"barista",openings:2},
  {id:"v-hyper-transit",companyId:"hyperton-transit",jobId:"taxi",openings:2},
  {id:"v-hyper-works",companyId:"hyperton-public-works",jobId:"construction",openings:2},
  {id:"v-hyper-tech",companyId:"hyperton-technology",jobId:"it_technician",openings:2},
  {id:"v-dwayne-dev",companyId:"dwayne-enterprises",jobId:"developer",openings:1},
  {id:"v-dwayne-analyst",companyId:"dwayne-enterprises",jobId:"data_analyst",openings:1},
];
export const getCompany = (id:string) => COMPANIES.find(c=>c.id===id);
export const getVacanciesForJob = (jobId:string) => COMPANY_VACANCIES.filter(v=>v.jobId===jobId && v.openings>0);
export const getVacancy = (id:string) => COMPANY_VACANCIES.find(v=>v.id===id);
export function getParentOwnedCompany(businessName?:string | null) {
  if (!businessName) return undefined;
  const normalized=businessName.toLowerCase().replace(/^the /,"").trim();
  return COMPANIES.find(c=>c.name.toLowerCase().replace(/^the /,"").trim()===normalized && c.type==="family business");
}
export function validateCompanyDatabase() {
  const ids=COMPANIES.map(c=>c.id);
  const vacancyIds=COMPANY_VACANCIES.map(v=>v.id);
  return { duplicateCompanyIds:new Set(ids).size!==ids.length, duplicateVacancyIds:new Set(vacancyIds).size!==vacancyIds.length,
    invalidVacancies:COMPANY_VACANCIES.filter(v=>!getCompany(v.companyId)||!v.jobId||v.openings<1),
    nonGovernmentHyperCompanies:COMPANIES.filter(c=>c.name.toLowerCase().includes("hyper")&&!c.governmentOwned),
    nonPrivateDwayne:COMPANIES.filter(c=>c.id==="dwayne-enterprises"&&c.governmentOwned) };
}
