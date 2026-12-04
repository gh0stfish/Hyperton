// Everyday activities at the new locations: the dojo, the R&D demo floor, the workshop bench and the Underpass.
// Training builds human ability (fighting, discipline, fitness) and never grants powers.
// Only TYPES come from gameEngine.

import type { GameState, SkillKey } from "./gameEngine";

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });
const clamp = (x: number) => Math.max(0, Math.min(100, x));

/** place:<where>:<what> */
export function runPlace(s: GameState, parts: string[], deps: { gainSkill: (k: SkillKey, n: number) => string }, rng: () => number = Math.random): Res {
  const [, where, what] = parts;
  if (where !== s.location) return no("You need to be there for that.");
  const g = deps.gainSkill;
  const today = (key: string) => s.dailyActivities.includes(key);
  const mark = (key: string) => { s.dailyActivities = [...s.dailyActivities, key]; };
  if (where === "dojo") {
    if (what === "class") {
      if (s.money < 25) return no("A class costs $25.");
      if (s.energy < 14) return no("You need 14 energy for a class.");
      s.money -= 25;
      return { message: `Master Okonkwo runs the class like a storm: forms, falls, forms again. "Again." "Again."${g("fighting", 18)}${g("discipline", 6)}`, hours: 2, energy: 12 };
    }
    if (what === "spar") {
      if (today("place:dojo:spar")) return no("One sparring session a day. Bruises need time.");
      if (s.energy < 18) return no("You need 18 energy to spar.");
      mark("place:dojo:spar");
      const hurt = rng() < 0.3;
      if (hurt) s.health = clamp(s.health - 6);
      return { message: `${hurt ? "Your partner lands one you never saw coming. Health -6. You learn more from that one than the rest." : "Three rounds, no mercy. You give as good as you get."}${g("fighting", 14)}${g("fitness", 6)}`, hours: 1, energy: 15 };
    }
    if (what === "meditate") {
      s.happiness = clamp(s.happiness + 4);
      let strain = "";
      if (s.hero?.power && s.hero.strain > 0) { s.hero = { ...s.hero, strain: clamp(s.hero.strain - 15) }; strain = " The hum under your skin settles. Strain -15."; }
      return { message: `An hour of silence on a reed mat. The master says control is a muscle like any other.${strain}${g("discipline", 10)}`, hours: 1, energy: 2 };
    }
  }
  if (where === "rnd" && what === "demo") {
    if (s.money < 15) return no("The demo floor charges $15 entry.");
    s.money -= 15;
    const lines = ["A self-healing concrete that knits itself back together while you watch.", "A drone that maps a building through the walls. The guide won't say who it's for.", "An exo-frame prototype lifting a car. 'Not for sale,' says the guide, twice."];
    return { message: `Dwayne Enterprises' public demo floor. ${lines[Math.floor(rng() * lines.length)]} A security guard watches you a little too closely.${g("technology", 6)}`, hours: 1, energy: 3 };
  }
  if (where === "workshop" && what === "tinker") {
    if (s.money < 10) return no("Bench time is $10.");
    s.money -= 10;
    return { message: `You take apart a broken radio and put it back together better.${g("technology", 10)}`, hours: 2, energy: 6 };
  }
  if (where === "hideout" && what === "rumours") {
    const c = s.crime;
    const rumours = ["The Elbow Clan is moving something big through the docks.", "Someone's been paying good money for Dwayne Enterprises prototypes.", "A guard at Blackwater takes bribes, if you know which one.", "The bank's silent alarm is on a timer between 2 and 3 PM."];
    if (c) s.crime = { ...c, rep: clamp(c.rep + 1) };
    return { message: `You buy a round and listen. "${rumours[Math.floor(rng() * rumours.length)]}" People start to remember your face. Criminal reputation +1.`, hours: 1, energy: 2 };
  }
  return no("Nothing happens.");
}
