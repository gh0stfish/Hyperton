import { describe, it, expect } from "../test/jasmineShim";
import { generateLore } from "./generateLore";
import { hydrate, newGameState, performAction } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { buildContacts } from "./relationships";
import { activeFights, emptyBonds, planBlocker, householdShare, inviteCalendarEntries, inviteHere, openInvites, runBonds, tickBonds } from "./bonds";
import type { Invite } from "./bonds";
import { currentScore } from "./relationshipDecay";

const base = (): GameState => {
  const s = hydrate({ ...newGameState("Bond Tester", generateLore("Bond Tester"), { age: 28 }).state, tutorialStage: "complete", hour: 12, energy: 90, money: 500 });
  s.friends = [...s.friends, { name: "Robin Vale", trait: "Funny", bond: 12, metAt: "City Park" }];
  return s;
};
const ROBIN = "friend:robin vale";
const invite = (s: GameState, over: Partial<Invite> = {}): Invite => {
  const inv: Invite = { id: "inv1", key: ROBIN, display: "Robin Vale", title: "birthday drinks", place: "restaurant", day: s.day + 2, hour: 19, cost: 15, status: "pending", ...over };
  s.bonds = { ...emptyBonds(), invites: [inv], seq: 2 };
  return inv;
};

describe("bonds", () => {
  it("neglect makes relationships drift, and a visit resets the clock", () => {
    const s = base();
    s.relationshipScores = { ...s.relationshipScores, [ROBIN]: 80 };
    tickBonds(s, []);
    const start = currentScore(s, { key: ROBIN, group: "friend", family: false });
    for (let i = 0; i < 25; i++) { s.day++; tickBonds(s, []); }
    const after = currentScore(s, { key: ROBIN, group: "friend", family: false });
    expect(after).toBeLessThan(start);
    expect(s.relationshipDecay!.drift[ROBIN]).toBeGreaterThan(0);
  });

  it("accepting an invitation puts it on the calendar; turning up makes a memory", () => {
    let s = base();
    s.relationshipScores = { ...s.relationshipScores, [ROBIN]: 60 };
    const inv = invite(s);
    expect(openInvites(s).length).toBe(1);
    expect(runBonds(s, ["bonds", "accept", inv.id]).failed).toBeUndefined();
    expect(inviteCalendarEntries(s).length).toBe(1);
    s = { ...s, day: inv.day, hour: 19, location: "restaurant" };
    expect(inviteHere(s)!.id).toBe(inv.id);
    const before = currentScore(s, { key: ROBIN, group: "friend", family: false });
    expect(runBonds(s, ["bonds", "attend", inv.id]).failed).toBeUndefined();
    expect(currentScore(s, { key: ROBIN, group: "friend", family: false })).toBeGreaterThan(before);
    expect(s.bonds!.memories.some((m) => m.key === ROBIN)).toBe(true);
  });

  it("standing someone up starts a fight; apologising or a gift settles it", () => {
    const s = base();
    const inv = invite(s, { status: "accepted", day: s.day });
    s.day++;
    tickBonds(s, []);
    expect(s.bonds!.invites.find((i) => i.id === inv.id)!.status).toBe("missed");
    const fight = activeFights(s).find((f) => f.key === ROBIN)!;
    expect(fight).toBeDefined();
    // A failed apology can't be retried straight away.
    expect(runBonds(s, ["bonds", "apologise", fight.id], () => 0.99).failed).toBeUndefined();
    expect(runBonds(s, ["bonds", "apologise", fight.id], () => 0).failed).toBe(true);
    expect(runBonds(s, ["bonds", "gift", fight.id]).failed).toBeUndefined();
    expect(activeFights(s).length).toBe(0);
  });

  it("an unanswered invitation lapses quietly", () => {
    const s = base();
    const inv = invite(s, { day: s.day });
    s.day++;
    tickBonds(s, []);
    expect(s.bonds!.invites.find((i) => i.id === inv.id)!.status).toBe("declined");
    expect(activeFights(s).length).toBe(0);
  });

  it("talking to someone in person counts as keeping in touch", () => {
    let s = base();
    const robin = buildContacts(s).friends.find((c) => c.key === ROBIN)!;
    s = performAction(s, 0, `talk:catchup:friend:${robin.name}`).state;
    expect(s.relationshipDecay?.visit[ROBIN]).toBe(s.day);
  });

  it("you can plan a hangout yourself: a yes goes on the calendar and works like an invitation", () => {
    let s = base();
    s.relationshipScores = { ...s.relationshipScores, [ROBIN]: 80 };
    const res = runBonds(s, ["bonds", "plan", "coffee", "1", "13", ...ROBIN.split(":")], () => 0);
    expect(res.failed).toBeUndefined();
    expect(res.message).toContain("says yes");
    const plan = s.bonds!.invites.find((i) => i.mine)!;
    expect(plan.status).toBe("accepted");
    expect(inviteCalendarEntries(s).length).toBe(1);
    expect(planBlocker(s, ROBIN)).toContain("already have plans");
    s = { ...s, day: plan.day, hour: 13, location: "restaurant" };
    expect(runBonds(s, ["bonds", "attend", plan.id]).failed).toBeUndefined();
    expect(s.bonds!.memories.some((m) => m.text.includes("Coffee with Robin"))).toBe(true);
  });

  it("a no means try another day, and bad times are refused", () => {
    const s = base();
    s.relationshipScores = { ...s.relationshipScores, [ROBIN]: 20 };
    expect(runBonds(s, ["bonds", "plan", "coffee", "2", "13", ...ROBIN.split(":")], () => 0.99).message).toContain("busy");
    expect(planBlocker(s, ROBIN)).toContain("already asked");
    const t = base();
    expect(runBonds(t, ["bonds", "plan", "coffee", "1", "23", ...ROBIN.split(":")]).failed).toBe(true);
    expect(runBonds(t, ["bonds", "plan", "coffee", "0", "9", ...ROBIN.split(":")]).failed).toBe(true);
  });

  it("living together splits the household bill", () => {
    const s = base();
    expect(householdShare(s)).toBe(1);
    s.bonds = { ...emptyBonds(), livingWith: { npcId: "date:1", name: "Sam", since: s.day } };
    expect(householdShare(s)).toBeLessThan(1);
    // Without a committed partner, they move out at the next tick.
    tickBonds(s, []);
    expect(s.bonds!.livingWith).toBe(null);
  });
});
