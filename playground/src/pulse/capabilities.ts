// What the installed PULSE can and cannot do, detected from the engine itself (method present or not), so the UI and
// docs stay honest as PULSE grows: when a later build step adds e.g. an intentions API, its row turns "available"
// without changing this file's logic, and the inspector shows a clear "not in this PULSE version" until then.
import type { Pulse } from "pulse-npc";

export interface Capability {
  id: string;
  label: string;
  methods: string[]; // every one must exist for the feature to count as available
  available: boolean;
  usedFor: string;
  note: string; // what the playground does about it
}

const FEATURES: Array<Omit<Capability, "available">> = [
  { id: "npcs", label: "NPC registry and personality", methods: ["registerNpc", "getNpc", "removeNpc"], usedFor: "every NPC", note: "" },
  { id: "save", label: "Save and restore", methods: ["exportState", "importState", "exportNpc", "importNpc"], usedFor: "saves, scenario reset, dormant visitors", note: "" },
  { id: "reactions", label: "Reactions to player actions (2.1)", methods: ["react", "reactAll"], usedFor: "object interactions, gifts, theft by the player", note: "Reactions are to the player only; NPC-to-NPC reactions need intentions (3.0 step 3)." },
  { id: "interact", label: "Player interactions and conversations (2.1)", methods: ["interact", "startConversation", "chooseOption", "topics"], usedFor: "the Talk dialog", note: "" },
  { id: "emotions", label: "Emotions (2.1)", methods: ["getEmotion", "updateEmotion"], usedFor: "inspector, town events, arguments", note: "" },
  { id: "memory", label: "Relationship memories (2.1)", methods: ["recall", "memorySummary", "recordEvent"], usedFor: "inspector, gifts", note: "2.1 memories are about the player." },
  { id: "decide", label: "Decisions without dialogue (2.1)", methods: ["decide"], usedFor: "going out vs staying in, chatting, arguments", note: "" },
  { id: "initiation", label: "NPC-initiated contact with the player (2.1)", methods: ["pollInitiations", "inspectInitiation", "openInitiation"], usedFor: "the player's inbox; the closest thing PULSE has to intentions today", note: "" },
  { id: "world", label: "World card and rules mask (3.0 step 1)", methods: ["setWorld", "getWorld", "checkLine", "checkAction"], usedFor: "canLie rule, the 'suspicious' imply rule", note: "" },
  { id: "beliefs", label: "Beliefs, observe() and inform() (3.0 step 2)", methods: ["observe", "inform", "believe", "beliefs"], usedFor: "every scenario; belief provenance (source, from, origins)", note: "" },
  { id: "people", label: "Who knows whom (3.0 step 2)", methods: ["setPerson", "people"], usedFor: "NPC-to-NPC familiarity and trust in tellers", note: "PULSE stores these values and uses trust to weigh hearsay, but never changes them itself. The playground's optional host social rules change them (labelled HOST)." },
  { id: "intentions", label: "NPC intentions and goals (3.0 step 3)", methods: ["intentions"], usedFor: "would drive NPC-initiated actions", note: "Not in PULSE yet. The inspector shows 2.1 initiation plans and open promises instead, labelled as such." },
  { id: "gossip", label: "NPC-to-NPC gossip (3.0 step 5)", methods: ["gossip"], usedFor: "would decide who tells whom what", note: "Not in PULSE yet. The optional host gossip driver picks what to say and calls inform(); PULSE still decides what the listener believes and blocks secrets." },
  { id: "tiers", label: "Simulation tiers (full / lightweight / dormant)", methods: ["setTier"], usedFor: "", note: "Not in PULSE yet. The playground uses exportNpc/importNpc (dormant) and removeNpc (transient) for visitors." },
];

export function detectCapabilities(pulse: Pulse): Capability[] {
  return FEATURES.map((f) => ({ ...f, available: f.methods.every((m) => typeof (pulse as any)[m] === "function") }));
}

export function hasCapability(pulse: Pulse, id: string): boolean {
  return detectCapabilities(pulse).find((c) => c.id === id)?.available ?? false;
}
