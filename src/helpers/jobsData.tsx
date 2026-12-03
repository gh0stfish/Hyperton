import { Lore, Sector, TIERS } from "./generateLore";

export type CareerIndustry = "Technology" | "Business & Finance" | "Healthcare" | "Law & Government" | "Education" | "Media & Entertainment" | "Engineering & Construction" | "Hospitality & Retail" | "Transportation & Logistics" | "Security & Emergency Services";
export type CareerPayment = "per shift";
export type CareerSkill = "music" | "coding" | "dancing" | "cooking" | "fighting" | "fitness" | "technology" | "intelligence" | "charisma" | "creativity" | "discipline" | "business";
export interface JobReq {
  tier?: number;
  rep?: number;
  fitness?: number;
  sectors?: Sector[];
  skills?: Partial<Record<CareerSkill, number>>;
  experience?: number;
  qualifications?: string[];
  entryLevel?: boolean;
}
export interface Job {
  id: string;
  name: string;
  pay: number;
  energy: number;
  place: string;
  workplace?: string;
  industry: CareerIndustry;
  path: string;
  specialisation?: string;
  paymentFrequency: CareerPayment;
  responsibilities: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  performanceExpectations: string[];
  progression: string[];
  req?: JobReq;
}
export interface CareerPath { id: string; name: string; industry: CareerIndustry; description: string; jobIds: string[]; }
export interface InterviewQuestion { id: string; prompt: string; options: string[]; answer: number; }
const BASIC_INTERVIEWS: Record<string, InterviewQuestion[]> = {
  Technology: [
    { id: "computer-program", prompt: "Which of these is used to write computer programs?", options: ["A programming language", "Cooking oil", "Toothpaste"], answer: 0 },
    { id: "computer-mouse", prompt: "What do you usually use a computer mouse for?", options: ["Washing dishes", "Controlling the pointer", "Measuring your height"], answer: 1 },
    { id: "save-file", prompt: "What does saving a file help you do?", options: ["Keep your work for later", "Make the screen brighter", "Charge your laptop"], answer: 0 },
  ],
  Healthcare: [
    { id: "heart", prompt: "Which organ pumps blood around the body?", options: ["Lungs", "Heart", "Stomach"], answer: 1 },
    { id: "handwash", prompt: "Why do healthcare workers wash their hands?", options: ["To prevent the spread of germs", "To make them taller", "To improve eyesight"], answer: 0 },
    { id: "temperature", prompt: "Which tool is used to check someone's temperature?", options: ["A ruler", "A spoon", "A thermometer"], answer: 2 },
  ],
  "Engineering & Construction": [
    { id: "measure-length", prompt: "What is commonly used to measure length?", options: ["A thermometer", "A ruler", "A spoon"], answer: 1 },
    { id: "helmet", prompt: "Why do construction workers wear hard hats?", options: ["For protection", "To listen to music", "To keep food warm"], answer: 0 },
    { id: "blueprint", prompt: "What does a building blueprint show?", options: ["The weather", "A music playlist", "A plan of the building"], answer: 2 },
  ],
  "Business & Finance": [
    { id: "receipt", prompt: "What is a receipt usually used for?", options: ["Proof of payment", "Measuring temperature", "Charging a phone"], answer: 0 },
    { id: "budget", prompt: "What does a budget help you manage?", options: ["Your height", "Your money", "Your eyesight"], answer: 1 },
    { id: "customer", prompt: "Who is a customer?", options: ["Someone who buys a product or service", "A type of computer", "A building material"], answer: 0 },
  ],
  "Law & Government": [
    { id: "law", prompt: "What are laws mainly meant to do?", options: ["Set rules for society", "Predict football scores", "Cook meals"], answer: 0 },
    { id: "evidence", prompt: "What can help establish what happened in an incident?", options: ["A random guess", "Evidence", "A lunch menu"], answer: 1 },
    { id: "emergency", prompt: "What should you do if someone is in immediate danger?", options: ["Ignore them", "Take a nap", "Contact emergency services"], answer: 2 },
  ],
  Education: [
    { id: "teacher", prompt: "What is a teacher's main job?", options: ["Help people learn", "Repair roads", "Deliver parcels"], answer: 0 },
    { id: "book", prompt: "What do students usually use to read?", options: ["A frying pan", "A book", "A traffic light"], answer: 1 },
    { id: "question", prompt: "If a student does not understand, what can they do?", options: ["Ask a question", "Break a chair", "Leave their homework outside"], answer: 0 },
  ],
  "Media & Entertainment": [
    { id: "camera", prompt: "What is a camera commonly used to capture?", options: ["Photographs and videos", "Rainwater", "Electricity bills"], answer: 0 },
    { id: "script", prompt: "What does a script usually contain?", options: ["A shopping receipt", "Dialogue and directions", "A map of the ocean"], answer: 1 },
    { id: "microphone", prompt: "Which device helps record a person's voice?", options: ["A microphone", "A ruler", "A kettle"], answer: 0 },
  ],
  "Hospitality & Retail": [
    { id: "customer-service", prompt: "What is a polite way to help a customer?", options: ["Ignore them", "Listen and offer help", "Shout at them"], answer: 1 },
    { id: "change", prompt: "If an item costs $7 and someone pays $10, what change is due?", options: ["$3", "$7", "$10"], answer: 0 },
    { id: "clean", prompt: "Why should a food service area be kept clean?", options: ["For safety and hygiene", "To make food heavier", "To change the menu"], answer: 0 },
  ],
  "Transportation & Logistics": [
    { id: "traffic", prompt: "What does a red traffic light mean?", options: ["Speed up", "Stop", "Park anywhere"], answer: 1 },
    { id: "delivery-address", prompt: "Why is a delivery address important?", options: ["It tells you where to take the item", "It tells you the customer's age", "It changes the item's colour"], answer: 0 },
    { id: "seatbelt", prompt: "Why should passengers wear seatbelts?", options: ["For safety", "To save fuel", "To make the car faster"], answer: 0 },
  ],
  "Security & Emergency Services": [
    { id: "alarm", prompt: "What should you do when you notice an emergency?", options: ["Report it and follow safety procedures", "Hide the information", "Start a rumour"], answer: 0 },
    { id: "fire", prompt: "What should you do if you discover a fire?", options: ["Ignore it", "Raise the alarm and get to safety", "Pour cooking oil on it"], answer: 1 },
    { id: "first-aid", prompt: "What is first aid?", options: ["Immediate basic help for an injured person", "A type of lunch", "A driving licence"], answer: 0 },
  ],
};
export function getInterviewQuestions(industry: CareerIndustry): InterviewQuestion[] {
  return BASIC_INTERVIEWS[industry] || BASIC_INTERVIEWS["Business & Finance"];
}
const job = (id: string, name: string, pay: number, energy: number, place: string, industry: CareerIndustry, path: string, options: Partial<Job> = {}): Job => ({
  id, name, pay, energy, place, industry, path, paymentFrequency: "per shift",
  responsibilities: ["Complete assigned duties", "Follow workplace procedures", "Work cooperatively with the team"],
  difficulty: 2, performanceExpectations: ["Reliable attendance", "Consistent work quality", "Professional conduct"], progression: [], ...options,
});

/** One canonical entry per distinct role. New careers should extend this catalogue, not duplicate an existing role under another label. */
export const JOBS: Job[] = [
  job("retail", "Retail worker", 85, 10, "downtown", "Hospitality & Retail", "Retail Operations", { progression: ["retail_manager"], responsibilities: ["Assist customers", "Restock and organise products", "Handle basic transactions"] }),
  job("barista", "Barista", 95, 10, "restaurant", "Hospitality & Retail", "Food & Beverage", { progression: ["hotel_manager"], responsibilities: ["Prepare drinks", "Serve customers", "Maintain a clean service area"] }),
  job("aide", "Hospital aide", 105, 12, "hospital", "Healthcare", "Patient Care", { progression: ["nurse"], responsibilities: ["Support patient comfort", "Assist clinical staff", "Maintain care records"] }),
  job("taxi", "Taxi driver", 115, 14, "downtown", "Transportation & Logistics", "Passenger Transport", { progression: ["logistics_coordinator"] }),
  job("delivery", "Delivery rider", 120, 17, "downtown", "Transportation & Logistics", "Last-Mile Delivery", { progression: ["logistics_coordinator"] }),
  job("freelance", "Freelancer", 145, 12, "home", "Media & Entertainment", "Independent Work", { paymentFrequency: "per shift", progression: ["content_creator"] }),
  job("security", "Security guard", 110, 12, "downtown", "Security & Emergency Services", "Private Security", { req: { fitness: 2 }, progression: ["police_officer"], responsibilities: ["Monitor premises", "Report incidents", "Follow safety procedures"] }),
  job("journalist", "Journalist intern", 100, 9, "downtown", "Media & Entertainment", "News & Publishing", { req: { rep: 4, skills: { intelligence: 1, creativity: 1 }, sectors: ["media"], entryLevel: true }, progression: ["content_creator"], responsibilities: ["Research stories", "Interview sources", "Write accurate reports"] }),
  job("bartender", "Bartender", 125, 13, "studio", "Hospitality & Retail", "Food & Beverage", { req: { skills: { charisma: 1, cooking: 1 }, sectors: ["nightlife"], entryLevel: true }, progression: ["hotel_manager"] }),
  job("construction", "Construction worker", 130, 18, "downtown", "Engineering & Construction", "Construction Trades", { req: { fitness: 1, skills: { technology: 1 }, sectors: ["construction"], entryLevel: true }, progression: ["civil_engineer", "project_manager"] }),
  job("mechanic", "Mechanic", 135, 16, "downtown", "Engineering & Construction", "Mechanical Trades", { req: { fitness: 2, skills: { technology: 2 }, sectors: ["garage"] }, progression: ["it_technician"] }),
  job("teller", "Bank teller", 140, 9, "bank", "Business & Finance", "Banking", { req: { tier: 2, skills: { intelligence: 1, business: 1 }, sectors: ["finance"] }, progression: ["accountant", "financial_analyst"] }),
  job("lab", "Lab assistant", 150, 11, "lab", "Healthcare", "Clinical & Scientific Research", { req: { tier: 3, skills: { intelligence: 2 }, sectors: ["research"] }, progression: ["data_analyst", "nurse"] }),
  job("developer", "Junior developer", 180, 13, "techhub", "Technology", "Software Development", { req: { skills: { coding: 2, technology: 1 }, sectors: ["tech"], entryLevel: true }, progression: ["software_developer"] }),
  job("musician", "Session musician", 130, 11, "studio", "Media & Entertainment", "Music", { req: { skills: { music: 1 }, entryLevel: true }, progression: ["content_creator"] }),
  job("kitchen", "Kitchen assistant", 115, 13, "restaurant", "Hospitality & Retail", "Culinary", { req: { skills: { cooking: 1 }, entryLevel: true }, progression: ["chef"] }),
  job("it_technician", "IT Technician", 145, 12, "techhub", "Technology", "IT Operations", { req: { skills: { technology: 2 }, sectors: ["tech"], entryLevel: true }, progression: ["cybersecurity", "software_developer"] }),
  job("software_developer", "Software Developer", 230, 14, "techhub", "Technology", "Software Development", { req: { skills: { coding: 3 }, sectors: ["tech"], experience: 5 }, progression: ["software_engineer", "engineering_manager"] }),
  job("cybersecurity", "Cybersecurity Specialist", 260, 14, "techhub", "Technology", "Cybersecurity", { req: { skills: { technology: 4, intelligence: 3 }, sectors: ["tech"], experience: 10 }, progression: ["engineering_manager"] }),
  job("data_analyst", "Data Analyst", 235, 13, "techhub", "Technology", "Data & Analytics", { req: { skills: { intelligence: 3, technology: 2 }, sectors: ["research", "tech"], experience: 8 }, progression: ["software_engineer", "engineering_manager"] }),
  job("software_engineer", "Software Engineer", 320, 15, "techhub", "Technology", "Software Development", { req: { skills: { coding: 4, intelligence: 3 }, sectors: ["tech"], experience: 18 }, progression: ["engineering_manager", "cto"] }),
  job("engineering_manager", "Software Engineering Manager", 390, 14, "techhub", "Technology", "Technology Leadership", { req: { skills: { business: 3, discipline: 3 }, sectors: ["tech"], experience: 28 }, progression: ["cto"] }),
  job("cto", "Chief Technology Officer", 520, 12, "techhub", "Technology", "Technology Leadership", { req: { skills: { business: 4, intelligence: 4 }, sectors: ["tech"], experience: 45 } }),
  job("sales", "Sales Representative", 125, 11, "downtown", "Business & Finance", "Sales", { req: { skills: { charisma: 1 }, sectors: ["finance"], entryLevel: true }, progression: ["sales_manager"] }),
  job("accountant", "Accountant", 220, 12, "bank", "Business & Finance", "Accounting", { req: { skills: { intelligence: 3, business: 2 }, sectors: ["finance"], experience: 8 }, progression: ["financial_analyst", "business_manager"] }),
  job("financial_analyst", "Financial Analyst", 280, 13, "bank", "Business & Finance", "Financial Analysis", { req: { skills: { intelligence: 4, business: 3 }, sectors: ["finance"], experience: 15 }, progression: ["business_manager"] }),
  job("sales_manager", "Sales Manager", 260, 12, "downtown", "Business & Finance", "Sales Leadership", { req: { skills: { charisma: 3, business: 3 }, sectors: ["finance"], experience: 15 }, progression: ["regional_manager"] }),
  job("business_manager", "Business Manager", 350, 12, "downtown", "Business & Finance", "Business Leadership", { req: { skills: { business: 4, discipline: 3 }, sectors: ["finance"], experience: 25 }, progression: ["business_director", "ceo"] }),
  job("regional_manager", "Regional Manager", 370, 13, "downtown", "Business & Finance", "Sales Leadership", { req: { skills: { business: 4, charisma: 4 }, sectors: ["finance"], experience: 28 }, progression: ["business_director", "ceo"] }),
  job("business_director", "Business Director", 480, 12, "downtown", "Business & Finance", "Business Leadership", { req: { skills: { business: 5 }, sectors: ["finance"], experience: 40 }, progression: ["ceo"] }),
  job("ceo", "Chief Executive Officer", 650, 11, "downtown", "Business & Finance", "Executive Leadership", { req: { skills: { business: 5, discipline: 4 }, sectors: ["finance"], experience: 55 } }),
  job("nurse", "Nurse", 230, 14, "hospital", "Healthcare", "Nursing", { req: { skills: { intelligence: 2 }, sectors: ["health"], qualifications: ["nursing_license"], entryLevel: true }, progression: ["senior_nurse"] }),
  job("senior_nurse", "Senior Nurse", 300, 14, "hospital", "Healthcare", "Nursing", { req: { skills: { intelligence: 3, discipline: 3 }, sectors: ["health"], qualifications: ["nursing_license"], experience: 18 }, progression: ["clinical_manager"] }),
  job("clinical_manager", "Clinical Manager", 390, 13, "hospital", "Healthcare", "Healthcare Leadership", { req: { skills: { business: 3, intelligence: 4 }, sectors: ["health"], qualifications: ["nursing_license"], experience: 32 }, progression: ["hospital_director"] }),
  job("doctor", "Doctor", 430, 15, "hospital", "Healthcare", "Medicine", { req: { skills: { intelligence: 4 }, sectors: ["health"], qualifications: ["medical_license"] }, progression: ["surgeon", "hospital_director"] }),
  job("surgeon", "Surgeon", 580, 17, "hospital", "Healthcare", "Surgery", { req: { skills: { intelligence: 5, discipline: 4 }, sectors: ["health"], qualifications: ["medical_license", "surgical_license"], experience: 25 } }),
  job("hospital_director", "Hospital Director", 620, 12, "hospital", "Healthcare", "Healthcare Leadership", { req: { skills: { business: 5, intelligence: 4 }, sectors: ["health"], qualifications: ["medical_license"], experience: 50 } }),
  job("legal_assistant", "Legal Assistant", 150, 10, "downtown", "Law & Government", "Legal Services", { req: { skills: { intelligence: 2 }, sectors: ["legal"], entryLevel: true }, progression: ["lawyer"] }),
  job("lawyer", "Lawyer", 380, 13, "downtown", "Law & Government", "Legal Practice", { req: { skills: { intelligence: 4, charisma: 3 }, sectors: ["legal"], qualifications: ["law_license"] }, progression: ["government_official"] }),
  job("police_officer", "Police Officer", 220, 15, "downtown", "Law & Government", "Public Safety", { req: { skills: { fitness: 3, discipline: 2 }, sectors: ["legal"], qualifications: ["police_academy"], entryLevel: true }, progression: ["government_official"] }),
  job("government_official", "Government Official", 360, 12, "downtown", "Law & Government", "Public Administration", { req: { skills: { business: 3, intelligence: 3 }, sectors: ["legal"], experience: 20 } }),
  job("teaching_assistant", "Teaching Assistant", 110, 10, "techhub", "Education", "Teaching", { req: { skills: { intelligence: 1 }, sectors: ["research"], entryLevel: true }, progression: ["teacher"] }),
  job("teacher", "Teacher", 220, 12, "techhub", "Education", "Teaching", { req: { skills: { intelligence: 3, charisma: 2 }, sectors: ["research"], qualifications: ["teaching_certificate"] }, progression: ["lecturer", "school_administrator"] }),
  job("lecturer", "Lecturer", 330, 12, "techhub", "Education", "Higher Education", { req: { skills: { intelligence: 4, creativity: 3 }, sectors: ["research"], qualifications: ["teaching_certificate"], experience: 25 } }),
  job("school_administrator", "School Administrator", 290, 11, "techhub", "Education", "Education Leadership", { req: { skills: { business: 3, discipline: 3 }, sectors: ["research"], experience: 20 } }),
  job("content_creator", "Content Creator", 160, 12, "home", "Media & Entertainment", "Digital Media", { req: { skills: { creativity: 2, charisma: 1 }, sectors: ["media"], entryLevel: true }, progression: ["actor"] }),
  job("actor", "Actor", 210, 13, "studio", "Media & Entertainment", "Performance", { req: { skills: { creativity: 3, charisma: 3 }, sectors: ["media", "nightlife"], entryLevel: true }, progression: ["content_creator"] }),
  job("chef", "Chef", 210, 15, "restaurant", "Hospitality & Retail", "Culinary", { req: { skills: { cooking: 3 }, sectors: ["food", "hospitality"], experience: 8 }, progression: ["hotel_manager"] }),
  job("hotel_manager", "Hotel Manager", 340, 12, "restaurant", "Hospitality & Retail", "Hospitality Management", { req: { skills: { business: 3, charisma: 3 }, sectors: ["hospitality", "food"], experience: 20 }, progression: ["retail_manager"] }),
  job("retail_manager", "Retail Manager", 300, 12, "downtown", "Hospitality & Retail", "Retail Management", { req: { skills: { business: 3, charisma: 2 }, sectors: ["retail"], experience: 18 }, progression: ["business_manager"] }),
  job("logistics_coordinator", "Logistics Coordinator", 245, 12, "downtown", "Transportation & Logistics", "Logistics", { req: { skills: { business: 2, intelligence: 2 }, sectors: ["shipping"], experience: 10 }, progression: ["project_manager"] }),
  job("civil_engineer", "Civil Engineer", 340, 15, "downtown", "Engineering & Construction", "Civil Engineering", { req: { skills: { intelligence: 4, technology: 3 }, sectors: ["construction"], qualifications: ["engineering_license"] }, progression: ["project_manager"] }),
  job("architect", "Architect", 360, 13, "techhub", "Engineering & Construction", "Architecture", { req: { skills: { creativity: 4, intelligence: 4 }, sectors: ["construction"], qualifications: ["architecture_license"] }, progression: ["project_manager"] }),
  job("project_manager", "Project Manager", 390, 13, "downtown", "Engineering & Construction", "Project Management", { req: { skills: { business: 3, discipline: 3 }, sectors: ["construction", "tech"], experience: 25 } }),
  job("firefighter", "Firefighter", 240, 17, "downtown", "Security & Emergency Services", "Fire & Rescue", { req: { skills: { fitness: 3, discipline: 2 }, sectors: ["none"], qualifications: ["fire_academy"], entryLevel: true }, progression: ["emergency_responder"] }),
  job("emergency_responder", "Emergency Responder", 280, 16, "hospital", "Security & Emergency Services", "Emergency Medical Response", { req: { skills: { fitness: 2, intelligence: 2 }, sectors: ["health"], qualifications: ["emergency_certification"], experience: 10 } }),
];

export const CAREER_PATHS: CareerPath[] = [
  { id: "technology", name: "Technology", industry: "Technology", description: "Build, secure and maintain the systems the city runs on.", jobIds: ["it_technician", "developer", "software_developer", "cybersecurity", "data_analyst", "software_engineer", "engineering_manager", "cto"] },
  { id: "business", name: "Business & Finance", industry: "Business & Finance", description: "Sales, accounting, financial analysis and leadership.", jobIds: ["sales", "teller", "accountant", "financial_analyst", "sales_manager", "business_manager", "regional_manager", "business_director", "ceo"] },
  { id: "healthcare", name: "Healthcare", industry: "Healthcare", description: "Support patients, build clinical expertise and lead care teams.", jobIds: ["aide", "nurse", "senior_nurse", "clinical_manager", "doctor", "surgeon", "hospital_director"] },
  { id: "law-government", name: "Law & Government", industry: "Law & Government", description: "Legal services, public safety and public administration.", jobIds: ["legal_assistant", "lawyer", "security", "police_officer", "government_official"] },
  { id: "education", name: "Education", industry: "Education", description: "Teach, mentor and manage learning institutions.", jobIds: ["teaching_assistant", "teacher", "lecturer", "school_administrator"] },
  { id: "media", name: "Media & Entertainment", industry: "Media & Entertainment", description: "Tell stories, report news and perform for audiences.", jobIds: ["journalist", "content_creator", "actor", "musician"] },
  { id: "engineering", name: "Engineering & Construction", industry: "Engineering & Construction", description: "Build infrastructure, solve practical problems and lead projects.", jobIds: ["construction", "mechanic", "civil_engineer", "architect", "project_manager"] },
  { id: "hospitality", name: "Hospitality & Retail", industry: "Hospitality & Retail", description: "Serve customers, prepare food and run service businesses.", jobIds: ["retail", "barista", "bartender", "kitchen", "chef", "hotel_manager", "retail_manager"] },
  { id: "transport", name: "Transportation & Logistics", industry: "Transportation & Logistics", description: "Move people, goods and supplies safely and efficiently.", jobIds: ["taxi", "delivery", "logistics_coordinator"] },
  { id: "emergency", name: "Security & Emergency Services", industry: "Security & Emergency Services", description: "Protect people, respond to danger and support emergency operations.", jobIds: ["security", "police_officer", "firefighter", "emergency_responder"] },
];

export function getJobs(lore: Lore): Job[] {
  if (!lore.ownedBusiness) return JOBS;
  const workplaceBySector: Record<string, { place: string }> = {
    retail: { place: "shop" }, food: { place: "restaurant" }, garage: { place: "downtown" }, construction: { place: "downtown" },
    health: { place: "hospital" }, shipping: { place: "downtown" }, nightlife: { place: "studio" }, media: { place: "techhub" },
    tech: { place: "techhub" }, legal: { place: "downtown" }, finance: { place: "bank" }, research: { place: "lab" }, hospitality: { place: "restaurant" },
  };
  const workplace = workplaceBySector[lore.ownedBusiness.sector] || { place: "downtown" };
  const familyJob = job("family", `${lore.ownedBusiness.name} Employee`, 160, 10, workplace.place, "Business & Finance", "Family Business", {
    workplace: lore.ownedBusiness.name, req: { sectors: [lore.ownedBusiness.sector] }, progression: ["business_manager"],
  });
  return [familyJob, ...JOBS];
}

export function getJob(id: string, lore: Lore): Job {
  if (!id) return { ...job("unemployed", "Unemployed", 0, 0, "jobber", "Business & Finance", "Unemployed"), paymentFrequency: "per shift" };
  return getJobs(lore).find((j) => j.id === id) || JOBS[0];
}

export interface JobCtx {
  lore: Lore;
  reputation: number;
  fitness: number;
  skills?: Partial<Record<CareerSkill, { level: number; xp: number }>>;
  experience?: number;
  qualifications?: string[];
}

/** Returns null if eligible. Skill merit OR a relevant family connection is an alternative route;
 * legal/professional qualifications, minimum experience and explicit safety requirements remain mandatory. */
export function jobLock(job: Job, ctx: JobCtx): string | null {
  const req = job.req;
  if (!req) return null;
  const missingQualifications = (req.qualifications || []).filter((q) => !(ctx.qualifications || []).includes(q));
  if (missingQualifications.length) return `Requires: ${missingQualifications.map((q) => q.replaceAll("_", " ")).join(", ")}`;
  if (req.tier !== undefined && ctx.lore.tierIndex < req.tier) return `Needs ${TIERS[req.tier]?.name || "higher"} background`;
  if (req.rep !== undefined && ctx.reputation < req.rep) return `Needs reputation ${req.rep}`;
  if (req.fitness !== undefined && ctx.fitness < req.fitness) return `Needs fitness ${req.fitness}`;
  if (req.experience !== undefined && (ctx.experience || 0) < req.experience) return `Needs ${req.experience} career experience`;
  const skills = req.skills || {};
  const skillRoute = Object.entries(skills).length > 0 && Object.entries(skills).every(([key, level]) => (ctx.skills?.[key as CareerSkill]?.level || 0) >= (level || 0));
  const familyRoute = !!req.sectors?.some((sector) => sector !== "none" && ctx.lore.sectors.includes(sector));
  if (req.entryLevel && !skillRoute && !familyRoute) return null;
  if (Object.keys(skills).length && !skillRoute && !familyRoute && !req.entryLevel) {
    const needed = Object.entries(skills).map(([key, level]) => `${key} level ${level}`).join(" + ");
    return `Needs ${needed} OR a relevant family connection`;
  }
  if (req.sectors?.length && !familyRoute && !skillRoute && !req.entryLevel) return `Needs relevant skills OR a family connection in ${req.sectors.filter((x) => x !== "none").join("/")}`;
  return null;
}
