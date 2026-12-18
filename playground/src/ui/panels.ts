// Side panels: Player (talk, tell, give, objects, inbox, game events), Scenarios, Town (settings and roster) and PULSE
// (version, capabilities, the call trace).
import type { ConversationView } from "pulse-npc";
import type { Simulation } from "../sim/simulation";
import { INTENTS, ACTIVITIES, talk, tell, giveGift, useObject, announce, startConversation, choose, endConversation, openMessage, nearestNpc, nearestObject, teleportPlayer, type Intent, type Fact } from "../sim/player";
import { SCENARIOS, SCENARIO } from "../scenarios/library";
import { defaults, runScenario, rerunAndCompare, type ScenarioReport, type Params } from "../scenarios/framework";
import type { Snapshot } from "../sim/simulation";
import { detectCapabilities } from "../pulse/capabilities";
import { ZONES, ZONE, zoneAt, OBJECTS } from "../world/town";
import { h, badge, table, json, section, note, select, round } from "./dom";

export interface UiState {
  selected: string | null;
  talkTo: string | null;
  conversation: { npcId: string; view: ConversationView; history: string[] } | null;
  intent: Intent;
  activity: string;
  fact: Fact & { asEvidence: boolean; to: string };
  giftItem: string;
  giftValue: "minor" | "moderate" | "major";
  noticeFact: Fact;
  scenarioId: string;
  scenarioParams: Record<string, Params>;
  lastScenario: { report: ScenarioReport; before: Snapshot; same?: boolean } | null;
  traceFilter: string;
  message: string;
}

export function initialUi(): UiState {
  return {
    selected: null, talkTo: null, conversation: null, intent: "greet", activity: "coffee",
    fact: { subject: "victor", relation: "is", object: "in_debt", negated: false, asEvidence: false, to: "" },
    giftItem: "flowers", giftValue: "moderate", noticeFact: { subject: "festival", relation: "is", object: "on_saturday" },
    scenarioId: SCENARIOS[0].id, scenarioParams: {}, lastScenario: null, traceFilter: "", message: "",
  };
}

function npcOptions(sim: Simulation, extra: Array<[string, string]> = []): Array<[string, string]> {
  return [...extra, ...sim.allNpcIds().map((id) => [id, sim.nameOf(id)] as [string, string])];
}
function factEditor(sim: Simulation, f: Fact, onchange: () => void) {
  const subj = select(npcOptions(sim, [["player", "the player"]]).concat([["__other", "something else…"]]), sim.pulse.hasNpc(f.subject) || f.subject === "player" ? f.subject : "__other", (v) => {
    if (v !== "__other") f.subject = v;
    onchange();
  });
  const other = h("input", { size: 10, value: sim.pulse.hasNpc(f.subject) || f.subject === "player" ? "" : f.subject, placeholder: "subject", onchange: (e: Event) => { f.subject = (e.target as HTMLInputElement).value.trim() || f.subject; onchange(); } });
  return h("span", { class: "fact-editor" }, subj, other,
    h("label", {}, h("input", { type: "checkbox", checked: !!f.negated, onchange: (e: Event) => { f.negated = (e.target as HTMLInputElement).checked; } }), " not"),
    h("input", { size: 9, value: f.relation, placeholder: "relation", onchange: (e: Event) => { f.relation = (e.target as HTMLInputElement).value.trim(); } }),
    h("input", { size: 12, value: f.object ?? "", placeholder: "object (optional)", onchange: (e: Event) => { f.object = (e.target as HTMLInputElement).value.trim() || undefined; } }),
    h("input", { size: 10, value: (f.tags ?? []).join(","), placeholder: "tags,comma", onchange: (e: Event) => { f.tags = (e.target as HTMLInputElement).value.split(",").map((t) => t.trim()).filter(Boolean); } }),
  );
}

// ---------- Player ----------
export function renderPlayer(sim: Simulation, ui: UiState, refresh: () => void): HTMLElement {
  const zone = zoneAt(sim.host.player.x, sim.host.player.y);
  const near = nearestNpc(sim);
  const obj = nearestObject(sim);
  const target = ui.talkTo && sim.pulse.hasNpc(ui.talkTo) ? ui.talkTo : near;
  const here = sim.npcsIn(zone.id);
  const guard = (fn: () => void) => () => {
    try {
      fn();
      ui.message = "";
    } catch (e) {
      ui.message = e instanceof Error ? e.message : String(e);
    }
    refresh();
  };
  const conv = ui.conversation;
  return h("div", { class: "panel" },
    ui.message ? note(ui.message, "warn") : null,
    section("Where you are",
      h("div", { class: "kv" }, sim.host.player.away ? "Out of town." : `${zone.name}. Here: ${here.map((i) => sim.nameOf(i)).join(", ") || "nobody"}.`),
      h("div", { class: "small muted" }, "Move with WASD / arrow keys. E talks to the nearest person or uses the nearest object. Or jump:"),
      h("div", { class: "buttons" }, ZONES.filter((z) => z.kind !== "home").map((z) => h("button", { onclick: () => teleportPlayer(sim, z.id) }, z.name))),
    ),
    obj ? section(`Object: ${obj.name}`, h("div", { class: "buttons" }, obj.actions.map((a) => h("button", {
      onclick: guard(() => useObject(sim, obj.id, a.id, a.id === "post_notice" ? { fact: { ...ui.noticeFact } } : undefined)),
    }, a.label))), obj.id === "notice_board" ? h("div", {}, "Notice says: ", factEditor(sim, ui.noticeFact, refresh)) : null) : null,
    section(`Talk ${target ? `to ${sim.nameOf(target)}` : ""}`,
      h("div", { class: "row" }, "To: ", select(npcOptions(sim, [["", near ? `nearest (${sim.nameOf(near)})` : "nearest (nobody close)"]]), ui.talkTo ?? "", (v) => { ui.talkTo = v || null; refresh(); }),
        " ", select(INTENTS.map((i) => [i, i]), ui.intent, (v) => { ui.intent = v as Intent; refresh(); }),
        ui.intent === "hangout" ? select(ACTIVITIES.map((a) => [a, a]), ui.activity, (v) => { ui.activity = v; }) : null,
        h("button", { disabled: !target, onclick: guard(() => { const r = talk(sim, target!, ui.intent, ui.intent === "hangout" ? { activity: ui.activity } : ui.intent === "favour" ? { size: "small" } : ui.intent === "apologise" ? { severity: 40, sincerity: 70 } : {}); ui.message = `${sim.nameOf(target!)}: "${r.text}" (${r.outcome})`; }) }, "Say it"),
        h("button", { disabled: !target, onclick: guard(() => { const v = startConversation(sim, target!); ui.conversation = v.ok === false ? null : { npcId: target!, view: v, history: [] }; if (v.ok === false) ui.message = `No conversation: ${v.reason}`; }) }, "Start a conversation")),
      h("div", { class: "small muted" }, "interact() outcomes and lines come straight from PULSE; the reply appears in the log and above."),
    ),
    conv ? section(`Conversation with ${sim.nameOf(conv.npcId)} (${conv.view.threadId})`,
      conv.history.map((l) => h("div", { class: "conv-line small muted" }, l)),
      conv.view.remark ? h("div", { class: "conv-npc" }, h("i", {}, conv.view.remark)) : null,
      conv.view.playerLine ? h("div", { class: "conv-you" }, `You: ${conv.view.playerLine}`) : null,
      h("div", { class: "conv-npc" }, `${sim.nameOf(conv.npcId)}: ${conv.view.npcText}`),
      h("div", { class: "buttons col" }, (conv.view.options ?? []).map((o) => h("button", {
        onclick: guard(() => {
          conv.history.push(`${sim.nameOf(conv.npcId)}: ${conv.view.npcText}`, `You (${o.style}): ${o.text}`);
          const r = choose(sim, conv.npcId, o.id);
          if (r.ended) { ui.message = `Conversation ended (${r.result}): "${r.closingText ?? ""}"`; ui.conversation = null; } else if (r.view) conv.view = r.view;
        }),
      }, `${o.text} `, h("span", { class: "small muted" }, `[${o.style}]`))),
      h("button", { class: "danger", onclick: guard(() => { endConversation(sim, conv.npcId); ui.conversation = null; }) }, "Walk away")),
    ) : null,
    section("Tell someone something",
      h("div", { class: "row" }, "To: ", select(npcOptions(sim, [["", target ? `nearest (${sim.nameOf(target)})` : "nearest"]]), ui.fact.to, (v) => { ui.fact.to = v; })),
      h("div", { class: "row" }, factEditor(sim, ui.fact, refresh)),
      h("div", { class: "row" },
        h("label", {}, h("input", { type: "checkbox", checked: ui.fact.asEvidence, onchange: (e: Event) => { ui.fact.asEvidence = (e.target as HTMLInputElement).checked; } }), " show proof (source 'saw' instead of hearsay)"),
        h("button", { onclick: guard(() => { const to = ui.fact.to || target; if (!to) throw new Error("Nobody to tell: pick someone or walk up to them."); const r = tell(sim, to, ui.fact, { asEvidence: ui.fact.asEvidence }); ui.message = r.ok ? `${sim.nameOf(to)}: ${r.beliefs?.[0]?.change ?? "no change"}, confidence ${r.beliefs?.[0]?.confidence ?? "?"}` : `Refused: ${r.reason}`; }) }, "Tell (inform from: player)"),
        h("button", { onclick: guard(() => announce(sim, { ...ui.fact }, ui.fact.to ? [ui.fact.to] : "town")) }, ui.fact.to ? "Game announcement to them (source: system)" : "Game announcement to the town (source: system)")),
    ),
    section("Give a gift",
      h("div", { class: "row" }, select(sim.host.player.items.map((i) => [i, i]).concat([["__custom", "other…"]]) as Array<[string, string]>, sim.host.player.items.includes(ui.giftItem) ? ui.giftItem : "__custom", (v) => { if (v !== "__custom") ui.giftItem = v; }),
        h("input", { size: 8, placeholder: "item", value: sim.host.player.items.includes(ui.giftItem) ? "" : ui.giftItem, onchange: (e: Event) => { ui.giftItem = (e.target as HTMLInputElement).value.trim() || ui.giftItem; } }),
        select([["minor", "minor"], ["moderate", "moderate"], ["major", "major"]], ui.giftValue, (v) => { ui.giftValue = v as any; }),
        h("button", { disabled: !target, onclick: guard(() => { giveGift(sim, target!, ui.giftItem, ui.giftValue); }) }, `Give to ${target ? sim.nameOf(target) : "…"}`)),
    ),
    section("Town events (game-side stimuli and facts)",
      h("div", { class: "buttons" },
        h("button", { onclick: guard(() => townStimulus(sim, "power_cut", "diner", "The power cuts out at the diner")) }, "Power cut at the diner"),
        h("button", { onclick: guard(() => townStimulus(sim, "festival", "plaza", "A street festival starts in the plaza")) }, "Festival in the plaza"),
        h("button", { onclick: guard(() => townStimulus(sim, "storm", null, "A storm rolls over the town")) }, "Storm over town"),
      ),
      h("div", { class: "small muted" }, "Each applies a pack stimulus with updateEmotion() to the NPCs affected; PULSE scales it by personality."),
    ),
    section(`Inbox (${sim.host.inbox.filter((m) => !m.opened).length} unread)`,
      sim.host.inbox.length ? table(["when", "from", "kind", "message", ""], [...sim.host.inbox].map((m, i) => [m, i] as const).reverse().slice(0, 25).map(([m, i]) => [sim.clockLabel(m.at), sim.nameOf(m.npcId), m.kind, m.preview, m.opened ? "opened" : h("button", { onclick: guard(() => { const v = openMessage(sim, i); if (v.ok !== false) ui.conversation = { npcId: m.npcId, view: v, history: [] }; else ui.message = `Can't open: ${v.reason}`; }) }, "Open")])) : note("No messages. NPCs message you on their own (pollInitiations) once they have reasons to."),
    ),
  );
}

export function townStimulus(sim: Simulation, stimulus: string, zone: string | null, text: string) {
  const ids = zone ? sim.npcsIn(zone) : sim.presentIds().filter((id) => sim.host.pos[id].zone !== "away");
  for (const id of ids) sim.link.call(sim.origin("game"), sim.now, "updateEmotion", id, { type: stimulus, magnitude: 60 }, { now: sim.now });
  if (zone) sim.link.call(sim.origin("game"), sim.now, "observe", { text, facts: { actor: "town", act: stimulus, place: zone, tags: [] }, witnesses: ids.map((id) => ({ id, sure: true })) }, { now: sim.now });
  sim.addLog("event", `${text}. Stimulus "${stimulus}" applied to ${ids.length} NPC(s): ${ids.map((i) => sim.nameOf(i)).join(", ")}.`, ids, "GAME");
  sim.emit();
}

// ---------- Scenarios ----------
export function renderScenarios(sim: Simulation, ui: UiState, refresh: () => void, onRan: () => void): HTMLElement {
  const def = SCENARIO[ui.scenarioId];
  const params = (ui.scenarioParams[def.id] ??= defaults(def));
  const form = h("div", { class: "params" }, def.params.map((p) => {
    let input: HTMLElement;
    switch (p.type) {
      case "npc":
        input = select(npcOptions(sim, [...(p.allowNone ? [["", "(none)"] as [string, string]] : []), ...(p.allowPlayer ? [["player", "the player"] as [string, string]] : [])]).filter(([id]) => id === "" || id === "player" || sim.isResident(id)), params[p.key], (v) => { params[p.key] = v; });
        break;
      case "npcs": {
        const box = h("select", { multiple: true, size: 5, onchange: () => { params[p.key] = [...box.selectedOptions].map((o) => o.value); } }, sim.allNpcIds().filter((id) => sim.isResident(id)).map((id) => h("option", { value: id, selected: params[p.key].includes(id) }, sim.nameOf(id))));
        input = box;
        break;
      }
      case "zone":
        input = select(ZONES.map((z) => [z.id, z.name]), params[p.key], (v) => { params[p.key] = v; });
        break;
      case "number":
        input = h("input", { type: "number", value: params[p.key], min: p.min, max: p.max, step: p.step ?? 1, onchange: (e: Event) => { params[p.key] = Number((e.target as HTMLInputElement).value); } });
        break;
      case "boolean":
        input = h("input", { type: "checkbox", checked: params[p.key], onchange: (e: Event) => { params[p.key] = (e.target as HTMLInputElement).checked; } });
        break;
      case "select":
        input = select(p.options.map((o) => [o, o]), params[p.key], (v) => { params[p.key] = v; });
        break;
      default:
        input = h("input", { value: params[p.key], onchange: (e: Event) => { params[p.key] = (e.target as HTMLInputElement).value; } });
    }
    return h("label", { class: "param" }, h("span", {}, p.label, p.type === "npcs" ? h("span", { class: "small muted" }, " (Ctrl/Cmd-click for several)") : null), input);
  }));
  const last = ui.lastScenario && ui.lastScenario.report.scenarioId === def.id ? ui.lastScenario : null;
  const run = () => {
    try {
      ui.lastScenario = runScenario(sim, def, params);
      ui.message = "";
    } catch (e) {
      ui.message = `Scenario failed: ${e instanceof Error ? e.message : e}`;
    }
    onRan();
    refresh();
  };
  return h("div", { class: "panel" },
    ui.message ? note(ui.message, "warn") : null,
    h("div", { class: "scenario-list" }, SCENARIOS.map((s, i) => h("button", { class: s.id === def.id ? "on" : "", onclick: () => { ui.scenarioId = s.id; refresh(); } }, `${i + 1}. ${s.name}`))),
    section(def.name, h("p", {}, def.summary), h("p", { class: "small muted" }, "Exercises: ", def.tests), form,
      h("div", { class: "buttons" },
        h("button", { class: "primary", onclick: run }, "Run scenario"),
        h("button", { onclick: () => { ui.scenarioParams[def.id] = defaults(def); refresh(); } }, "Default parameters"),
        h("button", { disabled: !last, onclick: () => { if (last) { sim.restore(last.before); sim.addLog("scenario", `Scenario "${def.name}" reset: simulation restored to just before it ran.`, [], "SCENARIO"); ui.lastScenario = null; refresh(); } } }, "Reset scenario"),
        h("button", { disabled: !last, onclick: () => { if (last) { ui.lastScenario = rerunAndCompare(sim, def, last); onRan(); refresh(); } } }, "Re-run from the same start and compare"),
      ),
      h("div", { class: "small muted" }, "Scenarios run on the live town: the simulation is paused while one runs and snapshotted first, so Reset puts everything back exactly."),
    ),
    last ? section(`Report (${sim.clockLabel(last.report.startedAt)} to ${sim.clockLabel(last.report.endedAt)})`,
      last.same != null ? note(last.same ? `Re-run reproduced the same end state (fingerprint ${last.report.fingerprint}).` : `Re-run differed (fingerprint ${last.report.fingerprint}).`, last.same ? "info" : "warn") : h("div", { class: "small" }, `End state fingerprint ${last.report.fingerprint}`),
      h("ol", { class: "report" }, last.report.lines.map((l) => h("li", {}, l))),
      last.report.tables.map((t) => h("div", {}, h("h4", {}, t.title), t.rows.length ? table(t.columns, t.rows) : note("(no rows)"))),
    ) : null,
  );
}

// ---------- Town ----------
export function renderTown(sim: Simulation, ui: UiState, refresh: () => void, select_: (id: string) => void): HTMLElement {
  const s = sim.host.settings;
  const setting = (label: string, key: keyof typeof s, kind: "bool" | "num", step = 0.05) =>
    h("label", { class: "param" }, h("span", {}, label), kind === "bool"
      ? h("input", { type: "checkbox", checked: s[key] as boolean, onchange: (e: Event) => { const r = sim.setSettings({ [key]: (e.target as HTMLInputElement).checked }); if (!r.ok) ui.message = r.error!; refresh(); } })
      : h("input", { type: "number", value: s[key] as number, step, min: 0, max: key === "closenessPerChat" ? 50 : 1, onchange: (e: Event) => { sim.setSettings({ [key]: Number((e.target as HTMLInputElement).value) }); refresh(); } }));
  const rows = sim.presentIds().map((id) => {
    const e = sim.pulse.getEmotion(id, { now: sim.now });
    const p = sim.host.pos[id];
    const vis = sim.host.visitors.present[id];
    return [h("a", { href: "#", onclick: (ev: Event) => { ev.preventDefault(); select_(id); } }, sim.nameOf(id)), vis ? `visitor (${vis.tier})` : "resident", p.zone === "away" ? "out of town" : ZONE[p.zone]?.name ?? p.zone, p.doing, e.label, sim.pulse.beliefs(id, { includeLies: true }).length, Object.keys(sim.pulse.people(id)).length, round(sim.pulse.getNpc(id).relationship.value, 0)];
  });
  const dormant = Object.keys(sim.host.visitors.archive);
  return h("div", { class: "panel" },
    ui.message ? note(ui.message, "warn") : null,
    section("Host rules (playground, not PULSE)",
      note(["These stand in for PULSE features that do not exist yet. Everything they do is logged with ", badge("HOST"), ". Turn them off to see PULSE alone."], "limit"),
      setting("Host gossip driver (stand-in for PULSE step 5)", "gossip", "bool"),
      setting("Chance a chat carries gossip", "gossipChance", "num"),
      setting("Host social rules (first meetings, closeness)", "socialRules", "bool"),
      setting("Closeness gained per chat", "closenessPerChat", "num", 1),
      setting("Chance per tick an idle NPC starts a chat", "chatChance", "num"),
    ),
    section("PULSE world rules", setting("canLie (NPCs may lie about locked story facts)", "canLie", "bool"), json(sim.pulse.getWorld(), "getWorld()", "world")),
    section(`People in town (${rows.length})`, table(["name", "tier", "where", "doing", "emotion", "beliefs", "knows", "rel. with you"], rows)),
    section("Dormant records (exportNpc archive)", dormant.length ? h("div", {}, dormant.map((d) => `${d} (${JSON.stringify(sim.host.visitors.archive[d]).length.toLocaleString()} bytes)`).join(", ")) : note("None right now.")),
  );
}

// ---------- PULSE ----------
export function renderPulse(sim: Simulation, ui: UiState, refresh: () => void): HTMLElement {
  const caps = detectCapabilities(sim.pulse);
  const f = ui.traceFilter.trim().toLowerCase();
  const trace = sim.link.trace.slice(-400).reverse().filter((t) => !f || `${t.method} ${t.origin} ${t.npcIds.join(" ")}`.toLowerCase().includes(f)).slice(0, 150);
  const state = sim.pulse.exportState();
  return h("div", { class: "panel" },
    section("Installed engine",
      h("div", { class: "kv" }, `pulse-npc ${sim.link.version} · commit `, h("code", {}, __PULSE_COMMIT__.slice(0, 12)), " · from github.com/gh0stfish/PULSE main"),
      h("div", { class: "kv" }, `Seed "${sim.pulse.seed}" · ${sim.pulse.npcIds().length} NPCs registered · save size ${JSON.stringify(state).length.toLocaleString()} bytes · fingerprint ${sim.fingerprint()}`),
      h("div", { class: "small muted" }, "Update with: npm run pulse:update (then npm test)."),
    ),
    section("Capabilities (detected from the engine)", table(["feature", "status", "used for", "note"], caps.map((c) => [c.label, badge(c.available ? "available" : "not in PULSE", c.available ? "ok" : "missing"), c.usedFor, c.note]))),
    section("PULSE calls made so far", table(["method", "calls"], Object.entries(sim.link.counts).sort((a, b) => b[1] - a[1]).map(([m, n]) => [m, n]))),
    section("Call trace (newest first)",
      h("input", { placeholder: "filter: method, origin or npc id", value: ui.traceFilter, oninput: (e: Event) => { ui.traceFilter = (e.target as HTMLInputElement).value; refresh(); } }),
      table(["#", "when", "asked by", "method", "NPCs", ""], trace.map((t) => [t.seq, sim.clockLabel(t.now), badge(t.origin.toUpperCase(), t.origin), t.error ? h("span", { class: "err" }, `${t.method} ✗`) : t.method, t.npcIds.map((i) => sim.nameOf(i)).join(", "), json({ args: t.args, result: t.result, error: t.error }, "args / result", `pt-${t.seq}`)])),
      h("div", { class: "small muted" }, "tickAll is counted but not stored (it runs every 15 game minutes)."),
    ),
  );
}

export { OBJECTS };
