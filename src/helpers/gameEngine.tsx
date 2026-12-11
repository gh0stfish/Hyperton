import { Lore, Origin, TIERS, randomName } from "./generateLore";
import type { RelationshipDecayState } from "./relationshipDecay";
import { sanitizeDecay } from "./relationshipDecay";
import { DAYS_PER_MONTH, DAYS_PER_WEEK, birthdayFromSeed, formatDate, isBirthday, isValidBirthday, isWeekStart, type Birthday, type CalendarEntry } from "./hypertonCalendar";
import { ageEnergyMultiplier, ageXpMultiplier, clampStartAge, randomStartAge, startingAgeBonuses } from "./ageTraits";
import { getJob, getJobs, getInterviewQuestions, jobLock } from "./jobsData";
import { getCompany, getParentOwnedCompany, getVacancy, getVacanciesForJob } from "./companiesData";
import { CAREER_COURSES, courseEligibility, getCareerCourse } from "./careerProgression";
import { addCondition, boostSocialRecovery, conditionDef, criticalEmergencies, diagnoseAll, drinkWater, energyMultiplier, happinessMultiplier, hydrateMedical, MEDICAL_CONFIG, medicalReport, motivationMultiplier, pushNotice, searchRemedy, socialMultiplier, stabilise, startTreatment, tickMedical, treatmentCost, treatmentHours, tryRemedy } from "./medical";
import type { ActiveCondition, GameNotice } from "./medical";
import { localNpc } from "./npcRoster";
import { createWorkplaceEvent } from "./workplaceEvents";
import type { WorkplaceEvent } from "./workplaceEvents";
import { INITIAL_HEROES, seedNewsArticles, tickNewsWorld, generateDailyNews, publishPlayerMilestones } from "./newsSystem";
import type { NewsArticle, HeroRecord } from "./newsSystem";
import { ensurePowerWatchRoster, initialPowerWatchState, calculateWeeklyPowerWatch } from "./powerWatchSystem";
import { runStory, syncPlayerRecord, tickHeroStory } from "./heroStory";
import { runVillain } from "./villainPath";
import { runCity, sanitizeCity, tickCityLife } from "./cityLife";
import { noticeClues, runNpcLife, sanitizeNpcLife, tickMystery, tickNpcLives } from "./npcLife";
import type { NpcLifeState } from "./npcLife";
import { householdShare, noteContactFromAction, runBonds, sanitizeBonds, tickBonds } from "./bonds";
import { backgroundCheck, runTurn, sanitizeFallout, tickConsequences, type FalloutState } from "./consequences";
import { romanceHouseholdShare, runRomance, sanitizeRomance, tickRomance } from "./romance";
import type { RomanceState } from "./romance";
import type { BondsState } from "./bonds";
import type { CityLifeState } from "./cityLife";
import type { PowerWatchRank } from "./powerWatchSystem";
import type { OwnedBusiness } from "./businessSystem";
import { sanitizeBusinesses, tickBusinesses } from "./businessSystem";
import { newNpcAvatar } from "./npcAvatar";
import type { NpcAvatar } from "./npcAvatar";
import { sanitizeAppearance } from "./playerAppearance";
import type { PlayerAppearance } from "./playerAppearance";
import { sanitizeHype, tickHype } from "./hypeMessaging";
import type { HypeState } from "./hypeMessaging";
import { isQuietTalk, runTalk, sanitizeTalk, tickCalls } from "./pulseTalk";
import type { TalkState } from "./pulseTalk";
import { applyCityChoice, markCityEvent, rollCityEvent, sanitizeCityEvents } from "./cityEvents";
import type { CityEventState } from "./cityEvents";
import { sanitizeDating } from "./pulseDating";
import type { DatingState } from "./pulseDating";
import { sanitizePulseSocial } from "./pulseSocial";
import { addFame, gainPowerXp, perksOf, runIdentity, runPower, sanitizeHero, syncHero, tickIdentity, tickPower, travelHours, usePower } from "./heroSystem";
import type { HeroState } from "./heroSystem";
import { runPatrol } from "./missions";
import { adjustCredit, creditFactor, housingBill, outfitGymBonus, outfitSocialBonus, outfitWorkBonus, runHousing, sanitizeLiving, sleepQuality, tickHousing } from "./housing";
import type { LivingState } from "./housing";
import { checkAchievements, netWorth, sanitizeLegacy } from "./legacy";
import { runEmpire, sanitizeEmpire, savingsInterest, tickEmpire, type EmpireState } from "./empire";
import { currentChapter, onStoryEvents, runArc, sanitizeStorylines, tickStorylines, type StorylineState } from "./storylines";
import { onKarmaEvents, sanitizeKarma, tickKarma, type KarmaState } from "./karma";
import { deriveEvents } from "./storyEvents";
import { useEquipment } from "./equipment";
import type { LegacyState } from "./legacy";
import { runHeroPath, sanitizeHeroPath } from "./heroPath";
import type { HeroPathState } from "./heroPath";
import { BALANCE } from "./balance";
import { awaken, runOrigin, sanitizeOrigin, tickOrigins } from "./origins";
import type { OriginState } from "./origins";
import { runGear, sanitizeTech, tickGear } from "./gear";
import type { TechState } from "./gear";
import { runRegistration, sanitizeRegistry } from "./registration";
import type { RegistryState } from "./registration";
import { runCrime, sanitizeCrime, tickCrime, crimeDef } from "./crime";
import { wordGetsAround, crimeAction, summarise, sanitizePulseMemory } from "./pulseReactions";
import type { CrimeState } from "./crime";
import { arrest, inCustody, lawOf, runLaw, sanitizeLaw, tickLaw } from "./law";
import type { LawState } from "./law";
import { isOpenAt, placeAccess, placeDisplayName, travelLock } from "./world";
import { runPlace } from "./placeActions";

export interface Friend {
  name: string;
  trait: string;
  bond: number;
  metAt: string;
  /** Persistent HCAS portrait record. Absent on older saves; the UI derives a stable one. */
  avatar?: NpcAvatar;
}

export interface WorkplacePerson { id: string; name: string; title: string; role: "boss" | "colleague"; /** Persistent HCAS portrait record. */ avatar?: NpcAvatar; }
export interface EmploymentRecord {
  id: string; jobId: string; companyId?: string; vacancyId?: string; title: string; employer: string; industry: string; specialisation?: string; startedDay: number; endedDay: number | null; salary?: number; interviewStartingXp?: number;
  workScore: number; shiftsCompleted: number; shiftsMissed: number; promotions: number; warnings: number;
  totalEarnings: number; experience: number; boss: WorkplacePerson; colleagues: WorkplacePerson[];
}

export const SKILL_KEYS = ["music", "coding", "dancing", "cooking", "fighting", "fitness", "technology", "intelligence", "charisma", "creativity", "discipline", "business"] as const;
export type SkillKey = (typeof SKILL_KEYS)[number];
export interface SkillProgress { level: number; xp: number }
export type SkillSet = Record<SkillKey, SkillProgress>;
export const SKILL_INFO: Record<SkillKey, { name: string; emoji: string }> = {
  fitness: { name: "Fitness", emoji: "💪" },
  music: { name: "Music", emoji: "🎵" },
  coding: { name: "Coding", emoji: "💻" },
  dancing: { name: "Dancing", emoji: "💃" },
  cooking: { name: "Cooking", emoji: "🍳" },
  fighting: { name: "Fighting", emoji: "🥊" },
  technology: { name: "Technology", emoji: "🖥️" },
  intelligence: { name: "Intelligence", emoji: "📚" },
  charisma: { name: "Charisma", emoji: "🗣️" },
  creativity: { name: "Creativity", emoji: "🎨" },
  discipline: { name: "Discipline", emoji: "🎯" },
  business: { name: "Business", emoji: "💼" },
};
export const createSkills = (): SkillSet => ({
  fitness: { level: 0, xp: 0 }, technology: { level: 0, xp: 0 }, intelligence: { level: 0, xp: 0 },
  charisma: { level: 0, xp: 0 }, creativity: { level: 0, xp: 0 }, discipline: { level: 0, xp: 0 }, business: { level: 0, xp: 0 },
  music: { level: 0, xp: 0 }, coding: { level: 0, xp: 0 }, dancing: { level: 0, xp: 0 },
  cooking: { level: 0, xp: 0 }, fighting: { level: 0, xp: 0 },
});
export const skillXpToNext = (level: number) => 20 + Math.max(0, level) * 15;

/** Award skill XP safely, converting overflow into levels with increasing thresholds. */
export function awardSkillXp(skills: SkillSet, skill: SkillKey, amount: number): { skills: SkillSet; levelsGained: number } {
  const next = { ...skills, [skill]: { ...(skills[skill] || { level: 0, xp: 0 }) } };
  const progress = next[skill];
  progress.xp += Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  let levelsGained = 0;
  while (progress.level < 6 && progress.xp >= skillXpToNext(progress.level)) {
    progress.xp -= skillXpToNext(progress.level);
    progress.level++;
    levelsGained++;
  }
  return { skills: next, levelsGained };
}

export type FreelanceArea = "Technology" | "Creative" | "Business" | "Education" | "Domestic" | "Delivery";
export type FreelanceDifficulty = "Easy" | "Moderate" | "Challenging";
export interface FreelanceProfile {
  username: string; primaryArea: FreelanceArea; registeredDay: number;
  reputation: number; experience: number; completedJobs: number; totalEarnings: number;
}
export interface FreelanceRequest {
  id: string; title: string; description: string; client: string; payment: number;
  skill: SkillKey; requiredLevel: number; qualification?: string; durationHours: number;
  difficulty: FreelanceDifficulty; category: FreelanceArea; special?: boolean;
}
export interface ActiveFreelanceJob { request: FreelanceRequest; acceptedAt: number; dueAt: number; }
export interface FreelanceResult { request: FreelanceRequest; outcome: "successful" | "average" | "failed"; payment: number; completedDay: number; }

/** Chance (0-1) that a freelance job turns out "successful". Shared by the engine and the Giglance app so they can't drift apart. */
export function freelanceSuccessChance(s: GameState, request: FreelanceRequest): number {
  const skillLevel = s.skills[request.skill]?.level || 0;
  const qualificationBonus = request.qualification && s.qualifications.includes(request.qualification) ? 0.08 : 0;
  const reputation = s.freelanceProfile ? s.freelanceProfile.reputation : 0;
  return Math.max(0.52, Math.min(0.96, 0.72 + skillLevel * 0.07 - request.requiredLevel * 0.07 + reputation * 0.001 + qualificationBonus));
}

export interface GameState {
  /** Incremented whenever persisted game-state migrations change. */
  saveVersion: number;
  name: string;
  /** How the player described themselves in the prologue. Empty string = chose not to say. */
  gender: string;
  /** Between 18 and 37 at the start of a life; goes up on every birthday. */
  age: number;
  /** Recurring yearly birthday on the Hyperton Calendar. No year: the age field tracks age. */
  birthday: Birthday;
  /** Extra dated entries for the phone Calendar (appointments, holidays, scheduled events...). */
  calendarEntries: CalendarEntry[];
  /** The prologue background: Hyperton is home / returning / new here. */
  origin: Origin;
  /** What the guide (Leadtool) learned about the player's name in the prologue. */
  nameDisclosure: "full" | "first" | "fake" | "none";
  /** What the guide calls the player: first name, a fake name or the nickname "Buddy". */
  guideNickname: string;
  lore: Lore;
  job: string;
  employment: EmploymentRecord | null;
  employmentHistory: EmploymentRecord[];
  qualifications: string[];
  pendingPromotion: { jobId: string; offeredDay: number; salary: number } | null;
  pendingSalaryRaise: { amount: number; offeredDay: number } | null;
  salaryHistory: { day: number; amount: number; reason: string }[];
  jobInterview: { jobId: string; companyId: string; vacancyId: string; questionIndex: number; score: number; offerReady: boolean } | null;
  recruitmentAttempts: { day: number; companyId: string; jobId: string; outcome: "passed" | "failed" }[];
  parentJobOffer: { companyId: string; jobId: string; offeredDay: number } | null;
  vacancyFilledCounts: Record<string, number>;
  freelanceProfile: FreelanceProfile | null;
  freelanceRequests: FreelanceRequest[];
  activeFreelanceJobs: ActiveFreelanceJob[];
  freelanceHistory: FreelanceResult[];
  freelanceLastRequestDay: number;
  businesses: OwnedBusiness[];
  pendingWorkplaceEvent: WorkplaceEvent | null;
  newsArticles: NewsArticle[];
  heroes: HeroRecord[];
  lastNewsWorldHour: number;
  newsEventCount: number;
  lastNewsDay: number;
  heroRankings: PowerWatchRank[];
  villainRankings: PowerWatchRank[];
  lastRankingDay: number;
  rankingHistory: { day:number; heroes:PowerWatchRank[]; villains:PowerWatchRank[] }[];
  activityLog: { id:string; day:number; characterId:string; text:string; kind:"recognized"|"activity"|"status" }[];
  money: number;
  health: number;
  energy: number;
  hunger: number;
  happiness: number;
  reputation: number;
  fitness: number;
  looks: number;
  lastLooksMaintenanceDay: number;
  pawnShopRefreshDay: number;
  pawnShopStock: Item[];
  pawnShopSoldItems: Item[];
  xp: number;
  level: number;
  skills: SkillSet;
  location: string;
  powers: boolean;
  day: number;
  hour: number;
  timeFormat: "12h" | "24h";
  lastWorkSlot: string;
  labVisits: number;
  savings: number;
  loan: number;
  loanDueDay: number;
  loanOverdueDays: number;
  rentArrears: number;
  rentMissedDays: number;
  medicalDebt: number;
  entertainmentUses: number;
  conditions: ActiveCondition[];
  medicalHistory: { id: string; name: string; severity: number; since: number; endedAt: number; how: string }[];
  exposure: { hunger: number; mood: number; fatigue: number };
  passOuts: number[];
  notices: GameNotice[];
  noticeSeq: number;
  criticalWarned: boolean;
  /** Permanent game-over state; old saves hydrate to alive. */
  dead: boolean;
  deathCause: string;
  deathDay: number;
  criticalHours: number;
  groceries: number;
  friends: Friend[];
  /** Relationship scores keyed to existing family/contact identities. */
  relationshipScores: Record<string, number>;
  /** Absolute game hour when the hospital discharges you. 0 = not admitted. */
  hospitalUntil: number;
  headline: string;
  dailyActivities: string[];
  inventory: Item[];
  housing: { kind: "rented" | "owned"; name: string };
  pendingDelivery?: { item: Item; dueAt: number } | null;
  /** New-life onboarding only. Missing on legacy saves means the tutorial is already complete. */
  tutorialStage: "meal" | "jobber" | "home" | "complete";
  /** The main character's face, built in the looks creator. Null on saves from before it existed. */
  appearance: PlayerAppearance | null;
  /**
   * "open": Leadtool's one-time makeover offer is waiting (the save has no look yet).
   * "used": the offer was taken, the look is locked for good. "none": the look was made at the start of the life.
   */
  looksOffer: "none" | "open" | "used";
  /** The game day Leadtool's makeover text arrives (the day after an older save was first opened). 0 = not applicable. */
  looksOfferDay: number;
  /** Hype (the texting app): threads, queued replies and NPC emotions. Absent on older saves; created on first use. */
  hype?: HypeState;
  /** Face-to-face conversations, phone calls and the call log (helpers/pulseTalk). */
  talk?: TalkState;
  /** Location event cooldowns (helpers/cityEvents). */
  cityEvents?: CityEventState;
  /** PULSE dating app: account, assessment and NPC changes. Absent on older saves; created when the player joins. */
  pulseDating?: DatingState;
  /** Per-contact neglect tracking (helpers/relationshipDecay). Absent on older saves; created on the first daily tick. */
  relationshipDecay?: RelationshipDecayState;
  /** Superpower, skill tree and strain (helpers/heroSystem). Present once `powers` is true. */
  hero?: HeroState;
  /** Weather, holidays, story arcs and the mayor's policy (helpers/cityLife). */
  city?: CityLifeState;
  /** NPC routines and life events, and the Dwayne notebook (helpers/npcLife). */
  npcLife?: NpcLifeState;
  /** Invitations, fights, memories and living together (helpers/bonds). */
  bonds?: BondsState;
  /** Housing ladder, credit score and wardrobe (helpers/housing). */
  living?: LivingState;
  /** Achievements unlocked in this life, with the day (helpers/legacy). */
  legacy?: LegacyState;
  /** Progress on the road to becoming a hero or villain (helpers/heroPath). */
  heroPath?: HeroPathState;
  /** Where a power might come from: research studies, government offers (helpers/origins). */
  powerOrigin?: OriginState;
  /** Lost and confiscated gear (helpers/gear). The gear itself lives in the inventory. */
  tech?: TechState;
  /** Power Watch hero registration and licence (helpers/registration). */
  registry?: RegistryState;
  /** Criminal reputation, police attention and your organisation (helpers/crime). */
  crime?: CrimeState;
  /** P.U.L.S.E memories per contact key (serialised NpcMemory): what each person remembers about what you did (helpers/pulseReactions). */
  pulseMemory?: Record<string, unknown>;
  /** Summonses, custody, court and prison (helpers/law). */
  law?: LawState;
  /** Love life and family: partners, marriage, pregnancies and children (helpers/romance). */
  romance?: RomanceState;
  /** Unmasking fallout, threats, your crew on the scanner, heel turns (helpers/consequences). */
  fallout?: FalloutState;
  /** Stocks, property, your own company and a family trust (helpers/empire). */
  empire?: EmpireState;
  /** Branching storylines that start from what you do and affect each other (helpers/storylines). */
  storylines?: StorylineState;
  /** Karma, your deeds and the repercussions still coming for you (helpers/karma). */
  karma?: KarmaState;
}

export interface GameSnapshot {
  state: GameState;
  entries: string[];
  newsIndex: number;
}

/** A pop-up situation: the Wraith's attack, or one of the location events in helpers/cityEvents. */
export type GameEvent = { type: "attack"; where: string } | { type: "city"; id: string; where: string };

export interface StepResult {
  state: GameState;
  newsIndex: number;
  logs: string[];
  event?: GameEvent;
  /** The result is shown by the talk / call UI itself, so the page should not toast it. */
  quiet?: boolean;
}

export interface Location {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  tone: string;
  travel: string[];
}

export const LOCATIONS: Location[] = [
  { id: "home", name: "Apartment", emoji: "🏠", desc: "Your small place to rest, cook, and use the computer.", tone: "#23c6b3", travel: ["Walking up the stairwell…", "Finding your keys…", "The hallway light flickers on…"] },
  { id: "park", name: "City Park", emoji: "🍦", desc: "A calm place to relax, meet people, and grab an ice cream.", tone: "#4ad295", travel: ["Crossing Maple Street…", "Following the smell of cut grass…", "A jogger waves as you pass…"] },
  { id: "shop", name: "Corner Shop", emoji: "🏪", desc: "Groceries, snacks, and the basics.", tone: "#f1c36d", travel: ["The shop bell is already ringing…", "Dodging puddles on the sidewalk…", "Counting coins in your pocket…"] },
  { id: "lab", name: "Research Lab", emoji: "🔬", desc: "Visitors welcome on public tours. Staff only past the second door.", tone: "#82b9ff", travel: ["Passing the humming substation…", "A drone buzzes overhead…", "Following the blue signs…"] },
  { id: "hospital", name: "Hospital", emoji: "🏥", desc: "Doctors, medicine, and the city's strangest stories.", tone: "#ff7777", travel: ["An ambulance rushes past…", "Smelling antiseptic already…", "Cutting through the parking lot…"] },
  { id: "gym", name: "Gym", emoji: "🏋️", desc: "Build fitness, train safely, and meet the regulars.", tone: "#ff9d6e", travel: ["Music thumps from the doors…", "Stretching as you walk…", "Chalk dust in the air…"] },
  { id: "studio", name: "Music & Dance Studio", emoji: "🎸", desc: "Lessons, rehearsal rooms, and small paid performances.", tone: "#f08cc8", travel: ["A bassline leaks through the walls…", "A poster advertises tonight's open mic…", "Someone is tuning a guitar by the entrance…"] },
  { id: "techhub", name: "Technology Hub", emoji: "🖥️", desc: "A coworking space for coders, startups, and tech recruiters.", tone: "#65c8ee", travel: ["People carry laptops past the glass doors…", "A startup demo is running in the lobby…", "The smell of coffee and warm electronics…"] },
  { id: "restaurant", name: "Community Restaurant", emoji: "🍽️", desc: "A welcoming neighbourhood restaurant with affordable meals and a proper menu.", tone: "#e9a34b", travel: ["The lunch crowd spills onto the pavement…", "A chef calls out today's specials…", "Fresh herbs and toasted spices fill the air…"] },
  { id: "downtown", name: "Downtown", emoji: "🌆", desc: "Neon, crowds, jobs, and a few shady storefronts.", tone: "#c9a2ff", travel: ["Neon signs buzz overhead…", "Squeezing through the crowd…", "A street musician plays nearby…"] },
  { id: "pawnshop", name: "Pawn Shop", emoji: "🪙", desc: "Second-hand instruments, questionable bargains, and useful oddities.", tone: "#c5a2ff", travel: ["A bell rattles above the pawn shop door…", "A handwritten SALE sign flaps in the window…", "The owner looks up from polishing an old watch…"] },
  { id: "salon", name: "Salon & Spa", emoji: "💇", desc: "Haircuts, grooming, and a little self-care.", tone: "#f08cc8", travel: ["The scent of shampoo drifts outside…", "A stylist waves you toward the waiting area…", "Soft music plays behind frosted glass…"] },
  { id: "bank", name: "City Bank", emoji: "🏦", desc: "Save, withdraw, and borrow. Security is watching.", tone: "#8fd6a0", travel: ["Marble steps ahead…", "A guard nods at you…", "Straightening your collar…"] },
  { id: "jobber", name: "Jobber's Office", emoji: "💼", desc: "Career advice from Jobber, the city's most misunderstood employment consultant.", tone: "#d6b36a", travel: ["A hand-painted sign points you upstairs…", "Someone inside is arguing with a printer…", "A tiny bell rings as you approach…"] },
  { id: "powerwatch", name: "Power Watch HQ", emoji: "🛡", desc: "The city's hero registry: rankings, licences and official assignments.", tone: "#5fa8ff", travel: ["Hero posters line the plaza…", "A news drone circles the HQ tower…", "Tourists photograph the giant shield logo…"] },
  { id: "police", name: "Police Station", emoji: "👮", desc: "Precinct 9. Statements, summonses and the cells downstairs.", tone: "#6c8cff", travel: ["Patrol cars idle by the kerb…", "A desk sergeant's radio crackles…", "Someone is arguing about a parking ticket…"] },
  { id: "court", name: "Courthouse", emoji: "⚖", desc: "Hearings, trials and verdicts. Justice, at its own speed.", tone: "#c8b27a", travel: ["Marble steps and stone columns…", "Lawyers march past with trolleys of files…", "A TV crew waits outside Courtroom 3…"] },
  { id: "dojo", name: "Iron Lotus Dojo", emoji: "⚔", desc: "Martial arts classes, sparring and an old master who sees everything.", tone: "#ff8a5c", travel: ["Paper screens and the smell of cedar…", "Somebody hits the floor with a slap…", "Shoes off at the door…"] },
  { id: "rnd", name: "Dwayne Enterprises R&D", emoji: "🏢", desc: "Glass, steel and prototypes. Public demo floor; everything else needs a badge.", tone: "#9ec9ff", travel: ["The Dwayne logo glows on the tower…", "Security scans every face at the door…", "A prototype car purrs past…"] },
  { id: "govlab", name: "Halden Research Facility", emoji: "🧬", desc: "An unmarked government building behind two fences. You are expected.", tone: "#7fd1c3", travel: ["A checkpoint barrier lifts without a word…", "No signs. No logos. No windows…", "A guard reads your pass twice…"] },
  { id: "workshop", name: "Maker Workshop", emoji: "🛠", desc: "Benches, tools and 3D printers. Build, repair and upgrade your equipment.", tone: "#f2b45a", travel: ["The whine of a lathe…", "Solder smoke curls out of the door…", "Someone's drone is stuck in a tree outside…"] },
  { id: "scrapyard", name: "Scrapyard", emoji: "🏚", desc: "Rusting heaps of everything the city threw away, some of it still working.", tone: "#a58a6a", travel: ["Crushed cars stacked like books…", "A guard dog watches you lazily…", "Something under the heaps is still humming…"] },
  { id: "hideout", name: "The Underpass", emoji: "🕵", desc: "Under the flyover: a bar with no name, where the city's criminals meet.", tone: "#8f7bd6", travel: ["Graffiti and sodium lights…", "A doorman looks you up and down…", "Somebody stops talking when you walk past…"] },
  { id: "orghq", name: "Organisation HQ", emoji: "🚩", desc: "Your crew's warehouse base by the scrapyard.", tone: "#d6577b", travel: ["Your tag on the door…", "A lookout nods you through…", "The crew stops playing cards when you walk in…"] },
  { id: "prison", name: "Blackwater Correctional", emoji: "🔒", desc: "Concrete, wire and routine. Time moves slowly in here.", tone: "#8a94a6", travel: ["The prison bus rattles through the gates…", "Floodlights sweep the yard…", "A steel door slams behind you…"] },
];

/** Whether a destination is open at a given in-game hour (0–23). */
export function isLocationOpen(id: string, hour: number): boolean {
  return isOpenAt(id, hour);
}

export const NEWS = [
  "City alert: Sentinel stopped a robbery downtown. Nobody was seriously hurt.",
  "Breaking: Witnesses report The Wraith near the research district. Police have no comment.",
  "Community news: Local businesses are hiring. It might be a good day to ask around.",
  "City update: A mysterious power outage affected several blocks last night.",
  "Traffic report: Downtown is busy after a minor superhero incident.",
  "Rumour: Scientists at the research lab are studying an unusual energy signature.",
];

export interface Item {
  id: string;
  emoji: string;
  name: string;
  price: number;
  desc: string;
  category?: string;
  reusable?: boolean;
  consumable?: boolean;
  faulty?: boolean;
  resaleValue?: number;
  /** Technology (helpers/gear): what kind of gear this is, its condition 0–100, and whether it's stolen/black-market. */
  gear?: string;
  condition?: number;
  illicit?: boolean;
}

export const SHOP_ITEMS: Item[] = [
  { id: "groceries", emoji: "🛒", name: "Grocery bag", price: 30, desc: "3 home-cooked meals" },
  { id: "ready", emoji: "🥪", name: "Ready meal", price: 20, desc: "Hunger +40, health +2" },
  { id: "snack", emoji: "🍫", name: "Snack bar", price: 6, desc: "Hunger +12" },
  { id: "icecream", emoji: "🍦", name: "Ice cream", price: 5, desc: "Happiness +12, hunger +8" },
  { id: "drink", emoji: "🥤", name: "Energy drink", price: 7, desc: "Energy +15" },
  { id: "coffee", emoji: "☕", name: "Coffee", price: 4, desc: "Energy +8, happiness +1" },
  { id: "water", emoji: "💧", name: "Bottled water", price: 3, desc: "Helps with dehydration" },
  { id: "vitamins", emoji: "💊", name: "Vitamins", price: 15, desc: "Health +4" },
];

export const DELIVERY_MEALS: Item[] = [
  { id: "delivery_burger", emoji: "🍔", name: "City burger meal", price: 24, desc: "Fullness +38, health +2", category: "Food", consumable: true },
  { id: "delivery_rice", emoji: "🍛", name: "Rice and stew", price: 20, desc: "Fullness +42, health +3", category: "Food", consumable: true },
  { id: "delivery_wrap", emoji: "🌯", name: "Chicken wrap", price: 18, desc: "Fullness +30, happiness +2", category: "Food", consumable: true },
];
/** Restaurant menu uses the same food definitions; delivery adds its service fee at checkout. */
export const RESTAURANT_MEALS = DELIVERY_MEALS.map((meal) => ({ ...meal, price: meal.price - 4 }));
export const formatNumber = (value: number, maxDecimals = 1) => Number.isFinite(value) ? Number(value.toFixed(maxDecimals)).toString() : "0";
/** Leadtool is competent with lead-made weapons/tools; other materials are a poor fit. */
export const LEADTOOL_COMBAT = { preferredMaterial: "lead", preferredMultiplier: 1, otherMaterialMultiplier: 0.35 } as const;

export function generatePawnShopStock(day: number, previouslySold: Item[] = []): Item[] {
  const pool: Item[] = [
    { id: "pawn_guitar", emoji: "🎸", name: "Second-hand guitar", price: 95, desc: "A playable guitar with a few scratches.", category: "Instrument", reusable: true, resaleValue: 45 },
    { id: "pawn_drum", emoji: "🥁", name: "Practice drum", price: 70, desc: "A compact drum for keeping rhythm.", category: "Instrument", reusable: true, resaleValue: 30 },
    { id: "pawn_laptop", emoji: "💻", name: "Used laptop", price: 180, desc: "Old but functional enough for practice.", category: "Electronics", reusable: true, resaleValue: 80 },
    { id: "pawn_controller", emoji: "🎮", name: "Old game controller", price: 35, desc: "A battered controller with a sticky button.", category: "Electronics", reusable: true, resaleValue: 12 },
    { id: "pawn_toolkit", emoji: "🧰", name: "Basic toolkit", price: 45, desc: "A useful little set of household tools.", category: "Tools", reusable: true, resaleValue: 20 },
    { id: "pawn_collectible", emoji: "🪙", name: "Rare-looking city coin", price: 55, desc: "Advertised as rare; probably a common replica.", category: "Collectible", resaleValue: 8 },
    { id: "pawn_watch", emoji: "⌚", name: "Designer-style watch", price: 65, desc: "Looks expensive from a distance. Not authenticated.", category: "Novelty", resaleValue: 15 },
    { id: "pawn_gadget", emoji: "📻", name: "Pocket signal gadget", price: 40, desc: "A strange little device that may or may not work.", category: "Gadget", reusable: true, faulty: Math.random() < 0.3, resaleValue: 18 },
    { id: "pawn_lamp", emoji: "💡", name: "Vintage desk lamp", price: 28, desc: "A small lamp with a retro look.", category: "Household", reusable: true, resaleValue: 10 },
    { id: "pawn_imitation_guitar", emoji: "🎸", name: "Professional touring guitar", price: 125, desc: "The seller promises professional quality; it is a cheap imitation.", category: "Suspicious bargain", reusable: true, faulty: true, resaleValue: 20 },
  ];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const sold = previouslySold.slice(-2).map((item) => ({ ...item, price: Math.max(5, Math.round((item.resaleValue ?? item.price * 0.35) * (0.8 + Math.random() * 0.5))) }));
  return [...shuffled.slice(0, 5).map((item) => ({ ...item, price: Math.max(5, Math.round(item.price * (0.85 + Math.random() * 0.3))) })), ...sold].map((item) => ({ ...item, category: item.category || "Miscellaneous" }));
}

export const PHARMACY_ITEMS: Item[] = [
  { id: "painkillers", emoji: "💊", name: "Painkillers", price: 18, desc: "Health +12" },
  { id: "prescription", emoji: "🧪", name: "Prescription medicine", price: 55, desc: "Health +35" },
];

export const SHADY_ITEMS: Item[] = [
  { id: "pills", emoji: "⚡", name: "Miracle Energy Pills", price: 40, desc: "\"Doctors hate them!\"" },
  { id: "cape", emoji: "🦸", name: "Authentic Hero Cape", price: 120, desc: "\"Worn by a REAL hero\"" },
  { id: "serum", emoji: "🧬", name: "Guaranteed Superpower Serum", price: 300, desc: "\"100% results or money back*\"" },
  { id: "watch", emoji: "⌚", name: "Designer Watch", price: 200, desc: "\"Totally legit, trust me\"" },
  { id: "scratch", emoji: "🎟️", name: "Lucky Scratch Card", price: 5, desc: "\"Winners every day!\"" },
  { id: "course", emoji: "📚", name: "Get-Rich-Quick Course", price: 250, desc: "\"Secrets banks don't want you to know\"" },
];

const EFFECTS: Record<string, { hunger?: number; energy?: number; health?: number; happiness?: number; groceries?: number }> = {
  groceries: { groceries: 3 },
  ready: { hunger: 40, happiness: 3, health: 2 },
  snack: { hunger: 12 },
  drink: { energy: 15 },
  coffee: { energy: 8, happiness: 1 },
  water: {},
  vitamins: { health: 4 },
  icecream: { hunger: 8, happiness: 12 },
  painkillers: { health: 12 },
  prescription: { health: 35 },
};

const CIVILIANS = [
  "a street artist", "a night-shift nurse", "a retired teacher", "a chess hustler", "a food-truck cook",
  "a college student", "a bike courier", "a Sentinel superfan", "a part-time musician", "a quiet bookworm",
];

const TOUR_LINES = [
  "The guide shows off a glowing sample behind thick glass. You are not allowed to touch anything.",
  "You watch scientists through a window. One of them waves, then goes back to frowning at a screen.",
  "The tour ends at a gift shop. A sign says the second door is staff only.",
];

const clamp = (n: number) => Math.max(0, Math.min(100, n));
function entertainmentHappiness(s: GameState, base: number, logs: string[]): number {
  const multipliers = [1, 0.5, 0.25, 0];
  const multiplier = multipliers[Math.min(s.entertainmentUses, multipliers.length - 1)];
  const gained = Math.floor(base * multiplier);
  s.entertainmentUses++;
  if (multiplier < 1) logs.push(gained > 0 ? `Repeated entertainment has diminishing returns: happiness +${gained} instead of +${base}.` : "You've had plenty of entertainment today; it no longer improves happiness. Try socialising, eating, or another activity.");
  return gained;
}
const rand = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const FREELANCE_TEMPLATES: Array<{ area: FreelanceArea; title: string; description: string; skill: SkillKey; level: number; hours: number; low: number; high: number; qualification?: string }> = [
  {area:"Technology",title:"Fix a small website issue",description:"A local shop needs a few layout and text fixes on its website.",skill:"coding",level:0,hours:2,low:65,high:115},
  {area:"Technology",title:"Build a simple landing page",description:"Create a clean one-page site for a new neighbourhood business.",skill:"coding",level:2,hours:4,low:140,high:260},
  {area:"Technology",title:"Set up a home computer",description:"Help a client install basic software and organise their computer.",skill:"technology",level:0,hours:2,low:55,high:100},
  {area:"Technology",title:"Troubleshoot a network",description:"A small office needs help diagnosing an unreliable Wi-Fi setup.",skill:"technology",level:2,hours:3,low:100,high:190},
  {area:"Creative",title:"Write a short product description",description:"A small seller needs clear, friendly copy for an online listing.",skill:"creativity",level:0,hours:2,low:45,high:90},
  {area:"Creative",title:"Design a promotional flyer",description:"Create a colourful flyer for a community event.",skill:"creativity",level:1,hours:3,low:85,high:150},
  {area:"Creative",title:"Photograph a local event",description:"Capture a short set of photos for a neighbourhood organiser.",skill:"creativity",level:2,hours:4,low:130,high:230},
  {area:"Business",title:"Organise simple business records",description:"Sort receipts and enter basic figures into a spreadsheet.",skill:"intelligence",level:0,hours:2,low:60,high:110},
  {area:"Business",title:"Plan a small marketing campaign",description:"Suggest practical ways for a local business to reach more customers.",skill:"business",level:2,hours:4,low:150,high:280},
  {area:"Education",title:"Tutor a younger student",description:"Help a student review basic schoolwork for an upcoming test.",skill:"intelligence",level:0,hours:2,low:50,high:95},
  {area:"Education",title:"Prepare study materials",description:"Turn a set of class notes into a clear revision guide.",skill:"creativity",level:1,hours:3,low:80,high:145},
  {area:"Domestic",title:"Help with garden maintenance",description:"Tidy a small garden, remove weeds and water the plants.",skill:"fitness",level:0,hours:2,low:45,high:85},
  {area:"Domestic",title:"Complete basic home repairs",description:"A resident needs help with a few simple household fixes.",skill:"discipline",level:1,hours:3,low:75,high:140},
  {area:"Delivery",title:"Deliver a small package",description:"Pick up and deliver a parcel across the neighbourhood.",skill:"discipline",level:0,hours:1,low:35,high:65},
  {area:"Delivery",title:"Complete a food delivery run",description:"Deliver a few meal orders to nearby customers.",skill:"fitness",level:0,hours:2,low:50,high:90},
];

export function generateFreelanceRequest(s: GameState, index = 0): FreelanceRequest {
  const profile = s.freelanceProfile!;
  const areaPool = FREELANCE_TEMPLATES.filter(x => x.area === profile.primaryArea);
  const eligible = areaPool.filter(x => x.level <= Math.max(1, s.skills[x.skill]?.level || 0) + (profile.reputation >= 45 ? 1 : 0));
  const template = pick(eligible.length ? eligible : areaPool);
  const tier = profile.reputation >= 75 ? 3 : profile.reputation >= 45 ? 2 : profile.reputation >= 20 ? 1 : 0;
  const multiplier = 1 + tier * 0.18;
  const payment = Math.round(rand(template.low, template.high) * multiplier);
  const special = profile.reputation >= 35 && Math.random() < 0.12;
  return {
    id: `freelance-${s.day}-${Math.floor(s.hour * 2)}-${index}-${rand(100,999)}`,
    title: special ? `Priority: ${template.title}` : template.title,
    description: special ? `A returning client has a time-sensitive request. ${template.description}` : template.description,
    client: randomName(), payment: special ? Math.round(payment * 1.65) : payment,
    skill: template.skill, requiredLevel: template.level, durationHours: template.hours,
    difficulty: template.level >= 2 ? "Challenging" : template.level === 1 ? "Moderate" : "Easy",
    category: template.area, special,
  };
}

function refreshFreelanceRequests(s: GameState, logs: string[] = []) {
  if (!s.freelanceProfile || s.freelanceLastRequestDay >= s.day) return;
  s.freelanceLastRequestDay = s.day;
  if (s.freelanceRequests.length >= 3 || Math.random() > 0.68) return;
  const request = generateFreelanceRequest(s, s.freelanceRequests.length);
  s.freelanceRequests = [...s.freelanceRequests, request].slice(0, 3);
  // Requests appear silently in the app; no repeated push notifications.
  if (logs.length) logs.push("A new client request is waiting in your Freelance app.");
}

export const freelanceReputationLabel = (reputation: number) =>
  reputation >= 75 ? "Expert" : reputation >= 45 ? "Professional" : reputation >= 20 ? "Established" : "Beginner";

export const totalHours = (s: GameState) => (s.day - 1) * 24 + s.hour;
export const formatGameTime = (hour: number, format: "12h" | "24h" = "24h") => {
  const normalized = ((hour % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const minutes = Math.round((normalized - h) * 60);
  const clock = `${String(format === "12h" ? (h % 12 || 12) : h).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return format === "12h" ? `${clock} ${h >= 12 ? "PM" : "AM"}` : clock;
};
export const creditLimit = (s: GameState) => Math.round((300 + s.lore.tierIndex * 700 + s.reputation * 10) * creditFactor(s));
export const placeName = (id: string) => (LOCATIONS.find((p) => p.id === id) || LOCATIONS[0]).name;

/** Fill in fields that older saves do not have. */
export function hydrate(raw: any): GameState {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const safeNumber = (value: unknown, fallback = 0) => typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const sourceSkills = source.skills && typeof source.skills === "object" ? source.skills : {};
  const migratedSkills = createSkills();
  for (const skill of SKILL_KEYS) {
    const progress = sourceSkills[skill];
    if (progress && typeof progress === "object") {
      migratedSkills[skill] = {
        level: Math.max(0, Math.min(6, Math.floor(safeNumber(progress.level)))),
        xp: Math.max(0, Math.floor(safeNumber(progress.xp))),
      };
    }
  }
  if (!sourceSkills.fitness) migratedSkills.fitness = { level: Math.max(0, Math.min(6, Math.floor(safeNumber(source.fitness) / 2))), xp: 0 };
  const hydrated = {
    groceries: 0,
    hospitalUntil: 0,
    headline: "",
    ...source,
    saveVersion: 12,
    employment: source.employment && typeof source.employment === "object" ? source.employment : (source.job ? createEmployment(source.job, source.lore, Math.max(1, Number(source.day) || 1)) : null),
    employmentHistory: Array.isArray(source.employmentHistory) ? source.employmentHistory : [],
    qualifications: Array.isArray(source.qualifications) ? [...new Set(source.qualifications.filter((q: unknown) => typeof q === "string"))] : [],
    pendingPromotion: source.pendingPromotion && typeof source.pendingPromotion.jobId === "string" ? source.pendingPromotion : null,
    pendingSalaryRaise: source.pendingSalaryRaise && Number.isFinite(source.pendingSalaryRaise.amount) ? source.pendingSalaryRaise : null,
    salaryHistory: Array.isArray(source.salaryHistory) ? source.salaryHistory.filter((x:any)=>x&&Number.isFinite(x.day)&&Number.isFinite(x.amount)) : [],
    recruitmentAttempts: Array.isArray(source.recruitmentAttempts) ? source.recruitmentAttempts.filter((x: any) => x && Number.isFinite(x.day) && typeof x.companyId === "string" && typeof x.jobId === "string" && (x.outcome === "passed" || x.outcome === "failed")) : [],
    parentJobOffer: source.parentJobOffer && typeof source.parentJobOffer.companyId === "string" && typeof source.parentJobOffer.jobId === "string" ? source.parentJobOffer : null,
    vacancyFilledCounts: source.vacancyFilledCounts && typeof source.vacancyFilledCounts === "object" ? Object.fromEntries(Object.entries(source.vacancyFilledCounts).filter(([k,v])=>typeof k==="string"&&typeof v==="number"&&Number.isFinite(v)).map(([k,v])=>[k,Math.max(0,Math.floor(v as number))])) : {},
    freelanceProfile: source.freelanceProfile && typeof source.freelanceProfile.username === "string" ? { username: source.freelanceProfile.username.slice(0,24), primaryArea: (["Technology","Creative","Business","Education","Domestic","Delivery"].includes(source.freelanceProfile.primaryArea) ? source.freelanceProfile.primaryArea : "Technology"), registeredDay: Math.max(1, Number(source.freelanceProfile.registeredDay)||1), reputation: Math.max(0,Math.min(100,Number(source.freelanceProfile.reputation)||0)), experience: Math.max(0,Number(source.freelanceProfile.experience)||0), completedJobs: Math.max(0,Number(source.freelanceProfile.completedJobs)||0), totalEarnings: Math.max(0,Number(source.freelanceProfile.totalEarnings)||0) } : null,
    freelanceRequests: Array.isArray(source.freelanceRequests) ? source.freelanceRequests.filter((x:any)=>x&&typeof x.id==="string"&&typeof x.title==="string"&&Number.isFinite(x.payment)&&SKILL_KEYS.includes(x.skill)) : [],
    activeFreelanceJobs: Array.isArray(source.activeFreelanceJobs) ? source.activeFreelanceJobs.filter((x:any)=>x?.request&&typeof x.request.id==="string"&&Number.isFinite(x.dueAt)).slice(0,2) : [],
    freelanceHistory: Array.isArray(source.freelanceHistory) ? source.freelanceHistory.filter((x:any)=>x?.request&&["successful","average","failed"].includes(x.outcome)&&Number.isFinite(x.payment)).slice(-100) : [],
    freelanceLastRequestDay: Math.max(0, Math.floor(Number(source.freelanceLastRequestDay)||0)),
    businesses: sanitizeBusinesses(source.businesses),
    pendingWorkplaceEvent: source.pendingWorkplaceEvent && typeof source.pendingWorkplaceEvent.id === "string" && Array.isArray(source.pendingWorkplaceEvent.choices) ? source.pendingWorkplaceEvent : null,
    newsArticles: Array.isArray(source.newsArticles) ? source.newsArticles.filter((x:any)=>x&&typeof x.id==="string"&&typeof x.headline==="string"&&typeof x.eventKey==="string").slice(0,160) : seedNewsArticles(Math.max(1,Number(source.day)||1)),
    heroes: ensurePowerWatchRoster(Array.isArray(source.heroes) && source.heroes.some((x:any)=>x&&x.id==="sentinel") ? source.heroes.filter((x:any)=>x&&typeof x.id==="string"&&typeof x.name==="string"&&Array.isArray(x.powers)) : INITIAL_HEROES.map(h=>({...h,history:[...h.history]})),Math.max(1,Number(source.day)||1)),
    heroRankings: Array.isArray(source.heroRankings) ? source.heroRankings : initialPowerWatchState(ensurePowerWatchRoster(Array.isArray(source.heroes)&&source.heroes.some((x:any)=>x&&x.id==="sentinel")?source.heroes:INITIAL_HEROES),Math.max(1,Number(source.day)||1)).heroRankings,
    villainRankings: Array.isArray(source.villainRankings) ? source.villainRankings : initialPowerWatchState(ensurePowerWatchRoster(Array.isArray(source.heroes)&&source.heroes.some((x:any)=>x&&x.id==="sentinel")?source.heroes:INITIAL_HEROES),Math.max(1,Number(source.day)||1)).villainRankings,
    lastRankingDay: Math.max(1,Math.floor(Number(source.lastRankingDay)||Number(source.day)||1)),
    rankingHistory: Array.isArray(source.rankingHistory) ? source.rankingHistory.slice(-26) : [],
    activityLog: Array.isArray(source.activityLog) ? source.activityLog.slice(-100) : [],
    lastNewsWorldHour: Math.max(0,Number(source.lastNewsWorldHour)||0),
    newsEventCount: Math.max(0,Math.floor(Number(source.newsEventCount)||0)),
    lastNewsDay: Math.max(Math.max(1,Number(source.day)||1),Math.floor(Number(source.lastNewsDay)||0)),
    jobInterview: source.jobInterview && typeof source.jobInterview.jobId === "string" ? { jobId: source.jobInterview.jobId, companyId: typeof source.jobInterview.companyId === "string" ? source.jobInterview.companyId : "harbor-diner", vacancyId: typeof source.jobInterview.vacancyId === "string" ? source.jobInterview.vacancyId : "legacy-vacancy", questionIndex: Math.max(0, Math.min(3, Math.floor(Number(source.jobInterview.questionIndex) || 0))), score: Math.max(0, Math.min(3, Math.floor(Number(source.jobInterview.score) || 0))), offerReady: !!source.jobInterview.offerReady } : null,
    dead: !!source.dead,
    deathCause: typeof source.deathCause === "string" ? source.deathCause : "",
    deathDay: Math.max(0, Number(source.deathDay) || 0),
    criticalHours: Math.max(0, Number(source.criticalHours) || 0),
    skills: migratedSkills,
    money: Math.max(0, safeNumber(source.money)),
    savings: Math.max(0, safeNumber(source.savings)),
    loan: Math.max(0, safeNumber(source.loan)),
    health: clamp(safeNumber(source.health, 95)),
    energy: clamp(safeNumber(source.energy, 100)),
    hunger: clamp(safeNumber(source.hunger, 85)),
    happiness: clamp(safeNumber(source.happiness, 70)),
    reputation: clamp(safeNumber(source.reputation)),
    fitness: Math.min(12, migratedSkills.fitness.level * 2),
    gender: typeof source.gender === "string" ? source.gender.trim().slice(0, 40) : "",
    // Saves from before ages existed were all written as "At 22".
    age: Number.isFinite(source.age) ? Math.max(18, Math.floor(source.age)) : 22,
    birthday: isValidBirthday(source.birthday) ? { monthIndex: source.birthday.monthIndex, dayOfMonth: source.birthday.dayOfMonth } : birthdayFromSeed(String(source.name || "player")),
    calendarEntries: Array.isArray(source.calendarEntries) ? source.calendarEntries.filter((e: any) => e && typeof e.id === "string" && typeof e.title === "string" && (e.recurrence === "once" || e.recurrence === "yearly")).slice(0, 200) : [],
    origin: source.origin === "home" || source.origin === "returning" || source.origin === "new" ? source.origin : source.lore?.origin || "new",
    nameDisclosure: ["full", "first", "fake", "none"].includes(source.nameDisclosure) ? source.nameDisclosure : "full",
    guideNickname: typeof source.guideNickname === "string" && source.guideNickname.trim() ? source.guideNickname.trim().slice(0, 40) : String(source.name || "Buddy").trim().split(/\s+/)[0] || "Buddy",
    looks: Math.max(0, Math.min(100, Number.isFinite(source.looks) ? source.looks : 50)),
    lastLooksMaintenanceDay: Math.max(1, Math.floor(Number(source.lastLooksMaintenanceDay) || 1)),
    pawnShopRefreshDay: Math.max(1, Math.floor(Number(source.pawnShopRefreshDay) || 1)),
    pawnShopStock: Array.isArray(source.pawnShopStock) ? source.pawnShopStock : [],
    pawnShopSoldItems: Array.isArray(source.pawnShopSoldItems) ? source.pawnShopSoldItems : [],
    loanDueDay: Number.isFinite(source.loanDueDay) && source.loanDueDay > 0 ? Math.floor(source.loanDueDay) : Math.max(1, Number(source.day) || 1) + DAYS_PER_WEEK,
    loanOverdueDays: Math.max(0, Math.floor(Number(source.loanOverdueDays) || 0)),
    rentArrears: Math.max(0, Number(source.rentArrears) || 0),
    rentMissedDays: Math.max(0, Math.floor(Number(source.rentMissedDays) || 0)),
    medicalDebt: Math.max(0, Number(source.medicalDebt) || 0),
    entertainmentUses: Math.max(0, Math.floor(Number(source.entertainmentUses) || 0)),
    ...hydrateMedical(source),
    day: Math.max(1, Math.floor(safeNumber(source.day, 1))),
    hour: ((Math.round(safeNumber(source.hour, 8) * 2) / 2) % 24 + 24) % 24,
    timeFormat: source.timeFormat === "12h" ? "12h" : "24h",
    dailyActivities: Array.isArray(source.dailyActivities) ? [...source.dailyActivities] : [],
    friends: Array.isArray(source.friends) ? source.friends : [],
    relationshipScores: { ...(source.relationshipScores || {}) },
    inventory: Array.isArray(source.inventory) ? source.inventory : [],
    pendingDelivery: source.pendingDelivery && source.pendingDelivery.item ? source.pendingDelivery : null,
    // The old tutorial used different stage names; anything written before save version 12 is treated as finished.
    tutorialStage: Number(source.saveVersion) >= 12 && ["meal", "jobber", "home", "complete"].includes(source.tutorialStage) ? source.tutorialStage : "complete",
    appearance: sanitizeAppearance(source.appearance),
    looksOffer: sanitizeAppearance(source.appearance) ? (source.looksOffer === "used" ? "used" : "none") : "open",
    looksOfferDay: sanitizeAppearance(source.appearance) ? 0 : Number.isFinite(source.looksOfferDay) && source.looksOfferDay > 0 ? Math.floor(source.looksOfferDay) : Math.max(1, Math.floor(Number(source.day) || 1)) + 1,
    housing: source.housing || { kind: source.lore?.tierIndex > 2 ? "owned" : "rented", name: source.lore?.tierIndex > 2 ? "Family apartment" : "Rented apartment" },
    location: source.location === "work" ? "downtown" : LOCATIONS.some((place) => place.id === source.location) ? source.location : "home",
    hype: sanitizeHype(source.hype),
    talk: sanitizeTalk(source.talk),
    cityEvents: sanitizeCityEvents(source.cityEvents),
    hero: sanitizeHero(source.hero),
    city: sanitizeCity(source.city),
    npcLife: sanitizeNpcLife(source.npcLife),
    bonds: sanitizeBonds(source.bonds),
    living: sanitizeLiving(source.living, source.lore?.tierIndex),
    legacy: sanitizeLegacy(source.legacy),
    heroPath: sanitizeHeroPath(source.heroPath),
    powerOrigin: sanitizeOrigin(source.powerOrigin, Number(source.heroPath?.trial) || 0, Number(source.heroPath?.trialDay) || 0),
    tech: sanitizeTech(source.tech),
    registry: sanitizeRegistry(source.registry),
    crime: sanitizeCrime(source.crime),
    pulseMemory: sanitizePulseMemory(source.pulseMemory),
    law: sanitizeLaw(source.law),
    romance: sanitizeRomance(source.romance),
    fallout: sanitizeFallout(source.fallout),
    empire: sanitizeEmpire(source.empire),
    storylines: sanitizeStorylines(source.storylines),
    karma: sanitizeKarma(source.karma),
    relationshipDecay: sanitizeDecay(source.relationshipDecay),
    pulseDating: (() => { const dating = sanitizeDating(source.pulseDating); return dating ? { ...dating, social: sanitizePulseSocial((source.pulseDating as any)?.social) } : undefined; })(),
  } as GameState;
  // Starting traits were removed; drop them from older saves (skill levels already include their bonuses).
  delete (hydrated as unknown as { talents?: unknown }).talents;
  syncHero(hydrated);
  return hydrated;
}

function createEmployment(jobId: string, lore: Lore, day: number, companyId?: string, vacancyId?: string): EmploymentRecord {
  const job = getJob(jobId, lore);
  const employers: Record<string, string> = { retail: "Hyperton Retail Group", barista: "Community Restaurant", aide: "St. Brigid Hospital", taxi: "Hyperton Transit", delivery: "Metro Courier", freelance: "Independent Clients", security: "Civic Security Services", journalist: "The City Ledger", bartender: "Neon Rose Lounge", construction: "Gantry Construction", mechanic: "Ace Auto Repair", teller: "First Meridian Bank", lab: "Helix Research Labs", developer: "Cobalt Software", musician: "Independent Events", kitchen: "Community Restaurant" };
  const companyInfo = companyId ? getCompany(companyId) : undefined;
  const employer = companyInfo?.name || job.workplace || (jobId === "family" ? lore.ownedBusiness?.name : employers[jobId]) || "Local Employer";
  const industries: Record<string, string> = { family: "Family Business" };
  const boss: WorkplacePerson = { id: `${jobId}-boss`, name: randomName(), title: "Workplace Manager", role: "boss", avatar: newNpcAvatar() };
  const colleagues: WorkplacePerson[] = ["Sales Associate", "Team Member", "Shift Lead"].map((title, i) => ({ id: `${jobId}-colleague-${i + 1}`, name: randomName(), title, role: "colleague", avatar: newNpcAvatar() }));
  const employerLabel = employer === "Local Employer" ? `${job.industry} Employer` : employer;
  return { id: `employment-${jobId}-${day}-${Math.random().toString(36).slice(2, 8)}`, jobId, companyId, vacancyId, title: job.name, employer: employerLabel, industry: job.industry || industries[jobId] || "General", specialisation: job.specialisation || job.path || job.name, startedDay: day, endedDay: null, salary: job.pay, workScore: 70, shiftsCompleted: 0, shiftsMissed: 0, promotions: 0, warnings: 0, totalEarnings: 0, experience: 0, boss, colleagues };
}

export function resignFromJob(state: GameState): GameState {
  if (!state.job || !state.employment) return state;
  return { ...state, job: "", employment: null, employmentHistory: [...(state.employmentHistory || []), { ...state.employment, endedDay: state.day }] };
}

export interface NewGameOptions {
  /** Free text from the prologue. Leave empty if the player chose not to say. */
  gender?: string;
  age?: number;
  origin?: Origin;
  nameDisclosure?: "full" | "first" | "fake" | "none";
  guideNickname?: string;
  birthday?: Birthday;
  /** Prologue choice at the emergency exit, nudges Leadtool's opinion of you. */
  leverChoice?: "help" | "plan" | "refuse";
  /** "prologue": the life begins at the restaurant after the train incident, with the tutorial running. */
  opening?: "prologue";
  /** The face the player built in the prologue. Without one, Leadtool offers a makeover later. */
  appearance?: PlayerAppearance;
}

export function newGameState(name: string, lore: Lore, options: NewGameOptions = {}): GameSnapshot {
  const mods = TIERS[lore.tierIndex].mods;
  const tier = TIERS[lore.tierIndex];
  const origin: Origin = options.origin ?? lore.origin ?? "new";
  const age = options.age === undefined ? randomStartAge() : clampStartAge(options.age);
  const ageBonus = startingAgeBonuses(age);
  const nameDisclosure = options.nameDisclosure ?? "full";
  const firstName = name.trim().split(/\s+/)[0] || "Buddy";
  const guideNickname = (options.guideNickname || (nameDisclosure === "none" ? "Buddy" : firstName)).trim().slice(0, 40);
  const leadtoolMood = 60 + (nameDisclosure === "none" ? -4 : nameDisclosure === "fake" ? -1 : 2) + (options.leverChoice === "help" ? 4 : options.leverChoice === "refuse" ? -4 : 0);
  const state: GameState = hydrate({
    saveVersion: 12,
    name,
    gender: options.gender || "",
    age,
    birthday: options.birthday ?? birthdayFromSeed(`${name}:${Math.random()}`),
    calendarEntries: [],
    origin,
    nameDisclosure,
    guideNickname,
    lore: { ...lore, origin },
    job: "",
    qualifications: [],
    pendingPromotion: null,
    pendingSalaryRaise: null,
    salaryHistory: [],
    recruitmentAttempts: [],
    parentJobOffer: null,
    vacancyFilledCounts: {},
    freelanceProfile: null,
    freelanceRequests: [],
    activeFreelanceJobs: [],
    freelanceHistory: [],
    freelanceLastRequestDay: 0,
    businesses: [],
    pendingWorkplaceEvent: null,
    newsArticles: seedNewsArticles(1),
    heroes: ensurePowerWatchRoster(INITIAL_HEROES.map(h=>({...h,history:[...h.history]})),1),
    ...initialPowerWatchState(ensurePowerWatchRoster(INITIAL_HEROES.map(h=>({...h,history:[...h.history]})),1),1),
    lastNewsWorldHour: 8,
    newsEventCount: 6,
    lastNewsDay: 1,
    jobInterview: null,
    tutorialStage: options.opening === "prologue" ? "meal" : "complete",
    appearance: options.appearance ?? null,
    money: Math.round(lore.money * ageBonus.moneyMult),
    health: clamp(95 + mods.health),
    energy: 100,
    hunger: 85,
    happiness: clamp(70 + mods.happiness),
    reputation: clamp(mods.reputation + ageBonus.reputation),
    fitness: mods.fitness,
    looks: 40 + rand(0, 50),
    lastLooksMaintenanceDay: 1,
    pawnShopRefreshDay: 1,
    pawnShopStock: generatePawnShopStock(1),
    pawnShopSoldItems: [],
    xp: 0,
    level: 1,
    skills: { ...createSkills(), fitness: { level: Math.max(0, Math.min(6, Math.floor(mods.fitness / 2))), xp: 0 } },
    // The prologue ends at the restaurant, partway through the first morning of Year 1.
    location: options.opening === "prologue" ? "restaurant" : "home",
    powers: false,
    day: 1,
    hour: options.opening === "prologue" ? 9.5 : 8,
    lastWorkSlot: "",
    labVisits: 0,
    // Only people who grew up in the city can lean on a family place. Everyone else rents.
    housing: origin === "home" && lore.tierIndex > 2 ? { kind: "owned", name: "Family apartment" } : { kind: "rented", name: "Rented apartment" },
    friends: (lore.startingFriends || []).map((f) => ({ ...f })),
    relationshipScores: { ...(lore.bonds || {}), "local:leadtool": Math.max(0, Math.min(100, leadtoolMood)) },
  });
  const entries = [
    "City alert: Sentinel is on patrol. The Wraith has not been seen today.",
    origin === "home"
      ? `You start the year with $${state.money.toLocaleString()} in Hyperton, the city you grew up in. Your ${tier.name.toLowerCase()} background shaped who you are.`
      : `You start the year with $${state.money.toLocaleString()} in Hyperton. Your ${tier.name.toLowerCase()} background shaped who you are.`,
  ];
  if (lore.ownedBusiness) entries.push(`Your family owns ${lore.ownedBusiness.name}. They can always give you a shift there.`);
  return { state, entries, newsIndex: 0 };
}

function dayRollover(s: GameState, logs: string[]) {
  const tier = TIERS[s.lore.tierIndex];
  logs.push(`${formatDate(s.day)} begins. A new day, new choices.`);
  if (s.day > 1 && isBirthday(s.birthday, s.day)) {
    s.age += 1;
    logs.push(`It's your birthday. You turn ${s.age} today.`);
  }
  // Owned homes still have utilities/essentials, but only an unpaid mortgage counts as arrears.
  const bill = housingBill(s);
  const householdBill = Math.round(bill.base * (s.city?.policy === "rent" ? 0.85 : 1) * Math.min(householdShare(s), romanceHouseholdShare(s))) + bill.mortgage;
  // Direct debit: if your wallet can't cover the bill, the bank takes the rest from savings before anything goes into arrears.
  if (s.money < householdBill && s.savings > 0) {
    const cover = Math.min(s.savings, householdBill - Math.max(0, s.money));
    s.savings -= cover;
    s.money += cover;
  }
  const paid = Math.min(Math.max(0, s.money), householdBill);
  const mortgagePaid = Math.min(paid, bill.mortgage);
  s.money -= paid;
  if (paid >= householdBill) {
    logs.push(`You paid $${householdBill} in daily household costs (${s.housing?.kind === "owned" ? (bill.mortgage ? "mortgage, utilities and essentials" : "utilities and essentials") : "rent, utilities and essentials"}).`);
    if (s.housing?.kind !== "owned" && s.rentArrears > 0) s.rentMissedDays++;
    else if (s.rentArrears <= 0) s.rentMissedDays = 0;
  } else {
    const shortfall = householdBill - paid;
    if (s.housing?.kind !== "owned") {
      s.rentArrears += shortfall;
      s.rentMissedDays++;
      logs.push(`Rent and household costs are overdue. You paid $${paid} of $${householdBill}; $${shortfall} added to arrears (total $${s.rentArrears}).`);
    } else if (bill.mortgage > mortgagePaid) {
      s.rentArrears += bill.mortgage - mortgagePaid;
      s.rentMissedDays++;
      logs.push(`You could only pay $${paid} of $${householdBill} in household costs. $${bill.mortgage - mortgagePaid} of missed mortgage goes into arrears (total $${s.rentArrears}).`);
    } else logs.push(`You could only pay $${paid} of $${householdBill} in household costs; the $${shortfall} shortfall was not treated as rent.`);
    s.happiness = clamp(s.happiness - 5);
  }
  if (s.rentArrears > 0 && s.rentMissedDays >= 3 && s.rentMissedDays % 3 === 0) {
    const fee = Math.max(1, Math.ceil(s.rentArrears * 0.02));
    s.rentArrears += fee;
    logs.push(`Your landlord adds a modest 2% late fee ($${fee}). Rent arrears: $${s.rentArrears}.`);
  }
  try { tickHousing(s, logs, paid >= householdBill, mortgagePaid); } catch { /* Housing upkeep must never break the day rollover. */ }
  if (tier.weeklyAllowance > 0 && isWeekStart(s.day) && s.day > 1) {
    s.money += tier.weeklyAllowance;
    logs.push(`Your family sends a weekly allowance of $${tier.weeklyAllowance}.`);
  }
  const earned = savingsInterest(s.savings);
  if (earned > 0) {
    s.savings += earned;
    logs.push(`Your savings earned $${earned} in interest.`);
  }
  if (s.loan > 0) {
    const owed = Math.ceil(s.loan * 0.015);
    s.loan += owed;
    logs.push(`Your loan grew by $${owed} in 1.5% daily interest. Balance: $${s.loan}.`);
    if (s.day > s.loanDueDay) {
      s.loanOverdueDays++;
      logs.push(`Your loan is overdue by ${s.loanOverdueDays} day${s.loanOverdueDays === 1 ? "" : "s"}. Make a partial repayment when you can; future borrowing may be restricted.`);
      if (s.loanOverdueDays % 3 === 0) {
        const fee = Math.max(1, Math.ceil(s.loan * 0.01));
        s.loan += fee;
        logs.push(`A 1% overdue loan fee of $${fee} was added. New balance: $${s.loan}.`);
      }
    }
  }
  s.entertainmentUses = 0;
  if (s.day - s.lastLooksMaintenanceDay >= 6) {
    const intervals = Math.floor((s.day - s.lastLooksMaintenanceDay) / 6);
    s.looks = clamp(s.looks * Math.pow(0.9, intervals));
    s.lastLooksMaintenanceDay += intervals * 6;
    logs.push(`After ${intervals * 6} days without grooming or appearance care, your Looks decreased slightly to ${Math.round(s.looks)}/100.`);
  }
  if (s.day >= s.pawnShopRefreshDay + DAYS_PER_WEEK) {
    s.pawnShopStock = generatePawnShopStock(s.day, s.pawnShopSoldItems || []);
    s.pawnShopRefreshDay = s.day;
    logs.push("The Pawn Shop has refreshed its stock. New oddities and changing prices are on display.");
  }
  refreshFreelanceRequests(s, logs);
  try { tickIdentity(s, logs); } catch { /* Suspicion is flavour: never break the day rollover. */ }
  try { tickCityLife(s, logs); } catch { /* Weather and arcs are flavour: never break the day rollover. */ }
  try { tickNpcLives(s, logs); tickMystery(s); } catch { /* NPC lives are flavour: never break the day rollover. */ }
  try { tickBonds(s, logs); } catch { /* Relationship upkeep must never break the day rollover. */ }
  try { tickOrigins(s, logs); } catch { /* Origin chances are optional. */ }
  try { tickGear(s, logs); } catch { /* Gear upkeep is optional. */ }
  try { tickCrime(s, logs); } catch { /* Crime upkeep is optional. */ }
  try { tickLaw(s, logs); } catch { /* The law must never break the day rollover. */ }
  try { tickRomance(s, logs); } catch { /* Love life upkeep must never break the day rollover. */ }
  try { tickConsequences(s, logs); } catch { /* Consequences must never break the day rollover. */ }
  try { checkAchievements(s, logs); } catch { /* Achievements are a bonus. */ }
  if (s.businesses?.length) {
    const trading = tickBusinesses(s.businesses, s.day - 1, s.skills.business?.level || 0);
    s.businesses = trading.businesses;
    logs.push(...trading.logs);
    if (trading.profit > 0) gainSkill(s, "business", 1);
  }
  try { tickEmpire(s, logs, () => netWorth(s)); } catch { /* Investments must never break the day rollover. */ }
  try { tickKarma(s, logs); } catch { /* Repercussions must never break the day rollover. */ }
  try { tickStorylines(s, logs); } catch { /* Storylines must never break the day rollover. */ }
}

/** The single clock entry point. Each elapsed hour applies needs once, then any midnight events. */
export function advanceTime(s: GameState, durationHours: number, logs: string[] = []): GameState {
  const startingTotalHours = totalHours(s);
  // The simulation clock only advances in half-hour units. Never round an
  // arbitrary short duration up and accidentally charge a full half-hour.
  const steps = Math.floor(Math.max(0, Number.isFinite(durationHours) ? durationHours : 0) * 2 + 1e-9);
  for (let i = 0; i < steps; i++) {
    if (s.dead) break;
    const before = { hunger: s.hunger, energy: s.energy, health: s.health };
    s.hour += 0.5;
    if (s.pendingDelivery && totalHours(s) >= s.pendingDelivery.dueAt && s.location === "home") {
      s.inventory = [...s.inventory, { ...s.pendingDelivery.item, id: `${s.pendingDelivery.item.id}-${totalHours(s)}-${s.inventory.length}` }];
      logs.push(`Your food delivery arrives at the apartment: ${s.pendingDelivery.item.name}. It's now in your inventory.`);
      s.pendingDelivery = null;
    }
    s.hunger = clamp(s.hunger - 1);
    s.energy = clamp(s.energy - 0.5 * ageEnergyMultiplier(s.age));
    if (s.hour % 1 === 0 && s.hunger <= 10) {
      s.health = clamp(s.health - 1);
      s.happiness = clamp(s.happiness - 1);
    }
    if (s.hour % 1 === 0 && s.energy <= 10) s.happiness = clamp(s.happiness - 1);
    if (s.hour % 1 === 0) tickMedical(s, logs);
    // Critical health is survivable for a short emergency window, but not indefinitely.
    if (s.health <= 10 && s.hospitalUntil === 0) {
      if (s.hour % 1 === 0) s.criticalHours = (s.criticalHours || 0) + 1;
      if (s.health <= 0 || s.criticalHours >= 12) {
        s.dead = true;
        s.deathCause = s.conditions.some((c) => c.severity >= 2) ? "untreated illness and critical health" : "critical health failure";
        s.deathDay = s.day;
        s.health = 0;
        const body = `${s.name} died on ${formatDate(s.day)} after ${s.criticalHours} consecutive hours in a life-threatening condition (${s.deathCause}). This life has ended.`;
        logs.push(body);
        pushNotice(s, { kind: "critical", tone: "danger", title: "Your life has ended", body: `${body} You can start a new life, but this character cannot be revived.` });
        break;
      }
    } else if (s.health > 20 || s.hospitalUntil > 0) s.criticalHours = 0;
    if (s.dead) break;
    const emergency = s.hospitalUntil === 0 && s.health > 10 ? criticalEmergencies(s)[0] : undefined;
    if (emergency) {
      admit(s, logs, `Your ${conditionDef(emergency.id)?.name || "illness"} has reached a critical stage.`);
      const emergencyCost = stabilise(s, emergency, s.hospitalUntil);
      const paidEmergency = Math.min(s.money, emergencyCost);
      s.money -= paidEmergency;
      s.medicalDebt += emergencyCost - paidEmergency;
      pushNotice(s, { kind: "emergency", tone: "danger", title: "Emergency medical care", body: `Doctors stabilized your critical condition. Emergency treatment cost $${emergencyCost}; $${emergencyCost - paidEmergency} was added to medical debt. You are being kept under observation.` });
    }
    if (s.hour % 1 === 0 && s.location === "hospital" && s.hospitalUntil > 0 && totalHours(s) <= s.hospitalUntil) {
      const bill = 5;
      const paidNow = Math.min(s.money, bill);
      s.money -= paidNow;
      s.medicalDebt += bill - paidNow;
      if (i === 0 || paidNow < bill) logs.push(paidNow < bill ? `Hospital care costs $${bill} per hour. $${bill - paidNow} was added to medical debt (total $${s.medicalDebt}).` : `Hospital stay charge: $${bill} for this hour.`);
    }
    // Warn once when a need first drops into the danger zone, so the consequences are understandable.
    if (before.hunger > 10 && s.hunger <= 10) logs.push("You're starving. Your health and mood will keep dropping until you eat.");
    if (before.energy > 10 && s.energy <= 10) logs.push("You're exhausted. Your mood is suffering, and you will black out at zero energy away from home.");
    if (before.health > 25 && s.health <= 25) logs.push("Your health is critical. Eat, rest, or buy medicine before you collapse.");
    if (s.hour >= 24) {
      s.hour = 0;
      s.day++;
      s.dailyActivities = [];
      s.happiness = clamp(s.happiness - 2);
      dayRollover(s, logs);
      generateDailyNews(s);
      try { syncPlayerRecord(s); } catch { /* The persona record is flavour. */ }
      calculateWeeklyPowerWatch(s);
      try { tickHeroStory(s, logs); } catch { /* Story beats must never break the day rollover. */ }
    }
  }
  if (!s.dead) {
    try { logs.push(...tickPower(s, steps / 2)); } catch { /* A power glitch must never break the clock. */ }
  }
  tickNewsWorld(s);
  // Hype: deliver delayed replies, news texts and check-ins now that the clock has moved. Costs the player nothing.
  try { tickHype(s); } catch { /* Hype is a side feature: a messaging problem must never break the game clock. */ }
  try { tickCalls(s); } catch { /* Same for phone calls. */ }
  // Hospital stays use absolute game hours, so long activities can finish the stay too.
  if (s.hospitalUntil > 0 && startingTotalHours < s.hospitalUntil && totalHours(s) >= s.hospitalUntil) {
    logs.push("The doctors say you're cleared for discharge.");
  }
  return s;
}

function admit(s: GameState, logs: string[], reason: string) {
  const stay = rand(12, 30);
  const bill = 60 + s.lore.tierIndex * 30;
  const paid = Math.min(s.money, bill);
  s.money -= paid;
  s.medicalDebt += bill - paid;
  s.location = "hospital";
  s.hospitalUntil = totalHours(s) + stay;
  s.health = Math.max(s.health, 30);
  logs.push(`${reason} You wake up in the hospital. The doctors want to keep you for about ${stay} hours. Treatment: $${bill}; paid $${paid}; unpaid medical balance $${s.medicalDebt}. Hospital stay costs $5 per hour.`);
}

function collapseCheck(s: GameState, logs: string[]) {
  if (s.health <= 10 && s.hospitalUntil === 0) admit(s, logs, "You collapse from exhaustion and injury.");
}

/**
 * Zero energy anywhere you can't rest (everywhere except the apartment, or a hospital bed)
 * means you black out and wake up at home hours later. Returns true when that happened.
 */
function faintCheck(s: GameState, logs: string[]): boolean {
  if (s.energy > 0 || s.hospitalUntil > 0) return false;
  const now = totalHours(s);
  s.passOuts = (s.passOuts || []).filter((t) => now - t <= MEDICAL_CONFIG.passOut.repeatWindowHours);
  if (s.passOuts.length >= MEDICAL_CONFIG.passOut.repeatLimit) {
    admit(s, logs, "Repeated exhaustion leaves you unable to recover safely.");
    pushNotice(s, { kind: "passout", tone: "danger", title: "Emergency exhaustion", body: "You've collapsed repeatedly. The hospital is treating you; the admission and care costs are recorded in your medical balance." });
    return true;
  }
  s.passOuts.push(now);
  const away = s.location !== "home";
  const kidnapped = away && Math.random() < MEDICAL_CONFIG.passOut.kidnapChanceAway;
  const duration = kidnapped ? rand(MEDICAL_CONFIG.kidnap.minDays * 24, MEDICAL_CONFIG.kidnap.maxDays * 24) : rand(MEDICAL_CONFIG.passOut.minHours, MEDICAL_CONFIG.passOut.maxHours);
  const cashBefore = s.money;
  let loss = cashBefore > 0 ? 1 : 0;
  s.money -= loss;
  if (Math.random() < (away ? MEDICAL_CONFIG.passOut.robberyChanceAway : MEDICAL_CONFIG.passOut.robberyChanceHome) && cashBefore > 0) {
    const largerLoss = Math.random() >= MEDICAL_CONFIG.passOut.lossAllRoll ? cashBefore : Math.min(cashBefore, Math.max(1, Math.ceil(cashBefore * Math.pow(Math.random(), 3) * 0.5)));
    s.money += loss;
    loss = largerLoss;
    s.money -= loss;
  }
  logs.push(kidnapped ? "You black out from exhaustion. Someone drags you away before you can wake." : `Your energy hits zero at ${placeName(s.location)} and you pass out from exhaustion.`);
  advanceTime(s, duration, logs);
  if (s.dead) return true;
  if (kidnapped) {
    const extraLoss = s.money > 0 ? (Math.random() < MEDICAL_CONFIG.kidnap.takeAllRoll ? s.money : Math.ceil(s.money * (MEDICAL_CONFIG.kidnap.minTake + Math.random() * (1 - MEDICAL_CONFIG.kidnap.minTake)))) : 0;
    s.money = Math.max(0, s.money - extraLoss);
    s.health = clamp(Math.max(MEDICAL_CONFIG.kidnap.minHealth, s.health - MEDICAL_CONFIG.kidnap.healthLoss));
    s.hunger = Math.min(s.hunger, MEDICAL_CONFIG.kidnap.hungerAfter);
    s.energy = MEDICAL_CONFIG.kidnap.energyAfter;
    s.happiness = clamp(s.happiness - MEDICAL_CONFIG.kidnap.happinessLoss);
    // Kidnapping ends the unconscious interval; do not leave an auto-admission flag
    // attached to a character who has been abandoned elsewhere.
    s.hospitalUntil = 0;
    s.location = "downtown";
    const body = `You wake up days later after being kidnapped and abandoned downtown. You lost $${loss + extraLoss}, your health and needs have suffered, but you survived. Find food, rest, and seek medical care if you can.`;
    logs.push(body);
    pushNotice(s, { kind: "kidnap", tone: "danger", title: "Kidnapped while unconscious!", body });
  } else {
    s.energy = Math.max(s.energy, Math.min(45, duration * MEDICAL_CONFIG.passOut.wakeEnergyPerHour));
    const moodLoss = away ? MEDICAL_CONFIG.passOut.happinessPenaltyAway : MEDICAL_CONFIG.passOut.happinessPenaltyHome;
    s.happiness = clamp(s.happiness - moodLoss);
    const body = `You wake up after ${duration} hours. You lost $${loss}, happiness -${moodLoss}, and energy is now ${Math.round(s.energy)}. Fainting does not provide transport home.`;
    logs.push(body);
    pushNotice(s, { kind: "passout", tone: "warning", title: "You passed out from exhaustion", body });
  }
  return true;
}

function levelUp(s: GameState): string {
  if (s.xp >= 30) {
    s.xp -= 30;
    s.level++;
    return " Level up! Your life experience is growing.";
  }
  return "";
}

function gainSkill(s: GameState, skill: SkillKey, amount: number): string {
  const adjusted = Math.max(1, Math.round(amount * ageXpMultiplier(s.age)));
  const result = awardSkillXp(s.skills, skill, adjusted);
  s.skills = result.skills;
  if (skill === "fitness") s.fitness = Math.min(12, s.skills.fitness.level * 2);
  const info = SKILL_INFO[skill];
  return ` ${info.name} +${adjusted} XP.${result.levelsGained ? ` ${info.name} reached level ${s.skills[skill].level}!` : ""}`;
}

export function travelTo(prev: GameState, id: string): StepResult {
  if (prev.dead) return { state: prev, newsIndex: -1, logs: ["This life has ended. Start a new life to continue playing."] };
  const s: GameState = { ...prev, conditions: prev.conditions.map((c) => ({ ...c, remediesTried: [...c.remediesTried] })), medicalHistory: [...prev.medicalHistory], exposure: { ...prev.exposure }, passOuts: [...prev.passOuts], notices: [...prev.notices] };
  const logs: string[] = [];
  const place = LOCATIONS.find((p) => p.id === id) || LOCATIONS[0];
  if (s.energy <= 0 && prev.hospitalUntil === 0) {
    faintCheck(s, logs);
    return { state: s, newsIndex: -1, logs };
  }
  if (prev.hospitalUntil > 0) {
    return { state: s, newsIndex: -1, logs: ["The doctors won't let you leave yet."] };
  }
  const locked = travelLock(s);
  if (locked && id !== s.location) return { state: s, newsIndex: -1, logs: [locked] };
  const access = placeAccess(s, id);
  if (!access.ok && id !== s.location) return { state: s, newsIndex: -1, logs: [`${placeDisplayName(s, id, place.name)}: ${access.reason ?? "you can't go there"}.`] };
  if (id !== s.location && !isLocationOpen(id, (s.hour + 1) % 24)) {
    return { state: s, newsIndex: -1, logs: [`${place.name} is closed at your expected arrival time. Check its opening hours and try later.`] };
  }
  if (id === s.location) {
    return { state: s, newsIndex: -1, logs: [`You head back inside ${place.name}.`] };
  }
  // Away from home you can always try to stagger back; only the apartment's own doorstep needs a rest first.
  if (s.energy < 2 && s.location === "home") return { state: s, newsIndex: -1, logs: ["You're too exhausted to head out. Rest or sleep first."] };
  s.location = place.id;
  const trip = travelHours(s);
  s.energy = clamp(s.energy - (trip.powered ? 1 : 3));
  if (trip.powered) usePower(s, 5, true);
  advanceTime(s, trip.hours, logs);
  if (s.location === "home" && s.pendingDelivery && totalHours(s) >= s.pendingDelivery.dueAt) {
    s.inventory = [...s.inventory, { ...s.pendingDelivery.item, id: `${s.pendingDelivery.item.id}-${totalHours(s)}-${s.inventory.length}` }];
    logs.push(`Your food delivery arrives at the apartment: ${s.pendingDelivery.item.name}. It's now in your inventory.`);
    s.pendingDelivery = null;
  }
  logs.unshift(trip.powered ? `You ${s.hero?.power === "flight" ? "fly" : s.hero?.power === "speed" ? "blur" : s.hero?.power === "volt" ? "ride the power lines" : s.hero?.power === "teleport" ? "blink" : s.hero?.power === "phase" ? "walk straight through the buildings" : s.hero?.power === "weather" ? "ride the wind" : s.hero?.power === "gravity" ? "fall sideways" : s.hero?.power === "pyro" ? "rocket" : s.hero?.power === "cryo" ? "slide on your own ice" : "leap"} across the city to ${place.name}${trip.hours === 0 ? " in no time at all" : ""}. ${place.desc}` : `You travel to ${place.name}. ${place.desc}`);
  let event = cityEventFor(s, "arrive");
  if (faintCheck(s, logs)) event = undefined;
  return { state: s, newsIndex: -1, logs, event };
}

function meetPerson(s: GameState): string {
  const place = placeName(s.location);
  const socialEffect = socialMultiplier(s);
  const meetNew = s.friends.length === 0 || (s.friends.length < 12 && Math.random() < 0.6);
  if (meetNew) {
    const existingNames = new Set(s.friends.map((friend) => friend.name.trim().toLocaleLowerCase()));
    let name = randomName();
    // Full names plus a uniqueness check prevent duplicate contacts, including
    // when the random generator happens to produce a name already in the list.
    for (let attempt = 0; attempt < 30 && existingNames.has(name.toLocaleLowerCase()); attempt++) name = randomName();
    if (existingNames.has(name.toLocaleLowerCase())) {
      const base = name;
      let suffix = 2;
      while (existingNames.has(`${base} ${suffix}`.toLocaleLowerCase())) suffix++;
      name = `${base} ${suffix}`;
    }
    const person: Friend = { name, trait: pick(CIVILIANS), bond: 1, metAt: place, avatar: newNpcAvatar() };
    s.friends = [...s.friends, person];
    s.happiness = clamp(s.happiness + Math.floor(8 * happinessMultiplier(s)));
    s.reputation = clamp(s.reputation + 1);
    s.xp += 3;
      return `You meet ${person.name}, ${person.trait}, at ${place}. You swap numbers.`;
  }
  const idx = rand(0, s.friends.length - 1);
  const f = { ...s.friends[idx], bond: s.friends[idx].bond + 1 };
  s.friends = s.friends.map((x, i) => (i === idx ? f : x));
  s.happiness = clamp(s.happiness + Math.floor(10 * happinessMultiplier(s)));
  s.reputation = clamp(s.reputation + 1);
  s.xp += 3;
  let msg = `You hang out with ${f.name} (${f.trait}). Your bond grows.`;
  if (f.bond === 3 || f.bond === 6) {
    s.money += 40;
    msg += ` ${f.name} insists on slipping you $40.`;
  }
  if (socialEffect < 1) msg += " Your low mood made it harder to connect.";
  boostSocialRecovery(s);
  return msg;
}

function scam(s: GameState, id: string): string {
  const r = Math.random();
  switch (id) {
    case "pills":
      if (r < 0.55) return "The pills are chalk. You feel nothing except regret.";
      if (r < 0.85) {
        s.energy = clamp(s.energy + 10);
        s.health = clamp(s.health - 5);
        return "A jittery rush, then a headache. Energy +10, health -5.";
      }
      s.energy = clamp(s.energy + 40);
      return "Whoa, they actually work. Energy +40. Probably luck.";
    case "cape":
      s.happiness = clamp(s.happiness + 6);
      s.reputation = clamp(s.reputation + 1);
      return "It's clearly a bedsheet with a clasp. You feel fantastic anyway.";
    case "serum":
      if (!s.powers && r < BALANCE.origins.serumAwakenChance) {
        awaken(s, "serum");
        return "It tastes like cough syrup... then your veins light up. A rare superpower awakens! Against all odds, it was real.";
      }
      s.health = clamp(s.health - 10);
      return "Tastes like cough syrup. The \"serum\" does nothing, and your stomach disagrees. Health -10.";
    case "watch":
      s.happiness = clamp(s.happiness + 4);
      if (r < 0.3) {
        s.reputation = clamp(s.reputation - 2);
        return "A passerby points out your watch is fake. Reputation -2.";
      }
      return "It looks great from a distance. Happiness +4.";
    case "scratch":
      if (r < 0.01) {
        s.money += 500;
        return "You scratch off three gold coins. You win $500! Wow.";
      }
      if (r < 0.09) {
        s.money += 50;
        return "A small win! You scratch off $50.";
      }
      return "Not a winner. The card was mostly silver dust.";
    default:
      s.happiness = clamp(s.happiness - 8);
      return "The course is a PDF of motivational quotes. Happiness -8.";
  }
}

/**
 * Energy an action takes on top of the natural drain while time passes. Only real physical or mental effort
 * costs energy. Eating, resting, waiting, talking, shopping, paperwork and decisions are free: they must
 * never leave a tired player unable to eat or answer a job offer.
 */
const ACTION_ENERGY: Record<string, number> = {
  // effort
  gig: 10, exercise: 10, investigate: 8, freelance: 3, chat: 3, tour: 3, learncoding: 3, course: 1, lesson: 1,
  perform: 1, project: 1, cook: 1,
  // free
  rest: 0, sleep: 0, relax: 0, youtube: 0, wait: 0, clock: 0, news: 0, item: 0, delivery: 0, restaurant: 0, buy: 0,
  bank: 0, mobilebank: 0, hospital: 0, career: 0, work: 0, workevent: 0, talk: 0, call: 0, social: 0,
  advice: 0, groom: 0, jobber: 0, promotion: 0, raise: 0, parentjob: 0, leadtool: 0, romance: 0, empire: 0, arc: 0,
};
export function actionEnergyCost(type: string, detail = ""): number {
  if (type === "practice") return detail === "fighting" ? 8 : 3;
  if (type === "social") return detail === "help" || detail === "practice" ? 2 : 0;
  return ACTION_ENERGY[type] ?? 1;
}

export function performAction(prev: GameState, newsIndexPrev: number, actionId: string): StepResult {
  if (prev.dead) return { state: prev, newsIndex: newsIndexPrev, logs: ["This life has ended. Start a new life to continue playing."] };
  const s: GameState = { ...prev, dailyActivities: [...prev.dailyActivities], inventory: [...prev.inventory], friends: [...prev.friends], conditions: prev.conditions.map((c) => ({ ...c, remediesTried: [...c.remediesTried] })), medicalHistory: [...prev.medicalHistory], exposure: { ...prev.exposure }, passOuts: [...prev.passOuts], notices: [...prev.notices] };
  const logs: string[] = [];
  const scoreBefore = { ...prev.relationshipScores };
  let newsIndex = newsIndexPrev;
  let message = "";
  let failed = false;
  let hours = 1;
  let event: GameEvent | undefined;
  let quiet = false;
  const [type, a, b, c] = actionId.split(":");
  const dailyKey = type === "practice" && a === "fighting" ? "practice:fighting" : type;
  const fail = (m: string) => {
    message = m;
    failed = true;
    hours = 0;
  };

  const dailyOnly = ["work", "exercise", "tour", "investigate", "gig", "practice:fighting"];
  // A save already at zero energy must recover before any activity can execute.
  // A pending workplace decision is a full-screen prompt that costs no time, so it must always be answerable: closed
  // buildings, hospital stays and blackouts can never be allowed to leave it stuck on screen.
  const answeringWorkplace = type === "workevent";
  if (s.energy <= 0 && s.hospitalUntil === 0 && !answeringWorkplace) {
    faintCheck(s, logs);
    return { state: s, newsIndex, logs };
  }
  if (dailyOnly.includes(dailyKey) && s.dailyActivities.includes(dailyKey)) {
    return { state: s, newsIndex, logs: [`You've already done this activity today. Come back tomorrow.`] };
  }
  const baseEnergyCost = actionEnergyCost(type, a);
  const energyCost = Math.round(Math.ceil(baseEnergyCost * energyMultiplier(s)) * ageEnergyMultiplier(s.age));
  if (type !== "sleep" && s.energy < energyCost) {
    return { state: s, newsIndex, logs: [`This activity needs ${energyCost} energy, but you only have ${Math.floor(s.energy)}. Rest, sleep, or eat something to recover.`] };
  }

  const powerMenu = (type === "power" && a !== "train") || (type === "identity" && a !== "suit") || (type === "patrol" && a === "end") || type === "story" || type === "arc";
  if (s.hospitalUntil > 0 && type !== "hospital" && type !== "call" && !powerMenu && !answeringWorkplace) {
    return { state: s, newsIndex, logs: ["You are still being treated. Rest and wait for the doctors."] };
  }
  const treatedInCustody = s.hospitalUntil > 0 || s.location === "hospital";
  if (inCustody(s) && !["law", "sleep", "wait", "clock", "call", "talk", "item", "story", "arc", "path", "workevent", "mobilebank"].includes(type) && !(treatedInCustody && type === "hospital") && !powerMenu) {
    return { state: s, newsIndex, logs: [travelLock(s) ?? "Not from in here."] };
  }
  // Decisions made on the phone or in a menu never depend on the building you happen to be standing in.
  const menuDecision = ["raise", "promotion", "bonds", "romance", "empire", "career", "identity", "story", "arc"].includes(type) || (type === "origin" && a === "offer") || (type === "social" && a === "talk" && b === "family");
  if (!menuDecision && type !== "mobilebank" && type !== "call" && type !== "patrol" && type !== "path" && type !== "law" && !(type === "crime" && a === "org" && b === "role") && !powerMenu && !answeringWorkplace && !["home", "hospital", "police", "prison", "govlab", "orghq"].includes(s.location) && !isLocationOpen(s.location, s.hour)) {
    return { state: s, newsIndex, logs: [`${placeName(s.location)} is closed right now. Check the posted opening hours and return when it opens.`] };
  }

  switch (type) {
    case "workevent": {
      const pending = s.pendingWorkplaceEvent;
      const selected = Number(a);
      if (pending && !s.employment) { s.pendingWorkplaceEvent = null; fail("That workplace situation is no longer relevant."); }
      else if (!pending || !Number.isInteger(selected) || selected < 0 || selected >= pending.choices.length || !s.employment) fail("There is no active workplace decision to resolve.");
      else {
        const choice = pending.choices[selected];
        const record = s.employment;
        const person = pending.kind === "boss" ? record.boss : pending.kind === "coworker" ? record.colleagues[0] : undefined;
        const relationshipKey = person ? `workplace:${record.id}:${person.id}` : "";
        if (choice.workScore) s.employment = { ...s.employment!, workScore: Math.max(0, Math.min(100, s.employment!.workScore + choice.workScore)) };
        if (choice.warnings) s.employment = { ...s.employment!, warnings: Math.max(0, s.employment!.warnings + choice.warnings) };
        if (choice.money) s.money = Math.max(0, s.money + choice.money);
        if (choice.reputation) s.reputation = clamp(s.reputation + choice.reputation);
        if (relationshipKey && choice.relationship) s.relationshipScores = { ...s.relationshipScores, [relationshipKey]: Math.max(0, Math.min(100, (s.relationshipScores[relationshipKey] ?? 50) + choice.relationship)) };
        message = choice.result;
        const fired = !!choice.fireChance && Math.random() < choice.fireChance;
        if (fired) {
          const ended = { ...s.employment!, endedDay: s.day };
          s.employmentHistory = [...(s.employmentHistory || []), ended];
          s.employment = null; s.job = "";
          message += ` ${record.boss.name} informs you that your employment at ${record.employer} is terminated. Your work record has been saved.`;
        } else if (choice.warnings) message += ` You now have ${s.employment!.warnings} workplace warning${s.employment!.warnings === 1 ? "" : "s"}.`;
        s.pendingWorkplaceEvent = null;
        hours = 0;
      }
      break;
    }
    case "delivery": {
      if (a !== "order") { fail("Choose a meal to order."); break; }
      const meal = DELIVERY_MEALS.find((item) => item.id === b);
      const total = meal ? meal.price + 8 : 0;
      if (s.pendingDelivery) fail("You already have a delivery on the way.");
      else if (!meal) fail("That meal is unavailable.");
      else if (s.money < total) fail(`You need $${total} for the meal and delivery fee.`);
      else {
        s.money -= total;
        s.pendingDelivery = { item: { ...meal, price: total }, dueAt: totalHours(s) + 1 };
        hours = 0;
        message = `Order confirmed: ${meal.name}. $${meal.price} plus $8 delivery fee charged once. Estimated arrival: about 1 in-game hour.`;
      }
      break;
    }
    case "restaurant": {
      if (s.location !== "restaurant") fail("Visit the restaurant to order from its menu.");
      else {
        const meal = RESTAURANT_MEALS.find((item) => item.id === a);
        if (!meal) fail("That meal isn't on today's menu.");
        else if (s.money < meal.price) fail(`You need $${meal.price} for ${meal.name}.`);
        else {
          s.money -= meal.price;
          s.inventory = [...s.inventory, { ...meal, id: `${meal.id}-${totalHours(s)}-${s.inventory.length}` }];
          hours = 0;
          message = `You buy ${meal.name} for $${meal.price}. It's in your inventory and ready to eat.`;
        }
      }
      break;
    }
    case "clock":
      s.timeFormat = a === "12h" ? "12h" : "24h";
      hours = 0;
      message = `Clock display changed to ${s.timeFormat === "12h" ? "12-hour" : "24-hour"} time.`;
      break;
    case "wait":
      hours = 0.5;
      message = "You take half an hour to yourself. Time and your needs move forward by 30 minutes.";
      break;
    case "course": {
      const course = getCareerCourse(a);
      if (!course) fail("That course is not available.");
      else if (s.location !== course.venue) fail(`Study at ${placeName(course.venue)} to enrol in ${course.name}.`);
      else if (s.qualifications.includes(course.qualificationId)) fail("You already hold this qualification.");
      else {
        const missing = courseEligibility(course, s.skills, s.qualifications);
        if (missing.length) fail(`You do not meet the course entry requirements: ${missing.join(", ")}.`);
        else if (s.money < course.cost) fail(`${course.name} costs $${course.cost}. You cannot afford the course yet.`);
        else {
          s.money -= course.cost;
          s.qualifications = [...s.qualifications, course.qualificationId];
          if (s.employment && s.employment.industry === course.industry) s.employment = {...s.employment,experience:s.employment.experience+5};
          for (const [skill, levels] of Object.entries(course.skillAwards || {})) {
            const amount = (levels || 0) * 20;
            if (amount > 0) message += gainSkill(s, skill as SkillKey, amount);
          }
          hours = course.durationHours;
          message = `You complete ${course.name} at ${course.institution} and earn the ${course.category.toLowerCase()} credential.${message}`;
          pushNotice(s, {kind:"report",tone:"good",title:"Qualification earned",body:`You earned ${course.name}. It is now recorded in your career qualifications.`});
        }
      }
      break;
    }
    case "promotion": {
      if (!s.pendingPromotion || !s.employment) fail("There is no promotion offer waiting for you.");
      else if (a === "decline") { s.pendingPromotion = null; hours = 0; message = "You decline the promotion and remain in your current position."; }
      else if (a === "accept") {
        const offer = s.pendingPromotion;
        const nextJob = getJobs(s.lore).find(job=>job.id===offer.jobId);
        if (!nextJob) fail("That position is no longer available.");
        else {
          const oldTitle = s.employment.title;
          s.job = nextJob.id;
          s.employment = {...s.employment,jobId:nextJob.id,title:nextJob.name,salary:offer.salary,promotions:s.employment.promotions+1,experience:s.employment.experience+5,specialisation:nextJob.specialisation||nextJob.path};
          s.salaryHistory = [...(s.salaryHistory||[]),{day:s.day,amount:offer.salary,reason:`Promotion to ${nextJob.name}`}];
          s.pendingPromotion = null;
          hours = 0;
          message = `You accept the internal promotion from ${oldTitle} to ${nextJob.name} at ${s.employment.employer}. Your company and employment record remain the same; daily pay is now $${offer.salary} per completed shift.`;
          pushNotice(s,{kind:"report",tone:"good",title:"Promotion accepted",body:message});
        }
      } else fail("Choose whether to accept or decline the promotion.");
      break;
    }
    case "raise": {
      if (!s.employment) fail("You need a current job before discussing a salary raise.");
      else if (a === "request") {
        const company=getCompany(s.employment.companyId||"");
        // Pay bands: a raise can take you to 1.6x the role's base pay; beyond that you need a promotion. One raise a month.
        const bandBase=getJob(s.job,s.lore).pay; const bandCap=Math.round(bandBase*1.6); const current=s.employment.salary??bandBase;
        const lastRaise=[...(s.salaryHistory||[])].reverse().find(x=>x.reason==="Salary raise");
        if (s.pendingSalaryRaise) fail("You already have a salary adjustment waiting for your response.");
        else if (current>=bandCap) fail(`You're at the top of the pay band for ${s.employment.title} ($${bandCap} a shift). The next step is a promotion.`);
        else if (lastRaise && s.day-lastRaise.day<DAYS_PER_MONTH) fail(`You had a raise ${s.day-lastRaise.day} day${s.day-lastRaise.day===1?"":"s"} ago. Management reviews pay once a month.`);
        else if (s.day-s.employment.startedDay+1<8 || s.employment.shiftsCompleted<8 || s.employment.workScore<80) fail("Build at least eight days of service, eight completed shifts and a work score of 80 before requesting a raise.");
        else if (!company || company.financialStability<55) fail("Your employer's finances are too uncertain to consider a raise right now.");
        else if (Math.random() > Math.min(0.8,0.25+s.employment.workScore/200+((s.relationshipScores[`workplace:${s.employment.id}:${s.employment.boss.id}`]??50)-50)/200)) fail("Management appreciates your request but declines a raise for now. Keep building your record and try again later.");
        else { const amount=Math.min(bandCap,Math.max(current+1,Math.floor(current*1.08))); s.pendingSalaryRaise={amount,offeredDay:s.day}; hours=0; message=`Management offers to raise your pay to $${amount} per completed shift. Review the offer in your Career menu.`; }
      } else if (a === "decline") { s.pendingSalaryRaise=null; hours=0; message="You decline the salary adjustment."; }
      else if (a === "accept" && s.pendingSalaryRaise) {
        const amount=s.pendingSalaryRaise.amount;
        s.employment={...s.employment,salary:amount};
        s.salaryHistory=[...(s.salaryHistory||[]),{day:s.day,amount,reason:"Salary raise"}];
        s.pendingSalaryRaise=null; hours=0;
        message=`You accept the salary adjustment. You now earn $${amount} per completed shift.`;
        pushNotice(s,{kind:"report",tone:"good",title:"Salary increased",body:message});
      } else fail("There is no salary adjustment to accept.");
      break;
    }
    case "career": {
      fail("Direct career changes are disabled. Visit Jobber's Office and apply for an open company vacancy to complete the recruitment process.");
      break;
    }
    case "jobber": {
      if (s.location !== "jobber") fail("Visit Jobber's Office to discuss employment.");
      else if (a === "firstjob") fail("Jobber no longer hires directly. Choose an open company vacancy and complete its interview.");
      else if (a === "apply") {
        const companyId = b;
        const target = getVacancy(c || "");
        const validTarget = target?.companyId === companyId ? target : undefined;
        const chosen = validTarget && getJobs(s.lore).find(j=>j.id===validTarget.jobId);
        const companyInfo = getCompany(companyId);
        const careerExperience = (s.employment?.experience || 0) + (s.employmentHistory || []).reduce((sum, record) => sum + (record.experience || 0), 0);
        const lock = chosen && jobLock(chosen,{lore:s.lore,reputation:s.reputation,fitness:s.fitness,skills:s.skills,qualifications:s.qualifications,experience:careerExperience});
        const attempts = (s.recruitmentAttempts || []).filter(x=>x.day===s.day);
        if (!chosen || !companyInfo || !validTarget) fail("That vacancy is no longer available.");
        else if (lock) fail(`You aren't qualified for ${chosen.name}: ${lock}.`);
        else if (s.job===chosen.id) fail(`You're already a ${chosen.name}.`);
        else if (s.job && s.employment && s.day - s.employment.startedDay < 3) fail("You must complete at least three days at your current workplace before changing jobs.");
        else if (attempts.length >= 5) fail("You've reached today's limit of five interviews. Try again tomorrow.");
        else if (attempts.some(x=>x.companyId===companyId && x.jobId===chosen.id)) fail("You've already interviewed for this role at this company today.");
        else if ((s.vacancyFilledCounts?.[validTarget.id] || 0) >= validTarget.openings) fail("That vacancy has already been filled.");
        else {
          s.jobInterview={jobId:chosen.id,companyId,vacancyId:validTarget.id,questionIndex:0,score:0,offerReady:false};
          hours=0; message=`Your application for ${chosen.name} at ${companyInfo.name} is accepted for interview. Three basic questions, no timer.`;
        }
      }
      else if (a === "answer") {
        const interview=s.jobInterview; const chosen=interview&&getJobs(s.lore).find(j=>j.id===interview.jobId);
        const question=chosen&&getInterviewQuestions(chosen.industry)[interview.questionIndex]; const selected=Number(b);
        if(!interview||!chosen||interview.offerReady||!question||!Number.isInteger(selected)||selected<0||selected>=question.options.length) fail("There isn't an active interview question or valid answer.");
        else {
          const score=interview.score+(selected===question.answer?1:0); const questionIndex=interview.questionIndex+1;
          if(questionIndex<3) s.jobInterview={...interview,questionIndex,score};
          else {
            s.recruitmentAttempts=[...(s.recruitmentAttempts||[]),{day:s.day,companyId:interview.companyId,jobId:interview.jobId,outcome:score>=2?"passed":"failed"}];
            s.jobInterview=score>=2?{...interview,questionIndex:3,score,offerReady:true}:null;
            if(score<2) {
              const parentCompany=getParentOwnedCompany(s.lore.ownedBusiness?.name);
              if(parentCompany && parentCompany.id!==interview.companyId) {
                const parentJob=parentCompany.industry===chosen.industry?chosen.id:getJobs(s.lore).find(j=>j.industry===parentCompany.industry)?.id;
                if(parentJob) { s.parentJobOffer={companyId:parentCompany.id,jobId:parentJob,offeredDay:s.day}; message=`You scored ${score}/3. ${getCompany(interview.companyId)?.name} declines your application. Your parent at ${parentCompany.name} heard what happened and sent you a separate family-business job offer by phone.`; }
                else message=`You scored ${score}/3. ${getCompany(interview.companyId)?.name} declines your application. You need at least 2/3 to pass.`;
              } else {
                const employer=getCompany(interview.companyId)!;
                const reason=employer.type==="government institution"?"The panel requires a stronger interview for public-service work.":employer.type==="corporation"?"The recruitment team is moving ahead with other applicants.":employer.type==="startup"?"The founder is looking for a stronger practical fit.":"The manager has decided to interview other applicants.";
                message=`You scored ${score}/3 at ${employer.name}. ${reason} You need at least 2/3 to pass.`;
              }
            } else {
              const employer=getCompany(interview.companyId)!;
              const check=backgroundCheck(s,employer.type);
              if(check) { s.jobInterview=null; message=`You scored ${score}/3 at ${employer.name}. ${check}`; }
              else {
              const feedback=score===3?"The hiring manager was impressed by every answer.":employer.type==="government institution"?"The public-service panel considers your answers sufficient, though probation standards will be strict.":employer.type==="corporation"?"The recruitment team approves you for the next stage, subject to normal onboarding.":employer.type==="startup"?"The founder likes your practical answers and is ready to take a chance on you.":"The manager thinks you have enough of the basics to learn on the job.";
              message=`You scored ${score}/3 at ${employer.name}. ${feedback} Review the offer.`;
              }
            }
          }
          hours=0; if(questionIndex<3) message="Jobber marks your answer. Next question!";
        }
      }
      else if (a === "accept" || a === "decline") {
        const interview=s.jobInterview; const chosen=interview?.offerReady&&getJobs(s.lore).find(j=>j.id===interview.jobId);
        if(!interview||!chosen) fail("There is no job offer waiting for you.");
        else if(a==="decline"){s.jobInterview=null;hours=0;message="You decline the offer. Jobber can help you find another opening.";}
        else {
          if(s.employment)s.employmentHistory=[...(s.employmentHistory||[]),{...s.employment,endedDay:s.day}];
          s.job=chosen.id; s.employment=createEmployment(chosen.id,s.lore,s.day,interview.companyId,interview.vacancyId);
          s.vacancyFilledCounts={...(s.vacancyFilledCounts||{}),[interview.vacancyId]:(s.vacancyFilledCounts?.[interview.vacancyId]||0)+1};
          if(interview.score===3)s.employment.interviewStartingXp=5;
          s.jobInterview=null;hours=0;
          message=interview.score===3?`You accept the offer from ${getCompany(interview.companyId)?.name}! Perfect score: +5 starting job experience.`:`You accept the offer from ${getCompany(interview.companyId)?.name}! Your employment record is ready.`;
        }
      }
      break;
    }
    case "parentjob": {
      if(!s.parentJobOffer) fail("There is no family job offer waiting for you.");
      else if(a==="decline"){s.parentJobOffer=null;hours=0;message="You politely decline your parent's job offer.";}
      else if(a==="accept"){
        const offer=s.parentJobOffer; const chosen=getJobs(s.lore).find(j=>j.id===offer.jobId); const companyInfo=getCompany(offer.companyId);
        if(!chosen||!companyInfo) fail("That family position is no longer available.");
        else if(s.job && s.employment && s.day-s.employment.startedDay<3) fail("You must complete at least three days at your current workplace before changing jobs.");
        else {
          if(s.employment)s.employmentHistory=[...(s.employmentHistory||[]),{...s.employment,endedDay:s.day}];
          s.job=chosen.id; s.employment=createEmployment(chosen.id,s.lore,s.day,offer.companyId);
          s.parentJobOffer=null; hours=0; message=`You accept your parent's offer at ${companyInfo.name}. Your employment record has been updated.`;
        }
      }
      break;
    }
    case "leadtool": {
      if (s.tutorialStage === "complete") { fail("Leadtool has already finished your first-day tour."); break; }
      if (a === "treat" && s.tutorialStage === "meal" && s.location === "restaurant") {
        // Leadtool covers up to $20 of the first meal. Everything else is the normal restaurant purchase + eat.
        const meal = RESTAURANT_MEALS.find((item) => item.id === b);
        if (!meal) { fail("That isn't on the menu."); break; }
        const covered = Math.min(meal.price, 20);
        const yours = meal.price - covered;
        if (s.money < yours) { fail(`Leadtool covers $${covered}, but you still need $${yours} for ${meal.name}.`); break; }
        s.money += covered;
        const bought = performAction(s, newsIndex, `restaurant:${meal.id}`);
        Object.assign(s, bought.state);
        const served = s.inventory[s.inventory.length - 1];
        if (!served || !served.id.startsWith(meal.id)) { s.money -= covered; fail("The kitchen couldn't serve that right now."); break; }
        const eaten = performAction(s, newsIndex, `item:use:${served.id}`);
        Object.assign(s, eaten.state);
        s.tutorialStage = "jobber";
        hours = 0;
        message = `Leadtool covers $${covered} of your ${meal.name}${yours > 0 ? `; you pay the other $${yours}` : ""}. ${eaten.logs.join(" ")}`.trim();
      } else if (a === "advance") {
        if (s.tutorialStage === "jobber" && s.location === "jobber") { s.tutorialStage = "home"; hours = 0; message = "Leadtool nods at Jobber's Office. You know where to go when you want real work."; }
        else if (s.tutorialStage === "home" && s.location === "home") { s.tutorialStage = "complete"; hours = 0; message = "That's the tour. From here on, your life is your own."; }
        else fail("You're not there yet.");
      } else if (a === "skip") {
        s.tutorialStage = "complete";
        hours = 0;
        message = "You tell Leadtool you've got it from here. He pretends to be offended.";
      } else fail("Follow Leadtool's lead; that step isn't available here.");
      break;
    }
    case "rest":
      if (s.location !== "home") return fail("You can only rest at your apartment."), done();
      s.energy = clamp(s.energy + 15);
      s.health = clamp(s.health + 2);
      hours = 2;
      message = "You rest on the couch for a couple of hours. Energy +15, health +2. Real sleep restores far more.";
      break;
    case "relax":
      if (s.location !== "home") fail("You need somewhere comfortable to unwind.");
      else {
        const gain = Math.floor(entertainmentHappiness(s, 8, logs) * happinessMultiplier(s));
        s.happiness = clamp(s.happiness + gain);
        hours = 2;
        message = `You put your phone away, listen to music, and decompress. Happiness +${gain}.`;
      }
      break;
    case "sleep":
      if (s.location !== "home" && !inCustody(s)) return fail("You can only sleep at your apartment."), done();
      if (s.hour >= 6 && s.hour < 20) return fail("It's daytime. You can only go to bed at night (8 PM–6 AM). Try resting or unwinding until then."), done();
      // Sleep through to 08:00 whether bedtime starts late at night or before dawn.
      hours = s.hour >= 20 ? 32 - s.hour : 8 - s.hour;
      advanceTime(s, hours, logs);
      // Sleep restores per hour slept, so a short night only partly recovers you.
      const bed = inCustody(s) ? { energy: 0.75, mood: -4 } : sleepQuality(s);
      s.energy = clamp(s.energy + Math.round(15 * hours * bed.energy));
      s.health = clamp(s.health + 2 * hours);
      if (hours >= 6) s.happiness = clamp(s.happiness + 4 + bed.mood);
      message = `You sleep for ${hours} hours${s.energy >= 100 ? " and wake up fully rested" : ", but it was a short night, so you wake up only partly rested"}.`;
      hours = 0;
      logs.push(message);
      message = "";
      break;
    case "cook":
      if (s.location !== "home") fail("You can only cook at your apartment.");
      else if (s.groceries < 1) fail("You have no groceries. Pick some up at the Corner Shop.");
      else {
        s.groceries--;
        const mealBonus = Math.min(15, s.skills.cooking.level * 2);
        s.hunger = clamp(s.hunger + 35 + mealBonus);
        s.health = clamp(s.health + 3);
        s.happiness = clamp(s.happiness + 2);
        message = `You cook a meal. Fullness +${35 + mealBonus}; ${s.groceries} meals of groceries left.` + gainSkill(s, "cooking", 8 + s.skills.cooking.level);
      }
      break;
    case "news":
      newsIndex = (newsIndex + 1) % NEWS.length;
      s.headline = "";
      message = "You scroll through the latest city news.";
      break;
    case "advice": {
      if (s.location !== "home") { fail("Use the apartment computer to search for online medical advice."); break; }
      if (a === "search") {
        const result = searchRemedy(s, b);
        if (!result.ok || !result.remedy) fail(result.message);
        else { message = `Search result: ${result.remedy.advice}`; hours = 1; }
      } else if (a === "try") {
        const result = tryRemedy(s, b, logs);
        if (!result.ok) fail(result.message);
        else { message = result.message; hours = 1; }
      } else fail("Choose a symptom to search for.");
      break;
    }
    case "learncoding":
      if (s.location !== "home" && s.location !== "techhub") fail("Study coding at your apartment computer or the Technology Hub.");
      else {
        s.xp += 8;
        s.happiness = clamp(s.happiness + 1);
        hours = 2;
        message = "You work through a coding lesson and build a small project. Experience +8." + gainSkill(s, "coding", 12) + gainSkill(s, "technology", 8);
      }
      break;
    case "youtube":
      if (s.location !== "home") fail("You need your apartment computer to watch YouTube.");
      else {
        const gain = Math.floor(entertainmentHappiness(s, 6, logs) * happinessMultiplier(s));
        s.happiness = clamp(s.happiness + gain);
        hours = 1;
        message = `You watch a few YouTube videos and unwind. Happiness +${gain}.`;
      }
      break;
    case "freelance": {
      if (a === "register") {
        const username = (b || "").trim().replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 24);
        const areas: FreelanceArea[] = ["Technology","Creative","Business","Education","Domestic","Delivery"];
        const area = areas.find(x => x.toLowerCase() === (c || "").toLowerCase());
        if (s.freelanceProfile) fail("You're already registered. Your freelancer profile is ready.");
        else if (username.length < 3) fail("Choose a username with at least 3 letters or numbers.");
        else if (!area) fail("Choose a primary area of work.");
        else {
          s.freelanceProfile = { username, primaryArea: area, registeredDay: s.day, reputation: 0, experience: 0, completedJobs: 0, totalEarnings: 0 };
          s.freelanceRequests = [generateFreelanceRequest(s, 0)];
          s.freelanceLastRequestDay = s.day;
          hours = 0;
          message = `Welcome to Giglance, @${username}. Your profile is live and your first client request has arrived.`;
        }
      } else if (!s.freelanceProfile) fail("Register your free freelancer profile first.");
      else if (a === "accept") {
        const request = s.freelanceRequests.find(x => x.id === b);
        if (!request) fail("That client request is no longer available.");
        else if (s.activeFreelanceJobs.length >= 2) fail("You can manage up to two active freelance jobs at a time. Finish one before accepting another.");
        else {
          s.freelanceRequests = s.freelanceRequests.filter(x => x.id !== b);
          s.activeFreelanceJobs = [...s.activeFreelanceJobs, { request, acceptedAt: totalHours(s), dueAt: totalHours(s) + Math.max(24, request.durationHours * 3) }];
          hours = 0;
          message = `You accept ${request.title} for ${request.client}. It's now in My Jobs; estimated work time is ${request.durationHours} hours.`;
        }
      } else if (a === "decline") {
        const request = s.freelanceRequests.find(x => x.id === b);
        if (!request) fail("That request is no longer available.");
        else { s.freelanceRequests = s.freelanceRequests.filter(x => x.id !== b); hours = 0; message = `You decline ${request.title}. No penalty — another request may arrive later.`; }
      } else if (a === "complete") {
        const active = s.activeFreelanceJobs.find(x => x.request.id === b);
        if (!active) fail("That freelance job is not active.");
        else {
          const request = active.request;
          const chance = freelanceSuccessChance(s, request);
          const roll = Math.random();
          const outcome: FreelanceResult["outcome"] = roll < chance ? "successful" : roll < Math.min(0.99, chance + 0.22) ? "average" : "failed";
          const payment = Math.round((outcome === "successful" ? request.payment : outcome === "average" ? Math.round(request.payment * 0.65) : 0) * (1 + perksOf(s).tech));
          s.money += payment;
          const profile = { ...s.freelanceProfile };
          profile.experience += outcome === "successful" ? 10 : outcome === "average" ? 5 : 1;
          profile.completedJobs += outcome === "failed" ? 0 : 1;
          profile.totalEarnings += payment;
          profile.reputation = Math.max(0, Math.min(100, profile.reputation + (outcome === "successful" ? 4 : outcome === "average" ? 2 : -1)));
          s.freelanceProfile = profile;
          if (outcome !== "failed") message = `${outcome === "successful" ? "Excellent work" : "The client accepts the work, with a few rough edges"} — ${request.title} is complete. You receive $${payment}.`;
          else message = `The client isn't satisfied with the result of ${request.title}. No payment this time; use the experience to build your skills.`;
          const gained = awardSkillXp(s.skills, request.skill, outcome === "successful" ? 7 : outcome === "average" ? 4 : 2);
          s.skills = gained.skills;
          message += ` ${SKILL_INFO[request.skill].name} +${outcome === "successful" ? 7 : outcome === "average" ? 4 : 2} XP.`;
          s.freelanceHistory = [...s.freelanceHistory, { request, outcome, payment, completedDay: s.day }].slice(-100);
          s.activeFreelanceJobs = s.activeFreelanceJobs.filter(x => x.request.id !== b);
          s.xp += outcome === "successful" ? 5 : 2;
          hours = request.durationHours;
        }
      } else fail("Choose a request, active job, or profile action.");
      break;
    }
    case "gig":
      fail("The old one-click gig has been retired. Use the Giglance app on your phone to register and accept client requests.");
      break;
    case "work": {
      const job = getJob(s.job, s.lore);
      const slot = `${s.day}-${s.hour}`;
      if (s.location !== job.place) fail(`Your ${job.name} shifts happen at ${job.place === "home" ? "your computer at home" : job.id === "family" ? `${job.workplace} (${placeName(job.place)})` : placeName(job.place)}.`);
      else if (job.place !== "home" && (!isLocationOpen(job.place, s.hour) || !isLocationOpen(job.place, (s.hour + 2) % 24) || (s.hour + 3 > 24 && job.place !== "downtown"))) fail(`Your workplace is not open for the full 3-hour shift at this time. Check ${placeName(job.place)}'s hours and try earlier.`);
      else if (s.energy < Math.ceil(job.energy * energyMultiplier(s))) fail(`This shift needs ${Math.ceil(job.energy * energyMultiplier(s))} energy with your current condition. Rest or eat first.`);
      else if (s.lastWorkSlot === slot) fail("You already worked during this time slot. Try again after some time passes.");
      else {
        let pay = s.employment?.jobId === s.job ? (s.employment.salary ?? job.pay) : job.pay;
        if (s.hunger < 25 || s.energy < 25 || s.health < 30 || s.happiness < 20) pay = Math.floor(pay * 0.7);
        pay = Math.floor(pay * motivationMultiplier(s));
        pay = Math.floor(pay * (1 + outfitWorkBonus(s, job.industry)));
        const powerPay = Math.floor(pay * perksOf(s).work);
        if (powerPay > 0) usePower(s, 4, false);
        pay += powerPay;
        s.money += pay;
        s.energy = clamp(s.energy - Math.ceil(job.energy * energyMultiplier(s)));
        s.happiness = clamp(s.happiness - 3);
        s.xp += 5;
        s.lastWorkSlot = slot;
        if (s.employment && s.employment.jobId === s.job) {
          const performanceDelta = pay < job.pay ? -3 : 2;
          s.employment = { ...s.employment, shiftsCompleted: s.employment.shiftsCompleted + 1, totalEarnings: s.employment.totalEarnings + pay, experience: s.employment.experience + 10, workScore: Math.max(0, Math.min(100, s.employment.workScore + performanceDelta)) };
          const company = s.employment.companyId ? getCompany(s.employment.companyId) : undefined;
          const nextRoles = (job.progression || []).map(id=>getJobs(s.lore).find(option=>option.id===id)).filter((option):option is NonNullable<typeof option>=>!!option);
          const bossRelationship = s.relationshipScores[`workplace:${s.employment.id}:${s.employment.boss.id}`] ?? 50;
          const eligibleRole = nextRoles.find(option => {
            const lock = jobLock(option,{lore:s.lore,reputation:s.reputation,fitness:s.fitness,skills:s.skills,qualifications:s.qualifications,experience:s.employment!.experience});
            const vacancy = getVacanciesForJob(option.id).some(v=>v.companyId===s.employment!.companyId && (s.vacancyFilledCounts?.[v.id]||0)<v.openings);
            return !lock && vacancy && option.pay > (s.employment!.salary ?? job.pay);
          });
          if (!s.pendingPromotion && company && eligibleRole && s.day-s.employment.startedDay+1>=4 && s.employment.shiftsCompleted>=4 && s.employment.workScore>=75 && s.employment.experience>=20 && bossRelationship>=60 && Math.random() < (company.type==="startup"?0.38:company.type==="corporation"?0.2:company.type==="government institution"?0.16:0.28)) {
            s.pendingPromotion={jobId:eligibleRole.id,offeredDay:s.day,salary:eligibleRole.pay};
            message += ` Your manager has invited you to discuss an internal promotion to ${eligibleRole.name}. Check your Career menu to review the offer.`;
            pushNotice(s,{kind:"report",tone:"good",title:"Promotion opportunity",body:`Your manager at ${company.name} is considering you for ${eligibleRole.name}. Review the offer in your Career menu.`});
          }
        }
        if (s.employment && !s.pendingWorkplaceEvent && Math.random() < 0.34) {
          const workplaceEvent = createWorkplaceEvent(s.job, rand(0, 999999));
          if (workplaceEvent) s.pendingWorkplaceEvent = { ...workplaceEvent, description: workplaceEvent.description.replace(/Mike/g, s.employment.colleagues[0]?.name || "your coworker") };
        }
        hours = 3;
        s.dailyActivities.push("work");
        message = `You complete a shift as ${job.name}${job.id === "family" && job.workplace ? ` at ${job.workplace}` : ""} and earn $${pay}.${powerPay > 0 ? ` (Your power quietly helped: +$${powerPay}.)` : ""}${pay < job.pay ? " Your needs are taking a toll on your performance." : ""}`;
      }
      break;
    }
    case "chat":
      if (!["park", "downtown", "gym"].includes(s.location)) fail("There's nobody to talk to here.");
      else {
        message = meetPerson(s);
        s.dailyActivities.push(type);
        event = cityEventFor(s, "activity");
      }
      break;
    case "exercise":
      if (s.location !== "gym") fail("Travel to the Gym first.");
      else if (s.energy < 12) fail("You need more energy before exercising.");
      else {
        s.dailyActivities.push(type);
        s.health = clamp(s.health + 4);
        s.fitness = Math.min(12, s.skills.fitness.level * 2);
        s.xp += 5;
        message = "You finish a workout. Your strength and conditioning improve." + gainSkill(s, "fitness", Math.round(3 * (1 + outfitGymBonus(s)))) + gainSkill(s, "discipline", 1);
      }
      break;
    case "practice": {
      const skill = a as SkillKey;
      if (!SKILL_KEYS.includes(skill)) fail("That skill cannot be practised yet.");
      else if (skill === "music" && !["home", "studio"].includes(s.location)) fail("Practise music at home or at the Music & Dance Studio.");
      else if (skill === "dancing" && !["home", "studio", "park"].includes(s.location)) fail("Practise dancing at home, the studio, or the park.");
      else if (skill === "cooking") fail("Practise cooking by preparing a meal in your apartment kitchen.");
      else if (skill === "coding") fail("Practise coding at your apartment computer.");
      else if (skill === "fighting" && s.location !== "gym") fail("Travel to the Gym to train fighting safely.");
      else {
        const hoursForPractice = skill === "fighting" ? 1 : 2;
        hours = hoursForPractice;
        const amount = skill === "fighting" ? 10 : 12;
        s.happiness = clamp(s.happiness + (skill === "fighting" ? 1 : 3));
        message = `You spend ${hoursForPractice} hour${hoursForPractice === 1 ? "" : "s"} practising ${SKILL_INFO[skill].name.toLowerCase()}.` + gainSkill(s, skill, amount);
        if (skill === "fighting") s.dailyActivities.push("practice:fighting");
      }
      break;
    }
    case "lesson": {
      const skill = a as SkillKey;
      if (s.location !== "studio" && s.location !== "techhub" && s.location !== "restaurant" && s.location !== "gym") fail("Travel to a suitable training venue first.");
      else if ((s.location === "studio" && !["music", "dancing"].includes(skill)) || (s.location === "techhub" && skill !== "coding") || (s.location === "restaurant" && skill !== "cooking") || (s.location === "gym" && skill !== "fighting")) fail("This venue doesn't offer lessons in that skill.");
      else if (s.money < 25) fail("A coached lesson costs $25. Save up and try again.");
      else {
        s.money -= 25;
        hours = 2;
        message = `You attend a coached ${SKILL_INFO[skill].name.toLowerCase()} lesson for $25.` + gainSkill(s, skill, 18);
      }
      break;
    }
    case "perform": {
      const skill = a as SkillKey;
      if (s.location !== "studio") fail("Performances are held at the Music & Dance Studio.");
      else if (skill !== "music" && skill !== "dancing") fail("Only music and dance performances are available here.");
      else if (s.skills[skill].level < 1) fail(`Reach ${SKILL_INFO[skill].name} level 1 before performing for an audience.`);
      else {
        const base = 35 + s.skills[skill].level * 15;
        const pay = Math.round(base * (1 + perksOf(s).perform));
        if (pay > base) usePower(s, 6, true);
        s.money += pay;
        s.reputation = clamp(s.reputation + 1);
        hours = 2;
        message = `You perform ${skill === "music" ? "a short music set" : "a dance routine"} and earn $${pay}.` + gainSkill(s, skill, 8);
      }
      break;
    }
    case "project":
      if (s.location !== "techhub") fail("Build projects at the Technology Hub.");
      else { const pay = Math.round((20 + s.skills.coding.level * 5) * (1 + perksOf(s).tech)); hours = 2; s.xp += 8; s.money += pay; message = `You contribute to a small tech project and receive $${pay}.` + gainSkill(s, "coding", 10); }
      break;
    case "social": {
      const family = b === "family";
      const workplace = b === "workplace";
      const local = b === "local" ? localNpc(c || "") : undefined;
      const coworker = workplace && s.employment ? [s.employment.boss, ...s.employment.colleagues].find((p) => p.id === c) : undefined;
      const target = c || "";
      const key = workplace ? `workplace:${s.employment?.id}:${target}` : b === "local" ? `local:${target}` : `${family ? "family" : "friend"}:${target.trim().toLocaleLowerCase()}`;
      const names = family ? [...s.lore.parents, ...s.lore.siblings.map((x) => x.name)] : s.friends.map((x) => x.name);
      const actual = workplace ? coworker?.name : b === "local" ? local?.name : names.find((n) => n.trim().toLocaleLowerCase() === target.trim().toLocaleLowerCase());
      const allowedActions = workplace || b === "local" ? ["talk", "time", "compliment", "apologize", "insult", "argue"] : ["talk", "time", "compliment", "help", "practice", "apologize", "askmoney", "insult", "argue"];
      if (!actual) fail(workplace ? "That coworker is no longer available." : b === "local" ? "You don't know that person yet." : "That contact is no longer available. Refresh the People list.");
      else if (!allowedActions.includes(a)) fail("That interaction isn't available.");
      else if (local?.place && s.location !== local.place) fail(`${local.name} is at ${placeName(local.place)}. Go there to talk.`);
      else if (a === "help" && s.money < 10) fail("Helping out costs $10 for transport or supplies.");
      else if (a === "practice" && s.location !== "gym" && s.location !== "studio" && s.location !== "home") fail("Practise together at home, the gym, or the studio.");
      else {
        const askKey = `social:askmoney:${key}`;
        if (a === "askmoney" && s.dailyActivities.includes(askKey)) { fail(`You've already asked ${actual} for money today. Give them some time.`); break; }
        const cost = a === "talk" ? 1 : a === "compliment" || a === "apologize" || a === "insult" ? 0 : a === "help" ? 2 : a === "practice" ? 2 : a === "askmoney" ? 0 : 2;
        if (a === "help") s.money -= 10;
        hours = cost;
        const old = s.relationshipScores[key] ?? (workplace ? 50 : local ? local.defaultScore : family ? 55 : (s.friends.find((f) => f.name === actual)?.bond || 1) * 15);
        const roll = Math.random() - Math.max(-0.08, Math.min(0.16, s.skills.charisma.level * 0.025 + (s.looks - 50) * 0.0015));
        const rawDelta = a === "compliment" ? (roll < 0.8 ? 4 : -1) : a === "apologize" ? (roll < 0.9 ? 7 : 1) : a === "insult" ? (roll < 0.9 ? -9 : -5) : a === "argue" ? (roll < 0.75 ? -7 : -3) : a === "help" ? (roll < 0.85 ? 8 : 1) : a === "practice" ? (roll < 0.8 ? 7 : -2) : a === "time" ? (roll < 0.75 ? 6 : 0) : (roll < 0.85 ? 3 : -1);
        if (a === "askmoney") {
          s.dailyActivities.push(askKey);
          if (old >= 60 && roll < 0.7) {
            const gift = Math.min(60, Math.max(15, Math.round(old / 2)));
            s.money += gift;
            message = `${actual} agrees to help you out with $${gift}. You thank them for having your back.`;
          } else {
            message = `${actual} can't help with money right now. The awkward conversation takes a little trust.`;
          }
        } else {
        const delta = rawDelta > 0 ? Math.max(1, Math.floor(rawDelta * socialMultiplier(s))) : rawDelta;
        const nextScore = Math.max(0, Math.min(100, old + delta));
        s.relationshipScores = { ...s.relationshipScores, [key]: nextScore };
        if (!family && !workplace && !local) s.friends = s.friends.map((f) => f.name === actual ? { ...f, bond: Math.max(0, Math.min(20, Math.round(nextScore / 5))) } : f);
        const verb = a === "talk" ? "talk with" : a === "time" ? "spend time with" : a === "compliment" ? "compliment" : a === "help" ? "help" : a === "practice" ? "practise with" : a === "apologize" ? "apologise to" : a === "insult" ? "insult" : "argue with";
        message = `You ${verb} ${actual}. Relationship ${delta >= 0 ? "+" : ""}${nextScore - old} (${nextScore}/100).`;
        if (socialMultiplier(s) < 1) message += " Your condition made the interaction less effective.";
        boostSocialRecovery(s);
        if (a !== "insult" && a !== "argue") message += gainSkill(s, "charisma", a === "compliment" || a === "talk" ? 8 : 5);

        }
      }
      break;
    }
    case "tour":
      if (s.location !== "lab") fail("Travel to the Research Lab first.");
      else if (s.hour < 8 || s.hour >= 18) fail("The research lab's public tours run from 8 AM to 6 PM.");
      else if (s.money < 10) fail("The public tour costs $10.");
      else {
        s.money -= 10;
        s.labVisits++;
        s.dailyActivities.push(type);
        hours = 2;
        if (s.labVisits > 1 && !s.powers && Math.random() < BALANCE.origins.tourAwakenChance) {
          awaken(s, "tour");
          message = "During the tour, a sample cracks. A sudden energy surge changes your biology. You have awakened a rare superpower!";
          s.headline = "Breaking: Minor incident at the research lab tour. All visitors safe.";
        } else {
          message = pick(TOUR_LINES);
        }
        s.xp += 2;
      }
      break;
    case "investigate":
      if (s.location !== "lab" || s.job !== "lab") fail("Only lab staff can get close to the anomaly.");
      else if (s.powers) fail("The lab wants to study your already-awakened ability. You keep your distance for now.");
      else if (s.energy < 8) fail("You're too tired to run the equipment.");
      else {
        s.dailyActivities.push(type);
        s.labVisits++;
        hours = 2;
        if (Math.random() < BALANCE.origins.investigateAwakenChance) {
          awaken(s, "survey");
          message = "A sudden energy surge changes your biology. You have awakened a rare superpower! This is only the beginning of what you might become.";
          s.headline = "Breaking: Energy spike recorded at the research lab. Staff member missing, then found unharmed.";
        } else {
          message = "You help run an anomaly survey. The readings are unusual, but no powers awaken today.";
        }
        s.xp += 4;
      }
      break;
    case "buy": {
      const pawnItem = s.pawnShopStock.find((i) => i.id === a);
      const item = [...SHOP_ITEMS, ...PHARMACY_ITEMS, ...SHADY_ITEMS, ...(pawnItem ? [pawnItem] : [])].find((i) => i.id === a);
      const sellers = pawnItem ? ["pawnshop"] : a === "icecream" ? ["park", "shop"] : SHOP_ITEMS.some((i) => i.id === a) ? ["shop"] : PHARMACY_ITEMS.some((i) => i.id === a) ? ["hospital"] : ["downtown"];
      if (!item) fail("That item isn't for sale.");
      else if (!sellers.includes(s.location)) fail(`You can only buy that at ${sellers.map((id) => placeName(id)).join(" or ")}.`);
      else if (s.money < item.price) fail(`You need $${item.price} for that.`);
      else {
        s.money -= item.price;
        hours = 0;
        if (!["groceries", "ready", "snack", "icecream", "drink", "coffee", "water", "vitamins", "painkillers", "prescription"].includes(item.id)) {
          s.inventory = [...s.inventory, { ...item, id: pawnItem || item.id === "scratch" ? `${item.id}-${totalHours(s)}-${s.inventory.length}` : item.id, price: item.price }];
        }
        if (pawnItem) s.pawnShopStock = s.pawnShopStock.filter((stock) => stock.id !== pawnItem.id);
        if (item.id === "scratch") { message = `You buy a Lucky Scratch Card for $${item.price}. Keep it in your inventory and use it when you are ready to reveal the result.`; break; }
        if (pawnItem) {
          const disappointment = pawnItem.faulty ? " The item has a fault that the seller failed to mention." : pawnItem.id === "pawn_collectible" ? " A quick look suggests it is a common replica, not a rare find." : "";
          message = `You buy ${item.name} for $${item.price}.${disappointment}`;
          if (pawnItem.faulty) logs.push("Inspection note: this item's condition is poor; inspect it in your inventory before relying on it.");
          break;
        }
        const fx = EFFECTS[item.id];
        if (fx) {
          s.hunger = clamp(s.hunger + (fx.hunger || 0));
          s.energy = clamp(s.energy + (fx.energy || 0));
          s.health = clamp(s.health + (fx.health || 0));
          s.happiness = clamp(s.happiness + (fx.happiness || 0));
          s.groceries += fx.groceries || 0;
          if (item.id === "water") drinkWater(s, logs);
          message = `You buy ${item.name} for $${item.price}. ${item.desc}.`;
        } else {
          message = `You buy ${item.name} for $${item.price}. ${scam(s, item.id)}`;
        }
      }
      break;
    }
    case "item": {
      const inventoryItem = s.inventory.find((item) => item.id === b);
      if (!inventoryItem) { fail("That item is no longer in your inventory."); break; }
      if (a === "sell") {
        const value = Math.max(1, Math.round(inventoryItem.resaleValue ?? inventoryItem.price * 0.35));
        s.money += value;
        s.pawnShopSoldItems = [...(s.pawnShopSoldItems || []), { ...inventoryItem }].slice(-8);
        s.inventory = s.inventory.filter((item) => item.id !== inventoryItem.id);
        hours = 1;
        message = `You sell ${inventoryItem.name} for $${value}. It may appear in the Pawn Shop after a future stock refresh.`;
      } else if (a === "inspect") {
        hours = 0;
        message = `${inventoryItem.name}: ${inventoryItem.desc}${inventoryItem.faulty ? " Condition: faulty / unreliable." : ""} ${inventoryItem.reusable ? "Reusable item." : inventoryItem.consumable ? "Consumable item." : "Can be kept or sold."}`;
      } else if (a === "use") {
        if (inventoryItem.category === "Food" && inventoryItem.consumable) {
          const effects: Record<string, { hunger?: number; health?: number; happiness?: number }> = {
            delivery_burger: { hunger: 38, health: 2 }, delivery_rice: { hunger: 42, health: 3 }, delivery_wrap: { hunger: 30, happiness: 2 },
          };
          const fx = inventoryItem.id.startsWith("delivery_burger") ? effects.delivery_burger : inventoryItem.id.startsWith("delivery_rice") ? effects.delivery_rice : inventoryItem.id.startsWith("delivery_wrap") ? effects.delivery_wrap : undefined;
          if (!fx) fail("This meal cannot be consumed.");
          else { s.hunger = clamp(s.hunger + (fx.hunger || 0)); s.health = clamp(s.health + (fx.health || 0)); s.happiness = clamp(s.happiness + (fx.happiness || 0)); s.inventory = s.inventory.filter((item) => item.id !== inventoryItem.id); hours = 0; message = `You eat ${inventoryItem.name}. Fullness +${fx.hunger || 0}.`; }
        } else if (inventoryItem.id.startsWith("scratch-")) {
          const result = scam(s, "scratch");
          s.inventory = s.inventory.filter((item) => item.id !== inventoryItem.id);
          hours = 0;
          message = `You scratch the ticket. ${result} The used ticket is removed from your inventory.`;
        } else if (inventoryItem.id.startsWith("pawn_guitar-") || inventoryItem.id.startsWith("pawn_drum-")) {
          hours = 2;
          s.happiness = clamp(s.happiness + 2);
          message = `You spend time playing your ${inventoryItem.name}.` + gainSkill(s, "music", 3);
        } else if (inventoryItem.id.startsWith("pawn_laptop-")) {
          hours = 2;
          message = "You use your second-hand laptop to work through a technical exercise." + gainSkill(s, "technology", 3) + gainSkill(s, "coding", 3);
        } else if (inventoryItem.id.startsWith("pawn_gadget-") && inventoryItem.faulty) {
          hours = 0;
          message = "You try the faulty gadget. It buzzes, flashes once, and shuts off. It provides no benefit.";
        } else {
          // Gadgets, pawn-shop finds, back-alley products and gear (helpers/equipment).
          const eq = useEquipment(s, inventoryItem, { gainSkill: (k, n) => gainSkill(s, k, n) });
          if (eq?.failed) fail(eq.message);
          else if (eq) { message = eq.message; hours = eq.hours; }
          else if (inventoryItem.reusable) { hours = 0; message = `You can inspect or sell ${inventoryItem.name}.`; }
          else fail("This item has no use action. You can inspect or sell it instead.");
        }
      } else fail("That inventory action is not available.");
      break;
    }
    case "groom": {
      if (s.location !== "salon") fail("Visit the Salon & Spa to maintain your appearance.");
      else if (a === "salon" && s.money < 45) fail("A salon visit costs $45.");
      else if (a === "spa" && s.money < 80) fail("A spa treatment costs $80.");
      else {
        const cost = a === "spa" ? 80 : 45;
        s.money -= cost;
        s.looks = clamp(s.looks + (a === "spa" ? 14 : 9));
        s.lastLooksMaintenanceDay = s.day;
        hours = a === "spa" ? 3 : 2;
        message = `${a === "spa" ? "You enjoy a spa treatment" : "You get a fresh haircut and grooming"} for $${cost}. Looks +${a === "spa" ? 14 : 9} (${Math.round(s.looks)}/100).`;
      }
      break;
    }
    case "bank":
    case "mobilebank": {
      const mobile = type === "mobilebank";
      hours = mobile ? 0 : 1;
      if (!mobile && s.location !== "bank") {
        fail("Travel to the City Bank first.");
        break;
      }
      if (!mobile && (s.hour < 9 || s.hour >= 16)) {
        fail("The bank is closed. Branch services are available from 9 AM to 4 PM.");
        break;
      }
      const want = b === "all" ? Infinity : Number(b);
      if (a === "deposit") {
        const amt = Math.min(want, s.money);
        if (amt <= 0) fail("You have no cash to deposit.");
        else {
          s.money -= amt;
          s.savings += amt;
          message = `You deposit $${amt.toLocaleString()} into savings.`;
        }
      } else if (a === "withdraw") {
        const amt = Math.min(want, s.savings);
        if (amt <= 0) fail("Your savings account is empty.");
        else {
          s.savings -= amt;
          s.money += amt;
          message = `You withdraw $${amt.toLocaleString()} in cash.`;
        }
      } else if (a === "loan") {
        const room = creditLimit(s) - s.loan;
        if (!(want > 0) || !Number.isFinite(want)) fail("Enter a loan amount greater than zero.");
        else if (s.loanOverdueDays > 0) fail("Your loan is overdue. Make a repayment before applying for another loan.");
        else if (want > room) fail(`The bank won't lend that much. You have $${Math.max(0, room).toLocaleString()} of credit left.`);
        else {
          if (s.loan <= 0) s.loanDueDay = s.day + DAYS_PER_WEEK;
          s.loan += want;
          s.money += want;
          adjustCredit(s, -3);
          message = `The bank approves a $${want.toLocaleString()} loan at 1.5% daily interest, due by the end of Day ${s.loanDueDay}.`;
        }
      } else if (a === "repay") {
        const amt = Math.min(want, s.loan, s.money);
        if (s.loan <= 0) fail("You don't owe the bank anything.");
        else if (amt <= 0) fail("You don't have any cash to repay with.");
        else {
          s.loan -= amt;
          s.money -= amt;
          if (s.loan === 0) { s.loanOverdueDays = 0; adjustCredit(s, 15); }
          message = `You repay $${amt.toLocaleString()} of your loan.${s.loan === 0 ? " You're debt-free!" : ""}`;
        }
      } else if (a === "rent") {
        const amt = Math.min(want, s.rentArrears, s.money);
        if (s.rentArrears <= 0) fail("You have no outstanding rent arrears.");
        else if (amt <= 0) fail("You don't have cash available to pay rent arrears.");
        else {
          s.rentArrears -= amt;
          s.money -= amt;
          if (s.rentArrears === 0) s.rentMissedDays = 0;
          message = `You pay $${amt.toLocaleString()} toward rent arrears. Remaining arrears: $${s.rentArrears}.`;
        }
      } else if (a === "medical") {
        const amt = Math.min(want, s.medicalDebt, s.money);
        if (s.medicalDebt <= 0) fail("You have no outstanding medical debt.");
        else if (amt <= 0) fail("You don't have cash available to pay medical debt.");
        else {
          s.medicalDebt -= amt;
          s.money -= amt;
          message = `You pay $${amt.toLocaleString()} toward medical debt. Remaining medical debt: $${s.medicalDebt}.`;
        }
      }
      break;
    }
    case "hospital": {
      if (s.location !== "hospital") {
        fail("Travel to the Hospital first.");
        break;
      }
      const left = s.hospitalUntil - totalHours(s);
      if (a === "bedrest") {
        if (s.hospitalUntil <= 0) fail("Bed rest is only for admitted patients.");
        else if (left <= 0) fail("The doctors say you've recovered. Ask to be discharged.");
        else {
          s.energy = clamp(s.energy + 20);
          s.health = clamp(s.health + 10);
          s.hunger = clamp(s.hunger + 12);
          hours = 3;
          message = "You rest in the hospital bed while the nurses bring you meals. Health +10, energy +20.";
        }
      } else if (a === "discharge") {
        hours = 0;
        if (s.hospitalUntil > 0 && left > 0) fail(`The doctors say you need about ${left} more hours.`);
        else {
          s.hospitalUntil = 0;
          const held = lawOf(s).custody;
          if (held && held.stage !== "fugitive") {
            // Under guard the whole time: back to the cell, not out the front door.
            s.location = held.stage === "prison" ? "prison" : "police";
            message = `You are discharged into the custody of the officer who sat by your bed. Back to ${held.stage === "prison" ? "Blackwater Correctional" : "the Police Station"}.`;
          } else message = "You are discharged. Take it easy out there.";
        }
      } else if (a === "checkup") {
        if (s.money < 120) fail("A full checkup costs $120.");
        else {
          s.money -= 120;
          s.health = clamp(s.health + 55);
          const found = diagnoseAll(s);
          hours = 2;
          message = `A doctor completes a full check-up and diagnoses your current conditions. Health +55. ${found.length ? `Diagnosed: ${found.join(", ")}.` : "No new illnesses were found."} ${medicalReport(s)}`;
          pushNotice(s, { kind: "report", tone: "info", title: "Medical check-up report", body: message });
        }
      } else if (a === "diagnose") {
        if (s.money < MEDICAL_CONFIG.diagnosisCost) fail(`A medical check-up costs $${MEDICAL_CONFIG.diagnosisCost}.`);
        else {
          s.money -= MEDICAL_CONFIG.diagnosisCost;
          const found = diagnoseAll(s);
          hours = 1;
          message = `Diagnosis complete. ${found.length ? `Newly identified: ${found.join(", ")}.` : "No new conditions to identify."} ${medicalReport(s)}`;
          pushNotice(s, { kind: "report", tone: "info", title: "Medical report", body: message });
        }
      } else if (a === "treat") {
        const cond = s.conditions.find((x) => x.id === b);
        if (!cond) fail("That condition is no longer active.");
        else if (!cond.diagnosed) fail("Get a check-up before choosing specific treatment.");
        else if (cond.treatedUntil > totalHours(s)) fail("Treatment is already in progress for this condition.");
        else {
          const cost = treatmentCost(cond);
          if (s.money < cost) fail(`${conditionDef(cond.id)?.name || "This condition"} treatment costs $${cost}. You can try rest, food, or online advice for manageable symptoms.`);
          else {
            s.money -= cost;
            const duration = treatmentHours(cond);
            startTreatment(s, cond, totalHours(s) + duration);
            hours = 1;
            message = `You pay $${cost} for treatment of ${conditionDef(cond.id)?.name || "your condition"}. Recovery is expected in about ${duration} in-game hours; symptoms ease while treatment works.`;
            pushNotice(s, { kind: "treatment", tone: "good", title: "Treatment started", body: message });
          }
        }
      }
      break;
    }
    case "power": {
      const res = runPower(s, a, b);
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "patrol": {
      if (s.tutorialStage !== "complete") { fail("Leadtool: whoa, slow down, hero. Finish settling in first."); break; }
      const res = runPatrol(s, actionId.split(":"), {
        gainSkill: (skill, amount) => gainSkill(s, skill, amount),
        admit: (reason) => admit(s, logs, reason),
        placeName,
        travelHours: () => travelHours(s).hours,
        arrest: (name, severity) => arrest(s, { name, severity, framed: false }, "The cuffs click shut."),
      });
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        quiet = !!res.quiet;
      }
      break;
    }
    case "identity": {
      const res = a === "turn" ? runTurn(s) : runIdentity(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        syncPlayerRecord(s);
      }
      break;
    }
    case "villain": {
      const res = runVillain(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        syncPlayerRecord(s);
      }
      break;
    }
    case "origin": {
      const res = runOrigin(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        if (s.dead) pushNotice(s, { kind: "critical", tone: "danger", title: "Your life has ended", body: `${res.message} You can start a new life, but this character cannot be revived.` });
      }
      break;
    }
    case "gear": {
      const res = runGear(s, actionId.split(":"), { gainSkill: (k, n) => gainSkill(s, k, n), backRoomOpen: (s.crime?.rep ?? 0) >= BALANCE.crime.backRoomRep || !!s.crime?.org });
      if (res.failed) fail(res.message);
      else { s.energy = clamp(s.energy - res.energy); message = res.message; hours = res.hours; }
      break;
    }
    case "reg": {
      const res = runRegistration(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else { s.energy = clamp(s.energy - res.energy); message = res.message; hours = res.hours; syncPlayerRecord(s); }
      break;
    }
    case "crime": {
      const committedBefore = s.crime?.committed ?? 0;
      const res = runCrime(s, actionId.split(":"), { gainSkill: (k, n) => gainSkill(s, k, n) });
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        if (res.caught) { advanceTime(s, hours, logs); hours = 0; message += " " + arrest(s, { ...res.caught, framed: false }, "Sirens. Before you've gone a block, there's a hand on your shoulder."); }
        // Identified? Then the people in your life hear about it, and each reacts in their own way (P.U.L.S.E).
        const last = s.crime?.record.at(-1), committed = s.crime?.committed ?? 0;
        const def = last && committed > committedBefore && last.caught ? crimeDef(last.id) : undefined;
        if (def) { const word = summarise(wordGetsAround(s, crimeAction(def))); if (word) message += " " + word; }
        syncPlayerRecord(s);
      }
      break;
    }
    case "place": {
      const res = runPlace(s, actionId.split(":"), { gainSkill: (k, n) => gainSkill(s, k, n) });
      if (res.failed) fail(res.message);
      else { s.energy = clamp(s.energy - res.energy); message = res.message; hours = res.hours; }
      break;
    }
    case "law": {
      const res = runLaw(s, actionId.split(":"), { gainSkill: (k, n) => gainSkill(s, k, n) });
      if (res.failed) fail(res.message);
      else { s.energy = clamp(s.energy - res.energy); message = res.message; hours = res.hours; syncPlayerRecord(s); }
      break;
    }
    case "path": {
      const res = runHeroPath(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
        quiet = true;
      }
      break;
    }
    case "home":
    case "wardrobe": {
      const res = runHousing(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "empire": {
      const res = runEmpire(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "romance": {
      const res = runRomance(s, actionId.split(":"), { gainSkill: (k, n) => gainSkill(s, k, n), outfitBonus: outfitSocialBonus(s) });
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        if (res.place) s.location = res.place;
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "bonds": {
      const res = runBonds(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "npc":
    case "mystery": {
      const res = runNpcLife(s, actionId.split(":"), s.employment && s.job ? getJob(s.job, s.lore).place : null);
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "city": {
      const res = runCity(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else {
        s.energy = clamp(s.energy - res.energy);
        message = res.message;
        hours = res.hours;
      }
      break;
    }
    case "arc": {
      // A chapter of a storyline (helpers/storylines). The chapter must be the one on screen.
      const res = runArc(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else { message = res.message; quiet = true; }
      break;
    }
    case "story": {
      const res = runStory(s, actionId.split(":"));
      if (res.failed) fail(res.message);
      else { message = res.message; quiet = true; }
      break;
    }
    case "talk":
    case "call": {
      const res = runTalk(s, [type, a, b, c], {
        placeName,
        jobPlace: s.employment && s.job ? getJob(s.job, s.lore).place : null,
        gainSkill: (skill, amount) => gainSkill(s, skill, amount),
        talkBonus: perksOf(s).talk,
      });
      if (res.failed) fail(res.message);
      else { message = res.message; hours = res.hours; quiet = !!res.quiet; }
      break;
    }
    default:
      fail("Nothing happens.");
  }

  function done(): StepResult {
    return { state: s, newsIndex, logs: [message], event };
  }

  // Charge action energy once, independently of the natural hourly drain in advance().
  // Actions with their own variable job cost (work) are charged in their success branch.
  const actionCost = type === "work" ? 0 : energyCost;
  if (message && !failed && actionCost > 0 && type !== "sleep" && type !== "rest") {
    s.energy = clamp(s.energy - actionCost);
  }
  message += levelUp(s);
  if (!failed && message) publishPlayerMilestones(prev, s, actionId);
  // Something may happen while you're out and about (not while you sleep, work or talk).
  if (!event && !failed && hours >= 1 && !["sleep", "rest", "work", "workevent", "hospital", "talk", "call", "item", "career", "identity", "patrol", "story", "villain", "city", "npc", "mystery", "bonds", "romance", "empire", "home", "wardrobe", "path", "reg", "law", "origin", "crime", "arc"].includes(type) && !inCustody(s) && !(type === "power" && a !== "train")) event = cityEventFor(s, "activity");
  advanceTime(s, hours, logs);
  // If a once-per-day action crosses midnight, keep it locked on the day it finishes.
  if (!failed && dailyOnly.includes(dailyKey) && hours > 0 && !s.dailyActivities.includes(dailyKey)) s.dailyActivities.push(dailyKey);
  if (s.dead) {
    const end = logs.findIndex((l) => l.includes("This life has ended"));
    return { state: s, newsIndex, logs: end >= 0 ? logs.slice(0, end + 1) : logs, event: undefined, quiet: false };
  }
  if (message) logs.unshift(message);
  try { noticeClues(s, actionId, failed, logs); } catch { /* Clues are flavour. */ }
  try { noteContactFromAction(s, actionId, failed, scoreBefore); } catch { /* Contact tracking is best-effort. */ }
  // Karma and storylines react to what just happened (and to anything the clock brought with it).
  try {
    const events = deriveEvents(prev, s, actionId, failed);
    if (events.length) { onKarmaEvents(s, events, logs); onStoryEvents(s, events, logs); }
  } catch { /* Stories are layered on top: they must never break an action. */ }
  if (!failed) try { checkAchievements(s, logs); } catch { /* Achievements are a bonus. */ }
  if (faintCheck(s, logs)) event = undefined;
  if (s.dead) {
    const end = logs.findIndex((l) => l.includes("This life has ended"));
    return { state: s, newsIndex, logs: end >= 0 ? logs.slice(0, end + 1) : logs, event: undefined, quiet: false };
  }
  collapseCheck(s, logs);
  syncHero(s);
  return { state: s, newsIndex, logs, event, quiet: quiet && (isQuietTalk(actionId) || type === "patrol" || type === "story" || type === "arc" || type === "path") && !event };
}

/** How each newer power takes on the Wraith. */
const POWER_WRAITH: Record<string, string> = {
  pyro: "You throw a wall of fire between the Wraith and the crowd", cryo: "You freeze the Wraith's boots to the pavement",
  shift: "You become the Wraith's own reflection and swing first", phase: "You walk through the Wraith's blast and out the other side",
  teleport: "You blink behind the Wraith, again and again", regen: "You take the Wraith's blast full in the chest and keep walking",
  techno: "You turn every streetlight and camera against the Wraith", sonic: "You scream the Wraith off their feet",
  gravity: "You make the Wraith weigh a tonne", heal: "You keep the injured alive while you stall the Wraith",
  weather: "You call lightning down on the Wraith", invis: "You vanish and hit the Wraith from nowhere",
};

/** Roll a location event and remember it. The Wraith is one of them. */
function cityEventFor(s: GameState, trigger: "arrive" | "activity"): GameEvent | undefined {
  const id = rollCityEvent(s, trigger);
  if (!id) return undefined;
  markCityEvent(s, id);
  return id === "wraith" ? { type: "attack", where: placeName(s.location) } : { type: "city", id, where: placeName(s.location) };
}

/** The player's answer to a location event. */
export function resolveCityEvent(prev: GameState, eventId: string, choiceId: string): StepResult {
  if (prev.dead) return { state: prev, newsIndex: -1, logs: ["This life has ended. Start a new life to continue playing."] };
  const s: GameState = { ...prev, inventory: [...prev.inventory], friends: [...prev.friends] };
  const logs: string[] = [];
  const { text, hours } = applyCityChoice(s, eventId, choiceId, {
    gainSkill: (skill, amount) => gainSkill(s, skill, amount),
    meetPerson: () => meetPerson(s),
    admit: (reason) => admit(s, logs, reason),
    placeName,
  });
  logs.push(text);
  advanceTime(s, hours, logs);
  faintCheck(s, logs);
  collapseCheck(s, logs);
  syncHero(s);
  return { state: s, newsIndex: -1, logs };
}

export function resolveAttack(prev: GameState, choice: string): StepResult {
  if (prev.dead) return { state: prev, newsIndex: -1, logs: ["This life has ended. Start a new life to continue playing."] };
  const s: GameState = { ...prev };
  const logs: string[] = [];
  const where = placeName(s.location);
  const r = Math.random();
  let injured = 0;

  if (choice === "run") {
    s.happiness = clamp(s.happiness - 5);
    if (r < 0.8) logs.push("You duck behind a wall and wait it out. Shaken, but safe.");
    else {
      injured = 12;
      logs.push("You stumble while running and scrape yourself badly.");
    }
  } else if (choice === "help") {
    s.reputation = clamp(s.reputation + 6);
    s.happiness = clamp(s.happiness + 3);
    s.xp += 10;
    if (r < 0.4) {
      injured = rand(35, 55);
      logs.push("You pull strangers to safety, but the blast catches you.");
    } else logs.push("You pull strangers to safety just before Sentinel arrives. People remember your face.");
  } else if (choice === "film") {
    if (r < 0.5) {
      s.reputation = clamp(s.reputation + 3);
      s.happiness = clamp(s.happiness + 4);
      logs.push("Your video goes viral. Strangers recognize you the next day.");
    } else if (r < 0.75) logs.push("You film the whole thing from a safe distance. Nothing comes of it.");
    else {
      injured = 30;
      logs.push("Flying debris clips you mid-recording.");
    }
  } else if (choice === "fight") {
    const perks = perksOf(s);
    s.reputation = clamp(s.reputation + 10);
    s.xp += 15;
    usePower(s, 22, true);
    const power = s.hero?.power ?? null;
    const how = power === "speed" ? "You run rings around the Wraith" : power === "force" ? "You throw a shimmering wall between the Wraith and the crowd" : power === "volt" ? "You hit the Wraith with a crackling bolt" : power === "illusion" ? "You fill the street with copies of yourself" : power === "strength" ? "You catch the Wraith's blast on a car door and throw it back" : power === "kinesis" ? "You fling a bus shelter at the Wraith" : power === "flight" ? "You dive out of the sky at the Wraith" : power === "empath" ? "You flood the Wraith with dread" : POWER_WRAITH[power ?? ""] ?? "You use your power";
    if (r < Math.max(0.05, 0.3 - perks.combat * 0.5)) {
      injured = Math.round(25 * (1 - perks.guard));
      logs.push(`${how}, holding them off long enough for Sentinel, but not without a cost.`);
    } else if (r > 0.92 - perks.combat * 0.3) {
      s.reputation = clamp(s.reputation + 5);
      logs.push(`${how}. The Wraith actually retreats before Sentinel even lands. The crowd goes wild.`);
    } else logs.push(`${how} and keep them busy until Sentinel arrives. The crowd cheers.`);
    logs.push(gainPowerXp(s, 18).trim());
    if (s.hero?.persona) {
      addFame(s, 5);
      logs.push(`Witnesses are already posting about ${s.hero.persona.name}.`);
    }
  }

  if (injured > 0) {
    s.health = clamp(s.health - injured);
    if (s.health <= 45) admit(s, logs, "Sentinel drives off The Wraith, and paramedics take you away.");
    else logs.push(`You're hurt. Health -${injured}.`);
  } else {
    logs.push("Sentinel arrives and drives The Wraith off.");
  }
  s.headline = `Breaking: The Wraith attacked ${where}. Sentinel drove the villain off.`;
  publishPlayerMilestones(prev, s, choice);
  advanceTime(s, 1, logs);
  faintCheck(s, logs);
  collapseCheck(s, logs);
  syncHero(s);
  return { state: s, newsIndex: -1, logs: logs.filter(Boolean) };
}
