// The town-wide event log.
import type { Simulation, LogEntry } from "../sim/simulation";
import { h, badge, json } from "./dom";

export const LOG_GROUPS: Record<string, string[]> = {
  all: [],
  "NPC ↔ NPC": ["chat", "rumour", "acquaintance", "blocked"],
  player: ["player", "reaction", "talk", "tell", "gift", "conversation", "message", "observe"],
  scenarios: ["scenario"],
  "game & engine": ["system", "event", "announce", "visitor", "pulse-event", "blocked"],
};

export interface LogState {
  group: string;
  onlySelected: boolean;
  provenance: string;
}

export function renderLog(sim: Simulation, st: LogState, selected: string | null, select: (id: string) => void, refresh: () => void): HTMLElement {
  const kinds = LOG_GROUPS[st.group] ?? [];
  const rows: LogEntry[] = [];
  for (let i = sim.log.length - 1; i >= 0 && rows.length < 250; i--) {
    const l = sim.log[i];
    if (kinds.length && !kinds.includes(l.kind)) continue;
    if (st.onlySelected && selected && !l.npcs.includes(selected)) continue;
    if (st.provenance && l.prov !== st.provenance) continue;
    rows.push(l);
  }
  return h("div", { class: "log" },
    h("div", { class: "log-bar" },
      Object.keys(LOG_GROUPS).map((g) => h("button", { class: g === st.group ? "on" : "", onclick: () => { st.group = g; refresh(); } }, g)),
      h("select", { onchange: (e: Event) => { st.provenance = (e.target as HTMLSelectElement).value; refresh(); } }, ["", "ENGINE", "GAME", "PLAYER", "HOST", "SCENARIO"].map((p) => h("option", { value: p, selected: p === st.provenance }, p || "any source"))),
      h("label", {}, h("input", { type: "checkbox", checked: st.onlySelected, onchange: (e: Event) => { st.onlySelected = (e.target as HTMLInputElement).checked; refresh(); } }), " only the selected NPC"),
      h("span", { class: "small muted" }, " ENGINE = PULSE's own output · GAME/PLAYER/SCENARIO = given to PULSE · HOST = a playground rule"),
    ),
    h("div", { class: "log-rows" }, rows.map((l) => h("div", { class: `log-row k-${l.kind}` },
      h("span", { class: "t" }, sim.clockLabel(l.now).replace("Day ", "D")),
      badge(l.prov),
      h("span", { class: "k" }, l.kind),
      h("span", { class: "txt", onclick: () => l.npcs[0] && select(l.npcs[0]) }, l.text),
      l.detail ? json(l.detail, "PULSE result", `log-${l.seq}`) : null,
    ))),
  );
}
