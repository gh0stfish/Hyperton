/**
 * Hyperton - Prologue: A New Year.
 * The script for the opening sequence, written from the prologue document. It is plain data so the
 * prologue screen can stay a small player: every beat has art, lines, and (optionally) choices.
 *
 * Differences from the original draft, by design decision:
 *  - the guide is called Leadtool (the game's NPC name);
 *  - the player TYPES their name when Leadtool asks, then decides how much of it he learns;
 *  - age (18-37) is asked alongside the identity question.
 */
import type { Origin } from "./generateLore";

export type Speaker = "narrator" | "you" | "leadtool" | "ninja" | "leader";
export type NameChoice = "tell" | "refuse" | "worst" | "first" | "fake";
export type LeverChoice = "help" | "plan" | "refuse";
export type ArtId = "train" | "shatter" | "panic" | "ninjas" | "arrival" | "meet" | "lever" | "exit" | "safe" | "breakfast";

export interface PrologueCtx {
  name: string;
  alias: string;
  origin: Origin | null;
  nameChoice: NameChoice | null;
  leverChoice: LeverChoice | null;
  gender: string;
  age: number | null;
}

export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name.trim();

/** What Leadtool calls the player from now on. */
export function nicknameFor(c: PrologueCtx): string {
  if (c.nameChoice === "fake") return c.alias.trim() || "Buddy";
  if (c.nameChoice === "refuse" || !c.nameChoice) return "Buddy";
  return firstNameOf(c.name) || "Buddy";
}

export function disclosureFor(c: PrologueCtx): "full" | "first" | "fake" | "none" {
  if (c.nameChoice === "tell" || c.nameChoice === "worst") return "full";
  if (c.nameChoice === "first") return "first";
  if (c.nameChoice === "fake") return "fake";
  return "none";
}

type Text = string | ((c: PrologueCtx) => string);

export interface Line {
  speaker: Speaker;
  text: Text;
}

export interface Choice {
  id: string;
  label: Text;
  /** Smaller line under the label. */
  sub?: Text;
  /** Pick this choice and show an inline text box for the answer. */
  textFor?: "identity" | "alias";
  patch?: (c: PrologueCtx, typed: string) => Partial<PrologueCtx>;
  next: string;
}

export interface Beat {
  id: string;
  art: ArtId;
  /** Caption shown on the art panel. */
  stamp?: string;
  lines: Line[];
  /** The beat shows a name box (the typed name). */
  nameInput?: boolean;
  /** The beat shows an age stepper. */
  ageInput?: boolean;
  choices?: Choice[];
  /** If no choices: where "Continue" goes. "__finish" hands off to the game. */
  next?: string;
}

const resolve = (t: Text, c: PrologueCtx) => (typeof t === "function" ? t(c) : t);
export const say = resolve;

const ORIGIN_NOTE: Record<Origin, string[]> = {
  home: [
    "You have lived here for as long as you can remember.",
    "Your family is likely to have roots in the city, and you may already know a few people. Some relationships may be close; others may be complicated.",
  ],
  returning: [
    "You lived in or regularly visited Hyperton when you were younger, but you’ve been away for years.",
    "You remember parts of the city, though plenty has changed. You may have old friends here, but time and distance could have strained those relationships. Your family may still be around, or they may have moved on.",
  ],
  new: [
    "You recently moved to Hyperton.",
    "You don’t have established friendships in the city, and there’s only a small chance that family members already live here.",
  ],
};

export const BEATS: Record<string, Beat> = {
  train: {
    id: "train",
    art: "train",
    stamp: "1st of Firstlight · 8:40 AM",
    lines: [
      { speaker: "narrator", text: "The train moves steadily through Hyperton. Outside the window, the city is already awake. Towers rise over crowded streets, advertisements flash across enormous screens, and somewhere in the distance a police siren cuts through the morning noise." },
      { speaker: "narrator", text: "Hyperton is known as the city of heroes and villains. It is also known for its crime rate. Despite the famous heroes who patrol its streets, crime remains at an all-time high." },
      { speaker: "you", text: "You watch the city pass by and wonder: would Hyperton be better off without heroes? Would crime actually decrease, or would everything simply fall apart?" },
      { speaker: "narrator", text: "The train passes City Park. Joggers make their way along the paths, people gather in small groups, children chase one another, and vendors sell ice cream to anyone willing to stop." },
      { speaker: "narrator", text: "It looks peaceful enough. You recognise the place, or at least know of it. For a moment, the city seems ordinary." },
      { speaker: "narrator", text: "Then the train windows darken." },
    ],
    next: "shatter",
  },
  shatter: {
    id: "shatter",
    art: "shatter",
    stamp: "1st of Firstlight · 8:40 AM",
    lines: [{ speaker: "narrator", text: "Shadows streak across the glass. Before anyone can react, the windows shatter. Figures dressed in black crash into the carriage." }],
    next: "connection",
  },
  connection: {
    id: "connection",
    art: "panic",
    lines: [
      { speaker: "narrator", text: "As passengers scream and scramble for cover, your thoughts briefly turn to how you came to be on this train." },
      { speaker: "you", text: "Hyperton may be the city of heroes, but what is it to you?" },
    ],
    choices: [
      { id: "home", label: "“Hyperton is home.”", patch: () => ({ origin: "home" }), next: "connection_react" },
      { id: "returning", label: "“You’re returning.”", patch: () => ({ origin: "returning" }), next: "connection_react" },
      { id: "new", label: "“You’re new here.”", patch: () => ({ origin: "new" }), next: "connection_react" },
    ],
  },
  connection_react: {
    id: "connection_react",
    art: "panic",
    lines: [
      { speaker: "you", text: (c) => ORIGIN_NOTE[c.origin ?? "new"][0] },
      { speaker: "you", text: (c) => ORIGIN_NOTE[c.origin ?? "new"][1] },
    ],
    next: "elbow",
  },
  elbow: {
    id: "elbow",
    art: "ninjas",
    lines: [
      { speaker: "narrator", text: "A man in a dark outfit lands in the aisle, holding a katana. More masked figures spread through the carriage, blocking the exits. A ninja raises his weapon." },
      { speaker: "ninja", text: "We are taking all of you hostage until the mayor meets our demands." },
      { speaker: "narrator", text: "The train jolts as it comes to a stop. Through the broken windows, you can see police officers gathering outside. They are keeping their distance, trying to assess the situation." },
      { speaker: "you", text: "Your mind jumps to Sentinel, Hyperton’s number-one hero. Surely someone has contacted him by now. So where is he?" },
      { speaker: "narrator", text: "A sharp metallic sound cuts through the carriage. A sword slices a clean circle into the side of the train. The metal gives way, and a figure drops through the opening, landing between the passengers and the ninjas." },
      { speaker: "leadtool", text: "Elbow Clan, you guys are going to make a bunch of people late for work, so I advise you let them go or else..." },
      { speaker: "leader", text: "KILL HIM!" },
      { speaker: "narrator", text: "Around twenty ninjas rush the newcomer at once. He fights back, but the numbers overwhelm him. A flurry of blows sends him stumbling backwards, straight into the seat beside you." },
      { speaker: "narrator", text: "He looks up at you with a grin, as if being thrown across a train carriage is a perfectly normal way to meet someone." },
    ],
    next: "meet",
  },
  meet: {
    id: "meet",
    art: "meet",
    lines: [{ speaker: "leadtool", text: "Oh hi, I’m Leadtool. What’s your name?" }],
    nameInput: true,
    choices: [
      { id: "tell", label: "He’s saving me, so I’ll tell him my name.", patch: () => ({ nameChoice: "tell" }), next: "meet_react" },
      { id: "refuse", label: "Why would I tell him my name?", patch: () => ({ nameChoice: "refuse" }), next: "meet_react" },
      { id: "worst", label: "What’s the worst that could happen?", patch: () => ({ nameChoice: "worst" }), next: "meet_react" },
      { id: "first", label: "I should only give him my first name.", patch: () => ({ nameChoice: "first" }), next: "meet_react" },
      { id: "fake", label: "Make up a fake name.", sub: "You’ll type the name you give him.", textFor: "alias", patch: (_c, typed) => ({ nameChoice: "fake", alias: typed.trim() }), next: "meet_react" },
    ],
  },
  meet_react: {
    id: "meet_react",
    art: "meet",
    lines: [
      {
        speaker: "you",
        text: (c) => {
          switch (c.nameChoice) {
            case "tell": return `“I’m ${c.name}.”`;
            case "worst": return `“${c.name}. What’s the worst that could happen?”`;
            case "first": return `“Call me ${firstNameOf(c.name)}.”`;
            case "fake": return `“I’m ${c.alias || "Steve"}.”`;
            default: return "“Why would I tell you my name?”";
          }
        },
      },
      {
        speaker: "leadtool",
        text: (c) => {
          switch (c.nameChoice) {
            case "tell": return `${c.name}! Great name. Very “survives train hijackings”.`;
            case "worst": return `Famous last words, ${firstNameOf(c.name)}. But I’ll allow it.`;
            case "first": return `First name only. Smart. A little mystery never hurt anybody. ${firstNameOf(c.name)}, it is.`;
            case "fake": return `“${c.alias || "Steve"}.” Sure. Very convincing. I’ll pretend I believe you.`;
            default: return "Fair. Trust issues in this city? Healthy. I’ll call you Buddy for now.";
          }
        },
      },
      { speaker: "narrator", text: "Leadtool glances towards the emergency exit." },
      { speaker: "leadtool", text: (c) => `Okay, ${nicknameFor(c)}, quick question. Do you know how to open one of these things?` },
      { speaker: "narrator", text: "He points towards the emergency release lever." },
    ],
    choices: [
      { id: "help", label: "Help him.", sub: "Agree to get to the lever.", patch: () => ({ leverChoice: "help" }), next: "lever_react" },
      { id: "plan", label: "Ask if he has a better plan.", patch: () => ({ leverChoice: "plan" }), next: "lever_react" },
      { id: "refuse", label: "Refuse.", patch: () => ({ leverChoice: "refuse" }), next: "lever_react" },
    ],
  },
  lever_react: {
    id: "lever_react",
    art: "lever",
    lines: [
      {
        speaker: "you",
        text: (c) => (c.leverChoice === "plan" ? "“Do you have a better plan?”" : c.leverChoice === "refuse" ? "“No. Find someone else.”" : "“Point me at it.”"),
      },
      {
        speaker: "leadtool",
        text: (c) =>
          c.leverChoice === "plan"
            ? "Yeah. The plan is for you to run over there and pull that lever."
            : c.leverChoice === "refuse"
              ? "Try not to get stabbed. But someone still needs to open that exit."
              : "That’s the spirit! Run, pull, don’t die. Simple.",
      },
      { speaker: "narrator", text: "Whatever you said, you find yourself moving towards the emergency release lever." },
    ],
    next: "exit",
  },
  exit: {
    id: "exit",
    art: "exit",
    lines: [
      { speaker: "narrator", text: "You pull the emergency release. The door mechanism unlocks, and passengers begin escaping through the opening. Police officers outside move in to guide them away from the train." },
      { speaker: "narrator", text: "Leadtool turns back towards the remaining Elbow Clan members. With the passengers getting clear and the police taking control of the evacuation, he has room to fight properly. The remaining ninjas are quickly dealt with." },
      { speaker: "narrator", text: "The immediate danger is over. The police secure the carriage, and the shaken passengers gather outside. Leadtool approaches you again, apparently pleased with how things turned out." },
    ],
    next: "identify",
  },
  identify: {
    id: "identify",
    art: "safe",
    lines: [
      { speaker: "narrator", text: "Leadtool looks you over, then asks:" },
      { speaker: "leadtool", text: "So, how do you identify?" },
    ],
    choices: [
      { id: "male", label: "Male", patch: () => ({ gender: "Male" }), next: "age" },
      { id: "female", label: "Female", patch: () => ({ gender: "Female" }), next: "age" },
      { id: "other", label: "Another identity", sub: "Describe it in your own words.", textFor: "identity", patch: (_c, typed) => ({ gender: typed.trim().slice(0, 40) }), next: "age" },
      { id: "why", label: "Ask why he needs to know.", next: "identify_why" },
      { id: "skip", label: "Prefer not to say / skip.", patch: () => ({ gender: "" }), next: "age" },
    ],
  },
  identify_why: {
    id: "identify_why",
    art: "safe",
    lines: [
      { speaker: "you", text: "“Why do you need to know?”" },
      { speaker: "leadtool", text: "Well, technically, the game needs to know..." },
      { speaker: "leadtool", text: "Wait. Was I supposed to say that out loud?" },
    ],
    choices: [
      { id: "male", label: "Male", patch: () => ({ gender: "Male" }), next: "age" },
      { id: "female", label: "Female", patch: () => ({ gender: "Female" }), next: "age" },
      { id: "other", label: "Another identity", sub: "Describe it in your own words.", textFor: "identity", patch: (_c, typed) => ({ gender: typed.trim().slice(0, 40) }), next: "age" },
      { id: "skip", label: "Prefer not to say / skip.", patch: () => ({ gender: "" }), next: "age" },
    ],
  },
  age: {
    id: "age",
    art: "safe",
    lines: [
      { speaker: "leadtool", text: (c) => (c.gender ? "Got it." : "No problem. Mystery is good for business.") },
      { speaker: "leadtool", text: "Last one, promise. Roughly how old are you? My notes say eighteen to thirty-seven." },
    ],
    ageInput: true,
    next: "breakfast",
  },
  breakfast: {
    id: "breakfast",
    art: "breakfast",
    lines: [
      { speaker: "narrator", text: "The commotion has left everyone exhausted. Leadtool stretches, looks towards the street, and turns back to you." },
      { speaker: "leadtool", text: "How about I buy you something to eat? You look like you could use a break." },
      { speaker: "leadtool", text: "And no, I’m not kidnapping you. That would be terrible for my career. Besides, I haven’t even told you how awesome I am yet." },
      { speaker: "narrator", text: "Leadtool heads towards the station exit, expecting you to follow." },
    ],
    next: "__finish",
  },
};

export const START_BEAT = "train";
export const FINISH = "__finish";

export const emptyCtx = (): PrologueCtx => ({ name: "", alias: "", origin: null, nameChoice: null, leverChoice: null, gender: "", age: null });
