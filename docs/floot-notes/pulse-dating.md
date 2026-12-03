# PULSE Dating (in progress)

## Built (Foundation)
- `helpers/pulseBrand.tsx`: names, tagline, colours, P.I. lines (reusable for ads / 3D).
- `helpers/pulseDating.tsx`: types, 12-question assessment (feeds existing PULSE sliders via `generateProfile` with fixed personality), dating extras (generosity, jealousy, romanticism, independence), hobbies, NPC pool (`buildDatingPool`: real friends + coworkers via `contactToNpc`, plus 48 seeded city citizens), `joinPulse`, `updatePulseProfile`, `sanitizeDating`.
- `GameState.pulseDating?` (optional, sanitised in `hydrate`, saveVersion unchanged). Old saves unaffected.
- `components/PulseApp.tsx`: onboarding (welcome, profile, intent, assessment, result) and My Profile (edit, personality, pool counts). Reuses `hypeUpdate` (pure state change, no time cost).
- Phone: app id `pulse` in PhoneDevice / AppIcons.

## Decisions
- No city-wide NPC population existed, so citizens are generated from `poolSeed` (deterministic, nothing stored except `npcs` overrides).
- Friends/coworkers have no recorded gender, so `gender: "unspecified"` and their saved avatar is reused.
- NPC PULSE profile seed = contact key (same as Hype) so personality is shared.
- NPC dating life is meant to be lazy catch-up by day (no clock, no tick edits).

## Next
Discover (swipe, compatibility vs attraction separate), Likes + mutual match, Chats (PULSE intents/tones), P.I. Flags (only recorded events; needs an NPC behaviour log that does not exist yet), relationship integration, NPC autonomy.
