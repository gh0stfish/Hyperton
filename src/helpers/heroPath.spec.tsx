import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { heroPathOf, nextStep, pathSteps } from "./heroPath";

const base = (): GameState => hydrate({ ...newGameState("Path Tester", generateLore("Path Tester"), { age: 25 }).state, tutorialStage: "complete", hour: 10, energy: 90, health: 90, hunger: 90, money: 100, location: "lab" });

describe("the road to hero or villain", () => {
  it("starts at finding an edge, with the lab study as one route among several", () => {
    const s = { ...base(), location: "home" };
    expect(nextStep(s)!.id).toBe("edge");
    expect(nextStep(s)!.nav).toEqual({ kind: "travel", place: "lab", label: "Research Lab: join a study" });
  });

  it("the old guaranteed trial is gone", () => {
    const s = base();
    expect(performAction(s, 0, "path:trial").state.powers).toBe(false);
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
