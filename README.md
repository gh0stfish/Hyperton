# Hyperton

A comic-book superhero city life simulator. You arrive in Hyperton on the morning train with no powers and a
randomly rolled backstory: family, money, hometown. From there you live a life. You find work through Jobber,
eat, sleep, make friends, call home, text on Hype, date on Pulse, start a business, and maybe one day
awaken a power of your own. Sentinel, the city's number-one hero, and the Wraith fight it out in the
headlines. Leadtool, a loud, sword-carrying mercenary who decided to be one of the good guys, shows you
around.

Everything runs in the browser. There is no server and no AI: every NPC is driven by **P.U.L.S.E** (PULSE), a
rule-based personality, emotion, memory and reaction engine (see [`docs/systems.md`](docs/systems.md)). P.U.L.S.E is the engine;
**Pulse** is the in-game dating and social app built on top of it. Saves live in
`localStorage`, and with a **Floats ID** each life is also saved to the cloud.

## Floats ID

Begin a new life or Continue and the game asks first: sign in with your Floats ID, or play as a guest (saved on
this device only). Signed in, every life syncs to the cloud and can be picked up on any device from **Your lives**;
a guest life can be moved to your account later, and signing in mid-life (Menu → Settings) saves that life too.
The Floats account button sits in the bottom corner of the title screen. Achievements (`src/helpers/floats.ts`)
pop up in game and show, with what to do next, in the [Floats launcher](https://gh0stfish.github.io/FLOATS-ID/).
The sign-in UI comes from the shared Floats SDK in `public/floats-sdk.js` (canonical copy in the FLOATS-ID repo).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest (jsdom)
npm run typecheck
npm run build      # typecheck + production build into dist/
```

Node 20 or newer.

## Tech

All free and open source:

- [Vite](https://vite.dev) + [React 19](https://react.dev) + TypeScript, routed with react-router.
- [lucide](https://lucide.dev) icons (no emojis in the UI; `src/components/Glyph.tsx` maps old emoji ids to icons).
- [Radix UI](https://www.radix-ui.com) primitives for dialogs, menus and popovers.
- Self-hosted fonts from [Fontsource](https://fontsource.org): Bangers (comic lettering), Inter Tight,
  JetBrains Mono and Unbounded.
- Hand-drawn SVG comic portraits (`src/helpers/comicAvatar.ts`, `src/components/ComicAvatar.tsx`) for the
  player, NPCs, Sentinel and Leadtool. No avatar service.
- Illustrated SVG prologue panels (`src/components/PrologueScene.tsx`).
- [Vitest](https://vitest.dev) for tests.

## Layout

```
src/
  main.tsx              routes: title → floats-id (save slots) → looks (character) → prologue → game
  base.css              theme tokens (dark comic + .hx-light newsprint), fonts, comic page textures
  pages/                the five screens
  components/           UI: location scene, phone + apps, people, call screen, city event card, ...
  helpers/              game logic, framework-free and unit-tested
    gameEngine.tsx      state, actions (performAction), time, hydrate/save
    pulse*.tsx          P.U.L.S.E (engine wrappers, Hyperton content, reactions) and the Pulse app (pulseSocial,
                        pulseChat*, pulseDating, pulseBrand); also pulseTalk (talking and calls)
  pulse/                the P.U.L.S.E 2.1 engine, vendored from github.com/gh0stfish/PULSE (do not edit here)
    cityEvents.tsx      location-based random events
    hypeMessaging.tsx   Hype texting
docs/
  systems.md            how P.U.L.S.E, talking, calls and city events work
  design.md             the comic-book visual language
  floot-notes/          original notes from when the game lived on Floot
```

## Deploying

`.github/workflows/pages.yml` builds the game and publishes it to GitHub Pages when `main` is pushed (or
when run by hand from the Actions tab). Turn Pages on under **Settings → Pages → Source: GitHub Actions**.
GitHub Pages is free for public repositories; a private repository needs a paid plan for Pages.

The build is fully static, so `dist/` can also be dropped onto any static host (Netlify, Cloudflare Pages,
Vercel). Set `BASE_PATH=/sub/path/` when the game isn't served from the domain root.
