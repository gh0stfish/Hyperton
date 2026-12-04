# Game systems

## P.U.L.S.E (NPC behaviour)

No NPC in Hyperton is an AI. Each one has a **P.U.L.S.E profile**: twelve personality sliders (0–100), each
with a low and a high pole:

| Slider | Low | High |
| --- | --- | --- |
| sociability | Reserved | Outgoing |
| assertiveness | Accommodating | Dominant |
| empathy | Self-focused | Considerate |
| patience | Impatient | Patient |
| confidence | Insecure | Self-assured |
| trust | Suspicious | Trusting |
| ambition | Content | Driven |
| impulsiveness | Calculated | Impulsive |
| riskTolerance | Cautious | Adventurous |
| humour | Serious | Playful |
| discipline | Unstructured | Organised |
| emotionalControl | Reactive | Composed |

The sliders drive eight communication values (message length, formality, sarcasm, how fast they reply,
how often they reach out, and so on) and 2–3 traits (friendly, shy, work-focused, secretive, ...).
A profile is generated from a preset plus seeded jitter, using the contact key as the seed, so the same
person always has the same personality in Hype, on the phone and in person.

On top of the personality sits a live **emotion store** (`pulseEmotions.tsx`): things that happen to them or
between you nudge feelings that fade over time, which sets their mood and their tone of voice (warm, shy,
sarcastic, blunt, playful, formal, lazy, neutral).

Files: `pulseData.tsx` (tables), `pulseEngine.tsx` (profiles, tone scores), `pulseEmotions.tsx` (feelings),
`pulseLibrary.tsx` (text lines), `hypeMessaging.tsx` (texting), `pulseTalk.tsx` (talking and calls),
`pulseSocial.tsx` + `pulseChat*.tsx` + `pulseDating.tsx` (the P.U.L.S.E dating app).

## Talking in person and on the phone (`pulseTalk.tsx`)

Who you are talking to sets the **register**: parent, sibling, friend, partner, coworker, boss, Leadtool or
Jobber. Each register has its own topics and its own lines.

- **Family and friends:** catch up, check in, memories, share your news, ask for advice, city talk, jokes,
  venting, plans, deep talk, flirting (partners).
- **Coworkers:** talk shop, small talk, ask for help with a task, get personal, gripe about the boss, after-work
  plans.
- **Your boss:** progress update, ask for feedback, pitch an idea, ask about a promotion.

Coworkers also have a **work stance**, worked out from their P.U.L.S.E profile and your relationship:

```
score = (100 − formality)·0.32 + sociability·0.28 + empathy·0.14 + trust·0.16 + (relationship − 50)·0.7
        − 8 work-focused − 6 secretive + 6 friendly/talkative − 14 if they're your boss
friendly ≥ 52 > cordial ≥ 34 > professional
```

- **Strictly professional:** happy to talk shop, but personal topics get a polite deflection.
- **Cordial:** friendly enough at work. Earn some trust and they may open up.
- **Work friend:** more friend than colleague. Lunches, gossip and after-work plans are on the table.

A boss is never more than cordial below relationship 85.

**How a topic lands:** relationship, mood, your charisma and looks, how well the topic suits them, plus a
random factor. Repeating a topic in the same conversation is penalised. Relationship gains are capped at 6
per person per day. Some topics have side effects. Helping with a task or giving your boss an update moves
your work score. Venting and jokes change happiness. A gripe about the boss can get back to them.

**Calls** are their own app, not a copy of the Friends & Family page:

- Favourites, recents (missed, declined, voicemail) and contacts grouped into family, friends, work and
  around town.
- A ringing screen, then P.U.L.S.E decides whether they pick up. Asleep, at work or slow to reply can mean
  voicemail, and they text back later on Hype.
- People call **you**: at most once a day, between 9:00 and 21:00. Their reason comes from their
  personality and your state: they're worried about you, they have news, a check-in, an invitation, a
  work question, or they're bored. Unanswered calls show up as missed.

Family who live outside Hyperton can only be reached by phone. Calls cost no energy beyond the topics.

## City events (`cityEvents.tsx`)

Random pop-up events tied to where you are. Each event lists the places it can happen and has 2–3 choices,
some gated by stats, money or relationships. There are more than 30, for example:

- **Wraith attack:** anywhere.
- **Noisy neighbour:** at the apartment.
- **Speed chess hustler** and **pickup game:** in the park.
- **Lab spill:** in the research lab.
- **Blood drive:** at the hospital.
- **Spotter needed:** at the gym.
- **Open mic** and **talent scout:** at the studio.
- **Hackathon** and **bug bounty:** at the tech hub.
- **Kitchen fire** and **food critic:** at the restaurant.
- **ATM error:** at the bank.
- **Flash mob**, **Sentinel sighting** and **pickpocket:** downtown.
- **Elbow Clan:** only if Leadtool likes you enough to come to the rescue.

Rules:

- **Chance:** 30% on arrival somewhere, 8% after most activities. Sleeping, working, calls and other
  "quiet" actions never trigger an event.
- **Limits:** at most 2 events a day, and each event has a cooldown (4 days by default).
- **Tutorial:** no events until the tutorial is finished.
- **Word gets around:** some outcomes reach your family, who text you about them.

## Characters

Portraits are hand-drawn SVG built from an `AvatarSpec` (`comicAvatar.ts`): hair, face, freckles, blush,
expression, clothing, accessories such as headphones. They are drawn in a comic bust style on a
notebook-paper backdrop. Each NPC's expression follows their current P.U.L.S.E mood.

- **Sentinel**, the number-one hero, is a broad-jawed man in a navy cowl with a crimson cape and a gold
  chevron.
- **Leadtool** is the city's loudest mercenary-for-good. He wears a full gunmetal mask with red eye
  patches, has twin sword hilts over his shoulders and a "Pb" belt emblem, and has six mask moods (normal,
  happy, smug, angry, surprised, wink).

## Powers and secret identity (`heroSystem.tsx`)

- **Powers:** awakened once per life, each with a skill tree, perks and a drawback. Using a power gives
  power XP and strain.
- **Persona:** a masked name, a suit and an alignment (Hero or Villain). Fame grows with public deeds.
- **Suspicion:** people close to you slowly work it out. Perceptive people who see you often get there
  first. If they get close, they confront you, and you can lie, deflect or tell them.
- **Exposure:** the press. At 100 you are unmasked.

## Becoming a hero or villain (`heroPath.tsx`)

A five-step guide: get powers, choose a power, pick a side, make your name, then climb Power Watch.
It shows as a one-line strip at the top of the main screen (which can be hidden) and in full under
Menu, Hero or villain. Each step has a button that takes you there. Powers are guaranteed by the Aether
trial at the Research Lab: three sessions on three days, between 8 AM and 3 PM, each paying $40. The
old long shots (a lucky lab tour, a dodgy serum) still work.

## Patrols, missions and the story (`missions.tsx`, `heroStory.tsx`, `villainPath.tsx`)

- **Patrols and the scanner:** night patrols pick up police-scanner calls. Each mission is a few beats
  with options whose odds depend on power, skills, team-ups and heat.
- **Power Watch:** the player is ranked alongside the city's capes. Rising through the ranks triggers story
  beats with Leadtool, the Wraith and Sentinel.
- **Villain path:** jobs instead of rescues. Loot comes with **heat**: at 70 you are Wanted, and a botched
  job at high heat gets you busted. Laying low at home cools it.

## The city (`cityLife.tsx`, `hypertonCalendar.tsx`)

- **Seasons and weather:** storms and snow slow travel and add scanner calls.
- **Holidays:** five a year, each with its own activity.
- **Story arcs:** a blackout, an election (your vote changes city policy, such as a rent cap) and a
  marathon, run for several days each.

## Living NPCs (`npcLife.tsx`)

People have routines. Where someone is depends on the hour and the day, so you can find them in the
park, at work or at the restaurant. Small life events (a new dog, a promotion) show on their profile.
The optional Clark Dwayne notebook collects odd clues, and the game never confirms what they mean.

## Relationships over time (`bonds.tsx`, `relationshipDecay.tsx`)

- **Drift:** bonds cool when you stay out of touch. Texts, calls and visits reset the clock.
- **Invitations:** close contacts invite you to things. Accepted ones go on the calendar. Turning up
  makes a memory, and not turning up starts a fight.
- **Fights:** caused by missed plans, neglect or the dishes. Apologise, bring a gift, or give them space.
- **Moving in:** a committed partner can move in, which splits the household bill.
- **Planning hangouts:** on the People page, or on anyone's profile, pick an activity (coffee, dinner, a park
  walk, a workout, a jam session or a night out), a day this week and a time. They answer straight away: how
  close you are decides it, and someone you're fighting with won't say yes. A yes goes on the calendar and
  works like an invitation. You can ask each person once a day.

## Housing, credit and clothes (`housing.tsx`)

- **Homes:** six of them, from a shared room to a river penthouse. Rent with a deposit, or buy with 20%
  down and a mortgage paid from the daily bill. Better homes sleep better and lift your mood. Saves from
  before this keep their original home and bill.
- **Credit (300–850):** bills paid on time build it. Arrears, overdue loans and eviction dent it. Nine
  days of arrears means eviction, or repossession if you own the home. Credit gates homes and scales the
  bank's lending limit.
- **Clothes:** bought from the Threadline boutique, Downtown. Smart wear pays 8% more at office jobs. A
  training kit makes gym sessions count, evening wear helps at invitations, and a hoodie slows suspicion.

## Achievements and legacy (`legacy.tsx`)

- **Achievements:** 27 of them, checked after every action and each morning, each recorded with the day
  it was earned.
- **Life story:** the menu page shows the life's epithet, its numbers, its moments and the Hall of Lives.
  The Hall is stored on the device, outside any one save.
- **Passing it on:** retire a life, or pass it on from the death screen. The heir inherits 30% of the net
  worth (debts aren't passed on, cap $20,000), a keepsake that reflects the life, and a credit boost for
  each achievement. Retiring clears the browser save, so an estate can only be inherited once.

## Quality of life

- **Save files (`saveFile.tsx`):** download a life as JSON and load it on any device.
- **Offline:** `public/sw.js` precaches every built file listed in `precache.json`, which the Vite build
  writes. Each build stamps a new cache name.
- **Sound (`sound.tsx`):** synthesised WebAudio blips, with no audio files. They can be switched off in
  Settings.
- **Accessibility (`prefs.tsx`):** text size, reduced motion (the system setting is also respected) and
  visible keyboard focus.
- **Hints (`hints.tsx`):** Leadtool gives the most useful next step, starting with the most urgent.
