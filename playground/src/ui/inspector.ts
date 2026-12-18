// The NPC inspector. Every value shown comes from a PULSE read call (getNpc, getEmotion, beliefs, recall, people,
// inspectInitiation, ...) or from the trace of PULSE calls (PulseLink), and is labelled with where it came from.
// The only game-side data shown is the NPC's identity card and routine, labelled GAME.
import type { Belief, Recalled } from "pulse-npc";
import type { Simulation } from "../sim/simulation";
import { hasCapability } from "../pulse/capabilities";
import { ZONE } from "../world/town";
import { h, badge, bar, table, json, section, note, round } from "./dom";

export const INSPECTOR_TABS = ["Overview", "Beliefs", "Memories", "People", "Intentions", "Activity", "Raw"] as const;
export type InspectorTab = (typeof INSPECTOR_TABS)[number];

export interface InspectorState {
  tab: InspectorTab;
  beliefFilter: string;
  includeLies: boolean;
  minConfidence: number;
}

/** Where a belief came from, in the terms the user asked for: supplied by the game, told by the player, or learned by the NPC. */
export function beliefOrigin(b: Belief): { label: string; kind: string; detail: string } {
  if (b.source === "backstory") return { label: "GAME", kind: "game", detail: "supplied by the game: registerNpc / believe() (backstory, story fact or scenario setup)" };
  if (b.source === "system") return { label: "GAME", kind: "game", detail: "the game's own word: inform(source: 'system')" };
  if (b.from === "player") return { label: "PLAYER", kind: "player", detail: `told by the player (${b.source})` };
  if (b.source === "saw") return { label: "LEARNED", kind: "learned", detail: "seen first-hand: observe()" };
  if (b.source === "inferred") return { label: "LEARNED", kind: "learned", detail: `worked out by PULSE's imply rule ${b.rule}` };
  return { label: "LEARNED", kind: "learned", detail: `${b.source} from another NPC (${b.from})` };
}

export function renderInspector(sim: Simulation, id: string | null, st: InspectorState, select: (id: string) => void): HTMLElement {
  if (!id || !sim.pulse.hasNpc(id)) {
    return h("div", { class: "empty" }, note("Click an NPC on the map, in the log, or in the Town tab to inspect its PULSE state."));
  }
  const now = sim.now;
  const def = sim.def(id);
  const vis = sim.host.visitors.present[id];
  const snap = sim.pulse.getNpc(id);
  const emo = sim.pulse.getEmotion(id, { now });
  const pos = sim.host.pos[id];
  const head = h("div", { class: "insp-head" },
    h("div", { class: "insp-name" }, snap.name ?? id, " ", h("span", { class: "muted" }, `(${id})`)),
    h("div", {}, badge(`${emo.label}`, "emotion"), " ", badge(pos ? (pos.zone === "away" ? "out of town" : ZONE[pos.zone]?.name ?? pos.zone) : "?", "place"), " ", badge(pos?.doing ?? "", "doing"),
      vis ? [" ", badge(vis.tier === "returning" ? "visitor: dormant between visits" : "visitor: transient", "tier")] : [" ", badge("resident: full PULSE record", "tier")]),
    def ? h("div", { class: "bio" }, badge("GAME"), ` ${def.age}, ${def.job}. Lives at ${ZONE[def.home].name}. ${def.bio}`) : vis ? h("div", { class: "bio" }, badge("GAME"), " A visitor.") : null,
  );
  const tabs = h("div", { class: "subtabs" }, INSPECTOR_TABS.map((t) => h("button", { class: t === st.tab ? "on" : "", onclick: () => { st.tab = t; sim.emit(); } }, t)));
  const body = h("div", { class: "insp-body" });
  const nm = (x: string | null | undefined) => (x ? (sim.pulse.hasNpc(x) ? h("a", { href: "#", onclick: (e: Event) => { e.preventDefault(); select(x); } }, sim.nameOf(x)) : sim.nameOf(x)) : "");
  switch (st.tab) {
    case "Overview": {
      const op = sim.pulse.opinionOf(id, { now });
      const sum = sim.pulse.memorySummary(id, { now });
      const ex = sim.pulse.explain(id, { now });
      const att = sim.pulse.attitudes(id);
      body.append(
        section("Personality (PULSE profile, permanent)",
          h("div", { class: "kv" }, "Preset: ", h("b", {}, snap.profile.presetId), " · Traits: ", snap.profile.traits.join(", ") || "none"),
          h("div", { class: "sliders" }, Object.entries(snap.profile.personality).map(([k, v]) => h("div", { class: "slider-row" }, h("span", {}, k), bar(v, 100, String(v))))),
          json(snap.profile.communication, "Communication tendencies", `comm-${id}`),
          json(att, "Attitudes to action tags (attitudes())", `att-${id}`),
        ),
        section("Emotional state (getEmotion)",
          h("div", { class: "kv" }, `Dominant: ${emo.emotion} ${round(emo.intensity, 1)} · mood ${round(emo.mood, 1)} · shown as: ${emo.mode} (visibility ${emo.visibility})`),
          h("div", { class: "sliders" }, Object.entries(emo.values).map(([k, v]) => h("div", { class: "slider-row" }, h("span", {}, k), bar(v, 100, String(round(v, 1)), `emo-${k}`)))),
        ),
        section("Relationship with the player (2.1)",
          h("div", { class: "kv" }, `Relationship ${round(snap.relationship.value, 1)}, trust ${round(snap.relationship.trust, 1)} · opinionOf: `, h("b", {}, op.label), ` (${round(op.value, 1)})`),
          table(Object.keys(sum), [Object.values(sum).map((v) => round(Number(v), 2))]),
          json(ex.modifiers, "Decision modifiers right now (explain())", `ex-${id}`),
          snap.contact.lastAt == null ? note("No contact with the player yet: PULSE grows loneliness only while someone it has talked to stays away.", "info") : h("div", { class: "kv" }, `Last contact ${sim.clockLabel(snap.contact.lastAt)}`),
        ),
      );
      break;
    }
    case "Beliefs": {
      const all = sim.pulse.beliefs(id, { includeLies: st.includeLies, minConfidence: st.minConfidence });
      const f = st.beliefFilter.trim().toLowerCase();
      const list = f ? all.filter((b) => `${b.subject} ${b.relation} ${b.object ?? ""} ${sim.factText(b)} ${b.tags.join(" ")} ${b.source}`.toLowerCase().includes(f)) : all;
      const counts = all.reduce((m, b) => ((m[beliefOrigin(b).label] = (m[beliefOrigin(b).label] ?? 0) + 1), m), {} as Record<string, number>);
      body.append(
        h("div", { class: "filters" },
          h("input", { placeholder: "filter (name, relation, tag, source)", value: st.beliefFilter, oninput: (e: Event) => { st.beliefFilter = (e.target as HTMLInputElement).value; sim.emit(); } }),
          h("label", {}, h("input", { type: "checkbox", checked: st.includeLies, onchange: (e: Event) => { st.includeLies = (e.target as HTMLInputElement).checked; sim.emit(); } }), " show lies (includeLies)"),
          h("label", {}, " min confidence ", h("input", { type: "number", min: 0, max: 1, step: 0.05, value: st.minConfidence, onchange: (e: Event) => { st.minConfidence = Number((e.target as HTMLInputElement).value); sim.emit(); } })),
        ),
        h("div", { class: "kv" }, `${all.length} beliefs (PULSE beliefs()). `, Object.entries(counts).map(([k, v]) => [badge(k), ` ${v} `])),
        note(["Provenance: ", badge("GAME"), " supplied by the game (backstory / system); ", badge("PLAYER"), " told by you; ", badge("LEARNED"), " the NPC's own sightings, inferences, or hearsay from other NPCs. Origins are PULSE's independent-evidence keys: npc:memory for a sighting, a teller's id for hearsay with nothing behind it."]),
        table(["belief", "confidence", "provenance", "source", "from", "origins", "evidence", "flags", "updated"], list.map((b) => {
          const o = beliefOrigin(b);
          return [
            h("span", { title: `${b.id}: ${b.subject} ${b.negated ? "not " : ""}${b.relation} ${b.object ?? ""}` }, sim.factText(b), b.tags.length ? h("span", { class: "tags" }, ` [${b.tags.join(", ")}]`) : null),
            bar(b.confidence, 1, String(b.confidence)),
            h("span", { title: o.detail }, badge(o.label, o.kind)),
            b.source,
            nm(b.from),
            h("span", { class: "mono small" }, b.origins.join(" ")),
            b.evidence,
            [b.locked && badge("locked"), b.secret && badge("secret"), b.isLie && badge(b.exposed ? "lie exposed" : "lie"), b.rule && h("span", { class: "small" }, ` rule ${b.rule}`)],
            sim.clockLabel(b.updatedAt),
          ];
        })),
      );
      break;
    }
    case "Memories": {
      const eps = sim.pulse.recall(id, { now, subject: null, kinds: ["episode"], limit: 400, minStrength: 0 }).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
      const rel = sim.pulse.recall(id, { now, limit: 400, minStrength: 0 }).filter((m) => m.kind !== "episode").sort((a, b) => b.at - a.at);
      const facts = sim.pulse.facts(id);
      const epRow = (m: Recalled) => [sim.clockLabel(m.at), m.summary, badge(m.data?.source ?? "?", m.data?.source ?? "src"), nm(m.data?.from), round(m.strength, 1), m.importance, h("span", { class: "small" }, (m.tags ?? []).join(", ")), json(m.data, "data", `ep-${id}-${m.id}`)];
      body.append(
        section(`Episode memories (${eps.length}, recall kinds: episode, any subject)`,
          note("Episodes are what observe() and inform() store (3.0). They do not count toward the NPC's feelings about the player."),
          table(["when", "summary", "source", "from", "strength", "importance", "tags", ""], eps.slice(0, 120).map(epRow)),
          eps.length > 120 ? note(`Showing the newest 120 of ${eps.length}.`) : null),
        section(`Relationship memories (${rel.length}, 2.1, about the player)`,
          rel.length ? table(["when", "kind", "summary", "strength", "importance", ""], rel.map((m) => [sim.clockLabel(m.at), m.kind, m.summary, round(m.strength, 1), m.importance, json(m.data, "data", `rm-${id}-${m.id}`)])) : note("None yet: talk to this NPC, give a gift, or let it witness something you do.")),
        section("Facts about the player (facts())", Object.keys(facts).length ? table(["key", "value"], Object.entries(facts).map(([k, v]) => [k, String(v)])) : note("None.")),
      );
      break;
    }
    case "People": {
      const people = sim.pulse.people(id);
      const rows = Object.entries(people).sort((a, b) => (b[1].closeness ?? 0) - (a[1].closeness ?? 0));
      const knownBy = sim.allNpcIds().filter((o) => o !== id && sim.pulse.people(o)[id]);
      const strangers = sim.allNpcIds().filter((o) => o !== id && !people[o]);
      const slider = snap.profile.personality.trust;
      body.append(
        note(["PULSE ", h("code", {}, "people()"), " values. PULSE uses trust to weigh what each person tells this NPC, and tie/closeness for how much they stand out. PULSE never changes them itself: changes come from the game's starting ties, the host social rules (", badge("HOST"), ") and scenarios."], "limit"),
        section(`Knows ${rows.length}`, table(["person", "tie", "trust", "closeness", "hearsay weight (0.4 × trust)"], rows.map(([o, p]) => [nm(o), p.tie ?? "", p.trust != null ? bar(p.trust, 100, String(p.trust)) : `(slider ${slider})`, bar(p.closeness ?? 0, 100, String(p.closeness ?? 0)), round(0.4 * ((p.trust ?? slider) / 100), 3)]))),
        section(`Strangers (${strangers.length})`, h("div", { class: "small" }, `Never met: ${strangers.map((s) => sim.nameOf(s)).join(", ") || "nobody"}. Their word is weighed by this NPC's trust slider (${slider}).`)),
        section(`Known by ${knownBy.length}`, h("div", { class: "small" }, knownBy.map((o, i) => [i ? ", " : "", nm(o), ` (${sim.pulse.people(o)[id].tie ?? "?"})`]))),
      );
      break;
    }
    case "Intentions": {
      const hasIntentions = hasCapability(sim.pulse, "intentions");
      const insp = sim.pulse.inspectInitiation(id, { now });
      const pending = sim.pulse.pendingInitiation(id);
      const promises = sim.pulse.recall(id, { now, kinds: ["promise"], limit: 20, minStrength: 0 });
      const conv = sim.pulse.currentConversation(id);
      const block = def?.routine.find((b) => sim.hour >= b.from && sim.hour < b.to);
      body.append(
        hasIntentions ? note("This PULSE version has an intentions API; the playground does not render it yet.", "warn") : note(["NPC intentions and goals are PULSE 3.0 build step 3 and ", h("b", {}, "not in the installed PULSE"), ". Nothing here is invented: below are the 2.1 engine's own forward-looking state (whether and how it would contact the player, open promises), labelled as such."], "limit"),
        section("Would it reach out to the player now? (inspectInitiation, 2.1)",
          h("div", { class: "kv" }, `State: ${insp.state} · slot ${insp.slot} · daily cap ${insp.limits?.dailyCap} · min gap ${round(insp.limits?.minGapHours ?? 0, 1)} h · drive ${round(insp.limits?.drive ?? 0, 2)}${insp.rule ? ` · blocked by rule ${insp.rule}` : ""}`),
          table(["thread", "category", "score", "reasons"], (insp.candidates ?? []).map((c: any) => [c.threadId, c.category, round(c.score, 2), h("span", { class: "small" }, c.reasons.map((r: any) => `${r[0]} ${round(r[1], 2)}`).join(", "))])),
          json(insp.blocked, "Blocked threads and why", `blk-${id}`)),
        section("Pending message to the player (pendingInitiation)", pending ? h("div", {}, `Thread ${pending.threadId}, sent ${sim.clockLabel(pending.sentAt)}, unanswered.`) : note("None.")),
        section("Open promises (recall kinds: promise)", promises.length ? table(["summary", "data"], promises.map((m) => [m.summary, json(m.data, "data")])) : note("None.")),
        section("Conversation in progress", conv ? json(conv, "currentConversation()", `conv-${id}`) : note("None.")),
        section("Routine (GAME)", def ? h("div", { class: "small" }, badge("GAME"), ` Now: ${block?.place ?? "?"} (${block?.from}:00 to ${block?.to}:00). `, def.routine.map((b) => `${b.from}-${b.to} ${b.place}`).join(" · "), `. "social" blocks ask PULSE decide('social_preference').`) : note("Visitor: fixed visit window.")),
      );
      break;
    }
    case "Activity": {
      const trace = sim.link.traceFor(id, 150);
      const obs = sim.pulse.recall(id, { now, subject: null, kinds: ["episode"], limit: 400, minStrength: 0 }).filter((m) => m.data?.source === "saw").sort((a, b) => b.at - a.at).slice(0, 15);
      const decisions = trace.filter((t) => ["decide", "react", "reactAll", "interact", "chooseOption", "startConversation"].includes(t.method)).slice(0, 25);
      const summarise = (t: (typeof trace)[number]): string => {
        const r: any = t.result;
        if (t.error) return `error: ${t.error}`;
        if (t.method === "decide") return `${(t.args[1] as string)}: ${r.choice}${r.probability != null ? ` (p ${r.probability})` : ""}${r.probabilities ? ` ${JSON.stringify(r.probabilities)}` : ""}`;
        if (t.method === "reactAll") { const mine = (r as any[]).find((x) => x.npcId === id); return mine ? `${mine.action}: ${mine.reaction}, stance ${mine.stance}, ${mine.behaviour}${mine.lines[0] ? `, "${mine.lines[0]}"` : ""}` : ""; }
        if (t.method === "react") return `${r.action}: ${r.reaction}, stance ${r.stance}, ${r.behaviour}`;
        if (t.method === "interact") return `${t.args[1]}: ${r.outcome}, "${r.text}"`;
        if (t.method === "inform") return r.ok ? `${r.npcId === id ? "heard" : "told"} ${sim.factText(t.args[1] as any)}: ${r.beliefs?.[0]?.change ?? ""} ${r.beliefs?.[0]?.confidence ?? ""}` : `refused (${r.rule})`;
        if (t.method === "observe") { const w = (r.witnesses as any[]).find((x) => x.npcId === id); return `${r.text ?? ""}: ${w?.noticed ? "noticed" : w?.duplicate ? "duplicate" : `missed (chance ${w?.chance})`}`; }
        if (t.method === "setPerson") return `${JSON.stringify(t.args[2])}`;
        return "";
      };
      body.append(
        section("Recent observations (episodes with source 'saw')", obs.length ? table(["when", "what", "strength"], obs.map((m) => [sim.clockLabel(m.at), m.summary, round(m.strength, 1)])) : note("Nothing seen yet.")),
        section("Recent decisions and reactions (from the PULSE call trace)", decisions.length ? table(["when", "asked by", "call", "PULSE answered", ""], decisions.map((t) => [sim.clockLabel(t.now), badge(t.origin.toUpperCase(), t.origin), t.method, summarise(t), json({ args: t.args, result: t.result }, "raw", `tr-${t.seq}`)])) : note("None yet.")),
        section("Interaction history (every traced PULSE call involving this NPC)", table(["when", "asked by", "call", "summary", ""], trace.slice(0, 80).map((t) => [sim.clockLabel(t.now), badge(t.origin.toUpperCase(), t.origin), t.method, summarise(t), json({ args: t.args, result: t.result }, "raw", `tr-${t.seq}`)]))),
      );
      break;
    }
    case "Raw": {
      const rec = sim.pulse.exportNpc(id);
      const size = JSON.stringify(rec).length;
      body.append(
        h("div", { class: "kv" }, `exportNpc() size: ${size.toLocaleString()} bytes · memories ${snap.memoryCount} · beliefs ${snap.beliefCount ?? 0}`),
        json(snap, "getNpc()", `raw-get-${id}`),
        json(sim.pulse.beliefs(id, { includeLies: true }), "beliefs({ includeLies: true })", `raw-bel-${id}`),
        json(rec, "exportNpc() (what a save holds)", `raw-exp-${id}`),
      );
      break;
    }
  }
  return h("div", { class: "inspector" }, head, tabs, body);
}
