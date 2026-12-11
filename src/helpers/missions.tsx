// Police-scanner missions: emergencies called in across the city that a powered character can answer.
// Each mission is two short comic beats with a choice each; how you approach them (power, fists, words or care)
// and your techniques decide how it goes. Only TYPES come from gameEngine.
import type { GameState } from "./gameEngine";
import { addFame, edgeOf, gainPowerXp, heroShell, perksOf, usePower } from "./heroSystem";
import { combatGear, wearGear } from "./gear";
import { isRegistered, onRegisteredMission, registryOf } from "./registration";
import { onMissionEnd, pactActive, teamUpBonus } from "./heroStory";
import { VILLAIN_JOBS, finishJob, heatPenalty, isVillain } from "./villainPath";
import { isBlackoutFinale, onArcMission, weatherOf } from "./cityLife";
import { FALLOUT_MISSIONS, falloutCalls, onFalloutBeat, onFalloutEnd } from "./consequences";

export type Approach = "power" | "fight" | "talk" | "care";
export type BeatKind = "fight" | "rescue" | "talk";

export interface MissionOption {
  label: string;
  approach: Approach;
  win: string;
  lose: string;
}

export interface MissionBeat {
  kind: BeatKind;
  text: string;
  options: MissionOption[];
}

export interface MissionDef {
  id: string;
  title: string;
  /** Glyph id (mapped to an icon by the UI). */
  icon: string;
  /** Where it can be called in. */
  places: string[];
  /** 1 (easy) to 5 (deadly). */
  danger: number;
  minLevel: number;
  /** Only between 18:00 and 05:00. */
  night?: boolean;
  /** Only in daylight hours. */
  day?: boolean;
  dispatch: string;
  beats: [MissionBeat, MissionBeat];
  /** An underworld job for villains (helpers/villainPath) rather than a police call. */
  villain?: boolean;
  /** Part of a city story arc (helpers/cityLife): never a random call. */
  story?: boolean;
}

const O = (label: string, approach: Approach, win: string, lose: string): MissionOption => ({ label, approach, win, lose });

export const MISSIONS: MissionDef[] = [
  {
    id: "blackout_bandit", title: "The Blackout Bandit", icon: "⚡", places: ["downtown"], danger: 3, minLevel: 1, story: true,
    dispatch: "All units: the Blackout Bandit is inside the Downtown power station. Copper mask. Do not approach. Sentinel is en route.",
    beats: [
      { kind: "fight", text: "The station hums like a beehive. In the middle of it, a tall figure in a copper mask has one glowing glove on the main transformer.", options: [
        O("Hit him with your power before he pulls the switch", "power", "Your power knocks the glove clean off his hand. The transformer stops screaming.", "He sees you coming. A bolt from the glove throws you across the floor."),
        O("Tackle him off the transformer", "fight", "You hit him at full speed. The glove skids away under a cabinet.", "He sidesteps. You hit the transformer instead. Everything tingles."),
        O("Kill the station's main breaker", "care", "You find the breaker and throw it. His glove has nothing left to drink. He looks betrayed.", "Wrong breaker. Somewhere a whole street of fridges goes off."),
      ] },
      { kind: "talk", text: "Without the glove he's just a tired man in a copper mask. 'They fired me,' he says. 'Twenty years on that grid.'", options: [
        O("Hear him out, then walk him to the police", "talk", "He talks the whole way. By the time you reach the cordon, he's calm, and he goes quietly.", "He talks, then bolts for the door. You catch him, but it's undignified for both of you."),
        O("Restrain him with your power", "power", "He's not going anywhere. The police find him wrapped up like a present.", "He slips free and gets halfway to the street before you grab him."),
        O("Promise someone will look at his case", "care", "He takes the mask off himself and hands it to you. 'Make sure they do.'", "He laughs. 'That's what they always say.' He has to be carried out."),
      ] },
    ],
  },
  {
    id: "cat_tree", title: "Cat up a tree", icon: "🐶", places: ["park"], danger: 1, minLevel: 1, day: true,
    dispatch: "Non-emergency. Elderly resident reports cat stuck in an oak, 'very high, very loud'.",
    beats: [
      { kind: "rescue", text: "Mr. Biscuits is forty feet up, yowling like the world is ending. A small crowd has gathered.", options: [
        O("Get him down with your power", "power", "Mr. Biscuits floats down into his owner's arms, furious but unharmed.", "Mr. Biscuits panics and climbs higher. Now he's on a branch the width of a pencil."),
        O("Climb up after him", "fight", "You scramble up, grab the cat, and only get scratched a little. A lot. Only a lot.", "A branch snaps. You land on your back in the grass, staring up at a smug cat."),
        O("Coax him down with treats", "care", "A crinkle of a treat bag and Mr. Biscuits strolls down like it was his idea.", "Mr. Biscuits is unimpressed by your treats. He's seen better treats."),
      ] },
      { kind: "talk", text: "The owner, a tiny woman in a purple raincoat, wants to know your name for the neighbourhood newsletter.", options: [
        O("Give your hero name with a bow", "talk", "She writes it down very carefully. You'll be in the newsletter. You're big in this neighbourhood now.", "She spells it wrong. Repeatedly. Even after you spell it for her."),
        O("'Just doing my job, ma'am'", "care", "She pats your cheek. 'Such a nice young person.' The crowd applauds.", "She insists on paying you in hard candy. It's been in her purse since about 1990."),
        O("Vanish dramatically", "power", "One moment you're there, the next you're gone. The crowd gasps. Someone says 'cool'.", "You trip on the way out. Everyone sees. Someone films it."),
      ] },
    ],
  },
  {
    id: "lost_child", title: "Missing child", icon: "🧒", places: ["park", "shop", "downtown"], danger: 1, minLevel: 1, day: true,
    dispatch: "Parent reports a six-year-old missing, last seen near the fountain, wearing a dinosaur backpack.",
    beats: [
      { kind: "rescue", text: "The mother is frantic. The crowd is thick and the kid could be anywhere.", options: [
        O("Search fast with your power", "power", "You sweep the whole area in moments and spot a dinosaur backpack behind the ice-cream van.", "You cover a lot of ground, but in the wrong direction."),
        O("Ask around calmly", "talk", "A vendor saw a kid chasing pigeons toward the duck pond. You find him there, perfectly happy.", "Everyone saw a kid. Different kids. In different directions."),
        O("Think like a six-year-old", "care", "Where's the most interesting thing nearby? The fountain's drain. He's there, poking it with a stick.", "You overthink it and check the bins. He was not in the bins."),
      ] },
      { kind: "talk", text: "You've found him. He's crying now he's realised he was lost, and he doesn't want to go with a stranger in a mask.", options: [
        O("Show him a small trick", "power", "A little flash of your power and his tears turn into a gap-toothed grin. He takes your hand.", "Your trick startles him. Now he's crying louder."),
        O("Talk about dinosaurs", "talk", "You know exactly one fact about the stegosaurus. It's enough. He walks back with you, explaining the rest.", "You get the dinosaur wrong. He's offended. Very offended."),
        O("Wait with him and call his mum over", "care", "His mum comes running. The hug nearly knocks you both over.", "It takes ages for his mum to push through the crowd, and he wanders off again twice."),
      ] },
    ],
  },
  {
    id: "mugging", title: "Mugging in progress", icon: "👛", places: ["downtown", "park", "shop"], danger: 2, minLevel: 1, night: true,
    dispatch: "Caller reports a man with a knife cornering a woman in an alley. Units are ten minutes out.",
    beats: [
      { kind: "fight", text: "A man in a hoodie has a woman backed against the wall. The knife catches the streetlight.", options: [
        O("Hit him with your power", "power", "One move and the knife clatters across the alley. The mugger stares at his empty hand.", "You hesitate a beat too long. He swings, and the blade catches your arm."),
        O("Tackle him", "fight", "You hit him low and hard. The knife skids away and he's flat on the tarmac.", "He sidesteps and you hit the bins instead. He's still holding the knife."),
        O("Talk him down", "talk", "'Nobody needs to get hurt tonight.' Something in your voice works. He drops the knife and runs.", "He laughs at you. Then he comes at you."),
      ] },
      { kind: "rescue", text: "The mugger bolts. The woman is shaking, clutching her bag.", options: [
        O("Chase him down", "power", "You catch him two streets away and leave him zip-tied to a lamppost for the police.", "He disappears into the subway crowd. You lose him."),
        O("Stay with her", "care", "You stay until she stops shaking, then walk her to a taxi. She won't forget this.", "She's too shaken to talk. You're not sure you helped."),
        O("Get a description to the police", "talk", "Your description is so good they pick him up within the hour.", "By the time the police arrive, your description is 'hoodie, angry'. Not helpful."),
      ] },
    ],
  },
  {
    id: "store_robbery", title: "Armed robbery", icon: "💰", places: ["shop", "pawnshop", "restaurant"], danger: 3, minLevel: 2,
    dispatch: "Silent alarm triggered. Two suspects, at least one firearm. Approach with caution.",
    beats: [
      { kind: "fight", text: "Two robbers. One is emptying the till, the other waves a pistol at the customers on the floor.", options: [
        O("Disarm the gunman with your power", "power", "The pistol is out of his hand before he knows you're there.", "You go for the gun, but he gets a shot off. The bullet grazes you."),
        O("Take them both by surprise", "fight", "You drop the first one with a punch he never saw coming. The second one gives up.", "You take the first one down, but the second clocks you with the till drawer."),
        O("Pretend to be a customer and wait", "care", "Two minutes later they're distracted arguing about the safe. You strike. It's over in seconds.", "You wait too long. They're out the door with the cash."),
      ] },
      { kind: "rescue", text: "In the scuffle, the shopkeeper's had a heart attack. The ambulance is minutes away.", options: [
        O("Rush them to hospital yourself", "power", "You get him to the ER in record time. The doctors say minutes mattered.", "You get him there, but you're both bruised from the trip."),
        O("Do CPR until help comes", "care", "You count compressions out loud until the paramedics take over. He's breathing.", "You do your best. The paramedics take over. It's touch and go."),
        O("Keep the customers calm and clear the way", "talk", "The paramedics walk straight in to a calm room and a clear path. They save him.", "Everyone is panicking and the paramedics have to shove through. It slows them down."),
      ] },
    ],
  },
  {
    id: "apartment_fire", title: "Apartment fire", icon: "🧯", places: ["home", "restaurant", "downtown"], danger: 3, minLevel: 2,
    dispatch: "Structure fire, fourth floor. Residents possibly trapped. Fire service delayed by traffic.",
    beats: [
      { kind: "rescue", text: "Smoke pours from a fourth-floor window. Someone is banging on the glass.", options: [
        O("Use your power to get up there", "power", "You're at the window in seconds and pull a family of three out of the smoke.", "The heat pushes you back. You get them out, but you breathe in a lot of smoke."),
        O("Run up the stairs", "fight", "You take the stairs three at a time, kick in the door and carry them down.", "The stairwell is full of smoke. You make it, barely, coughing your lungs out."),
        O("Organise the neighbours with a ladder", "talk", "Ten neighbours, one long ladder and you shouting directions. Everyone gets down.", "The ladder's too short. You lose precious minutes finding another one."),
      ] },
      { kind: "rescue", text: "A kid is crying: her dog is still inside.", options: [
        O("Go back in with your power", "power", "You come out of the smoke with a very confused, very licky dog.", "You find the dog, but the ceiling comes down behind you. You get out with burns."),
        O("Wait for the fire service", "care", "The firefighters arrive and bring the dog out on a stretcher. He's fine. He's a good boy.", "The firefighters take too long. The dog makes it, just. The kid won't stop crying."),
        O("Call the dog from the window", "talk", "You shout his name, he follows your voice, and jumps into a blanket the neighbours are holding.", "He won't come. He's hiding under the bed. Dogs, eh."),
      ] },
    ],
  },
  {
    id: "car_crash", title: "Multi-car pile-up", icon: "🚗", places: ["downtown"], danger: 2, minLevel: 1,
    dispatch: "Three-car collision at the junction. Fuel leak reported. Possible entrapment.",
    beats: [
      { kind: "rescue", text: "A car is on its side, fuel pooling underneath. The driver is stuck behind a jammed door.", options: [
        O("Tear the door open with your power", "power", "Metal shrieks. The door comes free. You pull the driver out.", "The door won't budge. You get it eventually, but your hands are cut to ribbons."),
        O("Smash the window and pull them out", "fight", "Elbow, glass, seatbelt, out. The driver's safe.", "The glass is tougher than it looks. Your arm is bleeding by the time you get them out."),
        O("Keep them calm while the fire crew cuts them free", "talk", "You talk the driver through it, and when the crew arrives they get them out in minutes.", "The driver panics and thrashes, and the crew has to work around it."),
      ] },
      { kind: "rescue", text: "Sparks from a power line. The fuel catches.", options: [
        O("Contain the fire with your power", "power", "You smother the flames before they reach the other cars.", "The fireball knocks you flat. Everyone's out, but you're singed."),
        O("Get everyone back", "care", "You clear the junction just before the car goes up. Nobody is hurt.", "A bystander filming on their phone gets too close. You have to drag them back and get burned."),
        O("Grab the extinguisher from a bus", "fight", "You empty the extinguisher into the flames. The fire's out before it spreads.", "The extinguisher is empty. Of course it is."),
      ] },
    ],
  },
  {
    id: "ledge", title: "Person on a ledge", icon: "🫂", places: ["downtown", "techhub"], danger: 2, minLevel: 2,
    dispatch: "Person on the ledge of an office building, eighth floor. Negotiator unavailable.",
    beats: [
      { kind: "talk", text: "A man in a crumpled suit stands on the ledge, staring at the street. He sees you and tenses.", options: [
        O("Sit down nearby and just listen", "talk", "He talks for an hour: the job, the divorce, the debts. Then he lets you help him back inside.", "He doesn't want to talk. He edges further away."),
        O("Feel out what he needs", "power", "You find exactly the words he needed to hear. He climbs back in and cries on your shoulder.", "You reach for him too fast. He nearly slips."),
        O("Keep a safe distance and stall", "care", "You keep him talking about anything at all until a counsellor arrives. He comes in.", "Stalling only makes him more agitated."),
      ] },
      { kind: "rescue", text: "A gust of wind. He slips.", options: [
        O("Catch him with your power", "power", "He stops in mid-air. Then floats gently back to the window. The crowd below screams with relief.", "You catch him, but you both slam into the wall on the way back in."),
        O("Grab his wrist", "fight", "Your shoulder nearly comes out of its socket, but you don't let go.", "You catch him, but you're dragged halfway out of the window. You both end up bruised."),
        O("Shout for the crowd to bring the airbag", "care", "The fire crew's airbag is in place just in time. He lands, shaken but alive.", "The airbag is only half inflated. He's alive, with a broken leg."),
      ] },
    ],
  },
  {
    id: "bank_heist", title: "Bank heist", icon: "🏦", places: ["bank"], danger: 4, minLevel: 3,
    dispatch: "Hold-up in progress at the bank. Multiple armed suspects, hostages on the floor. SWAT is twenty minutes out.",
    beats: [
      { kind: "fight", text: "Four masked crooks, two at the vault, two watching the hostages with rifles.", options: [
        O("Take the rifles out of play with your power", "power", "Both rifles are useless before the guards can blink. The crooks give up.", "You get one rifle. The other one fires into the ceiling and the plaster comes down on you."),
        O("Ambush the two at the vault", "fight", "You lock the vault door with two crooks inside it. They're not going anywhere.", "They hear you coming. It turns into a brawl and you take some hits."),
        O("Bluff: 'Sentinel's on his way'", "talk", "Two of them run for it straight into the police line. The others panic.", "Nobody believes you. One of them recognises the bluff and laughs."),
      ] },
      { kind: "rescue", text: "The leader grabs the bank manager and drags her toward the back door.", options: [
        O("Stop him cold with your power", "power", "He hits an invisible wall of you. The manager runs. He doesn't.", "He uses the manager as a shield. You back off, and he gets away with her purse."),
        O("Talk him into letting her go", "talk", "'You can walk out of here with a hostage charge or without one.' He lets her go.", "He doesn't listen. You have to tackle him anyway, badly."),
        O("Circle round and cut him off", "care", "You're waiting at the back door when he gets there. He just sits down.", "You take the long way round. Too long."),
      ] },
    ],
  },
  {
    id: "runaway_tram", title: "Runaway tram", icon: "🚋", places: ["downtown"], danger: 4, minLevel: 3,
    dispatch: "Brake failure on the downtown tram line. Forty passengers. Next stop is a busy junction.",
    beats: [
      { kind: "rescue", text: "The tram screams down the hill, sparks flying. The driver is frozen at the controls.", options: [
        O("Stop it with your power", "power", "Every muscle and every ounce of power. The tram groans to a halt a metre from the junction.", "You slow it, not stop it. It hits the barrier at walking pace. Minor injuries all round, including yours."),
        O("Jump on board and pull the emergency cable", "fight", "You find the manual brake cable and haul on it until your palms bleed. It works.", "The cable snaps in your hands. You get thrown into a seat."),
        O("Call the junction to clear the road", "care", "You get the lights switched to red in every direction. The tram coasts through an empty junction and slows on the flat.", "Only half the cars stop. The tram clips one."),
      ] },
      { kind: "talk", text: "The passengers are in a panic, crushing toward the doors.", options: [
        O("Calm everyone down", "talk", "'Everyone sit. You're safe. I've got you.' And they do.", "Nobody hears you over the screaming."),
        O("Get the doors open safely", "power", "The doors slide open one at a time and everyone walks out in an orderly line.", "The doors jam. You force one, and people pour out in a rush."),
        O("Help the injured first", "care", "You find two people with broken bones and keep them still until the paramedics arrive.", "In the crush you can't reach them in time."),
      ] },
    ],
  },
  {
    id: "lab_breach", title: "Containment breach", icon: "🧪", places: ["lab"], danger: 4, minLevel: 4,
    dispatch: "Research Lab reports a 'specimen' has escaped containment. They won't say what kind.",
    beats: [
      { kind: "fight", text: "Something with too many legs is loose in the corridor, and it's about the size of a fridge.", options: [
        O("Fight it with your power", "power", "It takes everything you've got, but the creature retreats into a containment cell and the door slams.", "It's fast. It gets a leg around you before you knock it back."),
        O("Wrestle it into a storeroom", "fight", "You grab it, it grabs you, and you both crash into the storeroom. You get out. It doesn't.", "It's much stronger than it looks. You lose."),
        O("Use the lab's own systems", "care", "You find the containment controls and flood the corridor with whatever the knock-out gas is. It sleeps.", "You press the wrong button. The sprinklers come on. It likes water."),
      ] },
      { kind: "rescue", text: "Two scientists are trapped behind a cracked glass wall, and the gas is leaking.", options: [
        O("Get them out with your power", "power", "Glass, scientists, out. Done.", "You get them out, but you breathe in some of the gas. You see colours for an hour."),
        O("Talk them through the emergency exit", "talk", "You guide them through the vents by voice. They come out the other side covered in dust and alive.", "They can't hear you over the alarms."),
        O("Seal the leak", "care", "You find the valve and shut it. The air clears.", "The valve's rusted shut."),
      ] },
    ],
  },
  {
    id: "gang_fight", title: "Gang brawl", icon: "✊", places: ["park", "studio", "downtown"], danger: 3, minLevel: 2, night: true,
    dispatch: "Large fight between rival groups. Weapons reported. Bystanders in the area.",
    beats: [
      { kind: "fight", text: "Twenty people, bats, bottles, and a terrified couple caught in the middle.", options: [
        O("Break it up with your power", "power", "One display of what you can do and the whole fight just stops.", "They turn on you instead. Twenty against one."),
        O("Wade in", "fight", "You drop the three biggest ones. The rest lose their nerve.", "You drop two. A bat catches you in the ribs."),
        O("Talk to the leaders", "talk", "You find the two leaders and somehow get them talking instead of swinging.", "Neither leader is in a talking mood."),
      ] },
      { kind: "rescue", text: "The couple is hurt and can't run.", options: [
        O("Get them clear with your power", "power", "You lift them out of the crowd and set them down two streets away.", "You get them out but take a bottle to the head for your trouble."),
        O("Shield them while they crawl away", "care", "You stand over them, taking hits, until they're clear.", "You protect one. The other gets trampled."),
        O("Point them out to the arriving police", "talk", "The police see them and pull them out. You disappear into the night.", "The police are busy arresting everyone, including the couple."),
      ] },
    ],
  },
  {
    id: "elbow_raid", title: "Elbow Clan raid", icon: "🥷", places: ["restaurant", "gym", "studio"], danger: 5, minLevel: 5, night: true,
    dispatch: "Masked group in black storming a business. Witnesses describe 'ninjas'. Possible Elbow Clan activity.",
    beats: [
      { kind: "fight", text: "Eight Elbow Clan ninjas, swords drawn, have the owner on their knees. They turn as one when you land.", options: [
        O("Unleash your power", "power", "When the smoke clears, six of them are unconscious and two are running.", "They're trained for this. Steel flashes. You take a cut you'll feel for weeks."),
        O("Fight them hand to hand", "fight", "You fight like a cornered cat. Eight become five become none.", "They swarm you. You're outnumbered and outclassed."),
        O("Challenge their leader to single combat", "talk", "Honour demands they accept. You win. They bow, and leave.", "They don't care about honour tonight."),
      ] },
      { kind: "rescue", text: "The owner's been taken out the back into a black van.", options: [
        O("Catch the van with your power", "power", "The van stops. The ninjas don't want to find out what's next. The owner walks free.", "The van gets away. You get the plates."),
        O("Follow them on foot", "care", "You track the van to a warehouse and call it in. The police raid it within the hour.", "You lose them in the docks."),
        O("Call Leadtool", "talk", "Leadtool picks up on the first ring. 'NINJAS? Say no more.' The van is a smoking wreck ten minutes later.", "Leadtool's phone goes to voicemail. 'Leave a message, I'm probably stabbing someone.'"),
      ] },
    ],
  },
  {
    id: "wraith_strike", title: "Wraith sighting", icon: "😈", places: ["downtown", "techhub", "bank", "park"], danger: 5, minLevel: 6,
    dispatch: "All units: The Wraith has been sighted. Sentinel is engaged across the city. Civilians, take shelter.",
    beats: [
      { kind: "fight", text: "Shadows pour down the street like ink. The Wraith hangs above it all, laughing.", options: [
        O("Take the Wraith on yourself", "power", "You hit the Wraith hard enough to break their concentration. The shadows collapse.", "The Wraith swats you aside like a fly. You hit a wall."),
        O("Protect the people instead", "care", "You get everyone into the subway before the shadows reach them. Not one civilian is hurt.", "You save most of them. Most."),
        O("Taunt the Wraith away from the crowd", "talk", "It works: the Wraith comes after you, away from everyone else. You lead them on a chase.", "The Wraith ignores you completely, and that's somehow worse."),
      ] },
      { kind: "fight", text: "The Wraith lands in front of you. Up close, their eyes are just... empty.", options: [
        O("Everything you've got", "power", "Your power and the Wraith's shadow collide. When the light comes back, the Wraith is gone, and the street is cheering your name.", "It's like hitting a black hole. You wake up as the paramedics arrive."),
        O("Hold the line until Sentinel arrives", "fight", "You last ninety seconds against the Wraith. Sentinel lands, sees you standing, and nods.", "You last twenty seconds. Sentinel arrives in time to catch you."),
        O("Find a weakness", "care", "Light. They hate light. You smash a transformer and the Wraith flees the glare.", "You don't find one in time."),
      ] },
    ],
  },
];

export function missionDef(id: string): MissionDef | undefined {
  return MISSIONS.find((m) => m.id === id) ?? VILLAIN_JOBS.find((m) => m.id === id) ?? FALLOUT_MISSIONS.find((m) => m.id === id);
}

export interface ScannerCall {
  id: string;
  missionId: string;
  place: string;
}

export interface ActiveMission {
  callId: string;
  missionId: string;
  place: string;
  stage: number;
  wins: number;
  log: { text: string; won: boolean }[];
  done: boolean;
  summary: string;
}

/** Hero work bookkeeping kept inside HeroState. */
export interface PatrolState {
  mission: ActiveMission | null;
  answered: string[];
  done: number;
  saves: number;
  today: { day: number; count: number };
}

export const isNight = (hour: number) => hour >= 18 || hour < 5;

/** Mission level: the power's level, or for the unpowered, experience on the street. */
export function heroLevel(s: GameState): number {
  if (s.powers && s.hero?.power) return s.hero.level;
  return Math.min(10, 1 + Math.floor((s.hero?.patrol?.done ?? 0) / 5));
}

/** Can this character answer scanner calls at all? */
export const canPatrol = (s: GameState) => !!edgeOf(s) || !!s.hero?.persona;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Calls on the scanner right now: a fresh set every three hours, busier at night, harder ones at higher levels. */
export function scannerCalls(s: GameState): ScannerCall[] {
  const level = heroLevel(s);
  const block = Math.floor(s.hour / 3);
  const night = isNight(s.hour);
  // Villains don't hear police calls: they get underworld tips instead.
  const pool = (isVillain(s) ? VILLAIN_JOBS : MISSIONS).filter((m) => !m.story && m.minLevel <= level + 1 && (!m.night || night) && (!m.day || !night));
  const count = (night ? 4 : 2) + (weatherOf(s).busy ? 1 : 0);
  const calls: ScannerCall[] = [];
  let seed = hash(`${s.name}|${s.day}|${block}`);
  for (let i = 0; i < 12 && calls.length < count && pool.length; i++) {
    seed = hash(`${seed}|${i}`);
    const m = pool[seed % pool.length];
    if (calls.some((c) => c.missionId === m.id)) continue;
    const place = m.places[(seed >>> 8) % m.places.length];
    calls.push({ id: `${s.day}-${block}-${m.id}`, missionId: m.id, place });
  }
  // The Wraith marked you: a personal call waits on the night scanner until you answer it.
  // The blackout arc's finale: heroes can get there before Sentinel does.
  // Registered heroes get one official Power Watch assignment a day: a hard call that pays a fee.
  if (isRegistered(s) && !isVillain(s) && registryOf(s).assignmentDay !== s.day) {
    const hard = MISSIONS.filter((m) => !m.story && m.danger >= 3 && m.minLevel <= level + 2);
    if (hard.length) {
      const m = hard[hash(`${s.name}|${s.day}|pw`) % hard.length];
      calls.unshift({ id: `${s.day}-pw-${m.id}`, missionId: m.id, place: m.places[0] });
    }
  }
  if (isBlackoutFinale(s) && !isVillain(s)) calls.unshift({ id: `${s.day}-blackout`, missionId: "blackout_bandit", place: "downtown" });
  if (night && s.hero?.story?.wraithCall) calls.unshift({ id: `${s.day}-wraith-personal`, missionId: "wraith_strike", place: "downtown" });
  // Consequences: a threat against your family, your own crew called in (helpers/consequences).
  calls.unshift(...falloutCalls(s));
  const answered = s.hero?.patrol?.answered ?? [];
  return calls.filter((c) => !answered.includes(c.id));
}

/** The odds of an option working, 0–1, from your power, techniques and skills. */
export function optionOdds(s: GameState, def: MissionDef, beat: MissionBeat, option: MissionOption): number {
  const p = perksOf(s);
  const h = s.hero;
  const sk = (k: "fighting" | "charisma" | "intelligence") => s.skills[k]?.level ?? 0;
  let chance = 0.58 - def.danger * 0.07;
  if (option.approach === "power" && !(s.powers && h?.power)) {
    // No power: this option means your gear, if you have any that helps.
    if (!combatGear(s).length) return 0.05;
    chance += (beat.kind === "fight" ? p.combat : beat.kind === "rescue" ? p.rescue : p.stealth / 2) * 0.8 + 0.04;
  } else if (option.approach === "power") {
    chance += (beat.kind === "fight" ? p.combat : beat.kind === "rescue" ? p.rescue : p.talk / 25) * 0.7 + (h?.level ?? 1) * 0.03 + 0.08;
    if ((h?.strain ?? 0) >= 70) chance -= 0.2;
  } else if (option.approach === "fight") chance += sk("fighting") * 0.07 + s.fitness * 0.015 + p.combat * 0.3 + p.guard * 0.1;
  else if (option.approach === "talk") chance += sk("charisma") * 0.07 + p.talk / 40;
  else chance += sk("intelligence") * 0.06 + p.stealth * 0.3 + p.rescue * 0.2;
  chance += teamUpBonus(s);
  // Karma: people you've helped turn up when it matters; people you've hurt don't.
  const karma = s.karma?.karma ?? 0;
  chance += Math.max(-0.05, Math.min(0.05, karma / 2000)) + (beat.kind === "rescue" && karma > 30 ? 0.03 : 0);
  if (def.villain) chance -= heatPenalty(s);
  return Math.max(0.08, Math.min(0.95, chance));
}

export function oddsLabel(odds: number): string {
  return odds >= 0.75 ? "Good odds" : odds >= 0.5 ? "Fair odds" : odds >= 0.3 ? "Risky" : "Long shot";
}

export function sanitizePatrol(raw: unknown): PatrolState {
  const p = (raw && typeof raw === "object" ? raw : {}) as Partial<PatrolState>;
  const m = p.mission;
  const mission = m && typeof m.missionId === "string" && missionDef(m.missionId) ? {
    callId: String(m.callId ?? ""), missionId: m.missionId, place: String(m.place ?? "downtown"),
    stage: Math.max(0, Math.min(2, Math.round(Number(m.stage) || 0))), wins: Math.max(0, Math.min(2, Math.round(Number(m.wins) || 0))),
    log: Array.isArray(m.log) ? m.log.filter((x) => x && typeof x.text === "string").map((x) => ({ text: x.text, won: !!x.won })).slice(0, 2) : [],
    done: !!m.done, summary: typeof m.summary === "string" ? m.summary : "",
  } : null;
  return {
    mission,
    answered: Array.isArray(p.answered) ? p.answered.filter((x): x is string => typeof x === "string").slice(-30) : [],
    done: Math.max(0, Math.round(Number(p.done) || 0)),
    saves: Math.max(0, Math.round(Number(p.saves) || 0)),
    today: p.today && Number.isFinite(p.today.day) ? { day: Number(p.today.day), count: Math.max(0, Number(p.today.count) || 0) } : { day: 0, count: 0 },
  };
}

export const MAX_MISSIONS_PER_DAY = 3;

export interface PatrolDeps {
  gainSkill: (skill: "fighting" | "charisma" | "intelligence", amount: number) => string;
  admit: (reason: string) => void;
  placeName: (id: string) => string;
  /** Hours to cross the city (power travel can make it shorter). */
  travelHours: () => number;
  /** A villain bust goes to court (helpers/law). Returns the arrest line. */
  arrest?: (charge: string, severity: number) => string;
}

type Res = { message: string; failed?: boolean; hours: number; energy: number; quiet?: boolean };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** `patrol:respond:<callId>`, `patrol:act:<option index>` and `patrol:end`. */
export function runPatrol(s: GameState, parts: string[], deps: PatrolDeps, rng: () => number = Math.random): Res {
  if (!canPatrol(s)) return no("The scanner is for people who can do something about it: a power, combat gear, or serious training.");
  if (!s.hero) s.hero = heroShell(s);
  const h = s.hero;
  const powered = !!(s.powers && h.power);
  const patrol = sanitizePatrol(h.patrol);
  const [, a, b] = parts;
  if (a === "respond") {
    if (patrol.mission && !patrol.mission.done) return no("Finish the call you're on first.");
    const call = scannerCalls(s).find((c) => c.id === b);
    if (!call) return no("That call has already been handled.");
    const today = patrol.today.day === s.day ? patrol.today.count : 0;
    if (today >= MAX_MISSIONS_PER_DAY) return no("You've answered three calls today. Even heroes need sleep.");
    if (s.energy < 20) return no("You need at least 20 energy to answer a call.");
    if (powered && h.strain >= 85) return no("Your power is too strained to risk it. Let it settle first.");
    const def = missionDef(call.missionId)!;
    if (def.minLevel > heroLevel(s) + 1 && !call.id.endsWith("-wraith-personal") && !call.id.includes("-pw-")) return no(`That call needs ${powered ? "a power level" : "street experience level"} of ${def.minLevel - 1} or more.`);
    const hours = s.location === call.place ? 0 : deps.travelHours();
    s.location = call.place;
    s.hero = { ...h, patrol: { ...patrol, mission: { callId: call.id, missionId: def.id, place: call.place, stage: 0, wins: 0, log: [], done: false, summary: "" }, answered: [...patrol.answered, call.id], today: { day: s.day, count: today + 1 } } };
    if (call.id.includes("-pw-")) s.registry = { ...registryOf(s), assignmentDay: s.day };
    const masked = h.persona ? `You pull on the mask. ${h.persona.name} is on the way.` : "No mask, no costume. Just you.";
    return { message: `${masked} You head to ${deps.placeName(call.place)}.`, hours, energy: 4, quiet: true };
  }
  const m = patrol.mission;
  if (a === "end") {
    if (!m) return no("You're not on a call.");
    s.hero = { ...h, patrol: { ...patrol, mission: null } };
    return { message: m.done ? "You slip away before the cameras arrive." : "You leave before it's over. Someone else will have to handle it.", hours: 0, energy: 0, quiet: true };
  }
  if (a === "act") {
    if (!m || m.done) return no("You're not on a call.");
    const def = missionDef(m.missionId)!;
    const beat = def.beats[m.stage];
    const option = beat?.options[Number(b)];
    if (!option) return no("Pick what you do.");
    const odds = optionOdds(s, def, beat, option);
    // Played as a mini-game (patrol:act:<i>:mg:<score>), or left to chance.
    const mg = parts[3] === "mg" && Number.isFinite(Number(parts[4])) ? Number(parts[4]) : null;
    const won = mg === null ? rng() < odds : mg >= 50;
    if (option.approach === "power" && powered) usePower(s, 10 + def.danger * 3, true, !!h.persona);
    const after = s.hero!;
    const log = [...m.log, { text: won ? option.win : option.lose, won }];
    const wins = m.wins + (won ? 1 : 0);
    let mission: ActiveMission = { ...m, stage: m.stage + 1, wins, log };
    let extra = "";
    if (!won) {
      const guard = perksOf(s).guard;
      const hurt = Math.round((4 + def.danger * 4) * (1 - guard) * (option.approach === "talk" || option.approach === "care" ? 0.4 : 1));
      if (hurt > 0) { s.health = clamp(s.health - hurt); extra = ` −${hurt} health.`; }
    }
    if (!won && beat.kind !== "talk") extra += wearGear(s);
    extra += onFalloutBeat(s, def.id, m.stage, option.approach, won);
    if (option.approach === "fight") extra += deps.gainSkill("fighting", 4);
    if (option.approach === "talk") extra += deps.gainSkill("charisma", 4);
    if (option.approach === "care") extra += deps.gainSkill("intelligence", 3);
    if (mission.stage >= def.beats.length) {
      const great = wins === 2;
      const fame = great ? 4 + def.danger * 2 : wins === 1 ? 2 + def.danger : -2;
      const bounty = !def.villain && great && rng() < 0.4 + def.danger * 0.08 ? def.danger * 30 + Math.floor(rng() * 40) : 0;
      s.hero = { ...after, patrol: { ...patrol, mission, done: patrol.done + 1, saves: patrol.saves + (wins > 0 ? 1 : 0), answered: patrol.answered.includes(m.callId) ? patrol.answered : [...patrol.answered, m.callId], today: patrol.today } };
      addFame(s, fame);
      // Unmasked heroics are on everyone's phone. Masked ones still get filmed: a big save puts the suit on camera.
      if (!h.persona) s.hero = { ...s.hero!, sightings: s.hero!.sightings + (great ? 2 : 1) };
      else if (!def.villain && rng() < (great ? 0.3 : 0.15) + def.danger * 0.04) s.hero = { ...s.hero!, sightings: s.hero!.sightings + 1 };
      if (!def.villain) s.reputation = clamp(s.reputation + (great ? 3 : wins ? 1 : -1));
      s.happiness = clamp(s.happiness + (great ? 8 : wins ? 3 : -6));
      if (bounty) s.money += bounty;
      const xp = gainPowerXp(s, 8 + def.danger * 4 + wins * 3);
      const who = h.persona?.name ?? "you";
      const job = def.villain ? finishJob(s, def, wins, rng, pactActive(s)) : null;
      const busted = job?.summary.startsWith("BUSTED") && deps.arrest ? " " + deps.arrest(def.title.toLowerCase(), Math.min(5, def.danger + 1)) : "";
      const official = def.villain ? "" : onRegisteredMission(s, def, m.callId, wins);
      const summary = job ? job.summary : great
        ? `A clean save. ${def.danger >= 4 ? "This one will be on every channel tonight." : "People will talk about this."}${bounty ? ` A grateful ${def.danger >= 4 ? "city council" : "business owner"} sends a reward of $${bounty}.` : ""}`
        : wins === 1 ? "Messy, but you made a difference. Nobody will forget that someone showed up." : `It went wrong. ${who === "you" ? "You" : who} limp${who === "you" ? "" : "s"} home knowing it could have been worse.`;
      mission = { ...mission, done: true, summary: summary + xp + official + busted };
      s.hero = { ...s.hero!, patrol: { ...s.hero!.patrol!, mission } };
      onArcMission(s, def.id, wins);
      const fallout = onFalloutEnd(s, def.id, wins);
      if (fallout) s.hero = { ...s.hero!, patrol: { ...s.hero!.patrol!, mission: { ...mission, summary: mission.summary + fallout } } };
      const story = onMissionEnd(s, def.id, m.callId, wins, def.danger, m.place);
      if (story) s.hero = { ...s.hero!, patrol: { ...s.hero!.patrol!, mission: { ...mission, summary: mission.summary + story } } };
      if (s.health <= 15) deps.admit("You collapse after the call.");
      return { message: `${log[log.length - 1].text}${extra} ${summary}`, hours: 1, energy: 8, quiet: true };
    }
    s.hero = { ...after, patrol: { ...patrol, mission } };
    if (s.health <= 15) {
      s.hero = { ...s.hero!, patrol: { ...s.hero!.patrol!, mission: null } };
      deps.admit("You're badly hurt and can't go on.");
      return { message: `${option.lose}${extra}`, hours: 1, energy: 8 };
    }
    return { message: `${log[log.length - 1].text}${extra}`, hours: 1, energy: 8, quiet: true };
  }
  return no("Nothing happens.");
}
