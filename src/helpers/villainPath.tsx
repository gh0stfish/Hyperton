// The villain path. A villain persona doesn't hear police calls: the Scanner turns into a feed of underworld tips.
// Jobs pay in loot and notoriety, and every one raises HEAT: how hard the police and the city's heroes are looking.
//
// * Heat 0–100. It cools a little every day, faster if you lie low at home.
// * High heat makes jobs harder, marks you Wanted on Power Watch and brings Leadtool and Sentinel to your door.
// * Botch a job while the heat is high and you get busted: a fine, and the press a lot closer to your face.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { MissionDef, MissionOption, Approach } from "./missions";

const O = (label: string, approach: Approach, win: string, lose: string): MissionOption => ({ label, approach, win, lose });

export const VILLAIN_JOBS: MissionDef[] = [
  {
    id: "v_pickpocket", title: "Rush-hour lifting", icon: "💰", places: ["downtown", "shop"], danger: 1, minLevel: 1, day: true, villain: true,
    dispatch: "Tip: the lunch crowd on Main is packed shoulder to shoulder. Wallets everywhere, nobody looking down.",
    beats: [
      { kind: "talk", text: "A river of suits, phones and handbags. A transit cop leans on a pillar at the end of the block.", options: [
        O("Use your power to lift a dozen at once", "power", "Wallets drift out of pockets like falling leaves. Nobody notices a thing.", "A wallet hangs in mid-air a beat too long. Someone screams 'GHOST'."),
        O("Bump-and-lift, the old way", "fight", "Bump, sorry, lift. Bump, sorry, lift. You're a one-person rush hour.", "You bump a man who bumps back. Hard. He wants to talk about it."),
        O("Play lost tourist and work the crowd", "talk", "People love helping a lost tourist. You love their unattended bags.", "A genuinely helpful local walks you all the way to the museum. You lose an hour."),
      ] },
      { kind: "talk", text: "The transit cop has noticed someone's moving against the crowd. He's peeling off the pillar.", options: [
        O("Vanish into the crowd", "care", "Three turns, one coat swap and you're gone.", "Dead end. You hand back two wallets and say you 'found them'."),
        O("Distract him with your power", "power", "A car alarm, a pigeon explosion, a falling sign. He has bigger problems.", "The distraction draws a bigger crowd, and now there are two cops."),
        O("Walk right past him and say hi", "talk", "'Afternoon, officer.' He nods. Nerve is invisible.", "'Afternoon, officer.' 'Turn out your pockets.' Ah."),
      ] },
    ],
  },
  {
    id: "v_billboard", title: "Billboard hijack", icon: "📺", places: ["downtown", "techhub"], danger: 2, minLevel: 1, night: true, villain: true,
    dispatch: "Tip: the big screens over Downtown run off one control room. The night guard watches cooking shows.",
    beats: [
      { kind: "talk", text: "The control room door is a keypad and a sleepy guard. Thirty screens are waiting for your face. Well, your mask.", options: [
        O("Fry the lock with your power", "power", "The keypad sparks, sighs and opens.", "The keypad sparks, sighs and calls security."),
        O("Bring the guard a pizza", "talk", "He's touched. He lets you 'use the bathroom'. The bathroom is the control room.", "He takes the pizza and closes the door. Delicious betrayal."),
        O("Crawl in through the vents", "care", "Dusty, undignified, effective.", "You get stuck at a corner for twenty minutes. Someone hears you singing to stay calm."),
      ] },
      { kind: "talk", text: "Every screen in Downtown is yours for ninety seconds. What does Hyperton see?", options: [
        O("A villain's manifesto", "talk", "Your speech plays across the skyline. Hero Gossip runs it word for word.", "You mumble. The clip goes viral, but as a meme."),
        O("Your symbol, burning", "power", "Your emblem lights up every tower. People film it for hours.", "The feed glitches. Half the city sees a cooking show with your logo on it."),
        O("Live footage of the mayor's secret karaoke", "care", "The city is delighted and horrified. The mayor's numbers crash.", "Wrong file. The city watches eleven minutes of a screensaver."),
      ] },
    ],
  },
  {
    id: "v_racket", title: "Protection money", icon: "🤝", places: ["restaurant", "salon", "pawnshop"], danger: 2, minLevel: 1, villain: true,
    dispatch: "Tip: the owner here just paid off his loans. He's flush, nervous, and nobody's 'protecting' him yet.",
    beats: [
      { kind: "talk", text: "The owner looks up from the till. He knows exactly what a masked stranger at closing time means.", options: [
        O("A small, terrifying demonstration", "power", "The lights dim, the cutlery rattles and he's already reaching for the envelope.", "Your demonstration breaks his espresso machine. He's more upset than scared."),
        O("Explain the 'neighbourhood fee'", "talk", "You're so calm and reasonable that he thanks you as he pays.", "He laughs. 'The Elbow Clan already asked. They're scarier.'"),
        O("Lean on the counter. Say nothing.", "fight", "The silence does the work. The envelope slides across.", "He leans back. He's bigger than you thought."),
      ] },
      { kind: "fight", text: "His cousin comes out of the kitchen with a meat cleaver and a lot of opinions.", options: [
        O("Disarm him with your power", "power", "The cleaver sticks itself into the ceiling. The cousin sits down.", "The cleaver goes into the ceiling. So does your sleeve. You're pinned, briefly, humiliatingly."),
        O("Handle the cousin yourself", "fight", "One move and the cousin is on the floor apologising.", "The cousin has done this before. You leave with a limp."),
        O("Promise him a cut", "talk", "Now the cousin works for you. Weekly visits are friendlier already.", "'A cut? Of my own money?' He's not stupid."),
      ] },
    ],
  },
  {
    id: "v_jewels", title: "Jewellery smash", icon: "💎", places: ["shop", "downtown"], danger: 3, minLevel: 2, night: true, villain: true,
    dispatch: "Tip: a diamond shipment sits in the display safe overnight. The alarm company is changing contractors.",
    beats: [
      { kind: "talk", text: "Glass cases, a tired alarm panel and a safe the size of a fridge.", options: [
        O("Crack the safe with your power", "power", "The safe pops open like a can of soda. It's beautiful in there.", "The safe holds. The alarm doesn't."),
        O("Kill the alarm first", "care", "Two wires, one guess, total silence.", "Wrong wire. The shutters slam down with you inside."),
        O("Smash and grab, fast", "fight", "Glass everywhere, pockets full, ninety seconds flat.", "You cut your hand on the first case. There's blood on the evidence now."),
      ] },
      { kind: "fight", text: "Headlights. A private security van screeches up outside. Two guards, one dog.", options: [
        O("Blow past them with your power", "power", "You're gone before the dog finishes barking.", "The dog is faster than your power. Much faster."),
        O("Out the back and over the roofs", "care", "Rooftop to rooftop, bag on your back, city lights below.", "The back door is chained. Of course it is."),
        O("Talk your way out as 'the night cleaner'", "talk", "'Evening, lads.' They hold the door for you.", "The night cleaner doesn't usually wear a mask."),
      ] },
    ],
  },
  {
    id: "v_data", title: "Data heist", icon: "💻", places: ["techhub"], danger: 3, minLevel: 2, villain: true,
    dispatch: "Tip: a startup's investor list sits on one unpatched server. Someone will pay well for it.",
    beats: [
      { kind: "talk", text: "Glass walls, standing desks and a server room with a badge reader.", options: [
        O("Overload the badge reader", "power", "Green light. Welcome, valued employee.", "Red light, then every light. The fire alarm goes off."),
        O("Tailgate an intern", "talk", "You hold a coffee and look busy. Nobody stops someone holding a coffee.", "The intern is very security-conscious. He's very proud of it."),
        O("Phish the IT guy", "care", "One fake password-reset email and he hands you the keys.", "The IT guy reports your email to IT. He is IT. He's thrilled."),
      ] },
      { kind: "talk", text: "The download bar crawls. Footsteps in the corridor: the cleaner, humming, heading your way.", options: [
        O("Speed up the transfer with your power", "power", "The bar jumps to 100%. You're out before the humming reaches the door.", "The server overheats and dies. So does the data."),
        O("Hide under the desk", "care", "The cleaner empties the bin six inches from your face and leaves.", "The cleaner vacuums under the desk. Thoroughly."),
        O("Pretend to be the night engineer", "talk", "You complain about the air-con together. You leave as friends.", "'The night engineer is my son.' Awkward."),
      ] },
    ],
  },
  {
    id: "v_truck", title: "Armoured truck", icon: "🚚", places: ["downtown", "bank"], danger: 4, minLevel: 3, day: true, villain: true,
    dispatch: "Tip: the bank's armoured truck takes the same shortcut every Thursday. Today it's running late.",
    beats: [
      { kind: "fight", text: "The truck rumbles into the alley. Two guards up front, one in the back, all armed.", options: [
        O("Stop the truck with your power", "power", "The truck stops. Hard. The guards are too dazed to argue.", "The truck stops. So do you, against a wall."),
        O("Ambush from the rooftop", "fight", "You drop onto the cab and it's over before the radio crackles.", "You drop onto the cab and slide right off it."),
        O("Fake road works", "care", "Cones, a sign, a hi-vis vest. They pull over like lambs.", "One of the guards' dad is in road works. He has questions."),
      ] },
      { kind: "fight", text: "Sirens three blocks away. The back door is open and the bags are heavy.", options: [
        O("Carry it all with your power", "power", "Every bag, every coin. You're a getaway vehicle.", "One bag splits. Money in the wind, and a crowd in the street grabbing it."),
        O("Take what you can and run", "fight", "Two bags over your shoulders, gone into the subway.", "One bag, then a guard grabs your ankle."),
        O("Toss the cash to the crowd", "talk", "Chaos. In the scramble nobody sees which way you went. You keep a bag.", "The crowd is grateful. The police are not distracted."),
      ] },
    ],
  },
  {
    id: "v_lab", title: "Prototype theft", icon: "🧪", places: ["lab"], danger: 4, minLevel: 4, night: true, villain: true,
    dispatch: "Tip: the lab built a power-dampening prototype. Three buyers want it. One of them is very scary.",
    beats: [
      { kind: "talk", text: "Laser grid, motion sensors and a prototype glowing softly in a vacuum case.", options: [
        O("Bend the lasers with your power", "power", "The grid parts like a curtain.", "One laser bends straight into a sensor."),
        O("Thread the grid the hard way", "fight", "Ten minutes of yoga you didn't know you could do.", "You make it through the grid and sneeze."),
        O("Loop the cameras first", "care", "The guards watch ten minutes of an empty room on repeat.", "The loop includes a clock. The clock is wrong."),
      ] },
      { kind: "fight", text: "The prototype hums. Then your power flickers. Then it stops. The thing works, and it's working on YOU.", options: [
        O("Push through it", "power", "You force your power back through the static and walk out with it.", "Your power gives out completely. You crawl out empty-handed."),
        O("Grab it and run without powers", "fight", "Just you, your legs and a glowing box. You make it.", "Without your power you're just a person in a mask. A guard tackles you."),
        O("Smash it and take the parts", "care", "The core is the valuable bit anyway. You pocket it.", "You smash it. It was the valuable bit."),
      ] },
    ],
  },
  {
    id: "v_turf", title: "Turf war", icon: "🥷", places: ["gym", "studio", "restaurant"], danger: 5, minLevel: 5, night: true, villain: true,
    dispatch: "Tip: the Elbow Clan runs this block. Take it from them and every racket here pays you instead.",
    beats: [
      { kind: "fight", text: "Eight Elbow Clan ninjas, one boss on a folding chair, and a block that could be yours.", options: [
        O("Show them what real power looks like", "power", "When the smoke clears the boss is still sitting, but he's nodding.", "They've fought powers before. They know where to hit."),
        O("Fight the boss one-on-one", "fight", "He's good. You're better tonight.", "He's good. You're not, tonight."),
        O("Offer the boss a partnership", "talk", "He likes ambition. You split the block, for now.", "He likes ambition. He likes stabbing it more."),
      ] },
      { kind: "talk", text: "The block is quiet. Then the Clan's backup arrives, and someone has called HeroWatch.", options: [
        O("Make an example with your power", "power", "Nobody follows you out. Nobody will try again.", "The example is you, on the evening news, limping."),
        O("Vanish before the cameras arrive", "care", "By the time the news vans arrive there's nothing but a rumour.", "One camera catches your silhouette. It's going to be everywhere."),
        O("Leave a calling card", "talk", "Your symbol on the wall. The Clan knows. HeroWatch knows. Everyone knows.", "The card blows away. A child picks it up and keeps it."),
      ] },
    ],
  },
];

export const isVillain = (s: GameState) => !!(s.powers && s.hero?.power && s.hero.persona?.alignment === "Villain");
export const heatOf = (s: GameState) => Math.max(0, Math.min(100, s.hero?.heat ?? 0));

export function heatLabel(heat: number): { label: string; tone: "good" | "warn" | "bad" } {
  return heat >= 70 ? { label: "Wanted", tone: "bad" } : heat >= 40 ? { label: "Being watched", tone: "warn" } : heat >= 15 ? { label: "Warm", tone: "warn" } : { label: "Cold", tone: "good" };
}

/** Odds penalty for villain jobs: the police are watching. */
export function heatPenalty(s: GameState): number {
  return Math.min(0.28, Math.max(0, heatOf(s) - 30) / 250);
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
function setHeat(s: GameState, heat: number): void {
  if (s.hero) s.hero = { ...s.hero, heat: Math.round(clamp(heat)) };
}

/**
 * A villain job just finished. Pays loot, raises heat and maybe gets you busted.
 * Returns the money made and a summary line.
 */
export function finishJob(s: GameState, def: MissionDef, wins: number, rng: () => number, pact: boolean): { loot: number; summary: string } {
  const h = s.hero!;
  const great = wins === 2;
  let loot = great ? def.danger * 70 + Math.floor(rng() * 90) : wins === 1 ? def.danger * 25 + Math.floor(rng() * 30) : 0;
  if (pact) loot = Math.round(loot * 1.3);
  let gain = def.danger * 4 + (2 - wins) * 6 + (h.persona ? 0 : 6);
  if (pact) gain = Math.round(gain / 2);
  const before = heatOf(s);
  if (before >= 85 && wins === 0) {
    const fine = Math.min(Math.max(0, s.money), 150 + def.danger * 60);
    s.money -= fine;
    setHeat(s, 35);
    s.hero = { ...s.hero!, exposure: clamp(s.hero!.exposure + 25), fame: clamp(s.hero!.fame - 8) };
    s.happiness = clamp(s.happiness - 10);
    return { loot: 0, summary: `BUSTED. The cuffs click shut. A lawyer you can't afford gets you out by morning, minus $${fine}, and somebody at the precinct got a good look at your jaw. Heat drops: they think you're done.` };
  }
  setHeat(s, before + gain);
  s.money += loot;
  const after = heatOf(s);
  const heatLine = after >= 70 && before < 70 ? " Power Watch now lists you as WANTED." : after >= 40 && before < 40 ? " The police have started asking about you." : "";
  const summary = great
    ? `A clean job. $${loot} in your pocket and a story the whole underworld will tell.${heatLine}`
    : wins === 1 ? `Sloppy, but you got away with $${loot}.${heatLine}` : `A total mess. You get away with nothing but bruises and a lot more attention.${heatLine}`;
  return { loot, summary };
}

/** Daily: heat cools off, faster if you did nothing yesterday. */
export function tickHeat(s: GameState): void {
  const h = s.hero;
  if (!h || !h.heat) return;
  const busy = h.patrol?.today.day === s.day - 1 && h.patrol.today.count > 0;
  setHeat(s, h.heat - (busy ? 2 : 5));
}

/** `villain:laylow`: three quiet hours at home with the curtains drawn. */
export function runVillain(s: GameState, parts: string[]): { message: string; failed?: boolean; hours: number; energy: number } {
  const [, a] = parts;
  if (!isVillain(s)) return { message: "Lying low is for people the police are looking for.", failed: true, hours: 0, energy: 0 };
  if (a !== "laylow") return { message: "Nothing happens.", failed: true, hours: 0, energy: 0 };
  if (s.location !== "home") return { message: "You can only lie low at home.", failed: true, hours: 0, energy: 0 };
  if (heatOf(s) <= 0) return { message: "Nobody's looking for you. Enjoy it.", failed: true, hours: 0, energy: 0 };
  setHeat(s, heatOf(s) - 12);
  s.happiness = clamp(s.happiness - 2);
  return { message: `Curtains drawn, phone off, mask in a shoebox under the bed. Three long hours. Heat −12, now ${heatOf(s)}.`, hours: 3, energy: 2 };
}
