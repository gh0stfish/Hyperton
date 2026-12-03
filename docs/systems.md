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
