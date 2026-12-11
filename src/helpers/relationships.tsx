import { placeName } from "./gameEngine";
import { genderHintForName } from "./generateLore";
import type { GameState } from "./gameEngine";
import { LOCAL_NPCS, localNpc } from "./npcRoster";
import { resolveNpcAvatar } from "./npcAvatar";
import type { NpcAvatar } from "./npcAvatar";
import { npcFromId } from "./pulseDating";

// Read straight from the save so this file doesn't import the romance engine.
const ROMANCE_LABELS: Record<string, string> = {
  dating: "Dating", exclusive: "Partner", engaged: "Fiancé(e)", married: "Spouse",
  fling: "Fling", ex: "Ex", divorced: "Ex-spouse",
};
function romanceLabel(state: GameState, key: string): string | undefined {
  const stage = state.romance?.bonds?.find((b) => b.key === key)?.stage;
  return stage ? ROMANCE_LABELS[stage] : undefined;
}

export type PortraitKind = "mother" | "father" | "grandmother" | "grandfather" | "guardian" | "sister" | "brother" | "friend" | "woman" | "man";
export type ContactGroup = "family" | "friend" | "work" | "local";

/** One person you can interact with. `name` is the identifier the engine's social actions expect. */
export interface ContactRef {
  key: string;
  name: string;
  display: string;
  relation: string;
  group: ContactGroup;
  /** True for relatives. Used for relationship-level fallbacks and wording. */
  family: boolean;
  kind: PortraitKind;
  detail: string;
  /** Seed for the generated portrait. */
  portraitSeed: string;
  /** The NPC's persistent HCAS portrait record (their saved one, or a stable one derived for older saves). */
  avatar: NpcAvatar;
  special?: "leadtool";
  /** Family who live outside Hyperton: phone-only. Absent means they are in the city. */
  distant?: boolean;
  /** Rough age in years, for relatives, so portraits age with the player. */
  ageYears?: number;
}

/** Parents are 24–33 years older than you, grandparents about 50–59. Stable per person. */
function relativeAge(playerAge: number | undefined, kind: PortraitKind, line: string): number | undefined {
  let h = 0;
  for (let i = 0; i < line.length; i++) h = (h * 31 + line.charCodeAt(i)) >>> 0;
  const age = playerAge ?? 22;
  if (kind === "mother" || kind === "father") return age + 24 + (h % 10);
  if (kind === "grandmother" || kind === "grandfather") return Math.max(62, age + 50 + (h % 10));
  return undefined;
}

const keyFor = (family: boolean, name: string) => `${family ? "family" : "friend"}:${name.trim().toLocaleLowerCase()}`;
const cap = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);

/** Everyone the player can interact with, built from the same data the engine uses. */
export function buildContacts(state: GameState): { family: ContactRef[]; friends: ContactRef[]; work: ContactRef[]; locals: ContactRef[] } {
  const parents: ContactRef[] = state.lore.parents.map((line) => {
    const m = line.match(/^(Mom|Dad|Grandma|Grandpa|Your guardian)\s+(.*)$/);
    const role = m ? m[1] : "";
    const table: Record<string, { display: string; relation: string; kind: PortraitKind }> = {
      Mom: { display: "Mom", relation: "Mother", kind: "mother" },
      Dad: { display: "Dad", relation: "Father", kind: "father" },
      Grandma: { display: "Grandma", relation: "Grandmother", kind: "grandmother" },
      Grandpa: { display: "Grandpa", relation: "Grandfather", kind: "grandfather" },
      "Your guardian": { display: "Guardian", relation: "Guardian", kind: "guardian" },
    };
    const info = table[role] || { display: line, relation: "Parent", kind: "guardian" as PortraitKind };
    const distant = !!state.lore.livesElsewhere?.includes(line);
    return { key: keyFor(true, line), name: line, display: info.display, relation: info.relation, group: "family", family: true, kind: info.kind, detail: [m ? m[2] : "", distant ? "Lives outside Hyperton" : ""].filter(Boolean).join(" · "), portraitSeed: line, avatar: resolveNpcAvatar(state.lore.parentAvatars?.[line], keyFor(true, line)), distant, ageYears: relativeAge(state.age, info.kind, line) };
  });
  const siblings: ContactRef[] = state.lore.siblings.map((sib) => {
    const distant = !!state.lore.livesElsewhere?.includes(sib.name);
    return {
    key: keyFor(true, sib.name),
    name: sib.name,
    display: sib.name,
    relation: cap(sib.relation),
    group: "family",
    family: true,
    kind: sib.relation.includes("sister") ? "sister" : "brother",
    ageYears: typeof sib.age === "number" ? sib.age : undefined,
    detail: [sib.age ? `${sib.age} years old` : "", sib.trait, distant ? "Lives outside Hyperton" : ""].filter(Boolean).join(" · "),
    portraitSeed: sib.name,
    avatar: resolveNpcAvatar(sib.avatar, keyFor(true, sib.name)),
    distant,
    } as ContactRef;
  });
  const partner = state.pulseDating?.social?.partner?.npcId ? npcFromId(state.pulseDating, state.pulseDating.social.partner.npcId) : null;
  const friends: ContactRef[] = state.friends.map((f) => ({
    key: keyFor(false, f.name),
    name: f.name,
    display: f.name,
    relation: romanceLabel(state, keyFor(false, f.name)) ?? (partner?.name === f.name ? "Partner" : "Friend"),
    group: "friend",
    family: false,
    kind: genderHintForName(f.name) ?? "friend",
    detail: `${f.trait} · met at ${f.metAt}`,
    portraitSeed: f.name,
    avatar: resolveNpcAvatar(f.avatar, keyFor(false, f.name)),
  }));

  const emp = state.employment;
  const work: ContactRef[] = emp
    ? [emp.boss, ...emp.colleagues].map((p) => ({
        key: `workplace:${emp.id}:${p.id}`,
        name: p.id,
        display: p.name,
        relation: romanceLabel(state, `workplace:${emp.id}:${p.id}`) ?? (p.role === "boss" ? "Your manager" : "Coworker"),
        group: "work" as const,
        family: false,
        kind: (genderHintForName(p.name) ?? "friend") as PortraitKind,
        detail: `${p.title} · ${emp.employer}`,
        portraitSeed: p.name,
        avatar: resolveNpcAvatar(p.avatar, `workplace:${emp.id}:${p.id}`),
      }))
    : [];

  // Jobber is known once the player has been to her office; Leadtool is there from the start.
  const metJobber = !["meal", "jobber"].includes(state.tutorialStage);
  const locals: ContactRef[] = LOCAL_NPCS.filter((n) => n.id !== "jobber" || metJobber).map((n) => ({
    key: `local:${n.id}`,
    name: n.id,
    display: n.name,
    relation: n.title,
    group: "local" as const,
    family: false,
    kind: n.portrait === "grandmother" ? "grandmother" : "friend",
    detail: n.place ? `Found at ${placeName(n.place)}` : "Always nearby",
    portraitSeed: n.name,
    avatar: resolveNpcAvatar(undefined, `local:${n.id}`),
    special: n.id === "leadtool" ? ("leadtool" as const) : undefined,
  }));

  return { family: [...parents, ...siblings], friends, work, locals };
}

/** The engine's `social:<action>:<kind>:<name>` id for an interaction with this person. */
export function contactActionId(c: ContactRef, action: string): string {
  const kind = c.group === "family" ? "family" : c.group === "friend" ? "friend" : c.group === "work" ? "workplace" : "local";
  return `social:${action}:${kind}:${c.name}`;
}

/** Relationship level as a 0-100 percentage. Uses the same fallbacks as the engine. */
export function relationshipScore(state: GameState, c: ContactRef): number {
  const stored = state.relationshipScores[c.key];
  if (typeof stored === "number") return Math.max(0, Math.min(100, Math.round(stored)));
  if (c.group === "work") return 50;
  if (c.group === "local") return localNpc(c.name)?.defaultScore ?? 50;
  if (c.family) return 55;
  const friend = state.friends.find((f) => f.name === c.name);
  return Math.min(100, (friend?.bond ?? 1) * 15);
}

export type StatusTone = "bad" | "neutral" | "good";
export function relationshipStatus(score: number, family: boolean): { label: string; tone: StatusTone } {
  if (score < 10) return { label: "Hostile", tone: "bad" };
  if (score < 25) return { label: "Strained", tone: "bad" };
  if (score < 40) return { label: "Distant", tone: "neutral" };
  if (score < 55) return { label: "Neutral", tone: "neutral" };
  if (score < 70) return { label: family ? "Warm" : "Friendly", tone: "good" };
  if (score < 85) return { label: "Close", tone: "good" };
  return { label: family ? "Devoted" : "Best friends", tone: "good" };
}

const article = (word: string) => (/^[aeiou]/i.test(word.trim()) ? "an" : "a");

/** A short written description of the person, drawn from their real data. */
export function describeContact(state: GameState, c: ContactRef, score: number): string {
  const status = relationshipStatus(score, c.family).label.toLowerCase();
  const feeling = `Right now your relationship is ${status}.`;
  if (c.group === "local") {
    const npc = localNpc(c.name);
    return `${npc ? npc.description : c.display} ${feeling}`;
  }
  if (c.group === "work") {
    const emp = state.employment;
    const person = emp ? [emp.boss, ...emp.colleagues].find((p) => p.id === c.name) : undefined;
    const role = person && person.role === "boss" ? `your manager at ${emp?.employer}` : `a coworker at ${emp?.employer}`;
    const perk = person && person.role === "boss" ? " A good relationship with your boss helps when promotions come up." : "";
    return `${c.display} is ${person ? person.title : "a member of staff"}, ${role}.${perk} ${feeling}`;
  }
  if (c.family && c.kind !== "sister" && c.kind !== "brother") {
    return `${c.name}. You grew up in ${state.lore.hometown}. Household: ${state.lore.household}. ${feeling}`;
  }
  if (c.family) {
    const sib = state.lore.siblings.find((s) => s.name === c.name);
    const trait = sib ? sib.trait : "";
    const age = sib?.age ? `, ${sib.age} years old` : "";
    const place = c.distant ? "They live outside Hyperton now, so you mostly keep in touch by phone." : `You grew up together in ${state.lore.hometown}.`;
    return `${c.display} is your ${c.relation.toLowerCase()}${age}${trait ? `, and ${trait}` : ""}. ${place} ${feeling}`;
  }
  const friend = state.friends.find((f) => f.name === c.name);
  const trait = friend ? friend.trait : "friend";
  const described = /^(a|an)\s/i.test(trait) ? trait : `${article(trait)} ${trait}`;
  return `${c.display} is ${described} you met at ${friend ? friend.metAt : "around the city"}. ${feeling}`;
}

export interface InteractionOption {
  id: string;
  emoji: string;
  label: string;
  cost: string;
  /** Why it can't be used right now, or null when it is available. */
  why: string | null;
}

/** The interactions this person offers, with live reasons for anything unavailable. Opening a profile never runs one. */
export function interactionOptions(state: GameState, c: ContactRef): { positive: InteractionOption[]; negative: InteractionOption[] } {
  const casual = c.group === "work" || c.group === "local";
  const npc = c.group === "local" ? localNpc(c.name) : undefined;
  const away = npc && npc.place && state.location !== npc.place ? `Go to ${placeName(npc.place)} first` : null;
  const opt = (id: string, emoji: string, label: string, cost: string, why: string | null = null): InteractionOption => ({
    id, emoji, label, cost,
    why: away || (c.distant && ["time", "help", "practice"].includes(id) ? "Lives outside Hyperton" : null) || why,
  });

  const positive: InteractionOption[] = [
    opt("talk", "💬", "Talk", "1 hour"),
    opt("compliment", "✨", "Compliment", "Instant"),
    opt("time", "🎈", c.group === "work" ? "Have lunch together" : c.group === "local" ? "Hang out" : "Spend time together", "2 hours"),
  ];
  if (!casual) positive.push(opt("help", "🤝", "Offer help", "2 hours · $10", state.money < 10 ? `Needs $10 (you have $${state.money})` : null));
  positive.push(opt("apologize", "🙏", "Apologise", "Instant"));
  if (!casual) {
    positive.push(opt("askmoney", "💵", "Ask for money", "Instant · once a day", state.dailyActivities.includes(`social:askmoney:${c.key}`) ? "Already asked today" : null));
    positive.push(opt("practice", "🎯", "Practise together", "2 hours", ["gym", "studio", "home"].includes(state.location) ? null : "Only at home, the gym or the studio"));
  }
  const negative: InteractionOption[] = [opt("insult", "😒", "Insult", "Instant"), opt("argue", "💢", "Argue", "2 hours")];
  return { positive, negative };
}
