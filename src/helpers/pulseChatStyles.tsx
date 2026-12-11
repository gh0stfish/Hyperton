// @ts-nocheck
// PULSE conversation styles, served by the vendored PULSE 2.1 engine (src/pulse/pulse-styles.mjs): how an NPC receives a player's line.
import * as P from "../pulse/pulse-index.mjs";
import { HYPERTON_CONTENT } from "./pulseContent";

export const STYLES = P.STYLES;
export const STYLE_IDS = P.STYLE_IDS;
export const styleToTone = P.styleToTone;
export const toneToStyles = P.toneToStyles;
export function styleTendencies(profile, relationship = 50) { return P.styleTendencies(profile, relationship, HYPERTON_CONTENT); }
export function describeCompatibility(profile, relationship = 50) { return P.describeCompatibility(profile, relationship, HYPERTON_CONTENT); }
export function evaluateStyle(profile, style, ctx = {}) { return P.evaluateStyle(profile, style, { ...ctx, content: HYPERTON_CONTENT }); }
export const consequenceOf = P.consequenceOf;
