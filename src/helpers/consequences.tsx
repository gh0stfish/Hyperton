// Consequences: the glue between the hero, crime, law, romance and work systems.
//
// * Unmasking fallout: everyone you know finds out; employers, partners, the police and family courts react.
// * Threats: once the city knows who you are, someone eventually comes for the people you love (a scanner call to your own home).
// * Your own crew on the scanner: a hero who runs a crime org on the side will one day hear their own people called in.
// * Heel turn and redemption: a hero can burn the suit and become a villain, and a villain can try to come back.
// * Background checks: convictions and a public villain past follow you into job interviews.
// Only TYPES come from gameEngine and missions, so this module never creates an import cycle at runtime.
import type { GameState } from "./gameEngine";
import type { MissionDef, MissionOption, Approach } from "./missions";
import { buildContacts } from "./relationships";
import { revokeLicense, isRegistered } from "./registration";
import { childrenAtHome, romanceOf, TOGETHER } from "./romance";
import { pushNotice } from "./medical";
import { publishNewsArticle } from "./newsSystem";

export interface FalloutState {
  v: 1;
  /** The unmasking fallout has been applied. */
  exposedHandled: boolean;
  /** Day a threat against your family was made; the call stays on the scanner for two days. */
  threatDay: number;
  threatOpen: boolean;
  /** Day your own crew was called in on the scanner. */
  crewCallDay: number;
  /** Times you've let your own crew go, and times you've busted them. */
  crewLetGo: number;
  crewBusted: number;
  /** Day of your last heel turn or redemption. */
  turnDay: number;
}

export const emptyFallout = (): FalloutState => ({ v: 1, exposedHandled: false, threatDay: -999, threatOpen: false, crewCallDay: -999, crewLetGo: 0, crewBusted: 0, turnDay: -999 });
const n = (x: unknown, d: number) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : d);
export function sanitizeFallout(raw: unknown): FalloutState {
  const r = raw && typeof raw === "object" ? (raw as Partial<FalloutState>) : {};
  return {
    v: 1,
    exposedHandled: r.exposedHandled === true,
    threatDay: n(r.threatDay, -999),
    threatOpen: r.threatOpen === true,
    crewCallDay: n(r.crewCallDay, -999),
    crewLetGo: Math.max(0, n(r.crewLetGo, 0)),
    crewBusted: Math.max(0, n(r.crewBusted, 0)),
    turnDay: n(r.turnDay, -999),
  };
}
export const falloutOf = (s: GameState): FalloutState => s.fallout ?? emptyFallout();
const clamp = (x: number) => Math.max(0, Math.min(100, x));
const first = (name: string) => name.trim().split(/\s+/)[0] || name;

// ---------------------------------------------------------------------------------------------------------------
// Scanner calls this module adds.
// ---------------------------------------------------------------------------------------------------------------

const O = (label: string, approach: Approach, win: string, lose: string): MissionOption => ({ label, approach, win, lose });

export const FALLOUT_MISSIONS: MissionDef[] = [
  {
    id: "own_crew", title: "A crew you know", icon: "🎭", places: ["pawnshop", "shop", "restaurant", "bank", "downtown"], danger: 2, minLevel: 1, story: true,
    dispatch: "Robbery in progress. Witnesses describe a getaway driver in a green cap and a lookout who whistles. Sound familiar?",
    beats: [
      { kind: "talk", text: "You land across the street and your stomach drops. The car is yours. The lookout is one of yours. Your own crew is hitting the place, and they have no idea who's under the mask.", options: [
        O("Bust them like any other crew", "fight", "You go through your own people like a stranger would. They never see your face. They'll be in cells by morning, cursing a hero who works for nobody.", "It's a mess. In the scuffle your mask slips, and one of them stares at you. \"...Boss?\""),
        O("Signal them to scatter, the way only they'd know", "talk", "Two taps on the drainpipe: the crew's old signal. They're gone before the sirens. Nobody saw a thing.", "The signal works, but a bystander films the masked hero waving the robbers away."),
        O("Stage a chase and let them get away", "care", "You put on a show: a chase, a near miss, a shake of the fist. The crowd buys every second of it.", "The chase looks fake because it is. Someone in the crowd says so, loudly, on camera."),
      ] },
      { kind: "rescue", text: "The owner is on the floor behind the counter, more scared than hurt. Sirens, two streets away.", options: [
        O("Stay and give the police a statement", "talk", "You give the police a description that is perfectly accurate and completely useless.", "The detective asks one question too many. You leave before you have to answer it."),
        O("Check the owner over and calm them down", "care", "You sit with the owner until their hands stop shaking. They thank you. You don't feel great about it.", "They're fine, but they keep asking why you didn't stop them."),
        O("Vanish before anyone asks anything", "power", "Gone. The cops arrive to an empty street and a very confused shop owner.", "You vanish, but not before a news van catches you leaving the scene."),
      ] },
    ],
  },
  {
    id: "family_threat", title: "They know where you live", icon: "🏠", places: ["home"], danger: 3, minLevel: 1, story: true,
    dispatch: "Unknown caller, on your own phone: \"We know who you are. We know where they sleep.\" The line goes dead.",
    beats: [
      { kind: "fight", text: "Two figures are working the lock on your own front door. One of them has a crowbar. The other has a photo of your family.", options: [
        O("Hit them with everything you've got", "power", "They never get the door open. They'll wake up in a squad car.", "You get one. The other gets inside."),
        O("Take them on hand to hand", "fight", "Crowbar, wall, floor. Done. You're shaking, but it's done.", "The crowbar catches your shoulder before you put them down."),
        O("Talk: tell them exactly what happens next", "talk", "Something in your voice makes them believe you. They leave the crowbar on the mat and walk away.", "They laugh. Then they come at you."),
      ] },
      { kind: "rescue", text: "Inside, the people you love are hiding in the bathroom, holding their breath.", options: [
        O("Hold them until the shaking stops", "care", "Nobody sleeps much tonight, but everyone is safe, and they know you came.", "They're safe. They're also furious that this is their life now."),
        O("Explain everything, honestly", "talk", "You tell them what's going on and what you'll do about it. It helps. A little.", "The explanation makes it worse. Much worse."),
        O("Move everyone somewhere safe tonight", "power", "You get them to a safe place before anyone else can try. Tomorrow you'll change the locks. And the city.", "You move them, but it's chaos: missed school, lost shoes, a lot of tears."),
      ] },
    ],
  },
];

/** Extra scanner calls: your crew, a threat at home. */
export function falloutCalls(s: GameState): { id: string; missionId: string; place: string }[] {
  const f = falloutOf(s);
  const calls: { id: string; missionId: string; place: string }[] = [];
  if (f.threatOpen && s.day - f.threatDay <= 2) calls.push({ id: `${f.threatDay}-fallout-threat`, missionId: "family_threat", place: "home" });
  if (f.crewCallDay === s.day && s.crime?.org) {
    const turf = s.crime.org.territory.find((t) => FALLOUT_MISSIONS[0].places.includes(t)) ?? "pawnshop";
    calls.push({ id: `${s.day}-fallout-crew`, missionId: "own_crew", place: turf });
  }
  return calls;
}

/** Called when you pick an option on one of these calls. Returns a log fragment. */
export function onFalloutBeat(s: GameState, missionId: string, stage: number, approach: Approach, won: boolean): string {
  const f = falloutOf(s);
  if (missionId === "own_crew" && stage === 0) {
    const org = s.crime?.org;
    if (!org || !s.crime) return "";
    const h = s.hero;
    const expose = (x: number) => { if (h && !h.exposed) s.hero = { ...s.hero!, exposure: clamp(s.hero!.exposure + x), sightings: s.hero!.sightings + 1 }; };
    if (approach === "fight") {
      const caught = org.members.slice(0, Math.min(2, org.members.length));
      const left = org.members.slice(caught.length).map((m) => ({ ...m, loyalty: clamp(m.loyalty - 20) }));
      s.crime = { ...s.crime, wanted: clamp(s.crime.wanted - 15), org: { ...org, members: left, influence: clamp(org.influence - 15) } };
      s.fallout = { ...f, crewBusted: f.crewBusted + 1 };
      if (!won) expose(12);
      return ` ${caught.map((m) => m.name).join(" and ") || "Your crew"} ${caught.length === 1 ? "is" : "are"} arrested. ${org.name} is shaken.${won ? "" : " Someone in that crew got a good look at you."}`;
    }
    s.crime = { ...s.crime, wanted: clamp(s.crime.wanted + (approach === "care" ? 5 : 0)), org: { ...org, members: org.members.map((m) => ({ ...m, loyalty: clamp(m.loyalty + (approach === "care" ? 10 : 6)) })) } };
    s.fallout = { ...f, crewLetGo: f.crewLetGo + 1 };
    if (!won) {
      expose(approach === "talk" ? 8 : 5);
      s.reputation = clamp(s.reputation - 4);
      if (h?.persona) s.hero = { ...s.hero!, fame: clamp(s.hero!.fame - 5) };
      return ` "Did ${h?.persona?.name ?? "that hero"} just let them go?" The clip is everywhere by midnight.`;
    }
    return " Your crew got away clean. They'll never know who to thank.";
  }
  return "";
}

/** Called when one of these calls ends. Returns a summary fragment. */
export function onFalloutEnd(s: GameState, missionId: string, wins: number): string {
  if (missionId !== "family_threat") return "";
  const f = falloutOf(s);
  s.fallout = { ...f, threatOpen: false };
  const r = romanceOf(s);
  if (wins > 0) {
    s.romance = { ...r, bonds: r.bonds.map((b) => (TOGETHER.includes(b.stage) ? { ...b, love: clamp(b.love + 8) } : b)), children: r.children.map((c) => (c.custody !== "them" ? { ...c, bond: clamp(c.bond + 6) } : c)) };
    return " Your family is safe. They saw you come for them.";
  }
  s.happiness = clamp(s.happiness - 8);
  return " Everyone is alive. Nobody feels safe.";
}

// ---------------------------------------------------------------------------------------------------------------
// Daily tick.
// ---------------------------------------------------------------------------------------------------------------

function allContactKeys(s: GameState): string[] {
  try { const c = buildContacts(s); return [...c.family, ...c.friends, ...c.work].map((x) => x.key); } catch { return []; }
}

/** Unmasked: what happens to the rest of your life. */
function unmaskingFallout(s: GameState, logs: string[]): void {
  const h = s.hero!;
  const villain = h.persona?.alignment === "Villain";
  const before = new Set(h.knows);
  s.hero = { ...h, knows: [...new Set([...h.knows, ...allContactKeys(s)])], suspicion: {}, confront: null };
  const lines: string[] = [];

  // Work.
  if (s.employment) {
    if (villain) {
      const employer = s.employment.employer;
      s.employmentHistory = [...(s.employmentHistory || []), { ...s.employment, endedDay: s.day }];
      s.employment = null;
      s.job = "";
      lines.push(`${employer} fires you by email before lunch.`);
    } else {
      s.employment = { ...s.employment, workScore: Math.min(100, s.employment.workScore + 6) };
      lines.push("At work, people keep asking for selfies. Your boss pretends not to be thrilled.");
    }
  }

  // The law.
  if (villain && s.crime) {
    s.crime = { ...s.crime, wanted: clamp(s.crime.wanted + 40), lastCharge: { name: `crimes committed as ${h.persona!.name}`, severity: 4 } };
    if (isRegistered(s)) lines.push(revokeLicense(s, "exposed as a villain").trim());
    lines.push("Every detective in Hyperton now has your home address.");
  }

  // Love.
  const r = romanceOf(s);
  const hurt: string[] = [];
  const bonds = r.bonds.map((b) => {
    if (!(TOGETHER.includes(b.stage) || b.stage === "fling") || before.has(b.key)) return b;
    hurt.push(first(b.name));
    return { ...b, love: clamp(b.love - (villain ? 40 : 12)) };
  });
  if (hurt.length) lines.push(villain ? `${hurt.join(" and ")} found out from the news who they've been sleeping next to.` : `${hurt.join(" and ")} found out from the news. "You could have TOLD me."`);

  // Children: the other parent goes to family court.
  let children = r.children;
  if (villain) {
    const moved: string[] = [];
    children = r.children.map((c) => {
      if (c.custody === "them" || !c.otherParentKey) return c;
      const other = bonds.find((b) => b.key === c.otherParentKey);
      if (other && other.cohabiting && other.love >= 40) return c;
      moved.push(first(c.name));
      return { ...c, custody: "them" as const, bond: clamp(c.bond - 15) };
    });
    if (moved.length) lines.push(`${moved.join(" and ")}'s other parent files for emergency custody. The judge agrees.`);
  }
  s.romance = { ...r, bonds, children };
  s.fallout = { ...falloutOf(s), exposedHandled: true };
  if (lines.length) {
    logs.push(`The fallout: ${lines.join(" ")}`);
    pushNotice(s, { kind: "report", tone: villain ? "danger" : "info", title: "Everyone knows", body: lines.join(" ") });
  }
}

/** Daily: unmasking fallout, threats against your family, your crew on the scanner. */
export function tickConsequences(s: GameState, logs: string[], rng: () => number = Math.random): void {
  const h = s.hero;
  const f = falloutOf(s);
  if (h?.exposed && !f.exposedHandled) unmaskingFallout(s, logs);

  // A threat nobody answered.
  const now = falloutOf(s);
  if (now.threatOpen && s.day - now.threatDay > 2) {
    s.fallout = { ...now, threatOpen: false };
    const r = romanceOf(s);
    s.romance = { ...r, bonds: r.bonds.map((b) => (b.cohabiting ? { ...b, love: clamp(b.love - 20) } : b)), children: r.children.map((c) => (c.custody !== "them" ? { ...c, bond: clamp(c.bond - 12) } : c)) };
    s.happiness = clamp(s.happiness - 15);
    logs.push("You never answered the threat. Someone broke into your home while you were out. Nobody was hurt, but your family doesn't feel safe with you anymore.");
  }

  // Exposed: someone eventually comes for the people you love.
  const loved = childrenAtHome(s).length > 0 || romanceOf(s).bonds.some((b) => b.cohabiting) || s.relationshipScores && Object.keys(s.relationshipScores).some((k) => k.startsWith("family:"));
  const t = falloutOf(s);
  if (h?.exposed && loved && !t.threatOpen && s.day - t.threatDay >= 20 && rng() < 0.07) {
    s.fallout = { ...t, threatDay: s.day, threatOpen: true };
    logs.push("A text from an unknown number: a photo of your front door, taken tonight. \"We know who you are.\" It's on your scanner: answer it.");
    pushNotice(s, { kind: "report", tone: "danger", title: "Your family is in danger", body: "Someone knows who you are and where you live. Answer the call on your scanner within two days." });
  }

  // A hero who runs a crew: sooner or later the crew is on the scanner.
  const c = falloutOf(s);
  const org = s.crime?.org;
  if (h?.persona?.alignment === "Hero" && org && org.members.length > 0 && s.day - c.crewCallDay >= 10 && rng() < 0.12) {
    s.fallout = { ...c, crewCallDay: s.day };
    logs.push(`The scanner crackles with a description you recognise: it's ${org.name}. Your own crew is on a job, and the city is calling for a hero.`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// identity:turn: a hero burns the suit, or a villain tries to come back.
// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });
export const TURN_COOLDOWN_DAYS = 30;

export function runTurn(s: GameState): Res {
  const h = s.hero;
  if (!h?.persona) return no("You need a masked identity before you can betray it.");
  const f = falloutOf(s);
  if (s.day - f.turnDay < TURN_COOLDOWN_DAYS) return no(`You only just changed sides. Give it ${TURN_COOLDOWN_DAYS - (s.day - f.turnDay)} more days before you do it again.`);
  if (s.location !== "home") return no("A decision like this happens at home, alone, in front of the mirror.");
  const name = h.persona.name;
  if (h.persona.alignment === "Hero") {
    const licence = isRegistered(s) ? revokeLicense(s, "turned villain") : "";
    s.hero = { ...h, persona: { ...h.persona, alignment: "Villain" }, fame: Math.round(h.fame * 0.6), heat: Math.max(h.heat ?? 0, 25) };
    s.reputation = clamp(s.reputation - 12);
    s.fallout = { ...f, turnDay: s.day };
    for (const k of h.knows) s.relationshipScores = { ...s.relationshipScores, [k]: clamp((s.relationshipScores[k] ?? 50) - 10) };
    try {
      publishNewsArticle(s as never, {
        headline: `${name} turns on the city`,
        outletId: "herowatch",
        category: "Superheroes" as never,
        summary: `The hero ${name} has been seen working with the underworld.`,
        body: `Sources across Hyperton confirm that ${name}, once a familiar face on the police scanner, is now running jobs for the other side. Power Watch has withdrawn all cooperation.`,
        eventKey: `player-heelturn-${s.name}-${s.day}`,
        verified: true,
      });
    } catch { /* News is flavour. */ }
    return { message: `You take the suit out, look at it for a long time, then repaint it. ${name} is done saving a city that never said thank you. The underworld will hear about this by morning.${licence}`, hours: 2, energy: 8 };
  }
  if ((s.crime?.wanted ?? 0) >= 50) return no("The police are still looking for you. Nobody believes a villain's change of heart while there's a warrant out.");
  s.hero = { ...h, persona: { ...h.persona, alignment: "Hero" }, fame: Math.round(h.fame * 0.3), heat: 0 };
  if (s.crime) s.crime = { ...s.crime, rep: Math.round(s.crime.rep / 2) };
  s.fallout = { ...f, turnDay: s.day };
  return { message: `You stand in front of the mirror and decide. ${name} will answer the scanner now, not the underworld. Nobody will trust you for a long time. That's fair.`, hours: 2, energy: 8 };
}

// ---------------------------------------------------------------------------------------------------------------
// Background checks.
// ---------------------------------------------------------------------------------------------------------------

/** Null if you pass; otherwise why the offer was withdrawn. */
export function backgroundCheck(s: GameState, employerType: string, rng: () => number = Math.random): string | null {
  const convictions = s.crime?.convictions ?? 0;
  const villain = !!s.hero?.exposed && s.hero.persona?.alignment === "Villain";
  if (villain && employerType !== "startup") return "Then HR runs your name. Everyone knows who you are, and what you did in the mask. The offer is withdrawn.";
  if (convictions <= 0) return null;
  if (employerType === "government institution") return "Then the background check comes back. Public-service roles can't hire anyone with a criminal conviction.";
  const chance = Math.min(0.9, convictions * (employerType === "corporation" ? 0.35 : 0.15));
  return rng() < chance ? `Then the background check comes back: ${convictions} conviction${convictions === 1 ? "" : "s"}. The offer is quietly withdrawn.` : null;
}
