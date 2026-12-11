// Hyperton's PULSE content: the core PULSE library plus Hyperton's own packs. Every PULSE call in the game uses this one object.
//   hypertonPack          heroes and villains, sparring, patrol rides (ships with PULSE as packs/hyperton.mjs)
//   HYPERTON_REACTIONS    what the player can do that people react to, and how they put it (see pulseReactions.tsx)
import { createContent } from "../pulse/pulse-index.mjs";
import hypertonPack from "../pulse/packs/hyperton.mjs";
import { HYPERTON_REACTIONS } from "./pulseHypertonActions";

export const HYPERTON_CONTENT = createContent([hypertonPack, HYPERTON_REACTIONS]);
