# PULSE Playground

A small browser town (Willow Bend) for testing the [PULSE](https://github.com/gh0stfish/PULSE) NPC engine visually
and interactively. It puts observability, reproducibility and ease of testing ahead of looks.

- 20 residents, a returning visitor and passing tourists, all registered in one real `Pulse` instance.
- A park, a diner, an apartment block and six houses, a street and a plaza.
- Nine scenarios you can configure and replay: Theft, Rumour, Lying, Argument, Gift, Secret, Suspicion, Absence and New acquaintance.
- An inspector that shows each NPC's actual PULSE state, and a town log with a provenance label on every line.
- A trace of every PULSE call: method, arguments and result.
- Seeded runs, snapshots and a built-in determinism check.

The playground has its own `package.json` and does not touch the Hyperton game at the repository root, or the PULSE repository.

## Run it

```bash
cd playground
npm install
npm run dev          # http://localhost:5173
npm test             # 75 tests against the real engine
npm run build        # typecheck + static build in dist/
```

You need Node 20 or later. `npm install` fetches PULSE from GitHub (this needs git and network access).

## Updating PULSE

PULSE is a git dependency on `main`: `"pulse-npc": "git+https://github.com/gh0stfish/PULSE.git#main"`. The exact
commit is pinned in `package-lock.json`, so every install gets the same engine until you update it.

```bash
npm run pulse:update   # move to the latest main and print the new version + commit
npm run pulse:version  # show what is installed
npm test               # api-compat.test.ts fails loudly if the API changed shape
```

The PULSE commit the build used appears in the toolbar and on the PULSE tab. On the PULSE tab, the
**capabilities** table lists which engine features are present, judged by the methods the `Pulse` class actually has.
When a missing feature (intentions, NPC-to-NPC gossip, simulation tiers) lands in PULSE, it switches to *available*
there without any code change.

## Using it

| Control | What it does |
|---|---|
| ⏸ / ▶ | Pause and resume |
| `+1 tick` / `+1 hour` / `+1 day` | Advance the clock by a set amount (1 tick = 15 game minutes) |
| 1× 5× 10× 50× | Speed (1× = one tick per real second) |
| Seed + `New town` / `Reset simulation` | Start a fresh town from the typed seed, or restart the current seed |
| `Reset scenario` (Scenarios tab) | Restore the snapshot taken just before the last scenario ran |
| `Determinism check` | Replay the next 24 h three ways (straight, again, through a save/load halfway) and compare fingerprints |
| Save / Load / Export / Import | Full snapshot: PULSE `exportState()` plus host state and call trace |

Keys: **WASD / arrows** move, **E** talks to or uses whatever is nearest, **Space** pauses. **Click** an NPC to
inspect it. **Shift-click** a tile to teleport.

Tabs on the right:

- **Player**: talk (PULSE `interact`), conversation choices, tell or announce a fact (`inform`), give gifts, take
  actions others can see (`observe` + `reactAll`), use objects, post on the notice board, leave town, read NPC messages (`pollInitiations`).
- **Scenarios**: choose one, set its parameters and run it. The report shows each PULSE call it made and a table of
  results. **Re-run & compare** restores the pre-scenario snapshot, runs the scenario again and checks the fingerprints match.
- **Town**: trigger town-wide stimuli (power cut, festival, storm), turn host rules on and off, and flip the world's `canLie` rule.
- **PULSE**: engine version, capabilities, call counts and the full call trace.

The **Inspector** (shown when an NPC is selected) has the tabs Overview, Beliefs, Memories, People, Intentions,
Activity and Raw. All of it is read straight from PULSE (`snapshot`, `beliefs`, `recall`, `people`,
`inspectInitiation`, …). Nothing is computed for display. In the Beliefs tab, each belief is marked **GAME**
(backstory or system), **PLAYER** (told by you) or **LEARNED** (from observing or hearing).

Log provenance labels: **ENGINE** = a PULSE output; **GAME / PLAYER / SCENARIO** = input the host supplied to PULSE;
**HOST** = a playground rule acting where PULSE has no feature yet (see `docs/ARCHITECTURE.md`).

## Extending

- **NPC**: add an entry to `RESIDENTS` in `src/world/npcs.ts` (preset, traits, routine, bio, backstory beliefs). Add
  its ties to `TIES`. Registration, persistence and the inspector pick it up on their own.
- **Location**: add a zone to `ZONES` in `src/world/town.ts` (rectangle in tiles, kind) and any `OBJECTS` in it.
  Routines refer to zones by id.
- **Action / stimulus**: add it to the content pack in `src/pulse/content.ts`. It is a real PULSE pack, so the engine
  validates it.
- **Scenario**: write a `ScenarioDef` in `src/scenarios/library.ts` (parameters plus a `run` that makes real PULSE calls
  through `sim.link.call` or the player helpers) and add it to `SCENARIOS`. The UI form, the snapshot/reset and
  re-run & compare all come for free. Add a case to `tests/scenarios.test.ts`.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the integration design, what PULSE does and does not provide
today, and what the engine did in testing.
