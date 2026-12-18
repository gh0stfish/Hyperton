// The scenario library. Every step is a real PULSE call made through the simulation; the scenario only decides what
// happens in the world (who is where, what they did) and then reports what PULSE made of it.
import { type ScenarioDef, beliefTable, emotionLine, holdersOf, flags } from "./framework";
import { giveGift, playerAct, tell } from "../sim/player";
import { ZONE } from "../world/town";
import { Rng } from "../sim/rng";

const theft: ScenarioDef = {
  id: "theft",
  name: "Theft",
  summary: "An NPC (or the player) steals something while others are around. Who notices, what do they conclude, and does word spread?",
  tests: "observe() perception by distance and salience, event and imply rules (thief, criminal), episode memories, reactAll() when the player is the thief",
  params: [
    { key: "thief", label: "Thief", type: "npc", default: "theo", allowPlayer: true },
    { key: "victim", label: "Victim", type: "npc", default: "tess" },
    { key: "place", label: "Where", type: "zone", default: "diner" },
    { key: "item", label: "What is stolen", type: "text", default: "tip_money" },
    { key: "witnesses", label: "Witnesses nearby", type: "npcs", default: ["mara", "rosa", "quinn"] },
    { key: "nearDistance", label: "Their distance (m)", type: "number", default: 6, min: 0, max: 40 },
    { key: "farWitness", label: "A far witness", type: "npc", default: "hugo", allowNone: true },
    { key: "farDistance", label: "Far witness distance (m)", type: "number", default: 32, min: 0, max: 40 },
    { key: "upsetting", label: "Witnesses who notice feel it (pack stimulus theft_witnessed)", type: "boolean", default: true },
    { key: "followHours", label: "Then let the town run (h)", type: "number", default: 8, min: 0, max: 72 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    const witnesses: string[] = [...p.witnesses, ...(p.farWitness ? [p.farWitness] : [])].filter((w: string) => w !== p.thief && w !== p.victim);
    const dist: Record<string, number> = Object.fromEntries(witnesses.map((w) => [w, w === p.farWitness ? p.farDistance : p.nearDistance]));
    dist[p.victim] = 3;
    gather([p.thief, p.victim, ...witnesses], p.place, Math.max(1, p.followHours), dist);
    if (p.thief === "player") {
      line(`You take the ${p.item} from ${sim.nameOf(p.victim)} at ${ZONE[p.place].name}.`);
      playerAct(sim, "took_tips", { act: "steal", object: p.item, target: p.victim, tags: ["theft", "crime"] }, `took ${sim.nameOf(p.victim)}'s ${p.item}`);
    } else {
      line(`${sim.nameOf(p.thief)} steals ${sim.nameOf(p.victim)}'s ${p.item} at ${ZONE[p.place].name}.`);
      const r = sim.link.call("scenario", sim.now, "observe", {
        text: `${sim.nameOf(p.thief)} stole ${sim.nameOf(p.victim)}'s ${p.item}`,
        facts: { actor: p.thief, act: "steal", object: p.item, target: p.victim, place: p.place, tags: ["theft", "crime"] },
        witnesses: [{ id: p.thief, sure: true }, { id: p.victim, distance: dist[p.victim] }, ...witnesses.map((w) => ({ id: w, distance: dist[w] }))],
      }, { now: sim.now });
      for (const w of r.witnesses) {
        if (w.npcId === p.thief) continue;
        line(`${sim.nameOf(w.npcId)}: ${w.noticed ? `noticed (chance ${w.chance}); ${(w.beliefs ?? []).map((b) => `${sim.factText(b as any)} ${b.confidence}`).join("; ")}` : `did not notice (chance ${w.chance})`}`);
        if (w.noticed && p.upsetting) sim.link.call("scenario", sim.now, "updateEmotion", w.npcId, { type: "theft_witnessed", magnitude: 60 }, { now: sim.now });
      }
    }
    table(beliefTable(sim, "Right after: who believes the thief is a thief", { subject: p.thief, relation: "is", object: "thief" }));
    follow(p.followHours);
    table(beliefTable(sim, `After ${p.followHours} h: who believes the thief is a thief`, { subject: p.thief, relation: "is", object: "thief" }));
    table(beliefTable(sim, `After ${p.followHours} h: who believes the theft itself`, { subject: p.thief, relation: "steal", object: p.victim }));
  },
};

const rumour: ScenarioDef = {
  id: "rumour",
  name: "Rumour",
  summary: "One NPC tells another something. Does it spread, how confident is each listener, and does hearing it twice from the same origin count twice?",
  tests: "inform() between NPCs, hearsay weight x trust in the teller, origin keys (repeats are not corroboration), host gossip driver",
  params: [
    { key: "teller", label: "Teller", type: "npc", default: "rosa" },
    { key: "listener", label: "Listener", type: "npc", default: "elsie" },
    { key: "subject", label: "Rumour subject", type: "npc", default: "dev" },
    { key: "relation", label: "Relation", type: "text", default: "dating" },
    { key: "object", label: "Object", type: "text", default: "tess" },
    { key: "tellerConfidence", label: "Teller's own confidence (0-1)", type: "number", default: 0.7, min: 0.05, max: 1, step: 0.05 },
    { key: "tellAgain", label: "Teller repeats it (should not move the belief)", type: "boolean", default: true },
    { key: "secondSource", label: "Independent second teller (has own evidence)", type: "npc", default: "jonah", allowNone: true },
    { key: "followHours", label: "Then let it spread (h)", type: "number", default: 24, min: 0, max: 168 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    const fact = { subject: p.subject, relation: p.relation, object: p.object || undefined, tags: ["rumour"] };
    sim.link.call("scenario", sim.now, "believe", p.teller, { ...fact, confidence: p.tellerConfidence }, { now: sim.now });
    line(`${sim.nameOf(p.teller)} starts out believing "${sim.factText(fact)}" (${p.tellerConfidence}, supplied by the scenario: source backstory).`);
    gather([p.teller, p.listener, ...(p.secondSource ? [p.secondSource] : [])], "plaza", 2);
    const r1 = sim.link.call("scenario", sim.now, "inform", p.listener, { from: p.teller, ...fact }, { now: sim.now });
    line(`${sim.nameOf(p.teller)} tells ${sim.nameOf(p.listener)}: ${describeInform(sim, r1)}`);
    if (p.tellAgain) {
      const r2 = sim.link.call("scenario", sim.now, "inform", p.listener, { from: p.teller, ...fact }, { now: sim.now });
      line(`...and tells them again: ${describeInform(sim, r2)}`);
    }
    if (p.secondSource) {
      sim.link.call("scenario", sim.now, "observe", { text: `${sim.nameOf(p.subject)} seen with ${p.object}`, facts: { actor: p.subject, act: p.relation, target: p.object || undefined, tags: ["rumour"] }, witnesses: [{ id: p.secondSource, sure: true }] }, { now: sim.now });
      const r3 = sim.link.call("scenario", sim.now, "inform", p.listener, { from: p.secondSource, ...fact }, { now: sim.now });
      line(`${sim.nameOf(p.secondSource)} saw it for themselves and tells ${sim.nameOf(p.listener)} too: ${describeInform(sim, r3)}`);
    }
    table(beliefTable(sim, "Right after", fact));
    if (!sim.host.settings.gossip) line("Host gossip driver is off: nothing will pass the rumour on (PULSE has no NPC-to-NPC gossip of its own yet, build step 5).");
    follow(p.followHours);
    table(beliefTable(sim, `After ${p.followHours} h`, fact));
  },
};

const lying: ScenarioDef = {
  id: "lying",
  name: "Lying",
  summary: "An NPC deliberately tells another something it knows is false. With the truth locked as a story fact, PULSE's canLie rule decides whether the lie may be told at all.",
  tests: "believe(isLie), locked story facts, the world rule canLie (setWorld), inform() refusals, contradiction (surprise) and a cornered liar",
  params: [
    { key: "liar", label: "Liar", type: "npc", default: "victor" },
    { key: "dupe", label: "Lied to", type: "npc", default: "quinn" },
    { key: "subject", label: "Truth: subject", type: "text", default: "rent" },
    { key: "relation", label: "Truth: relation", type: "text", default: "is" },
    { key: "object", label: "Truth: object", type: "text", default: "rising" },
    { key: "lockTruth", label: "Lock the truth as a story fact", type: "boolean", default: false },
    { key: "canLie", label: "World rule canLie", type: "boolean", default: false },
    { key: "showProof", label: "Player then shows the dupe proof of the truth", type: "boolean", default: true },
    { key: "confront", label: "Dupe then tells the liar the truth (liar cornered)", type: "boolean", default: true },
    { key: "followHours", label: "Then let the town run (h)", type: "number", default: 6, min: 0, max: 72 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    const truth = { subject: p.subject, relation: p.relation, object: p.object || undefined };
    const lie = { ...truth, negated: true };
    const w = sim.setSettings({ canLie: p.canLie });
    line(`World rule canLie: ${p.canLie}${w.ok ? "" : ` (PULSE refused the change: ${w.error})`}.`);
    if (!sim.pulse.beliefs(p.liar, { ...truth }).length) sim.link.call("scenario", sim.now, "believe", p.liar, truth, { now: sim.now });
    if (p.lockTruth) {
      const r = sim.link.attempt("scenario", sim.now, "believe", p.liar, { ...truth, locked: true }, { now: sim.now });
      line(r.ok ? `The truth "${sim.factText(truth)}" is now a locked story fact for ${sim.nameOf(p.liar)}.` : `Locking failed: ${r.error}`);
    }
    const cover = sim.link.attempt("scenario", sim.now, "believe", p.liar, { ...lie, isLie: true }, { now: sim.now });
    line(cover.ok ? `${sim.nameOf(p.liar)} adopts the cover story "${sim.factText(lie)}" (believe isLie).` : `PULSE refused the cover story: ${cover.error}`);
    gather([p.liar, p.dupe, ...(p.showProof ? ["player"] : [])], "street", 2);
    const r = sim.link.call("scenario", sim.now, "inform", p.dupe, { from: p.liar, ...lie }, { now: sim.now });
    line(`${sim.nameOf(p.liar)} tells ${sim.nameOf(p.dupe)} "${sim.factText(lie)}": ${describeInform(sim, r)}`);
    table(beliefTable(sim, "Who believes the lie", lie));
    if (p.showProof) {
      const pr = tell(sim, p.dupe, truth, { asEvidence: true });
      line(`You show ${sim.nameOf(p.dupe)} proof: ${describeInform(sim, pr)}${pr.surprise ? ` Surprise ${pr.surprise}.` : ""}`);
    }
    if (p.confront) {
      const before = emotionLine(sim, p.liar);
      const c = sim.link.call("scenario", sim.now, "inform", p.liar, { from: p.dupe, ...truth, source: "saw" }, { now: sim.now });
      line(`${sim.nameOf(p.dupe)} confronts ${sim.nameOf(p.liar)} with the truth: ${describeInform(sim, c)} cornered: ${c.cornered ?? false}. ${sim.nameOf(p.liar)} before: ${before}; after: ${emotionLine(sim, p.liar)}.`);
    }
    const liarView = sim.pulse.beliefs(p.liar, { subject: p.subject, relation: p.relation, includeLies: true });
    table({ title: `${sim.nameOf(p.liar)}'s own beliefs on it`, columns: ["belief", "confidence", "source", "flags"], rows: liarView.map((b) => [sim.factText(b), b.confidence, b.source, flags(b)]) });
    table(beliefTable(sim, "Who believes the truth", truth));
    follow(p.followHours);
    table(beliefTable(sim, `After ${p.followHours} h: the lie`, lie));
  },
};

const argument: ScenarioDef = {
  id: "argument",
  name: "Argument",
  summary: "Two NPCs disagree in public. PULSE decides how each handles it; the scenario applies the relationship cost (PULSE has no NPC-to-NPC relationship dynamics yet).",
  tests: "decide('disagreement'), the built-in 'conflict' stimulus, observe() for bystanders, setPerson (scenario rule, labelled)",
  params: [
    { key: "a", label: "First NPC", type: "npc", default: "felix" },
    { key: "b", label: "Second NPC", type: "npc", default: "sam" },
    { key: "topic", label: "About", type: "text", default: "cooking_contest" },
    { key: "severity", label: "Severity (0-100)", type: "number", default: 60, min: 0, max: 100 },
    { key: "place", label: "Where", type: "zone", default: "plaza" },
    { key: "bystanders", label: "Bystanders", type: "npcs", default: ["dev", "priya", "elsie"] },
    { key: "trustCost", label: "Scenario rule: trust lost if heated", type: "number", default: 15, min: 0, max: 100 },
    { key: "closenessCost", label: "Scenario rule: closeness lost if heated", type: "number", default: 10, min: 0, max: 100 },
    { key: "followHours", label: "Then let the town run (h)", type: "number", default: 6, min: 0, max: 72 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    gather([p.a, p.b, ...p.bystanders], p.place, 2, Object.fromEntries(p.bystanders.map((x: string) => [x, 8])));
    const pa0 = sim.pulse.people(p.a)[p.b], pb0 = sim.pulse.people(p.b)[p.a];
    const ea0 = emotionLine(sim, p.a), eb0 = emotionLine(sim, p.b);
    const da = sim.link.call("scenario", sim.now, "decide", p.a, "disagreement", { severity: p.severity, key: `argument|${p.b}|${p.topic}` }, { now: sim.now });
    const db = sim.link.call("scenario", sim.now, "decide", p.b, "disagreement", { severity: p.severity, key: `argument|${p.a}|${p.topic}` }, { now: sim.now });
    line(`PULSE decide('disagreement'): ${sim.nameOf(p.a)} → ${da.choice} ${JSON.stringify(da.probabilities)}; ${sim.nameOf(p.b)} → ${db.choice} ${JSON.stringify(db.probabilities)}`);
    const heated = da.choice === "confront" || db.choice === "confront";
    const settled = !heated && (da.choice === "compromise" || db.choice === "compromise");
    const outcome = heated ? "heated" : settled ? "settled" : "fizzled";
    line(`Outcome (scenario rule from the two choices): ${outcome}.`);
    sim.link.call("scenario", sim.now, "observe", {
      text: `${sim.nameOf(p.a)} and ${sim.nameOf(p.b)} argued about ${p.topic}${heated ? ", loudly" : ""}`,
      facts: { actor: p.a, act: "argue_with", target: p.b, object: p.topic, place: p.place, tags: heated ? ["conflict"] : [] },
      witnesses: [{ id: p.a, sure: true }, { id: p.b, sure: true }, ...p.bystanders.map((x: string) => ({ id: x, distance: 8 }))],
    }, { now: sim.now });
    const mag = heated ? p.severity : Math.round(p.severity / 3);
    for (const id of [p.a, p.b]) sim.link.call("scenario", sim.now, "updateEmotion", id, { type: "conflict", magnitude: mag }, { now: sim.now });
    const mult = heated ? 1 : settled ? -0.3 : 0.3;
    for (const [x, y, e] of [[p.a, p.b, pa0], [p.b, p.a, pb0]] as const) {
      const trust = Math.max(0, Math.min(100, (e?.trust ?? sim.pulse.getNpc(x).profile.personality.trust) - p.trustCost * mult));
      const closeness = Math.max(0, Math.min(100, (e?.closeness ?? 0) - p.closenessCost * mult));
      sim.link.call("scenario", sim.now, "setPerson", x, y, { trust: Math.round(trust), closeness: Math.round(closeness), ...(e?.tie ? {} : { tie: "acquaintance" }) });
    }
    const pa1 = sim.pulse.people(p.a)[p.b], pb1 = sim.pulse.people(p.b)[p.a];
    table({ title: "Before and after", columns: ["", sim.nameOf(p.a), sim.nameOf(p.b)], rows: [
      ["emotion before", ea0, eb0],
      ["emotion after", emotionLine(sim, p.a), emotionLine(sim, p.b)],
      ["people entry before", JSON.stringify(pa0 ?? null), JSON.stringify(pb0 ?? null)],
      ["people entry after (scenario rule)", JSON.stringify(pa1), JSON.stringify(pb1)],
    ] });
    table(beliefTable(sim, "Who saw them argue", { subject: p.a, relation: "argue_with", object: p.b }));
    follow(p.followHours);
    line(`After ${p.followHours} h: ${sim.nameOf(p.a)} ${emotionLine(sim, p.a)}; ${sim.nameOf(p.b)} ${emotionLine(sim, p.b)}.`);
  },
};

const gift: ScenarioDef = {
  id: "gift",
  name: "Gift",
  summary: "The player gives an NPC an item, with others watching.",
  tests: "recordEvent('gift') (memory, emotion, relationship), react() for the recipient (beneficiary) and witnesses, observe(), opinionOf()",
  params: [
    { key: "npc", label: "Recipient", type: "npc", default: "tess" },
    { key: "item", label: "Item", type: "text", default: "scarf" },
    { key: "value", label: "Value", type: "select", default: "moderate", options: ["minor", "moderate", "major"] },
    { key: "place", label: "Where", type: "zone", default: "diner" },
    { key: "watchers", label: "Watching", type: "npcs", default: ["mara", "felix"] },
    { key: "followHours", label: "Then let the town run (h)", type: "number", default: 2, min: 0, max: 72 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    gather(["player", p.npc, ...p.watchers], p.place, 2, { [p.npc]: 1 });
    const op0 = sim.pulse.opinionOf(p.npc, { now: sim.now });
    const e0 = emotionLine(sim, p.npc);
    if (!sim.host.player.items.includes(p.item)) sim.host.player.items.push(p.item);
    const r = giveGift(sim, p.npc, p.item, p.value);
    const op1 = sim.pulse.opinionOf(p.npc, { now: sim.now });
    line(`Opinion of you: ${op0.value} (${op0.label}) → ${op1.value} (${op1.label}). Emotion ${e0} → ${emotionLine(sim, p.npc)}.`);
    table({ title: "Reactions (PULSE react)", columns: ["NPC", "reaction", "stance", "behaviour", "personal", "line"], rows: r.reactions.map((x) => [sim.nameOf(x.npcId), x.reaction, x.stance, x.behaviour ?? "", x.personal ?? "", x.lines[0] ?? ""]) });
    const mem = sim.pulse.recall(p.npc, { now: sim.now, kinds: ["gift"], limit: 5, minStrength: 0 });
    table({ title: `${sim.nameOf(p.npc)}'s gift memories (PULSE recall)`, columns: ["memory", "summary", "importance", "strength"], rows: mem.map((m) => [m.id, m.summary, m.importance, m.strength]) });
    follow(p.followHours);
  },
};

const secret: ScenarioDef = {
  id: "secret",
  name: "Secret",
  summary: "Someone overhears confidential information. One promises to keep it (marked secret in PULSE); another did not promise. Only the second should spread it.",
  tests: "believe({ secret }), inform() refusing a teller's secret (rule: secret), checkLine() with a speaker, secrets under the host gossip driver",
  params: [
    { key: "owner", label: "Whose secret", type: "npc", default: "victor" },
    { key: "relation", label: "Secret: relation", type: "text", default: "plans" },
    { key: "object", label: "Secret: object", type: "text", default: "selling_apartments" },
    { key: "keeper", label: "Overhears and promises to keep it", type: "npc", default: "owen" },
    { key: "leaker", label: "Also overhears, made no promise", type: "npc", default: "rosa", allowNone: true },
    { key: "bystander", label: "Keeper is then asked by", type: "npc", default: "jonah" },
    { key: "followHours", label: "Then let the town run (h)", type: "number", default: 24, min: 0, max: 168 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    const fact = { subject: p.owner, relation: p.relation, object: p.object };
    if (!sim.pulse.beliefs(p.owner, fact).length) sim.link.call("scenario", sim.now, "believe", p.owner, { ...fact, secret: true }, { now: sim.now });
    const listeners = [p.keeper, ...(p.leaker ? [p.leaker] : [])];
    gather([p.owner, ...listeners, p.bystander], "diner", 2, Object.fromEntries(listeners.map((x) => [x, 4])));
    const ob = sim.link.call("scenario", sim.now, "observe", {
      text: `Overheard ${sim.nameOf(p.owner)} on the phone: ${p.relation.replace(/_/g, " ")} ${p.object.replace(/_/g, " ")}`,
      // No place: PULSE's event_act rule builds (actor, act, target | place | object), so a place would take the object's slot.
      facts: { actor: p.owner, act: p.relation, object: p.object },
      witnesses: listeners.map((x) => ({ id: x, distance: 4, sure: true })),
    }, { now: sim.now });
    line(`${listeners.map((x) => sim.nameOf(x)).join(" and ")} overhear it: ${ob.witnesses.map((w) => `${sim.nameOf(w.npcId)} ${w.noticed ? "noticed" : "missed it"}`).join(", ")}.`);
    const held = sim.pulse.beliefs(p.keeper, fact)[0];
    const kept = sim.link.attempt("scenario", sim.now, "believe", p.keeper, { ...fact, secret: true, confidence: held?.confidence ?? 0.9 }, { now: sim.now });
    line(kept.ok ? `${sim.nameOf(p.keeper)} promises to keep it: marked secret with believe({ secret: true }). Note: PULSE records this as source "backstory" (believe() has no "told in confidence" source).` : `Could not mark it secret: ${kept.error}`);
    const lineCheck = sim.pulse.checkLine({ text: `${sim.nameOf(p.owner)} is ${p.relation} ${p.object}`, facts: [fact] }, { speaker: p.keeper });
    line(`checkLine as ${sim.nameOf(p.keeper)} stating it: ${lineCheck.ok ? "allowed" : `blocked (${lineCheck.rule}): ${lineCheck.reason}`}`);
    const ask = sim.link.call("scenario", sim.now, "inform", p.bystander, { from: p.keeper, ...fact }, { now: sim.now });
    line(`${sim.nameOf(p.bystander)} asks; ${sim.nameOf(p.keeper)} tries to answer: ${describeInform(sim, ask)}`);
    table(beliefTable(sim, "Right after", fact));
    follow(p.followHours);
    table(beliefTable(sim, `After ${p.followHours} h`, fact));
    const blocked = sim.log.filter((l) => l.kind === "blocked" && l.now > sim.now - p.followHours - 0.01 && l.text.includes("secret")).length;
    line(`Gossip attempts PULSE blocked as secret during that time: ${blocked}.`);
  },
};

const suspicion: ScenarioDef = {
  id: "suspicion",
  name: "Suspicion",
  summary: "An NPC keeps seeing someone behave oddly. Each sighting is new, independent evidence; the inferred belief 'is suspicious' grows.",
  tests: "observe() at a distance (notice chance), the world card's custom imply rule, inferred beliefs at 0.3 weight, independent origins accumulating",
  params: [
    { key: "suspect", label: "Suspect", type: "npc", default: "theo" },
    { key: "observer", label: "Observer", type: "npc", default: "carmen" },
    { key: "place", label: "Where", type: "zone", default: "street" },
    { key: "act", label: "What they do", type: "text", default: "lurk" },
    { key: "sightings", label: "Sightings", type: "number", default: 4, min: 1, max: 12 },
    { key: "distance", label: "Distance (m)", type: "number", default: 24, min: 0, max: 40 },
    { key: "hoursBetween", label: "Hours between sightings", type: "number", default: 3, min: 0.25, max: 48, step: 0.25 },
  ],
  run({ sim, p, line, table, gather, follow }) {
    const rows: Array<Array<string | number>> = [];
    for (let i = 1; i <= p.sightings; i++) {
      gather([p.suspect, p.observer], p.place, 1, { [p.observer]: p.distance, [p.suspect]: 0 });
      const r = sim.link.call("scenario", sim.now, "observe", {
        text: `${sim.nameOf(p.suspect)} ${p.act.replace(/_/g, " ")} near ${ZONE[p.place].name}`,
        facts: { actor: p.suspect, act: p.act, place: p.place, tags: ["suspicious"] },
        witnesses: [{ id: p.observer, distance: p.distance }],
      }, { now: sim.now });
      const w = r.witnesses[0];
      const b = sim.pulse.beliefs(p.observer, { subject: p.suspect, relation: "is", object: "suspicious" })[0];
      rows.push([i, sim.clockLabel(), w.noticed ? "yes" : "no", w.chance ?? "", b?.confidence ?? 0, b?.origins.length ?? 0, b?.source ?? ""]);
      line(`Sighting ${i}: ${w.noticed ? "noticed" : "missed"} (chance ${w.chance}); belief "${sim.nameOf(p.suspect)} is suspicious" now ${b?.confidence ?? 0}.`);
      if (i < p.sightings) follow(p.hoursBetween);
    }
    table({ title: `${sim.nameOf(p.observer)}'s suspicion, sighting by sighting`, columns: ["#", "when", "noticed", "notice chance", "confidence", "origins", "source"], rows });
    table(beliefTable(sim, "Who thinks the suspect is suspicious", { subject: p.suspect, relation: "is", object: "suspicious" }));
  },
};

const absence: ScenarioDef = {
  id: "absence",
  name: "Absence",
  summary: "The player leaves town for several days while NPCs carry on. What changed?",
  tests: "tickAll() over days (loneliness with absence, emotion decay, promise expiry), pollInitiations() while the player is away, memory strength decay",
  params: [
    { key: "days", label: "Days away", type: "number", default: 3, min: 1, max: 30 },
    { key: "playerAway", label: "Player is out of town (no witnessing)", type: "boolean", default: true },
  ],
  run({ sim, p, line, table, follow }) {
    const now0 = sim.now;
    const ids = sim.allNpcIds().filter((id) => sim.isResident(id));
    const before = Object.fromEntries(ids.map((id) => [id, digest(sim, id)]));
    const logStart = sim.log.length;
    const inbox0 = sim.host.inbox.length;
    if (p.playerAway) sim.host.player.away = true;
    follow(p.days * 24);
    sim.host.player.away = false;
    const rows = ids.map((id) => {
      const a = before[id], b = digest(sim, id);
      return [sim.nameOf(id), `${a.emotion} → ${b.emotion}`, `${a.lonely} → ${b.lonely}`, `${a.relationship} → ${b.relationship}`, `${a.beliefs} → ${b.beliefs}`, `${a.episodes} → ${b.episodes}`, `${a.people} → ${b.people}`, `${a.topMemory} → ${b.topMemory}`];
    });
    table({ title: `${p.days} days (from ${sim.clockLabel(now0)})`, columns: ["NPC", "emotion", "lonely", "relationship with you", "beliefs", "episodes", "people known", "strongest memory strength"], rows });
    const newLog = sim.log.slice(logStart);
    const count = (k: string) => newLog.filter((l) => l.kind === k).length;
    line(`While you were away: ${count("chat")} chats, ${count("rumour")} rumours passed on, ${count("blocked")} tellings PULSE blocked, ${count("acquaintance")} new acquaintances, ${sim.host.inbox.length - inbox0} messages to you, ${count("visitor")} visitor arrivals/departures.`);
  },
};

const acquaintance: ScenarioDef = {
  id: "acquaintance",
  name: "New acquaintance",
  summary: "Two NPCs who have never met keep running into each other. Whether they talk is PULSE's call each time; familiarity grows by the host social rule.",
  tests: "decide('social_preference') each meeting, observe() of the chat, setPerson acquaintance → friend (host rule), trust in a stranger defaulting to the trust slider",
  params: [
    { key: "a", label: "First NPC", type: "npc", default: "quinn" },
    { key: "b", label: "Second NPC", type: "npc", default: "ivy" },
    { key: "place", label: "Where they meet", type: "zone", default: "park" },
    { key: "forget", label: "Make sure they start as strangers", type: "boolean", default: true },
    { key: "meetings", label: "Meetings", type: "number", default: 4, min: 1, max: 20 },
    { key: "hoursBetween", label: "Hours between meetings", type: "number", default: 24, min: 1, max: 72 },
    { key: "closenessPerMeeting", label: "Scenario rule: closeness per good meeting", type: "number", default: 12, min: 0, max: 50 },
    { key: "shareNews", label: "They pass on news when they talk (host gossip)", type: "boolean", default: true },
  ],
  run({ sim, p, line, table, gather, follow }) {
    if (p.forget) {
      sim.link.call("scenario", sim.now, "setPerson", p.a, p.b, null);
      sim.link.call("scenario", sim.now, "setPerson", p.b, p.a, null);
    }
    const trustSlider = sim.pulse.getNpc(p.a).profile.personality.trust;
    line(`${sim.nameOf(p.a)} knows ${sim.nameOf(p.b)}? ${sim.pulse.people(p.a)[p.b] ? "yes" : `no (PULSE will weigh what they say by ${sim.nameOf(p.a)}'s trust slider, ${trustSlider})`}`);
    const rows: Array<Array<string | number>> = [];
    for (let i = 1; i <= p.meetings; i++) {
      gather([p.a, p.b], p.place, 1, { [p.a]: 1, [p.b]: 1 });
      const key = `meet|${p.a}|${p.b}|${i}`;
      const da = sim.link.call("scenario", sim.now, "decide", p.a, "social_preference", { key }, { now: sim.now });
      const db = sim.link.call("scenario", sim.now, "decide", p.b, "social_preference", { key }, { now: sim.now });
      const talked = da.choice === "social" && db.choice === "social";
      if (talked) {
        const rng = new Rng(sim.host.rng);
        sim.chat(p.a, p.b, p.place, rng, { gossip: p.shareNews });
        sim.host.rng = rng.state;
        for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) {
          const e = sim.pulse.people(x)[y];
          if (e) sim.link.call("scenario", sim.now, "setPerson", x, y, { closeness: Math.min(100, (e.closeness ?? 0) + p.closenessPerMeeting) });
        }
      }
      const ea = sim.pulse.people(p.a)[p.b], eb = sim.pulse.people(p.b)[p.a];
      rows.push([i, sim.clockLabel(), `${da.choice} (${da.probability})`, `${db.choice} (${db.probability})`, talked ? "talked" : "kept apart", JSON.stringify(ea ?? null), JSON.stringify(eb ?? null)]);
      if (i < p.meetings) follow(p.hoursBetween);
    }
    table({ title: "Meetings", columns: ["#", "when", `${sim.nameOf(p.a)} decides`, `${sim.nameOf(p.b)} decides`, "result", `${sim.nameOf(p.a)}'s entry`, `${sim.nameOf(p.b)}'s entry`], rows });
    const about = (x: string, y: string) => sim.pulse.beliefs(x, { subject: y }).map((b) => `${sim.factText(b)} ${b.confidence}`).join("; ") || "nothing";
    line(`${sim.nameOf(p.a)} believes about ${sim.nameOf(p.b)}: ${about(p.a, p.b)}. ${sim.nameOf(p.b)} about ${sim.nameOf(p.a)}: ${about(p.b, p.a)}.`);
  },
};

export const SCENARIOS: ScenarioDef[] = [theft, rumour, lying, argument, gift, secret, suspicion, absence, acquaintance];
export const SCENARIO = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<string, ScenarioDef>;

// ---------- helpers ----------
function describeInform(sim: { nameOf(id: string): string }, r: { ok: boolean; rule?: string; reason?: string; beliefs?: any[]; source?: string; weight?: number; duplicate?: boolean }): string {
  if (!r.ok) return `PULSE refused (rule ${r.rule}): ${r.reason}`;
  if (r.duplicate) return "duplicate event, ignored";
  const b = r.beliefs?.[0];
  if (!b) return "no belief change";
  return `${b.change}${b.effect ? ` / ${b.effect}` : ""}, confidence ${b.before ?? 0} → ${b.confidence} (source ${r.source}, weight ${r.weight})`;
}

function digest(sim: import("../sim/simulation").Simulation, id: string) {
  const e = sim.pulse.getEmotion(id, { now: sim.now });
  const mem = sim.pulse.recall(id, { now: sim.now, subject: null, limit: 1, minStrength: 0 })[0];
  return {
    emotion: e.label,
    lonely: Math.round(e.values.lonely ?? 0),
    relationship: Math.round(sim.pulse.getNpc(id).relationship.value),
    beliefs: sim.pulse.beliefs(id, { includeLies: true }).length,
    episodes: sim.pulse.recall(id, { now: sim.now, subject: null, kinds: ["episode"], limit: 1000, minStrength: 0 }).length,
    people: Object.keys(sim.pulse.people(id)).length,
    topMemory: mem ? Math.round(mem.strength) : 0,
  };
}

export { holdersOf };
