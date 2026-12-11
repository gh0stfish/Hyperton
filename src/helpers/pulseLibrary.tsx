// PULSE response library, now served by the vendored PULSE 2.1 engine (src/pulse/) with Hyperton's packs applied.
// Shape: responses[intent][outcome][tone] = [lines]. Missing cells fall back to responses._general.
// To change or add lines, use a pack in src/helpers/pulseContent.tsx rather than editing the engine's library.
import { HYPERTON_CONTENT } from "./pulseContent";

type Lines = Record<string, string[]>;
interface Library {
  version: number;
  playerOptions: Record<string, { label: string; wordings: string[] | Record<string, string[]> }>;
  timePhrases: Record<string, string[]>;
  activityPhrases: Record<string, string>;
  defaults: { activity: string; altActivity: string; time: string };
  emoji: Record<string, string[]>;
  responses: Record<string, Record<string, Lines>>;
}

const C = HYPERTON_CONTENT;
export const LIBRARY: Library = {
  version: 1,
  playerOptions: C.playerOptions,
  timePhrases: C.timePhrases,
  activityPhrases: C.activityPhrases,
  defaults: C.defaults,
  emoji: C.emoji,
  responses: C.responses,
};

export default LIBRARY;
