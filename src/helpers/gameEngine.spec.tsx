import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { advanceTime, awardSkillXp, createSkills, hydrate, isLocationOpen, newGameState as createGame, performAction, skillXpToNext, totalHours, travelTo, generatePawnShopStock, DELIVERY_MEALS, RESTAURANT_MEALS, formatNumber, resignFromJob } from "./gameEngine";
import type { NewGameOptions } from "./gameEngine";
import type { Lore } from "./generateLore";

/** Tests use a prime-age character (no age modifiers) unless a test says otherwise. */
const newGameState = (name: string, lore: Lore, options: NewGameOptions = {}) => createGame(name, lore, { age: 28, ...options });

/** Puts the character in a Retail job without the (removed) tutorial placement. */
const hireRetail = (state: ReturnType<typeof createGame>["state"]) => hydrate({ ...state, job: "retail", employment: undefined });
import { TIERS } from "./generateLore";
import { getJobs, getInterviewQuestions, jobLock } from "./jobsData";
import { getVacanciesForJob } from "./companiesData";
import { addCondition, hydrateMedical, MEDICAL_CONFIG, remedyFailureChance, searchRemedy, tryRemedy } from "./medical";

describe("Phase 1 life simulation", () => {
  it("initializes all twelve persistent skills and safely migrates older saves", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    expect(Object.keys(start.skills).sort()).toEqual(["business", "charisma", "coding", "cooking", "creativity", "dancing", "discipline", "fighting", "fitness", "intelligence", "music", "technology"]);
    const legacy = { ...start, fitness: 8 } as any;
    delete legacy.skills;
    delete legacy.looks;
    expect(hydrate(legacy).skills).toEqual({ ...createSkills(), fitness: { level: 4, xp: 0 } });
    expect(hydrate({ ...legacy, gender: "Female" }).gender).toBe("Female");
    expect(hydrate(legacy).looks).toBe(50);
    expect(hydrate(legacy).saveVersion).toBe(12);
    expect(hydrate(legacy).businesses).toEqual([]);
    const damaged = hydrate({ ...legacy, money: Number.NaN, health: 140, energy: -20, skills: { coding: { level: 99, xp: -5 } } });
    expect(damaged.money).toBe(0);
    expect(damaged.health).toBe(100);
    expect(damaged.energy).toBe(0);
    expect(damaged.skills.coding).toEqual({ level: 6, xp: 0 });
  });

  it("stores only what the player chose to say, clamps age, and caps skills at level six", () => {
    const lore = generateLore("Test Civilian", { origin: "home", age: 30 });
    const start = newGameState("Test Civilian", lore, { gender: "Female", age: 99, origin: "home" }).state;
    expect(start.gender).toBe("Female");
    expect(start.age).toBe(37);
    expect(newGameState("Test Civilian", lore, { age: 3 }).state.age).toBe(18);
    expect(newGameState("Test Civilian", lore, {}).state.gender).toBe("");
    expect((start as any).talents).toBeUndefined();
    expect(start.skills.fitness.level).toBeLessThanOrEqual(6);
    const capped = awardSkillXp({ ...createSkills(), coding: { level: 6, xp: 0 } }, "coding", 999);
    expect(capped.skills.coding.level).toBe(6);
    expect(capped.levelsGained).toBe(0);
  });

  it("drops old starting traits from saves and gives older saves a stable birthday and age", () => {
    const start = newGameState("Old Save", generateLore("Old Save"), { age: 25 }).state;
    const legacy = { ...start, talents: ["music_lover"], saveVersion: 11, tutorialStage: "explore" } as any;
    delete legacy.birthday;
    delete legacy.age;
    const a = hydrate(legacy);
    const b = hydrate(legacy);
    expect((a as any).talents).toBeUndefined();
    expect(a.birthday).toEqual(b.birthday);
    expect(a.age).toBe(22);
    expect(a.tutorialStage).toBe("complete");
  });

  it("ages the character on their birthday and ticks over the Hyperton calendar", () => {
    const start = newGameState("Birthday Test", generateLore("Birthday Test"), { age: 20, birthday: { monthIndex: 0, dayOfMonth: 2 } }).state;
    expect(start.day).toBe(1);
    start.location = "home";
    start.hour = 23.5;
    advanceTime(start, 1, []);
    expect(start.day).toBe(2);
    expect(start.age).toBe(21);
  });

  it("lets Leadtool treat the first meal through the real restaurant and eating mechanics", () => {
    const start = newGameState("Tutorial Test", generateLore("Tutorial Test"), { age: 22, opening: "prologue" }).state;
    expect(start.tutorialStage).toBe("meal");
    expect(start.location).toBe("restaurant");
    const meal = RESTAURANT_MEALS[0];
    const before = start.money;
    const hungerBefore = start.hunger;
    const result = performAction(start, 0, `leadtool:treat:${meal.id}`).state;
    expect(result.tutorialStage).toBe("jobber");
    expect(result.money).toBe(before - Math.max(0, meal.price - 20));
    expect(result.hunger).toBeGreaterThanOrEqual(hungerBefore);
    expect(result.inventory.some((item) => item.id.startsWith(meal.id))).toBeFalse();
    const arrived = { ...result, location: "jobber" as const };
    expect(performAction(arrived, 0, "leadtool:advance").state.tutorialStage).toBe("home");
  });

  it("generates family and friends that fit each prologue background", () => {
    const newcomer = generateLore("Fresh Arrival", { origin: "new", age: 24 });
    expect(newcomer.startingFriends).toEqual([]);
    expect(newcomer.origin).toBe("new");
    const home = generateLore("Local Kid", { origin: "home", age: 24 });
    expect(home.livesElsewhere).toEqual([]);
    expect(home.startingFriends!.length).toBeGreaterThanOrEqual(1);
    const state = newGameState("Local Kid", home, { origin: "home", age: 24 }).state;
    expect(state.friends.length).toBe(home.startingFriends!.length);
    expect(Object.keys(state.relationshipScores).length).toBeGreaterThan(0);
    const names = [...home.siblings.map((s) => s.name), ...home.startingFriends!.map((f) => f.name)];
    expect(new Set(names).size).toBe(names.length);
  });

  it("generates varied pawn shop stock and preserves sold-item details for rotation", () => {
    const sold = [{ id: "pawn_guitar-used", emoji: "🎸", name: "Sold guitar", price: 95, desc: "Used", reusable: true, resaleValue: 45 }];
    const stock = generatePawnShopStock(8, sold);
    expect(stock.length).toBeGreaterThanOrEqual(5);
    expect(stock.some((item) => item.name === "Sold guitar")).toBeTrue();
    expect(stock.every((item) => item.price > 0)).toBeTrue();
  });

  it("uses gradual skill XP thresholds and awards levels without losing overflow", () => {
    const first = skillXpToNext(0);
    const second = skillXpToNext(1);
    expect(second).toBeGreaterThan(first);
    const result = awardSkillXp(createSkills(), "coding", first + 7);
    expect(result.levelsGained).toBe(1);
    expect(result.skills.coding.level).toBe(1);
    expect(result.skills.coding.xp).toBe(7);
  });

  it("implements every social interaction shown on the contact profile", () => {
    spyOn(Math, "random").and.returnValue(0);
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const parent = start.lore.parents[0];
    const key = `family:${parent.trim().toLocaleLowerCase()}`;
    start.relationshipScores[key] = 70;
    const insulted = performAction(start, 0, `social:insult:family:${parent}`).state;
    expect(insulted.relationshipScores[key]).toBeLessThan(70);
    const apologised = performAction(insulted, 0, `social:apologize:family:${parent}`).state;
    expect(apologised.relationshipScores[key]).toBeGreaterThan(insulted.relationshipScores[key]);
    const helped = performAction(apologised, 0, `social:askmoney:family:${parent}`).state;
    expect(helped.money).toBeGreaterThan(apologised.money);
    const repeated = performAction(helped, 0, `social:askmoney:family:${parent}`).state;
    expect(repeated.money).toBe(helped.money);
  });

  it("creates persistent workplace people, tracks completed shifts, and archives resignation", () => {
    const start = newGameState("Career Test", generateLore("Career Test")).state;
    const hired = hireRetail(start);
    expect(hired.employment?.title).toBe("Retail worker");
    expect(hired.employment?.boss.name).toBeTruthy();
    expect(hired.employment?.colleagues.length).toBe(3);
    const identities = hired.employment!.colleagues.map((person) => person.id);
    const shiftState = { ...hired, location: "downtown", hour: 9 };
    const worked = performAction(shiftState, 0, "work").state;
    expect(worked.employment?.shiftsCompleted).toBe(1);
    expect(worked.employment?.totalEarnings).toBeGreaterThan(0);
    expect(worked.employment?.experience).toBe(10);
    expect(worked.employment?.colleagues.map((person) => person.id)).toEqual(identities);
    const resigned = resignFromJob(worked);
    expect(resigned.job).toBe("");
    expect(resigned.employment).toBeNull();
    expect(resigned.employmentHistory.length).toBe(1);
    expect(resigned.employmentHistory[0].shiftsCompleted).toBe(1);
  });

  it("generates job-matched workplace events and resolves choices with persistent consequences", () => {
    const start = newGameState("Workplace Test", generateLore("Workplace Test")).state;
    const hired = hireRetail(start);
    const event = { id: "test-event", jobs: ["retail"], kind: "coworker" as const, severity: "everyday" as const, title: "A forgotten pen", description: "Mike needs a pen.", choices: [{ label: "Lend it", result: "Mike thanks you.", relationship: 5, workScore: 2 }] };
    const pending = { ...hired, pendingWorkplaceEvent: event };
    const resolved = performAction(pending, 0, "workevent:0").state;
    expect(resolved.pendingWorkplaceEvent).toBeNull();
    expect(resolved.employment?.workScore).toBe(hired.employment!.workScore + 2);
    expect(Object.values(resolved.relationshipScores).some(value => value === 55)).toBeTrue();
    const migrated = hydrate({ ...hired, pendingWorkplaceEvent: undefined });
    expect(migrated.pendingWorkplaceEvent).toBeNull();
  });

  it("can terminate employment after a serious workplace decision while preserving the record", () => {
    spyOn(Math, "random").and.returnValue(0);
    const start = newGameState("Workplace Test", generateLore("Workplace Test")).state;
    const hired = hireRetail(start);
    const event = { id: "serious-test", jobs: ["retail"], kind: "boss" as const, severity: "critical" as const, title: "Serious breach", description: "A serious mistake.", choices: [{ label: "Make the mistake", result: "Management intervenes.", warnings: 2, fireChance: 1 }] };
    const resolved = performAction({ ...hired, pendingWorkplaceEvent: event }, 0, "workevent:0").state;
    expect(resolved.job).toBe("");
    expect(resolved.employment).toBeNull();
    expect(resolved.employmentHistory.length).toBe(1);
    expect(resolved.employmentHistory[0].warnings).toBe(2);
  });

  it("migrates existing employed saves with a persistent workplace record", () => {
    const start = newGameState("Legacy Worker", generateLore("Legacy Worker")).state;
    const legacy = hydrate({ ...start, job: "retail", employment: undefined, employmentHistory: undefined });
    expect(legacy.employment?.jobId).toBe("retail");
    expect(legacy.employment?.boss.name).toBeTruthy();
    expect(legacy.employmentHistory).toEqual([]);
  });

  it("does not round sub-half-hour clock durations up", () => {
    const state = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const before = totalHours(state);
    advanceTime(state, 0.24, []);
    expect(totalHours(state)).toBe(before);
    advanceTime(state, 0.5, []);
    expect(totalHours(state)).toBe(before + 0.5);
  });

  it("registers once, generates client requests, completes work through the game clock and persists freelance progress", () => {
    spyOn(Math, "random").and.returnValue(0);
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const registered = performAction(start, 0, "freelance:register:pixelpilot:Technology").state;
    expect(registered.freelanceProfile?.username).toBe("pixelpilot");
    expect(registered.freelanceRequests.length).toBe(1);
    expect(registered.money).toBe(start.money);
    const request = registered.freelanceRequests[0];
    const accepted = performAction(registered, 0, `freelance:accept:${request.id}`).state;
    expect(accepted.activeFreelanceJobs.length).toBe(1);
    expect(accepted.freelanceRequests.length).toBe(0);
    const completed = performAction(accepted, 0, `freelance:complete:${request.id}`).state;
    expect(completed.activeFreelanceJobs.length).toBe(0);
    expect(completed.freelanceHistory.length).toBe(1);
    expect(completed.freelanceHistory[0].outcome).toBe("successful");
    expect(completed.money).toBe(registered.money + request.payment);
    expect(completed.freelanceProfile?.completedJobs).toBe(1);
    expect(completed.freelanceProfile?.totalEarnings).toBe(request.payment);
    expect(completed.hour).toBe((registered.hour + request.durationHours) % 24);
    const restored = hydrate(JSON.parse(JSON.stringify(completed)));
    expect(restored.freelanceProfile).toEqual(completed.freelanceProfile);
    expect(restored.freelanceHistory.length).toBe(1);
  });

  it("keeps freelance optional, prevents repeat registration and caps simultaneous client work at two jobs", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    expect(start.freelanceProfile).toBeNull();
    expect(start.activeFreelanceJobs).toEqual([]);
    const registered = performAction(start, 0, "freelance:register:maker:Creative").state;
    const duplicate = performAction(registered, 0, "freelance:register:another:Business");
    expect(duplicate.state.freelanceProfile?.username).toBe("maker");
    expect(duplicate.logs.join(" ")).toContain("already registered");
    const requests = [registered.freelanceRequests[0], { ...registered.freelanceRequests[0], id: "extra-request" }];
    const ready = { ...registered, freelanceRequests: requests };
    const one = performAction(ready, 0, `freelance:accept:${requests[0].id}`).state;
    const two = performAction(one, 0, `freelance:accept:${requests[1].id}`).state;
    const third = { ...two, freelanceRequests: [{ ...requests[0], id: "third-request" }] };
    const blocked = performAction(third, 0, "freelance:accept:third-request");
    expect(two.activeFreelanceJobs.length).toBe(2);
    expect(blocked.state.activeFreelanceJobs.length).toBe(2);
    expect(blocked.logs.join(" ")).toContain("up to two active");
  });

  it("refreshes freelance opportunities at most once per day without a constant notification stream", () => {
    spyOn(Math, "random").and.returnValue(0);
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const registered = performAction(start, 0, "freelance:register:dayworker:Technology").state;
    registered.freelanceRequests = [];
    const logs: string[] = [];
    advanceTime(registered, 16, logs);
    expect(registered.day).toBe(2);
    expect(registered.freelanceRequests.length).toBe(1);
    expect(logs.filter(x => x.includes("new client request")).length).toBe(1);
  });

  it("improves cooked meal effectiveness with cooking skill and awards cooking XP", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.groceries = 1;
    start.skills.cooking = { level: 3, xp: 0 };
    const result = performAction(start, 0, "cook");
    expect(result.state.hunger).toBe(Math.min(100, start.hunger + 41) - 2); // one hour of natural hunger drain
    expect(result.state.skills.cooking.xp).toBe(11);
    expect(result.state.hour).toBe(start.hour + 1);
  });

  it("awards music and dance XP through home practice and restricts fighting practice to the gym", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const music = performAction(start, 0, "practice:music");
    expect(music.state.skills.music.xp).toBe(12);
    expect(music.state.hour).toBe(start.hour + 2);
    const invalidFight = performAction(start, 0, "practice:fighting");
    expect(invalidFight.state.hour).toBe(start.hour);
    expect(invalidFight.state.skills.fighting.xp).toBe(0);
    expect(invalidFight.logs.join(" ")).toContain("Travel to the Gym");
  });

  it("opens and closes destinations according to their schedule", () => {
    expect(isLocationOpen("shop", 8)).toBeTrue();
    expect(isLocationOpen("shop", 23)).toBeFalse();
    expect(isLocationOpen("bank", 15)).toBeTrue();
    expect(isLocationOpen("bank", 16)).toBeFalse();
    expect(isLocationOpen("hospital", 3)).toBeTrue();
    expect(isLocationOpen("studio", 22)).toBeTrue();
    expect(isLocationOpen("studio", 23)).toBeFalse();
    expect(isLocationOpen("techhub", 20)).toBeTrue();
    expect(isLocationOpen("restaurant", 6)).toBeFalse();
  });

  it("supports paid skill lessons and meaningful venue-specific activities", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.location = "studio";
    start.hour = 10;
    start.money = 100;
    const lesson = performAction(start, 0, "lesson:music");
    expect(lesson.state.money).toBe(75);
    expect(lesson.state.skills.music.xp).toBe(18);
    expect(lesson.state.hour).toBe(start.hour + 2);

    const show = { ...lesson.state, skills: { ...lesson.state.skills, music: { level: 1, xp: 0 } } };
    const performance = performAction(show, 0, "perform:music");
    expect(performance.state.money).toBe(show.money + 50);
    expect(performance.state.skills.music.xp).toBe(8);

    const tech = { ...start, location: "techhub" };
    const project = performAction(tech, 0, "project");
    expect(project.state.skills.coding.xp).toBe(10);
    expect(project.state.money).toBe(tech.money + 20);
  });

  it("persists relationship scores and allows outcomes that can improve or worsen a bond", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.friends = [{ name: "Alex Doe", trait: "a bookworm", bond: 2, metAt: "City Park" }];
    const before = start.relationshipScores["friend:alex doe"] ?? 30;
    const interaction = performAction(start, 0, "social:compliment:friend:Alex Doe");
    const score = interaction.state.relationshipScores["friend:alex doe"];
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(interaction.logs.join(" ")).toContain("Relationship");
    expect(hydrate(interaction.state).relationshipScores["friend:alex doe"]).toBe(score);
    expect(before).toBe(30);
  });

  it("prevents daytime sleep without advancing the clock", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 12;
    const result = performAction(start, 0, "sleep");
    expect(result.state.hour).toBe(12);
    expect(result.logs.join(" ")).toContain("It's daytime");
  });

  it("uses time while travelling and updates hunger and energy", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const result = travelTo(start, "park").state;

    expect(result.hour).toBe(start.hour + 1);
    expect(result.hunger).toBe(start.hunger - 2);
    expect(result.energy).toBe(start.energy - 4); // 3 travel energy + 1 hour of natural drain
  });

  it("refuses travel when the destination will be closed on arrival", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 21;
    const result = travelTo(start, "park");
    expect(result.state.location).toBe("home");
    expect(result.state.hour).toBe(21);
    expect(result.state.energy).toBe(start.energy);
    expect(result.logs.join(" ")).toContain("closed at your expected arrival time");
  });

  it("lets the player unwind at home to recover happiness", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const result = performAction(start, 0, "relax").state;

    expect(result.happiness).toBe(Math.min(100, start.happiness + 8));
    expect(result.hour).toBe(start.hour + 2);
  });

  it("applies shared diminishing returns to unwind and YouTube, then resets them at midnight", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.happiness = 20;
    const first = performAction(start, 0, "relax").state;
    expect(first.happiness).toBe(28); // the two elapsed hours do not reduce happiness at healthy needs
    const second = performAction(first, 0, "youtube").state;
    expect(second.entertainmentUses).toBe(2);
    expect(second.happiness).toBeLessThan(first.happiness + 6);

    second.hour = 23;
    second.entertainmentUses = 3;
    advanceTime(second, 1, []);
    expect(second.day).toBe(2);
    expect(second.entertainmentUses).toBe(0);
  });

  it("lets a late-night sleep wake the player at 08:00 with full energy", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 21;
    start.energy = 30;
    const result = performAction(start, 0, "sleep").state;

    expect(result.day).toBe(2);
    expect(result.hour).toBe(8);
    expect(result.energy).toBe(100);
  });

  it("wakes at 08:00 when sleep begins before dawn", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 3;
    const result = performAction(start, 0, "sleep").state;
    expect(result.hour).toBe(8);
    expect(result.day).toBe(1);
    expect(result.energy).toBe(100);
    expect(result.hunger).toBe(start.hunger - 10); // five elapsed hours, no extra sleep hunger charge
  });

  it("takes one hour for a successful bank transaction and none for a failed one", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.location = "bank";
    start.hour = 10;
    start.money = 200;
    const success = performAction(start, 0, "bank:deposit:100");
    expect(success.state.hour).toBe(11);
    expect(success.state.money).toBe(100);
    expect(success.state.savings).toBe(100);
    const failed = performAction(start, 0, "bank:withdraw:500");
    expect(failed.state.hour).toBe(10);
    expect(failed.state.energy).toBe(start.energy);
  });

  it("applies hourly needs exactly once for every elapsed hour", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hunger = 80;
    start.energy = 80;
    const logs: string[] = [];
    advanceTime(start, 3, logs);
    expect(start.hunger).toBe(74);
    expect(start.energy).toBe(77);
    expect(start.hour).toBe(11);
  });

  it("crosses midnight once and resets daily activities once", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 23;
    start.dailyActivities = ["work", "gig"];
    const logs: string[] = [];
    advanceTime(start, 2, logs);
    expect(start.day).toBe(2);
    expect(start.hour).toBe(1);
    expect(start.dailyActivities).toEqual([]);
    expect(logs.filter((line) => line.includes("Veyra, 2 Firstlight, Year 1 begins")).length).toBe(1);
  });

  it("processes weekly allowance once, on the first day of a five-day week", () => {
    const lore = generateLore("Test Civilian");
    const tierIndex = TIERS.findIndex((tier) => tier.weeklyAllowance > 0);
    if (tierIndex < 0) return;
    lore.tierIndex = tierIndex;
    const start = newGameState("Test Civilian", lore).state;
    start.money = 100000;
    start.hour = 23;
    start.day = 10;
    const allowance = TIERS[tierIndex].weeklyAllowance;
    const logs: string[] = [];
    advanceTime(start, 1, logs);
    expect(logs.filter((line) => line.includes("weekly allowance")).length).toBe(1);
    expect(start.money).toBe(100000 - TIERS[tierIndex].livingCost + allowance);
  });

  it("does not advance time or charge costs for a failed action", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.money = 0;
    const result = performAction(start, 0, "buy:icecream");
    expect(totalHours(result.state)).toBe(totalHours(start));
    expect(result.state.energy).toBe(start.energy);
    expect(result.state.money).toBe(start.money);
    expect(result.logs.join(" ")).toContain("only buy that");
  });

  it("hydrates older saves without discarding existing inventory, contacts, or finances", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const legacy = { ...start, savings: 123, money: 456, inventory: [{ id: "watch", name: "Watch", emoji: "⌚", desc: "Keepsake" }], friends: [{ name: "Alex Doe", trait: "a bookworm", bond: 2, metAt: "Park" }] } as any;
    delete legacy.dailyActivities;
    delete legacy.hospitalUntil;
    const loaded = hydrate(legacy);
    expect(loaded.dailyActivities).toEqual([]);
    expect(loaded.hospitalUntil).toBe(0);
    expect(loaded.inventory[0].id).toBe("watch");
    expect(loaded.friends[0].name).toBe("Alex Doe");
    expect(loaded.money).toBe(456);
    expect(loaded.savings).toBe(123);
  });

  it("completes a freelance assignment across midnight and prevents paying twice", () => {
    spyOn(Math, "random").and.returnValue(0);
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 23;
    const registered = performAction(start, 0, "freelance:register:nightowl:Technology").state;
    const request = registered.freelanceRequests[0];
    const accepted = performAction(registered, 0, `freelance:accept:${request.id}`).state;
    const result = performAction(accepted, 0, `freelance:complete:${request.id}`);
    expect(result.state.day).toBe(2);
    expect(result.state.hour).toBe((23 + request.durationHours) % 24);
    expect(result.state.freelanceHistory.length).toBe(1);
    const again = performAction(result.state, 0, `freelance:complete:${request.id}`);
    expect(again.state.money).toBe(result.state.money);
    expect(again.state.freelanceHistory.length).toBe(1);
  });

  it("finishes a two-hour coding session correctly across midnight", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hour = 23;
    const result = performAction(start, 0, "learncoding");
    expect(result.state.day).toBe(2);
    expect(result.state.hour).toBe(1);
    expect(result.state.xp).toBe(start.xp + 8);
    expect(result.state.hunger).toBe(start.hunger - 4);
    expect(result.state.energy).toBe(start.energy - 5); // 3 action energy + 2 hourly drain
  });

  it("allows a zero-energy player at home to recover by resting", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.energy = 0;
    const result = performAction(start, 0, "rest");
    expect(result.state.energy).toBeGreaterThanOrEqual(32);
    expect(result.state.hour).toBeGreaterThanOrEqual(start.hour + 4);
    expect(result.state.notices.some((notice) => notice.kind === "passout")).toBeTrue();
  });

  it("makes critical hunger affect health", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.hunger = 11;
    const action = performAction(start, 0, "news");
    const result = action.state;

    expect(result.hunger).toBe(9);
    expect(result.health).toBe(start.health - 1);
  });

  it("lets an admitted patient bed-rest at zero energy and recover", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.location = "hospital";
    start.hospitalUntil = 100;
    start.energy = 0;
    const result = performAction(start, 0, "hospital:bedrest").state;

    expect(result.energy).toBeGreaterThan(0);
    expect(result.hour).toBe(start.hour + 3);
    expect(result.location).toBe("hospital");
  });

  it("faints in place when energy hits zero away from home", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.location = "park";
    start.energy = 1;
    const action = performAction(start, 0, "news");
    const result = action.state;

    expect(result.location).toBe("park");
    expect(result.energy).toBeGreaterThanOrEqual(32);
    expect(result.energy).toBeLessThanOrEqual(45);
    expect(result.hour).toBeGreaterThanOrEqual(13);
    expect(result.hour).toBeLessThanOrEqual(17);
    expect(action.logs.join(" ")).toContain("does not provide transport home");
    expect(result.notices.some((notice) => notice.kind === "passout")).toBeTrue();
  });

  it("also handles zero energy at home and recovers an already-stranded save", () => {
    const atHome = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    atHome.energy = 1;
    const homeResult = performAction(atHome, 0, "news").state;
    expect(homeResult.location).toBe("home");
    expect(homeResult.notices.some((notice) => notice.kind === "passout")).toBeTrue();

    const stranded = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    stranded.location = "gym";
    stranded.energy = 0;
    expect(travelTo(stranded, "shop").state.location).toBe("gym");
  });

  it("sells ice cream at the park once, with the right effects", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    start.location = "park";
    start.money = 50;
    start.happiness = 50;
    start.hunger = 50;
    const result = performAction(start, 0, "buy:icecream");

    expect(result.state.money).toBe(45);
    expect(result.state.happiness).toBe(62);
    expect(result.state.hunger).toBe(58); // purchases are instant; only the ice-cream effect applies
    expect(result.state.energy).toBe(start.energy); // buying and eating cost no energy; purchase has no elapsed-time drain
    expect(result.logs.join(" ")).not.toContain("Course");
  });

  it("limits work to one successful shift per in-game day", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const hired = hireRetail(start);
    hired.location = "downtown";
    hired.hour = 9;
    hired.energy = 100;
    const first = performAction(hired, 0, "work");
    expect(first.state.money).toBe(hired.money + 85);
    expect(first.state.dailyActivities).toContain("work");
    const second = performAction(first.state, 0, "work");
    expect(second.state.money).toBe(first.state.money);
    expect(second.logs.join(" ")).toContain("already done this activity today");
  });

  it("keeps freelancing out of traditional recruitment and persists purchased keepsakes", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const blocked = performAction(start, 0, "career:freelance");
    expect(blocked.state.job).toBe("");
    expect(getVacanciesForJob("freelance").length).toBe(0);
    start.location = "downtown";
    start.money = 500;
    const bought = performAction(start, 0, "buy:watch");
    expect(bought.state.inventory.some((item) => item.id === "watch")).toBeTrue();
  });

  it("does not let a family-sector connection bypass fitness, reputation, or wealth requirements", () => {
    const lore = generateLore("Test Civilian");
    lore.sectors = ["garage", "media", "finance", "research"];
    lore.tierIndex = 0;
    const jobs = getJobs(lore);
    const mechanic = jobs.find((job) => job.id === "mechanic")!;
    const journalist = jobs.find((job) => job.id === "journalist")!;
    const teller = jobs.find((job) => job.id === "teller")!;
    const lab = jobs.find((job) => job.id === "lab")!;

    expect(jobLock(mechanic, { lore, reputation: 0, fitness: 0 })).toContain("fitness 2");
    expect(jobLock(journalist, { lore, reputation: 0, fitness: 0 })).toContain("reputation 4");
    expect(jobLock(teller, { lore, reputation: 100, fitness: 100 })).toContain("Working Class background");
    expect(jobLock(lab, { lore, reputation: 100, fitness: 100 })).toContain("Middle Class background");
    expect(jobLock(mechanic, { lore, reputation: 0, fitness: 2 })).toBeNull();
  });

  it("assigns a family-business job to a sector-appropriate workplace", () => {
    const lore = generateLore("Test Civilian");
    lore.ownedBusiness = { name: "Ace Auto Repair", sector: "garage" };
    const familyJob = getJobs(lore).find((job) => job.id === "family")!;
    expect(familyJob.place).toBe("downtown");
    expect(familyJob.workplace).toBe("Ace Auto Repair");
  });
});

describe("Recruitment marketplace rules", () => {
  it("no longer hands out a tutorial job: Jobber's Office never hires directly", () => {
    const state=newGameState("Tutorial Applicant",generateLore("Tutorial Applicant"),{opening:"prologue"}).state;
    state.location="jobber";
    const result=performAction(state,0,"jobber:retail");
    expect(result.state.job).toBe("");
    expect(result.state.employment).toBeNull();
  });

  it("blocks the legacy direct-hire action outside the Leadtool tutorial", () => {
    const state=newGameState("Applicant",generateLore("Applicant")).state;
    state.location="jobber";
    const blocked=performAction(state,0,"jobber:firstjob");
    expect(blocked.state.job).toBe("");
    expect(blocked.logs.join(" ")).toContain("no longer hires directly");
  });

  it("blocks job changes until three full days have passed", () => {
    const state=newGameState("Applicant",generateLore("Applicant")).state;
    const hired=hireRetail(state);
    hired.location="jobber";
    const early=performAction(hired,0,"jobber:apply:metro-courier:v-metro-delivery");
    expect(early.state.jobInterview).toBeNull();
    expect(early.logs.join(" ")).toContain("at least three days");
    const eligible={...hired,day:hired.day+3,location:"jobber"};
    const ready=performAction(eligible,0,"jobber:apply:metro-courier:v-metro-delivery");
    expect(ready.state.jobInterview?.companyId).toBe("metro-courier");
  });

  it("allows two distinct roles at one company but never repeats the same company-role pair", () => {
    const lore=generateLore("Applicant"); lore.tierIndex=6; lore.sectors=["tech","research","finance"];
    const state=newGameState("Applicant",lore).state;
    state.location="jobber";
    for(const key of Object.keys(state.skills) as (keyof typeof state.skills)[]) state.skills[key].level=6;
    state.job="retail"; state.employment={jobId:"retail",experience:10,startedDay:0} as any; state.day=4;
    let first=performAction(state,0,"jobber:apply:dwayne-enterprises:v-dwayne-dev").state;
    expect(first.jobInterview?.jobId).toBe("developer");
    for(const q of getInterviewQuestions("Technology")) first=performAction(first,0,`jobber:answer:${q.answer}`).state;
    first=performAction(first,0,"jobber:decline").state;
    const duplicate=performAction(first,0,"jobber:apply:dwayne-enterprises:v-dwayne-dev");
    expect(duplicate.state.jobInterview).toBeNull();
    const second=performAction(first,0,"jobber:apply:dwayne-enterprises:v-dwayne-analyst");
    expect(second.state.jobInterview?.jobId).toBe("data_analyst");
  });

  it("sends a failed applicant a parent-owned business offer they can accept", () => {
    const lore=generateLore("Applicant"); lore.ownedBusiness={name:"Rivera's Diner",sector:"food"}; lore.sectors=["food"];
    let state=newGameState("Applicant",lore).state; state.location="jobber";
    state=performAction(state,0,"jobber:apply:harbor-diner:v-harbor-barista").state;
    for(const q of getInterviewQuestions("Hospitality & Retail")) state=performAction(state,0,`jobber:answer:${q.answer===0?1:0}`).state;
    expect(state.jobInterview).toBeNull();
    expect(state.parentJobOffer?.companyId).toBe("rivera-diner");
    const accepted=performAction(state,0,"parentjob:accept").state;
    expect(accepted.job).toBeTruthy();
    expect(accepted.employment?.companyId).toBe("rivera-diner");
    expect(accepted.parentJobOffer).toBeNull();
  });

  it("limits a character to five completed interviews per day across different companies", () => {
    let state=newGameState("Applicant",generateLore("Applicant")).state;
    state.location="jobber";
    const targets=[
      ["harbor-diner","v-harbor-barista"],
      ["elmwood-hardware","v-elmwood-retail"],
      ["metro-courier","v-metro-delivery"],
      ["northline-shipping","v-northline-delivery"],
      ["dockside-cargo","v-dockside-delivery"],
    ];
    for(const [companyId,vacancyId] of targets){
      state=performAction(state,0,`jobber:apply:${companyId}:${vacancyId}`).state;
      expect(state.jobInterview).toBeTruthy();
      const role=getJobs(state.lore).find(j=>j.id===state.jobInterview!.jobId)!;
      for(const q of getInterviewQuestions(role.industry)){
        const wrong=q.answer===0?1:0;
        state=performAction(state,0,`jobber:answer:${wrong}`).state;
      }
      expect(state.recruitmentAttempts.filter(x=>x.day===state.day).length).toBeGreaterThan(0);
    }
    const sixth=performAction(state,0,"jobber:apply:aurelia-hotels:v-aurelia-hospitality");
    expect(sixth.state.jobInterview).toBeNull();
    expect(sixth.logs.join(" ")).toContain("limit of five interviews");
  });
});

describe("Needs balance and recovery", () => {
  const fresh = () => {
    const lore = generateLore("Test Civilian");
    lore.tierIndex = 2; // Working Class: $25 household costs, no allowance
    return newGameState("Test Civilian", lore).state;
  };

  it("makes rest a small top-up and sleep the real recovery", () => {
    let rested = fresh();
    rested.energy = 20;
    rested.health = 50;
    for (let i = 0; i < 3; i++) rested = performAction(rested, 0, "rest").state;
    expect(rested.energy).toBe(20 + 3 * 13); // +15 per rest, minus two hours of drain
    expect(rested.health).toBeGreaterThanOrEqual(56);
    expect(rested.hunger).toBe(85 - 12);

    const night = fresh();
    night.hour = 21;
    night.energy = 20;
    night.health = 50;
    const slept = performAction(night, 0, "sleep").state;
    expect(slept.day).toBe(2);
    expect(slept.hour).toBe(8);
    expect(slept.energy).toBe(100);
    expect(slept.health).toBe(50 + 2 * 11);
  });

  it("only partly restores a short night of sleep", () => {
    spyOn(Math, "random").and.returnValue(0.5); // deterministic night (no random illness roll)
    const start = fresh();
    start.hour = 3;
    start.energy = 10;
    start.health = 50;
    const result = performAction(start, 0, "sleep").state;
    expect(result.hour).toBe(8);
    expect(result.energy).toBe(10 - 5 + 15 * 5);
    expect(result.health).toBe(50 + 2 * 5);
  });

  it("only rests at the apartment", () => {
    const start = fresh();
    start.location = "park";
    start.energy = 50;
    const result = performAction(start, 0, "rest");
    expect(result.state.energy).toBe(50);
    expect(result.state.hour).toBe(start.hour);
  });

  it("cooking feeds the player without handing back free energy", () => {
    const start = fresh();
    start.groceries = 1;
    start.hunger = 50;
    start.energy = 50;
    start.health = 50;
    const result = performAction(start, 0, "cook").state;
    expect(result.groceries).toBe(0);
    expect(result.hunger).toBe(50 + 35 - 2);
    expect(result.energy).toBe(50 - 1 - 1); // 1 action energy + 1 hour of drain
    expect(result.health).toBe(53);
  });

  it("applies food purchases exactly once", () => {
    const meal = fresh();
    meal.location = "shop";
    meal.hunger = 40;
    meal.money = 100;
    const ate = performAction(meal, 0, "buy:ready").state;
    expect(ate.money).toBe(80);
    expect(ate.hunger).toBe(40 + 40); // purchase is instant; food effect applies once
    expect(ate.energy).toBe(100); // eating costs no energy
    expect(ate.inventory.length).toBe(0);
    expect(ate.groceries).toBe(0);

    const bag = fresh();
    bag.location = "shop";
    bag.hunger = 40;
    bag.money = 100;
    const stocked = performAction(bag, 0, "buy:groceries").state;
    expect(stocked.money).toBe(70);
    expect(stocked.groceries).toBe(3);
    expect(stocked.hunger).toBe(40); // instant purchase; groceries are stored, not eaten
  });

  it("applies medicine purchases exactly once", () => {
    const start = fresh();
    start.location = "hospital";
    start.health = 40;
    start.money = 100;
    const medicine = performAction(start, 0, "buy:prescription").state;
    expect(medicine.money).toBe(45);
    expect(medicine.health).toBe(75);
    expect(medicine.inventory.length).toBe(0);

    const pills = performAction(start, 0, "buy:painkillers").state;
    expect(pills.money).toBe(82);
    expect(pills.health).toBe(52);
  });

  it("charges household costs in part when the player cannot cover the full bill", () => {
    const lore = generateLore("Test Civilian");
    lore.tierIndex = 0; // $20 a day
    const poor = newGameState("Test Civilian", lore).state;
    poor.hour = 23;
    poor.money = 15;
    const logs: string[] = [];
    advanceTime(poor, 1, logs);
    expect(poor.money).toBe(0);
    expect(logs.join(" ")).toContain("paid $15 of $20");

    const ok = fresh();
    ok.hour = 23;
    ok.money = 100;
    advanceTime(ok, 1, []);
    expect(ok.money).toBe(75);
  });

  it("records rent arrears only for rented housing and applies late fees every third missed day", () => {
    const lore = generateLore("Test Civilian");
    lore.tierIndex = 0;
    const poor = newGameState("Test Civilian", lore).state;
    poor.money = 0;
    poor.hour = 23;
    for (let i = 0; i < 3; i++) { poor.hour = 23; advanceTime(poor, 1, []); }
    expect(poor.rentArrears).toBeGreaterThan(60);
    const owned = newGameState("Test Civilian", lore).state;
    owned.housing = { kind: "owned", name: "Owned home" };
    owned.money = 0;
    owned.hour = 23;
    advanceTime(owned, 1, []);
    expect(owned.rentArrears).toBe(0);
  });

  it("charges hospital treatment and hourly care once, tracking unpaid medical debt", () => {
    const patient = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    patient.hunger = 0;
    patient.health = 11;
    patient.money = 0;
    const admitted = performAction(patient, 0, "news").state;
    expect(admitted.location).toBe("hospital");
    expect(admitted.medicalDebt).toBeGreaterThan(0);
    const debtBefore = admitted.medicalDebt;
    advanceTime(admitted, 2, []);
    expect(admitted.medicalDebt).toBe(debtBefore + 10);
    const debtAtEnd = admitted.medicalDebt;
    advanceTime(admitted, 1, []);
    if (totalHours(admitted) > admitted.hospitalUntil) expect(admitted.medicalDebt).toBe(debtAtEnd);
  });

  it("keeps loan, rent, and medical repayments separate and allows partial payments", () => {
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    s.location = "bank";
    s.hour = 10;
    s.money = 250;
    s.loan = 500;
    s.rentArrears = 150;
    s.medicalDebt = 75;
    const rent = performAction(s, 0, "bank:rent:100").state;
    expect(rent.rentArrears).toBe(50);
    expect(rent.loan).toBe(500);
    expect(rent.medicalDebt).toBe(75);
    const medical = performAction(rent, 0, "bank:medical:all").state;
    expect(medical.medicalDebt).toBe(0);
    expect(medical.loan).toBe(500);
    expect(medical.rentArrears).toBe(50);
  });

  it("supports half-hour clock steps and rolls 23:30 into the next day exactly once", () => {
    const s = fresh();
    s.hour = 23.5;
    s.hunger = 80;
    s.energy = 80;
    advanceTime(s, 0.5, []);
    expect(s.day).toBe(2);
    expect(s.hour).toBe(0);
    expect(s.hunger).toBe(79);
    expect(s.energy).toBe(79.5);
    expect(s.dailyActivities).toEqual([]);
  });

  it("preserves fractional clock and pending delivery through save hydration without duplicating food", () => {
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    s.hour = 10.5;
    s.pendingDelivery = { item: { ...DELIVERY_MEALS[0] }, dueAt: totalHours(s) + 1 };
    const loaded = hydrate(JSON.parse(JSON.stringify(s)));
    expect(loaded.hour).toBe(10.5);
    expect(loaded.pendingDelivery?.dueAt).toBe(s.pendingDelivery?.dueAt);
    advanceTime(loaded, 0.5, []);
    expect(loaded.inventory.length).toBe(0);
    advanceTime(loaded, 0.5, []);
    expect(loaded.inventory.length).toBe(1);
    expect(loaded.pendingDelivery).toBeNull();
    expect(formatNumber(12)).toBe("12");
    expect(formatNumber(12.26)).toBe("12.3");
  });

  it("completes Leadtool's first-day tour using real mechanics and leaves the player unemployed and free", () => {
    const start = newGameState("Test Civilian", generateLore("Test Civilian"), { opening: "prologue" }).state;
    expect(start.job).toBe("");
    const cheap = RESTAURANT_MEALS.find((m) => m.price <= 20)!;
    const fed = performAction(start, 0, `leadtool:treat:${cheap.id}`).state;
    expect(fed.money).toBe(start.money);
    expect(fed.hunger).toBeGreaterThan(start.hunger);
    expect(fed.tutorialStage).toBe("jobber");
    const wrongPlace = performAction(fed, 0, "leadtool:advance");
    expect(wrongPlace.state.tutorialStage).toBe("jobber");
    const atJobber = performAction({ ...fed, location: "jobber" }, 0, "leadtool:advance").state;
    expect(atJobber.tutorialStage).toBe("home");
    const atHome = performAction({ ...atJobber, location: "home" }, 0, "leadtool:advance").state;
    expect(atHome.tutorialStage).toBe("complete");
    expect(atHome.job).toBe("");
    expect(performAction(start, 0, "leadtool:skip").state.tutorialStage).toBe("complete");
  });

  it("integrates restaurant meals and food delivery with one inventory/eating system", () => {
    const restaurant = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    restaurant.location = "restaurant";
    restaurant.money = 100;
    const restaurantMeal = RESTAURANT_MEALS.find((meal) => meal.id === "delivery_rice")!;
    const deliveryMeal = DELIVERY_MEALS.find((meal) => meal.id === "delivery_rice")!;
    expect(restaurantMeal.price).toBeLessThan(deliveryMeal.price + 8);
    const bought = performAction(restaurant, 0, `restaurant:${restaurantMeal.id}`).state;
    expect(bought.money).toBe(100 - restaurantMeal.price);
    expect(bought.inventory.length).toBe(1);
    const eaten = performAction(bought, 0, `item:use:${bought.inventory[0].id}`).state;
    expect(eaten.hunger).toBeGreaterThan(bought.hunger);
    expect(eaten.inventory.length).toBe(0);

    const delivery = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    delivery.money = 100;
    const order = performAction(delivery, 0, "delivery:order:delivery_rice").state;
    expect(order.money).toBe(100 - deliveryMeal.price - 8);
    expect(order.pendingDelivery).not.toBeNull();
    expect(order.inventory.length).toBe(0);
    advanceTime(order, 1, []);
    expect(order.pendingDelivery).toBeNull();
    expect(order.inventory.length).toBe(1);
    const deliveredFood = performAction(order, 0, `item:use:${order.inventory[0].id}`).state;
    expect(deliveredFood.inventory.length).toBe(0);
    expect(deliveredFood.hunger).toBeGreaterThan(order.hunger);
  });

  it("persists condition state safely and prevents duplicate illnesses", () => {
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const logs: string[] = [];
    expect(addCondition(s, "fever", 0, logs)).toBeTrue();
    expect(addCondition(s, "fever", 1, logs)).toBeFalse();
    expect(s.conditions.length).toBe(1);
    const oldSave = hydrateMedical({});
    expect(oldSave.conditions).toEqual([]);
    expect(oldSave.exposure).toEqual({ hunger: 0, mood: 0, fatigue: 0 });
    expect(hydrate({ ...s, conditions: [{ id: "fever", severity: 1 }, { id: "fever", severity: 2 }] }).conditions.length).toBe(1);
  });

  it("limits online remedies, makes outcomes condition-specific, and never promises a false cure", () => {
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    const logs: string[] = [];
    addCondition(s, "fever", 0, logs);
    const offered = searchRemedy(s, "fever");
    expect(offered.ok).toBeTrue();
    const c = s.conditions.find((x) => x.id === "fever")!;
    expect(c.offeredRemedy).toBeTruthy();
    const outcome = tryRemedy(s, "fever", logs, 0.99);
    expect(outcome.ok).toBeTrue();
    expect(outcome.outcome).toBe("terrible");
    expect(s.conditions.some((x) => x.id === "fever")).toBeTrue();
    expect(searchRemedy(s, "fever").ok).toBeFalse(); // cooldown and used advice prevent rerolls
    expect(remedyFailureChance("fever", 0)).toBeGreaterThanOrEqual(0.45);
    expect(remedyFailureChance("pneumonia", 2)).toBeGreaterThan(remedyFailureChance("fever", 0));
    expect(MEDICAL_CONFIG.passOut.kidnapChanceAway).toBeLessThan(0.02);
  });

  it("develops hunger and mood conditions only after prolonged exposure", () => {
    spyOn(Math, "random").and.returnValue(0);
    const hungry = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    hungry.hunger = 0;
    advanceTime(hungry, 14, []);
    expect(hungry.conditions.some((c) => c.id === "stomach_ulcer")).toBeTrue();

    const lowMood = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    lowMood.happiness = 0;
    lowMood.exposure.mood = MEDICAL_CONFIG.exposure.moodStart;
    advanceTime(lowMood, 1, []);
    expect(lowMood.conditions.some((c) => c.id === "depression")).toBeTrue();
  });

  it("charges for diagnosis and starts condition-specific treatment only once", () => {
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    s.location = "hospital";
    s.money = 500;
    addCondition(s, "fever", 0, []);
    const diagnosed = performAction(s, 0, "hospital:checkup");
    expect(diagnosed.state.money).toBe(380);
    expect(diagnosed.state.conditions.find((c) => c.id === "fever")?.diagnosed).toBeTrue();
    expect(diagnosed.state.notices.some((n) => n.kind === "report")).toBeTrue();
    const beforeTreatment = diagnosed.state.money;
    const treated = performAction(diagnosed.state, 0, "hospital:treat:fever");
    expect(treated.state.money).toBe(beforeTreatment - 50);
    expect(treated.state.conditions.find((c) => c.id === "fever")?.treatedUntil).toBeGreaterThan(totalHours(treated.state));
    const duplicate = performAction(treated.state, 0, "hospital:treat:fever");
    expect(duplicate.state.money).toBe(treated.state.money);
  });

  it("handles the rare kidnapping outcome without corrupting the save", () => {
    spyOn(Math, "random").and.returnValue(0);
    const s = newGameState("Test Civilian", generateLore("Test Civilian")).state;
    s.location = "park";
    s.energy = 1;
    s.money = 500;
    const result = performAction(s, 0, "news").state;
    expect(result.location).toBe("downtown");
    expect(result.day).toBeGreaterThanOrEqual(3);
    expect(result.energy).toBe(12);
    expect(result.health).toBeGreaterThanOrEqual(15);
    expect(result.money).toBeLessThan(500);
    expect(result.hospitalUntil).toBe(0);
    expect(result.notices.some((notice) => notice.kind === "kidnap")).toBeTrue();
    expect(hydrate(result).conditions.every((condition) => !!condition.id)).toBeTrue();
  });

  it("warns once as hunger, energy and health fall into danger", () => {
    const start = fresh();
    start.hunger = 11;
    start.energy = 11;
    start.health = 26;
    const logs: string[] = [];
    advanceTime(start, 1, logs);
    expect(logs.join(" ")).toContain("starving");
    expect(logs.join(" ")).toContain("exhausted");
    expect(logs.join(" ")).toContain("health is critical");

    const again: string[] = [];
    advanceTime(start, 1, again);
    expect(again.length).toBe(0);
  });

  it("lets an exhausted player away from home still stagger back, but not leave home", () => {
    const away = fresh();
    away.location = "gym";
    away.energy = 1;
    const home = travelTo(away, "home");
    expect(home.state.location).toBe("home");
    expect(home.logs.join(" ")).not.toContain("too exhausted");

    const stuck = fresh();
    stuck.energy = 1;
    const refused = travelTo(stuck, "shop");
    expect(refused.state.location).toBe("home");
    expect(refused.logs.join(" ")).toContain("too exhausted");
  });

  it("feeds and heals an admitted patient, then refuses extra bed rest once recovered", () => {
    const start = fresh();
    start.location = "hospital";
    start.hospitalUntil = totalHours(start) + 30;
    start.hunger = 50;
    start.energy = 0;
    start.health = 30;
    const rested = performAction(start, 0, "hospital:bedrest").state;
    expect(rested.hunger).toBe(50 + 12 - 6);
    expect(rested.energy).toBe(20 - 3);
    expect(rested.health).toBe(40);
    expect(rested.hour).toBe(start.hour + 3);

    const cleared = fresh();
    cleared.location = "hospital";
    cleared.hospitalUntil = totalHours(cleared);
    const refused = performAction(cleared, 0, "hospital:bedrest");
    expect(refused.state.hour).toBe(cleared.hour);
    expect(refused.logs.join(" ")).toContain("recovered");

    const visitor = fresh();
    visitor.location = "hospital";
    const turnedAway = performAction(visitor, 0, "hospital:bedrest");
    expect(turnedAway.state.hour).toBe(visitor.hour);
    expect(turnedAway.logs.join(" ")).toContain("admitted patients");
  });

  it("holds a patient until the stay is over, then lets them discharge", () => {
    let patient = fresh();
    patient.location = "hospital";
    patient.hospitalUntil = totalHours(patient) + 6;
    expect(performAction(patient, 0, "hospital:discharge").state.hospitalUntil).toBeGreaterThan(0);
    patient = performAction(patient, 0, "hospital:bedrest").state;
    patient = performAction(patient, 0, "hospital:bedrest").state;
    const out = performAction(patient, 0, "hospital:discharge").state;
    expect(out.hospitalUntil).toBe(0);
    expect(out.location).toBe("hospital");
  });

  it("recovers a collapsed, starving player from a hospital stay with a single bill", () => {
    let s = fresh();
    s.hunger = 0;
    s.health = 11;
    s.money = 500;
    s = performAction(s, 0, "news").state;
    expect(s.location).toBe("hospital");
    expect(s.hospitalUntil).toBeGreaterThan(0);
    const hospitalHours = s.hospitalUntil - totalHours(s);

    for (let i = 0; i < 20 && totalHours(s) < s.hospitalUntil; i++) s = performAction(s, 0, "hospital:bedrest").state;
    s = performAction(s, 0, "hospital:discharge").state;

    expect(s.hospitalUntil).toBe(0);
    expect(s.hunger).toBeGreaterThan(10);
    expect(s.health).toBeGreaterThan(50);
    expect(s.energy).toBeGreaterThanOrEqual(80);
    expect(s.money).toBe(500 - 120 - 5 * hospitalHours - 25 * (s.day - 1)); // one treatment bill, hourly stay, ordinary daily costs
  });

  it("lets a broke, starving, exhausted player at home work their way back to food", () => {
    spyOn(Math, "random").and.returnValue(0.5);
    let s = fresh();
    s.hunger = 0;
    s.energy = 0;
    s.health = 30;
    s.money = 0;
    s.groceries = 0;

    s = performAction(s, 0, "rest").state;
    s = performAction(s, 0, "rest").state;
    s.energy = 40; // rested enough to take on a small beginner assignment
    s = performAction(s, 0, "freelance:register:comeback:Technology").state;
    const request = s.freelanceRequests[0];
    s = performAction(s, 0, `freelance:accept:${request.id}`).state;
    s = performAction(s, 0, `freelance:complete:${request.id}`).state;
    expect(s.money).toBeGreaterThan(0);
    s = travelTo(s, "shop").state;
    expect(s.location).toBe("shop");
    s = performAction(s, 0, "buy:groceries").state;
    expect(s.groceries).toBe(3);
    s = travelTo(s, "home").state;
    expect(s.location).toBe("home");
    s = performAction(s, 0, "cook").state;

    expect(s.hunger).toBeGreaterThan(20);
    expect(s.health).toBeGreaterThan(0);
    expect(s.health).toBeLessThan(30); // starvation has consequences during recovery, but the player remains recoverable
    expect(s.hospitalUntil).toBe(0);
    expect(s.location).toBe("home");
  });
});