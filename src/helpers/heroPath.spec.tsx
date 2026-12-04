import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { TRIAL_SESSIONS, heroPathOf, nextStep, pathSteps } from "./heroPath";

const base = (): GameState => hydrate({ ...newGameState("Path Tester", generateLore("Path Tester"), { age: 25 }).state, tutorialStage: "complete", hour: 10, energy: 90, health: 90, hunger: 90, money: 100, location: "lab" });

describe("the road to hero or villain", () => {
  it("starts at getting powers, and the first button goes to the lab", () => {
    const s = { ...base(), location: "home" };
    expect(nextStep(s)!.id).toBe("powers");
    expect(nextStep(s)!.nav).toEqual({ kind: "travel", place: "lab", label: "Go to the Research Lab" });
  });

  it("three trial sessions on three days awaken powers for sure", () => {
    let s = base();
    for (let i = 1; i <= TRIAL_SESSIONS; i++) {
      s = performAction({ ...s, hour: 10, energy: 90, hunger: 90, location: "lab" }, 0, "path:trial").state;
      expect(heroPathOf(s).trial).toBe(i);
      if (i < TRIAL_SESSIONS) {
        expect(s.powers).toBe(false);
        // A second session the same day is refused.
        expect(performAction({ ...s, hour: 14, energy: 90, location: "lab" }, 0, "path:trial").state.heroPath!.trial).toBe(i);
        s = { ...s, day: s.day + 1 };
      }
    }
    expect(s.powers).toBe(true);
    expect(s.hero).toBeDefined();
    expect(nextStep(s)!.id).toBe("choose");
  });

  it("the trial needs the lab, the right hours and enough energy", () => {
    const s = base();
    expect(performAction({ ...s, location: "park" }, 0, "path:trial").state.heroPath!.trial).toBe(0);
    expect(performAction({ ...s, hour: 17 }, 0, "path:trial").state.heroPath!.trial).toBe(0);
    expect(performAction({ ...s, energy: 10 }, 0, "path:trial").state.heroPath!.trial).toBe(0);
  });

  it("after choosing a power, the next step is picking a side", () => {
    const s = base();
    s.powers = true;
    s.hero = { ...(performAction(s, 0, "wait").state.hero!), power: "speed" as never };
    const steps = pathSteps(s);
    expect(steps.find((x) => x.id === "choose")!.done).toBe(true);
    expect(nextStep(s)!.id).toBe("side");
    expect(nextStep(s)!.nav!.kind).toBe("menu");
  });

  it("the guide can be hidden and shown again", () => {
    let s = base();
    s = performAction(s, 0, "path:hide").state;
    expect(heroPathOf(s).hidden).toBe(true);
    s = performAction(s, 0, "path:show").state;
    expect(heroPathOf(s).hidden).toBe(false);
  });
});
