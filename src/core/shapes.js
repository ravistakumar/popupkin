// Every picture is made of simple shapes. Here each one becomes a list of points, with y going up.
import { letters } from "./font.js";
export const SHAPES = ["oval", "box", "triangle", "star", "heart", "drop", "moon", "half", "polygon", "blob", "line", "text"];
const TAU = Math.PI * 2, around = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
function capsule(x0, y0, x1, y1, thick) { const a = Math.atan2(y1 - y0, x1 - x0), r = thick / 2, out = []; for (let i = 0; i <= 8; i++) { const t = a - Math.PI / 2 + (i / 8) * Math.PI; out.push([x1 + r * Math.cos(t), y1 + r * Math.sin(t)]); } for (let i = 0; i <= 8; i++) { const t = a + Math.PI / 2 + (i / 8) * Math.PI; out.push([x0 + r * Math.cos(t), y0 + r * Math.sin(t)]); } return out; }
// Shapes that fit in a box from -1 to 1. They are stretched to the size of the part.
const UNIT = {
  oval: () => around(40, (t) => [Math.cos(t), Math.sin(t)]),
  triangle: () => [[0, 1], [-1, -1], [1, -1]],
  star: () => around(10, (t, i) => { const r = i % 2 ? 0.45 : 1; return [(r * Math.sin(t)) / 0.951, (r * Math.cos(t) - 0.0955) / 0.9045]; }),
  heart: () => around(48, (t) => [(16 * Math.sin(t) ** 3) / 16, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 14.5]),
  drop: () => around(40, (t) => [Math.sin(t) * Math.sin(t / 2) * 1.299, Math.cos(t)]),
  moon: () => [...Array.from({ length: 25 }, (_, i) => { const t = Math.PI / 2 + (i / 24) * Math.PI; return [Math.cos(t) * 2 + 1, Math.sin(t)]; }), ...Array.from({ length: 23 }, (_, i) => { const t = -Math.PI / 2 - ((i + 1) / 24) * Math.PI; return [Math.cos(t) * 1.1 + 1, Math.sin(t)]; })],
  half: () => Array.from({ length: 25 }, (_, i) => { const t = (i / 24) * Math.PI; return [Math.cos(t), Math.sin(t) * 2 - 1]; }),
};
function box(w, h) { const r = Math.min(w, h) * 0.12; return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: 5 }, (_, i) => { const t = (q + i / 4) * (Math.PI / 2); return [sx * (w / 2 - r) + r * Math.cos(t), sy * (h / 2 - r) + r * Math.sin(t)]; })); }
// A smooth line through all points.
export function smooth(p, closed) {
  const n = p.length, at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]), out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 8; k++) { const t = k / 8; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } }
  if (!closed) out.push(p.at(-1)); return out;
}
// One part can give several outlines, for example one for each stroke of a letter.
export function outlines(p) {
  const [w, h] = p.size, a = (-p.turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), place = (l) => l.map(([x, y]) => [p.at[0] + x * c - y * s, p.at[1] + x * s + y * c]);
  if (p.shape === "polygon") return [place(p.points)];
  if (p.shape === "blob") return [place(smooth(p.points, true))];
  if (p.shape === "line") { const l = p.points.length > 2 ? smooth(p.points, false) : p.points; return l.slice(1).map((q, i) => place(capsule(...l[i], ...q, p.thick))); }
  if (p.shape === "text") { const l = letters(p.text, w, h); return l.strokes.map((q) => place(capsule(...q, l.thick))); }
  if (p.shape === "box") return [place(box(w, h))];
  return [place(UNIT[p.shape]().map(([x, y]) => [(x * w) / 2, (y * h) / 2]))];
}
export function inside(poly, x, y) { let is = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is; } return is; }
// How far a point is from an outline: negative inside.
export function away(poly, x, y) {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2);
  }
  return inside(poly, x, y) ? -Math.sqrt(d) : Math.sqrt(d);
}
export const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] * p[i][1] - p[i][0] * p[j][1]) / 2; return a; };
export function bounds(points) { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of points) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; }
// The part of a shape on one side of a straight edge: test(p) is 0 or more there.
export function clip(poly, test) {
  const out = []; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[j], b = poly[i], u = test(a), v = test(b); if (u >= 0 !== v >= 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } if (v >= 0) out.push(b); } return out;
}
// Lowers f to the distance from one outline, minus "edge" (negative inside). Exact close to the line that will be cut, and cut off further away, because only that line matters.
function press(f, nx, p, [i0, i1, j0, j1], x0, y0, step, edge) {
  const w = i1 - i0, reach = Math.abs(edge) + step * 2; if (w < 1 || j1 <= j0) return;
  const near = new Float64Array(w * (j1 - j0)).fill(reach * reach), hits = Array.from({ length: j1 - j0 }, () => []);
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j], [bx, by] = p[i], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey || 1;
    for (let v = Math.max(j0, Math.floor((Math.min(ay, by) - reach - y0) / step)); v < Math.min(j1, Math.ceil((Math.max(ay, by) + reach - y0) / step) + 1); v++) {
      const y = y0 + v * step; if (ay > y !== by > y) hits[v - j0].push((ex * (y - ay)) / ey + ax);
      let s = 0, e = 1; if (ey) { s = (y - reach - ay) / ey; e = (y + reach - ay) / ey; if (s > e) [s, e] = [e, s]; s = Math.max(0, Math.min(1, s)); e = Math.max(0, Math.min(1, e)); } // the piece of this side that is near this row
      const xa = ax + ex * s, xb = ax + ex * e, to = Math.min(i1, Math.ceil((Math.max(xa, xb) + reach - x0) / step) + 1);
      for (let u = Math.max(i0, Math.floor((Math.min(xa, xb) - reach - x0) / step)); u < to; u++) { const x = x0 + u * step, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l)), q = (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2, k = (v - j0) * w + u - i0; if (q < near[k]) near[k] = q; }
    }
  }
  for (let v = j0; v < j1; v++) { const h = hits[v - j0].sort((a, b) => a - b); let n = 0; for (let u = i0; u < i1; u++) { while (n < h.length && h[n] <= x0 + u * step) n++; const d = Math.sqrt(near[(v - j0) * w + u - i0]), z = (n % 2 ? -d : d) - edge, k = v * nx + u; if (z < f[k]) f[k] = z; } }
}
// The line to cut along: all shapes together with a thin white edge, cut straight at the floor (y = 0).
// Returns the outer loops, biggest first. Holes are left out, because nobody wants to cut those.
export function cutline(polys, edge) {
  const step = 0.08, boxes = polys.map(bounds), pad = edge + step * 2, all = bounds(boxes.flatMap((b) => [[b[0], b[1]], [b[2], b[3]]]));
  const x0 = all[0] - pad, y0 = Math.max(all[1] - pad, -pad), nx = Math.ceil((all[2] + pad - x0) / step) + 1, ny = Math.ceil((all[3] + pad - y0) / step) + 1; if (!(nx > 2 && ny > 2 && nx * ny < 1e6)) return []; const f = new Float64Array(nx * ny).fill(1);
  polys.forEach((p, k) => { const [a, b, c, d] = boxes[k]; press(f, nx, p, [Math.max(0, Math.floor((a - pad - x0) / step)), Math.min(nx, Math.ceil((c + pad - x0) / step) + 1), Math.max(0, Math.floor((b - pad - y0) / step)), Math.min(ny, Math.ceil((d + pad - y0) / step) + 1)], x0, y0, step, edge); });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; f[k] = Math.max(f[k], -(y0 + j * step)); if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) f[k] = Math.max(f[k], 1e-3); if (Math.abs(f[k]) < 1e-9) f[k] = 1e-9; }
  // Walk along the edge of the grid's inside, keeping the inside on the left.
  const next = new Map(), pts = new Map(), pt = (a, b) => { const k = a < b ? a * nx * ny + b : b * nx * ny + a; if (!pts.has(k)) { const t = f[a] / (f[a] - f[b]), ax = a % nx, ay = (a - ax) / nx, bx = b % nx, by = (b - bx) / nx; pts.set(k, [x0 + (ax + (bx - ax) * t) * step, Math.max(0, y0 + (ay + (by - ay) * t) * step)]); } return k; };
  const TABLE = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, c = [a, a + 1, a + 1 + nx, a + nx], m = c.reduce((s, k, q) => s + (f[k] < 0 ? 1 << q : 0), 0); for (const [p, q] of TABLE[m] ?? []) next.set(pt(c[q], c[(q + 1) % 4]), pt(c[p], c[(p + 1) % 4])); }
  const loops = []; while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { loop.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; } if (loop.length > 5) loops.push(loop); }
  const sized = loops.map((loop) => ({ loop, area: area(loop) })), sign = Math.sign(sized.reduce((a, b) => (Math.abs(b.area) > Math.abs(a.area) ? b : a), { area: 0 }).area) || 1;
  return sized.filter((o) => o.area * sign > 0.02).sort((a, b) => Math.abs(b.area) - Math.abs(a.area)).map((o) => tidy(sign < 0 ? o.loop.reverse() : o.loop));
}
// Leaves out points that lie on a straight line between their neighbours.
function tidy(loop) { const keep = []; for (let i = 0; i < loop.length; i++) { const a = keep.at(-1) ?? loop.at(-1), b = loop[i], c = loop[(i + 1) % loop.length], ex = c[0] - a[0], ey = c[1] - a[1], l = Math.hypot(ex, ey); if (l > 0.6 || Math.abs((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / (l || 1) > 0.0015 || Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) keep.push(b); } return keep; }
