// PULSE Playground: app shell, controls and the real-time loop.
import "./style.css";
import { Simulation, TICK_HOURS, type SaveFile } from "./sim/simulation";
import { movePlayer, nearestNpc, nearestObject } from "./sim/player";
import { MapView } from "./ui/map";
import { renderInspector, type InspectorState } from "./ui/inspector";
import { renderPlayer, renderScenarios, renderTown, renderPulse, initialUi } from "./ui/panels";
import { renderLog, type LogState } from "./ui/log";
import { h, clear, badge } from "./ui/dom";
import { checkDeterminism } from "./sim/determinism";

const SPEEDS = [1, 5, 10, 50];
const TABS = ["Inspector", "Player", "Scenarios", "Town", "PULSE"] as const;
type Tab = (typeof TABS)[number];
const SAVE_KEY = "pulse-playground-save";

const params = new URLSearchParams(location.search);
let sim = new Simulation(params.get("seed") || "willow-bend");
const ui = initialUi();
const insp: InspectorState = { tab: "Overview", beliefFilter: "", includeLies: true, minConfidence: 0 };
const logState: LogState = { group: "all", onlySelected: false, provenance: "" };
let tab: Tab = "Inspector";
let running = false;
let speed = 1;
let dirty = true;
let lastBubbleSeq = 0;

// ---------- layout ----------
const app = document.getElementById("app")!;
const clock = h("span", { class: "clock" });
const seedInput = h("input", { class: "seed", value: sim.host.seed, title: "Seed: the same seed and the same actions replay identically" });
const status = h("span", { class: "status small" });
const playBtn = h("button", { class: "primary", onclick: () => setRunning(!running) }, "▶ Run");
const speedBtns = SPEEDS.map((s) => h("button", { class: s === speed ? "on" : "", onclick: () => { speed = s; speedBtns.forEach((b, i) => b.classList.toggle("on", SPEEDS[i] === s)); } }, `${s}×`));
const fileInput = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" }, onchange: async () => {
  const f = fileInput.files?.[0];
  if (!f) return;
  try { sim.load(JSON.parse(await f.text()) as SaveFile); flash("Loaded save file."); } catch (e) { flash(`Load failed: ${e instanceof Error ? e.message : e}`); }
  fileInput.value = "";
} });
const toolbar = h("header", { class: "toolbar" },
  h("b", { class: "title" }, "PULSE Playground"), clock,
  playBtn,
  h("button", { title: "Advance one tick (15 game minutes)", onclick: () => { setRunning(false); sim.stepTick(); sim.emit(); } }, "+1 tick"),
  h("button", { onclick: () => { setRunning(false); sim.advance(1); } }, "+1 hour"),
  h("button", { onclick: () => { setRunning(false); sim.advance(24); } }, "+1 day"),
  h("span", { class: "group" }, "speed ", speedBtns),
  h("span", { class: "group" }, "seed ", seedInput,
    h("button", { title: "New simulation with this seed", onclick: () => newSim(seedInput.value.trim() || "willow-bend") }, "New town"),
    h("button", { title: "Reset the simulation to day 1 with the current seed", onclick: () => newSim(sim.host.seed) }, "Reset simulation")),
  h("span", { class: "group" },
    h("button", { onclick: () => { localStorage.setItem(SAVE_KEY, JSON.stringify(sim.save(__PULSE_COMMIT__))); flash("Saved to this browser."); } }, "Save"),
    h("button", { onclick: () => { const s = localStorage.getItem(SAVE_KEY); if (!s) return flash("No save in this browser."); try { sim.load(JSON.parse(s)); flash("Loaded."); } catch (e) { flash(`Load failed: ${e instanceof Error ? e.message : e}`); } } }, "Load"),
    h("button", { onclick: () => download(`pulse-playground-${sim.host.seed}-day${sim.day + 1}.json`, JSON.stringify(sim.save(__PULSE_COMMIT__))) }, "Export"),
    h("button", { onclick: () => fileInput.click() }, "Import"), fileInput),
  h("button", { title: "Replays the next day twice from the current state (once through a save/load round trip) and compares", onclick: () => {
    setRunning(false);
    flash("Checking determinism…");
    setTimeout(() => { const r = checkDeterminism(sim, 24); flash(r.same ? `Deterministic: 24 h replayed 3 ways, same fingerprint ${r.fingerprints[0]}.` : `NOT deterministic: ${r.fingerprints.join(" / ")}`); sim.addLog("system", `Determinism check: ${r.same ? "identical" : "DIFFERENT"} (${r.fingerprints.join(", ")}).`, [], "GAME"); sim.emit(); }, 10);
  } }, "Determinism check"),
  status,
);
const canvas = h("canvas", { class: "map" });
const logBox = h("div", { class: "logbox" });
const tabBar = h("nav", { class: "tabs" });
const panel = h("div", { class: "panel-host" });
app.append(toolbar, h("main", { class: "layout" }, h("div", { class: "left" }, canvas, logBox), h("aside", { class: "right" }, tabBar, panel)));
const map = new MapView(canvas);

// ---------- actions ----------
function setRunning(r: boolean) {
  running = r;
  playBtn.textContent = running ? "❚❚ Pause" : "▶ Run";
}
function newSim(seed: string) {
  setRunning(false);
  sim = new Simulation(seed, sim.host.settings);
  sim.subscribe(() => (dirty = true));
  seedInput.value = seed;
  ui.lastScenario = null;
  ui.conversation = null;
  lastBubbleSeq = 0;
  history.replaceState(null, "", `?seed=${encodeURIComponent(seed)}`);
  dirty = true;
}
function select(id: string) {
  ui.selected = id;
  tab = "Inspector";
  dirty = true;
}
let flashTimer = 0;
function flash(msg: string) {
  status.textContent = msg;
  clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => (status.textContent = ""), 6000);
}
function download(name: string, text: string) {
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}
const refresh = () => (dirty = true);

// ---------- rendering ----------
function renderTabs() {
  clear(tabBar, TABS.map((t) => h("button", { class: t === tab ? "on" : "", onclick: () => { tab = t; dirty = true; } }, t === "Player" && sim.host.inbox.some((m) => !m.opened) ? [t, " ", badge(String(sim.host.inbox.filter((m) => !m.opened).length), "count")] : t)));
}
function typingIn(el: Element) {
  const a = document.activeElement;
  return !!a && el.contains(a) && ["INPUT", "SELECT", "TEXTAREA"].includes(a.tagName) && (a as HTMLInputElement).type !== "checkbox" && (a as HTMLInputElement).type !== "button";
}
function renderPanels(force = false) {
  clock.textContent = `${sim.clockLabel()}${sim.quiet() ? " (night)" : ""}`;
  renderTabs();
  if (force || !typingIn(panel)) {
    const top = panel.scrollTop;
    const content =
      tab === "Inspector" ? renderInspector(sim, ui.selected, insp, select)
      : tab === "Player" ? renderPlayer(sim, ui, refresh)
      : tab === "Scenarios" ? renderScenarios(sim, ui, refresh, () => setRunning(false))
      : tab === "Town" ? renderTown(sim, ui, refresh, select)
      : renderPulse(sim, ui, refresh);
    clear(panel, content);
    panel.scrollTop = top;
  }
  if (force || !typingIn(logBox)) {
    const top = logBox.querySelector(".log-rows")?.scrollTop ?? 0;
    clear(logBox, renderLog(sim, logState, ui.selected, select, refresh));
    const rows = logBox.querySelector(".log-rows");
    if (rows) rows.scrollTop = top;
  }
}
function addBubbles(nowMs: number) {
  for (const l of sim.log) {
    if (l.seq <= lastBubbleSeq) continue;
    const d = l.detail as any;
    const say = (id: string, text: string) => map.bubbles.push({ npcId: id, text, until: nowMs + 3500 });
    if (l.kind === "chat") l.npcs.forEach((id) => say(id, "(chatting)"));
    else if (l.kind === "rumour" && d?.beliefs?.[0]) say(l.npcs[1], `"${sim.factText(d.beliefs[0])}"`);
    else if (l.kind === "blocked" && l.npcs[0]) say(l.npcs[0], "(keeps it to themselves)");
    else if (l.kind === "reaction" && d) say(d.npcId, d.lines?.[0] ? d.lines[0] : `(${d.reaction})`);
    else if (l.kind === "talk" && d) say(d.npcId, d.text);
  }
  lastBubbleSeq = sim.logSeq;
}

// ---------- input ----------
const keys = new Set<string>();
window.addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement;
  if (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
  const k = e.key.toLowerCase();
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { keys.add(k); e.preventDefault(); }
  if (k === " ") { setRunning(!running); e.preventDefault(); }
  if (k === "e") {
    const o = nearestObject(sim), n = nearestNpc(sim);
    if (n) { ui.talkTo = n; ui.selected = n; }
    if (o || n) { tab = "Player"; dirty = true; }
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("click", (ev) => {
  const t = map.tileAt(ev);
  if (ev.shiftKey) { sim.host.player.x = t.x; sim.host.player.y = t.y; sim.host.player.away = false; dirty = true; return; }
  const id = map.npcAt(sim, t, 1);
  if (id) select(id);
});

// ---------- loop ----------
sim.subscribe(() => (dirty = true));
let last = performance.now(), acc = 0, lastPanel = 0;
function frame(t: number) {
  const dt = Math.min(0.25, (t - last) / 1000);
  last = t;
  const mv = 8 * dt;
  let dx = 0, dy = 0;
  if (keys.has("a") || keys.has("arrowleft")) dx -= mv;
  if (keys.has("d") || keys.has("arrowright")) dx += mv;
  if (keys.has("w") || keys.has("arrowup")) dy -= mv;
  if (keys.has("s") || keys.has("arrowdown")) dy += mv;
  if (dx || dy) { movePlayer(sim, dx, dy); dirty = true; }
  if (running) {
    acc += dt * speed;
    let n = 0;
    while (acc >= 1 && n < 60) { sim.stepTick(); acc -= 1; n++; }
    if (n) sim.emit();
  }
  addBubbles(t);
  map.draw(sim, running ? Math.min(1, acc) : 1, ui.selected, t);
  if (dirty && t - lastPanel > (running ? 400 : 120)) {
    dirty = false;
    lastPanel = t;
    renderPanels();
  }
  requestAnimationFrame(frame);
}
renderPanels(true);
requestAnimationFrame(frame);
flash(`1× = one tick (${TICK_HOURS * 60} game minutes) per second. Click an NPC to inspect it.`);
