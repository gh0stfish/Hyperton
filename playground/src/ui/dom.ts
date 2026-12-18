// A tiny DOM helper: no framework, so the playground stays a thin layer over PULSE.
type Child = Node | string | number | null | undefined | false | Child[];
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, any> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k in el && k !== "list") (el as any)[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  append(el, children);
  return el;
}
function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
  }
}
export function clear(el: Element, ...children: Child[]) {
  el.replaceChildren();
  append(el, children);
  return el;
}

export function badge(text: string, kind = text) {
  return h("span", { class: `badge b-${kind.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` }, text);
}
export function bar(value: number, max = 100, label?: string, cls = "") {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return h("span", { class: `bar ${cls}`, title: label ?? String(value) }, h("span", { class: "fill", style: { width: `${pct}%` } }), h("span", { class: "bar-label" }, label ?? String(Math.round(value * 100) / 100)));
}
export function table(columns: string[], rows: Array<Array<Child>>, cls = "") {
  return h("table", { class: `grid ${cls}` }, h("thead", {}, h("tr", {}, columns.map((c) => h("th", {}, c)))), h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c) => h("td", {}, c))))));
}
/** A collapsible JSON view. `key` keeps it open across re-renders. */
export function json(value: unknown, summary = "JSON", key?: string) {
  const d = h("details", { class: "json", "data-key": key ?? "" }, h("summary", {}, summary));
  d.addEventListener("toggle", () => {
    if (d.open && !d.querySelector("pre")) d.appendChild(h("pre", {}, JSON.stringify(value, null, 2)));
    if (key) openKeys[d.open ? "add" : "delete"](key);
  });
  if (key && openKeys.has(key)) {
    d.open = true;
    d.appendChild(h("pre", {}, JSON.stringify(value, null, 2)));
  }
  return d;
}
export const openKeys = new Set<string>();
export function section(title: string, ...children: Child[]) {
  return h("section", { class: "sec" }, h("h3", {}, title), ...children);
}
export function note(text: Child, kind: "info" | "warn" | "limit" = "info") {
  return h("div", { class: `note note-${kind}` }, text);
}
export function select(options: Array<[string, string]>, value: string, onchange: (v: string) => void, attrs: Record<string, any> = {}) {
  const s = h("select", { ...attrs, onchange: () => onchange(s.value) }, options.map(([v, l]) => h("option", { value: v, selected: v === value }, l)));
  s.value = value;
  return s;
}
export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
