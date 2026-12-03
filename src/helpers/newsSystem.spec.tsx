import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { newGameState, hydrate } from "./gameEngine";
import { generateLore } from "./generateLore";
import { INITIAL_HEROES, seedNewsArticles, tickNewsWorld, publishPlayerMilestones } from "./newsSystem";

describe("Hyperton news universe", () => {
  it("seeds staggered stories and preserves Sentinel's secret identity", () => {
    const articles=seedNewsArticles(1);
    expect(articles.length).toBeGreaterThanOrEqual(6);
    expect(new Set(articles.map(x=>x.hour)).size).toBe(articles.length);
    const sentinel=INITIAL_HEROES.find(x=>x.id==="sentinel")!;
    expect(sentinel.secretIdentity).toBe("Clark Dwayne");
    expect(sentinel.identityPublic).toBeFalse();
  });

  it("migrates old saves with a shared hero registry and persistent news archive", () => {
    const state=newGameState("News Test",generateLore("News Test")).state;
    const old=hydrate({...state,newsArticles:undefined,heroes:undefined,lastNewsWorldHour:undefined,newsEventCount:undefined});
    expect(old.newsArticles.length).toBeGreaterThan(0);
    expect(old.heroes.map(x=>x.id)).toContain("sentinel");
    expect(old.heroes.map(x=>x.id)).toContain("the-wraith");
    expect(old.lastNewsWorldHour).toBe(0);
  });

  it("publishes a single background story on the eight-hour world tick", () => {
    spyOn(Math,"random").and.returnValue(0.5);
    const state=newGameState("News Test",generateLore("News Test")).state;
    const before=state.newsArticles.length;
    state.hour=16;
    tickNewsWorld(state);
    expect(state.newsArticles.length).toBe(before+1);
    expect(state.lastNewsWorldHour).toBe(16);
    tickNewsWorld(state);
    expect(state.newsArticles.length).toBe(before+1);
  });

  it("turns meaningful player milestones into articles without duplicating them", () => {
    const before=newGameState("News Test",generateLore("News Test")).state;
    const after={...before,money:1000000};
    publishPlayerMilestones(before,after,"buy");
    const count=after.newsArticles.filter(x=>x.eventKey==="player-millionaire-News Test").length;
    publishPlayerMilestones(before,after,"buy");
    expect(count).toBe(1);
    expect(after.newsArticles.filter(x=>x.eventKey==="player-millionaire-News Test").length).toBe(1);
  });
});
