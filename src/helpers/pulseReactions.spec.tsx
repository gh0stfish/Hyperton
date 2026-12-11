import { describe, it, expect } from "../test/jasmineShim";
import { advanceTime, hydrate, newGameState } from "./gameEngine";
import type { GameState } from "./gameEngine";
import { generateLore } from "./generateLore";
import { hypeContacts, nowOf, tickHype } from "./hypeMessaging";
import { crimeAction, playerNewsAction, publicStanding, summarise, wordGetsAround } from "./pulseReactions";
import { crimeDef } from "./crime";
import { publishNewsArticle } from "./newsSystem";
import { HYPERTON_CONTENT } from "./pulseContent";
import { validateLibrary } from "./pulseEngine";

const copy = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
// generateLore is random, so build each life once and copy it. Each life gets a few friends so not everyone is family.
const FRIENDS = ["Maya Cole", "Theo Park", "Rin Sato", "Omar Haddad", "Lucia Reyes", "Sam Okafor"];
const LIVES: GameState[] = ["Ava Stone", "Ben Ortiz", "Cara Lin", "Dev Patel", "Eli Moss", "Fay Rowe", "Gus Hale", "Hana Ito"].map((name, i) => {
  const st = newGameState(name, generateLore(name)).state;
  st.friends = [...st.friends, ...FRIENDS.slice(i % 3, i % 3 + 3).map((f) => ({ name: f, trait: "friendly", bond: 4, metAt: "Downtown" }))];
  return st;
});
const fresh = (i = 0): GameState => copy(LIVES[i % LIVES.length]);

describe("P.U.L.S.E 2.1 in Hyperton", () => {
  it("uses the Hyperton content: core library, Hyperton pack and reaction pack", () => {
    expect(HYPERTON_CONTENT.packs).toEqual(["hyperton", "hyperton-reactions"]);
    expect(HYPERTON_CONTENT.activities.patrol_ride).toBeTruthy();
    expect(HYPERTON_CONTENT.threads.hero_news).toBeTruthy();
    expect(HYPERTON_CONTENT.actions.fought_wraith).toBeTruthy();
    expect(validateLibrary().errors).toEqual([]);
  });
});

describe("Word gets around (P.U.L.S.E reactions)", () => {
  it("everyone you know reacts to a crime you were identified committing, each in their own way", () => {
    const s = fresh();
    const list = wordGetsAround(s, crimeAction(crimeDef("mugging")!));
    const people = hypeContacts(s).filter((c) => c.group !== "local");
    expect(list.length).toBe(people.length);
    expect(list.every((r) => r.result.action === "crime_violent")).toBe(true);
    expect(list.some((r) => r.relationshipDelta < 0)).toBe(true);
  });

  it("different people react differently to the same crime", () => {
    const reactions = new Set<string>(), stances = new Set<number>();
    for (let i = 0; i < 6; i++) {
      for (const r of wordGetsAround(fresh(i), crimeAction(crimeDef("pickpocket")!))) { reactions.add(r.result.reaction); stances.add(r.result.stance); }
    }
    expect(reactions.size).toBeGreaterThan(2);
    expect(stances.size).toBeGreaterThan(5);
  });

  it("family takes it harder than friends", () => {
    let fam = 0, nf = 0, fr = 0, nfr = 0;
    for (let i = 0; i < 8; i++) {
      const s = fresh(i), contacts = hypeContacts(s);
      for (const r of wordGetsAround(s, crimeAction(crimeDef("robbery")!))) {
        const c = contacts.find((x) => x.key === r.key)!;
        if (c.family) { fam += r.result.stance; nf++; } else if (c.group === "friend") { fr += r.result.stance; nfr++; }
      }
    }
    expect(nf && nfr).toBeTruthy();
    expect(fam / nf).toBeLessThan(fr / Math.max(1, nfr));
  });

  it("a few people text you about it, and the texts arrive through Hype", () => {
    let texted = 0;
    for (let i = 0; i < 4; i++) {
      const s = fresh(i);
      const list = wordGetsAround(s, crimeAction(crimeDef("mugging")!));
      const n = list.filter((r) => r.texted).length;
      expect(n).toBeLessThanOrEqual(3);
      texted += n;
      if (n) {
        advanceTime(s, 30, []);
        tickHype(s);
        const msgs = Object.values(s.hype!.threads).flatMap((t) => t.messages).filter((m) => m.from === "them");
        expect(msgs.some((m) => list.find((r) => r.texted)!.result.lines.join(" ") === m.text)).toBe(true);
      }
    }
    expect(texted).toBeGreaterThan(0);
  });

  it("people remember, and the memory survives a save", () => {
    const s = fresh();
    const first = wordGetsAround(s, crimeAction(crimeDef("robbery")!));        // a big crime: everyone who is not indifferent remembers it
    const key = first.find((r) => r.result.reaction !== "indifferent")!.key;
    expect((s.pulseMemory![key] as { memories: unknown[] }).memories.length).toBe(1);
    const loaded = hydrate(copy(s));
    const again = wordGetsAround(loaded, crimeAction(crimeDef("robbery")!)).find((r) => r.key === key)!;
    expect(again.result.seenBefore).toBe(1);
  });

  it("a public standing feeds in as the crowd's opinion", () => {
    const s = fresh();
    s.reputation = 80;
    const good = publicStanding(s);
    s.crime = { ...(s.crime as NonNullable<GameState["crime"]>), wanted: 90 } as GameState["crime"];
    expect(publicStanding(s)).toBeLessThan(good);
  });

  it("player headlines become personal reactions instead of forwarded headlines", () => {
    const s = fresh();
    tickHype(s);                                                           // seed: existing news is not re-sent
    const before = copy(s);
    publishNewsArticle(s as never, { headline: "Civilian helps Sentinel repel The Wraith during downtown attack", outletId: "herowatch", category: "Superheroes" as never,
      summary: "x", body: "x", relatedHeroId: "sentinel", relatedNpc: s.name, location: "Downtown", eventKey: `player-fight-${s.day}-9`, verified: true });
    expect(playerNewsAction(s, s.newsArticles[0])).toBe("fought_wraith");
    tickHype(s);
    expect(Object.keys(s.pulseMemory ?? {}).length).toBeGreaterThan(0);
    expect(s.hype!.pending.every((p) => p.kind !== "news" || !p.text.includes("Civilian helps Sentinel"))).toBe(true);
    expect(JSON.stringify(s.relationshipScores)).not.toBe(JSON.stringify(before.relationshipScores));
  });

  it("summarises the strongest reactions for the log", () => {
    const line = summarise(wordGetsAround(fresh(), crimeAction(crimeDef("robbery")!)));
    expect(line === "" || line.startsWith("Word gets around: ")).toBe(true);
  });

  it("is deterministic", () => {
    const run = () => JSON.stringify(wordGetsAround(fresh(), crimeAction(crimeDef("hack")!)).map((r) => [r.key, r.result.reaction, r.result.stance, r.result.lines]));
    expect(run()).toBe(run());
    expect(nowOf(fresh())).toBeGreaterThan(0);
  });
});
