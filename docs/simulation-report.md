# Hyperton: two long simulation playthroughs

This report covers two automated playthroughs of the current game build. No game code was changed. Bugs are listed, not fixed.

1. **Hero and villain at once.** One character is a masked hero by night and, under their real name, a criminal who builds a gang. The aim was to be their own archnemesis for as long as possible and see whether anyone works it out. It ran for 20 in-game years (1,600 days) on three seeds.
2. **Billionaire.** The aim was a total net worth of $1,000,000,000, in as few days as possible. Five variants ran until the goal was reached.

A headless bot played both. It drives the real engine (`performAction`, `travelTo`, `resolveCityEvent`, `resolveAttack`) the same way the UI does: one action at a time, travelling between places, eating, sleeping, answering pop-ups, getting treated in hospital, and going to court. The scripts are in `sim/`, and how to rerun them is in the appendix. Per-run summaries are in `docs/simulation-results/`.

---

## Summary

| | Result |
|---|---|
| Hero and villain for 20 years | Possible for about 8 years. The masked hero Nightjar and the gang boss Rowan Vale ran in parallel from day 129. Contacts **never** became suspicious. Every seed was **unmasked by the press on day 636–643**, on a timer driven only by fame. The criminal record was never linked to the hero. After the unmasking, nobody reacted. 2 of 3 characters died before year 20. |
| Can you be your own archnemesis? | **No, not in game terms.** You get one persona with one alignment. Hero missions never target your own gang, and there is no mechanic for fighting yourself. The closest you can get is two unconnected careers. |
| Billionaire | **Possible**, in 13–25 in-game years depending on the route. About **98% of the money is savings interest** (0.5% a day, compounded, no cap). Businesses contribute about 1.5%. Without businesses or the raise exploit it takes 25 years. |
| Bugs found | 31, including a **save-breaking softlock** (a medical emergency while in custody), a death that is reported as "you survived", impossible crimes, 35 of 61 jobs that can never be got, and an uncapped salary-raise exploit. |

---

## Simulation 1: Hero and villain, your own archnemesis

### The plan, and what the game allows

The game allows **one** masked persona with **one** alignment (Hero or Villain). Villain missions need a Villain persona. The only alignment switch is Sentinel's redemption beat, and that only goes Villain → Hero. Hero and villain together therefore had to be:

- **By night, Nightjar.** A masked Hero persona that answers police scanner calls, registers with Power Watch and climbs the hero rankings.
- **Under the real name, Rowan Vale.** A criminal career that starts with street crime, then founds an organisation, *The Quiet Hand*. The gang takes over the same blocks that Nightjar patrols.
- **The double life.** Rowan always lies when confronted, wears the plain hoodie (a disguise), keeps a day job, and never takes the government's power offer.

Character: Rowan Vale, age 24. Seeds 7, 11 and 23. Each run was scheduled for 1,600 days.

### Timeline (seed 7, the run that reached year 20)

| When | What happened |
|---|---|
| D1 | First shift as a Junior developer at Cobalt Software (coding skill 0; see bug B14). |
| D19 | Nightjar is created and the mask goes on. |
| D23 | Story beat: Leadtool drops in, and they team up for 3 calls. This turns out to be the **only story beat in 20 years** (B21). |
| D31–36 | Nightjar, with no power and hero level 1, enters the Power Watch rankings at **#3**, then **#2**, after five weeks. |
| D71 | **Softlock.** Rowan is in prison when pneumonia triggers an emergency admission, and time can no longer pass (B1). The harness repaired the state and continued. |
| D123–129 | The first Power Watch test fails. The second passes: licence PW-5883. |
| D129 | The double life begins with the first crime, "Drive for a crew". |
| D135 | Someone gets a good look at Rowan during a crew job. Power Watch **revokes Nightjar's licence**, "identified committing conspiracy". This was the only time the systems connected the two lives, and only through the registry. The hero carried on unlicensed. |
| D143 | *The Quiet Hand* is founded at the Underpass. |
| D161 | Rowan's criminal reputation reaches "Infamous" (the game says "you're **a** Infamous now", B25). |
| D223 | First conviction (kidnapping): 5 days in Blackwater Correctional, and fired from Cobalt by letter. |
| Years 3–8 | The routine: day job, gym, two scanner calls as Nightjar, then a crime and a gang operation as Rowan, sleeping about 5 hours. The gang grew to 6 members and 6 blocks, earning about $860 a day. The Elbow Clan kept poaching members and blocks, and Rowan kept retaliating. |
| D639 | **Unmasked.** "A HeroWatch reporter has pieced it together from the sightings: Nightjar is Rowan Vale. The whole city knows." |
| D639 onward | **Nothing changed.** Reputation stayed at 100, fame at 100, and Nightjar kept answering calls. The press had just revealed that the city's #2 hero is a gang boss with a dozen kidnapping convictions, and no character, newspaper, police officer or Power Watch official reacted. |
| Years 9–20 | The same loop. By the end: 350 crimes, 30 convictions (each one 3–5 days in prison), 23 jobs (fired after each conviction and simply rehired elsewhere), 758 scanner calls, 673 doctor visits, happiness 14. Savings had grown to **$131.7M** through interest alone. |

### Did anyone find out?

| Who | Did they find out? | Why |
|---|---|---|
| Friends and family | **Never.** Suspicion stayed at 0 for every contact in every seed. | Contact suspicion only grows from *fresh public sightings*, and power use only counts as a sighting when you have **no** persona (`usePower(…, !h.persona)`). With a mask, sightings stay at 0, so the whole suspicion → text → confrontation system never fires (B16). |
| The press (exposure) | **Yes, in every seed, on days 636, 639 and 643.** | With a persona, exposure changes by `fame/60 − 1.5` a day. Once fame reaches 100 (it did in about 70 days) that is about +0.17 a day, so unmasking is **an unavoidable timer of about 600 days**. Nothing the player does, such as stealth or lying, changes it (B15). |
| Police / detectives | Never connected the two. | The criminal record belongs to the real name. Being arrested only adds exposure for **Villain** personas (`law.tsx:84`), so 30 convictions added 0 exposure to a Hero persona (B17). |
| Power Watch | Partly. | They revoked the licence when Rowan was identified committing a crime. They never published it, and Power Watch shows the "Wanted under real name" record only when you have no persona (B17). |
| After the unmasking | Nobody reacted. | The `knows` list stays empty and suspicion is skipped once exposed. There is no reaction from friends, employers, Power Watch or the police (B18). |

### Outcomes across seeds

| Seed | Ended | Net worth | Crimes / convictions | Scanner calls | Unmasked | Cause of the end |
|---|---|---|---|---|---|---|
| 7 | D1601 (alive, age 44) | $131.8M | 350 / 30 | 758 | D639 | Reached 20 years |
| 11 | D1090 (dead, age 38) | $11.6M | 207 / 21 | 491 | D636 | Untreated illness with critical health, right after a "kidnapped and abandoned" blackout |
| 23 | D661 (dead, age 32) | $1.1M | 151 / 9 | 360 | D643 | Died **during** a blackout/kidnap time-skip, while the message said "but you survived" (B3) |

The deaths are partly the bot's fault: it ran a punishing schedule of a day job, gym, patrols and night crime on about 5 hours of sleep. But the way they played out exposes real bugs (B3, B4, B5). A character with **$11.6M in savings** fell into rent arrears and died of an untreated illness. The game never offers to pay from savings.

Verdict: you can **hold** the hero and villain lives side by side for about 8 in-game years before an unavoidable press timer unmasks you. Then nothing happens, so the double life "lasts" forever. But you can never fight yourself, and nobody ever **reacts** to finding out.

---

## Simulation 2: Billionaire

### Strategy

1. Take the best reachable job. The only promotion ladder that works is Cobalt Software: developer → software developer → engineer / engineering manager. Ask for a raise every week.
2. Live frugally and put all spare cash into savings, which pay **0.5% a day, compounded**: about 1.49× a year and 2,924× over 20 years.
3. Open the most profitable business the formulas allow, up to the cap of 5. `sim/business-optimum.ts` brute-forced every type, premises class, deal, supplier, price and staff count with the game's own demand formula. The best is a **rented Fancy-district Hotel**:
   - about $24k to set up and fully upgrade;
   - **about $2,530 a day** at maximum level, at a $127 price (about 1.4× the "fair" price, so the "premium" price band is optimal);
   - it pays for itself in about 10 days.
4. Run each business optimally every day (profit-maximising price and staff, automatic restocking, campaigns, upgrades) and sweep the profit into savings.

### Results

| Variant | $1M | $10M | $100M | **$1B** |
|---|---|---|---|---|
| 5 hotels + weekly raises (seed 3) | D138 | D378 | D722 | **D1060: year 14, age 35** |
| 5 hotels + weekly raises (seed 9) | D168 | D414 | D775 | **D1094: year 14, age 35** |
| 5 hotels, no raises | D140 | D398 | D821 | **D1279: year 16, age 38** |
| Job only + weekly raises | D307 | D542 | D790 | **D1060: year 14, age 35** |
| Job only, no raises (the honest baseline) | D555 | D1004 | D1465 | **D1926: year 25, age 46** |

All 5 runs ended alive and healthy. The business runs kept health and happiness near 100 by resting in the evenings.

### Where the billion came from

- **Businesses:** 5 hotels earned $12.4–15.3M over the whole run. They capped out at about $12.5k a day by the end of year 1, and that never grows: there are 5 businesses at most, level 3 at most, demand is fixed, and no investment option exists.
- **Salary:** with the raise exploit, pay rose from $180 to **$2.1–3.4 million per shift**. In seed 9 the job title was still "Junior developer" (B9). Without the exploit, pay stays at $390.
- **Interest:** everything else, about **98%** of the billion. At the end, interest alone paid **about $5M a day**.

The job-only run with raises finished on the **same day** as the hotel run (D1060). The exploited salary is worth as much as owning five hotels.

### How long can it take?

- **Fastest found:** about **13.3 years (1,060 days)**, with businesses or with the raise exploit.
- **Without exploiting raises:** about **16 years** with businesses.
- **No businesses and no raises:** about **24 years**, the same day job for 1,926 days.
- **Theoretical floor:** with the 5-business cap and 0.5% interest, the time is roughly `ln(1 + 1e9·0.005/income) / ln(1.005)` days. Even $20k a day of income still needs about 1,000 days. The ceiling comes from the interest rate, not from play.

### Verdict and suggestions

**Being a billionaire is possible, but not in a satisfying way.** The goal is mostly reached by waiting: a high-interest savings account does almost all the work, and anything you do in the game is a rounding error by year 10. The game's own `netWorth()` also ignores businesses entirely, so a business empire does not count towards your wealth.

To make $1B a real goal that you have to work for:

1. **Fix the interest rate.** 0.5% a day is about 49% a year. Use around 2–5% a year, or tiered rates that taper above $100k. Then savings protect wealth instead of creating it.
2. **Cap or rework raises.** Limit how often you can ask (once a quarter), cap pay at the job's band (say 1.5× base), and require a promotion to go beyond it.
3. **Value businesses properly.** Count them in `netWorth()` and value them on earnings (for example 300–600 days of average profit), not on scrap fit-out. Then founding and growing companies is how you get rich.
4. **Let businesses scale.** Raise the 5-company and level-3 caps, or add new growth paths: franchising and chains, more locations, a staff manager so a business runs without you, a market share that grows with reputation, and seasonal demand.
5. **Add investment paths with risk:** a stock market (Dwayne Enterprises, Cobalt, the Elbow Clan's fronts), property portfolios (more than one home; buy, renovate and sell), angel investing in NPC startups, crypto or "Get-Rich-Quick" schemes with real failure odds, and lotteries.
6. **Add wealth sinks and risks:** taxes (income and wealth), lifestyle costs that grow with net worth, audits for unexplained wealth (which connects to crime), market crashes, lawsuits, robbery, and Wraith attacks on rich people.
7. **Add billionaire content:** philanthropy, buying a newspaper, funding a hero team, a billionaire's skyline penthouse, and newspapers writing about your wealth.

---

## Bug list

Severity: **Critical** = save-breaking or game-breaking; **Major** = a clearly wrong outcome or exploit; **Minor** = text or polish.

| # | Sev | Bug | Where / how to reproduce |
|---|---|---|---|
| B1 | **Critical** | **Softlock: a medical emergency while held or in prison.** `admit()` sets `location=hospital` and `hospitalUntil>0` but leaves custody in place. Then the custody guard blocks `hospital:bedrest` and discharge, while the hospital guard blocks `sleep` and `wait`. Time can never advance, so the save is bricked. | `gameEngine.tsx:937` (`admit`), with the guards at `gameEngine.tsx:1206–1210`. Seed 7, D71: pneumonia while in prison (yard health −10). |
| B2 | Major | **Decisions are blocked by opening hours.** Accepting a raise or promotion, the government power offer, declining or accepting invitations, phone talks with family, and gifts all fail with "<Place> is closed right now" when you happen to stand in a closed place. These are phone or menu actions. | `gameEngine.tsx:1212` (the opening-hours guard only exempts mobilebank/call/patrol/path/law). Seen hundreds of times; see `docs/simulation-results/*.txt` and the bot diagnostics. |
| B3 | Major | **"Kidnapped and abandoned" blackout kills you and then says "you survived".** Blacking out from exhaustion during a shift skips several days. Illness keeps ticking during the skip, the character dies, and the message that follows is "You wake up days later… but you survived". | `gameEngine.tsx:992`. Seed 23, D661: blackout at work, then "Rowan Vale died…", then "…but you survived." |
| B4 | Major | **Messages keep coming after death.** For example "You sleep for 11.5 hours and wake up fully rested." appears after the death notice. | Seed 11, D1090. |
| B5 | Major | **Bills go into arrears while you hold millions in savings.** There is no automatic payment from savings, so a character with $11.6M in the bank racked up rent arrears and a credit hit. Household bills are also charged in full while you are in prison. | Seed 11, D1090; any prison stay. |
| B6 | Major | **Unlimited savings interest: 0.5% a day, compounded, no cap.** This makes every long game a billionaire game: $131M in 20 years for a character who spent 132 days in prison. | `gameEngine.tsx:804`. |
| B7 | Major | **The salary-raise exploit.** `raise:request` gives +8% with up to 80% odds, as often as weekly, with no cap or pay band. Pay went from $180 to $3.4M per shift. | `gameEngine.tsx:1336`. |
| B8 | Major | **`netWorth()` ignores businesses, gear and inventory.** Five profitable hotels add $0 to net worth, the legacy screen and any achievements that use it. | `legacy.tsx:75`. |
| B9 | Minor | Job titles don't follow pay. A "Junior developer" earning $2.8M per shift was never promoted, because raises replace promotions. | Seed 9, billionaire run. |
| B10 | Major | **Business management takes no time and works from anywhere**, including prison and (apart from creating a company) hospital. Every action is free and instant from the phone. | `Entrepreneur.tsx` / `applyBusinessAction`. Only company creation checks `dead` or hospital. |
| B11 | Major | **A business's sale value ignores its earnings.** A hotel earning $2.5k a day sells for about $20k (scrap fit-out plus stock plus cash). That is 8 days of profit. | `businessSystem.tsx:122` (`sellBreakdown`). |
| B12 | Major | **35 of 61 jobs can never be got:** no company lists a vacancy for them. Examples: doctor, surgeon, lawyer, police officer, teacher, chef, firefighter, CEO, accountant, nurse, actor, architect… | `companiesData.tsx` (COMPANY_VACANCIES). See `docs/simulation-results/career-and-crime-audit.txt`. |
| B13 | Major | **Qualifications that no course grants:** surgical_license, architecture_license, fire_academy, emergency_certification, and engineering_license (the course grants an engineering_diploma instead). In reverse, 7 course qualifications are required by no job. | `careerProgression.tsx` vs `jobsData.tsx`. Same audit file. |
| B14 | Major | **Skill requirements are ignored for entry-level jobs.** `jobLock` never checks skills for `entryLevel` jobs, so Rowan was hired as a developer with coding 0. Affects developer, journalist, bartender, construction, kitchen, IT technician, sales and legal assistant. | `jobsData.tsx:199`. |
| B15 | Major | **Unmasking is a fixed timer driven by fame.** With a persona, exposure = +fame/60 − 1.5 a day. At fame 100 you are unmasked about 600 days later whatever you do (stealth, the hoodie, lying, keeping a low profile). | `heroSystem.tsx:714`. All 3 seeds unmasked on days 636–643. |
| B16 | Major | **Contact suspicion can never grow while you wear a mask.** Suspicion gain is `fresh sightings × …`, and sightings only increase when you have **no** persona. So the texts, the confrontations and "they've put it together" never happen to masked heroes. | `heroSystem.tsx:714–738`, plus the `usePower(…, !h.persona)` call sites. Suspicion stayed at 0 in all runs. |
| B17 | Major | **Criminal life and hero persona are not connected.** Arrests add exposure only for Villain personas. Power Watch hides the real-name criminal record whenever a Hero persona exists. Thirty convictions had no effect on Nightjar. | `law.tsx:84`; `syncPlayerRecord` in heroStory.tsx. |
| B18 | Major | **No reaction to being unmasked.** `knows` stays empty and suspicion is skipped once you are exposed. Being unmasked as a criminal while being a top-ranked hero changes nothing (reputation +10 for a hero). | `heroSystem.tsx` (`tickIdentity`, the exposure block). |
| B19 | Major | **Sentences don't escalate.** The 30th conviction for kidnapping still gets 5 days. Employers rehire someone with 30 convictions immediately (23 jobs across the run). | Seed 7 log: identical sentences from D223 to D1596. |
| B20 | Major | **Fame and ranking come too easily.** A powerless level-1 hero reached rank #3 in 31 days, #2 in 36, and fame 100 within about 75 calls. | Seed 7. |
| B21 | Major | **The hero story stalls without a power.** The second beat (The Wraith) needs hero level ≥ 2, and hero XP effectively requires a power. Rowan had no power after 76 lab tours, so **only 1 story beat happened in 20 years** in every seed. | `heroStory.tsx:249`. |
| B22 | Major | **Crimes are listed at places that are closed for the crime's whole time window**, so they can never be done: *Steal a prototype* (R&D, night only), *Sabotage a substation* at the Tech Hub, and *Collect protection money* at the salon or pawnshop. `crimeBlock` never checks opening hours, so the Crime menu offers them anyway. | `crime.tsx:152` (`crimeBlock`). Full list in `career-and-crime-audit.txt`. |
| B23 | Minor | Many other crime and place combinations only work in narrow windows (for example muggings at the park only at 20:00–21:59, fraud or robbery at the bank only at 9–14) with no hint. | Same audit. |
| B24 | Minor | Text: **"Your a rattling cough and chest pain is getting worse"**. An undiagnosed symptom name that starts with "a" is placed after "Your". The same happens in the recovery notice. | `medical.tsx:531` and `medical.tsx:420`. |
| B25 | Minor | Text: **"you're a Infamous now"**: the wrong article before vowel-initial tier names. | `crime.tsx:289`. |
| B26 | Minor | The same two news items ("Sentinel joins the hunt for the Blackout Bandit" / "Blackout Bandit spotted heading for the Downtown power station") repeat in a loop: 43 times in 20 years, and the story never resolves. | Seed 7 log. |
| B27 | Minor | Many met NPCs share the same description: "a Sentinel superfan", "a college student", "a retired teacher"… | Seed logs. |
| B28 | Minor | There is no old age and no natural death. Characters age without limit, so a "full life" can never end on its own. | `gameEngine.tsx:768` (age only increments). |
| B29 | Minor | Illness is a constant drain. A disciplined bot needed 673 doctor visits in 20 years, and untreated pneumonia hospitalised the character about 26 days in 2 years. Exhaustion, dehydration, fever and stomach pain often stack at once. | Seed 7 counters. |
| B30 | Minor (design) | A **single** conviction blocks Power Watch registration forever, and a revoked licence can never be won back ("The board has no reinstatement process"). Combined with B17, the only lasting penalty for the double life is a licence that has no visible effect anyway. | `registration.tsx:156–161`. |
| B31 | Minor | The bot was arrested red-handed on its very first crime (identity theft) in an early run. That is plausible, but there is no tutorial or hint about the odds. | Early test run. |

(The harness also guards every action against: NaN or out-of-range stats, negative money, time running backwards, and a stuck clock. Apart from B1, none of these triggered in about 25,000 simulated days.)

---

## Features that feel incomplete or useless

- **The suspicion and confrontation system** (heroSystem): it is fully written, with texts, confrontations and lie/tell choices, but it **never fires for a masked hero** (B16). It only works for maskless powered people.
- **Being unmasked** is a single headline with no consequences (B18).
- **The story arc** depends on having a power. Powerless gear-based heroes, who are a supported "edge", see one beat in 20 years (B21).
- **Power origins** are almost unreachable: 0.5% per lab tour from the second visit, 3 aether studies per life with a 6% final chance, and the government offer appears only when you are desperate. In 20 years and 76 tours the bot never got a power.
- **Careers:** more than half the job catalogue is unreachable (B12). Seven courses grant qualifications that nothing uses (B13). The only real ladder is Cobalt Software, which tops out at a base of $390.
- **Housing** is one home at a time, and the only one you can buy is the $60k penthouse. There are no property investments.
- **Businesses** plateau at the end of year 1 (5 companies × level 3). After that, managing them means pressing "withdraw". Sale values make them worthless as assets (B11). They don't count towards net worth (B8).
- **The Power Watch licence**: losing it changes nothing visible. Nightjar kept answering the same calls with the same rewards.
- **Prison** is a 3–5 day break followed by an immediate rehire (B19). Escape, the yard and prison work exist, but a sentence is too short for them to matter.
- **Crime organisation:** Elbow Clan raids repeat endlessly (206 events) with no escalation or endgame. You cannot defeat the Clan or take over the city.
- **Money late in the game:** after about year 8, money is meaningless. There is nothing worth buying with $100M+.

---

## Things I wished I could do

**Being your own archnemesis**
- Have **two personas**, one Hero and one Villain, with separate fame, heat and rankings. Then fight your own villain persona on scanner calls by staging fights, sending your gang to "lose" to your hero, and so on.
- See scanner calls that involve **your own gang** ("The Quiet Hand is shaking down City Park"), and choose to bust your own crew or quietly let them go, with consequences.
- Have a **detective NPC** who builds a case linking your hero sightings to your crimes (sightings at crime scenes, timing alibis), and sloppy alibis that raise suspicion.
- Hand **your own gang members** to the police as the hero for fame, at the cost of the gang's loyalty.
- Have the press, friends and Power Watch **react** to being unmasked: fallout, interrogations, a trial, losing friends, fans who still stand by you, or a fall from grace into villainy.
- Turn the Hero persona into a Villain (a "heel turn"), not just the other way round.

**Making money**
- Stocks and an investment market, property portfolios, investing in friends' businesses, buying NPC companies and taking over rivals, franchises.
- A business manager or COO so the empire runs while you play other parts of the game.
- Money laundering through your own businesses, linking the hotels to the gang. Tax audits that can uncover it.
- Spending on things that matter: fund a hero team, buy the Daily Pulse, sponsor Power Watch, philanthropy that improves the city, a private gym or lab that boosts powers.

**Life**
- Old age, retirement, children and an heir (a legacy run), and a natural ending.
- Pay bills automatically from savings.
- Shorter-term goals and quests that pick up from where the story stalls.

---

## Appendix: how to reproduce

All scripts are in `sim/` and run headless with `vite-node`. A 20-year run takes about 15 seconds.

```bash
# Static audits (jobs, qualifications, impossible crimes)
npx vite-node sim/audit.ts
# Best business configuration according to the game's own formulas
npx vite-node sim/business-optimum.ts
# Simulation 1: hero and villain. Env vars: SEED (default 7), YEARS (default 20), SIM_OUT (output dir)
SEED=7 npx vite-node sim/sim1-hero-villain.ts
# Simulation 2: billionaire. Env vars: SEED (3), YEARS (40),
#   BUSINESS=0 for job-only, RAISES=0 to never ask for raises, and BTYPE/BCLASS/BDEAL for the business choice
SEED=3 npx vite-node sim/sim2-billionaire.ts
```

Each run writes `<label>.log` (every action and its message), `<label>.journal.md` (notable events) and `<label>.diagnostics.md` (failed actions, invariant violations, suspected bugs) to `SIM_OUT`. Runs are deterministic per seed, because `Math.random` is replaced with a seeded PRNG.

- `sim/harness.ts`: the `Sim` class. It wraps the engine, handles pop-ups (Wraith attacks, city events, workplace events, story beats, confrontations, raises, offers) and daily needs, hospital, custody, court and summons. It checks invariants after every action and has a watchdog for stuck time.
- `sim/routines.ts`: reusable player habits: job hunting, work, raises, training, patrols, Power Watch registration, choosing crimes, and running the gang.

**Caveats.** A bot is not a person:
- It picks reasonable rather than perfect choices.
- In Sim 1 it sleeps too little, which contributed to the two deaths.
- It took only one aether study session in 20 years, so the "no power" result understates what a power-focused player would get.
- Where a result depends on bot behaviour rather than the game, the report says so.
- The B1 softlock was worked around in the harness so that the runs could continue.
