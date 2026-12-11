// Storylines: several stories running at once, each started by something you DID, each able to change the others.
//
// * An arc is a short serial (3–4 chapters). Its first chapter starts only when a specific action or situation
//   happens (founding a crime ring, opening a business, examining an old coin, going to prison...).
// * Later chapters wait for their own trigger: a few days passing, a place at night, the next scanner call.
// * Choices set world flags that other arcs read: break the Elbow Clan as a hero and the protection racket on your
//   shop ends, your crime ring takes their turf, your brother's loan shark loses his backers. Karma (helpers/karma)
//   opens and closes choices, and bad deeds come back later.
// * Some choices are played as a mini-game (helpers/minigames): the worse your odds, the harder it is.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { StoryEvent } from "./storyEvents";
import type { MiniGameKind } from "./minigames";
import { perksOf, addFame, POWERS } from "./heroSystem";
import { gearPerks, makeGear } from "./gear";
import { publishNewsArticle } from "./newsSystem";
import { pushNotice } from "./medical";
import { karmaOf, shiftKarma, recordDeed } from "./karma";
import { awaken } from "./origins";
import { arrest } from "./law";
import { newNpcAvatar } from "./npcAvatar";

export type ArcId = "racket" | "elbow" | "clan" | "glimmer" | "coin" | "signal" | "family" | "blackwater" | "takeover";
export const ARC_IDS: ArcId[] = ["racket", "elbow", "clan", "glimmer", "coin", "signal", "family", "blackwater", "takeover"];

export interface ArcRun {
  id: ArcId;
  step: number;
  startDay: number;
  /** Day the current chapter became the current one. */
  stepDay: number;
  /** Set when the arc is over. */
  ending: string | null;
}

export interface StorylineState {
  v: 1;
  runs: ArcRun[];
  /** Chapters waiting to be played, oldest first. */
  queue: { arc: ArcId; step: number }[];
  /** World facts other arcs read. */
  flags: Record<string, number>;
  journal: { day: number; arc: ArcId; text: string }[];
}

export const emptyStorylines = (): StorylineState => ({ v: 1, runs: [], queue: [], flags: {}, journal: [] });
const num = (x: unknown, d = 0) => (Number.isFinite(Number(x)) ? Number(x) : d);
const isArc = (x: unknown): x is ArcId => typeof x === "string" && (ARC_IDS as string[]).includes(x);

export function sanitizeStorylines(raw: unknown): StorylineState {
  const e = emptyStorylines();
  if (!raw || typeof raw !== "object") return e;
  const r = raw as Partial<StorylineState>;
  const runs = Array.isArray(r.runs) ? r.runs.filter((x) => x && isArc(x.id)).map((x) => ({ id: x.id, step: Math.max(0, Math.round(num(x.step))), startDay: Math.round(num(x.startDay)), stepDay: Math.round(num(x.stepDay)), ending: typeof x.ending === "string" ? x.ending : null })) : [];
  const flags: Record<string, number> = {};
  if (r.flags && typeof r.flags === "object") for (const [k, v] of Object.entries(r.flags)) if (Number.isFinite(Number(v))) flags[k.slice(0, 40)] = Number(v);
  return {
    v: 1,
    runs: runs.filter((x, i) => runs.findIndex((y) => y.id === x.id) === i),
    queue: Array.isArray(r.queue) ? r.queue.filter((q) => q && isArc(q.arc) && Number.isFinite(q.step)).slice(0, 6) : [],
    flags,
    journal: Array.isArray(r.journal) ? r.journal.filter((j) => j && isArc(j.arc) && typeof j.text === "string").slice(-60) : [],
  };
}
export const storylinesOf = (s: GameState): StorylineState => s.storylines ?? emptyStorylines();

// ---------------------------------------------------------------------------------------------------------------
// Small helpers the arcs share.
// ---------------------------------------------------------------------------------------------------------------

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
export const flag = (s: GameState, k: string): number => storylinesOf(s).flags[k] ?? 0;
export function setFlag(s: GameState, k: string, v = 1): void {
  const st = storylinesOf(s);
  s.storylines = { ...st, flags: { ...st.flags, [k]: v } };
}
const bumpFlag = (s: GameState, k: string, by = 1) => setFlag(s, k, flag(s, k) + by);
const night = (s: GameState) => s.hour >= 20 || s.hour < 5;
const isHero = (s: GameState) => s.hero?.persona?.alignment === "Hero";
const isVillain = (s: GameState) => s.hero?.persona?.alignment === "Villain";
const powered = (s: GameState) => !!(s.powers && s.hero?.power);
const hasEdge = (s: GameState) => powered(s) || gearPerks(s).combat > 0 || (s.skills.fighting?.level ?? 0) >= 3;
const ownsBusiness = (s: GameState) => (s.businesses ?? []).some((b) => b.status === "operating") || !!s.empire?.venture;
const sk = (s: GameState, k: string) => (s.skills as Record<string, { level: number } | undefined>)[k]?.level ?? 0;
const mask = (s: GameState) => s.hero?.persona?.name ?? "you";
function pay(s: GameState, amount: number): boolean {
  const total = s.money + (s.savings ?? 0);
  if (total < amount) return false;
  const fromCash = Math.min(s.money, amount);
  s.money -= fromCash;
  s.savings = (s.savings ?? 0) - (amount - fromCash);
  return true;
}
const canPay = (s: GameState, amount: number) => s.money + (s.savings ?? 0) >= amount;
function wanted(s: GameState, d: number): void { if (s.crime) s.crime = { ...s.crime, wanted: clamp(s.crime.wanted + d) }; }
function fame(s: GameState, d: number): void { if (s.hero?.persona) d >= 0 ? addFame(s, d) : (s.hero = { ...s.hero, fame: Math.max(0, s.hero.fame + d) }); }
function news(s: GameState, headline: string, body: string, key: string, outletId = "hyperton-daily"): void {
  try { publishNewsArticle(s as never, { headline, outletId, category: "Top Stories" as never, summary: body.split(". ")[0] + ".", body, eventKey: `arc-${key}-${s.name}`, verified: true }); } catch { /* News is flavour. */ }
}
const familyKey = (name: string) => `family:${name.trim().toLocaleLowerCase()}`;
const sibling = (s: GameState) => s.lore?.siblings?.[0] ?? null;
function relTo(s: GameState, key: string, d: number): void {
  const now = s.relationshipScores?.[key] ?? 55;
  s.relationshipScores = { ...s.relationshipScores, [key]: clamp(now + d) };
}
function shopHit(s: GameState, cash: number, rep: number): string {
  const b = (s.businesses ?? []).find((x) => x.status === "operating");
  if (b) {
    s.businesses = s.businesses.map((x) => (x.id === b.id ? { ...x, cash: Math.round((x.cash ?? 0) - cash), reputation: clamp((x.reputation ?? 40) - rep) } : x));
    return b.name;
  }
  const v = s.empire?.venture;
  if (s.empire && v) { s.empire = { ...s.empire, venture: { ...v, mood: Math.max(0.6, v.mood - rep / 100) } }; return v.name; }
  return "your place";
}
const bizName = (s: GameState) => (s.businesses ?? []).find((b) => b.status === "operating")?.name ?? s.empire?.venture?.name ?? "your business";

/** Odds for the kinds of thing storylines ask you to do, on the same scale as scanner calls. */
export const ODDS = {
  fight: (s: GameState) => clamp(0.35 + perksOf(s).combat * 0.6 + gearPerks(s).combat * 0.5 + sk(s, "fighting") * 0.05 + (s.hero?.level ?? 0) * 0.02, 0.08, 0.92) as number,
  rescue: (s: GameState) => clamp(0.4 + perksOf(s).rescue * 0.6 + gearPerks(s).rescue * 0.5 + sk(s, "intelligence") * 0.03 + s.fitness * 0.01, 0.08, 0.92) as number,
  brains: (s: GameState) => clamp(0.3 + sk(s, "intelligence") * 0.07 + sk(s, "technology") * 0.05 + sk(s, "coding") * 0.04, 0.08, 0.92) as number,
  sneak: (s: GameState) => clamp(0.35 + perksOf(s).stealth * 0.5 + gearPerks(s).stealth * 0.5 + gearPerks(s).crime * 0.6 + sk(s, "discipline") * 0.04, 0.08, 0.92) as number,
  talk: (s: GameState) => clamp(0.35 + sk(s, "charisma") * 0.07 + perksOf(s).talk / 40, 0.08, 0.92) as number,
};

// ---------------------------------------------------------------------------------------------------------------
// Definitions.
// ---------------------------------------------------------------------------------------------------------------

export interface ArcCtx { ev?: StoryEvent; run: ArcRun }
export interface ChoiceResult { text: string; next: number | null; ending?: string }
export interface ArcChoice {
  id: string;
  label: string;
  hint: string;
  /** Reason it can't be picked right now, or null. */
  locked?: (s: GameState) => string | null;
  /** Played as a mini-game: its kind, a theme line and the odds that set its difficulty. */
  game?: { kind: MiniGameKind; theme: string; odds: (s: GameState) => number };
  resolve: (s: GameState, won: boolean, rng: () => number) => ChoiceResult;
}
export interface Chapter {
  title: string;
  speaker: string;
  speakerId?: string;
  alignment: "Hero" | "Villain";
  /** What makes this chapter happen (shown in the journal while you wait). */
  hint: string;
  when: (s: GameState, ctx: ArcCtx) => boolean;
  /** Something that happens as the chapter opens (damage, a call...). Returns a log line. */
  onShow?: (s: GameState) => string;
  text: (s: GameState) => string;
  choices: ArcChoice[];
}
export interface ArcDef {
  id: ArcId;
  title: string;
  kind: "Business" | "Hero" | "Underworld" | "Mystery" | "Family" | "Prison";
  blurb: string;
  /** What starts it (shown before it starts, so players can go looking). */
  trigger: string;
  start: (s: GameState, ev?: StoryEvent) => boolean;
  /** The world moved on: end the arc early with this line. */
  abort?: (s: GameState) => string | null;
  chapters: Chapter[];
}

const after = (days: number) => (s: GameState, c: ArcCtx) => s.day - c.run.stepDay >= days;
const locked = (cond: boolean, why: string) => (cond ? null : why);

const RACKET: ArcDef = {
  id: "racket", title: "Protection", kind: "Business",
  blurb: "The Elbow Clan wants a cut of everything that makes money in Hyperton. Including yours.",
  trigger: "Own a business or a company for a while.",
  start: (s, ev) => ownsBusiness(s) && (!ev || ev.kind === "visit") && s.day >= 8 && flag(s, "elbow_broken") === 0 && (s.day * 7 + s.hour) % 9 === 0,
  abort: (s) => (flag(s, "elbow_broken") ? "With the Elbow Clan broken, nobody comes to collect. The racket is over." : !ownsBusiness(s) ? "You don't own anything worth squeezing any more. The Clan loses interest." : null),
  chapters: [
    {
      title: "A visit from the Clan", speaker: "Elbow Clan courier", speakerId: "the-elbow", alignment: "Villain", hint: "",
      when: () => true,
      text: (s) => `A young man in a black jacket buys nothing at ${bizName(s)}. On his way out he presses an elbow-shaped brand into the counter, still warm. "Two hundred and fifty a week keeps the windows in one piece," he says. "The Elbow looks after people who pay."`,
      choices: [
        { id: "pay", label: "Pay up", hint: "$250 now. They'll be back for more", locked: (s) => locked(canPay(s, 250), "You can't cover $250"),
          resolve: (s) => { pay(s, 250); setFlag(s, "racket_paid"); return { text: "You count it out. He doesn't count it again. That's somehow worse.", next: 2 }; } },
        { id: "refuse", label: "Show him the door", hint: "They'll test you", resolve: (s) => { setFlag(s, "racket_refused"); return { text: "\"Shame,\" he says, and he means it as a promise.", next: 1 }; } },
        { id: "fight", label: "Run him off", hint: "Fight. Win, and the Clan notices you", locked: (s) => locked(hasEdge(s), "You need a power, combat gear or real fighting skill"),
          game: { kind: "reaction", theme: "Get him out before his friends arrive", odds: ODDS.fight },
          resolve: (s, won) => {
            if (!won) { s.health = clamp(s.health - 15); shopHit(s, 200, 10); return { text: "He's better than he looked. You wake up behind your own counter. Health −15.", next: 1 }; }
            setFlag(s, "elbow_humiliated"); fame(s, 3); shiftKarma(s, 2, "Stood up to the Clan");
            return { text: "He leaves faster than he came, minus a tooth. The Elbow Clan will hear about this.", next: null, ending: "You ran the Clan's courier out of your shop." };
          } },
        { id: "turf", label: "Tell him whose turf this is", hint: "Your crime ring's name carries weight", locked: (s) => locked(!!s.crime?.org, "You need your own organisation"),
          resolve: (s) => {
            const org = s.crime!.org!;
            if (org.influence >= 40) { s.crime = { ...s.crime!, org: { ...org, rivalry: clamp(org.rivalry + 10) } }; return { text: `He hears "${org.name}" and goes pale. He apologises to your counter. Rivalry with the Clan +10.`, next: null, ending: `${org.name}'s name kept the Clan away.` }; }
            return { text: `He laughs. "${org.name}? Never heard of them."`, next: 1 };
          } },
      ],
    },
    {
      title: "Broken glass", speaker: "Elbow Clan courier", speakerId: "the-elbow", alignment: "Villain", hint: "A few days after you say no.",
      when: after(3),
      onShow: (s) => { const where = shopHit(s, 400, 15); return `Overnight someone smashes ${where}'s windows and spray-paints an elbow on the shutters. $400 of damage, reputation −15.`; },
      text: (s) => `${bizName(s)} opens to broken glass and a painted elbow. A note under the door: "Last chance. $500, or next time it's the stock."`,
      choices: [
        { id: "guards", label: "Hire Ironclad Security", hint: "$1,200. Expensive, legal, boring", locked: (s) => locked(canPay(s, 1200), "You can't afford $1,200"),
          resolve: (s) => { pay(s, 1200); setFlag(s, "security"); return { text: "Two enormous guards in grey suits start standing outside. The Clan tests them once and goes elsewhere.", next: null, ending: "Ironclad Security keeps the Clan out." }; } },
        { id: "police", label: "Report it to the police", hint: "Unless the police are already curious about you", resolve: (s) => {
          shiftKarma(s, 1, "Reported the Clan");
          if ((s.crime?.wanted ?? 0) >= 40) { wanted(s, 10); return { text: "The detective takes your statement, then looks at you a little too long. \"Have we met?\" Police attention +10.", next: null, ending: "The police came. They noticed you, too." }; }
          return { text: "A patrol car parks outside for a week. The Clan doesn't like an audience.", next: null, ending: "The police scared the Clan off." };
        } },
        { id: "pay", label: "Pay the $500", hint: "And then the next thing they ask", locked: (s) => locked(canPay(s, 500), "You can't cover $500"),
          resolve: (s) => { pay(s, 500); setFlag(s, "racket_paid"); return { text: "The courier counts it this time, slowly, in front of your customers.", next: 2 }; } },
        { id: "wait", label: "Wait for them tonight", hint: "Fight on your own ground", locked: (s) => locked(hasEdge(s), "You need a power, combat gear or real fighting skill"),
          game: { kind: "reaction", theme: "Three of them, in the dark, with bats", odds: (s) => ODDS.fight(s) - 0.05 },
          resolve: (s, won) => {
            if (!won) { s.health = clamp(s.health - 20); return { text: "There were more of them than you planned for. Health −20. They'll be back.", next: 1 }; }
            setFlag(s, "elbow_humiliated"); fame(s, 4); shiftKarma(s, 2, "Defended your shop");
            return { text: "Three of the Clan's boys limp away into the night. The shutters stay unpainted after that.", next: null, ending: "You beat the Clan's crew on your own doorstep." };
          } },
      ],
    },
    {
      title: "The ask grows", speaker: "Elbow Clan accountant", speakerId: "the-elbow", alignment: "Villain", hint: "A week or so of paying.",
      when: after(7),
      text: (s) => `The courier is back with someone older, who smiles too much. "You're a reliable partner. So we'd like ${bizName(s)} to look after some of our money. It comes in dirty, it goes out clean, and you keep ten percent."`,
      choices: [
        { id: "launder", label: "Wash their money", hint: "+$1,500. Bad karma; the books won't hide it forever", resolve: (s, _w, rng) => {
          s.money += 1500; setFlag(s, "laundering"); recordDeed(s, "laundering", "Laundered the Clan's money", 3, rng);
          return { text: "The money goes through your books like water through a sieve. Your cut is $1,500. You sleep a little worse.", next: null, ending: "You're the Clan's laundry now." };
        } },
        { id: "refuse", label: "Refuse", hint: "They'll go back to threats", resolve: () => ({ text: "The accountant stops smiling. That's worse than the smile.", next: 1 }) },
        { id: "inform", label: "Tip off Power Watch", hint: "Good karma. Helps whoever takes on the Clan", resolve: (s) => {
          setFlag(s, "elbow_informant"); bumpFlag(s, "elbow_weakened"); shiftKarma(s, 5, "Informed on the Clan");
          return { text: "You make one anonymous call. Next week three couriers are picked up in a single raid.", next: null, ending: "Your tip-off took three of the Clan off the street." };
        } },
      ],
    },
  ],
};

const ELBOW: ArcDef = {
  id: "elbow", title: "The Elbow Clan", kind: "Hero",
  blurb: "Hyperton's ninja syndicate runs on fear. A masked hero is bad for business.",
  trigger: "As a masked hero, win scanner calls (or humiliate the Clan, or inform on them).",
  start: (s, ev) => isHero(s) && flag(s, "elbow_broken") === 0 && ((ev?.kind === "mission" && (ev.wins ?? 0) > 0 && (s.hero?.patrol?.done ?? 0) >= 4) || flag(s, "elbow_humiliated") > 0 || flag(s, "elbow_informant") > 0),
  chapters: [
    {
      title: "A blade in the door", speaker: "The Elbow Clan", speakerId: "the-elbow", alignment: "Villain", hint: "",
      when: () => true,
      text: (s) => `There's a throwing star in your front door, pinning a strip of black silk. Stitched into it: "${mask(s).toUpperCase()}. STAY OFF OUR STREETS." They know where you live. Or they're guessing well.`,
      choices: [
        { id: "study", label: "Study the steel", hint: "Brains: trace where it was forged", game: { kind: "sequence", theme: "Match the forge marks", odds: ODDS.brains },
          resolve: (s, won) => { if (won) setFlag(s, "elbow_lead"); return { text: won ? "The steel is from a foundry by the docks that closed ten years ago. Someone is using it again." : "It's a throwing star. It is sharp. That's all you learn.", next: 1 }; } },
        { id: "leadtool", label: "Ask Leadtool", hint: "He knows everyone. He tells everyone", resolve: (s) => {
          setFlag(s, "leadtool_ally");
          return { text: "\"Ooh, the Elbow! Big fan of their branding.\" He turns the star over. \"I'm in. Do I get a cape? I'm getting a cape.\" Leadtool will back you up.", next: 1 };
        } },
        { id: "ignore", label: "Ignore it", hint: "They'll come anyway, stronger", resolve: (s) => { setFlag(s, "elbow_strong"); return { text: "You put the star in a drawer next to everything else you don't want to think about.", next: 1 }; } },
      ],
    },
    {
      title: "Hostages at the docks", speaker: "Police scanner", alignment: "Hero", hint: "Go downtown at night, or answer your next scanner call.",
      when: (s, c) => s.day - c.run.stepDay >= 1 && ((c.ev?.kind === "visit" && c.ev.place === "downtown" && night(s)) || c.ev?.kind === "mission"),
      text: () => "The scanner crackles: \"All units, hostages at the old foundry warehouse. Masked suspects. Elbow Clan colours.\" You're closer than any patrol car.",
      choices: [
        { id: "fast", label: "Go in fast", hint: "Fight", game: { kind: "reaction", theme: "Take down the guards before they react", odds: (s) => ODDS.fight(s) + (flag(s, "elbow_lead") ? 0.08 : 0) - (flag(s, "elbow_strong") ? 0.08 : 0) },
          resolve: (s, won) => won
            ? (bumpFlag(s, "elbow_weakened"), fame(s, 6), shiftKarma(s, 4, "Freed the foundry hostages"), { text: "Six guards down before the first one shouts. The hostages walk out to cameras and blankets.", next: 2 })
            : (fame(s, -4), s.health = clamp(s.health - 15), shiftKarma(s, -2, "Hostages hurt on your watch"), { text: "They were ready for you. Two hostages are hurt getting out. Health −15, fame −4.", next: 2 }) },
        { id: "free", label: "Get the hostages out first", hint: "Rescue", game: { kind: "timing", theme: "Cut the ropes while the guards look away", odds: (s) => ODDS.rescue(s) + (flag(s, "leadtool_ally") ? 0.08 : 0) },
          resolve: (s, won) => won
            ? (bumpFlag(s, "elbow_weakened"), fame(s, 5), shiftKarma(s, 5, "Freed the foundry hostages"), { text: "Every hostage is out the back before the Clan notices. They come back to an empty room and a very angry boss.", next: 2 })
            : (fame(s, -3), shiftKarma(s, -1, "A rescue that went wrong"), { text: "A guard spots you halfway through. You get most of them out. Most.", next: 2 }) },
        { id: "talk", label: "Negotiate", hint: "Talk", game: { kind: "timing", theme: "Hold your nerve: keep your voice steady", odds: ODDS.talk },
          resolve: (s, won) => won
            ? (fame(s, 4), shiftKarma(s, 3, "Talked down a hostage-taking"), { text: "You talk for an hour. They let the hostages go one by one, and then they let themselves get arrested.", next: 2 })
            : ({ text: "They stop listening and start shouting. The police storm it in the end. Nobody dies. Nobody thanks you.", next: 2 }) },
      ],
    },
    {
      title: "The mole", speaker: "Sentinel", speakerId: "sentinel", alignment: "Hero", hint: "A few days after the docks.",
      when: after(3),
      text: (s) => `Sentinel lands beside you on a rooftop and hands you a file. "The Clan knew where the police would be. Every time. Someone at Power Watch is selling us out, ${mask(s)}. I have a name. I'd rather you decide what to do with it."`,
      choices: [
        { id: "expose", label: "Expose them publicly", hint: "Fame. The Clan loses its eyes", resolve: (s) => {
          setFlag(s, "mole_exposed"); bumpFlag(s, "elbow_weakened"); fame(s, 5);
          news(s, "Power Watch analyst arrested for leaking to the Elbow Clan", "A Power Watch analyst was arrested on Tuesday, accused of passing hero locations to the Elbow Clan. The tip came from a masked hero.", "mole");
          return { text: "By morning it's on every channel. The Clan has gone blind.", next: 3 };
        } },
        { id: "turn", label: "Turn them: feed the Clan lies", hint: "Good karma. Better odds when you face the Elbow", resolve: (s) => {
          setFlag(s, "mole_turned"); shiftKarma(s, 2, "Turned the mole");
          return { text: "The analyst cries, then agrees. From now on the Clan gets exactly the information you want it to.", next: 3 };
        } },
        { id: "blackmail", label: "Keep the name for yourself", hint: "Bad karma. A friend inside Power Watch is useful", locked: (s) => locked(karmaOf(s).karma <= 20, "You're too decent for this (karma above 20)"),
          resolve: (s, _w, rng) => {
            setFlag(s, "mole_owned"); recordDeed(s, "blackmail", "Blackmailed a Power Watch analyst", 2, rng); wanted(s, -20);
            if (s.hero) s.hero = { ...s.hero, heat: Math.max(0, (s.hero.heat ?? 0) - 20) };
            return { text: "Sentinel watches you pocket the file. He doesn't say anything. He doesn't have to. (Police attention and heat −20.)", next: 3 };
          } },
      ],
    },
    {
      title: "The Elbow", speaker: "The Elbow", speakerId: "the-elbow", alignment: "Villain", hint: "Go downtown at night once you're ready.",
      when: (s, c) => s.day - c.run.stepDay >= 2 && c.ev?.kind === "visit" && night(s) && ["downtown", "scrapyard", "hideout"].includes(c.ev.place ?? ""),
      text: (s) => {
        const w = flag(s, "elbow_weakened");
        return `He's waiting on a crane above the docks, two swords across his back, exactly as tall as the stories say. "${mask(s)}. ${w === 0 ? "You've cost me nothing yet. Let's keep it that way" : w === 1 ? "You cost me a warehouse full of good men" : "You've cost me a fortune and half my Clan"}. Let's settle it."`;
      },
      choices: [
        { id: "duel", label: "Fight him", hint: "The hardest fight in the city", game: { kind: "reaction", theme: "The Elbow is faster than anyone you've fought",
          odds: (s) => ODDS.fight(s) - 0.2 + flag(s, "elbow_weakened") * 0.08 + (flag(s, "mole_turned") ? 0.1 : 0) + (flag(s, "leadtool_ally") ? 0.06 : 0) - (flag(s, "elbow_strong") ? 0.08 : 0) },
          resolve: (s, won) => {
            if (!won) { s.health = clamp(s.health - 30); return { text: "You lose. He lets you live, which is the worst part. \"Come back when you're worth killing.\" Health −30.", next: 3 }; }
            setFlag(s, "elbow_broken"); fame(s, 15); shiftKarma(s, 6, "Broke the Elbow Clan"); s.reputation = clamp(s.reputation + 5);
            news(s, `The Elbow defeated: ${mask(s)} breaks the Clan`, `The leader of the Elbow Clan was found tied to a crane at the docks this morning, his swords bent into a bow. Police are rounding up the rest of the syndicate.`, "elbow-down", "herowatch");
            return { text: "It takes everything you have. At the end he's hanging from the crane hook and the sirens are coming. The Elbow Clan is finished.", next: null, ending: `${mask(s)} broke the Elbow Clan.` };
          } },
        { id: "sentinel", label: "Signal Sentinel", hint: "Safe. He gets the headline", locked: (s) => locked(karmaOf(s).karma >= 15, "Sentinel only answers people he trusts (karma 15+)"),
          resolve: (s) => { setFlag(s, "elbow_broken"); fame(s, 3); shiftKarma(s, 2, "Brought Sentinel in");
            news(s, "Sentinel takes down the Elbow", "Sentinel captured the leader of the Elbow Clan at the docks overnight. He credited \"a friend who did the hard part\".", "elbow-sentinel", "herowatch");
            return { text: "A red cape fills the sky. The fight is over in twelve seconds. Sentinel nods at you before he leaves: \"Your win. Not mine.\"", next: null, ending: "Sentinel and you broke the Elbow Clan." }; } },
      ],
    },
  ],
};

const CLAN: ArcDef = {
  id: "clan", title: "Clan Wars", kind: "Underworld",
  blurb: "There's only room for one crown in Hyperton's underworld, and the Elbow is wearing it.",
  trigger: "Found a crime organisation.",
  start: (s, ev) => !!s.crime?.org && (ev?.kind === "org" || (ev?.kind === "crime" && (s.crime?.rep ?? 0) >= 40)),
  abort: (s) => (!s.crime?.org ? "Without an organisation, the war isn't yours to fight." : null),
  chapters: [
    {
      title: "Tribute", speaker: "The Elbow", speakerId: "the-elbow", alignment: "Villain", hint: "",
      when: () => true,
      text: (s) => `A sword pins a letter to ${s.crime?.org?.name ?? "your"} HQ's door. "New crews pay tribute: a fifth of everything. Or new crews stop being crews. — E."`,
      choices: [
        { id: "pay", label: "Pay the fifth", hint: "Peace, for now. Less income", resolve: (s) => { setFlag(s, "clan_vassal"); const o = s.crime!.org!; s.crime = { ...s.crime!, org: { ...o, rivalry: clamp(o.rivalry - 20), influence: clamp(o.influence - 5) } }; return { text: "You send the money. The Clan's tags stop appearing on your walls.", next: 1 }; } },
        { id: "refuse", label: "Send the sword back", hint: "War. Rivalry +15", resolve: (s) => { const o = s.crime!.org!; s.crime = { ...s.crime!, org: { ...o, rivalry: clamp(o.rivalry + 15) } }; return { text: "You send the sword back, snapped in two. Everyone in the hideout goes very quiet.", next: 1 }; } },
        { id: "work", label: "Offer to work for them", hint: "+$600. Bad karma. Their protection", resolve: (s, _w, rng) => { s.money += 600; setFlag(s, "clan_worked"); recordDeed(s, "clan", "Ran jobs for the Elbow Clan", 2, rng); return { text: "The Clan sends you a job, then another. The pay is good. The work is ugly.", next: 1 }; } },
      ],
    },
    {
      title: "A rat in the crew", speaker: "Your lieutenant", alignment: "Villain", hint: "About a week later.",
      when: after(5),
      onShow: (s) => { wanted(s, 10); return "Police raid one of your stash houses. They knew exactly where to look. Police attention +10."; },
      text: (s) => `"Somebody's talking," your lieutenant says. "The cops knew which door, which night. It's one of ours, boss." ${s.crime?.org?.members?.length ? `There are ${s.crime.org.members.length} people in ${s.crime.org.name}. One of them is lying.` : "It's a small crew. That makes it worse."}`,
      choices: [
        { id: "find", label: "Find the rat", hint: "Brains: match their stories", game: { kind: "sequence", theme: "Line up the alibis", odds: ODDS.brains },
          resolve: (s, won) => {
            const o = s.crime!.org!;
            if (won) { s.crime = { ...s.crime!, org: { ...o, members: o.members.map((m) => ({ ...m, loyalty: clamp(m.loyalty + 10) })) } }; wanted(s, -10); return { text: "It's the new driver. You find the wire under his seat. The crew watches you decide and respects you for deciding quietly.", next: 2 }; }
            wanted(s, 10); return { text: "You accuse the wrong person. The real rat keeps talking. Police attention +10.", next: 2 };
          } },
        { id: "example", label: "Make an example of someone", hint: "Fear works. Very bad karma", resolve: (s, _w, rng) => {
          const o = s.crime!.org!; s.crime = { ...s.crime!, org: { ...o, members: o.members.map((m) => ({ ...m, loyalty: clamp(m.loyalty + 15) })) } }; wanted(s, -10);
          recordDeed(s, "example", "Made an example of a crew member", 4, rng);
          return { text: "Nobody talks to the police after that. Nobody talks much at all.", next: 2 };
        } },
        { id: "lowkey", label: "Lie low for a while", hint: "Lose influence, lose heat", resolve: (s) => { const o = s.crime!.org!; s.crime = { ...s.crime!, org: { ...o, influence: clamp(o.influence - 8) } }; wanted(s, -8); return { text: "You shut everything down for a fortnight. The rat has nothing to report.", next: 2 }; } },
      ],
    },
    {
      title: "Turf war", speaker: "The Elbow Clan", speakerId: "the-elbow", alignment: "Villain", hint: "Visit your hideout or HQ when you're ready to move.",
      when: (s, c) => s.day - c.run.stepDay >= 3 && c.ev?.kind === "visit" && ["hideout", "orghq"].includes(c.ev.place ?? ""),
      text: () => "Your scouts have found the Clan's warehouse by the rail yard: guns, cash, and the ledger that says who owes them what. Take it, and half the city's crooks owe YOU.",
      choices: [
        { id: "hit", label: "Hit the warehouse", hint: "Fight. Win: territory and influence", game: { kind: "reaction", theme: "Clear the warehouse floor", odds: (s) => ODDS.fight(s) + (s.crime?.org?.members?.length ?? 0) * 0.03 },
          resolve: (s, won) => {
            const o = s.crime!.org!;
            if (won) {
              const add = ["downtown", "pawnshop", "restaurant", "salon", "park", "techhub", "shop"].find((p) => !o.territory.includes(p));
              s.crime = { ...s.crime!, org: { ...o, influence: clamp(o.influence + 15), territory: add ? [...o.territory, add] : o.territory } };
              bumpFlag(s, "elbow_weakened"); s.money += 1200;
              return { text: `You walk out with the ledger and $1,200. ${add ? `${o.name} now runs ${add}.` : ""} The Clan is bleeding.`, next: 3 };
            }
            s.health = clamp(s.health - 15);
            s.crime = { ...s.crime!, org: { ...o, members: o.members.slice(0, -1) } };
            return { text: "It was a trap. You lose someone getting out. Health −15.", next: 3 };
          } },
        { id: "bribe", label: "Buy their lieutenant", hint: "$2,000. Quieter", locked: (s) => locked(canPay(s, 2000), "You need $2,000"),
          resolve: (s) => { pay(s, 2000); bumpFlag(s, "elbow_weakened"); const o = s.crime!.org!; s.crime = { ...s.crime!, org: { ...o, influence: clamp(o.influence + 10) } }; return { text: "The Clan's second-in-command starts making very bad decisions on purpose.", next: 3 }; } },
        { id: "back", label: "Back off", hint: "Pay tribute after all", resolve: (s) => { setFlag(s, "clan_vassal"); return { text: "You tell the crew to stand down. Some of them don't look at you the same.", next: null, ending: `${s.crime?.org?.name ?? "Your crew"} pays tribute to the Clan.` }; } },
      ],
    },
    {
      title: "A seat at the table", speaker: "Hyperton's underworld", alignment: "Villain", hint: "Once the Elbow Clan is broken (by anyone) or badly weakened.",
      when: (s, c) => flag(s, "elbow_broken") > 0 || (flag(s, "elbow_weakened") >= 2 && s.day - c.run.stepDay >= 5),
      text: (s) => flag(s, "elbow_broken")
        ? `The Elbow is gone. Every crew in the city is waiting to see who fills the gap. They're all looking at ${s.crime?.org?.name ?? "you"}.`
        : `The Clan is limping. Its lieutenants call a meeting in a closed restaurant and leave a chair empty, for you.`,
      choices: [
        { id: "throne", label: "Take the crown", hint: "Run the underworld. Very bad karma", resolve: (s, _w, rng) => {
          const o = s.crime!.org!; s.crime = { ...s.crime!, rep: clamp(s.crime!.rep + 20), org: { ...o, influence: 100, rivalry: 0 } };
          setFlag(s, "kingpin"); recordDeed(s, "kingpin", "Took over the underworld", 4, rng);
          return { text: `Every crew in Hyperton pays ${o.name} now. You are the thing parents warn their children about.`, next: null, ending: `${o.name} rules the underworld.` };
        } },
        { id: "legit", label: "Cash out and go straight", hint: "Big payout. Good karma. Police lose interest", resolve: (s) => {
          const o = s.crime!.org!; const take = 3000 + o.members.length * 800 + o.territory.length * 600;
          s.money += take; wanted(s, -30); setFlag(s, "went_legit"); shiftKarma(s, 12, "Walked away from the crown");
          s.crime = { ...s.crime!, org: null };
          return { text: `You sell your territory to the highest bidders and walk away with $${take.toLocaleString()}. ${o.name} is a name nobody uses any more.`, next: null, ending: "You walked away from the underworld." };
        } },
      ],
    },
  ],
};

const GLIMMER: ArcDef = {
  id: "glimmer", title: "The Superconductor", kind: "Business",
  blurb: "Glimmer Labs says it has a room-temperature superconductor. Somebody is selling the plans.",
  trigger: "Found a tech company, or steal R&D data.",
  start: (s, ev) => (ev?.kind === "company") || (ev?.kind === "crime" && ev.tag === "datatheft" && !!ev.ok),
  chapters: [
    {
      title: "Stolen schematics", speaker: "A Glimmer Labs engineer", alignment: "Villain", hint: "",
      when: () => true,
      text: (s) => `A nervous man in a Glimmer Labs lanyard sits down next to you. "I hear you're building things${s.empire?.venture ? ` at ${s.empire.venture.name}` : ""}. I have the superconductor schematics. All of them. Five thousand dollars and they're yours."`,
      choices: [
        { id: "buy", label: "Buy the schematics", hint: "$5,000. Your company leaps ahead. Bad karma, legal risk", locked: (s) => locked(canPay(s, 5000), "You need $5,000"),
          resolve: (s, _w, rng) => {
            pay(s, 5000); setFlag(s, "stolen_tech"); recordDeed(s, "espionage", "Bought stolen Glimmer schematics", 3, rng);
            const v = s.empire?.venture;
            if (v) { s.empire = { ...s.empire!, venture: { ...v, profit: v.profit + 900 } }; return { text: `Your engineers stop asking where the files came from after the first hour. ${v.name} earns $900 a day more.`, next: 1 }; }
            s.money += 9000; return { text: "You don't have a company to use them, so you sell them on to a man in a car park for $9,000.", next: 1 };
          } },
        { id: "refuse", label: "Walk away", hint: "Nothing happens. Probably", resolve: () => ({ text: "He looks disappointed and a little relieved. You never see him again.", next: null, ending: "You walked away from the stolen schematics." }) },
        { id: "warn", label: "Warn Glimmer Labs", hint: "Good karma. Friends in high places", resolve: (s) => { setFlag(s, "glimmer_ally"); shiftKarma(s, 6, "Warned Glimmer about a leak"); return { text: "Glimmer's head of security thanks you personally. \"We won't forget this.\"", next: 2 }; } },
      ],
    },
    {
      title: "The lawsuit", speaker: "Glimmer Labs' lawyers", alignment: "Villain", hint: "A couple of weeks after the deal.",
      when: (s, c) => flag(s, "stolen_tech") > 0 && after(12)(s, c),
      text: (s) => `A courier hands you forty pages. Glimmer Labs is suing ${s.empire?.venture?.name ?? "you"} for industrial espionage, and their lawyers have a photo of you and the engineer.`,
      choices: [
        { id: "settle", label: "Settle", hint: "Pay to make it go away", locked: (s) => locked(canPay(s, 15000), "Settling costs $15,000"), resolve: (s) => { pay(s, 15000); return { text: "You sign a gag order and a very large cheque. It's over.", next: null, ending: "You paid Glimmer to go away." }; } },
        { id: "court", label: "Fight it in court", hint: "Brains. Lose, and the company takes the hit", game: { kind: "sequence", theme: "Pick apart their evidence", odds: (s) => ODDS.brains(s) - 0.05 },
          resolve: (s, won) => {
            const v = s.empire?.venture;
            if (won) return { text: "Their photo turns out to be inadmissible. The judge throws it out. You get away with it, this time.", next: null, ending: "You beat Glimmer in court." };
            if (v) s.empire = { ...s.empire!, venture: { ...v, profit: Math.max(0, v.profit - 900), mood: Math.max(0.6, v.mood * 0.7) } };
            s.money -= Math.min(s.money, 6000);
            news(s, "Glimmer wins espionage case", `A court found that stolen Glimmer Labs designs were used by ${v?.name ?? "a local firm"}. Damages were awarded.`, "glimmer-court", "market-ledger");
            return { text: "You lose. Damages, legal fees, and every investor reads about it. The company loses its stolen edge.", next: null, ending: "Glimmer won. Everyone knows." };
          } },
        { id: "burn", label: "Make the evidence disappear", hint: "Crime. Break into their legal office", locked: (s) => locked(hasEdge(s) || gearPerks(s).crime > 0, "You'd need a power or burglary gear"),
          game: { kind: "sequence", theme: "Crack the filing-room lock", odds: ODDS.sneak },
          resolve: (s, won, rng) => {
            if (won) { recordDeed(s, "burglary", "Burgled Glimmer's lawyers", 3, rng); return { text: "The photo, the negatives and the backup drive leave in your bag. The case collapses for lack of evidence.", next: null, ending: "The evidence went missing." }; }
            const line = arrest(s, { name: "burglary", severity: 4, framed: false }, "The alarm was silent. The police were not.");
            return { text: `Caught in the filing room. ${line}`, next: null, ending: "Caught burgling Glimmer's lawyers." };
          } },
      ],
    },
    {
      title: "Partnership", speaker: "Dr. Amara Voss, Glimmer Labs", alignment: "Hero", hint: "About a week after your warning.",
      when: (s, c) => flag(s, "glimmer_ally") > 0 && after(6)(s, c),
      text: () => "Glimmer's founder invites you up to the forty-first floor. \"The leak was real. You stopped it. So, I owe you. A partnership, or something more... personal. I've got one working coil. Just one.\"",
      choices: [
        { id: "jv", label: "A joint venture", hint: "Your company earns more", locked: (s) => locked(!!s.empire?.venture, "You need your own company"),
          resolve: (s) => { const v = s.empire!.venture!; s.empire = { ...s.empire!, venture: { ...v, profit: v.profit + 600, mood: Math.min(1.6, v.mood + 0.15) } }; return { text: `${v.name} and Glimmer announce a partnership. Profit +$600 a day, and the market loves it.`, next: null, ending: "Partners with Glimmer Labs." }; } },
        { id: "coil", label: "The coil", hint: "A piece of gear like nothing else", resolve: (s) => { s.inventory = [...s.inventory, makeGear("coil", s)]; return { text: "A palm-sized coil, humming, cold as ice. Plug it into anything you wear and it just works better.", next: null, ending: "You own the only working superconductor coil." }; } },
      ],
    },
  ],
};

const COIN: ArcDef = {
  id: "coin", title: "The Founders' Coin", kind: "Mystery",
  blurb: "The pawn shop's 'replica' city coin has a map on its rim.",
  trigger: "Buy the city coin at the pawn shop and examine it closely.",
  start: (s) => flag(s, "coin_genuine") > 0,
  chapters: [
    {
      title: "Not a replica", speaker: "Prof. Ines Hale, city archivist", alignment: "Hero", hint: "",
      when: () => true,
      text: () => "The archivist turns the coin under a lamp for a long time. \"This is one of the twelve founders' coins. The rim isn't decoration. It's a map of the tunnels under Downtown, from before the city was built on top of them.\"",
      choices: [
        { id: "follow", label: "Follow the map", hint: "Go downtown at night", resolve: () => ({ text: "You trace the rim onto a modern map. The tunnels start under the old fountain.", next: 1 }) },
        { id: "sell", label: "Sell it to a collector", hint: "+$900", resolve: (s) => { s.money += 900; return { text: "A collector pays $900 without blinking, which means it was worth much more.", next: null, ending: "You sold the founders' coin." }; } },
        { id: "museum", label: "Donate it to the city museum", hint: "Good karma, a little fame", resolve: (s) => { s.reputation = clamp(s.reputation + 5); shiftKarma(s, 4, "Donated the founders' coin"); return { text: "It goes in a glass case with your name on a small brass plaque.", next: null, ending: "The founders' coin is in the museum." }; } },
      ],
    },
    {
      title: "Under the old city", speaker: "The tunnels", alignment: "Hero", hint: "Go downtown at night.",
      when: (s, c) => c.ev?.kind === "visit" && c.ev.place === "downtown" && night(s),
      text: () => "Behind a rusted grate under the fountain, the founders' tunnels run off into the dark. Old traps, older bricks, and footprints that aren't yours.",
      choices: [
        { id: "alone", label: "Go down alone", hint: "Dodge the old traps", game: { kind: "timing", theme: "Time your steps past the swinging blades", odds: (s) => clamp(0.4 + s.fitness * 0.012 + sk(s, "intelligence") * 0.04 + perksOf(s).travel * 0.1, 0.1, 0.9) },
          resolve: (s, won) => won ? (setFlag(s, "vault_found"), { text: "At the end of the tunnel: a round iron door with a coin-shaped slot.", next: 2 }) : (s.health = clamp(s.health - 15), { text: "A floor stone drops. So do you. You climb out bruised and try again another night. Health −15.", next: 1 }) },
        { id: "leadtool", label: "Bring Leadtool", hint: "Easy. Loud", resolve: (s) => {
          setFlag(s, "vault_found"); if (s.hero) s.hero = { ...s.hero, exposure: clamp(s.hero.exposure + 5) };
          return { text: "Leadtool walks through every trap, regenerating as he goes, narrating. At the end: an iron door. And probably a podcast episode.", next: 2 };
        } },
      ],
    },
    {
      title: "Someone else wants it", speaker: "The Wraith", speakerId: "the-wraith", alignment: "Villain", hint: "The next time you return.",
      when: (s, c) => c.ev?.kind === "visit" && s.day - c.run.stepDay >= 1,
      text: () => "The torches go out. When they come back, the Wraith is between you and the door. \"The founders sealed something down here, little one. I've waited a long time for someone foolish enough to bring the key.\"",
      choices: [
        { id: "fight", label: "Fight for the key", hint: "Very hard", game: { kind: "reaction", theme: "Stay out of the shadows", odds: (s) => ODDS.fight(s) - 0.15 + (karmaOf(s).karma >= 30 ? 0.05 : 0) },
          resolve: (s, won) => won ? (fame(s, 8), { text: "The shadows break like glass. The Wraith is gone, hissing. The door is yours.", next: 3 }) : (setFlag(s, "wraith_has_coin"), s.health = clamp(s.health - 25), { text: "Cold hands, then nothing. You wake up alone and the coin is gone. Health −25.", next: null, ending: "The Wraith took the founders' key." }) },
        { id: "give", label: "Hand it over", hint: "Live. The Wraith owes you", resolve: (s) => {
          setFlag(s, "wraith_has_coin"); shiftKarma(s, -6, "Gave the Wraith the founders' key");
          if (s.hero?.story) s.hero = { ...s.hero, story: { ...s.hero.story, pact: Math.min(5, s.hero.story.pact + 3) } };
          return { text: "\"Wise.\" The Wraith vanishes with the coin. Somewhere a door opens that should have stayed shut. (Villains: the Wraith's shadows cover your next 3 jobs.)", next: null, ending: "The Wraith has the founders' key, and owes you." };
        } },
        { id: "share", label: "Offer to open it together", hint: "A gamble on a monster's word", locked: (s) => locked(karmaOf(s).karma <= -10, "The Wraith only deals with its own kind (karma −10 or lower)"),
          resolve: (s) => { setFlag(s, "wraith_shared"); return { text: "\"Interesting.\" The Wraith steps aside. \"After you.\"", next: 3 }; } },
      ],
    },
    {
      title: "The vault", speaker: "The founders", alignment: "Hero", hint: "",
      when: () => true,
      text: (s) => `The coin turns. The door rolls open on gold bars, the city's lost founding charter, and a journal written in a hand that glows faintly in the dark.${flag(s, "wraith_shared") ? " The Wraith takes the journal before you can stop it, and is gone." : ""}`,
      choices: [
        { id: "city", label: "Give the vault to the city", hint: "Huge good karma, fame and reputation", resolve: (s) => {
          s.reputation = clamp(s.reputation + 12); fame(s, 8); shiftKarma(s, 10, "Returned the founders' vault");
          news(s, "Founders' vault found under Downtown", "A local resident led archivists to a sealed vault holding the city's original charter and gold reserves, which will go on public display.", "vault");
          return { text: "The museum needs three new rooms. Your name goes on one of them.", next: null, ending: "The founders' vault belongs to Hyperton." };
        } },
        { id: "gold", label: "Take the gold", hint: "+$25,000. Bad karma. Someone will notice", resolve: (s, _w, rng) => { s.money += 25000; recordDeed(s, "vault", "Looted the founders' vault", 3, rng); return { text: "You carry it out a few bars at a time over three nights. Your back will never forgive you.", next: null, ending: "You kept the founders' gold." }; } },
        { id: "journal", label: "Read the glowing journal", hint: "Power. Or the start of one", locked: (s) => locked(!flag(s, "wraith_shared"), "The Wraith took the journal"),
          resolve: (s) => {
            if (!s.powers) { awaken(s, "accident"); return { text: "The words crawl off the page and into your hands. Something inside you wakes up. Choose your power in the Powers panel.", next: null, ending: "The founders' journal woke a power in you." }; }
            if (s.hero) s.hero = { ...s.hero, points: s.hero.points + 2, strain: 0 };
            return { text: "The founders knew things about power that nobody does now. +2 skill points.", next: null, ending: "You learned the founders' secrets." };
          } },
      ],
    },
  ],
};

const SIGNAL: ArcDef = {
  id: "signal", title: "The Signal", kind: "Mystery",
  blurb: "At night, a cheap pocket gadget picks up a voice reading numbers.",
  trigger: "Use a working pocket signal gadget (pawn shop) or a police scanner at night.",
  start: (s, ev) => ev?.kind === "used" && (ev.tag === "pawn_gadget" || ev.tag === "scanner") && flag(s, "signal_heard") === s.day + 1,
  chapters: [
    {
      title: "Numbers station", speaker: "A voice on the radio", alignment: "Villain", hint: "Try again another night.",
      when: (s, c) => after(1)(s, c) && night(s),
      text: () => "Static, then a flat voice: \"Lantern. Four. Nine. Nine. Two. Subject twelve unresponsive. Increase dose.\" Then a tone, then numbers, over and over.",
      choices: [
        { id: "decode", label: "Decode it", hint: "Brains", game: { kind: "sequence", theme: "Repeat the number pattern", odds: ODDS.brains },
          resolve: (s, won) => won ? { text: "The numbers are coordinates: a sub-basement under the Research Lab that isn't on any floor plan.", next: 1 } : { text: "The pattern slips away. The voice says something about subject twelve again, then stops. You'll try tomorrow night.", next: 0 } },
        { id: "ignore", label: "Switch it off", hint: "Some things are better not heard", resolve: () => ({ text: "You switch it off. It takes you a long time to fall asleep.", next: null, ending: "You stopped listening." }) },
      ],
    },
    {
      title: "Project Lantern", speaker: "Dr. Lyle Calloway", alignment: "Villain", hint: "Visit the Research Lab.",
      when: (s, c) => c.ev?.kind === "visit" && c.ev.place === "lab",
      text: () => "A lift button that isn't labelled. Below the lab, a man in a spotless coat is waiting. \"You found us. Most volunteers need an invitation. Project Lantern makes powers on purpose. Our subjects sign up. Mostly. Would you like to?\"",
      choices: [
        { id: "volunteer", label: "Volunteer", hint: "Power, at a price. Bad karma: you saw the other beds", resolve: (s) => {
          shiftKarma(s, -5, "Joined Project Lantern"); setFlag(s, "lantern_joined");
          if (!s.powers) { awaken(s, "study"); s.health = clamp(s.health - 20); return { text: "Three days you don't remember. You wake up with your veins glowing faintly, and a power. Health −20. Choose your power in the Powers panel.", next: 2 }; }
          if (s.hero) s.hero = { ...s.hero, points: s.hero.points + 1, strain: 0 }; s.health = clamp(s.health - 10);
          return { text: "They 'tune' you for two days. Your power feels sharper. +1 skill point, health −10.", next: 2 };
        } },
        { id: "break", label: "Come back at night and break in", hint: "Find the files", game: { kind: "sequence", theme: "Bypass the keypad", odds: ODDS.sneak },
          resolve: (s, won) => {
            if (won) { setFlag(s, "lantern_files"); return { text: "Files, photographs, names. Twelve subjects. Most of them never signed anything.", next: 2 }; }
            const line = arrest(s, { name: "trespass", severity: 2, framed: false }, "Lab security was waiting.");
            return { text: `Lab security was waiting. ${line}`, next: 2 };
          } },
        { id: "press", label: "Tell Hyperton Daily", hint: "Good karma. Lantern goes underground", resolve: (s) => {
          setFlag(s, "lantern_exposed"); shiftKarma(s, 6, "Exposed Project Lantern");
          news(s, "Secret power experiments under the Research Lab", "An anonymous source led reporters to a sealed sub-basement where a programme called Project Lantern experimented on volunteers. The lab denies everything.", "lantern");
          return { text: "The story runs on the front page. By the time the police arrive, the sub-basement is empty and smells of bleach.", next: null, ending: "Project Lantern went underground." };
        } },
      ],
    },
    {
      title: "Lantern's subjects", speaker: "Subject twelve", alignment: "Hero", hint: "A few nights later.",
      when: (s, c) => after(2)(s, c) && night(s),
      text: () => "Your phone buzzes with a message from an unknown number: \"They're moving us tonight. Twelve of us. Please.\" Attached: a photo of a van outside the lab.",
      choices: [
        { id: "rescue", label: "Stop the van", hint: "Rescue", game: { kind: "timing", theme: "Get them out before the doors lock", odds: ODDS.rescue },
          resolve: (s, won) => {
            if (!won) { setFlag(s, "lantern_serum"); shiftKarma(s, -2, "The Lantern van got away"); return { text: "The van gets away. A month later, a 'superpower serum' starts selling in back alleys. It works, sometimes.", next: null, ending: "Lantern got away and sells its serum." }; }
            setFlag(s, "lantern_freed"); shiftKarma(s, 8, "Freed Lantern's subjects"); fame(s, 6);
            const names = ["Ivo Marsh", "Della Quint"];
            s.friends = [...s.friends, ...names.filter((n) => !s.friends.some((f) => f.name === n)).map((name) => ({ name, trait: "Lantern survivor", bond: 6, metAt: "Project Lantern", avatar: newNpcAvatar() }))];
            return { text: "Twelve people climb out of the van, blinking. Two of them, Ivo and Della, won't stop thanking you. They're in your contacts now.", next: null, ending: "You freed Project Lantern's subjects." };
          } },
        { id: "sell", label: "Sell Lantern's files instead", hint: "+$4,000. Very bad karma", locked: (s) => locked(flag(s, "lantern_files") > 0, "You'd need their files"),
          resolve: (s, _w, rng) => { s.money += 4000; setFlag(s, "lantern_serum"); recordDeed(s, "lantern", "Sold Project Lantern's research", 4, rng); return { text: "A buyer pays $4,000 for the files. A month later, a 'superpower serum' starts selling in back alleys.", next: null, ending: "You sold Lantern's research." }; } },
      ],
    },
  ],
};

const FAMILY: ArcDef = {
  id: "family", title: "Family Ties", kind: "Family",
  blurb: "Your sibling owes money to the wrong people.",
  trigger: "Have a sibling and some savings, and spend time at home.",
  start: (s, ev) => !!sibling(s) && ev?.kind === "visit" && ev.place === "home" && s.day >= 15 && s.money + (s.savings ?? 0) >= 1500 && (s.day % 6 === 0),
  chapters: [
    {
      title: "A call from home", speaker: "Your sibling", alignment: "Hero", hint: "",
      when: () => true,
      text: (s) => `${sibling(s)!.name.split(" ")[0]} calls, which they never do. "Okay. Don't freak out. I need fifteen hundred dollars. By Friday. I can't tell you why. Please?"`,
      choices: [
        { id: "lend", label: "Send the money", hint: "−$1,500. They'll love you for it", locked: (s) => locked(canPay(s, 1500), "You can't spare $1,500"),
          resolve: (s) => { pay(s, 1500); relTo(s, familyKey(sibling(s)!.name), 10); return { text: "\"You're the best. I'll pay you back. I swear.\" The line goes quiet a little too fast.", next: 1 }; } },
        { id: "ask", label: "Ask what's really going on", hint: "Talk", game: { kind: "timing", theme: "Say the right thing at the right moment", odds: ODDS.talk },
          resolve: (s, won) => won ? (setFlag(s, "shark_known"), relTo(s, familyKey(sibling(s)!.name), 4), { text: "It all comes out: a card game, a loan, a man called Benny Tusk who charges interest by the hour.", next: 1 }) : (relTo(s, familyKey(sibling(s)!.name), -4), { text: "\"Forget it. Forget I called.\" They hang up.", next: 1 }) },
        { id: "no", label: "Say no", hint: "They're an adult", resolve: (s) => { relTo(s, familyKey(sibling(s)!.name), -8); return { text: "\"Right. Of course.\" They hang up. Mum calls an hour later, worried, and you don't know what to tell her.", next: 1 }; } },
      ],
    },
    {
      title: "Benny Tusk", speaker: "Benny Tusk, money lender", alignment: "Villain", hint: "A few days later.",
      when: after(3),
      text: (s) => `A man with gold teeth calls from ${sibling(s)!.name.split(" ")[0]}'s phone. "Your ${(sibling(s)!.relation || "sibling").toLowerCase()} owes me four grand with interest. They're with me now, having a little think about it. You want to help them think faster?"${flag(s, "elbow_broken") ? " His voice wobbles: the people who backed him are in prison now, and he knows you know." : ""}`,
      choices: [
        { id: "payoff", label: "Pay the whole debt", hint: "−$4,000. Over", locked: (s) => locked(canPay(s, 4000), "You need $4,000"),
          resolve: (s) => { pay(s, 4000); relTo(s, familyKey(sibling(s)!.name), 15); return { text: "Benny counts the money twice. Your sibling comes home shaking and hugs you for a full minute.", next: null, ending: "You paid off Benny Tusk." }; } },
        { id: "lean", label: "Lean on him", hint: "Your reputation does the talking. Bad karma", locked: (s) => locked((s.crime?.rep ?? 0) >= 10 || !!s.crime?.org, "You'd need a criminal reputation"),
          resolve: (s) => { shiftKarma(s, -4, "Threatened a loan shark"); if (s.crime) s.crime = { ...s.crime, rep: clamp(s.crime.rep + 3) }; relTo(s, familyKey(sibling(s)!.name), 10); return { text: "You tell Benny who you are and what happens to people who touch your family. The debt is forgiven. Benny moves to another city.", next: null, ending: "Benny Tusk left town in a hurry." }; } },
        { id: "save", label: "Go and get them", hint: "Fight", locked: (s) => locked(hasEdge(s), "You need a power, combat gear or real fighting skill"),
          game: { kind: "reaction", theme: "Get through Benny's muscle", odds: (s) => ODDS.fight(s) + (flag(s, "elbow_broken") ? 0.15 : 0) },
          resolve: (s, won) => won ? (relTo(s, familyKey(sibling(s)!.name), 14), shiftKarma(s, 5, "Rescued your sibling"), setFlag(s, "shark_jailed"), { text: "Benny's men end up in a pile. Benny ends up in a police car. Your sibling ends up on your sofa, eating all your food.", next: null, ending: "Benny Tusk went to prison." })
            : (s.health = clamp(s.health - 15), { text: "There were more of them than you expected. Benny gives you a week. Health −15.", next: 1 }) },
        { id: "police", label: "Call the police", hint: "The legal way", resolve: (s, _w, rng) => {
          if (flag(s, "elbow_broken") || rng() < 0.5) { relTo(s, familyKey(sibling(s)!.name), 8); shiftKarma(s, 2, "Called the police on a loan shark"); return { text: "The police find your sibling at Benny's office, a little scared and very bored. Benny is charged.", next: null, ending: "The police dealt with Benny." }; }
          relTo(s, familyKey(sibling(s)!.name), -6); return { text: "Benny hears the sirens and moves them somewhere else. He calls back angrier.", next: 1 };
        } },
      ],
    },
  ],
};

const BLACKWATER: ArcDef = {
  id: "blackwater", title: "Blackwater", kind: "Prison",
  blurb: "Blackwater Penitentiary has its own laws, and they aren't written down.",
  trigger: "Get sent to prison.",
  start: (_s, ev) => ev?.kind === "prison",
  abort: (s) => (s.law?.custody?.stage !== "prison" ? "You walk out of Blackwater before the yard explodes." : null),
  chapters: [
    {
      title: "Yard politics", speaker: "Marco 'Two-Times' Reyes", alignment: "Villain", hint: "",
      when: () => true,
      text: () => "On your first day in the yard, a man with a tattoo of a clock on his neck sits next to you. \"New fish. You're going to need friends in here. I'm a friend. Friends do each other favours.\"",
      choices: [
        { id: "accept", label: "Accept his protection", hint: "Safe. You'll owe him", resolve: (s) => { setFlag(s, "owes_marco"); shiftKarma(s, -2, "Joined a prison gang"); return { text: "Nobody bothers you after that. Marco smiles at you across the mess hall every day.", next: 1 }; } },
        { id: "quiet", label: "Keep your head down", hint: "Draw no attention", resolve: () => ({ text: "You become very interested in the prison library.", next: 1 }) },
        { id: "stand", label: "Stand up to his crew", hint: "Fight. Earn respect", game: { kind: "reaction", theme: "Three of Marco's crew, no guards watching", odds: ODDS.fight },
          resolve: (s, won) => won ? (setFlag(s, "yard_respect"), { text: "It's over in seconds. After that, the yard gives you space.", next: 1 }) : (s.health = clamp(s.health - 20), { text: "You spend two days in the infirmary. Health −20.", next: 1 }) },
      ],
    },
    {
      title: "The riot", speaker: "Blackwater", alignment: "Villain", hint: "A couple of days later.",
      when: after(2),
      text: (s) => `It starts in the kitchen and spreads in minutes. Smoke, alarms, the gates on C-block jammed open. ${flag(s, "owes_marco") ? "Marco finds you: \"Time for that favour. Hold the door.\"" : "In the chaos, a guard goes down near you."}`,
      choices: [
        { id: "escape", label: "Escape in the chaos", hint: "Freedom. Fugitive status. Bad karma", resolve: (s) => {
          const c = s.law?.custody; if (c) s.law = { ...s.law!, custody: { ...c, stage: "fugitive" }, escapes: (s.law!.escapes ?? 0) + 1 };
          s.location = "downtown"; wanted(s, 90); shiftKarma(s, -5, "Escaped Blackwater");
          return { text: "You go over the wall in a laundry cart. You're free, and every cop in Hyperton has your photo.", next: null, ending: "You escaped Blackwater." };
        } },
        { id: "guard", label: "Protect the guard", hint: "Fight. Win: your sentence is cut", game: { kind: "reaction", theme: "Keep them off the guard", odds: (s) => ODDS.fight(s) + (flag(s, "yard_respect") ? 0.1 : 0) },
          resolve: (s, won) => {
            if (!won) { s.health = clamp(s.health - 20); return { text: "You try. They're too many. You and the guard both end up in the infirmary. Health −20.", next: null, ending: "You tried to help during the riot." }; }
            const c = s.law?.custody; if (c && c.releaseDay > s.day) s.law = { ...s.law!, custody: { ...c, releaseDay: s.day + Math.ceil((c.releaseDay - s.day) * 0.6) } };
            shiftKarma(s, 8, "Protected a guard in the riot");
            return { text: "You stand over the guard until the riot squad arrives. The warden cuts your sentence by 40%.", next: null, ending: "You protected a guard. The warden remembered." };
          } },
        { id: "stay", label: "Stay in your cell", hint: "Nothing changes", resolve: () => ({ text: "You sit on your bunk and wait for it to end. It does, eventually.", next: null, ending: "You sat out the riot." }) },
      ],
    },
  ],
};

const TAKEOVER: ArcDef = {
  id: "takeover", title: "Hostile Takeover", kind: "Business",
  blurb: "Cobalt Software wants your company, and it has been reading about your past.",
  trigger: "Take your company public, or grow it big.",
  start: (s, ev) => ev?.kind === "ipo" || (!!s.empire?.venture && s.empire.venture.profit >= 8000 && !ev && s.day % 10 === 0),
  abort: (s) => (!s.empire?.venture ? "You don't have a company any more. Cobalt loses interest." : null),
  chapters: [
    {
      title: "A letter from Cobalt", speaker: "Vera Lind, Cobalt Software", alignment: "Villain", hint: "",
      when: () => true,
      text: (s) => {
        const dirt = (s.crime?.committed ?? 0) > 0 || (s.crime?.convictions ?? 0) > 0 || (s.hero?.exposed && isVillain(s));
        return `Cobalt's CEO sends a letter on heavy paper. "We'd like to buy ${s.empire?.venture?.name}. ${dirt ? "Before you say no: we know about your record. Investors would hate to read about it." : "Our offer is generous. Our patience is not."}"`;
      },
      choices: [
        { id: "dig", label: "Dig up dirt on Cobalt", hint: "Crime: hack their servers", game: { kind: "sequence", theme: "Slip past Cobalt's firewall", odds: (s) => ODDS.brains(s) + gearPerks(s).crime * 0.5 },
          resolve: (s, won, rng) => {
            recordDeed(s, "hack", "Hacked Cobalt Software", 2, rng);
            if (won) { if (s.empire) s.empire = { ...s.empire, prices: { ...s.empire.prices, CBLT: Math.round((s.empire.prices.CBLT ?? 80) * 0.7 * 100) / 100 } }; news(s, "Cobalt Software accounting scandal", "Leaked documents show Cobalt Software inflated its revenue for three years. Shares fell 30%.", "cobalt", "market-ledger"); return { text: "Cobalt's accounts are a crime scene. You leak them. Their shares fall 30% and Vera Lind stops writing to you.", next: null, ending: "Cobalt's scandal ended its takeover." }; }
            wanted(s, 15); return { text: "Their security traces you. Your lawyers keep you out of court, barely. Police attention +15. Cobalt keeps buying.", next: null, ending: "Cobalt caught you snooping." };
          } },
        { id: "confess", label: "Tell your story first", hint: "Good karma. Nothing left to leak", locked: (s) => locked((s.crime?.committed ?? 0) > 0 || (s.crime?.convictions ?? 0) > 0, "You have nothing to confess"),
          resolve: (s) => { s.reputation = clamp(s.reputation - 10); shiftKarma(s, 6, "Owned up to your past"); return { text: "You give one long, honest interview. People are surprised, then strangely respectful. Cobalt has nothing left to threaten you with. Reputation −10.", next: null, ending: "You told the truth before Cobalt could." }; } },
        { id: "sell", label: "Sell a stake to Cobalt", hint: "Money now, less company", resolve: (s) => {
          const v = s.empire!.venture!; const cut = Math.min(v.stake, 0.3); const cash = Math.round(v.profit * 600 * v.mood * cut * 1.1);
          s.empire = { ...s.empire!, venture: { ...v, stake: v.stake - cut } }; s.money += cash;
          return { text: `Cobalt buys ${Math.round(cut * 100)}% of ${v.name} for $${cash.toLocaleString()}. Vera Lind sends flowers. You don't like the flowers.`, next: null, ending: "Cobalt bought a piece of your company." };
        } },
        { id: "ignore", label: "Ignore them", hint: "Investors get nervous", resolve: (s) => { const v = s.empire!.venture!; s.empire = { ...s.empire!, venture: { ...v, mood: Math.max(0.6, v.mood - 0.15) } }; return { text: "Cobalt goes to the press with \"concerns\". The market wobbles.", next: null, ending: "You ignored Cobalt. The market didn't." }; } },
      ],
    },
  ],
};

export const ARCS: Record<ArcId, ArcDef> = { racket: RACKET, elbow: ELBOW, clan: CLAN, glimmer: GLIMMER, coin: COIN, signal: SIGNAL, family: FAMILY, blackwater: BLACKWATER, takeover: TAKEOVER };
export const arcDef = (id: ArcId) => ARCS[id];

// ---------------------------------------------------------------------------------------------------------------
// The engine.
// ---------------------------------------------------------------------------------------------------------------

const MAX_ACTIVE = 4;
const runOf = (s: GameState, id: ArcId) => storylinesOf(s).runs.find((r) => r.id === id);
export const activeRuns = (s: GameState) => storylinesOf(s).runs.filter((r) => !r.ending);

function journal(s: GameState, arc: ArcId, text: string): void {
  const st = storylinesOf(s);
  s.storylines = { ...st, journal: [...st.journal, { day: s.day, arc, text }].slice(-60) };
}
function enqueue(s: GameState, arc: ArcId, step: number, logs: string[]): void {
  const st = storylinesOf(s);
  if (st.queue.some((q) => q.arc === arc)) return;
  s.storylines = { ...st, queue: [...st.queue, { arc, step }] };
  const ch = ARCS[arc].chapters[step];
  const line = ch.onShow?.(s);
  if (line) logs.push(line);
  logs.push(`Story · ${ARCS[arc].title}: ${ch.title}.`);
}
function updateRun(s: GameState, id: ArcId, patch: Partial<ArcRun>): void {
  const st = storylinesOf(s);
  s.storylines = { ...st, runs: st.runs.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}

/** Check every arc against what just happened (an action's events) or, with no event, the new day. */
function check(s: GameState, ev: StoryEvent | undefined, logs: string[]): void {
  for (const id of ARC_IDS) {
    const def = ARCS[id];
    const run = runOf(s, id);
    if (!run) {
      if (activeRuns(s).length >= MAX_ACTIVE) continue;
      let go = false;
      try { go = def.start(s, ev); } catch { go = false; }
      if (!go) continue;
      const st = storylinesOf(s);
      s.storylines = { ...st, runs: [...st.runs, { id, step: 0, startDay: s.day, stepDay: s.day, ending: null }] };
      journal(s, id, `It began: ${def.chapters[0].title}.`);
      enqueue(s, id, 0, logs);
      continue;
    }
    if (run.ending) continue;
    if (storylinesOf(s).queue.some((q) => q.arc === id)) continue;
    if (flag(s, `snooze_${id}`) > s.day) continue;
    const why = def.abort?.(s);
    if (why) { updateRun(s, id, { ending: why }); journal(s, id, why); logs.push(`Story · ${def.title}: ${why}`); continue; }
    const ch = def.chapters[run.step];
    if (!ch) { updateRun(s, id, { ending: "It's over." }); continue; }
    let ready = false;
    try { ready = ch.when(s, { ev, run }); } catch { ready = false; }
    if (ready) enqueue(s, id, run.step, logs);
  }
}

/** After every action. */
export function onStoryEvents(s: GameState, events: StoryEvent[], logs: string[]): void {
  for (const ev of events) check(s, ev, logs);
}

/** Once a day. */
export function tickStorylines(s: GameState, logs: string[]): void {
  check(s, undefined, logs);
  // Drop queued chapters whose arc ended meanwhile.
  const st = storylinesOf(s);
  const live = st.queue.filter((q) => { const r = runOf(s, q.arc); return r && !r.ending && r.step === q.step; });
  if (live.length !== st.queue.length) s.storylines = { ...storylinesOf(s), queue: live };
}

export interface ChapterView {
  arc: ArcId; arcTitle: string; kind: ArcDef["kind"]; step: number; total: number;
  title: string; speaker: string; speakerId?: string; alignment: "Hero" | "Villain"; text: string;
  choices: { id: string; label: string; hint: string; locked: string | null; game?: { kind: MiniGameKind; theme: string; odds: number } }[];
}

/** The chapter waiting to be played, ready to render. */
export function currentChapter(s: GameState): ChapterView | null {
  const q = storylinesOf(s).queue[0];
  if (!q) return null;
  const def = ARCS[q.arc];
  const ch = def.chapters[q.step];
  if (!ch) return null;
  return {
    arc: q.arc, arcTitle: def.title, kind: def.kind, step: q.step, total: def.chapters.length,
    title: ch.title, speaker: ch.speaker, speakerId: ch.speakerId, alignment: ch.alignment, text: ch.text(s),
    choices: ch.choices.map((c) => ({ id: c.id, label: c.label, hint: c.hint, locked: c.locked?.(s) ?? null, game: c.game ? { kind: c.game.kind, theme: c.game.theme, odds: clamp(c.game.odds(s), 0.05, 0.95) } : undefined })),
  };
}

/** `arc:<arcId>:<choiceId>` with an optional `:mg:<score 0–100>` from the mini-game. */
export function runArc(s: GameState, parts: string[], rng: () => number = Math.random): { message: string; failed?: boolean } {
  const [, id, choiceId, mgTag, mgScore] = parts;
  const st = storylinesOf(s);
  const q = st.queue[0];
  if (!q || q.arc !== id) return { message: "That moment has passed.", failed: true };
  const def = ARCS[q.arc];
  const ch = def.chapters[q.step];
  if (choiceId === "later") {
    // Not now: the chapter comes back tomorrow (or the next time its moment comes round).
    s.storylines = { ...st, queue: st.queue.slice(1), flags: { ...st.flags, [`snooze_${q.arc}`]: s.day + 1 } };
    return { message: `${def.title}: you put it off. It won't go away on its own.` };
  }
  const choice = ch?.choices.find((c) => c.id === choiceId);
  if (!choice) return { message: "Pick what you do.", failed: true };
  const lock = choice.locked?.(s);
  if (lock) return { message: lock, failed: true };
  let won = true;
  if (choice.game) {
    const score = mgTag === "mg" ? Number(mgScore) : NaN;
    won = Number.isFinite(score) ? score >= 50 : rng() < clamp(choice.game.odds(s), 0.05, 0.95);
  }
  s.storylines = { ...st, queue: st.queue.slice(1) };
  const res = choice.resolve(s, won, rng);
  if (res.next === null) {
    const ending = res.ending ?? "It's over.";
    updateRun(s, q.arc, { ending, step: q.step + 1, stepDay: s.day });
    journal(s, q.arc, `${res.text} ${ending === res.text ? "" : `(${ending})`}`.trim());
    try { pushNotice(s, { kind: "report", tone: "info", title: `${def.title}: the end`, body: ending }); } catch { /* Notices are a bonus. */ }
  } else {
    updateRun(s, q.arc, { step: res.next, stepDay: s.day });
    journal(s, q.arc, res.text);
  }
  return { message: `${def.title} · ${ch.title}: ${res.text}` };
}

export interface ArcSummary { id: ArcId; title: string; kind: ArcDef["kind"]; blurb: string; status: "active" | "done" | "locked"; chapter: string; next: string; ending: string | null }

/** For the Stories panel: every arc, what's happening and what to do next. */
export function arcSummaries(s: GameState): ArcSummary[] {
  return ARC_IDS.map((id) => {
    const def = ARCS[id];
    const run = runOf(s, id);
    if (!run) return { id, title: def.title, kind: def.kind, blurb: def.blurb, status: "locked" as const, chapter: "", next: def.trigger, ending: null };
    if (run.ending) return { id, title: def.title, kind: def.kind, blurb: def.blurb, status: "done" as const, chapter: "", next: "", ending: run.ending };
    const ch = def.chapters[run.step];
    const waiting = storylinesOf(s).queue.some((q) => q.arc === id);
    return { id, title: def.title, kind: def.kind, blurb: def.blurb, status: "active" as const, chapter: `Chapter ${run.step + 1} of ${def.chapters.length}: ${ch?.title ?? ""}`, next: waiting ? "Waiting for your decision." : ch?.hint || "Soon.", ending: null };
  });
}

/** Power names for stories that mention them. */
export const powerName = (s: GameState) => (s.hero?.power ? POWERS[s.hero.power].name : "");
