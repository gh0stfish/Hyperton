import { describe, it, expect, beforeEach } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { checkAchievements, claimInheritance, clearInheritance, epithet, inheritanceFor, legacyOf, lifeRecord, netWorth, passItOn, pendingInheritance, readHall } from "./legacy";
import { livingOf } from "./housing";

const base = (): GameState => hydrate({ ...newGameState("Legacy Tester", generateLore("Legacy Tester"), { age: 30 }).state, tutorialStage: "complete", hour: 12, energy: 90, money: 1000, savings: 0, loan: 0, rentArrears: 0, medicalDebt: 0 });

describe("achievements", () => {
  it("unlock once, with the day, and say so", () => {
    const s = base();
    s.savings = 1500;
    const logs: string[] = [];
    expect(checkAchievements(s, logs).map((a) => a.id)).toContain("saver");
    expect(legacyOf(s).unlocked.saver).toBe(s.day);
    expect(logs.join(" ")).toContain("Rainy-day fund");
    expect(checkAchievements(s, []).some((a) => a.id === "saver")).toBe(false);
  });

  it("are checked after ordinary actions", () => {
    let s = base();
    s.savings = 2000;
    s = performAction(s, 0, "news").state;
    expect("saver" in legacyOf(s).unlocked).toBe(true);
  });

  it("survive a save and reload", () => {
    const s = base();
    s.savings = 1500;
    checkAchievements(s, []);
    expect(hydrate(JSON.parse(JSON.stringify(s))).legacy!.unlocked.saver).toBe(s.day);
  });
});

describe("life recap and legacy", () => {
  beforeEach(() => { localStorage.clear(); });

  it("sums up a life", () => {
    const s = base();
    s.savings = 500; s.loan = 200;
    expect(netWorth(s)).toBe(1300);
    expect(epithet(s).length).toBeGreaterThan(5);
    const rec = lifeRecord(s);
    expect(rec.name).toBe("Legacy Tester");
    expect(rec.ending).toContain("Retired");
  });

  it("passing it on records the life and leaves an inheritance for the heir", () => {
    const s = base();
    s.money = 10000;
    const heir = passItOn(s);
    expect(heir.money).toBe(3000);
    expect(readHall().lives[0].name).toBe("Legacy Tester");
    expect(pendingInheritance()!.from).toBe("Legacy Tester");

    const next = base();
    const before = next.money;
    const letter = claimInheritance(next);
    expect(letter).toContain("Legacy Tester left you $3,000");
    expect(next.money).toBe(before + 3000);
    expect(next.inventory.some((i) => i.name.startsWith("Legacy's"))).toBe(true);
    clearInheritance();
    expect(pendingInheritance()).toBe(null);
  });

  it("debts don't pass down, and the inheritance is capped", () => {
    const poor = base();
    poor.money = 0; poor.loan = 5000;
    expect(inheritanceFor(poor).money).toBe(0);
    const rich = base();
    rich.money = 500000;
    expect(inheritanceFor(rich).money).toBe(20000);
  });

  it("a well-lived life gives the heir a credit boost", () => {
    const s = base();
    s.legacy = { unlocked: { saver: 1, friend: 2, month: 30, civic: 4 } };
    passItOn(s);
    const next = base();
    const credit = livingOf(next).credit;
    claimInheritance(next);
    expect(livingOf(next).credit).toBe(credit + 12);
  });
});
