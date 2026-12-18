// @vitest-environment jsdom
// The inspector and panels render every NPC and every tab from real PULSE data, and looking never changes the state.
import { renderInspector, INSPECTOR_TABS, type InspectorState } from "../src/ui/inspector";
import { renderPlayer, renderScenarios, renderTown, renderPulse, initialUi } from "../src/ui/panels";
import { renderLog } from "../src/ui/log";
import { runScenario } from "../src/scenarios/framework";
import { SCENARIO } from "../src/scenarios/library";
import { liveSim } from "./helpers";

(globalThis as any).__PULSE_COMMIT__ = "test";

test("rendering every tab for every NPC is read-only", () => {
  const sim = liveSim("inspect");
  sim.advance(30);
  runScenario(sim, SCENARIO.lying, { canLie: true, lockTruth: true, followHours: 1 });
  const fp = sim.fingerprint(), traceLen = sim.link.trace.length;
  const st: InspectorState = { tab: "Overview", beliefFilter: "", includeLies: true, minConfidence: 0 };
  for (const id of sim.allNpcIds()) {
    for (const tab of INSPECTOR_TABS) {
      st.tab = tab;
      const el = renderInspector(sim, id, st, () => {});
      expect(el.textContent!.length).toBeGreaterThan(20);
    }
  }
  const ui = initialUi();
  for (const r of [renderPlayer(sim, ui, () => {}), renderScenarios(sim, ui, () => {}, () => {}), renderTown(sim, ui, () => {}, () => {}), renderPulse(sim, ui, () => {})]) expect(r.textContent!.length).toBeGreaterThan(20);
  renderLog(sim, { group: "all", onlySelected: false, provenance: "" }, null, () => {}, () => {});
  expect(sim.fingerprint()).toBe(fp);
  expect(sim.link.trace.length).toBe(traceLen);
});

test("the beliefs tab shows provenance badges, lies and locked flags from PULSE", () => {
  const sim = liveSim("badges");
  runScenario(sim, SCENARIO.lying, { canLie: true, lockTruth: true, followHours: 0 });
  const el = renderInspector(sim, "victor", { tab: "Beliefs", beliefFilter: "rent", includeLies: true, minConfidence: 0 }, () => {});
  const text = el.textContent!;
  expect(text).toMatch(/locked/);
  expect(text).toMatch(/lie exposed/);
  expect(text).toMatch(/GAME/);
  const quinn = renderInspector(sim, "quinn", { tab: "Beliefs", beliefFilter: "rent", includeLies: true, minConfidence: 0 }, () => {}).textContent!;
  expect(quinn).toMatch(/PLAYER/); // shown proof by the player
  expect(quinn).toMatch(/LEARNED/); // heard from Victor
});

test("the intentions tab says plainly that PULSE has no intentions API", () => {
  const sim = liveSim("int");
  const el = renderInspector(sim, "rosa", { tab: "Intentions", beliefFilter: "", includeLies: true, minConfidence: 0 }, () => {});
  expect(el.textContent).toMatch(/not in the installed PULSE/);
  expect(el.textContent).toMatch(/inspectInitiation/);
});
