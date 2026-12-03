import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { heroMaskFor } from "./heroMask";

describe("hero and villain masks", () => {
  it("gives the same character the same mask every time, without Math.random", () => {
    const random = spyOn(Math, "random").and.callThrough();
    expect(heroMaskFor("Voltage", "Hero")).toEqual(heroMaskFor("Voltage", "Hero"));
    expect(random).not.toHaveBeenCalled();
  });

  it("uses bright colours for heroes and dark colours for villains", () => {
    const heroColors = new Set(Array.from({ length: 60 }, (_, i) => heroMaskFor(`hero-${i}`, "Hero").color));
    const villainColors = new Set(Array.from({ length: 60 }, (_, i) => heroMaskFor(`villain-${i}`, "Villain").color));
    expect(heroColors.size).toBeGreaterThan(1);
    expect(villainColors.size).toBeGreaterThan(1);
    heroColors.forEach((c) => expect(villainColors.has(c)).toBe(false));
  });

  it("varies the style across characters", () => {
    const styles = new Set(Array.from({ length: 80 }, (_, i) => heroMaskFor(`pw-${i}`, "Hero").style));
    expect(styles.size).toBeGreaterThan(2);
  });

  it("keeps a fixed signature mask for Sentinel and The Wraith", () => {
    expect(heroMaskFor("anything", "Hero", "sentinel")).toEqual(heroMaskFor("something else", "Hero", "Sentinel"));
    expect(heroMaskFor("anything", undefined, "the-wraith").style).toBe("full");
  });
});
