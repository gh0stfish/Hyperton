# Hype (PULSE texting) — status and notes

## What it is
The old Messages app is now **Hype**, a WhatsApp/iMessage-style texting app driven by PULSE (personality, emotion, tone-based replies).

## Files
- `helpers/pulseData.tsx`, `pulseLibrary.tsx`, `pulseEngine.tsx`, `pulseEmotions.tsx` — TypeScript ports of the uploaded PULSE modules (`pulse-data`, `pulse-library`, `pulse-engine`, `pulse-emotions`). Engine gained three host hooks: `scoreBias`, `toneBias`, `forceReply`.
- `helpers/hypeMessaging.tsx` — Hype state, contacts, free-text → intent parsing, instant/delayed replies, news texts, check-ins. Only *type* imports from gameEngine (no import cycle).
- `components/HypeApp.tsx` (+ `.module.css`, `.example.tsx`) — chat list, new-chat picker, conversation view; Leadtool / City Alerts / parent job offer kept as pinned system threads.
- `gameEngine.tsx` — `GameState.hype?`, `hydrate` sanitises it, `advanceTime` calls `tickHype` (wrapped in try/catch).
- `pages/game.tsx` — `hypeUpdate(fn)`: applies a pure state change with **no time, energy or hunger**.

## Rules implemented
- Texting is free: Hype never calls `advanceTime`.
- Replies: instant, or queued N game hours (responseFrequency, availability: asleep/working/busy). Queued replies are delivered by `tickHype` when the player's actions move the clock. Asleep → reply after they wake.
- NPCs text first: about new news articles (max 1/person/day, 3/day overall) and check-ins / "miss you" (max 2/day, silent after 2 unanswered).
- Relationship nudges from texting are small and capped (+4/day per contact).
- New friends/coworkers appear in the New chat picker automatically (keys match `relationships.buildContacts`).

## Not ported yet (waiting on the missing PULSE files)
- `pulse-memory`, `pulse-decisions`, `pulse-conversations`, `pulse-styles`, `pulse-initiation`, `pulse-conversation-manager`, `pulse-sdk` were uploaded but not ported yet.
- Still missing from the upload: `pulse-effects`, `pulse-state`, `pulse-conversations-extra`, `pulse-index`.
- Accepted hangouts do not yet create Calendar entries.
- Leadtool's PULSE chat is not enabled (his authored makeover thread stays as is).
