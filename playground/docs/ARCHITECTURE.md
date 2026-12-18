# PULSE Playground: architecture, integration and findings

This document records what the playground found when it inspected PULSE, how it integrates with the engine, where it
has to act on PULSE's behalf (and how that is labelled), and what the tests showed about the engine.

Engine inspected: `pulse-npc` 2.1.0, `gh0stfish/PULSE` main @ `6fab674` ("PULSE 3.0 step 2, beliefs and observe()").
That is the PULSE 2.1 engine plus 3.0 step 1 (world card and rules mask) and step 2 (beliefs and provenance).

## 1. What PULSE provides (and what the playground uses)

| Area | PULSE API | Used for |
|---|---|---|
| Registration | `registerNpc`, `removeNpc`, `hasNpc`, `npcIds`, `getNpc`, presets/traits | 20 residents, a visitor, tourists |
| Persistence | `exportState`/`importState`, `exportNpc`/`importNpc` | Save/load, snapshots, archiving the returning visitor |
| World card (3.0 step 1) | `setWorld`, `getWorld`, `checkLine`, `checkAction`, rule `canLie`, `implies` | Town world card, `canLie` toggle, the `suspicious` imply rule |
| Beliefs (3.0 step 2) | `observe`, `inform`, `believe`, `beliefs`, `facts`, `explain` | Every witnessed event, every told fact, backstory |
| Provenance | `source` (saw / told / heard / inferred / system / backstory), `from`, origin keys | The inspector's source column, GAME/PLAYER/LEARNED origin |
| Restrictions | locked facts, `secret`, `isLie`/`exposed`, refusals with a rule | Lying and Secret scenarios, gossip refusals |
| People | `setPerson`, `people` (tie, trust, closeness) | Relationships, familiarity |
| Memory | `recall` (episode / relationship / …), `remember`, `memorySummary` | Memories tab |
| Emotion | `updateEmotion`, `getEmotion`, pack stimuli | Emotion bars, map rings, town stimuli |
| Reactions | `react`, `reactAll`, `recordEvent`, `opinionOf` | Player actions others can see |
| Dialogue | `interact`, `startConversation`, `chooseOption`, `endConversation`, `getConversationView` | Talking to NPCs |
| Decisions | `decide` | Whether an NPC goes out and whether two NPCs chat |
| Initiative | `tick`, `tickAll`, `pollInitiations`, `inspectInitiation`, `pendingInitiation`, `openInitiation` | NPCs messaging the player |
| Content | `definePack` | The playground pack (actions, stimuli) |

`PERCEPTION.range` (40 m) is imported from PULSE itself, so map distances use the engine's own constant.

## 2. What PULSE does not provide (yet)

These are shown as *missing* on the PULSE tab. Detection is by method name, so the table updates when they land.

| Missing feature | Planned in | What the playground does instead | Labelled |
|---|---|---|---|
| Intentions / goals API | 3.0 step 3 | The Intentions tab says plainly that no such API exists, and shows what PULSE does have: `inspectInitiation`, `pendingInitiation`, promises, the current conversation, and the host routine | n/a (no fabricated goals) |
| NPC-to-NPC gossip | 3.0 step 5 | A **host gossip driver** picks a teller, a listener and a fact, then calls the real `inform()`. PULSE decides whether it is believed and with what confidence, and refuses secrets | HOST for the choice, ENGINE for the outcome, "blocked" lines for refusals |
| NPC-to-NPC relationship dynamics | not scheduled | PULSE stores `people` values but never changes them. **Host social rules**: a first meeting adds both as acquaintances, each chat adds closeness (default +2), and an acquaintance becomes a friend at closeness 50 | HOST |
| NPC daily movement | out of scope for PULSE | **Host routines** move NPCs between zones. Going out on a social slot is PULSE's call (`decide` "social_preference") | HOST |
| Grammar dialogue between NPCs | 3.0 step 6 | NPC chats are observed `chat_with` events; there are no generated lines | n/a |
| Simulation tiers | not in PULSE | See §5 | n/a |

All host rules can be turned off on the Town tab. With them off, everything that still happens comes from PULSE or
from the player.

## 3. Structure

```
src/
  pulse/        the engine boundary
    pulse-npc.d.ts   types for the real package (it ships plain .mjs)
    content.ts       the playground content pack and world card (definePack / world card)
    link.ts          PulseLink: the one way to make a PULSE call; records method, args, result, origin
    capabilities.ts  feature detection on the real Pulse class
  world/        town.ts (zones, objects, distances), npcs.ts (residents, ties, visitors)
  sim/          simulation.ts (clock, routines, chats, gossip, social rules, visitors, snapshots)
                player.ts (everything the player can do, as PULSE calls)
                rng.ts, determinism.ts
  scenarios/    framework.ts (params, snapshot/reset, reports, re-run & compare), library.ts (the nine)
  ui/           map, inspector, panels, log, dom helpers
tests/          vitest, run against the real engine
```

Rules the code follows:

- **One PULSE instance, real calls only.** All mutating or deciding calls go through `PulseLink.call(origin, …)`,
  which records them in the call trace. Reads (`beliefs`, `recall`, `snapshot`, …) use `link.read` directly. There is no
  mock, and no code path that changes NPC state without going through PULSE.
- **The host owns only what PULSE does not model:** positions, routines, the clock, visitors, the player's inventory, and
  the RNG behind host choices. All of it lives in one serialisable `HostState`.
- **Scenarios are scripts of world events, not of outcomes.** A scenario puts people somewhere and makes something
  happen (an `observe`, an `inform`, a gift). The report then reads back what PULSE concluded. No scenario writes an expected
  belief into an NPC.

## 4. Provenance

Every log line, and every belief in the inspector, says where it came from:

| Label | Meaning |
|---|---|
| ENGINE | A PULSE output: a reaction, an observe/inform result, a decision, an initiation, a refusal |
| GAME | Input the playground supplied at setup: backstory, system facts, town stimuli |
| PLAYER | Input from the player's actions |
| SCENARIO | Input made by a running scenario (while a scenario's follow-up hours run, routine events go back to their normal labels) |
| HOST | A playground rule acting where PULSE has no feature (routines, gossip choice, social rules) |

In the inspector, a belief's origin comes from PULSE's own fields. `source` backstory/system shows as **GAME**,
`from: "player"` shows as **PLAYER**, and everything else (saw / told / heard / inferred from NPCs) shows as **LEARNED**. Confidence, source,
`from`, origin key, lock, secret and lie flags are shown exactly as PULSE returns them.

## 5. NPC tiers (the playground's own, since PULSE has none)

Not every NPC gets the same treatment:

- **Residents** (20): full PULSE records, permanent.
- **Returning visitor** (Kit, at the diner 11:00–13:00): while away, Kit's record is taken out with `exportNpc` and
  `removeNpc`. On return it is restored with `importNpc`, memories and beliefs intact. The tests check that nothing is lost.
- **Tourists** (transient, plaza 14:00–17:00 every two days): registered with small memory caps (`maxEpisodes`,
  `maxMemories` 30) and removed with `removeNpc` when they leave, so they leave nothing in the save.

Residents keep their full state. Nothing useful is trimmed to make saves smaller.

## 6. Determinism

- PULSE takes a seed and is deterministic given the same calls. Host randomness comes from the playground's own
  mulberry32 RNG, whose state is part of `HostState`, so a restore resumes the same random sequence.
- A tick is 15 game minutes. Each tick runs in a fixed order: visitors, movement, `tickAll`, chats/gossip, the hourly
  `pollInitiations`, then the event drain.
- A **fingerprint** is an FNV-1a hash of `{ pulse.exportState(), host }`. The determinism check replays 24 h three
  ways (straight, a second time, and with a save/load in the middle) and compares the fingerprints.
- Scenario reset restores the snapshot taken just before the scenario ran. Re-run & compare runs it again from that snapshot
  and checks that the fingerprint matches.

The determinism check passes in the browser and in the tests, for both the seed and the scenarios.

## 7. Engine findings worth knowing

What the tests and scenarios showed about PULSE @ `6fab674`. These are observations, not bugs filed against the engine.

1. **An `observe` event id is a dedupe key.** Two observes with the same id are one event: the second comes back as
   `duplicate` and creates no new memory. The playground's chat ids include the tick, so two chats in the same tick
   between the same pair count once (covered by a test).
2. **Repeats are not corroboration.** Hearing the same fact again from the same origin does not raise confidence.
   Independent sightings do (Suspicion: 0.27 → 0.487 → 0.641).
3. **`event_act` picks place over object.** A fact is built as (actor, act, target | place | object), so an event with a
   place and an object records the place. The Secret scenario leaves out the place so the overheard belief becomes
   (victor plans selling_apartments) rather than (victor plans diner).
4. **Locked facts hold against evidence.** A lie is a belief the liar holds with `isLie`. With `canLie: false` the
   world refuses that cover story (rule `canLie`) when it contradicts a locked truth; with `canLie: true` it is allowed.
   Lies are hidden from `beliefs()` unless `includeLies` is passed. When the liar is told the truth, the lie becomes `exposed` and
   `inform` reports the liar as `cornered`.
5. **Secrets are refused at `inform`** with rule `secret`, including when the host gossip driver tries to pass them on.
6. **`believe()` on a fact an NPC already learned rewrites its source to `backstory`.** There is no "told in confidence"
   source, so the Secret scenario marks the promise with `secret` instead.
7. **`built_by` is not an exclusive relation**, so a conflicting claim about who built the fountain does not clash with
   Agnes's locked fact. It is stored next to it.
8. **Loneliness only grows after contact with the player.** NPCs who never meet the player do not get lonely, which
   affects `pollInitiations`.
9. **`recall` defaults to `subject: "player"`.** Pass `subject: null` for all memories (the inspector does).
10. **A `decide()` key is fixed for the day.** The same key gives the same answer all day, so the playground puts the
    time slot in the key for outings.
11. **`people` values between NPCs are stored but never changed by PULSE**, hence the host social rules in §2.

## 8. Blockers and open questions for PULSE

None of these blocks the playground, but they limit what it can test:

- No intentions or goals to inspect (step 3). The Intentions tab will need its real view once that API exists.
- NPC-to-NPC gossip is still host-driven (step 5). When `gossip` (or similar) appears, the host driver should be
  switched off and the engine's own version tested instead.
- No relationship dynamics between NPCs. The social rules are a stand-in and are labelled HOST.
- No simulation tiers or dormancy in the engine. The playground archives with `exportNpc`/`importNpc`, and PULSE has no
  view of who is dormant.

## 9. Tests

`npm test` runs 75 tests in 7 files, all against the real package:

| File | Covers |
|---|---|
| `api-compat.test.ts` | Every method the playground calls exists. Return shapes match what the UI reads. The capability table is accurate |
| `registration.test.ts` | Residents, ties, backstory, presets, distinct personalities, visitors, tourists |
| `beliefs.test.ts` | Observation by distance, belief updates, source weights, information sharing and provenance, origin keys, locked facts, secrets, `canLie` |
| `time.test.ts` | Ticks, routines, decisions, initiations, relationships and memories, host social rules and gossip, the dedupe-by-event-id behaviour |
| `persistence.test.ts` | exportState/importState round trip, save files, archive/restore of the visitor, tourist removal |
| `scenarios.test.ts` | All nine scenarios run, report real engine results, reset cleanly and reproduce |
| `inspector.test.ts` | The inspector renders PULSE data and origin labels (jsdom) |
