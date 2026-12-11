// PULSE follow-ups: conversations that keep going.
//
// After a topic, the conversation has a thread. You can push it further (ask more, share something of your own,
// lighten it up, show you get it, tease them, or change the subject), and sometimes they ask YOU something:
// about work, your love life, your family, the city, or (when your storylines and karma have caught up with you)
// the rumours. How long a thread runs depends on their PULSE sociability and patience; how each move lands depends
// on their sliders, your relationship and your charisma.
//
// This module is data and pure scoring. pulseTalk does the talking (voice, tone, effects).
// Only TYPES come from gameEngine.

import type { GameState } from "./gameEngine";
import type { PulseProfile } from "./pulseEngine";

export type FollowMove = "more" | "share" | "lighten" | "empathise" | "tease" | "answer";
export type Group = "family" | "social" | "work" | "local";
export type FuOutcome = "great" | "good" | "meh" | "bad";

export interface Thread {
  /** The topic this thread grew out of. */
  topic: string;
  last: FuOutcome;
  depth: number;
  /** A question they've asked you, waiting for an answer. */
  question: Question | null;
}

export interface Answer { id: string; label: string; tone: "honest" | "dodge" | "joke" | "lie" }
export interface Question { id: string; text: string; answers: Answer[] }

export const MOVES: { id: Exclude<FollowMove, "answer">; label: string; icon: string }[] = [
  { id: "more", label: "Tell me more", icon: "👂" },
  { id: "share", label: "Share your side", icon: "🙋" },
  { id: "empathise", label: "Show you get it", icon: "🤝" },
  { id: "lighten", label: "Lighten the mood", icon: "😄" },
  { id: "tease", label: "Tease them", icon: "😜" },
];

/** How many follow-ups this person will put up with in one thread (1–5). */
export function threadLimit(p: PulseProfile, rel: number): number {
  const x = p.personality;
  return Math.max(1, Math.min(5, 1 + Math.round(x.sociability / 40) + Math.round(x.patience / 60) + (rel >= 70 ? 1 : 0)));
}

/** How well a move suits this person (added to the usual conversation score). */
export function moveFit(move: FollowMove, p: PulseProfile, last: FuOutcome, group: Group): number {
  const x = p.personality, c = p.communication;
  const d = (v: number) => v - 50;
  const momentum = last === "great" ? 8 : last === "good" ? 4 : last === "meh" ? -2 : -8;
  switch (move) {
    case "more": return momentum + d(x.sociability) * 0.3 + d(x.trust) * 0.2 + d(c.messageLength) * 0.1;
    case "share": return momentum + d(x.empathy) * 0.35 + d(x.patience) * 0.1;
    case "empathise": return (last === "bad" || last === "meh" ? 10 : 0) + d(x.empathy) * 0.2 + d(100 - x.emotionalControl) * 0.2;
    case "lighten": return (last === "bad" ? 4 : 0) + d(x.humour) * 0.45 - (group === "work" ? d(c.formality) * 0.2 : 0);
    case "tease": return momentum + d(x.humour) * 0.4 + d(x.trust) * 0.2 + d(c.sarcasm) * 0.2 - (group === "work" ? 12 : 0) - (group === "family" ? 4 : 0);
    case "answer": return d(x.empathy) * 0.15;
  }
}

/** Answer scoring: honesty, dodging, jokes and lies land differently on different people. */
export function answerFit(a: Answer, q: Question, p: PulseProfile, rng: () => number): { fit: number; caught: boolean } {
  const x = p.personality;
  const d = (v: number) => v - 50;
  const confession = q.id.startsWith("rumour");
  switch (a.tone) {
    case "honest": return { fit: (confession ? -10 + d(x.empathy) * 0.4 + d(x.trust) * 0.2 : 8 + d(x.trust) * 0.2), caught: false };
    case "dodge": return { fit: -4 + d(x.patience) * 0.2 - d(x.assertiveness) * 0.15, caught: false };
    case "joke": return { fit: d(x.humour) * 0.4 - (confession ? 8 : 0), caught: false };
    case "lie": {
      // Perceptive, distrustful people catch lies.
      const caught = rng() < 0.2 + Math.max(0, d(x.empathy)) / 150 + Math.max(0, d(100 - x.trust)) / 150;
      return { fit: caught ? -30 : 6, caught };
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What they ask you. Story-, karma- and life-aware.
// ---------------------------------------------------------------------------------------------------------------

const A = (id: string, label: string, tone: Answer["tone"]): Answer => ({ id, label, tone });

/** Something they might ask you next, or null. Deterministic for a given rng. */
export function pickQuestion(s: GameState, group: Group, key: string, rng: () => number): Question | null {
  const qs: Question[] = [];
  const flags = s.storylines?.flags ?? {};
  const karma = s.karma?.karma ?? 0;
  const deeds = s.karma?.deeds ?? [];
  const recentBad = deeds.some((dd) => !dd.good && dd.weight >= 3 && s.day - dd.day <= 10);
  const partner = (s.romance?.bonds ?? []).find((b) => ["dating", "exclusive", "engaged", "married"].includes(b.stage) && b.key !== key);
  const arcs = (s.storylines?.runs ?? []).filter((r) => !r.ending).map((r) => r.id);

  if (s.employment && group !== "work") qs.push({ id: "work", text: `So how's it going at ${s.employment.employer}?`, answers: [A("good", "Honestly? Pretty good", "honest"), A("hard", "It's grinding me down", "honest"), A("joke", "They haven't found out I'm faking it yet", "joke"), A("dodge", "Let's not talk about work", "dodge")] });
  if (!s.employment && group === "family") qs.push({ id: "nojob", text: "Any luck on the job front, {pet}?", answers: [A("trying", "I'm looking, I promise", "honest"), A("plan", "I've got a plan. Trust me", "dodge"), A("lie", "I've got a few interviews lined up", "lie")] });
  if (partner && group !== "work") qs.push({ id: "partner", text: `And how are things with ${partner.name.split(" ")[0]}?`, answers: [A("great", "Really good, actually", "honest"), A("rocky", "A bit rocky, if I'm honest", "honest"), A("joke", "They haven't dumped me yet", "joke"), A("dodge", "Ask me another time", "dodge")] });
  if (!partner && (group === "family" || group === "social") && s.age >= 20) qs.push({ id: "single", text: group === "family" ? "Are you seeing anyone, {pet}? You can tell me." : "Seeing anyone these days?", answers: [A("no", "Nope, just me", "honest"), A("maybe", "Maybe. Too soon to say", "dodge"), A("joke", "I'm married to my work", "joke")] });
  if (group === "family") qs.push({ id: "eating", text: "Are you eating properly? Sleeping?", answers: [A("yes", "Yes, I'm looking after myself", s.hunger > 40 && s.energy > 30 ? "honest" : "lie"), A("no", "Not really, no", "honest"), A("joke", "Define 'properly'", "joke")] });
  if (group !== "work") qs.push({ id: "city", text: "Did you see the news? {headline}. Crazy, right?", answers: [A("yes", "I saw. This city never sleeps", "honest"), A("joke", "Just another Tuesday in Hyperton", "joke"), A("no", "I try not to read the news", "dodge")] });
  if (group === "work") qs.push({ id: "weekend", text: "Got anything good planned for your days off?", answers: [A("yes", "A few things, yeah", "honest"), A("rest", "Sleeping. Mostly sleeping", "joke"), A("dodge", "Not really", "dodge")] });
  if (arcs.includes("racket") && group !== "work") qs.push({ id: "rumour_racket", text: "I heard the Elbow Clan has been leaning on businesses. Is yours okay?", answers: [A("honest", "They came by. I'm handling it", "honest"), A("dodge", "It's fine. Nothing to worry about", "dodge"), A("lie", "Never heard of them", "lie")] });
  if (arcs.includes("family") && group === "family") qs.push({ id: "rumour_sibling", text: "Has your brother or sister been asking you for money? Be straight with me.", answers: [A("honest", "Yes. They're in trouble", "honest"), A("dodge", "That's between us", "dodge"), A("lie", "No, why?", "lie")] });
  if (flags.coin_genuine && group === "social") qs.push({ id: "coin", text: "Is it true you found some old coin that's worth a fortune?", answers: [A("honest", "Maybe. It's a long story", "honest"), A("joke", "I wish", "joke"), A("lie", "No, it's a replica", "lie")] });
  if (recentBad && (group === "family" || group === "social")) qs.push({ id: "rumour_crime", text: "Can I ask you something? People are saying things about you. Bad things. Is any of it true?", answers: [A("honest", "Some of it. I'm not proud of it", "honest"), A("dodge", "People say a lot of things", "dodge"), A("lie", "Of course not", "lie")] });
  if (karma >= 40 && group !== "work") qs.push({ id: "goodsoul", text: "Someone told me you helped them out when nobody else would. That was you, wasn't it?", answers: [A("honest", "Yeah. It was nothing", "honest"), A("joke", "I have no idea what you're talking about", "joke")] });
  if (s.law?.custody?.stage === "fugitive") qs.push({ id: "rumour_police", text: "The police came round asking about you. What's going on?", answers: [A("honest", "I'm in trouble. I'll explain", "honest"), A("dodge", "It's a misunderstanding", "dodge"), A("lie", "They've got the wrong person", "lie")] });
  if (!qs.length) return null;
  // Rumours and the law come first when they apply.
  const urgent = qs.filter((q) => q.id.startsWith("rumour"));
  if (urgent.length && rng() < 0.6) return urgent[Math.floor(rng() * urgent.length)];
  return qs[Math.floor(rng() * qs.length)];
}

/** Their reaction to your answer. */
export const ANSWER_LINES: Record<Answer["tone"], Record<FuOutcome, string[]>> = {
  honest: {
    great: ["Thank you for telling me the truth. That means a lot.", "I'm really glad you told me. Really.", "See, this is why I like talking to you."],
    good: ["Okay. I appreciate you being straight with me.", "Fair enough. Thanks for being honest.", "That makes sense."],
    meh: ["Oh. Okay. That's… a lot to take in.", "Right. Well. I didn't expect that.", "Hm. Okay."],
    bad: ["I wish you hadn't told me that. I don't know what to say.", "Wow. I need a minute.", "I'm going to pretend I didn't hear that."],
  },
  dodge: {
    great: ["Fair. Mystery suits you.", "Ha, okay, keep your secrets."],
    good: ["Alright, alright. I won't push.", "Okay, I get it. Another time."],
    meh: ["You always do that. Change the subject.", "Hm. Fine."],
    bad: ["Why won't you ever just answer a question?", "You know I can tell when you're hiding something."],
  },
  joke: {
    great: ["Ha! Okay, that's good.", "You're ridiculous. I love it.", "Stop, I can't breathe."],
    good: ["Heh. Fair.", "Okay, that got a smile out of me."],
    meh: ["Mm. Very funny.", "Was that a joke?"],
    bad: ["I was being serious.", "Not everything's a punchline, you know."],
  },
  lie: {
    great: ["Oh, good. That's a relief.", "Okay. I believe you."],
    good: ["Alright. If you say so.", "Okay, good."],
    meh: ["…Okay.", "If you say so."],
    bad: ["Don't lie to me. I can always tell.", "You're lying. You were always a terrible liar.", "Wow. Okay. I know that's not true."],
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Lines for follow-up moves. {topic} is the thing you were talking about.
// ---------------------------------------------------------------------------------------------------------------

export const TOPIC_NOUN: Record<string, string> = {
  catchup: "everything", checkin: "how you're feeling", memories: "back home", mynews: "my news", advice: "what you said",
  citytalk: "the city", joke: "that", vent: "my day", plans: "our plans", deep: "all of this", flirt: "us",
  shop: "the project", smalltalk: "the office", taskhelp: "the task", personal: "life outside work", bossgripe: "the boss",
  afterwork: "after work", update: "the work", feedback: "your feedback", idea: "the idea", promotion: "the promotion",
};

type Pool = Record<FuOutcome, string[]>;
const ME: Record<Exclude<FollowMove, "answer">, string[]> = {
  more: ["Wait, go back. Tell me more about that.", "And then what happened?", "Okay, I need the full story.", "How did that make you feel?"],
  share: ["Funny, something like that happened to me too.", "Can I tell you something? I've been feeling the same way.", "Honestly, I get it. Here's my version…", "That reminds me of something."],
  empathise: ["That sounds really hard.", "I hear you. That's a lot.", "You don't have to have it all figured out.", "For what it's worth, I'm on your side."],
  lighten: ["Okay, this calls for a terrible joke.", "On the bright side, at least nobody got turned into a frog.", "Want to hear what Leadtool said to a parking meter?", "Life's too short. Let's talk about something stupid."],
  tease: ["Oh, so THAT's why you've been acting weird.", "You're such a softie, you know that?", "I'm telling everyone about this.", "Look at you, getting all serious."],
};

const THEM: Record<Group, Record<Exclude<FollowMove, "answer">, Pool>> = {
  family: {
    more: {
      great: ["Oh, where do I even start? So, {topic}…", "Pour yourself something, {pet}, this is a long one.", "You really want to know? Okay. You asked for it."],
      good: ["Well, it's like I said. But there's a bit more to it.", "Nothing dramatic. Your aunt has opinions, as always.", "I'll tell you, but don't repeat it."],
      meh: ["There's not much more to say, really.", "That's about it, {pet}.", "You know how it is."],
      bad: ["Why are you suddenly so interested?", "I'd rather not go over it again.", "Let's leave it."],
    },
    share: {
      great: ["You never tell me these things! Thank you, {pet}.", "Oh, sweetheart. I'm so glad you told me.", "You sound so grown up. When did that happen?"],
      good: ["I didn't know that. Thank you for telling me.", "That sounds just like you.", "Hm. I remember you doing that as a kid too."],
      meh: ["Mm. That's nice.", "Right, right.", "Okay."],
      bad: ["Is everything about you?", "I was in the middle of something, {pet}.", "Hm. If you say so."],
    },
    empathise: {
      great: ["Thank you. I needed to hear that.", "You always know what to say. You get that from me.", "Come here. I miss you."],
      good: ["You're sweet. I'll be fine.", "That helps, it really does.", "I know, I know."],
      meh: ["Don't worry about me.", "It's fine. I'm fine."],
      bad: ["Don't patronise me, {pet}.", "You don't have to manage me."],
    },
    lighten: {
      great: ["Ha! You were always the funny one.", "Stop it, you'll make me snort.", "Oh, I needed that."],
      good: ["Heh. Okay, okay.", "You and your jokes."],
      meh: ["Very funny.", "Mm-hm."],
      bad: ["This isn't the time for jokes.", "Can you be serious for one minute?"],
    },
    tease: {
      great: ["Oh, you little… fine, guilty.", "Don't you start with me! Ha!", "You haven't changed one bit."],
      good: ["Watch it, {pet}.", "Cheeky."],
      meh: ["Hm.", "Very mature."],
      bad: ["That's not funny.", "I'm still your family, you know. A little respect."],
    },
  },
  social: {
    more: {
      great: ["Okay, so you know how {topic} was going? It got WAY more complicated.", "Oh, you're going to love this.", "Honestly? I've been dying to tell someone."],
      good: ["Not much more to it, but there's this one detail…", "So basically, yeah. With a twist.", "Okay, so…"],
      meh: ["That's pretty much it.", "Eh. It is what it is.", "Not much to tell."],
      bad: ["Can we not?", "I already said all I wanted to say.", "Drop it."],
    },
    share: {
      great: ["Wait, seriously? Same! We're the same person.", "I'm so glad you told me that.", "Okay, now I feel way less weird about it."],
      good: ["Ha, that tracks.", "Oh yeah? Huh.", "That's kind of the same thing, yeah."],
      meh: ["Cool.", "Huh. Okay.", "Right."],
      bad: ["Not everything has to be about you.", "I wasn't finished.", "Okay…"],
    },
    empathise: {
      great: ["Thanks. Seriously. That means a lot.", "You're a good friend, you know that?", "I needed someone to say that."],
      good: ["Yeah. Thanks.", "Appreciate it.", "It helps to say it out loud."],
      meh: ["I'm fine, honestly.", "Yeah, well."],
      bad: ["I don't need a therapist.", "You don't get it, but okay."],
    },
    lighten: {
      great: ["HA! Okay, that's the best thing I've heard all week.", "I'm stealing that.", "Stop, you're going to make me cry-laugh."],
      good: ["Heh. Nice.", "Okay, that's pretty good."],
      meh: ["…Was that a joke?", "Sure."],
      bad: ["Read the room.", "Not funny."],
    },
    tease: {
      great: ["Oh, it's on now.", "Says you! Remember last month?", "Okay, fair, I deserved that."],
      good: ["Shut up. Ha.", "Rude. Accurate, but rude."],
      meh: ["Okay.", "Wow."],
      bad: ["Not cool.", "Seriously?"],
    },
  },
  work: {
    more: {
      great: ["Glad you asked. There's a whole backstory on {topic}.", "Okay, between us? There's more going on than people think.", "Sure. So here's where it stands."],
      good: ["There's a bit more, nothing major.", "Short version: it's moving.", "I'll send you the notes."],
      meh: ["That's the gist.", "Not much else to add.", "That's all I've got."],
      bad: ["I don't really discuss that at work.", "Let's keep it to the task.", "I'd rather not."],
    },
    share: {
      great: ["Oh, that's useful. I didn't know you'd done that.", "Huh. We should compare notes more often.", "Good to know you've been there too."],
      good: ["Fair point.", "That's helpful context.", "Okay, noted."],
      meh: ["Mm.", "Right.", "Okay."],
      bad: ["I didn't ask, but okay.", "Can we get back to it?"],
    },
    empathise: {
      great: ["Thanks. It's been a week.", "Appreciate that. Really.", "Nice to know someone notices."],
      good: ["Thanks.", "Yeah. It's fine. Thanks."],
      meh: ["It's just work.", "I'm okay."],
      bad: ["I'm fine. Let's keep it professional.", "I don't need sympathy, I need the report."],
    },
    lighten: {
      great: ["Ha! Okay, I needed that.", "Don't let the boss hear you. Ha.", "That's going in the group chat."],
      good: ["Heh.", "Okay, that's funny."],
      meh: ["Mm.", "Right."],
      bad: ["Maybe save the jokes for after work.", "Not really the time."],
    },
    tease: {
      great: ["Says the one who replied-all last week.", "Okay, okay, guilty."],
      good: ["Ha. Watch it.", "Fair."],
      meh: ["Hm.", "Okay."],
      bad: ["That's not appropriate.", "I'd keep that kind of thing out of the office."],
    },
  },
  local: {
    more: {
      great: ["Kid, I have stories you would not believe.", "Oh, you want the long version? Sit down.", "Now we're talking."],
      good: ["There's a bit more, sure.", "Ha. Long story. Short version:"],
      meh: ["That's about it.", "Eh."],
      bad: ["Nah.", "Some other time."],
    },
    share: {
      great: ["Ha! You're alright, you know that?", "See, THIS is why I like you."],
      good: ["Huh. Not bad.", "Fair enough."],
      meh: ["Mm.", "Sure."],
      bad: ["Okay, buddy.", "Uh huh."],
    },
    empathise: {
      great: ["…Thanks. Don't tell anyone I got misty.", "You're a good one."],
      good: ["Eh, I'll live.", "Thanks."],
      meh: ["I'm fine.", "Yeah, yeah."],
      bad: ["Don't go soft on me.", "Save it."],
    },
    lighten: {
      great: ["HA! Okay, that one's good.", "I'm gonna use that."],
      good: ["Heh.", "Not bad."],
      meh: ["Hm.", "If you say so."],
      bad: ["Tough crowd. Me. I'm the tough crowd.", "No."],
    },
    tease: {
      great: ["Oh, you're asking for it now.", "Ha! Takes one to know one."],
      good: ["Watch it.", "Cheeky."],
      meh: ["Hm.", "Wow."],
      bad: ["Not funny, kid.", "Careful."],
    },
  },
};

export const meLine = (move: Exclude<FollowMove, "answer">, rng: () => number) => ME[move][Math.floor(rng() * ME[move].length) % ME[move].length];
export const themLine = (group: Group, move: Exclude<FollowMove, "answer">, outcome: FuOutcome, rng: () => number) => {
  const pool = THEM[group][move][outcome];
  return pool[Math.floor(rng() * pool.length) % pool.length];
};

/** They've had enough of this thread. */
export const WRAP_UP: Record<Group, string[]> = {
  family: ["Anyway, I'll let you go, {pet}. Call me more often.", "Listen to me going on. Look after yourself, okay?"],
  social: ["Okay, I've talked your ear off. Something else?", "Anyway! What else is new?"],
  work: ["Right, I should get back to it.", "Anyway, I've got a deadline. Catch you later."],
  local: ["Alright, kid, that's enough jawing.", "Anyway. You know where to find me."],
};

/** Their question pops up after a topic, more often from chatty, curious people. */
export function asksBack(p: PulseProfile, rel: number, rng: () => number): boolean {
  const x = p.personality;
  return rng() < 0.15 + x.sociability / 300 + Math.max(0, rel - 40) / 250;
}
