import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { leadtoolHint } from "./hints";
import { sfxFor } from "./sound";

const base = (): GameState => hydrate({ ...newGameState("Hint Tester", generateLore("Hint Tester"), { age: 25 }).state, tutorialStage: "complete", hour: 12, energy: 80, hunger: 80, health: 80, money: 300 });

describe("Leadtool's hints", () => {
  it("puts the most urgent problem first", () => {
    const s = base();
    s.hunger = 10;
    s.rentArrears = 40;
    expect(leadtoolHint(s).tone).toBe("urgent");
    expect(leadtoolHint(s).text).toContain("Eat");
    s.hunger = 80;
    expect(leadtoolHint(s).text).toContain("arrears");
  });

  it("tells a jobless player where to look for work", () => {
    const s = base();
    s.employment = null;
    expect(leadtoolHint(s).text).toContain("Jobber");
  });

  it("always has something to say", () => {
    const s = base();
    for (let h = 0; h < 24; h++) expect(leadtoolHint({ ...s, hour: h }).text.length).toBeGreaterThan(10);
  });
});

describe("sound effects", () => {
  it("picks a sound from what changed", () => {
    expect(sfxFor({ money: 10, level: 1 }, { money: 10, level: 2 }, { failed: false, event: false })).toBe("levelup");
    expect(sfxFor({ money: 10, level: 1 }, { money: 30, level: 1 }, { failed: false, event: false })).toBe("cash");
    expect(sfxFor({ money: 10, level: 1 }, null, { failed: true, event: false })).toBe("fail");
    expect(sfxFor({ money: 10, level: 1 }, { money: 10, level: 1 }, { failed: false, event: true })).toBe("alert");
  });
});
