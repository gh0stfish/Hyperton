// The road from civilian to hero, vigilante or villain, laid out as steps the player can follow.
// Nothing here grants anything: it points at the places in the world where these lives happen.
//
// 1. Find your edge. Powers are rare and never guaranteed (Aether studies at the lab, a desperate deal with the
//    government, accidents). Technology (Tech Hub, Maker Workshop, Scrapyard) and training (Gym, Iron Lotus Dojo)
//    make you capable without changing your biology.
// 2. (Powered only) Choose how your power shows itself.
// 3. Pick a side: a masked identity as a Hero or a Villain.
// 4. Make your name on the Scanner.
// 5. Heroes: register at Power Watch HQ (optional: stay a vigilante). Villains: build a criminal name.
// 6. Climb Power Watch.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { edgeOf } from "./heroSystem";
import { studyStatus } from "./origins";
import { registryOf } from "./registration";
import { BALANCE } from "./balance";

export interface HeroPathState { trial: number; trialDay: number; hidden: boolean }
export const emptyHeroPath = (): HeroPathState => ({ trial: 0, trialDay: 0, hidden: false });
export function sanitizeHeroPath(raw: unknown): HeroPathState {
  const r = raw && typeof raw === "object" ? (raw as Partial<HeroPathState>) : {};
  return {
    trial: Math.max(0, Math.round(Number(r.trial) || 0)),
    trialDay: Math.max(0, Math.round(Number(r.trialDay) || 0)),
    hidden: r.hidden === true,
  };
}
export const heroPathOf = (s: GameState): HeroPathState => s.heroPath ?? emptyHeroPath();

export type PathNav =
  | { kind: "act"; id: string; label: string }
  | { kind: "travel"; place: string; label: string }
  | { kind: "menu"; page: string; label: string }
  | { kind: "phone"; app: "scanner" | "powerwatch"; label: string };

export interface PathStep { id: string; title: string; detail: string; done: boolean; optional?: boolean; nav?: PathNav; alt?: PathNav[] }

const go = (place: string, label: string): PathNav => ({ kind: "travel", place, label });

export function pathSteps(s: GameState): PathStep[] {
  const h = s.hero;
  const villain = h?.persona?.alignment === "Villain";
  const rank = h?.story?.bestRank ?? null;
  const madeName = !!h?.story?.debut || (villain && (h?.heat ?? 0) > 0) || (h?.patrol?.done ?? 0) > 0;
  const edge = edgeOf(s);
  const study = studyStatus(s);
  const reg = registryOf(s);
  const crimeRep = s.crime?.rep ?? 0;

  const routes: PathNav[] = [];
  if (study.open) routes.push(s.location === "lab" ? { kind: "act", id: "origin:study", label: `Aether study, session ${study.session}` } : go("lab", "Research Lab: join a study"));
  routes.push(go("dojo", "Train at the Iron Lotus Dojo"), go("techhub", "Tech Hub: gear and gadgets"), go("workshop", "Maker Workshop: build gear"));

  const steps: PathStep[] = [
    {
      id: "edge",
      title: "Find your edge",
      detail: edge === "power" ? "Something in you woke up." : edge === "tech" ? "Your gear makes you more than you are." : edge === "trained" ? "Peak human. No powers, and you don't need them." : `Powers are rare: Aether research studies at the lab sometimes wake something up, but usually don't${study.open ? "" : ` (${study.reason.toLowerCase()})`}. Technology works for anyone: buy, build or salvage gear. Training makes you formidable: fighting ${BALANCE.gear.trainedFighting} and fitness ${BALANCE.gear.trainedFitness}.`,
      done: !!edge || !!h?.persona,
      nav: edge || h?.persona ? undefined : routes[0],
      alt: edge || h?.persona ? undefined : routes.slice(1),
    },
  ];
  if (s.powers) steps.push({
    id: "choose",
    title: "Choose your power",
    detail: h?.power ? "You know what you can do now. One power, for life: practice makes you better with it." : "Three sparks, one choice. Pick the power that feels like you.",
    done: !!h?.power,
    nav: !h?.power ? { kind: "menu", page: "Powers", label: "Choose a power" } : undefined,
  });
  steps.push(
    {
      id: "side",
      title: "Pick a side",
      detail: h?.persona
        ? `You are ${h.persona.name}, ${villain ? "a villain" : "a hero"}.`
        : "Hero: answer police calls, save people, earn fame. Villain: pull jobs for loot, but every job raises your heat. Either way you need a mask, a name and a suit.",
      done: !!h?.persona,
      nav: edge && !h?.persona ? { kind: "menu", page: "Powers", label: "Make your identity" } : undefined,
    },
    {
      id: "debut",
      title: villain ? "Pull your first job" : "Answer your first call",
      detail: villain
        ? "Open the Scanner app on your phone. As a villain it lists jobs: a bank vault, a gala, a data heist."
        : "Open the Scanner app on your phone and answer a police call. Most crime happens at night.",
      done: madeName,
      nav: h?.persona && !madeName ? { kind: "phone", app: "scanner", label: "Open the Scanner" } : undefined,
    },
    villain
      ? {
          id: "underworld",
          title: "Build a criminal name",
          detail: s.crime?.org ? `You run ${s.crime.org.name}.` : `Criminal reputation ${crimeRep}. The Crime menu lists what you can do and where. At ${BALANCE.crime.orgMinRep} you can found your own organisation at the Underpass.`,
          done: crimeRep >= BALANCE.crime.tiers[2].min || !!s.crime?.org,
          optional: true,
          nav: h?.persona && madeName ? { kind: "menu", page: "Crime", label: "Open the Crime menu" } : undefined,
        }
      : {
          id: "register",
          title: "Get registered (optional)",
          detail: reg.status === "registered" ? `Licence ${reg.licenseNo}. Official assignments at Power Watch HQ.` : reg.status === "revoked" ? `Your licence was revoked (${reg.revokedReason}). You're a vigilante now.` : "Apply at Power Watch HQ: an assessment and a three-part practical test. Pass for a licence and paid official assignments. Or don't: vigilantes answer calls too.",
          done: reg.status === "registered" || reg.status === "revoked",
          optional: true,
          nav: h?.persona && madeName && reg.status !== "registered" && reg.status !== "revoked" ? (s.location === "powerwatch" ? { kind: "menu", page: "Hero registration", label: "Open registration" } : go("powerwatch", "Go to Power Watch HQ")) : undefined,
        },
    {
      id: "rank",
      title: "Climb Power Watch",
      detail: rank ? `Best rank so far: #${rank}. The top ten is where the city starts saying your name.` : "Every call (or job) moves you up the weekly Power Watch rankings. Aim for the top ten.",
      done: rank !== null && rank <= 10,
      nav: madeName && !(rank !== null && rank <= 10) ? { kind: "phone", app: "powerwatch", label: "Check Power Watch" } : undefined,
    },
  );
  return steps;
}

export const nextStep = (s: GameState) => pathSteps(s).find((x) => !x.done) ?? null;

// ---------------------------------------------------------------------------------------------------------------

type Res = { message: string; failed?: boolean; hours: number; energy: number };

/** path:hide, path:show. (The old guaranteed "path:trial" is gone: Aether studies are origin:study now.) */
export function runHeroPath(s: GameState, parts: string[]): Res {
  const [, a] = parts;
  if (a === "hide" || a === "show") {
    s.heroPath = { ...heroPathOf(s), hidden: a === "hide" };
    return { message: a === "hide" ? "Path hidden. It's always under Menu, Hero or villain." : "Path shown on your screen again.", hours: 0, energy: 0 };
  }
  return { message: "Nothing happens.", failed: true, hours: 0, energy: 0 };
}
