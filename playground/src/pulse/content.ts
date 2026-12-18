// The playground's PULSE content: a content pack (player actions, custom emotional stimuli) and a world card (setting,
// word lists, one extra imply rule). Both go through PULSE's own validators (definePack, setWorld), so a typo fails loudly.
import { definePack } from "pulse-npc";

export const PACK_ID = "pulse-playground";

// Player actions PULSE reacts to with react()/reactAll(). Object interactions in the town map onto these.
export const ACTIONS = {
  took_tips: { label: "taking the tips from the jar", tags: ["crime", "theft"], morality: -60, severity: 45 },
  left_tip: { label: "leaving a generous tip", tags: ["kindness"], morality: 35, severity: 20 },
  fed_ducks: { label: "feeding the ducks", tags: ["kindness"], morality: 15, severity: 5 },
  picked_litter: { label: "picking up litter", tags: ["kindness", "hard_work"], morality: 30, severity: 10 },
  dropped_litter: { label: "dropping litter", tags: ["rudeness"], morality: -25, severity: 15 },
  shouted: { label: "shouting in the street", tags: ["rudeness", "defiance"], morality: -20, severity: 25 },
  gave_gift: { label: "giving a gift", tags: ["kindness"], morality: 40, severity: 25 },
  played_music: { label: "putting a song on the jukebox", tags: [], morality: 5, severity: 5 },
  tossed_coin: { label: "tossing a coin in the fountain", tags: [], morality: 0, severity: 3 },
} as const;

export const STIMULI = {
  power_cut: { anxious: 18, frustrated: 16, calm: -10 },
  festival: { happy: 24, excited: 20, lonely: -10 },
  storm: { anxious: 14, sad: 8, calm: -8 },
  theft_witnessed: { anxious: 16, angry: 10 },
};

export function playgroundPack() {
  return definePack({ id: PACK_ID, actions: ACTIONS, stimuli: STIMULI });
}

export interface WorldOptions {
  canLie: boolean;
}

export function worldCard(opts: WorldOptions) {
  return {
    id: "willow-bend",
    genre: "slice of life",
    setting: "small town",
    era: "modern",
    tone: "cosy",
    description: "PULSE Playground: a small town for testing the PULSE NPC engine",
    words: { places: ["park", "diner", "plaza", "street", "apartments"], items: ["flowers", "book", "scarf", "pie", "tip money"], money: "dollars" },
    // One extra imply rule so the Suspicion scenario has something to infer: being seen doing something tagged
    // 'suspicious' lets the witness work out (actor, is, suspicious), at PULSE's inferred weight.
    implies: [{ id: "suspicious", when: { anyTags: ["suspicious"] }, then: { subject: "$subject", relation: "is", object: "suspicious" } }],
    rules: { canLie: opts.canLie },
  };
}
