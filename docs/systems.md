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

**The engine.** Since 2.1, P.U.L.S.E is the standalone, game-agnostic engine from
[github.com/gh0stfish/PULSE](https://github.com/gh0stfish/PULSE), vendored unchanged into `src/pulse/` (see `src/pulse/README.md`
for how to update it). Hyperton's setting (heroes and villains, sparring, patrol rides) and its reaction lines are content packs
(`pulseContent.tsx`, `pulseHypertonActions.tsx`). The files below keep Hyperton's TypeScript types and names and call into the
engine, so the rest of the game is unchanged.

Files: `pulseData.tsx` (tables), `pulseEngine.tsx` (profiles, tone scores), `pulseEmotions.tsx` (feelings),
`pulseLibrary.tsx` (text lines), `hypeMessaging.tsx` (texting), `pulseTalk.tsx` (talking and calls),
`pulseSocial.tsx` + `pulseChat*.tsx` + `pulseDating.tsx` (the **Pulse** dating app, which is built on P.U.L.S.E but is a
separate thing: P.U.L.S.E is the engine, Pulse is the app).

## Word gets around (`pulseReactions.tsx`)

What you **do** reaches the people in your life, and each of them reacts in their own way. Two kinds of moment trigger it:

- **You are identified committing a crime** (caught red-handed, or someone got a good look at you).
- **You make the news**: helping fight the Wraith, getting powers, becoming a millionaire, becoming famous, being unmasked
  (as a hero or a villain).

Every family member, friend, partner and coworker hears about it, and P.U.L.S.E decides each person's reaction from:

- their personality and traits;
- how people like them tend to feel about it (family worries more about crime and danger; coworkers respect hard work);
- your relationship;
- what they remember about you (a second offence lands harder);
- how they feel right now;
- how the city sees you (public reputation, police attention, being an exposed villain).

Possible reactions: impressed, amused, indifferent, disappointed, furious, scared, enjoying it a little too much, grateful, hurt.

| What changes | Where |
| --- | --- |
| Relationship | `s.relationshipScores`, a few points either way, more for big things |
| Feelings | the shared emotion store (so their tone in Hype, calls and talk follows) |
| Memory | `s.pulseMemory`, a small P.U.L.S.E memory per person, saved with the game |
| Texts | up to three Hype messages from the people who feel strongest and are the type to say something |
| Log | one line: "Word gets around: Grandpa is furious; Maya is disappointed in you." |

Headlines about you are no longer forwarded as plain news texts: people react to *you* instead. Lines live in
`pulseHypertonActions.tsx` (crime lines by tag, headline lines by action); anything not covered falls back to the engine's own lines.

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

**Follow-ups (`pulseFollowups.tsx`).** A topic opens a thread you can keep going: ask for more, share your
side, show you get it, lighten the mood or tease them (not your boss, and not a coworker below 60). Each
follow-up takes 15 minutes and moves the relationship a little (same daily cap). How it lands depends on their
sliders: chatty, trusting people like being asked for more; funny people like jokes and teasing; empathetic
people respond to sharing. How long they'll keep a thread going depends on sociability, patience and how close
you are (1–5 follow-ups). A bad answer, or running out of patience, ends it with a wrap-up line.

**They ask you things.** Curious, sociable people ask questions back: about work, your partner, whether you're
seeing anyone, whether you're eating, the news. Questions also come from your **storylines and karma**: family
asking whether the Elbow Clan is leaning on your shop, whether your sibling has been asking for money, friends
hearing you found a valuable coin, or "people are saying things about you" after recent crimes. Answer
honestly, dodge, joke or lie. Perceptive, distrustful people catch lies, and that costs far more than the truth.

**Who you can text.** Hype only lists family, friends, partners and people you date. Jobber can't be texted.
Coworkers and your boss appear only once you're friends (relationship 70+, or you're dating). The Calls app
still lists them.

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
- **Sightings:** using a power in public, or a big save on camera, adds sightings. A mask hides your face,
  not your power: masked sightings are rarer, but they still happen.
- **Suspicion:** people close to you slowly work it out. Perceptive people who see you often get there
  first. Partners weigh most: a live-in partner or spouse notices the nights you're out on calls. If
  someone gets close, they confront you, and you can lie, deflect or tell them.
- **Exposure:** the press. It follows what you do: sightings, an arrest (a mugshot, for heroes too), and
  detectives working your real-name crimes. Fame adds only a little. At 100 you are unmasked.

**The power library.** Twenty powers, each with a skill tree, a drawback and its own flare-ups: Hyperspeed,
Force Fields, Electrokinesis, Illusions, Super Strength, Telekinesis, Flight, Empathy, Pyrokinesis,
Cryokinesis, Shapeshifting, Phasing, Teleportation, Regeneration, Technopathy, Sonic Scream, Gravity Control,
Healing Touch, Weather Control and Invisibility. Awakening offers three at random. Each power also helps in
particular mini-games (Technopathy shortens hacks, Phasing walks through locks, Regeneration forgives mistakes
in fights, and so on).

## Storylines (`storylines.tsx`, `storyEvents.tsx`)

Original multi-chapter stories set in Hyperton, with the city's own characters. They are never started from a
menu: each one starts from something you **do**. Up to four run at once, and they change each other through
shared flags.

After every action the engine works out what happened (`deriveEvents`: a crime, a finished scanner call, an
arrest, prison, release, being unmasked, a power awakening, founding an organisation or company, buying or
using an item, marriage, arriving somewhere) and checks every arc. The daily tick checks them again.

| Story | Starts when | Feeds into |
|---|---|---|
| Protection | you own a business for a while | inform on the Clan → The Elbow Clan; refuse → raids |
| The Elbow Clan | a masked hero wins enough calls, or you humiliated or informed on the Clan | breaking the Clan ends Protection and opens Clan Wars' endgame |
| Clan Wars | you found a crime organisation | needs the Elbow Clan broken or weakened for the final chapter |
| The Superconductor | you found a company, or steal R&D data | a lawsuit; a partnership or a superconductor coil (gear) |
| The Founders' Coin | a pawn-shop coin turns out to be genuine (examine it) | the Wraith; the vault can awaken a power |
| The Signal | a working signal gadget or scanner, used at night | Project Lantern; a real serum on the street |
| Family Ties | a sibling in trouble, when you visit home with money | easier if the Elbow Clan is broken |
| Blackwater | you go to prison | escape (fugitive) or a shorter sentence |
| Hostile Takeover | an IPO or a very profitable company | your past can sink the deal |

Chapters show as a comic card. **Not now** puts a chapter off until tomorrow. Choices can be locked (with the
reason shown), cost money, need a power or gear, or be played as a **mini-game**. The Stories & karma page
lists every story: running (chapter and what to do next), finished (how it ended), or not started (how it
starts), plus a journal.

## Karma and repercussions (`karma.tsx`)

Karma runs from −100 to +100. Crimes cost karma (three times as much for a hero in a persona), good deeds and
hero missions earn it, and some story choices move it. It nudges luck (up to ±5% on crimes and missions,
better rescues above +30), and bad karma makes you easier to identify.

Bad deeds schedule **repercussions** for a later day:

- **Recognised:** a witness picks you out. More likely if you were identified, unmasked, without stealth or a
  cloak, or with bad karma. Police attention, and sometimes a raid on your business.
- **Evidence** turns up (police attention). **Victims** of violent crimes, robbery or extortion come back for
  revenge or sue. **Rogue** heroes get a blurry photo in Hero Gossip.
- Good deeds can bring **gratitude** (money, goodwill, reputation). Goodwill cancels a later repercussion:
  "someone you saved covered for you".

**Raids:** operating businesses lose 30% of their cash and are sealed by the police for 7 days (no trading).
A second raid, or a severe one, shuts them down. Your company's mood drops too.

**Family reacts** when you're arrested or exposed. Each parent and sibling responds in character (support,
hurt or fury, from their P.U.L.S.E empathy, trust and emotional control, and how close you are), and a
partner loses love.

**Unmasked:** a villain gets the family fallout and a severe raid. A hero with a criminal record loses 25
reputation and half their fame, has their licence revoked, makes the news as a "double life", and gets a
raid. A hero with nothing to hide gains reputation.

## Mini-games (`minigames.tsx`, `components/MiniGame.tsx`)

Crimes, scanner-call beats and story choices can be played instead of rolled. You can always pick "Leave it
to chance" and use the old odds.

- **Timing** (rescues, talking someone down, pickpocketing, scams): stop a needle in a zone, 2 of 3 rounds.
- **Pattern** (locks, hacks, break-ins): watch a sequence of lights, then repeat it.
- **Reflexes** (fights, muggings, robberies): hit targets before they disappear.

**Difficulty comes from your odds.** A long shot means a narrow zone and a fast needle (34% → 7% of the bar),
a longer code (3 → 7) and faster targets (1.4 s → 0.6 s). Gear, items and powers make specific games easier,
and the intro screen lists what's helping: a lockpick shortens codes, a drone widens zones, armour forgives a
hit, a stun gauntlet needs one hit fewer, a cloak forgives a slip, a suit does half the work, an old game
controller sharpens reflexes. A score of 50+ succeeds; 85+ is clean work, much less likely to get you
identified.

## Equipment uses (`equipment.tsx`)

Everything in your inventory does something now:

- **Police scanner:** your police attention and villain heat; at night it also scouts (lower risk of being
  identified today) and can pick up The Signal.
- **Recon drone:** scout a place before a job (lower risk today).
- **Toolkit:** field repairs for worn gear (+20 condition).
- **Superconductor coil** (from The Superconductor): recharge a suit or exo-frame to 100%.
- **Suits and exo-frame:** run a diagnostic (+10 condition, once a day).
- **Camo cloak (villains):** lie low, villain heat −6.
- **City coin:** examine it. Sometimes it's genuine, and The Founders' Coin begins.
- **Signal gadget:** listen at night. Sometimes there's something there.
- **Desk lamp:** study at home (skill XP). **Controller:** play (happiness, fighting XP).
- **Back-alley items:** the cape gives fame or reputation, the course has five real chapters (business XP),
  the pills are a gamble, and the serum is only real once Project Lantern's research is out.

## Consequences (`consequences.tsx`)

The glue between the hero, crime, law, romance and work systems.

- **Unmasked:** everyone you know finds out. A villain is fired, gets a warrant, loses a registered
  licence, and the other parent of their children files for emergency custody. Partners who didn't know
  lose love (a lot, if you're a villain). A hero gets selfies at work.
- **Threats:** once the city knows who you are and you have people at home, someone eventually threatens
  them. It's a scanner call to your own home; ignore it for two days and they break in anyway.
- **Your own crew on the scanner:** a hero who runs a crime organisation will hear it called in. Bust them
  (arrests, lower loyalty, less heat on you) or let them go (loyal crew, but a bad clip if it goes wrong).
- **Heel turn and redemption** (Identity, at home): a hero can turn villain (licence revoked, reputation
  hit, the people who know think less of you); a villain who isn't wanted can come back. 30-day cooldown.
- **Background checks:** convictions show up after a passed interview. Public-service jobs refuse them,
  corporations often do, smaller employers sometimes. An exposed villain only gets hired by start-ups.

## Life paths (`heroPath.tsx`)

Hyperton supports six life paths, and none of them is forced: powered hero, unpowered hero, tech hero,
vigilante, villain or criminal, or an ordinary civilian. Getting a power never makes you a hero by itself.
The guide (strip at the top of the main screen, full view under Menu, Hero or villain) shows the next step
for the path you are on: find an edge (a power, gear or training), choose the power if you have one, pick a
side, make your name, then optionally register with Power Watch (hero) or build an underworld name
(villain), and climb the rankings. Each step has buttons that take you to the right place.

## Getting a power (`origins.tsx`)

Powers are rare, one per character, and never mutate. Development means better control through practice
(the existing XP and skill tree).

- **Science experiment:** paid Aether studies at the Research Lab (8 AM to 3 PM, once a day). A course
  is several sessions; the last one rolls for a power. Most volunteers feel nothing, but each finished
  study raises the next one's odds (a pity timer), so a dedicated volunteer usually awakens within six.
  Courses have a 15-day cooldown and a lifetime limit of six. Side effects are possible.
- **Lab accident:** an unpowered regular at the lab (three visits or more) has a small daily chance of
  being caught in a containment failure.
- **Government experiment:** a rare, contextual offer that only comes when you are desperate (deep debt,
  serious illness or very low health). You can accept, decline or ask questions. Accepting opens the
  restricted government facility for one appointment. The outcome can be a stable power, an unstable one
  (higher strain), harm, or death.
- **Long shots:** the lab tour, investigating the anomaly, the pawn shop serum and the lab spill event.
- **Training** (dojo) never grants a power. It makes you a "trained" hero once fighting and fitness are high.
- **Technology** (`gear.tsx`) is equipment, not biology: scanner, drone, grapple, armour, stunner, cloak,
  lock-pick kit and a rare exo-frame. Buy it at the Tech Hub, from the pawn shop back room, or build it
  at the Workshop from salvage found at the Scrapyard. Gear wears down on failed missions and can be lost,
  stolen in a burglary, or confiscated on arrest (illicit gear only), and lost gear can be recovered.

## Power Watch registration (`registration.tsx`)

Apply in person at Power Watch HQ (Downtown). You need to be 18, have a Hero persona, and not be under
investigation. Up to two convictions are spent after 160 days without a crime; more rule you out. The test is an assessment (strength, intelligence, fighting, endurance, speed,
discipline, experience, power or tech) plus three practical challenges. A power adds options but never
guarantees a pass; unpowered applicants face a higher pass mark but can pass. A fail means a **5-day**
retake wait. Registered heroes get a licence, a "Registered" status in the Power Watch rankings, and a
paid official assignment each day. The licence is revoked after **5** critical mission failures, or if
you are identified committing a crime or arrested. After 120 days with no new crimes you can apply to be
reinstated; until then you can keep working as a vigilante.

## Patrols, missions and the story (`missions.tsx`, `heroStory.tsx`, `villainPath.tsx`)

- **Patrols and the scanner:** night patrols pick up police-scanner calls. Each mission is a few beats
  with options whose odds depend on power, skills, team-ups and heat.
- **Power Watch:** the player is ranked alongside the city's capes. Rising through the ranks triggers story
  beats with Leadtool, the Wraith and Sentinel.
- **Villain path:** jobs instead of rescues. Loot comes with **heat**: at 70 you are Wanted, and a botched
  job at high heat gets you arrested (see Law). Laying low at home cools it.
- **Unpowered heroes** can patrol with combat gear or serious training; the "power" option uses gear.

## Crime (`crime.tsx`)

The Crime menu lists every crime, but each one happens at a real place, at a time, costs energy and uses
skills. Categories: financial, violent, organised, cyber and supervillain (needs a power or gear).

- **Criminal reputation** is separate from public reputation, fame and villain heat. Tiers: Nobody, Street
  Criminal, Notorious, Infamous, Most Wanted. It fades after a few quiet days.
- **Wanted** is police attention on your real name. High enough and detectives start an investigation.
- **Places and hours:** a crime needs its place to be open for the whole job, except break-ins (stealing a
  prototype, sabotage), which happen when the place is shut.
- **Organisations:** with enough reputation, found one at the Underworld Hideout. It gets a physical HQ,
  members with roles (muscle, hacker, lookout, driver) and loyalty, territory, influence and a rival
  crew that hits back.

## Law (`law.tsx`)

The police station, the courthouse and the prison are real places.

- **Arrest:** caught red-handed, busted on a villain job, or ignoring a summons. You are held at the
  station, illicit gear is confiscated, and a registered hero loses the licence.
- **Investigations and framing:** a summons asks you to answer questions (cooperate, get a lawyer, stay
  silent). Anyone can be framed now and then; an alibi, a lawyer and clearing your name help.
- **Court:** the next morning at 9. Plead guilty for a lighter sentence or fight it. Minor charges end in a
  fine; others in prison days. Repeat offenders get longer sentences and bigger fines (each prior
  conviction adds half again, up to three times). A long sentence costs you your job.
- **Hospital:** a prisoner rushed to hospital is treated under guard and discharged back to the cell.
- **Prison:** eat, work and use the yard. You can try to escape (tunnel, bribe, or a power); a failed
  attempt adds days, and a successful one makes you a fugitive until you surrender or get caught.

## Balancing

Every rate that the design brief left open lives in `src/helpers/balance.tsx` and is marked as a
placeholder. Only the 5-day retake and the 5 critical failures are confirmed values.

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

## Romance and family (`romance.tsx`)

- **Who:** friends and coworkers you're attracted to and who are attracted to you (orientation on the
  People screen; everyone else has their own). Jobber, Leadtool and family members are never romance
  options. Flirting with your boss or a coworker can earn an HR warning if it goes badly.
- **Stages:** flirting, dating, exclusive, engaged, married, plus a fling, an ex or an ex-spouse. Dates
  (park, restaurant, studio, downtown), making it official, moving in, a ring (three tiers), a prenup and a
  wedding (courthouse, small or lavish). Love fades if you neglect someone.
- **Behind closed doors:** private nights at home between adults, never shown. Protected, unprotected or
  trying for a baby (committed couples). Pregnancies happen in or out of a relationship and take 60 days.
- **Children** grow a year every 80 days and cost money while they live with you. Custody depends on the
  relationship: with you, shared, or with the other parent, in which case you pay child support. Unpaid
  support builds arrears, hurts your reputation and brings court letters. Adoption is open to anyone with
  a steady income or savings and a clean record.
- **Breakups and divorce:** cheating can be found out; a divorce splits half your money (a tenth with a
  prenup). A spouse who lives with you shares the household bills and adds an income.

## Wealth (`empire.tsx`)

- **Savings interest** is tiered: about 8% a year on the first $50k, 3% to $1M and 1% above.
- **Raises** stop at 1.6x a role's base pay, at most once a month; after that you need a promotion.
- **Net worth** counts cash, savings, home equity, businesses (valued on recent earnings), stocks,
  rental property, your company stake and a family trust.
- **Markets:** five tickers (index fund, Dwayne Enterprises, Cobalt Software, city bonds, Glimmer Labs)
  with daily moves and a rare crash. 0.5% trading fee.
- **Property:** studio flat to skyline tower. Daily rent after upkeep (about 9% a year), values move.
- **Your company (the inventor's road):** found a tech company (technology 2, coding 2 or intelligence 3),
  fund an R&D tree (battery, AI, reactor, drones, satellites, fusion) and build Mark I to III powered
  suits in your own lab. A suit is combat gear: it gives you an edge to answer the scanner. Hire a CTO to
  reach projects beyond your skills. Valued at about 600 days of profit; go public at $25M.
- **The family trust (the heir's road):** wealthy and elite families leave a trust and shares in the
  family firm at 21. Draw 5% a month.
- **Billionaire life:** rich-list milestones and news, philanthropy (reputation), staff and security costs
  above $10M, and tax audits for rich people with convictions or a criminal reputation.
- Simulated: a dedicated inventor starting with nothing builds a Mark I at about 26 and is a billionaire at
  about 35; an elite heir at about 29 (`sim/sim3-empire.ts`).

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
