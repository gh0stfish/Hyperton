import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { PROJECTS, empireOf, empireValue, projectLock, runEmpire, savingsInterest, tickEmpire, trustOffer, ventureValuation } from "./empire";
import { netWorth } from "./legacy";
import { edgeOf } from "./heroSystem";

const base = (patch: Partial<GameState> = {}): GameState => {
  const s = hydrate({ ...newGameState("Toni Sterling", generateLore("Toni Sterling"), { age: 30 }).state, tutorialStage: "complete", hour: 12, money: 100_000, ...patch });
  return s;
};
const steady = () => 0.5;
const run = (s: GameState, ...parts: string[]) => runEmpire(s, ["empire", ...parts], () => 0.01);

describe("empire", () => {
  it("savings interest is tiered and realistic", () => {
    expect(savingsInterest(10_000)).toBe(10);
    expect(savingsInterest(1_000_000)).toBe(50 + 380);
    // A billion in the bank earns about 1% a year, not 50%.
    expect(savingsInterest(1_000_000_000)).toBeLessThan(110_000);
  });

  it("stocks can be bought and sold, and count in net worth", () => {
    const s = base();
    const before = netWorth(s);
    expect(run(s, "buy", "HYX", "10000").failed).toBeUndefined();
    expect(s.money).toBe(90_000);
    expect(netWorth(s)).toBeGreaterThan(before - 100);
    for (let i = 0; i < 10; i++) { s.day++; tickEmpire(s, [], () => netWorth(s), steady); }
    expect(run(s, "sell", "HYX", "all").failed).toBeUndefined();
    expect(empireOf(s).holdings.length).toBe(0);
    expect(s.money).toBeGreaterThan(99_000);
  });

  it("rental property pays rent every day", () => {
    const s = base();
    expect(run(s, "property", "flat").failed).toBeUndefined();
    const cash = s.money;
    s.day++;
    tickEmpire(s, [], () => netWorth(s), steady);
    expect(s.money).toBeGreaterThan(cash);
    expect(empireValue(s)).toBeGreaterThan(40_000);
  });

  it("the inventor's road: found a company, research, build a suit, go public", () => {
    const s = base({ money: 50_000_000 });
    expect(run(s, "found", "Sterling", "Labs").failed).toBe(true); // no tech skills yet
    s.skills = { ...s.skills, technology: { level: 2, xp: 0 }, intelligence: { level: 3, xp: 0 }, business: { level: 1, xp: 0 }, coding: { level: 1, xp: 0 } };
    expect(run(s, "found", "Sterling Labs").failed).toBeUndefined();
    expect(projectLock(s, PROJECTS.find((p) => p.id === "ai")!)).toContain("Smart battery");
    const finish = (id: string) => {
      const r = run(s, "project", id);
      expect(r.failed ? r.message : undefined).toBeUndefined();
      s.day = empireOf(s).venture!.active!.doneDay;
      tickEmpire(s, [], () => netWorth(s), () => 0.01);
      expect(empireOf(s).venture!.done).toContain(id);
    };
    finish("battery");
    expect(empireOf(s).venture!.profit).toBe(350);
    expect(projectLock(s, PROJECTS.find((p) => p.id === "suit1")!)).toContain("technology 3");
    expect(run(s, "cto").failed).toBeUndefined();
    finish("suit1");
    expect(s.inventory.some((i) => i.gear === "suit1")).toBe(true);
    expect(edgeOf(s)).toBe("tech"); // the suit lets you answer the scanner
    finish("ai");
    finish("reactor");
    finish("suit2");
    expect(s.inventory.some((i) => i.gear === "suit1")).toBe(false);
    expect(s.inventory.some((i) => i.gear === "suit2")).toBe(true);
    finish("drones");
    const v = empireOf(s).venture!;
    expect(ventureValuation(v)).toBeGreaterThan(10_000_000);
    v.mood = 1.6;
    if (ventureValuation(v) >= 25_000_000) {
      const cash = s.money;
      expect(run(s, "ipo").failed).toBeUndefined();
      expect(s.money).toBeGreaterThan(cash);
      expect(empireOf(s).venture!.stake).toBeCloseTo(0.7, 2);
    }
  });

  it("the heir's road: a wealthy family leaves a trust at 21", () => {
    const poor = base();
    poor.lore = { ...poor.lore, tierIndex: 2 };
    expect(trustOffer(poor)).toBeNull();
    expect(run(poor, "trust").failed).toBe(true);
    const elite = base();
    elite.lore = { ...elite.lore, tierIndex: 6 };
    elite.age = 19;
    expect(run(elite, "trust").failed).toBe(true);
    elite.age = 25;
    expect(run(elite, "trust").failed).toBeUndefined();
    expect(netWorth(elite)).toBeGreaterThan(200_000_000);
    const cash = elite.money;
    expect(run(elite, "draw").failed).toBeUndefined();
    expect(elite.money).toBeGreaterThan(cash + 3_000_000);
    expect(run(elite, "draw").failed).toBe(true); // once a month
  });

  it("raises stop at the top of the pay band", () => {
    const s = base();
    if (!s.employment) return;
    s.employment = { ...s.employment, salary: 1_000_000, shiftsCompleted: 20, workScore: 95, startedDay: -20 };
    const r = performAction(s, 0, "raise:request");
    expect(r.logs.join(" ")).toContain("top of the pay band");
  });

  it("crossing a million is noticed", () => {
    const s = base({ money: 2_000_000 });
    const logs: string[] = [];
    tickEmpire(s, logs, () => netWorth(s), steady);
    expect(empireOf(s).milestones).toContain(1_000_000);
    expect(logs.join(" ")).toContain("millionaire");
  });

  it("philanthropy buys reputation", () => {
    const s = base({ reputation: 20 });
    expect(run(s, "give", "50000").failed).toBeUndefined();
    expect(s.reputation).toBeGreaterThan(20);
    expect(empireOf(s).given).toBe(50_000);
  });
});
