// City events: short pop-up situations tied to where you are and what time it is.
//
// Every location has its own small stories (a lost dog in the park, a grease fire at the restaurant, an ATM that
// pays out twice at the bank), and a few can happen anywhere outside your apartment. The Wraith still attacks
// sometimes, but she is one event among many now.
//
// Each choice can depend on your skills, money or relationships (Leadtool will turn up if he likes you), and
// outcomes roll against those numbers. Only TYPE imports from gameEngine, so the engine can import this module.
import { awaken } from "./origins";
import type { GameState, SkillKey } from "./gameEngine";

export interface CityEventState { day: number; today: number; seen: Record<string, number> }

export interface CityChoice {
  id: string;
  label: string;
  /** Emoji id, drawn as an icon by components/Glyph. */
  icon: string;
  hint: string;
  /** Why the choice can't be picked right now, or null. */
  lock?: (s: GameState) => string | null;
}

export interface CityEventDef {
  id: string;
  /** Location ids, or "out" for anywhere except home. */
  places: string[];
  kicker: string;
  title: string;
  icon: string;
  text: (s: GameState) => string;
  choices: CityChoice[];
  weight?: (s: GameState) => number;
  /** Days before this event can happen again. */
  cooldown?: number;
}

export interface CityDeps {
  gainSkill: (skill: SkillKey, amount: number) => string;
  meetPerson: () => string;
  /** Sends you to hospital (serious injuries). */
  admit: (reason: string) => void;
  placeName: (id: string) => string;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const lvl = (s: GameState, k: SkillKey) => s.skills[k]?.level ?? 0;
const night = (s: GameState) => s.hour >= 21 || s.hour < 4;
const day = (s: GameState) => s.hour >= 8 && s.hour < 20;
const needMoney = (n: number) => (s: GameState) => (s.money < n ? `Needs $${n}` : null);
const needSkill = (k: SkillKey, n: number, label: string) => (s: GameState) => (lvl(s, k) < n ? `Needs ${label} level ${n}` : null);
const leadtoolRel = (s: GameState) => s.relationshipScores["local:leadtool"] ?? 60;

export const CITY_EVENTS: CityEventDef[] = [
  // ---------------------------------------------------------------- the Wraith (the classic)
  {
    id: "wraith", places: ["park", "downtown", "shop", "bank"], kicker: "BREAKING", title: "The Wraith attacks!", icon: "⚠️",
    text: () => "Screams. Smoke. A shadowy figure tears a lamppost from the ground. Sentinel is on the way, but not yet. What do you do?",
    choices: [], weight: (s) => (s.location === "park" || s.location === "downtown" ? 0.9 : 0.25), cooldown: 3,
  },
  // ---------------------------------------------------------------- home
  {
    id: "noisy_neighbour", places: ["home"], kicker: "APARTMENT 4B", title: "The neighbours are throwing a party", icon: "🎉",
    text: () => "Bass is rattling your walls. Through the floor you hear someone shout \"ONE MORE SONG!\" for the fifth time.",
    weight: (s) => (night(s) ? 1.4 : 0),
    choices: [
      { id: "knock", label: "Knock and ask politely", icon: "🚪", hint: "Charisma helps" },
      { id: "join", label: "Join the party", icon: "🕺", hint: "Costs energy, could be fun", lock: (s) => (s.energy < 15 ? "Too tired" : null) },
      { id: "headphones", label: "Headphones and a pillow", icon: "🎧", hint: "Grumpy but rested" },
    ],
  },
  {
    id: "blackout", places: ["home"], kicker: "BUILDING NOTICE", title: "Blackout!", icon: "🕯️",
    text: () => "The lights die with a pop. Hallway emergency lights flicker on. Downstairs, you can hear old Mr. Hale calling out in the dark.",
    choices: [
      { id: "help", label: "Check on Mr. Hale", icon: "🔦", hint: "Takes an hour" },
      { id: "candles", label: "Candles and an early night", icon: "🕯️", hint: "Rest up" },
      { id: "out", label: "Wait it out on your phone", icon: "📱", hint: "Nothing much happens" },
    ],
  },
  {
    id: "parcel", places: ["home"], kicker: "AT YOUR DOOR", title: "A parcel that isn't yours", icon: "📦",
    text: () => "A heavy box sits outside your door, addressed to apartment 6C. It rattles promisingly.",
    weight: (s) => (day(s) ? 1 : 0.2),
    choices: [
      { id: "return", label: "Take it up to 6C", icon: "🤝", hint: "The right thing" },
      { id: "open", label: "Peek inside", icon: "🔍", hint: "What's the worst that could happen?" },
      { id: "leave", label: "Leave it", icon: "🚶", hint: "Not your problem" },
    ],
  },
  // ---------------------------------------------------------------- park
  {
    id: "lost_dog", places: ["park"], kicker: "CITY PARK", title: "A lost dog", icon: "🐶",
    text: () => "A scruffy terrier trots up and sits on your foot like it owns you. Its tag reads \"BISCUIT. If found, please call.\"",
    choices: [
      { id: "return", label: "Call the number and wait", icon: "📞", hint: "Takes an hour" },
      { id: "post", label: "Post a photo on Hype", icon: "📸", hint: "Quick" },
      { id: "ignore", label: "Gently shoo it away", icon: "🚶", hint: "Biscuit looks betrayed" },
    ],
  },
  {
    id: "street_chess", places: ["park"], kicker: "CITY PARK", title: "Speed chess hustler", icon: "♟️",
    text: () => "An old man in a cardigan taps the chessboard. \"Ten dollars, five minutes. Unless you're scared.\"",
    weight: (s) => (day(s) ? 1 : 0),
    choices: [
      { id: "play", label: "Play for $10", icon: "♟️", hint: "Intelligence helps", lock: needMoney(10) },
      { id: "watch", label: "Just watch a few games", icon: "👀", hint: "Learn something" },
      { id: "walk", label: "Walk on", icon: "🚶", hint: "" },
    ],
  },
  {
    id: "pickup_game", places: ["park", "gym"], kicker: "COURTSIDE", title: "They're one player short", icon: "🏀",
    text: () => "A pickup basketball game stops. \"Yo! You! We need one more. You any good?\"",
    weight: (s) => (day(s) ? 1 : 0),
    choices: [
      { id: "join", label: "Lace up and play", icon: "🏀", hint: "Fitness helps · tiring", lock: (s) => (s.energy < 12 ? "Too tired" : null) },
      { id: "cheer", label: "Cheer from the sideline", icon: "📣", hint: "" },
    ],
  },
  {
    id: "busker", places: ["park", "downtown"], kicker: "STREET MUSIC", title: "A busker on a roll", icon: "🎸",
    text: () => "A busker with a battered guitar is pulling a crowd. She catches your eye and nods at the empty tambourine.",
    choices: [
      { id: "tip", label: "Tip $5", icon: "💵", hint: "Good karma", lock: needMoney(5) },
      { id: "jam", label: "Grab the tambourine and jam", icon: "🥁", hint: "Needs Music 1", lock: needSkill("music", 1, "Music") },
      { id: "walk", label: "Keep walking", icon: "🚶", hint: "" },
    ],
  },
  // ---------------------------------------------------------------- shops and money
  {
    id: "shoplifter", places: ["shop"], kicker: "AISLE 3", title: "A kid pocketing snacks", icon: "🍫",
    text: () => "A skinny kid in a too-big hoodie slides two chocolate bars into a pocket, then sees you see it.",
    choices: [
      { id: "pay", label: "Quietly pay for them", icon: "💵", hint: "$6", lock: needMoney(6) },
      { id: "tell", label: "Tell the clerk", icon: "📢", hint: "By the book" },
      { id: "away", label: "Look away", icon: "🙈", hint: "" },
    ],
  },
  {
    id: "atm_error", places: ["bank"], kicker: "HYPERTON BANK", title: "The ATM pays out twice", icon: "🏧",
    text: () => "The machine whirrs, beeps, and spits out an extra $50 in crisp notes. Nobody is watching. The camera might be.",
    choices: [
      { id: "return", label: "Hand it to the teller", icon: "🤝", hint: "Honest" },
      { id: "keep", label: "Pocket it", icon: "💰", hint: "Risky" },
    ],
  },
  {
    id: "queue", places: ["bank", "hospital", "jobber"], kicker: "THE QUEUE", title: "A very long queue", icon: "⏳",
    text: () => "The line hasn't moved in ten minutes. An elderly woman behind you leans on her cane and sighs.",
    choices: [
      { id: "let", label: "Let her go first", icon: "🤝", hint: "Kind" },
      { id: "chat", label: "Strike up a conversation", icon: "💬", hint: "Charisma helps" },
      { id: "scroll", label: "Doomscroll", icon: "📱", hint: "" },
    ],
  },
  {
    id: "stolen_bike", places: ["pawnshop"], kicker: "PAWN COUNTER", title: "A suspiciously cheap bike", icon: "🚲",
    text: () => "A twitchy guy is trying to sell a brand-new bike, lock still attached, for forty bucks. The owner squints at him.",
    choices: [
      { id: "warn", label: "Point out the cut lock", icon: "🔍", hint: "Brave" },
      { id: "buy", label: "Offer him $40 yourself", icon: "💵", hint: "Shady", lock: needMoney(40) },
      { id: "ignore", label: "Mind your business", icon: "🙈", hint: "" },
    ],
  },
  // ---------------------------------------------------------------- lab, hospital, gym
  {
    id: "lab_spill", places: ["lab"], kicker: "RESEARCH LAB", title: "Containment alarm", icon: "🧪",
    text: () => "Red lights. A canister has cracked in the corridor and something glittery and blue is leaking out.",
    choices: [
      { id: "evacuate", label: "Evacuate like the signs say", icon: "🏃", hint: "Safe" },
      { id: "contain", label: "Grab the spill kit", icon: "🧯", hint: "Technology helps", lock: needSkill("technology", 1, "Technology") },
      { id: "touch", label: "Touch the glowing goo", icon: "✨", hint: "You know you want to" },
    ],
  },
  {
    id: "blood_drive", places: ["hospital"], kicker: "HYPERTON GENERAL", title: "Blood drive", icon: "🩸",
    text: () => "A volunteer with a clipboard and a box of cookies asks if you have half an hour to save a life.",
    choices: [
      { id: "donate", label: "Donate blood", icon: "❤️", hint: "Tiring, feels good", lock: (s) => (s.health < 50 ? "You're not well enough" : null) },
      { id: "cookie", label: "Just take a cookie", icon: "🍪", hint: "Cheeky" },
      { id: "no", label: "Not today", icon: "🚶", hint: "" },
    ],
  },
  {
    id: "scared_kid", places: ["hospital"], kicker: "WAITING ROOM", title: "A scared kid", icon: "🧒",
    text: () => "A little boy is clutching a plastic superhero and trying very hard not to cry while his mum fills in forms.",
    choices: [
      { id: "comfort", label: "Tell him a Sentinel story", icon: "🦸", hint: "Charisma helps" },
      { id: "silly", label: "Make a silly face", icon: "😜", hint: "" },
      { id: "ignore", label: "Keep to yourself", icon: "🙈", hint: "" },
    ],
  },
  {
    id: "plank_off", places: ["gym"], kicker: "THE GYM", title: "Plank-off challenge", icon: "💪",
    text: () => "A guy with forearms like hams slaps a mat down. \"Plank-off. Loser buys smoothies.\"",
    choices: [
      { id: "accept", label: "Accept", icon: "💪", hint: "Fitness helps · $8 if you lose", lock: (s) => (s.energy < 10 ? "Too tired" : s.money < 8 ? "Needs $8" : null) },
      { id: "laugh", label: "Laugh it off", icon: "😂", hint: "" },
    ],
  },
  {
    id: "spotter", places: ["gym"], kicker: "THE GYM", title: "\"Hey, can you spot me?\"", icon: "🏋️",
    text: () => "Someone on the bench press is very confidently loading way too much weight.",
    choices: [
      { id: "spot", label: "Spot them", icon: "🏋️", hint: "Fitness helps" },
      { id: "advice", label: "Suggest less weight", icon: "💬", hint: "Risky ego territory" },
      { id: "no", label: "Pretend you didn't hear", icon: "🙈", hint: "" },
    ],
  },
  // ---------------------------------------------------------------- studio, tech hub, restaurant
  {
    id: "open_mic", places: ["studio"], kicker: "MUSIC & DANCE STUDIO", title: "An open-mic slot just opened", icon: "🎤",
    text: () => "The host scans the room. \"Our next act cancelled! Anyone? Anyone brave?\"",
    choices: [
      { id: "perform", label: "Take the stage", icon: "🎤", hint: "Music or Dancing helps", lock: (s) => (s.energy < 8 ? "Too tired" : null) },
      { id: "cheer", label: "Cheer on the others", icon: "👏", hint: "" },
    ],
  },
  {
    id: "talent_scout", places: ["studio"], kicker: "MUSIC & DANCE STUDIO", title: "A talent scout is watching", icon: "⭐",
    text: () => "A woman in sunglasses indoors is taking notes at the back of the rehearsal room. Everyone is pretending not to notice.",
    weight: (s) => (Math.max(lvl(s, "music"), lvl(s, "dancing")) >= 2 ? 1 : 0),
    choices: [
      { id: "show", label: "Show off your best routine", icon: "🌟", hint: "Your best skill counts" },
      { id: "card", label: "Ask for her card", icon: "📇", hint: "Charisma helps" },
      { id: "cool", label: "Play it cool", icon: "😎", hint: "" },
    ],
  },
  {
    id: "hackathon", places: ["techhub"], kicker: "TECHNOLOGY HUB", title: "Hackathon team needs a fourth", icon: "💻",
    text: () => "Three sleep-deprived developers wave you over. \"We need one more person to qualify. Snacks are free. Sleep is not.\"",
    choices: [
      { id: "join", label: "Join for the night", icon: "💻", hint: "4 hours · Coding helps", lock: (s) => (s.energy < 20 ? "Too tired" : null) },
      { id: "pizza", label: "Just grab some pizza", icon: "🍕", hint: "" },
      { id: "pass", label: "Pass", icon: "🚶", hint: "" },
    ],
  },
  {
    id: "bug_bounty", places: ["techhub"], kicker: "TECHNOLOGY HUB", title: "The Wi-Fi portal is broken", icon: "🐛",
    text: () => "Logging in, you notice the Hub's Wi-Fi page shows everyone's membership details if you change one number in the address.",
    weight: (s) => (lvl(s, "coding") >= 1 || lvl(s, "technology") >= 1 ? 1 : 0.3),
    choices: [
      { id: "report", label: "Report it to the admins", icon: "🛡️", hint: "Responsible" },
      { id: "exploit", label: "Give yourself free premium", icon: "😈", hint: "Risky" },
      { id: "ignore", label: "Not your problem", icon: "🙈", hint: "" },
    ],
  },
  {
    id: "food_critic", places: ["restaurant"], kicker: "COMMUNITY RESTAURANT", title: "A famous food critic", icon: "🍽️",
    text: () => "The man at the next table is Hyperton's most feared food critic. He looks lost staring at the menu.",
    choices: [
      { id: "recommend", label: "Recommend a dish", icon: "🍲", hint: "Cooking helps" },
      { id: "chat", label: "Make small talk", icon: "💬", hint: "Charisma helps" },
      { id: "leave", label: "Leave him in peace", icon: "🤐", hint: "" },
    ],
  },
  {
    id: "kitchen_fire", places: ["restaurant"], kicker: "COMMUNITY RESTAURANT", title: "Grease fire!", icon: "🔥",
    text: () => "A whoomp from the kitchen and a cook stumbles back from a pan of flames. Smoke curls along the ceiling.",
    choices: [
      { id: "extinguish", label: "Grab the extinguisher", icon: "🧯", hint: "Heroic · some risk" },
      { id: "evacuate", label: "Get everyone outside", icon: "🏃", hint: "Calm leadership" },
      { id: "film", label: "Film it", icon: "📱", hint: "Could go viral" },
    ],
  },
  // ---------------------------------------------------------------- downtown, salon, Jobber
  {
    id: "pickpocket", places: ["downtown"], kicker: "DOWNTOWN", title: "A hand in your pocket", icon: "👛",
    text: () => "In the crush by the crossing, you feel fingers slide into your pocket.",
    choices: [
      { id: "grab", label: "Grab their wrist", icon: "✊", hint: "Fighting helps" },
      { id: "shout", label: "Shout \"THIEF!\"", icon: "📢", hint: "Draw a crowd" },
      { id: "freeze", label: "Freeze", icon: "😨", hint: "" },
    ],
  },
  {
    id: "flash_mob", places: ["downtown", "park"], kicker: "OUT IN THE CITY", title: "Flash mob!", icon: "🕺",
    text: () => "The music starts from nowhere and forty strangers break into the same dance. One of them grabs your hand.",
    choices: [
      { id: "dance", label: "Dance!", icon: "💃", hint: "Dancing helps" },
      { id: "film", label: "Film it", icon: "📱", hint: "" },
      { id: "escape", label: "Escape the dance", icon: "🏃", hint: "" },
    ],
  },
  {
    id: "sentinel_sighting", places: ["downtown", "park", "bank"], kicker: "HERO SIGHTING", title: "Sentinel lands nearby", icon: "🦸",
    text: () => "A gust, a boom, and Sentinel is standing twenty feet away, helmet under one arm, signing a kid's cast.",
    weight: () => 0.6, cooldown: 6,
    choices: [
      { id: "selfie", label: "Ask for a selfie", icon: "📸", hint: "" },
      { id: "advice", label: "Ask how to become a hero", icon: "💬", hint: "Charisma helps" },
      { id: "play_cool", label: "Nod coolly and walk on", icon: "😎", hint: "" },
    ],
  },
  {
    id: "rally", places: ["downtown"], kicker: "DOWNTOWN", title: "A march for safer streets", icon: "📣",
    text: () => "Hundreds of people are marching with signs: HEROES NEED RULES TOO and WHERE WAS SENTINEL?",
    weight: (s) => (day(s) ? 1 : 0),
    choices: [
      { id: "join", label: "March with them", icon: "📣", hint: "An hour · tiring" },
      { id: "debate", label: "Argue with a marcher", icon: "💢", hint: "" },
      { id: "avoid", label: "Take the long way round", icon: "🚶", hint: "" },
    ],
  },
  {
    id: "free_haircut", places: ["salon"], kicker: "SALON & SPA", title: "A trainee needs a model", icon: "💇",
    text: () => "A nervous trainee stylist holds up scissors. \"Free cut? I've only cried during one so far.\"",
    choices: [
      { id: "yes", label: "Sure, go for it", icon: "✂️", hint: "A gamble on your looks" },
      { id: "no", label: "Politely decline", icon: "🙅", hint: "" },
    ],
  },
  {
    id: "jobber_gossip", places: ["salon", "jobber"], kicker: "OVERHEARD", title: "Is Jobber really a superhero?", icon: "🗣️",
    text: () => "Two customers are arguing about whether sweet old Jobber is secretly the hero \"Grey Lightning\".",
    choices: [
      { id: "lean", label: "Lean in and gossip", icon: "👂", hint: "" },
      { id: "defend", label: "Defend her privacy", icon: "🛡️", hint: "" },
    ],
  },
  {
    id: "job_fair", places: ["jobber"], kicker: "JOBBER'S OFFICE", title: "Pop-up job fair", icon: "💼",
    text: () => "Folding tables, free pens, and recruiters from half the city's companies crammed into Jobber's lobby.",
    weight: (s) => (day(s) ? 1 : 0),
    choices: [
      { id: "network", label: "Work the room", icon: "🤝", hint: "Charisma helps" },
      { id: "freebies", label: "Collect free stuff", icon: "🎁", hint: "" },
    ],
  },
  // ---------------------------------------------------------------- anywhere outside
  {
    id: "lost_tourist", places: ["out"], kicker: "OUT IN THE CITY", title: "A lost tourist", icon: "🗺️",
    text: (s) => `A tourist with a paper map turned the wrong way asks you how to get to the ${s.location === "park" ? "Research Lab" : "City Park"}.`,
    choices: [
      { id: "walk", label: "Walk them there", icon: "🚶", hint: "An hour" },
      { id: "point", label: "Point the way", icon: "👉", hint: "" },
      { id: "wrong", label: "Send them the wrong way", icon: "😈", hint: "Why would you" },
    ],
  },
  {
    id: "downpour", places: ["out"], kicker: "WEATHER", title: "Sudden downpour", icon: "🌧️",
    text: () => "The sky opens. Everyone around you scatters for cover.",
    choices: [
      { id: "cafe", label: "Duck into a café", icon: "☕", hint: "$6 hot drink", lock: needMoney(6) },
      { id: "dance", label: "Dance in the rain", icon: "💃", hint: "Why not" },
      { id: "run", label: "Run for it", icon: "🏃", hint: "" },
    ],
  },
  {
    id: "elbow_clan", places: ["downtown", "park", "pawnshop"], kicker: "TROUBLE", title: "The Elbow Clan wants a \"toll\"", icon: "🥷",
    text: () => "Three masked ninjas from the Elbow Clan block the path, elbows raised menacingly. \"Twenty dollars. Elbow tax.\"",
    weight: (s) => (night(s) ? 1.2 : 0.4), cooldown: 5,
    choices: [
      { id: "pay", label: "Pay the elbow tax", icon: "💵", hint: "$20", lock: needMoney(20) },
      { id: "fight", label: "Refuse and fight", icon: "✊", hint: "Fighting helps · risky" },
      { id: "leadtool", label: "Call Leadtool", icon: "📞", hint: "If he likes you enough", lock: (s) => (leadtoolRel(s) < 45 ? "Leadtool isn't answering your calls" : null) },
    ],
  },
];

export const cityEvent = (id: string) => CITY_EVENTS.find((e) => e.id === id);

/** Roll for a city event when you arrive somewhere ("arrive") or after an activity ("activity"). */
export function rollCityEvent(s: GameState, trigger: "arrive" | "activity", rng: () => number = Math.random): string | null {
  if (s.dead || s.hospitalUntil > 0 || s.tutorialStage !== "complete") return null;
  const st = s.cityEvents;
  const today = st && st.day === s.day ? st.today : 0;
  if (today >= 2) return null;
  if (rng() > (trigger === "arrive" ? 0.3 : 0.08)) return null;
  const pool = CITY_EVENTS.filter((e) => (e.places.includes(s.location) || (e.places.includes("out") && s.location !== "home")) && (st?.seen[e.id] === undefined || s.day - st.seen[e.id] >= (e.cooldown ?? 4)))
    .map((e) => [e, e.weight ? e.weight(s) : 1] as const)
    .filter(([, w]) => w > 0);
  const total = pool.reduce((a, [, w]) => a + w, 0);
  if (!total) return null;
  let x = rng() * total;
  for (const [e, w] of pool) { x -= w; if (x <= 0) return e.id; }
  return pool[pool.length - 1][0].id;
}

/** Remember that an event happened (cooldowns, two per day at most). */
export function markCityEvent(s: GameState, id: string) {
  const st = s.cityEvents;
  const today = st && st.day === s.day ? st.today : 0;
  s.cityEvents = { day: s.day, today: today + 1, seen: { ...(st?.seen ?? {}), [id]: s.day } };
}

export function sanitizeCityEvents(raw: unknown): CityEventState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<CityEventState>;
  const seen: Record<string, number> = {};
  if (r.seen && typeof r.seen === "object") for (const [k, v] of Object.entries(r.seen)) if (typeof v === "number") seen[k] = v;
  return { day: typeof r.day === "number" ? r.day : 0, today: typeof r.today === "number" ? r.today : 0, seen };
}

/** Text a family member or friend about something you did that people will hear about. */
function wordGetsAround(s: GameState, text: string) {
  const h = s.hype;
  const family = s.lore.parents[0];
  if (!h || !family) return;
  const key = `family:${family.trim().toLocaleLowerCase()}`;
  const now = (s.day - 1) * 24 + s.hour;
  s.hype = { ...h, seq: h.seq + 1, pending: [...h.pending, { id: `ev${h.seq}`, key, dueAt: now + 2, text, kind: "text" }] };
}

/**
 * Apply a choice. Mutates `s` (a copy) and returns the story text plus how many hours it took.
 * Stats that change (money, health, happiness...) are listed by the game's result card, so the text tells the story.
 */
export function applyCityChoice(s: GameState, eventId: string, choiceId: string, deps: CityDeps, rng: () => number = Math.random): { text: string; hours: number } {
  const roll = rng();
  const chance = (base: number, skill?: SkillKey, per = 0.12) => roll < clamp(base + (skill ? lvl(s, skill) * per : 0), 0.03, 0.95);
  const add = (k: "money" | "happiness" | "health" | "energy" | "hunger" | "reputation" | "looks", n: number) => {
    if (k === "money") s.money = Math.max(0, s.money + n);
    else s[k] = clamp(s[k] + n);
  };
  const bump = (key: string, n: number) => { s.relationshipScores = { ...s.relationshipScores, [key]: clamp((s.relationshipScores[key] ?? 60) + n) }; };
  const xp = (k: SkillKey, n: number) => deps.gainSkill(k, n);
  let hours = 0.5;
  let t = "";
  switch (`${eventId}:${choiceId}`) {
    case "noisy_neighbour:knock":
      if (chance(0.45, "charisma")) { add("happiness", 4); t = "They apologise, turn it down, and hand you a slice of cake. Peace in the building." + xp("charisma", 5); }
      else { add("happiness", -3); t = "Someone in a feather boa says \"chill out\" and shuts the door. The bass gets louder."; }
      break;
    case "noisy_neighbour:join":
      add("energy", -12); add("happiness", 12); hours = 2;
      t = rng() < 0.6 ? `You end up running the playlist. ${deps.meetPerson()}` : "Best party in months. You don't remember the last hour, which is probably fine.";
      break;
    case "noisy_neighbour:headphones": add("happiness", -2); t = "Rain sounds, max volume. You still feel the bass in your teeth."; break;
    case "blackout:help": add("reputation", 2); add("happiness", 6); hours = 1; t = "You find Mr. Hale's torch and sit with him till the lights come back. He tells you about Hyperton before the heroes. Fascinating, and slightly terrifying."; break;
    case "blackout:candles": add("energy", 10); hours = 2; t = "Candlelight, a book, and an early night. Weirdly lovely."; break;
    case "blackout:out": add("energy", -2); t = "Your battery dies at 3%. You stare at the ceiling until the power returns."; break;
    case "parcel:return": add("reputation", 1); add("happiness", 3); if (rng() < 0.4) { add("money", 15); t = "6C is a sweet retired teacher who presses $15 into your hand and won't take no for an answer."; } else t = "6C thanks you warmly. Neighbourly points earned."; break;
    case "parcel:open":
      if (rng() < 0.5) { add("happiness", -4); t = "It's forty pounds of cat litter. You tape it back up badly, and 6C gives you a look for the rest of the week."; }
      else { add("happiness", 2); add("reputation", -1); t = "Fancy chocolates. You eat one. Then three. Then the guilt kicks in."; add("hunger", 6); }
      break;
    case "parcel:leave": t = "You step over it. Someone else's problem."; break;
    case "lost_dog:return":
      hours = 1; add("happiness", 8);
      if (rng() < 0.6) { const reward = 20 + Math.floor(rng() * 40); add("money", reward); t = `Biscuit's owner sprints across the park in tears and insists you take $${reward}. Biscuit licks your entire face.`; }
      else t = `Biscuit's owner turns up out of breath and hugs you, then Biscuit. ${deps.meetPerson()}`;
      break;
    case "lost_dog:post": add("reputation", 1); t = "Your post gets shared all over Hype. Within an hour Biscuit is home, and you're briefly famous in the dog-people community."; break;
    case "lost_dog:ignore": add("happiness", -4); t = "Biscuit watches you go. You will think about this face for days."; break;
    case "street_chess:play":
      if (chance(0.3, "intelligence", 0.14)) { add("money", 10); add("happiness", 5); t = "Checkmate in four. The old man laughs and pays up. \"Come back tomorrow, I want revenge.\"" + xp("intelligence", 6); }
      else { add("money", -10); t = "You lose in eleven moves. He didn't even look at the board for the last six." + xp("intelligence", 3); }
      break;
    case "street_chess:walk": t = "\"Coward,\" he calls after you, cheerfully."; break;
    case "street_chess:watch": t = "You watch three games and learn two openings and one insult in Portuguese." + xp("intelligence", 3); break;
    case "pickup_game:join":
      add("energy", -10); hours = 1;
      if (chance(0.35, "fitness")) { add("happiness", 9); add("reputation", 1); t = `You hit the game-winner. Fist bumps all round. ${rng() < 0.5 ? deps.meetPerson() : ""}` + xp("fitness", 6); }
      else { add("happiness", 4); t = "You get dunked on. Twice. Still fun." + xp("fitness", 4); }
      break;
    case "pickup_game:cheer": add("happiness", 3); t = "You become the game's unofficial hype person. Someone gives you a nickname. It is not flattering."; break;
    case "busker:tip": add("money", -5); add("happiness", 4); t = "She dedicates the next song to \"the generous one\". You go slightly pink."; break;
    case "busker:jam": add("money", 15); add("happiness", 8); add("reputation", 1); t = "You two are a hit. She splits the hat with you: $15." + xp("music", 6); break;
    case "busker:walk": t = "The song follows you down the street."; break;
    case "shoplifter:pay": add("money", -6); add("happiness", 6); add("reputation", 1); t = "You pay for the chocolate and hand it to the kid outside. They stare, mumble thanks, and run. Good deed done."; break;
    case "shoplifter:tell": add("happiness", -3); t = "The clerk grabs the kid. Their mum arrives, furious and exhausted. Nobody wins here."; break;
    case "shoplifter:away": t = "The kid slips out. You feel weird about it for the rest of the hour."; break;
    case "atm_error:return": add("reputation", 2); add("happiness", 3); t = "The teller blinks. \"Nobody ever does that.\" The manager shakes your hand like you've won an award."; break;
    case "atm_error:keep":
      add("money", 50);
      if (rng() < 0.3) { add("money", -50); add("reputation", -3); t = "Two days of nerves, then a polite letter: the bank has reversed the $50 and \"noted the incident\". Awkward."; }
      else t = "You walk out $50 richer and look over your shoulder all the way home.";
      break;
    case "queue:let": add("happiness", 4); add("reputation", 1); t = "She pats your arm. \"Your mother raised you right.\""; break;
    case "queue:chat":
      if (chance(0.5, "charisma")) { add("happiness", 6); t = `She tells you about dancing with a superhero in 1971. Best queue ever. ${rng() < 0.3 ? deps.meetPerson() : ""}` + xp("charisma", 4); }
      else { t = "She answers in one-word sentences. You both stare at the ceiling."; }
      break;
    case "queue:scroll": t = "Forty minutes of other people's lunches. Your turn, finally."; break;
    case "stolen_bike:warn":
      if (chance(0.55, "fighting", 0.1)) { add("reputation", 2); add("happiness", 4); t = "The owner snaps the lock in front of the seller, who bolts. \"Good eye,\" the owner grunts. Discount next time, probably."; }
      else { add("health", -5); t = "The seller shoves past you on his way out. Your elbow meets a display case."; }
      break;
    case "stolen_bike:buy": add("money", -40); add("reputation", -2); t = "You own a lovely bike now. You also own a deep, quiet guilt. The bike is impounded a week later when you try to register it."; break;
    case "stolen_bike:ignore": t = "The owner sends the guy away. Not your circus."; break;
    case "lab_spill:evacuate": t = "You shuffle outside with everyone else. Ten minutes later: all clear."; break;
    case "lab_spill:contain": add("reputation", 3); hours = 1; t = "You seal it like you've done it a hundred times. A scientist writes your name on a clipboard. Possibly a good thing." + xp("technology", 8); break;
    case "lab_spill:touch":
      add("health", -6);
      if (!s.powers && rng() < 0.01 && awaken(s, "accident")) { t = "Your fingertips fizz. Then your whole arm. Then... something wakes up inside you. You have powers."; s.headline = "Breaking: Lab spill leaves one visitor glowing. Officials say 'no comment'."; }
      else t = "It tingles. Your fingers are blue for two days. That's it. That's the superpower.";
      break;
    case "blood_drive:donate": add("health", -6); add("energy", -8); add("happiness", 8); add("reputation", 2); add("hunger", 8); hours = 1; t = "One pint lighter, one cookie heavier, and a sticker that says I GAVE BLOOD. You wear it all day."; break;
    case "blood_drive:cookie": add("hunger", 4); add("happiness", 1); t = "The volunteer watches you take two. You both know what you did."; break;
    case "blood_drive:no": t = "\"Next time!\" she says, optimistically."; break;
    case "scared_kid:comfort":
      if (chance(0.55, "charisma")) { add("happiness", 8); t = "By the end of your story, Sentinel has fought a dragon and the boy is laughing. His mum mouths thank you." + xp("charisma", 5); }
      else { add("happiness", 2); t = "Your story gets a bit dark in the middle. He's not crying, at least."; }
      break;
    case "scared_kid:silly": add("happiness", 5); t = "He giggles. Then demands another face. You do eleven."; break;
    case "scared_kid:ignore": t = "You stare at your phone. The kid clutches his toy harder."; break;
    case "plank_off:accept":
      add("energy", -8);
      if (chance(0.3, "fitness", 0.13)) { add("happiness", 9); add("reputation", 1); t = "Four minutes in, his arms give out. Free smoothie, and the whole gym saw it." + xp("fitness", 6); }
      else { add("money", -8); add("happiness", -2); t = "You last ninety seconds. He's still going while you pay for the smoothies." + xp("fitness", 4); }
      break;
    case "plank_off:laugh": t = "\"Scared,\" he says. Yes. Yes you are."; break;
    case "spotter:spot": t = `You spot them through a shaky last rep. They're grateful. ${rng() < 0.45 ? deps.meetPerson() : ""}` + xp("fitness", 3); break;
    case "spotter:advice":
      if (chance(0.5, "charisma")) { add("happiness", 3); t = "They drop the weight, try again, and nail the form. \"Okay, okay, you were right.\"" + xp("charisma", 3); }
      else { add("happiness", -2); t = "\"I know what I'm doing.\" They don't. You leave before you have to watch."; }
      break;
    case "spotter:no": t = "Someone else spots them. Probably fine."; break;
    case "open_mic:perform": {
      const best = Math.max(lvl(s, "music"), lvl(s, "dancing"));
      add("energy", -6); hours = 1;
      if (roll < 0.25 + best * 0.15) { add("money", 20 + best * 10); add("reputation", 3); add("happiness", 10); t = `The room goes quiet, then loud. Tips in a pint glass: $${20 + best * 10}.` + xp(lvl(s, "music") >= lvl(s, "dancing") ? "music" : "dancing", 8); }
      else { add("happiness", -5); t = "You forget the middle bit. Someone claps out of pity. It's a learning experience." + xp(lvl(s, "music") >= lvl(s, "dancing") ? "music" : "dancing", 4); }
      break;
    }
    case "open_mic:cheer": add("happiness", 5); t = "You whoop at every act. The performers love you. Everyone needs that person."; break;
    case "talent_scout:show": {
      const best = Math.max(lvl(s, "music"), lvl(s, "dancing"));
      if (roll < 0.15 + best * 0.12) { add("reputation", 5); add("happiness", 12); add("money", 60); t = "She hires you for a paid showcase on the spot: $60, and your name on a flyer."; wordGetsAround(s, "Did a talent scout really book you?! Tell me EVERYTHING."); }
      else { add("happiness", -2); t = "She watches, writes one word, and leaves. You will never know what it was."; }
      break;
    }
    case "talent_scout:card":
      if (chance(0.4, "charisma")) { add("reputation", 2); add("happiness", 5); t = "She hands you a card and says \"Call me when you're ready.\" You are not ready. You keep the card anyway." + xp("charisma", 4); }
      else t = "\"I'll find you if I need you.\" Ice cold.";
      break;
    case "talent_scout:cool": t = "Very cool. So cool she doesn't notice you at all."; break;
    case "hackathon:join":
      add("energy", -18); hours = 4;
      if (chance(0.2, "coding", 0.14)) { add("money", 120); add("reputation", 3); add("happiness", 10); t = "4 AM, a demo that somehow works, and first place: $120 split four ways... no wait, $120 each!" + xp("coding", 14); wordGetsAround(s, "You WON a hackathon?! Who even are you now?"); }
      else { add("happiness", 4); t = "Your app crashes during the demo. The pizza was great though." + xp("coding", 10); }
      add("hunger", 15);
      break;
    case "hackathon:pizza": add("hunger", 12); add("happiness", 2); t = "Three slices of free pizza and nobody asks questions."; break;
    case "hackathon:pass": t = "Sleep wins."; break;
    case "bug_bounty:report": add("reputation", 2); add("money", 40); t = "The admins are horrified, then grateful. They pay a $40 bounty and put your name in the release notes." + xp("technology", 5); break;
    case "bug_bounty:exploit":
      if (rng() < 0.4) { add("reputation", -5); t = "They notice within the hour. Your membership gets suspended and the story goes round the Hub."; }
      else { add("happiness", 4); add("money", 25); t = "Free premium for a month, worth about $25. Nobody notices. Yet." + xp("coding", 3); }
      break;
    case "bug_bounty:ignore": t = "Someone else's problem. Probably someone's big problem one day."; break;
    case "food_critic:recommend":
      if (chance(0.3, "cooking", 0.15)) { add("reputation", 3); add("happiness", 6); t = "He orders what you said, eats in silence, then nods at you. The review next week mentions \"a helpful local\"." + xp("cooking", 6); }
      else { add("happiness", -2); t = "He orders your pick, takes one bite, and pushes the plate away. You leave quickly."; }
      break;
    case "food_critic:chat":
      if (chance(0.4, "charisma")) { add("happiness", 5); t = "He's hilarious and petty and tells you which restaurants to never, ever visit." + xp("charisma", 4); }
      else t = "\"I prefer to dine alone.\" Noted.";
      break;
    case "food_critic:leave": t = "He sighs at the menu for twenty minutes. Not your fight."; break;
    case "kitchen_fire:extinguish":
      if (rng() < 0.8) { add("reputation", 4); add("happiness", 6); t = "WHOOSH. Foam everywhere, fire out. The cooks cheer and your dinner is on the house forever (they say)."; s.headline = "Local diner saves Community Restaurant kitchen from grease fire."; wordGetsAround(s, "Was that YOU who put out the fire at the restaurant?! Are you okay?"); }
      else { add("health", -14); add("reputation", 3); t = "You put it out, but the heat catches your arm. The cooks patch you up and call you a hero."; }
      break;
    case "kitchen_fire:evacuate": add("reputation", 2); t = "You get everyone out calmly. The fire crew arrives to a perfectly orderly crowd and a slightly singed kitchen."; break;
    case "kitchen_fire:film":
      if (rng() < 0.4) { add("reputation", 2); add("happiness", 3); t = "Your clip gets picked up by Hyperton News. \"Diner keeps filming as chef battles flames\" is not the headline you wanted, but views are views."; }
      else t = "Your video is mostly smoke and the back of someone's head.";
      break;
    case "pickpocket:grab":
      if (chance(0.3, "fighting", 0.15)) { add("reputation", 2); add("happiness", 5); t = "You catch the wrist and twist. Your wallet drops. The thief runs. Someone films it and calls you \"wrist hero\"." + xp("fighting", 5); }
      else { const lost = Math.min(s.money, 15 + Math.floor(rng() * 25)); add("money", -lost); add("health", -4); t = `They twist free and you stumble into a bin. $${lost} gone.`; }
      break;
    case "pickpocket:shout":
      if (rng() < 0.55) { add("reputation", 1); t = "Heads turn, the thief panics, and your cash falls on the pavement. Saved by volume."; }
      else { const lost = Math.min(s.money, 10 + Math.floor(rng() * 20)); add("money", -lost); t = `Everyone looks at YOU. The thief is long gone with $${lost}.`; }
      break;
    case "pickpocket:freeze": { const lost = Math.min(s.money, 20 + Math.floor(rng() * 30)); add("money", -lost); add("happiness", -5); t = `By the time you move, they're gone, and so is $${lost}.`; break; }
    case "flash_mob:dance":
      if (chance(0.35, "dancing", 0.15)) { add("happiness", 12); add("reputation", 2); t = "You nail it. Someone's video of you dancing in the middle gets 40,000 views." + xp("dancing", 6); }
      else { add("happiness", 8); t = "You are one beat behind the whole time and having the best time of anyone." + xp("dancing", 4); }
      break;
    case "flash_mob:film": add("happiness", 3); t = "Great footage. Your phone is now 40% flash mob."; break;
    case "flash_mob:escape": t = "You weave out of the chorus line and escape. Barely."; break;
    case "sentinel_sighting:selfie": add("happiness", 10); t = "Sentinel crouches, flashes the famous half-smile, and says \"Stay safe out there, citizen.\" Your lock screen, forever."; wordGetsAround(s, "Is that you with SENTINEL?? I'm printing it and putting it on the fridge."); break;
    case "sentinel_sighting:advice":
      if (chance(0.35, "charisma")) { add("reputation", 3); add("happiness", 8); t = `Sentinel looks at you a long moment. "Start small. Help one person a day. The powers are the easy part."${s.powers ? " Then quieter: \"And keep what you've got hidden until you're ready.\" How does he know?" : ""}` + xp("charisma", 4); }
      else { add("happiness", 2); t = "\"Eat your vegetables,\" Sentinel says, then he's gone in a gust of wind. Useful."; }
      break;
    case "sentinel_sighting:play_cool": t = "Sentinel nods back. Did that just happen? That just happened."; add("happiness", 4); break;
    case "rally:join": add("energy", -8); add("reputation", 2); add("happiness", 4); hours = 1; t = "You march, chant, and end up on the evening news for two seconds. Your feet hurt in a righteous way."; break;
    case "rally:debate": add("happiness", -4); add("energy", -3); t = "Twenty minutes of shouting. Nobody's mind is changed, least of all yours."; break;
    case "rally:avoid": add("energy", -2); t = "The long way round. Very long."; break;
    case "free_haircut:yes":
      if (rng() < 0.55) { add("looks", 4); add("happiness", 6); t = "Honestly? It's great. The trainee cries again, happily this time."; }
      else { add("looks", -4); add("happiness", -6); t = "It's... asymmetrical. \"Edgy!\" the trainee says hopefully. It'll grow back."; }
      hours = 1;
      break;
    case "free_haircut:no": t = "The trainee looks relieved too."; break;
    case "jobber_gossip:lean": add("happiness", 4); t = "Fifteen minutes later you've heard three theories, one about Jobber, one about Sentinel's diet, and one involving pigeons."; break;
    case "jobber_gossip:defend": bump("local:jobber", 4); add("reputation", 1); t = "\"Leave the poor woman alone.\" Later, somehow, Jobber hears about it and gives you a very grateful smile."; break;
    case "job_fair:network":
      if (chance(0.4, "charisma")) { add("reputation", 3); add("happiness", 4); t = "Business cards, firm handshakes, and two recruiters who say \"we'll be in touch\" like they mean it." + xp("charisma", 5) + xp("business", 3); }
      else t = "You talk to a recruiter for twenty minutes before realising they work for a timeshare company." + xp("charisma", 2);
      hours = 1;
      break;
    case "job_fair:freebies": add("happiness", 3); t = "Four pens, a stress ball shaped like a brain, and a tote bag. Riches."; break;
    case "lost_tourist:walk": add("happiness", 5); add("reputation", 1); hours = 1; if (rng() < 0.35) { add("money", 10); t = "They insist on giving you $10 and a postcard from their home town. Lovely people."; } else t = "They take a selfie with you \"the friendly Hyperton local\". You're in someone's holiday album now."; break;
    case "lost_tourist:point": add("happiness", 1); t = "They thank you, turn the map the right way up, and set off."; break;
    case "lost_tourist:wrong": add("happiness", -3); add("reputation", -1); t = "They head off confidently in the wrong direction. You feel terrible almost immediately."; break;
    case "downpour:cafe": add("money", -6); add("energy", 5); add("happiness", 4); t = "Hot chocolate by a steamy window while the city drowns outside. Perfect."; break;
    case "downpour:dance": add("happiness", 9); add("health", -2); t = "You spin in the rain like a movie. A grandma on a balcony applauds. You will probably catch a cold."; break;
    case "downpour:run": add("energy", -3); t = "You arrive soaked to the bone, squelching."; break;
    case "elbow_clan:pay": add("money", -20); add("happiness", -4); t = "They take your $20, bow, and vanish in a puff of smoke bombs. Very professional robbery."; break;
    case "elbow_clan:fight":
      if (chance(0.15, "fighting", 0.15) || s.powers && roll < 0.6) { add("reputation", 4); add("happiness", 8); t = "An elbow, a dodge, a lucky kick. Three ninjas retreat, shouting about \"honour\". You're shaking, but you won." + xp("fighting", 8); }
      else {
        const hurt = 18 + Math.floor(rng() * 20);
        add("health", -hurt); add("money", -Math.min(s.money, 20));
        if (s.health <= 40) { deps.admit("The Elbow Clan's elbows were very, very sharp."); t = "You go down hard. Paramedics find you clutching an empty wallet."; }
        else t = "Elbows. So many elbows. They take the $20 anyway.";
      }
      break;
    case "elbow_clan:leadtool":
      bump("local:leadtool", 3); add("happiness", 8); add("reputation", 2);
      t = "You've barely hung up when Leadtool drops from a fire escape yelling \"ELBOW TAX? I'LL GIVE YOU AN ELBOW TAX!\" Thirty chaotic seconds later the ninjas are fleeing and he's posing for no one. \"You're welcome, sidekick.\"";
      break;
    default:
      t = "You hesitate, and the moment passes.";
      hours = 0;
  }
  return { text: t.trim().replace(/\s{2,}/g, " "), hours };
}
