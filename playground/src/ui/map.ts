// Canvas renderer for the town. Purely visual: reads simulation state, never changes it.
import type { Simulation } from "../sim/simulation";
import { MAP_H, MAP_W, OBJECTS, ZONES } from "../world/town";
import { VISITORS } from "../world/npcs";

export const TILE = 20;
export interface Bubble {
  npcId: string;
  text: string;
  until: number;
}

const EMOTION_COLOURS: Record<string, string> = {
  happy: "#f1c40f", excited: "#e67e22", calm: "#7fb3d5", sad: "#5d6d7e", angry: "#e74c3c", anxious: "#9b59b6", embarrassed: "#ff8fab",
  jealous: "#27ae60", stressed: "#c0392b", lonely: "#34495e", frustrated: "#d35400", disappointed: "#7f8c8d",
};

export class MapView {
  ctx: CanvasRenderingContext2D;
  bubbles: Bubble[] = [];
  private emoKey = "";
  private emo: Record<string, string> = {};
  constructor(public canvas: HTMLCanvasElement) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = MAP_W * TILE * dpr;
    canvas.height = MAP_H * TILE * dpr;
    canvas.style.aspectRatio = `${MAP_W} / ${MAP_H}`;
    this.ctx = canvas.getContext("2d")!;
    this.ctx.scale(dpr, dpr);
  }

  /** Map a mouse event to tile coordinates. */
  tileAt(ev: MouseEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * MAP_W, y: ((ev.clientY - r.top) / r.height) * MAP_H };
  }
  npcAt(sim: Simulation, t: { x: number; y: number }, frac: number): string | null {
    let best: string | null = null, bd = 0.9;
    for (const id of sim.presentIds()) {
      const p = sim.host.pos[id];
      if (p.zone === "away") continue;
      const x = p.px + (p.x - p.px) * frac, y = p.py + (p.y - p.py) * frac;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    return best;
  }

  draw(sim: Simulation, frac: number, selected: string | null, nowMs: number) {
    const c = this.ctx;
    c.clearRect(0, 0, MAP_W * TILE, MAP_H * TILE);
    c.fillStyle = "#9ccf8a";
    c.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);
    const night = sim.quiet();
    for (const z of [...ZONES].sort((a, b) => (a.kind === "outdoor" ? 0 : 1) - (b.kind === "outdoor" ? 0 : 1))) {
      c.fillStyle = z.color;
      c.fillRect(z.x * TILE, z.y * TILE, z.w * TILE, z.h * TILE);
      if (z.kind !== "outdoor") {
        c.strokeStyle = "#5b4636";
        c.lineWidth = 3;
        c.strokeRect(z.x * TILE + 1.5, z.y * TILE + 1.5, z.w * TILE - 3, z.h * TILE - 3);
        if (z.door) {
          c.fillStyle = "#8d6e63";
          const dy = z.door.y >= z.y + z.h ? (z.y + z.h) * TILE - 4 : z.y * TILE - 2;
          c.fillRect(z.door.x * TILE, dy, TILE, 6);
        }
      }
      c.fillStyle = "rgba(40,30,20,0.75)";
      c.font = "bold 11px system-ui, sans-serif";
      c.fillText(z.name, z.x * TILE + 6, z.y * TILE + 14);
    }
    // street markings
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.setLineDash([10, 10]);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 15.5 * TILE);
    c.lineTo(MAP_W * TILE, 15.5 * TILE);
    c.stroke();
    c.setLineDash([]);
    for (const o of OBJECTS) {
      c.fillStyle = "#fff8e1";
      c.strokeStyle = "#6d4c41";
      c.lineWidth = 1.5;
      c.fillRect(o.x * TILE + 2, o.y * TILE + 2, TILE - 4, TILE - 4);
      c.strokeRect(o.x * TILE + 2, o.y * TILE + 2, TILE - 4, TILE - 4);
      c.fillStyle = "#4e342e";
      c.font = "bold 12px ui-monospace, monospace";
      c.fillText(o.glyph, o.x * TILE + 6, o.y * TILE + 14);
    }
    // people (emotions re-read from PULSE once per tick or log change, not every frame)
    const ids = sim.presentIds();
    const key = `${sim.host.tick}|${sim.logSeq}|${ids.length}`;
    if (key !== this.emoKey) {
      this.emoKey = key;
      this.emo = Object.fromEntries(ids.map((id) => [id, sim.pulse.getEmotion(id, { now: sim.now }).emotion]));
    }
    for (const id of ids) {
      const p = sim.host.pos[id];
      if (p.zone === "away") continue;
      const x = (p.px + (p.x - p.px) * frac) * TILE, y = (p.py + (p.y - p.py) * frac) * TILE;
      const asleep = sim.asleep(id);
      const def = sim.def(id);
      const vis = sim.host.visitors.present[id];
      const colour = def?.color ?? VISITORS.find((v) => v.id === vis?.defId)?.color ?? "#ccc";
      const emo = this.emo[id] ?? "calm";
      c.globalAlpha = asleep ? 0.45 : 1;
      c.beginPath();
      c.arc(x, y, 7, 0, Math.PI * 2);
      c.fillStyle = colour;
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = EMOTION_COLOURS[emo] ?? "#333";
      c.stroke();
      if (id === selected) {
        c.beginPath();
        c.arc(x, y, 11, 0, Math.PI * 2);
        c.strokeStyle = "#1e88e5";
        c.lineWidth = 2;
        c.stroke();
      }
      c.fillStyle = "#111";
      c.font = "10px system-ui, sans-serif";
      c.fillText(sim.nameOf(id).slice(0, 10), x - 12, y + 18);
      if (vis) {
        c.fillStyle = vis.tier === "transient" ? "#9e9e9e" : "#ffb300";
        c.fillRect(x + 5, y - 10, 5, 5);
      }
      if (asleep) {
        c.fillStyle = "#333";
        c.fillText("z", x + 7, y - 7);
      }
      c.globalAlpha = 1;
    }
    // player
    if (!sim.host.player.away) {
      const px = sim.host.player.x * TILE, py = sim.host.player.y * TILE;
      c.fillStyle = "#111";
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 4 : 9;
        c.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
      c.fillStyle = "#fff";
      c.font = "bold 10px system-ui";
      c.fillText("You", px - 9, py + 20);
    }
    // bubbles
    this.bubbles = this.bubbles.filter((b) => b.until > nowMs);
    const seen = new Set<string>();
    for (const b of [...this.bubbles].reverse()) {
      if (seen.has(b.npcId)) continue;
      seen.add(b.npcId);
      const p = sim.host.pos[b.npcId];
      if (!p || p.zone === "away") continue;
      const x = (p.px + (p.x - p.px) * frac) * TILE, y = (p.py + (p.y - p.py) * frac) * TILE;
      const text = b.text.length > 46 ? b.text.slice(0, 44) + "…" : b.text;
      c.font = "11px system-ui, sans-serif";
      const w = c.measureText(text).width + 10;
      const bx = Math.max(2, Math.min(MAP_W * TILE - w - 2, x - w / 2)), by = Math.max(2, y - 34);
      c.fillStyle = "rgba(255,255,255,0.95)";
      c.strokeStyle = "#555";
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(bx, by, w, 18, 6);
      c.fill();
      c.stroke();
      c.fillStyle = "#222";
      c.fillText(text, bx + 5, by + 13);
    }
    if (night) {
      c.fillStyle = "rgba(10,20,60,0.28)";
      c.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);
    }
  }
}
