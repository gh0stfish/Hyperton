// "Ask Leadtool": one useful suggestion for right now, in his voice.
// Goes down a list from urgent (you're about to collapse) to nice-to-have, and returns the first that fits.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { activeFights, openInvites } from "./bonds";
import { HOMES, canRent, currentHome, livingOf } from "./housing";
import { heroPathOf, nextStep } from "./heroPath";

export interface Hint { text: string; tone: "urgent" | "nudge" | "idea" }

const night = (h: number) => h >= 20 || h < 6;

const IDEAS = [
  "Talk to people where they are. The park in the evening, the restaurant at lunch. Folk have routines.",
  "A text costs nothing and keeps a friendship warm. Neglect does the opposite, slowly.",
  "Your credit score climbs a little every few days you pay everything on time. Patience is a superpower too.",
  "The weather changes travel times. Storm coming? Do things close to home.",
  "Check your calendar. Invitations you said yes to are on there, and people remember who turns up.",
  "Clothes matter more than you'd think. Threadline, Downtown.",
  "Don't wait to be invited. Open someone's profile (or the People page) and plan a hangout yourself.",
  "Fancy a bigger place? Move house from your apartment, or Menu, Properties & housing.",
  "Skills level faster when you're young and rested. Don't grind on an empty stomach.",
  "Save files live in Menu, Save & game. Back your life up before you do something brave.",
  "No powers? Neither has half the hero business. The Iron Lotus Dojo and a good gadget go a long way.",
  "Power Watch HQ registers heroes. Licence, paid assignments, a nice badge. Fail the test and they make you wait five days.",
  "Gear breaks. Bring it to the Maker Workshop. And the scrapyard is where lost things go to be found.",
];

export function leadtoolHint(s: GameState): Hint {
  const custody = s.law?.custody;
  if (custody?.stage === "held") return { tone: "urgent", text: `You're in a cell, charged with ${custody.charge.name}. Get a lawyer if you can afford one. Pleading guilty gets you less time; fighting it gets you a chance.${custody.charge.framed ? " And you didn't do it, so prove it." : ""}` };
  if (custody?.stage === "prison") return { tone: "nudge", text: `Keep your head down: eat in the mess hall, work the laundry, sleep. Release is day ${custody.releaseDay}. Or... no. I didn't say anything about tunnels.` };
  if (custody?.stage === "fugitive") return { tone: "urgent", text: "You're on the run. Every day out here is a day they might catch you. The Police Station takes walk-ins, if you're tired of looking over your shoulder." };
  if (s.law?.summons) return { tone: "urgent", text: `The police want a word about ${s.law.summons.charge.name}. Go to the station within two days or they come to you.${s.law.summons.charge.framed ? " Bring someone who'll vouch for you." : ""}` };
  if (s.powerOrigin?.offer && !s.powerOrigin.offer.accepted) return { tone: "nudge", text: "The grey suit lady. Look, I'm not your dad. But 'a few don't come out' is a lot of people not coming out." };
  if (s.hospitalUntil > 0) return { tone: "urgent", text: "Stay put and let the doctors work. The city will still be broken when you get out." };
  if (s.health < 30) return { tone: "urgent", text: "You look awful, kid. Hospital, now, or at least painkillers from the Corner Shop." };
  if (s.hunger < 25) return { tone: "urgent", text: s.groceries > 0 ? "Eat something. You've got groceries at home: cook." : "Eat something. The Community Restaurant is cheap and the Corner Shop sells groceries." };
  if (s.energy < 20) return { tone: "urgent", text: night(s.hour) ? "Go home and sleep. Nothing good happens on no sleep." : "You're running on fumes. Rest at home, it's too early for bed." };
  if (s.rentArrears > 0) return { tone: "urgent", text: `You owe $${s.rentArrears.toLocaleString()} in housing arrears${s.rentMissedDays ? `, ${s.rentMissedDays} day${s.rentMissedDays === 1 ? "" : "s"} running` : ""}. Nine days and they change the locks. City Bank, 9 to 4.` };
  if (s.loanOverdueDays > 0) return { tone: "urgent", text: "Your loan's overdue and it's eating your credit score. Pay something off at the bank." };

  const fight = activeFights(s)[0];
  if (fight) return { tone: "nudge", text: `${fight.display} is still upset with you. Apologise, bring a gift, or give them space. Don't just leave it.` };
  const invite = openInvites(s).find((i) => i.status === "accepted" && i.day === s.day);
  if (invite) return { tone: "nudge", text: `You told ${invite.display} you'd be at the ${invite.title} today at ${String(invite.hour).padStart(2, "0")}:00. Don't stand them up.` };
  const pending = openInvites(s).find((i) => i.status === "pending");
  if (pending) return { tone: "nudge", text: `${pending.display} invited you to ${pending.title}. Answer them on the People page.` };

  if (!s.employment) return { tone: "nudge", text: "No job, no rent. Jobber's office has openings. He's odd, but he's right more often than not." };
  if (s.money < 50 && s.savings < 50) return { tone: "nudge", text: "Money's thin. Work a shift, or pick up a freelance gig on your computer." };
  const step = nextStep(s);
  if (step && !heroPathOf(s).hidden && (step.id !== "powers" || s.day % 3 === 0)) return { tone: "idea", text: `Want to be more than a civilian? Next step: ${step.title.toLowerCase()}. ${step.detail} It's all under Menu, Hero or villain.` };
  if (s.hero?.points) return { tone: "nudge", text: `You've got ${s.hero.points} power point${s.hero.points === 1 ? "" : "s"} sitting unspent. Menu, Powers.` };
  const clues = s.npcLife?.mystery;
  if (clues && clues.clues.length >= 4 && !clues.theory) return { tone: "idea", text: "Your notebook's getting full. Maybe it's time to write down what you think." };

  const here = currentHome(s);
  const better = HOMES.find((h) => h.rent > (here?.rent ?? 0) && h.id !== here?.id && canRent(s, h).ok && s.money > h.deposit + h.rent * 14);
  if (better && livingOf(s).credit >= better.minCredit) return { tone: "idea", text: `With your credit, you could rent the ${better.name.toLowerCase()} in ${better.area}. Better sleep, better mood. Menu, Properties & housing.` };

  return { tone: "idea", text: IDEAS[(s.day + Math.floor(s.hour / 4)) % IDEAS.length] };
}
