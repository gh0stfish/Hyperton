// The law: investigations, arrest, court, prison, escape and being framed.
//
// * Police attention (crime.wanted) above a threshold brings a summons to the Police Station.
// * Ignore it, or get caught red-handed, and you're arrested: held at the station, gear confiscated.
// * Court at the Courthouse: plead guilty for a lighter sentence, or fight it (a lawyer helps).
// * Prison: a place with its own routine. Serve your time, keep your head down, or try to escape.
// * Framing: if you have enemies, someone may pin a crime on you. Clear your name with an alibi or in court.
// Registered heroes lose their licence when arrested for a crime (helpers/registration).
// Rates live in helpers/balance (PLACEHOLDERS). Only TYPES come from gameEngine and crime.

import type { GameState } from "./gameEngine";
import type { CrimeState } from "./crime";
import { BALANCE } from "./balance";
import { confiscateGear, releaseEvidence } from "./gear";
import { revokeLicense } from "./registration";
import { perksOf } from "./heroSystem";
import { buildContacts } from "./relationships";

const L = BALANCE.law;
const CB = BALANCE.crime;

export interface Charge { name: string; severity: number; framed: boolean }
export type CustodyStage = "held" | "prison" | "fugitive";
export interface Custody {
  stage: CustodyStage;
  charge: Charge;
  since: number;
  courtDay: number;
  releaseDay: number;
  lawyer: boolean;
  /** How strong the prosecution's case is, 0–100. */
  evidence: number;
  /** Prison: last day you ate in the mess hall / worked. */
  ateDay: number;
  workedDay: number;
}
export interface Summons { day: number; charge: Charge }
export interface CaseRecord { day: number; charge: string; framed: boolean; outcome: string }
export interface LawState {
  custody: Custody | null;
  summons: Summons | null;
  history: CaseRecord[];
  lastFrameDay: number;
  escapes: number;
  /** Last day you informed on the Elbow Clan. */
  informDay: number;
}

export const emptyLaw = (): LawState => ({ custody: null, summons: null, history: [], lastFrameDay: -999, escapes: 0, informDay: -999 });
const n = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : d);
const charge = (c: unknown): Charge | null => (c && typeof c === "object" && typeof (c as Charge).name === "string" ? { name: (c as Charge).name, severity: Math.max(1, Math.min(5, n((c as Charge).severity, 1))), framed: (c as Charge).framed === true } : null);
export function sanitizeLaw(raw: unknown): LawState {
  const r = raw && typeof raw === "object" ? (raw as Partial<LawState>) : {};
  const cu = r.custody && typeof r.custody === "object" ? r.custody : null;
  const cuCharge = cu ? charge(cu.charge) : null;
  const su = r.summons && typeof r.summons === "object" ? r.summons : null;
  const suCharge = su ? charge(su.charge) : null;
  return {
    custody: cu && cuCharge && ["held", "prison", "fugitive"].includes(cu.stage) ? { stage: cu.stage, charge: cuCharge, since: n(cu.since), courtDay: n(cu.courtDay), releaseDay: n(cu.releaseDay), lawyer: cu.lawyer === true, evidence: Math.max(0, Math.min(100, n(cu.evidence, 50))), ateDay: n(cu.ateDay), workedDay: n(cu.workedDay) } : null,
    summons: su && suCharge ? { day: n(su.day), charge: suCharge } : null,
    history: Array.isArray(r.history) ? r.history.filter((h) => h && typeof h.charge === "string").map((h) => ({ day: n(h.day), charge: h.charge, framed: !!h.framed, outcome: String(h.outcome ?? "") })).slice(-12) : [],
    lastFrameDay: n(r.lastFrameDay, -999),
    escapes: Math.max(0, n(r.escapes)),
    informDay: n(r.informDay, -999),
  };
}
export const lawOf = (s: GameState): LawState => s.law ?? emptyLaw();
export const inCustody = (s: GameState) => { const c = lawOf(s).custody; return !!c && c.stage !== "fugitive"; };
export const isFugitive = (s: GameState) => lawOf(s).custody?.stage === "fugitive";

const crime = (s: GameState): CrimeState => s.crime ?? { rep: 0, wanted: 0, lastCrimeDay: 0, committed: 0, convictions: 0, record: [], org: null, lastCharge: null };
const clamp = (x: number) => Math.max(0, Math.min(100, x));

/** Arrest. Usable from anywhere: crime, a villain bust, an ignored summons, a recaptured fugitive. Returns a log line. */
export function arrest(s: GameState, c: Charge, how: string, rng: () => number = Math.random): string {
  const law = lawOf(s);
  const taken = confiscateGear(s);
  const evidence = c.framed ? 35 + Math.floor(rng() * 30) : 45 + Math.floor(rng() * 40) + c.severity * 3;
  s.law = { ...law, summons: null, custody: { stage: "held", charge: c, since: s.day, courtDay: s.day + 1, releaseDay: 0, lawyer: false, evidence: clamp(evidence), ateDay: 0, workedDay: 0 } };
  s.location = "police";
  s.crime = { ...crime(s), wanted: Math.min(crime(s).wanted, 30) };
  const licence = revokeLicense(s, `arrested for ${c.name}`);
  // A masked villain in a cell has a face now.
  // A hero in a cell gets a mugshot too: photos, prints, a cop who's seen the suit up close.
  if (s.hero?.persona && !s.hero.exposed) s.hero = { ...s.hero, exposure: clamp(s.hero.exposure + (s.hero.persona.alignment === "Villain" ? 30 : 15)) };
  s.happiness = clamp(s.happiness - 10);
  return `${how} You're under arrest for ${c.name}${c.framed ? ", which you did not do" : ""}. Booked at the Police Station.${taken ? ` They take your gear (${taken} item${taken === 1 ? "" : "s"}) into evidence.` : ""} Court is tomorrow.${licence}`;
}

function release(s: GameState, outcome: string, to = "home"): string {
  const law = lawOf(s);
  const c = law.custody;
  s.law = { ...law, custody: null, history: c ? [...law.history, { day: s.day, charge: c.charge.name, framed: c.charge.framed, outcome }].slice(-12) : law.history };
  s.location = to;
  return releaseEvidence(s);
}

function sentence(s: GameState, guilty: boolean, plea: boolean): string {
  const law = lawOf(s);
  const c = law.custody!;
  const cr = crime(s);
  s.crime = { ...cr, convictions: cr.convictions + 1, rep: clamp(cr.rep + c.charge.severity * 2) };
  if (c.charge.severity <= 1 && cr.convictions < 2) {
    const fine = (150 + c.charge.severity * 100) * (1 + Math.min(4, cr.convictions));
    const paid = Math.min(Math.max(0, s.money), fine);
    s.money -= paid;
    if (paid >= fine) return `${release(s, `fined $${fine}`, "court")} Fined $${fine}. You walk out of the courthouse with a criminal record.`;
  }
  // Repeat offenders get longer sentences: each prior conviction adds half again, up to three times the base.
  const priors = Math.min(4, cr.convictions);
  const days = Math.max(1, Math.round(c.charge.severity * L.daysPerSeverity * (plea ? L.guiltyPleaDiscount : 1) * (1 + priors * 0.5)));
  s.law = { ...law, custody: { ...c, stage: "prison", releaseDay: s.day + days, since: s.day } };
  s.location = "prison";
  // A long sentence costs you your job.
  if (days > 3 && s.employment) {
    s.employmentHistory = [...(s.employmentHistory || []), { ...s.employment, endedDay: s.day }];
    const employer = s.employment.employer;
    s.employment = null;
    s.job = "";
    return `Sentenced to ${days} days at Blackwater Correctional. ${employer} lets you go by letter.${guilty ? "" : " You maintain your innocence. Nobody's listening."}`;
  }
  return `Sentenced to ${days} day${days === 1 ? "" : "s"} at Blackwater Correctional.`;
}

/** Daily: release dates, ignored summonses, recapture, investigations and frame-ups. */
export function tickLaw(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const law = lawOf(s);
  const c = law.custody;
  if (c?.stage === "prison" && s.day >= c.releaseDay) {
    logs.push(`Release day. The gates of Blackwater Correctional open, and you're out.${release(s, "served sentence")}`);
    return;
  }
  if (c?.stage === "fugitive") {
    if (rng() < 0.08) {
      s.law = { ...lawOf(s), custody: null };
      logs.push(arrest(s, { ...c.charge, severity: Math.min(5, c.charge.severity + 1) }, "Recaptured! A patrol car stops beside you and two officers get out.", rng));
    }
    return;
  }
  if (c) return;
  if (law.summons && s.day > law.summons.day + 2) {
    logs.push(arrest(s, law.summons.charge, "You ignored the summons. The police come for you.", rng));
    return;
  }
  if (law.summons) return;
  const cr = crime(s);
  if (cr.wanted >= CB.investigateAt && cr.lastCharge && rng() < CB.investigateChance) {
    s.law = { ...law, summons: { day: s.day, charge: { ...cr.lastCharge, framed: false } } };
    logs.push(`Detectives left a card at your door: they want to talk to you about ${cr.lastCharge.name}. Police Station, within two days.`);
    return;
  }
  // Enemies frame people. A rival crew, the Wraith's attention or simply being famous makes you a target.
  const enemies = (cr.org?.rivalry ?? 0) >= 40 || !!s.hero?.story?.rival || (s.hero?.fame ?? 0) >= 40 || cr.rep >= 30;
  if (enemies && s.day - law.lastFrameDay >= L.frameCooldownDays && rng() < L.frameChance) {
    const options = [{ name: "a jewellery store robbery", severity: 3 }, { name: "arson at a warehouse", severity: 4 }, { name: "assault on a city official", severity: 3 }];
    const pick = options[Math.floor(rng() * options.length)];
    s.law = { ...law, lastFrameDay: s.day, summons: { day: s.day, charge: { ...pick, framed: true } } };
    s.crime = { ...cr, wanted: clamp(cr.wanted + 25) };
    logs.push(`Your face is on the evening news: wanted for questioning over ${pick.name}. You were nowhere near it. Someone set you up. The police want you at the station within two days.`);
  }
}

/** Friends or family who were with you recently can vouch for you: the best of them, 0–100. */
function alibiStrength(s: GameState): { score: number; who: string | null } {
  try {
    const c = buildContacts(s);
    const all = [...c.family, ...c.friends];
    let best = { score: 0, who: null as string | null };
    for (const x of all) {
      const sc = s.relationshipScores[x.key] ?? 0;
      if (sc > best.score) best = { score: sc, who: x.display };
    }
    return best;
  } catch { return { score: 0, who: null }; }
}

// ---------------------------------------------------------------------------------------------------------------
// law:answer:<cooperate|lawyer|silent>, law:clear, law:hire, law:plead:<guilty|notguilty>, law:prison:<eat|work|yard>,
// law:escape:<tunnel|bribe|power>, law:surrender
// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

export function runLaw(s: GameState, parts: string[], deps: { gainSkill: (k: "discipline" | "fighting" | "intelligence", n: number) => string }, rng: () => number = Math.random): Res {
  const [, a, b] = parts;
  const law = lawOf(s);
  const c = law.custody;

  if (a === "answer") {
    const su = law.summons;
    if (!su) return no("Nobody wants to talk to you. Good.");
    if (s.location !== "police") return no("Answer the summons at the Police Station.");
    const cr = crime(s);
    const iq = s.skills.intelligence?.level ?? 0;
    const cha = s.skills.charisma?.level ?? 0;
    let clearChance = su.charge.framed ? 0.45 : 0.55 - cr.wanted / 200;
    if (b === "lawyer") {
      if (s.money < L.lawyerCost / 2) return no(`A lawyer for the interview costs $${L.lawyerCost / 2}.`);
      s.money -= L.lawyerCost / 2;
      clearChance += 0.25;
    } else if (b === "cooperate") clearChance += cha * 0.04 + (su.charge.framed ? 0.1 : -0.1);
    else if (b === "silent") clearChance += iq * 0.03;
    else return no("Cooperate, call a lawyer, or say nothing.");
    if (rng() < clearChance) {
      s.law = { ...law, summons: null };
      s.crime = { ...cr, wanted: clamp(cr.wanted - 25) };
      return { message: su.charge.framed ? "Two hours in an interview room. The detective finally shuts the folder. \"Your story checks out.\" You're free to go. Someone wanted you in here, though." : "They push. You hold. With nothing they can prove, they let you go. Police attention drops, for now.", hours: 2, energy: 6 };
    }
    return { message: arrest(s, su.charge, "The detective slides a photo across the table. It's enough for them.", rng), hours: 2, energy: 6 };
  }

  if (a === "clear") {
    const su = law.summons;
    const framed = su?.charge.framed || c?.charge.framed;
    if (!framed) return no("There's nothing to clear. (Or nothing you'd want looked at.)");
    if (s.location !== "police") return no("Make your case at the Police Station.");
    const alibi = alibiStrength(s);
    const iq = s.skills.intelligence?.level ?? 0;
    const chance = 0.2 + alibi.score / 200 + iq * 0.05;
    if (rng() < chance) {
      if (c) { const msg = release(s, "cleared: framed", "police"); s.crime = { ...crime(s), wanted: clamp(crime(s).wanted - 30) }; return { message: `${alibi.who ? `${alibi.who} comes down to the station and swears you were with them.` : "You walk them through your whole day, receipts and all."} The case falls apart. The charges are dropped.${msg}`, hours: 3, energy: 8 }; }
      s.law = { ...law, summons: null };
      s.crime = { ...crime(s), wanted: clamp(crime(s).wanted - 30) };
      return { message: `${alibi.who ? `${alibi.who} gives a statement: you were with them all night.` : "You hand over phone records, receipts and a timeline."} The detective nods slowly. "Then who wanted it to be you?" Good question. You're cleared.`, hours: 3, energy: 8 };
    }
    return { message: `${alibi.who ? `${alibi.who} tries, but the detective isn't convinced.` : "Your timeline has holes in it."} The case against you stands. It'll come down to court.`, hours: 3, energy: 8 };
  }

  if (a === "hire") {
    if (!c || c.stage !== "held") return no("You don't need a lawyer right now.");
    if (c.lawyer) return no("You already have a lawyer.");
    if (s.money < L.lawyerCost) return no(`A defence lawyer costs $${L.lawyerCost}.`);
    s.money -= L.lawyerCost;
    s.law = { ...law, custody: { ...c, lawyer: true, evidence: clamp(c.evidence - 15) } };
    return { message: `Ms. Adaeze Brook, attorney at law, reads your file in four minutes. "They have less than they think. Say nothing until court." -$${L.lawyerCost}.`, hours: 1, energy: 0 };
  }

  if (a === "plead") {
    if (!c || c.stage !== "held") return no("There's no case to plead.");
    if (s.day < c.courtDay || (s.day === c.courtDay && s.hour < 9)) return no(`Court sits at 9 AM ${s.day < c.courtDay ? "tomorrow" : "today"}.`);
    s.location = "court";
    if (b === "guilty") {
      const text = sentence(s, true, true);
      return { message: `Courtroom 3. You plead guilty to ${c.charge.name}. The judge appreciates the honesty, a little. ${text}`, hours: 2, energy: 4 };
    }
    if (b !== "notguilty") return no("Guilty or not guilty?");
    const iq = s.skills.intelligence?.level ?? 0;
    const defence = 0.3 + (c.lawyer ? 0.2 : 0) + iq * 0.04 + (c.charge.framed ? 0.2 : 0) - c.evidence / 250;
    if (rng() < Math.max(0.05, Math.min(0.9, defence))) {
      const msg = release(s, "acquitted", "court");
      s.crime = { ...crime(s), wanted: clamp(crime(s).wanted - 20) };
      return { message: `Courtroom 3. ${c.lawyer ? "Ms. Brook takes the prosecution's witness apart in eleven minutes." : "You defend yourself, badly, but the evidence is worse."} Not guilty. You're free.${msg}`, hours: 4, energy: 8 };
    }
    const text = sentence(s, !c.charge.framed, false);
    return { message: `Courtroom 3. The jury is out for an hour. Guilty${c.charge.framed ? ", of something you didn't do" : ""}. ${text}`, hours: 4, energy: 8 };
  }

  if (a === "prison") {
    if (b === "eat" && c?.stage === "held") {
      if (c.ateDay === s.day && s.hunger > 40) return no("You've had today's sandwich.");
      s.hunger = clamp(s.hunger + 30);
      s.law = { ...law, custody: { ...c, ateDay: s.day } };
      return { message: "A custody sergeant slides a cling-filmed sandwich through the hatch. Fullness +30.", hours: 0.5, energy: 0 };
    }
    if (!c || c.stage !== "prison") return no("You're not in prison.");
    if (b === "eat") {
      if (c.ateDay === s.day && s.hunger > 40) return no("You've had today's ration.");
      s.hunger = clamp(s.hunger + 40);
      s.law = { ...law, custody: { ...c, ateDay: s.day } };
      return { message: "Grey stew, grey bread, grey coffee. It fills you up. Fullness +40.", hours: 1, energy: 0 };
    }
    if (b === "work") {
      if (c.workedDay === s.day) return no("Laundry shift's done for today.");
      s.money += 10;
      s.law = { ...law, custody: { ...c, workedDay: s.day } };
      return { message: `Four hours in the laundry. $10 credited to your account.${deps.gainSkill("discipline", 6)}`, hours: 4, energy: 12 };
    }
    if (b === "yard") {
      const cr = crime(s);
      const trouble = rng() < 0.25;
      if (trouble) s.health = clamp(s.health - 10);
      s.crime = { ...cr, rep: clamp(cr.rep + 1) };
      return { message: `${trouble ? "Someone wants to test the new arrival. You hold your own, mostly. Health -10." : "You lift weights and listen. Prison is full of people who know people."} Criminal reputation +1.${deps.gainSkill("fighting", 4)}`, hours: 2, energy: 8 };
    }
    return no("Nothing happens.");
  }

  if (a === "escape") {
    if (!c || c.stage !== "prison") return no("You're not in prison.");
    if (s.energy < 30) return no("You need at least 30 energy to try.");
    const iq = s.skills.intelligence?.level ?? 0;
    const fit = s.skills.fitness?.level ?? 0;
    const powered = s.powers && !!s.hero?.power;
    let chance = L.escapeBase;
    if (b === "tunnel") chance += iq * 0.05 + fit * 0.03;
    else if (b === "bribe") {
      if (s.money < 800) return no("A guard wants $800 to look the other way.");
      s.money -= 800;
      chance += 0.25 + (s.skills.charisma?.level ?? 0) * 0.03;
    } else if (b === "power") {
      if (!powered) return no("You'd need a superpower to just walk through the wall.");
      chance += 0.2 + perksOf(s).combat * 0.4 + (s.hero?.level ?? 1) * 0.03;
    } else return no("Tunnel, bribe, or your power?");
    if (rng() < Math.min(0.75, chance)) {
      s.law = { ...law, escapes: law.escapes + 1, custody: { ...c, stage: "fugitive", since: s.day } };
      s.location = "scrapyard";
      const cr = crime(s);
      s.crime = { ...cr, wanted: 100, rep: clamp(cr.rep + 8) };
      s.headline = `Breakout at Blackwater Correctional: ${s.name} at large.`;
      return { message: `${b === "tunnel" ? "Three weeks of spoon-digging, and the tunnel comes up behind the scrapyard fence." : b === "bribe" ? "A door is left unlocked. A van is left running." : "The wall gives. The alarms scream. You don't stop running until the scrapyard."} You're out, and you're a fugitive. Every cop in Hyperton has your picture.`, hours: 3, energy: 25 };
    }
    s.law = { ...law, custody: { ...c, releaseDay: c.releaseDay + L.escapeFailExtraDays } };
    s.health = clamp(s.health - 15);
    return { message: `Caught. A night in solitary, a beating you didn't see coming, and ${L.escapeFailExtraDays} days added to your sentence. Health -15.`, hours: 2, energy: 20 };
  }

  if (a === "inform") {
    if (s.location !== "police") return no("Informants talk to detectives at the Police Station.");
    const cr = crime(s);
    if (cr.rep < 5) return no("You don't know anything they'd want to hear.");
    if (s.day - law.informDay < 7) return no("You gave them something this week. Too often and people notice.");
    s.law = { ...law, informDay: s.day };
    s.crime = { ...cr, wanted: clamp(cr.wanted - 15), rep: clamp(cr.rep - 6), org: cr.org ? { ...cr.org, rivalry: clamp(cr.org.rivalry - 10) } : null };
    return { message: "In a back room with the blinds down, you give a detective two names and an address. Elbow Clan business. She writes it all down and your file gets a little thinner. If the street finds out, your name gets a lot dirtier. Police attention -15, criminal reputation -6.", hours: 1, energy: 2 };
  }

  if (a === "watch") {
    if (s.location !== "court") return no("Trials happen at the Courthouse.");
    return { message: `You sit in the public gallery of Courtroom 2. A cross-examination so sharp it should be illegal.${deps.gainSkill("intelligence", 8)}`, hours: 2, energy: 3 };
  }

  if (a === "surrender") {
    if (!c || c.stage !== "fugitive") return no("You're not on the run.");
    if (s.location !== "police") return no("Turn yourself in at the Police Station.");
    s.law = { ...law, custody: null };
    return { message: arrest(s, c.charge, "You walk up to the front desk and give your name. The sergeant drops his coffee.", rng), hours: 1, energy: 0 };
  }
  return no("Nothing happens.");
}
