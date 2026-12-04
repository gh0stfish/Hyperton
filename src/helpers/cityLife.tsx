// City life: seasons, daily weather, public holidays and the city's running story arcs.
//
// * Weather is seeded per day and per season. It nudges your mood each morning, can slow travel and makes the
//   police scanner busier.
// * Holidays (dates in hypertonCalendar) each have one special activity somewhere in the city.
// * Story arcs unfold through the news over several days, one at a time: a rolling blackout with a culprit to catch,
//   a mayoral election you can vote in (the winner's policy sticks for a year), and the city marathon you can run.
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import { dateFromDay, holidayOn } from "./hypertonCalendar";
import type { HolidayId } from "./hypertonCalendar";
import { publishNewsArticle } from "./newsSystem";

// ---------------------------------------------------------------------------------------------------------------
// Seasons and weather

export type Season = "Spring" | "Summer" | "Autumn" | "Winter";
const SEASONS: Season[] = ["Spring", "Summer", "Autumn", "Winter"];
export function seasonOf(day: number): Season {
  return SEASONS[dateFromDay(day).monthIndex] ?? "Spring";
}

export type WeatherId = "sunny" | "clear" | "cloudy" | "rain" | "storm" | "fog" | "snow" | "heatwave" | "wind";
export interface Weather {
  id: WeatherId;
  label: string;
  /** Glyph id for the UI. */
  icon: string;
  /** Happiness change each morning. */
  mood: number;
  /** Travel takes longer (unless you have a fast power, or the transit policy). */
  slow: boolean;
  /** The scanner gets an extra call. */
  busy: boolean;
  line: string;
}

export const WEATHER: Record<WeatherId, Weather> = {
  sunny: { id: "sunny", label: "Sunny", icon: "☀️", mood: 3, slow: false, busy: false, line: "Blue sky from end to end. The whole city is in a good mood." },
  clear: { id: "clear", label: "Clear", icon: "🌤️", mood: 1, slow: false, busy: false, line: "A clear, easy day." },
  cloudy: { id: "cloudy", label: "Cloudy", icon: "☁️", mood: 0, slow: false, busy: false, line: "Grey and flat. Nobody's complaining, nobody's thrilled." },
  rain: { id: "rain", label: "Rain", icon: "🌧️", mood: -2, slow: false, busy: false, line: "Steady rain. Umbrellas everywhere, puddles at every crossing." },
  storm: { id: "storm", label: "Storm", icon: "⛈️", mood: -4, slow: true, busy: true, line: "Thunderstorm. Trams are crawling and the scanner won't stop." },
  fog: { id: "fog", label: "Fog", icon: "🌫️", mood: -1, slow: false, busy: true, line: "Thick fog off the river. You can barely see the next block." },
  snow: { id: "snow", label: "Snow", icon: "❄️", mood: 1, slow: true, busy: false, line: "Snow on every roof. Beautiful, and every road is a mess." },
  heatwave: { id: "heatwave", label: "Heatwave", icon: "🔥", mood: -2, slow: false, busy: true, line: "Scorching. Tempers are short and the fans are sold out." },
  wind: { id: "wind", label: "Windy", icon: "💨", mood: -1, slow: false, busy: false, line: "Gusty. Somebody's umbrella is flying over Downtown." },
};

const SEASON_WEATHER: Record<Season, [WeatherId, number][]> = {
  Spring: [["clear", 3], ["cloudy", 3], ["rain", 3], ["sunny", 2], ["wind", 1], ["storm", 1]],
  Summer: [["sunny", 4], ["clear", 2], ["heatwave", 2], ["storm", 1], ["cloudy", 1]],
  Autumn: [["cloudy", 3], ["rain", 3], ["fog", 2], ["wind", 2], ["clear", 1]],
  Winter: [["snow", 3], ["cloudy", 3], ["clear", 2], ["fog", 1], ["storm", 1]],
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Today's weather: the same for everyone in this save on this day. */
export function weatherOn(seed: string, day: number): Weather {
  const table = SEASON_WEATHER[seasonOf(day)];
  const total = table.reduce((n, [, w]) => n + w, 0);
  let roll = hash(`${seed}|weather|${day}`) % total;
  for (const [id, w] of table) {
    if (roll < w) return WEATHER[id];
    roll -= w;
  }
  return WEATHER.clear;
}
export const weatherOf = (s: GameState) => weatherOn(s.name, s.day);

/** Extra travel time from the weather, in hours. The transit policy keeps the trams running in any weather. */
export function weatherTravelDelay(s: GameState): number {
  return weatherOf(s).slow && s.city?.policy !== "transit" ? 0.5 : 0;
}

// ---------------------------------------------------------------------------------------------------------------
// Holidays

export interface HolidayActivity {
  holiday: HolidayId;
  place: string;
  title: string;
  hint: string;
  icon: string;
  hours: number;
  energy: number;
  cost: number;
}

export const HOLIDAY_ACTIVITIES: Record<HolidayId, HolidayActivity> = {
  newyear: { holiday: "newyear", place: "park", title: "Watch the first sunrise", hint: "1 hour · happiness +12 · a fresh start", icon: "🌅", hours: 1, energy: 3, cost: 0 },
  founders: { holiday: "founders", place: "downtown", title: "Join the Founders' parade", hint: "2 hours · happiness +15 · reputation +2", icon: "🎉", hours: 2, energy: 8, cost: 0 },
  capeday: { holiday: "capeday", place: "downtown", title: "Cape Day festival", hint: "2 hours · $10 cape · happiness +12 · fans love a real hero", icon: "🦸", hours: 2, energy: 6, cost: 10 },
  lanterns: { holiday: "lanterns", place: "park", title: "Light a lantern", hint: "1 hour · $5 · happiness +14 · for someone you miss", icon: "🏮", hours: 1, energy: 2, cost: 5 },
  longnight: { holiday: "longnight", place: "home", title: "Longest Night dinner", hint: "2 hours · $20 · happiness +18 · fullness +40", icon: "🍲", hours: 2, energy: 4, cost: 20 },
};

/** Today's holiday activity at this place, if there is one. */
export function holidayActivityAt(s: GameState, place: string): HolidayActivity | null {
  const h = holidayOn(s.day);
  if (!h) return null;
  const a = HOLIDAY_ACTIVITIES[h.id];
  return a.place === place ? a : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Story arcs

export type ArcId = "blackout" | "election" | "marathon";
export type Policy = "transit" | "rent";

export interface CityLifeState {
  arc: { id: ArcId; start: number; outcome: string | null } | null;
  /** When the next arc may start. */
  nextArcDay: number;
  /** How many arcs have run, for rotation. */
  arcsRun: number;
  /** The current mayor's policy (from the last election). */
  policy: Policy | null;
  /** The year of the last election. */
  electionYear: number;
  /** Your vote in the current election. */
  vote: "quill" | "brandt" | null;
  /** Your marathon finishing place this year, if you ran. */
  racePlace: number | null;
  /** Days you've done the holiday activity. */
  holidaysDone: number[];
}

export function emptyCity(): CityLifeState {
  return { arc: null, nextArcDay: 4, arcsRun: 0, policy: null, electionYear: 0, vote: null, racePlace: null, holidaysDone: [] };
}

const ARC_IDS: ArcId[] = ["blackout", "election", "marathon"];
export function sanitizeCity(raw: unknown): CityLifeState {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CityLifeState>;
  const a = r.arc;
  return {
    arc: a && ARC_IDS.includes(a.id) && Number.isFinite(a.start) ? { id: a.id, start: Math.round(a.start), outcome: typeof a.outcome === "string" ? a.outcome : null } : null,
    nextArcDay: Number.isFinite(r.nextArcDay) ? Math.max(1, Math.round(Number(r.nextArcDay))) : 4,
    arcsRun: Math.max(0, Math.round(Number(r.arcsRun) || 0)),
    policy: r.policy === "transit" || r.policy === "rent" ? r.policy : null,
    electionYear: Math.max(0, Math.round(Number(r.electionYear) || 0)),
    vote: r.vote === "quill" || r.vote === "brandt" ? r.vote : null,
    racePlace: Number.isFinite(r.racePlace) && Number(r.racePlace) > 0 ? Math.round(Number(r.racePlace)) : null,
    holidaysDone: Array.isArray(r.holidaysDone) ? r.holidaysDone.filter((d) => Number.isFinite(d)).slice(-20) : [],
  };
}

const cityOf = (s: GameState): CityLifeState => s.city ?? emptyCity();
function setCity(s: GameState, patch: Partial<CityLifeState>): void {
  s.city = { ...cityOf(s), ...patch };
}

interface Stage { at: number; headline: string; summary: string; body: string; outlet: string; category: string }

export const ARC_LENGTH: Record<ArcId, number> = { blackout: 6, election: 7, marathon: 5 };
/** Days (from the arc start) on which the player can act. */
export const BLACKOUT_FINALE = 5;
export const ELECTION_DAY = 6;
export const RACE_DAY = 4;

const QUILL = "Mara Quill";
const BRANDT = "Otto Brandt";

function arcStages(id: ArcId, seed: string, start: number): Stage[] {
  if (id === "blackout") return [
    { at: 0, outlet: "hyperton-daily", category: "Top Stories", headline: "Lights out in the Tech Hub: rolling blackout baffles grid operator", summary: "Three city blocks lost power for two hours overnight.", body: "Hyperton Power says the outage 'did not behave like a fault'. Engineers found the main cables cut cleanly, and warm." },
    { at: 1, outlet: "daily-wire", category: "Crime", headline: "Second blackout hits Downtown. Witnesses describe a figure in a copper mask", summary: "A person was seen walking away from a substation moments before the lights went out.", body: "Two night-shift workers describe a tall figure in a copper mask 'humming like a fridge'. Police are treating the outages as deliberate." },
    { at: 2, outlet: "hero-gossip", category: "Superheroes", headline: "Meet the Blackout Bandit: the internet names the outage culprit", summary: "The copper-masked saboteur now has a nickname, a fan page and three conspiracy theories.", body: "Hero Gossip can exclusively reveal that nobody knows who the Blackout Bandit is. Theories include a disgruntled engineer, a very angry ghost and 'definitely a magnet guy'." },
    { at: 3, outlet: "herowatch", category: "Superheroes", headline: "Sentinel joins the hunt for the Blackout Bandit", summary: "The city's best-known hero has been seen above the power grid at night.", body: "HeroWatch understands Sentinel is patrolling substations. Residents are asked to report anyone in a copper mask, and to keep torches handy." },
    { at: BLACKOUT_FINALE, outlet: "hyperton-daily", category: "Top Stories", headline: "Blackout Bandit spotted heading for the Downtown power station", summary: "Police scanners are lighting up. The whole grid could be the target.", body: "Officers have cordoned off three blocks. Heroes, the police and a worrying number of onlookers are converging on Downtown." },
  ];
  if (id === "election") {
    const poll = 44 + (hash(`${seed}|poll|${start}`) % 13);
    return [
      { at: 0, outlet: "hyperton-daily", category: "Politics", headline: `Mayoral race opens: ${QUILL} vs ${BRANDT}`, summary: "Transit versus rents: Hyperton picks a mayor in six days.", body: `${QUILL} promises all-weather trams 'so a little snow never strands anyone again'. ${BRANDT} promises a cap on rents and household bills. Polling stations open Downtown on election day.` },
      { at: 2, outlet: "daily-wire", category: "Politics", headline: `Poll: ${QUILL} ${poll}%, ${BRANDT} ${100 - poll}%`, summary: "The race is closer than either campaign expected.", body: "Undecided voters say they care most about getting to work on time and paying the rent, which is unhelpful to both campaigns." },
      { at: 4, outlet: "the-spotlight", category: "Politics", headline: "Debate night: a microphone fails, a candidate sings", summary: "The mayoral debate goes off-script in the best way.", body: `When the sound system failed, ${BRANDT} sang the city anthem unprompted. ${QUILL} said the trams would have got the engineer there sooner. Both claimed victory.` },
      { at: ELECTION_DAY, outlet: "hyperton-daily", category: "Politics", headline: "Election day: polls open Downtown until 10 PM", summary: "Every vote counts. Probably.", body: "Polling stations are open on Main Street. Bring yourself; the ballot is short." },
    ];
  }
  return [
    { at: 0, outlet: "hyperton-sports", category: "Sports", headline: "The Hyperton Marathon returns. Anyone can enter", summary: "Race day is in four days. Turn up at City Park in the morning.", body: "Organisers expect 3,000 runners, two people in a horse costume and, as every year, rumours that Sentinel will run it. He never has." },
    { at: 2, outlet: "hyperton-sports", category: "Sports", headline: "Marathon course revealed: Downtown to City Park", summary: "Hills, bridges and one notorious cobbled stretch.", body: "Runners face the Main Street hill, the river bridge and the cobbles of Old Market Lane before the finish line at City Park." },
    { at: RACE_DAY, outlet: "hyperton-sports", category: "Sports", headline: "It's race day: the Hyperton Marathon starts at City Park", summary: "Runners gather from 6 AM. Last starters leave at 2 PM.", body: "Water stations, a brass band and a lot of nervous stretching. Spectators are asked not to give runners cake. Some will anyway." },
  ];
}

function publish(s: GameState, st: Stage, key: string): void {
  try {
    publishNewsArticle(s as never, { headline: st.headline, outletId: st.outlet, category: st.category as never, summary: st.summary, body: st.body, eventKey: key, verified: true });
  } catch { /* News is flavour. */ }
}

/** The arc running today, with how far in it is. */
export function activeArc(s: GameState): { id: ArcId; dayIn: number } | null {
  const a = cityOf(s).arc;
  if (!a) return null;
  const dayIn = s.day - a.start;
  return dayIn >= 0 && dayIn < ARC_LENGTH[a.id] ? { id: a.id, dayIn } : null;
}

export const isElectionDay = (s: GameState) => { const a = activeArc(s); return a?.id === "election" && a.dayIn === ELECTION_DAY; };
export const isRaceDay = (s: GameState) => { const a = activeArc(s); return a?.id === "marathon" && a.dayIn === RACE_DAY; };
export const isBlackoutFinale = (s: GameState) => { const a = activeArc(s); return a?.id === "blackout" && a.dayIn === BLACKOUT_FINALE && !cityOf(s).arc?.outcome; };

/** Close an arc: work out the outcome, publish the result and schedule the next one. */
function resolveArc(s: GameState, logs: string[]): void {
  const c = cityOf(s);
  const a = c.arc!;
  if (a.id === "blackout") {
    const caught = a.outcome === "player";
    const hero = s.hero?.persona?.name ?? "a newcomer";
    publish(s, caught
      ? { at: 0, outlet: "herowatch", category: "Superheroes", headline: `${hero} stops the Blackout Bandit`, summary: "The copper-masked saboteur is in custody. The lights are staying on.", body: `It wasn't Sentinel this time. ${hero} reached the Downtown power station first and ended the Blackout Bandit's spree. The Bandit turned out to be a former grid engineer with a grudge and a home-made glove.` }
      : { at: 0, outlet: "herowatch", category: "Superheroes", headline: "Sentinel ends the Blackout Bandit's spree", summary: "The copper-masked saboteur is in custody after a night-time stand-off.", body: "Sentinel caught the Blackout Bandit at the Downtown power station. The Bandit turned out to be a former grid engineer with a grudge and a home-made glove. Power is back across the city." },
      `arc-blackout-end-${a.start}`);
    logs.push(caught ? "The city is talking about how the Blackout Bandit was caught. By you." : "The Blackout Bandit has been caught. The lights are staying on.");
  } else if (a.id === "election") {
    // The polls, plus a nudge from your vote.
    const poll = 44 + (hash(`${s.name}|poll|${a.start}`) % 13);
    const swing = (hash(`${s.name}|swing|${a.start}`) % 9) - 4;
    const quill = poll + swing + (c.vote === "quill" ? 3 : c.vote === "brandt" ? -3 : 0);
    const winner = quill >= 50 ? "quill" : "brandt";
    const name = winner === "quill" ? QUILL : BRANDT;
    const pct = winner === "quill" ? quill : 100 - quill;
    const policy: Policy = winner === "quill" ? "transit" : "rent";
    setCity(s, { policy });
    publish(s, { at: 0, outlet: "hyperton-daily", category: "Politics", headline: `${name} elected mayor of Hyperton with ${pct}%`, summary: winner === "quill" ? "All-weather trams are coming." : "Household bills are getting a cap.", body: winner === "quill" ? `${QUILL} has promised that snow and storms will never slow the city's trams again, starting tomorrow.` : `${BRANDT} has promised to cap rents and household bills, starting tomorrow.` }, `arc-election-end-${a.start}`);
    logs.push(`${name} wins the mayoral election${c.vote ? (c.vote === winner ? ". Your candidate won." : ". Your candidate lost.") : ""} ${policy === "transit" ? "Weather no longer slows the trams." : "Household bills are 15% cheaper."}`);
  } else {
    publish(s, { at: 0, outlet: "hyperton-sports", category: "Sports", headline: "Marathon results: a photo finish and a horse costume DNF", summary: c.racePlace ? `Among the finishers: ${s.name}, in ${ordinal(c.racePlace)} place.` : "Thousands finished. Two people in a horse costume did not.", body: `The winner crossed the line in two hours and nine minutes. ${c.racePlace ? `Local resident ${s.name} finished ${ordinal(c.racePlace)}. ` : ""}Sentinel did not run it. Again.` }, `arc-marathon-end-${a.start}`);
  }
  setCity(s, { arc: null, nextArcDay: s.day + 5 + (hash(`${s.name}|gap|${s.day}`) % 4), vote: null });
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/** Each morning: weather mood, the holiday greeting and the next chapter of the city's story. */
export function tickCityLife(s: GameState, logs: string[]): void {
  const w = weatherOf(s);
  if (w.mood) s.happiness = Math.max(0, Math.min(100, s.happiness + w.mood));
  logs.push(`${w.label}, ${seasonOf(s.day).toLowerCase()}. ${w.line}`);
  const h = holidayOn(s.day);
  if (h) {
    s.happiness = Math.min(100, s.happiness + 4);
    logs.push(`Happy ${h.name}! ${h.blurb}`);
  }
  if (dateFromDay(s.day).dayOfYear === 1 && s.day > 1) setCity(s, { racePlace: null });
  let c = cityOf(s);
  if (c.arc && s.day - c.arc.start >= ARC_LENGTH[c.arc.id]) {
    resolveArc(s, logs);
    c = cityOf(s);
  }
  if (!c.arc && s.day >= c.nextArcDay) {
    // The others rotate; an election only once a year.
    const year = dateFromDay(s.day).year;
    let id = ARC_IDS[(c.arcsRun + (hash(s.name) % 3)) % 3];
    if (id === "election" && c.electionYear === year) id = ARC_IDS[(c.arcsRun + 1 + (hash(s.name) % 3)) % 3] === "election" ? "blackout" : ARC_IDS[(c.arcsRun + 1 + (hash(s.name) % 3)) % 3];
    setCity(s, { arc: { id, start: s.day, outcome: null }, arcsRun: c.arcsRun + 1, ...(id === "election" ? { electionYear: year } : {}) });
    c = cityOf(s);
  }
  const arc = activeArc(s);
  if (arc) {
    const st = arcStages(arc.id, s.name, c.arc!.start).find((x) => x.at === arc.dayIn);
    if (st) {
      publish(s, st, `arc-${arc.id}-${c.arc!.start}-${st.at}`);
      logs.push(`In the news: ${st.headline}.`);
    }
  }
}

/** A finished scanner mission that belongs to an arc. */
export function onArcMission(s: GameState, missionId: string, wins: number): void {
  const c = cityOf(s);
  if (missionId === "blackout_bandit" && c.arc?.id === "blackout" && wins > 0) setCity(s, { arc: { ...c.arc, outcome: "player" } });
}

type Res = { message: string; failed?: boolean; hours: number; energy: number };
const no = (message: string): Res => ({ message, failed: true, hours: 0, energy: 0 });

/** `city:holiday`, `city:vote:<quill|brandt>`, `city:race`. */
export function runCity(s: GameState, parts: string[]): Res {
  const [, a, b] = parts;
  const c = cityOf(s);
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  if (a === "holiday") {
    const act = holidayActivityAt(s, s.location);
    if (!act) return no("There's no holiday celebration here today.");
    if (c.holidaysDone.includes(s.day)) return no("You've already celebrated today.");
    if (s.money < act.cost) return no(`You need $${act.cost} for that.`);
    s.money -= act.cost;
    setCity(s, { holidaysDone: [...c.holidaysDone, s.day] });
    let message = "";
    if (act.holiday === "newyear") { s.happiness = clamp(s.happiness + 12); message = "The sun comes up over the river and the whole hill cheers. New year, new you. Or the same you, but rested."; }
    else if (act.holiday === "founders") { s.happiness = clamp(s.happiness + 15); s.reputation = clamp(s.reputation + 2); message = "Confetti, brass bands and a float shaped like the old town hall. Somebody hands you a flag and you wave it like you mean it."; }
    else if (act.holiday === "capeday") {
      s.happiness = clamp(s.happiness + 12);
      const persona = s.hero?.persona;
      if (persona && persona.alignment === "Hero" && s.hero) {
        s.hero = { ...s.hero, fame: Math.min(100, s.hero.fame + 5) };
        message = `Kids are dressed as Sentinel, Leadtool and, you notice, ${persona.name}. You buy a cheap cape and keep a very straight face. (Fame +5)`;
      } else message = "Everyone's in a cape. You buy one too. A child salutes you. You salute back.";
    } else if (act.holiday === "lanterns") { s.happiness = clamp(s.happiness + 14); message = "You write a name on the paper, light the candle and let it go. Hundreds of lanterns drift up over the park. It's quiet for a long moment."; }
    else { s.happiness = clamp(s.happiness + 18); s.hunger = clamp(s.hunger + 40); message = "A long dinner, candles everywhere, and nobody's allowed to go to bed early. The longest night goes by fast."; }
    return { message, hours: act.hours, energy: act.energy };
  }
  if (a === "vote") {
    if (!isElectionDay(s)) return no("There's no election today.");
    if (s.location !== "downtown") return no("Polling stations are Downtown.");
    if (s.hour < 7 || s.hour >= 22) return no("Polls are open 7 AM to 10 PM.");
    if (c.vote) return no("You've already voted.");
    if (b !== "quill" && b !== "brandt") return no("Pick a candidate.");
    setCity(s, { vote: b });
    s.happiness = clamp(s.happiness + 3);
    return { message: `You vote for ${b === "quill" ? QUILL : BRANDT} and collect an 'I voted' sticker. Results tomorrow morning.`, hours: 1, energy: 1 };
  }
  if (a === "race") {
    if (!isRaceDay(s)) return no("The marathon isn't today.");
    if (s.location !== "park") return no("The marathon starts at City Park.");
    if (s.hour < 6 || s.hour >= 14) return no("Starters leave between 6 AM and 2 PM.");
    if (c.racePlace) return no("You've already run it.");
    if (s.energy < 40) return no("You need at least 40 energy to run a marathon.");
    const fit = (s.skills.fitness?.level ?? 0) * 6 + Math.min(30, s.fitness * 1.5) + (s.health - 50) / 5;
    const power = s.powers && s.hero?.power === "speed" ? 25 : 0;
    const luck = hash(`${s.name}|race|${s.day}`) % 15;
    const score = Math.max(0, fit + power + luck);
    const place = Math.max(1, Math.round(3000 - score * 45));
    setCity(s, { racePlace: place });
    s.happiness = clamp(s.happiness + (place <= 100 ? 20 : 10));
    s.health = clamp(s.health - 6);
    let prize = 0;
    if (place <= 3) prize = [0, 500, 250, 100][place];
    s.money += prize;
    const message = place <= 3
      ? `You cross the line ${ordinal(place)}! The crowd goes wild. Prize: $${prize}.${power ? " Nobody can prove anything." : ""}`
      : place <= 100 ? `You finish ${ordinal(place)} out of 3,000. Your legs will never forgive you, but that's a great time.`
      : `You finish ${ordinal(place)} out of 3,000. You beat the horse costume. That's what matters.`;
    return { message, hours: 4, energy: 35 };
  }
  return no("Nothing happens.");
}
