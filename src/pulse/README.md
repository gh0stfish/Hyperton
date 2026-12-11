# P.U.L.S.E engine (vendored)

This folder is a copy of the game-agnostic P.U.L.S.E engine, version 2.1, from
[github.com/gh0stfish/PULSE](https://github.com/gh0stfish/PULSE). **Do not edit these files here**: change the engine in the
PULSE repo, then copy it over again so every game stays on the same engine.

Hyperton-specific content does not live here. It lives in `src/helpers/pulseContent.tsx` (which packs are loaded) and
`src/helpers/pulseHypertonActions.tsx` (what the player does that people react to, and how they say it). The original
Hyperton setting pack (`packs/hyperton.mjs`) ships with PULSE and is copied here too.

## Updating

From a checkout of the PULSE repo next to this one:

```bash
cp ../PULSE/pulse-*.mjs ../PULSE/pulse-index.d.mts src/pulse/ && rm src/pulse/pulse-test*.mjs
cp ../PULSE/packs/hyperton.mjs ../PULSE/packs/hyperton.d.mts src/pulse/packs/
npm run typecheck && npm test
```

`pulse-index.d.mts` gives TypeScript the engine's types. Hyperton imports the engine only through `pulse-index.mjs`.
