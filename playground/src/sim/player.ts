// Things the player can do. Each turns into real PULSE calls; nothing here decides how an NPC feels or what it believes.
import type { InteractResult, ConversationView, ChooseResult, ReactResult } from "pulse-npc";
import type { Simulation } from "./simulation";
import { OBJECTS, ZONE, zoneAt } from "../world/town";
import { ACTIONS } from "../pulse/content";

export const INTENTS = ["greet", "check_in", "compliment", "tease", "ask_advice", "apologise", "hangout", "favour"] as const;
export type Intent = (typeof INTENTS)[number];
export const ACTIVITIES = ["coffee", "walk", "movie", "dinner", "hike", "gaming"];

export interface Fact {
  subject: string;
  relation: string;
  object?: string;
  negated?: boolean;
  tags?: string[];
}

function playerZone(sim: Simulation) {
  return zoneAt(sim.host.player.x, sim.host.player.y);
}

/** Witnesses of something the player does where they stand. */
export function playerWitnesses(sim: Simulation, exclude: string[] = []) {
  if (sim.host.player.away) return [];
  return sim.witnessesAt(sim.host.player, exclude);
}

/** Every witness reacts (PULSE react), and every witness takes the sight in (PULSE observe). Returns the reactions. */
export function playerAct(sim: Simulation, actionId: keyof typeof ACTIONS, facts: { act: string; object?: string; target?: string; tags?: string[] }, text: string, extra: { beneficiary?: string } = {}): ReactResult[] {
  const now = sim.now;
  const zone = playerZone(sim);
  const ws = playerWitnesses(sim);
  const origin = sim.origin("player");
  const tags = facts.tags ?? [...ACTIONS[actionId].tags];
  sim.addLog("player", `You: ${text} at ${zone.name}. ${ws.length ? `Seen by ${ws.map((w) => `${sim.nameOf(w.id)} (${w.distance} m)`).join(", ")}.` : "Nobody saw."}`, ws.map((w) => w.id), "PLAYER");
  if (!ws.length) return [];
  const obs = sim.link.call(origin, now, "observe", { text: `The player was ${ACTIONS[actionId].label} at ${zone.name}`, facts: { actor: "player", act: facts.act, object: facts.object, target: facts.target, place: zone.id, tags }, witnesses: ws }, { now });
  const noticed = obs.witnesses.filter((w) => w.noticed).map((w) => w.npcId);
  const missed = obs.witnesses.filter((w) => w.noticed === false);
  if (missed.length) sim.addLog("observe", `PULSE perception: ${missed.map((w) => `${sim.nameOf(w.npcId)} did not notice (chance ${w.chance})`).join(", ")}.`, missed.map((w) => w.npcId), "ENGINE", obs);
  if (!noticed.length) return [];
  const action = extra.beneficiary ? { type: actionId, beneficiary: extra.beneficiary } : actionId;
  const rs = sim.link.call(origin, now, "reactAll", noticed, action, { now, lines: 1, witnessed: true, playerName: "you" });
  for (const r of rs) {
    sim.addLog("reaction", `${sim.nameOf(r.npcId)} ${r.reaction} (stance ${r.stance}, behaviour ${r.behaviour ?? "none"})${r.lines.length ? `: "${r.lines[0]}"` : ""}`, [r.npcId], "ENGINE", r);
  }
  sim.collectEvents();
  sim.emit();
  return rs;
}

export function useObject(sim: Simulation, objectId: string, actionId: string, payload?: { fact?: Fact }) {
  const obj = OBJECTS.find((o) => o.id === objectId);
  if (!obj) throw new Error(`Unknown object ${objectId}`);
  switch (actionId) {
    case "leave_tip":
      return playerAct(sim, "left_tip", { act: "tip", object: "tip_jar", tags: ["kindness", "generosity"] }, "left a generous tip in the tip jar");
    case "take_tips":
      return playerAct(sim, "took_tips", { act: "steal", object: "tip_money", tags: ["theft", "crime"] }, "took the money from the tip jar");
    case "play_music":
      return playerAct(sim, "played_music", { act: "play_music", object: "jukebox" }, "put a song on the jukebox");
    case "feed_ducks":
      return playerAct(sim, "fed_ducks", { act: "feed", object: "ducks", tags: ["kindness"] }, "fed the ducks");
    case "pick_litter":
      return playerAct(sim, "picked_litter", { act: "pick_up", object: "litter", tags: ["kindness"] }, "picked up litter");
    case "litter":
      return playerAct(sim, "dropped_litter", { act: "drop", object: "litter", tags: ["rudeness"] }, "dropped litter on the grass");
    case "toss_coin":
      return playerAct(sim, "tossed_coin", { act: "toss_coin", object: "fountain" }, "tossed a coin into the fountain");
    case "shout":
      return playerAct(sim, "shouted", { act: "shout", object: "mailbox", tags: ["rudeness"] }, "shouted at the mailbox");
    case "sit_wait":
      sim.addLog("player", "You sit on the bench for an hour.", [], "PLAYER");
      sim.advance(1);
      return [];
    case "post_notice":
      if (!payload?.fact) throw new Error("post_notice needs a fact");
      return postNotice(sim, payload.fact);
    default:
      throw new Error(`Unknown action ${actionId} on ${objectId}`);
  }
}

/** Talk: a PULSE interact() with one of the eight built-in intents. */
export function talk(sim: Simulation, npcId: string, intent: Intent, opts: { activity?: string; size?: string; severity?: number; sincerity?: number } = {}): InteractResult {
  const now = sim.now;
  const r = sim.link.call(sim.origin("player"), now, "interact", npcId, intent, { now, ...opts });
  sim.addLog("talk", `You (${intent}${opts.activity ? `: ${opts.activity}` : ""}) → ${sim.nameOf(npcId)}: ${r.outcome}, "${r.text}"`, [npcId], "ENGINE", r);
  sim.collectEvents();
  sim.emit();
  return r;
}

/** Tell an NPC something, as the player. PULSE weighs it by the NPC's trust in the player; the player is bound by no NPC rule. */
export function tell(sim: Simulation, npcId: string, fact: Fact, opts: { asEvidence?: boolean } = {}) {
  const now = sim.now;
  const r = sim.link.call(sim.origin("player"), now, "inform", npcId, { from: "player", ...clean(fact), ...(opts.asEvidence ? { source: "saw" } : {}) }, { now });
  const ch = r.beliefs?.[0];
  sim.addLog("tell", `You told ${sim.nameOf(npcId)} "${sim.factText(fact)}"${opts.asEvidence ? " and showed proof" : ""}. PULSE: ${r.ok ? `${ch?.change ?? "no change"}${ch?.confidence != null ? `, confidence ${ch.before ?? 0} → ${ch.confidence}` : ""} (source ${r.source}, weight ${r.weight})` : `refused (${r.rule})`}`, [npcId], "ENGINE", r);
  sim.emit();
  return r;
}

/** A notice on the board: everyone in sight is told, by the player. */
export function postNotice(sim: Simulation, fact: Fact) {
  const ws = playerWitnesses(sim);
  sim.addLog("player", `You posted a notice: "${sim.factText(fact)}". Read by ${ws.map((w) => sim.nameOf(w.id)).join(", ") || "nobody yet"}.`, ws.map((w) => w.id), "PLAYER");
  for (const w of ws) tell(sim, w.id, fact);
  return [];
}

/** The game's own word (source: system), to everyone in town or to a list: an announcement, a scripted fact. */
export function announce(sim: Simulation, fact: Fact, to: string[] | "town") {
  const now = sim.now;
  const ids = to === "town" ? sim.presentIds().filter((id) => sim.host.pos[id].zone !== "away") : to;
  for (const id of ids) {
    const r = sim.link.call(sim.origin("game"), now, "inform", id, { source: "system", ...clean(fact) }, { now });
    if (!r.ok) sim.addLog("blocked", `Announcement to ${sim.nameOf(id)} refused: ${r.reason}`, [id], "ENGINE", r);
  }
  sim.addLog("announce", `Game announcement (source: system) to ${to === "town" ? "everyone in town" : ids.map((i) => sim.nameOf(i)).join(", ")}: "${sim.factText(fact)}"`, ids, "GAME");
  sim.emit();
}

/** Give one of the player's items. PULSE: recordEvent gift for the recipient, react + observe for everyone who saw it. */
export function giveGift(sim: Simulation, npcId: string, item: string, value: "minor" | "moderate" | "major" = "moderate") {
  const now = sim.now;
  const ev = sim.link.call(sim.origin("player"), now, "recordEvent", npcId, { type: "gift", item, value }, { now });
  sim.host.player.items = sim.host.player.items.filter((i) => i !== item);
  sim.addLog("gift", `You gave ${sim.nameOf(npcId)} the ${item} (${value}). PULSE recordEvent: relationship ${fmt((ev as any).relationshipDelta)}, trust ${fmt((ev as any).trustDelta)}.`, [npcId], "ENGINE", ev);
  const reactions = playerAct(sim, "gave_gift", { act: "give", object: item, target: npcId, tags: ["kindness", "generosity"] }, `gave ${sim.nameOf(npcId)} a ${item}`, { beneficiary: npcId });
  return { event: ev, reactions };
}

// ---------- conversations ----------
export function startConversation(sim: Simulation, npcId: string, threadId?: string): ConversationView {
  const now = sim.now;
  const v = sim.link.call(sim.origin("player"), now, "startConversation", npcId, { now, ...(threadId ? { threadId } : {}), availabilityState: sim.availability(npcId) });
  sim.addLog("conversation", v.ok === false ? `Conversation with ${sim.nameOf(npcId)} refused: ${v.reason}` : `Conversation with ${sim.nameOf(npcId)} (${v.threadId}): "${v.npcText}"`, [npcId], "ENGINE", v);
  sim.emit();
  return v;
}
export function choose(sim: Simulation, npcId: string, optionId: string): ChooseResult {
  const now = sim.now;
  const r = sim.link.call(sim.origin("player"), now, "chooseOption", npcId, optionId, { now });
  if (r.ended) sim.addLog("conversation", `Conversation with ${sim.nameOf(npcId)} ended: ${r.result}${r.closingText ? `, "${r.closingText}"` : ""}`, [npcId], "ENGINE", r);
  sim.collectEvents();
  sim.emit();
  return r;
}
export function endConversation(sim: Simulation, npcId: string) {
  const r = sim.link.call(sim.origin("player"), sim.now, "endConversation", npcId, { now: sim.now });
  sim.collectEvents();
  sim.emit();
  return r;
}
export function openMessage(sim: Simulation, index: number): ConversationView {
  const item = sim.host.inbox[index];
  if (!item) throw new Error("No such message");
  item.opened = true;
  const v = sim.link.call(sim.origin("player"), sim.now, "openInitiation", item.npcId, { now: sim.now });
  sim.addLog("conversation", v.ok === false ? `Opened ${sim.nameOf(item.npcId)}'s message: ${v.reason}` : `Opened ${sim.nameOf(item.npcId)}'s message (${v.threadId}): "${v.npcText}"`, [item.npcId], "ENGINE", v);
  sim.emit();
  return v;
}

export function nearestNpc(sim: Simulation, maxTiles = 2.5): string | null {
  let best: string | null = null, bd = maxTiles;
  const pz = playerZone(sim).id;
  for (const id of sim.presentIds()) {
    const p = sim.host.pos[id];
    if (p.zone === "away" || p.zone !== pz) continue;
    const d = Math.hypot(p.x - sim.host.player.x, p.y - sim.host.player.y);
    if (d <= bd) {
      bd = d;
      best = id;
    }
  }
  return best;
}
export function nearestObject(sim: Simulation, maxTiles = 2) {
  let best = null as (typeof OBJECTS)[number] | null, bd = maxTiles;
  for (const o of OBJECTS) {
    const d = Math.hypot(o.x + 0.5 - sim.host.player.x, o.y + 0.5 - sim.host.player.y);
    if (d <= bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
export function movePlayer(sim: Simulation, dx: number, dy: number) {
  const p = sim.host.player;
  if (p.away) return;
  p.x = Math.max(0.5, Math.min(47.5, p.x + dx));
  p.y = Math.max(0.5, Math.min(31.5, p.y + dy));
}
export function teleportPlayer(sim: Simulation, zoneId: string) {
  const z = ZONE[zoneId];
  sim.host.player.x = Math.floor(z.x + z.w / 2) + 0.5;
  sim.host.player.y = Math.floor(z.y + z.h / 2) + 0.5;
  sim.host.player.away = false;
  sim.emit();
}

function clean(f: Fact) {
  return { subject: f.subject, relation: f.relation, ...(f.object ? { object: f.object } : {}), ...(f.negated ? { negated: true } : {}), ...(f.tags?.length ? { tags: f.tags } : {}) };
}
const fmt = (n: unknown) => (typeof n === "number" ? (n >= 0 ? "+" : "") + Math.round(n * 10) / 10 : "n/a");
