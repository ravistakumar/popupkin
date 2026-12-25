// The camera, and a flat drawing of the card at any opening angle, for the printed steps and for the picture an AI gets back.
import { pose, place, maxAngle, DEEP } from "./fold.js";
import { clip, area } from "./shapes.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FAR = 62; // how far away the camera is, in cm
export const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const halfBox = (p) => (p.side ? clip(box(p.w, p.h), (q) => q[0] * p.side) : box(p.w, p.h));
export const shape = (p) => p.loop ?? halfBox(p);

// Looks at the card so that it fits the area [left, top, right, bottom] on the screen.
export function camera(card, angle, area, yaw = 0, panels = pose(card, angle)) {
  const t = Math.min(1, angle / maxAngle(card.kind)), e = t * t * (3 - 2 * t), stage = card.kind === "stage", pitch = ((stage ? 60 + (24 - 60) * e : 60 + (36 - 60) * e) * Math.PI) / 180;
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], right = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross(back, right), aim = [stage ? 0 : DEEP / 2 * (1 - e), 2.5 * e, stage ? DEEP / 2 * (1 - e * 0.4) : 0];
  const eye = [0, 1, 2].map((i) => aim[i] + back[i] * FAR), see = (p) => { const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], z = -dot(v, back); return [dot(v, right) / z, -dot(v, up) / z, z]; };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of panels) { if (p.what === "top" || p.what === "front") continue; const l = p.loop ? [[p.fig.box[0], 0], [p.fig.box[2], 0], [p.fig.box[2], p.fig.box[3]], [p.fig.box[0], p.fig.box[3]]].filter((q) => !p.side || q[0] * p.side > 0) : halfBox(p); for (const q of l) { const s = see(place(p, q)); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); } }
  const f = Math.min((area[2] - area[0]) / (x1 - x0), (area[3] - area[1]) / (y1 - y0)), cx = (area[0] + area[2]) / 2 - ((x0 + x1) / 2) * f, cy = (area[1] + area[3]) / 2 - ((y0 + y1) / 2) * f;
  return { eye, right, up, back, f, cx, cy, see: (p) => { const s = see(p); return [cx + s[0] * f, cy + s[1] * f, s[2]]; } };
}
const shade = (c, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("")}`;
const LIGHT = [-0.42, 0.72, 0.55];
const turned = (l) => (area(l) < 0 ? l.slice().reverse() : l);
// A strip gets the colour of what is behind it, so that you hardly see it.
export function stripColor(card, strip) {
  if (!strip.on) return card.wall.color;
  const sum = new Map(); for (const a of strip.on.art) if (!a.text) sum.set(a.color, (sum.get(a.color) ?? 0) + a.polys.reduce((s, l) => s + Math.abs(area(l)), 0));
  return [...sum].sort((a, b) => b[1] - a[1])[0]?.[0] ?? card.wall.color;
}

// All shapes to fill, from far to near. This works because everything in the card stands in rows.
export function drawing(card, angle, view, yaw = 0) {
  const panels = pose(card, angle), cam = camera(card, angle, view, yaw, panels), out = [], light = (p) => 0.8 + 0.24 * Math.abs(dot(cross(p.ex, p.ey), LIGHT));
  const put = (p, loops, color) => { const polys = loops.filter((l) => l.length > 2).map((l) => turned(l.map((q) => { const s = cam.see(place(p, q)); return [s[0], s[1]]; }))); if (polys.length) out.push({ polys, color: shade(color, Math.min(1, light(p))), what: p.what }); };
  const page = (p, art, color) => { put(p, [shape(p)], color); const cut = (l) => [[1, 0, p.w / 2], [-1, 0, p.w / 2], [0, 1, p.h / 2], [0, -1, p.h / 2], ...(p.side ? [[p.side, 0, 0]] : [])].reduce((s, [a, b, c]) => clip(s, (q) => a * q[0] + b * q[1] + c), l); for (const a of art) put(p, a.polys.map(cut), a.color); };
  const facing = (p) => dot(cross(p.ex, p.ey), [0, 1, 2].map((i) => cam.eye[i] - p.o[i])) > 0;
  for (const p of panels) if (p.what === "floor") page(p, card.floor.art, card.floor.color); else if (p.what === "wall" && facing(p)) page(p, card.wall.art, card.wall.color);
  if (angle > 0.03) for (const depth of new Set(card.figs.map((f) => f.depth))) {
    for (const p of panels) {
      if (p.what === "top" && p.strip.start < depth && p.strip.d >= depth) { const near = p.strip.d - depth, far = p.strip.d - Math.max(p.strip.start, ...card.figs.map((g) => g.depth).filter((d) => d < depth - 0.01)); if (far > near) put(p, [[[p.strip.x0, near], [p.strip.x1, near], [p.strip.x1, far], [p.strip.x0, far]]], stripColor(card, p.strip)); }
      if (p.what === "front" && p.strip.d === depth) put(p, [p.loop], stripColor(card, p.strip));
    }
    for (const p of panels) if (p.what === "figure" && p.fig.depth === depth) { put(p, [p.loop], "#ffffff"); for (const a of p.fig.art) put(p, p.side ? a.polys.map((l) => clip(l, (q) => q[0] * p.side)) : a.polys, a.color); }
  }
  for (const p of panels) if (p.what === "cover" && facing(p)) page(p, card.cover.art, card.cover.color);
  return { shapes: out, cam, panels };
}
