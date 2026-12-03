import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, spyOn, jasmine, fail } from "../test/jasmineShim";
import { INITIAL_HEROES, seedNewsArticles } from "./newsSystem";
import { ensurePowerWatchRoster, initialPowerWatchState, calculateWeeklyPowerWatch } from "./powerWatchSystem";

describe("Power Watch rankings", () => {
  it("creates a ten-hero and ten-villain opening field without duplicating the protected lore characters", () => {
    const roster=ensurePowerWatchRoster(INITIAL_HEROES,1);
    const rankings=initialPowerWatchState(roster,1);
    expect(rankings.heroRankings.length).toBe(10);
    expect(rankings.villainRankings.length).toBe(10);
    expect(roster.filter(x=>x.alignment==="Hero"&&x.status==="Active").length).toBeGreaterThan(10);
    expect(roster.filter(x=>x.alignment==="Villain"&&x.status==="Villain").length).toBeGreaterThan(10);
    expect(roster.filter(x=>x.id==="sentinel").length).toBe(1);
    expect(roster.filter(x=>x.id==="the-wraith").length).toBe(1);
    expect(new Set(roster.map(x=>x.id)).size).toBe(roster.length);
  });

  it("leaves Sentinel, The Wraith and named protected characters unchanged by roster setup and weekly updates", () => {
    const original=INITIAL_HEROES.map(x=>({...x,history:x.history.map(y=>({...y}))}));
    const roster=ensurePowerWatchRoster(original,1);
    const pw=initialPowerWatchState(roster,1);
    const state:any={day:8,hour:8,money:0,reputation:0,powers:false,name:"Test",newsArticles:seedNewsArticles(1),heroes:roster,lastNewsWorldHour:8,lastNewsDay:1,newsEventCount:7,...pw};
    const before=state.heroes.filter((x:any)=>["sentinel","the-wraith"].includes(x.id)).map((x:any)=>JSON.stringify(x));
    spyOn(Math,"random").and.returnValue(0.5);
    calculateWeeklyPowerWatch(state);
    const after=state.heroes.filter((x:any)=>["sentinel","the-wraith"].includes(x.id)).map((x:any)=>JSON.stringify(x));
    expect(after).toEqual(before);
    expect(state.heroRankings.some((x:any)=>x.characterId==="sentinel")).toBeTrue();
    expect(state.villainRankings.some((x:any)=>x.characterId==="the-wraith")).toBeTrue();
  });

  it("updates once per week, retains previous positions and publishes only notable ranking changes", () => {
    const roster=ensurePowerWatchRoster(INITIAL_HEROES,1);
    const pw=initialPowerWatchState(roster,1);
    const state:any={day:8,hour:8,money:0,reputation:0,powers:false,name:"Test",newsArticles:seedNewsArticles(1),heroes:roster,lastNewsWorldHour:8,lastNewsDay:1,newsEventCount:7,...pw};
    spyOn(Math,"random").and.returnValue(0.5);
    calculateWeeklyPowerWatch(state);
    expect(state.lastRankingDay).toBe(8);
    expect(state.rankingHistory.length).toBe(1);
    expect(state.heroRankings.length).toBe(10);
    expect(state.villainRankings.length).toBe(10);
    const count=state.newsArticles.length;
    calculateWeeklyPowerWatch(state);
    expect(state.newsArticles.length).toBe(count);
    expect(state.lastRankingDay).toBe(8);
  });
});
