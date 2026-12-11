// Hero story beats: the player's masked persona on the Power Watch board, and how the city's capes react to it.
//
// * Your persona gets its own Power Watch record (id "player"), kept in step with your fame, rescues and exposure.
// * Leadtool crashes in once you've answered a few calls and offers a loud, three-call team-up.
// * The Wraith notices you once you're famous (or ranked) and marks you: a personal night-time scanner call.
// * Sentinel finds you on a rooftop once you've stood up to the Wraith or climbed into the top 5.
//
// * Villains get their own beats: the Wraith offers a pact, Leadtool comes hunting when the heat is up, and
//   Sentinel offers a way back.
//
// Sentinel's private life stays private here: he gives advice, never his name.

import type { GameState } from "./gameEngine";
import type { HeroRecord } from "./newsSystem";
import { publishNewsArticle } from "./newsSystem";
import { PLAYER_HERO_ID, projectedPosition, recordPowerWatchActivity } from "./powerWatchSystem";
import { POWERS, addFame, perksOf } from "./heroSystem";
import { heatOf, tickHeat } from "./villainPath";
import { gearItems } from "./gear";
import { BALANCE } from "./balance";

export type StoryBeatId = "leadtool" | "wraith" | "sentinel" | "wraith_offer" | "leadtool_hunt" | "sentinel_redeem";

export interface HeroStory {
  /** Beats already shown. */
  seen: StoryBeatId[];
  /** The beat waiting to be shown, if any. */
  beat: StoryBeatId | null;
  /** Calls left with Leadtool tagging along. */
  teamUp: number;
  /** The Wraith has marked you. */
  rival: boolean;
  /** A personal Wraith call is waiting on the night scanner. */
  wraithCall: boolean;
  /** Best Power Watch position reached, or null. */
  bestRank: number | null;
  /** Debut coverage has run. */
  debut: boolean;
  /** Villains: jobs left under the Wraith's protection. */
  pact: number;
}

export function emptyStory(): HeroStory {
  return { seen: [], beat: null, teamUp: 0, rival: false, wraithCall: false, bestRank: null, debut: false, pact: 0 };
}

const BEATS: StoryBeatId[] = ["leadtool", "wraith", "sentinel", "wraith_offer", "leadtool_hunt", "sentinel_redeem"];
export function sanitizeStory(raw: unknown): HeroStory {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<HeroStory>;
  const isBeat = (x: unknown): x is StoryBeatId => typeof x === "string" && (BEATS as string[]).includes(x);
  return {
    seen: Array.isArray(r.seen) ? [...new Set(r.seen.filter(isBeat))] : [],
    beat: isBeat(r.beat) ? r.beat : null,
    teamUp: Math.max(0, Math.min(3, Math.round(Number(r.teamUp) || 0))),
    rival: r.rival === true,
    wraithCall: r.wraithCall === true,
    bestRank: Number.isFinite(r.bestRank) && Number(r.bestRank) >= 1 ? Math.round(Number(r.bestRank)) : null,
    debut: r.debut === true,
    pact: Math.max(0, Math.min(5, Math.round(Number(r.pact) || 0))),
  };
}

const storyOf = (s: GameState): HeroStory => ({ ...emptyStory(), ...s.hero?.story });
function setStory(s: GameState, patch: Partial<HeroStory>): void {
  if (!s.hero) return;
  s.hero = { ...s.hero, story: { ...storyOf(s), ...patch } };
}
const isHero = (s: GameState) => s.hero?.persona?.alignment === "Hero";

/** Keep the persona's Power Watch record in step with the hero state. Removes it when there's no persona. */
export function syncPlayerRecord(s: GameState): void {
  const h = s.hero;
  const persona = h?.persona ?? null;
  const idx = s.heroes.findIndex((x) => x.id === PLAYER_HERO_ID);
  const crimeRep = s.crime?.rep ?? 0;
  const infamous = crimeRep >= BALANCE.crime.tiers[3].min;
  if (!persona || !h) {
    // No mask, but notorious enough that Power Watch tracks you under your own name.
    if (infamous) {
      const old = idx >= 0 ? s.heroes[idx] : undefined;
      const record: HeroRecord = {
        id: PLAYER_HERO_ID, name: s.name, powers: s.powers && h?.power ? [POWERS[h.power].name] : ["Criminal network"], secretIdentity: s.name, identityPublic: true,
        status: "Wanted", reputation: crimeRep, affiliation: s.crime?.org ? s.crime.org.name : "Independent", avatarSeed: s.name,
        history: old?.history?.length ? old.history : [{ day: s.day, text: "Flagged by Power Watch as a person of interest in organised crime." }],
        alignment: "Villain", recognition: Math.round(crimeRep * 0.6), historicalScore: Math.round(Math.max(old?.historicalScore ?? 0, crimeRep * 0.8)), recentScore: old?.recentScore ?? 0,
        threatLevel: crimeRep, successfulRescues: 0, crimeRecord: s.crime?.committed ?? 0, activity: s.law?.custody?.stage === "prison" ? "Serving a sentence at Blackwater" : "Operating in Hyperton",
      };
      s.heroes = idx >= 0 ? s.heroes.map((x, i) => (i === idx ? record : x)) : [...s.heroes, record];
    } else if (idx >= 0) s.heroes = s.heroes.filter((x) => x.id !== PLAYER_HERO_ID);
    return;
  }
  const villain = persona.alignment === "Villain";
  const old = idx >= 0 ? s.heroes[idx] : undefined;
  const fame = h.fame;
  const record: HeroRecord = {
    id: PLAYER_HERO_ID,
    name: persona.name,
    powers: h.power && s.powers ? [POWERS[h.power].name] : gearItems(s).length ? [...new Set(gearItems(s).map((g) => g.name))].slice(0, 2) : ["Peak human training"],
    secretIdentity: s.name,
    identityPublic: h.exposed,
    status: villain ? (heatOf(s) >= 70 || infamous ? "Wanted" : "Villain") : s.registry?.status === "registered" ? "Registered" : h.exposed ? "Exposed" : "Active",
    reputation: Math.round(fame),
    affiliation: villain ? (s.crime?.org?.name ?? "Independent · Hyperton") : s.registry?.status === "registered" ? `Power Watch · Licence ${s.registry.licenseNo}` : s.registry?.status === "revoked" ? "Unlicensed · licence revoked" : "Vigilante · unregistered",
    avatarSeed: persona.name,
    history: old?.history?.length ? old.history : [{ day: persona.createdDay, text: villain ? "A new masked figure starts making trouble." : "A new masked figure starts answering police calls." }],
    alignment: villain ? "Villain" : "Hero",
    recognition: Math.round(Math.max(old?.recognition ?? 0, villain ? fame * 0.5 : fame + (s.registry?.status === "registered" ? 10 : 0))),
    historicalScore: Math.round(Math.max(old?.historicalScore ?? 0, fame * 0.8)),
    recentScore: old?.recentScore ?? 0,
    threatLevel: villain ? Math.round(Math.max(old?.threatLevel ?? 0, fame, heatOf(s) * 0.6, crimeRep)) : 5,
    successfulRescues: old?.successfulRescues ?? 0,
    crimeRecord: old?.crimeRecord ?? 0,
    activity: old?.activity ?? "New on the scene",
  };
  s.heroes = idx >= 0 ? s.heroes.map((x, i) => (i === idx ? record : x)) : [...s.heroes, record];
}

/** The persona's current Power Watch position (live projection) and the published weekly one. */
export function playerStanding(s: GameState): { projected: number | null; published: number | null } {
  const published = [...(s.heroRankings || []), ...(s.villainRankings || [])].find((r) => r.characterId === PLAYER_HERO_ID)?.position ?? null;
  return { projected: projectedPosition(s.heroes || [], PLAYER_HERO_ID), published };
}

function queue(s: GameState, beat: StoryBeatId): void {
  const st = storyOf(s);
  if (st.beat || st.seen.includes(beat)) return;
  setStory(s, { beat });
}

const LEADTOOL_QUIPS = [
  "Leadtool narrates the whole thing out loud, including the parts where he gets stabbed.",
  "Leadtool asks the crowd to rate the rescue out of ten. Somebody says four. He takes it personally.",
  "Leadtool loses an arm, finds it, and puts it back on while complaining about the budget of this episode.",
  "Leadtool signs an autograph for a man who did not ask for one.",
  "Leadtool tries to do your catchphrase. You don't have a catchphrase. Now you do, apparently.",
];

/**
 * Called when a scanner call finishes. Records the work on Power Watch, runs the team-up and personal Wraith call,
 * and queues story beats. Returns extra text for the mission summary.
 */
export function onMissionEnd(s: GameState, missionId: string, callId: string, wins: number, danger: number, place: string): string {
  const h = s.hero;
  if (!h?.persona) return "";
  syncPlayerRecord(s);
  const villain = h.persona.alignment === "Villain";
  if (wins > 0) recordPowerWatchActivity(s, PLAYER_HERO_ID, villain ? "villainy" : wins === 2 && danger >= 4 ? "defeat" : "rescue", 3 + danger * 2 + wins * 2);
  else recordPowerWatchActivity(s, PLAYER_HERO_ID, "publicity", 2);
  if (villain) return villainMissionEnd(s);
  let extra = "";
  const st = storyOf(s);
  if (st.teamUp > 0) {
    extra += ` ${LEADTOOL_QUIPS[(s.day + callId.length + st.teamUp) % LEADTOOL_QUIPS.length]}`;
    setStory(s, { teamUp: st.teamUp - 1 });
    if (st.teamUp === 1) extra += " 'That's a wrap on season one!' Leadtool salutes and wanders off.";
  }
  if (!st.debut && wins > 0) {
    setStory(s, { debut: true });
    try {
      publishNewsArticle(s as never, {
        headline: `Who is ${h.persona.name}? New masked hero spotted`,
        outletId: "hero-gossip",
        category: "Superheroes" as never,
        summary: `A newcomer calling themselves ${h.persona.name} stepped in on a police call.`,
        body: `Witnesses describe a masked figure arriving before the police and leaving before the cameras. "They just showed up," one said. Power Watch has opened a file.`,
        relatedHeroId: PLAYER_HERO_ID,
        eventKey: `player-debut-${s.name}`,
        verified: false,
      });
    } catch { /* News is flavour. */ }
    extra += ` Hero Gossip is already asking: who is ${h.persona.name}?`;
  }
  const personal = callId.endsWith("-wraith-personal");
  if (personal) {
    setStory(s, { wraithCall: false });
    if (wins > 0) {
      addFame(s, 6);
      queue(s, "sentinel");
    }
  }
  const patrol = s.hero?.patrol;
  if ((patrol?.done ?? 0) >= 3) queue(s, "leadtool");
  return extra;
}

/** A villain job finished: run down the Wraith's pact and queue the villain beats. */
function villainMissionEnd(s: GameState): string {
  const st = storyOf(s);
  let extra = "";
  if (st.pact > 0) {
    setStory(s, { pact: st.pact - 1 });
    extra = st.pact === 1 ? " The Wraith's shadows pull back from you. The pact is spent." : " Shadows cover your exit. The Wraith keeps its word.";
  }
  queueVillainBeats(s);
  return extra;
}

function queueVillainBeats(s: GameState): void {
  const h = s.hero;
  if (!h?.persona || h.persona.alignment !== "Villain") return;
  const heat = heatOf(s);
  if (heat >= 80 && storyOf(s).seen.includes("leadtool_hunt")) queue(s, "sentinel_redeem");
  if (heat >= 60) queue(s, "leadtool_hunt");
  if (h.fame >= 30) queue(s, "wraith_offer");
}

/** Villains working under the Wraith's pact earn more and draw less heat. */
export function pactActive(s: GameState): boolean {
  return storyOf(s).pact > 0;
}

/** Odds bonus while Leadtool is tagging along. */
export function teamUpBonus(s: GameState): number {
  return storyOf(s).teamUp > 0 ? 0.12 : 0;
}

/** Daily, after the weekly Power Watch update: keep the record fresh, report rank changes and queue reactions. */
export function tickHeroStory(s: GameState, logs: string[]): void {
  tickHeat(s);
  syncPlayerRecord(s);
  const h = s.hero;
  if (!h?.persona) return;
  const st = storyOf(s);
  const { published } = playerStanding(s);
  if (published && (st.bestRank === null || published < st.bestRank)) {
    const first = st.bestRank === null;
    setStory(s, { bestRank: published });
    if (h.persona.alignment === "Hero") {
      logs.push(first ? `Power Watch: ${h.persona.name} enters the hero rankings at #${published}.` : `Power Watch: ${h.persona.name} climbs to #${published}.`);
      if (first) {
        try {
          publishNewsArticle(s as never, {
            headline: `${h.persona.name} breaks into the Power Watch top 10`,
            outletId: "herowatch",
            category: "Superheroes" as never,
            summary: `The newcomer ${h.persona.name} is ranked #${published} this week.`,
            body: `Power Watch's weekly assessment lists ${h.persona.name} at #${published}, citing a growing record of answered calls. Their identity remains unknown.`,
            relatedHeroId: PLAYER_HERO_ID,
            eventKey: `player-top10-${s.name}`,
            verified: true,
          });
        } catch { /* News is flavour. */ }
      }
    }
  }
  if (h.persona.alignment === "Villain") { queueVillainBeats(s); return; }
  if (!isHero(s)) return;
  const best = storyOf(s).bestRank;
  if ((best !== null || h.fame >= 35) && (h.level >= 2 || (h.patrol?.done ?? 0) >= 5)) queue(s, "wraith");
  if (best !== null && best <= 5 && storyOf(s).seen.includes("wraith")) queue(s, "sentinel");
}

export interface StoryChoice { id: string; label: string; hint: string }
export interface StoryBeatView { id: StoryBeatId; speaker: string; speakerId: string; alignment: "Hero" | "Villain"; title: string; text: string; choices: StoryChoice[] }

/** The beat waiting to be shown, ready to render. */
export function storyBeat(s: GameState): StoryBeatView | null {
  const st = s.hero?.story;
  const persona = s.hero?.persona;
  if (!st?.beat || !persona) return null;
  const name = persona.name;
  if (st.beat === "leadtool") return {
    id: "leadtool", speaker: "Leadtool", speakerId: "leadtool", alignment: "Hero", title: "Leadtool drops in",
    text: `Something heavy lands on the car next to you. The car loses. A lead-grey figure climbs out of the dent, a sword in each hand, waving. "HI! Big fan. Medium fan. Leadtool. You've seen the merch. You haven't? Rude. Look, ${name}, you've been doing the rooftop thing, the brooding thing, the saving-cats thing. Respect. But you know what this story needs? A team-up episode. What do you say?"`,
    choices: [
      { id: "team", label: "Team up", hint: "Your next 3 calls: better odds, a lot more noise" },
      { id: "solo", label: "Fly solo", hint: "He'll get over it. Probably." },
    ],
  };
  if (st.beat === "wraith_offer") return {
    id: "wraith_offer", speaker: "The Wraith", speakerId: "the-wraith", alignment: "Villain", title: "An offer in the dark",
    text: `Your reflection in the window doesn't move when you do. It smiles instead. "${name}. You have a talent for making this city nervous. I could make you untouchable. The shadows will hide your exits, the police will look the wrong way, and the money will be better. All I ask is that you remember who helped you."`,
    choices: [
      { id: "join", label: "Take the deal", hint: "Next 5 jobs: 30% more loot, half the heat" },
      { id: "refuse", label: "Work alone", hint: "A little notoriety. The Wraith remembers." },
    ],
  };
  if (st.beat === "leadtool_hunt") return {
    id: "leadtool_hunt", speaker: "Leadtool", speakerId: "leadtool", alignment: "Hero", title: "Leadtool comes knocking",
    text: `A knock on the rooftop door. Then the door is gone, because Leadtool kicked it in. "Knock knock! Who's there? A guy with a WANTED poster of you, ${name}. Nice mask. I'm legally obligated to say 'surrender'. I'm spiritually obligated to say 'please don't, this is way more fun'."`,
    choices: [
      { id: "fight", label: "Fight him", hint: "Win for notoriety. Lose and it hurts" },
      { id: "run", label: "Run for it", hint: "Lose a little face, lose some heat" },
    ],
  };
  if (st.beat === "sentinel_redeem") return {
    id: "sentinel_redeem", speaker: "Sentinel", speakerId: "sentinel", alignment: "Hero", title: "Sentinel offers a hand",
    text: `He doesn't break the door down. He just knocks, and waits. When you open it, Sentinel is standing in the rain with his hands empty. "${name}. I've seen people go further down this road than you, and I've seen what's at the end of it. It's not too late. Put the mask to better use. I'll make sure the police lose your file."`,
    choices: [
      { id: "accept", label: "Take his hand", hint: "Become a hero. Heat wiped, notoriety halved" },
      { id: "refuse", label: "Shut the door", hint: "He'll be back. The heat won't go away." },
    ],
  };
  if (st.beat === "wraith") return {
    id: "wraith", speaker: "The Wraith", speakerId: "the-wraith", alignment: "Villain", title: "The Wraith takes notice",
    text: `You get home and the lights won't turn on. Every shadow in the room leans toward you at once. A voice comes from inside the walls: "${name}. Little light, burning so bright. I've been watching you, and now I'm curious. Come and find me." The lights flicker back. On your table sits a black feather, cold to the touch.`,
    choices: [
      { id: "stand", label: "Stand your ground", hint: "Fame up. The Wraith will be waiting on the night scanner" },
      { id: "hide", label: "Lie low", hint: "Fame and press attention cool off" },
    ],
  };
  return {
    id: "sentinel", speaker: "Sentinel", speakerId: "sentinel", alignment: "Hero", title: "A nod from Sentinel",
    text: `A gust of wind, and Sentinel is standing on the ledge beside you as if he'd been there all along. Up close he looks tired, the way only people who never stop look tired. "You've been good for this city, ${name}." He watches the traffic far below. "One piece of advice. Keep the mask on. Not for you. For the people you go home to."`,
    choices: [
      { id: "ask", label: "Ask who he really is", hint: "+1 skill point" },
      { id: "thank", label: "Thank him", hint: "+1 skill point, a little fame" },
    ],
  };
}

/** story:<beat>:<choice> */
export function runStory(s: GameState, parts: string[]): { message: string; failed?: boolean } {
  const [, beat, choice] = parts;
  const st = storyOf(s);
  if (!s.hero || st.beat !== beat) return { message: "That moment has passed.", failed: true };
  const seen = [...st.seen, st.beat];
  let message = "";
  if (beat === "leadtool") {
    if (choice === "team") {
      setStory(s, { seen, beat: null, teamUp: 3 });
      message = `"YES. Cue the montage." He goes for a high five and misses. Leadtool will tag along on your next 3 calls.`;
    } else {
      setStory(s, { seen, beat: null });
      message = `"Wow. Okay. Cancelling the friendship bracelets." He leaves, comes back, and shouts: "Offer stands! I'm in the phone book! Under L! For Legend!"`;
    }
  } else if (beat === "wraith") {
    if (choice === "stand") {
      setStory(s, { seen, beat: null, rival: true, wraithCall: true });
      addFame(s, 4);
      message = "You say it to the empty room: \"I'll be there.\" The next time you check the scanner at night, the Wraith will be waiting.";
    } else {
      setStory(s, { seen, beat: null });
      s.hero = { ...s.hero!, fame: Math.max(0, s.hero!.fame - 6), exposure: Math.max(0, s.hero!.exposure - 10) };
      message = "You stay off the rooftops for a while. The feather goes in a drawer. It's still cold days later.";
    }
  } else if (beat === "sentinel") {
    setStory(s, { seen, beat: null });
    s.hero = { ...s.hero!, points: s.hero!.points + 1 };
    if (choice === "ask") message = "He almost smiles. \"Someone who's been doing this too long.\" Then he's gone, and the ledge is just a ledge. (+1 skill point)";
    else {
      addFame(s, 3);
      message = "\"Thank me by staying alive.\" He's gone before you can answer. You stand there a while, feeling taller. (+1 skill point)";
    }
  } else if (beat === "wraith_offer") {
    if (choice === "join") {
      setStory(s, { seen, beat: null, pact: 5 });
      message = "\"Wise.\" The reflection steps back into the dark. For the next 5 jobs, the shadows work for you.";
    } else {
      setStory(s, { seen, beat: null });
      addFame(s, 3);
      message = "\"Pride. How charming.\" The window is just a window again. Word gets round that you turned down the Wraith.";
    }
  } else if (beat === "leadtool_hunt") {
    if (choice === "fight") {
      const odds = Math.min(0.85, 0.35 + perksOf(s).combat * 0.6 + (s.hero!.level ?? 1) * 0.03);
      if (Math.random() < odds) {
        addFame(s, 6);
        s.hero = { ...s.hero!, heat: Math.min(100, heatOf(s) + 5) };
        message = "You put Leadtool through a water tower. He climbs out, reattaches a finger and gives you a thumbs up. \"Ten out of ten. Same time next week?\"";
      } else {
        s.health = Math.max(5, s.health - 25);
        s.hero = { ...s.hero!, heat: Math.max(0, heatOf(s) - 10) };
        message = "He fights like a man who can't die, because he can't. You wake up zip-tied to a lamppost with a sticky note: \"Called the cops. Kidding. Be better. xo L\". Health −25.";
      }
    } else {
      s.hero = { ...s.hero!, heat: Math.max(0, heatOf(s) - 8), fame: Math.max(0, s.hero!.fame - 3) };
      message = "You go out the window. He shouts after you: \"RUDE! I brought snacks!\" Heat −8.";
    }
    setStory(s, { seen, beat: null });
  } else if (beat === "sentinel_redeem") {
    if (choice === "accept") {
      const persona = s.hero!.persona!;
      s.hero = { ...s.hero!, persona: { ...persona, alignment: "Hero" }, heat: 0, fame: Math.round(s.hero!.fame / 2) };
      setStory(s, { seen, beat: null, pact: 0 });
      message = `He nods once. By morning your file is gone. ${persona.name} is a hero now, and the scanner sounds different.`;
    } else {
      setStory(s, { seen, beat: null });
      s.hero = { ...s.hero!, heat: Math.min(100, heatOf(s) + 5) };
      message = "\"Then I'll see you again.\" He's gone. The rain keeps falling.";
    }
  } else return { message: "That moment has passed.", failed: true };
  syncPlayerRecord(s);
  return { message };
}
