// Measures a card again from its 3D positions only, without using the rules that made it.
import fs from "node:fs";
import { parseRecipe } from "../src/core/recipe.js";
export const EXAMPLES = fs.readdirSync(new URL("../examples/", import.meta.url)).map((f) => JSON.parse(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8")));
export const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), far = (a, b) => Math.hypot(...sub(a, b)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const world = (p, [x, y]) => p.o.map((v, i) => v + x * p.ex[i] + y * p.ey[i]);
export const loopOf = (p) => p.loop ?? (p.side === 1 ? [[0, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [0, p.h / 2]] : p.side === -1 ? [[-p.w / 2, -p.h / 2], [0, -p.h / 2], [0, p.h / 2], [-p.w / 2, p.h / 2]] : [[-p.w / 2, -p.h / 2], [p.w / 2, -p.h / 2], [p.w / 2, p.h / 2], [-p.w / 2, p.h / 2]]);
const toLine = (p, a, b) => { const e = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2 || 1))); return Math.hypot(p[0] - a[0] - t * e[0], p[1] - a[1] - t * e[1]); };
export function within(l, p, margin) { // well inside a loop, counted by turning around the point
  let turn = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if (toLine(p, a, b) < margin) return false; const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]]; turn += Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]); } return Math.abs(turn) > 3;
}
// Does the edge of one panel go right through another panel?
export function pierces(a, b) {
  const n = cross(b.ex, b.ey), k = Math.hypot(...n), l = loopOf(a).map((q) => world(a, q)), h = l.map((p) => dot(sub(p, b.o), n) / k), e = [dot(b.ex, b.ex), dot(b.ex, b.ey), dot(b.ey, b.ey)], det = e[0] * e[2] - e[1] ** 2, loop = loopOf(b);
  for (let i = 0; i < l.length; i++) { const j = (i + 1) % l.length; if (h[i] * h[j] >= 0 || Math.min(Math.abs(h[i]), Math.abs(h[j])) < 1e-6) continue; const t = h[i] / (h[i] - h[j]), p = sub(l[i].map((v, q) => v + (l[j][q] - v) * t), b.o), u = dot(p, b.ex), v = dot(p, b.ey); if (within(loop, [(u * e[2] - v * e[1]) / det, (v * e[0] - u * e[1]) / det], 0.04)) return true; }
  return false;
}
export const crashes = (panels) => { const real = panels.filter((p) => p.what !== "cover"); for (const a of real) for (const b of real) if (a !== b && pierces(a, b)) return `${a.what} ${a.fig?.name ?? a.strip?.name ?? ""} goes through ${b.what} ${b.fig?.name ?? b.strip?.name ?? ""}`; return null; };

let seed = 7; export const luck = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
const shapes = ["oval", "box", "blob", "heart", "half", "triangle"];
export function random(kind) {
  const r = (a, b) => Math.round(luck(a, b) * 10) / 10, figure = (i) => { const w = r(2, 8), h = r(2, 9), blob = [[-w / 2, 0], [w / 2, 0], [w / 2 - r(0, 1), h * 0.6], [0, h], [-w / 2 + r(0, 1), h * 0.5]]; return { name: `thing ${i}`, height: kind === "flat" ? r(2.5, 12) : r(2, 9), x: r(-6, 6), depth: kind === "flat" ? 3 + i * 3 + r(0, 3) : r(1.5, 7), parts: [{ shape: "box", size: [w, h * 0.4], at: [0, h * 0.2] }, { shape: shapes[Math.floor(luck(0, 6))], size: [w * r(0.6, 1.4), h * 0.8], at: [r(-1, 1), h * 0.55], points: blob }] }; };
  return parseRecipe({ name: "Random", kind, cover: {}, floor: {}, figures: Array.from({ length: Math.floor(luck(1, kind === "flat" ? 4 : 7)) }, (_, i) => figure(i)) });
}
