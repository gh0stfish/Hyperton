import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { newGameState } from "./gameEngine";
import { HYPERTON_ACHIEVEMENTS, achievementProgress, saveMeta } from "./floats";

const life = () => newGameState("Jordan Lee", generateLore("Jordan Lee"), { age: 25 });

describe("Floats achievements for Hyperton", () => {
  it("has a progress value for every achievement in the catalog", () => {
    const p = achievementProgress(life().state);
    for (const a of HYPERTON_ACHIEVEMENTS) expect(typeof p[a.id]).toBe("number");
    expect(Object.keys(p).sort()).toEqual(HYPERTON_ACHIEVEMENTS.map((a) => a.id).sort());
  });

  it("starts a new life with nothing unlocked", () => {
    // Family wealth is random: a Wealthy or Elite start (about 8% of lives) can already hold $5,000,
    // which rightly counts for "Stacked". Pin an ordinary starting purse so the check is deterministic.
    const p = achievementProgress({ ...life().state, money: 600, savings: 0 });
    const unlocked = HYPERTON_ACHIEVEMENTS.filter((a) => p[a.id] >= a.target).map((a) => a.id);
    expect(unlocked).toEqual([]);
  });

  it("does not count the friends a life starts with", () => {
    const snap = life();
    const start = snap.state.friends.length;
    expect(achievementProgress(snap.state).social_circle).toBe(0);
    const s = { ...snap.state, friends: [...snap.state.friends, { name: "Ana", trait: "kind", bond: 20, metAt: "cafe" }] };
    expect(achievementProgress(s).social_circle).toBe(1);
    expect(s.friends.length).toBe(start + 1);
  });

  it("adds cash and savings, counts shifts across jobs and reads powers and days", () => {
    const base = life().state;
    const job = { shiftsCompleted: 3, promotions: 1 } as any;
    const s = { ...base, lore: { ...base.lore, money: 500 }, money: 4000, savings: 1500, employment: job, employmentHistory: [{ shiftsCompleted: 2, promotions: 0 } as any], powers: true, day: 31 };
    const p = achievementProgress(s);
    expect(p.stacked).toBe(5000);
    expect(p.clock_in).toBe(5);
    expect(p.moving_up).toBe(1);
    expect(p.awakened).toBe(1);
    expect(p.one_month_in).toBe(31);
  });

  it("summarises a life for the launcher", () => {
    const m = saveMeta(life());
    expect(m.characterName).toBe("Jordan Lee");
    expect(m.day).toBe(1);
    expect(m.level).toBeGreaterThan(0);
  });
});
