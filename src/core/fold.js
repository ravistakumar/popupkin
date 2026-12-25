// Turns the figures into paper that folds: where every strip, fold, glue tab and glue spot goes, and where all of it is at any opening angle.
//
// A stage card opens to 90 degrees. Every figure stands on a strip that makes a parallelogram with the floor and the wall, so it
// stays parallel to the wall. Measured along the floor and along the wall, nothing ever moves: that is why it can't tear or collide.
// A flat card opens to 180 degrees. Every figure has a fold down its middle and is glued along two lines, 60 degrees from the
// card's own fold. All of them lean the same way at the same time, so they can't collide either.
import { outlines, cutline, clip, bounds, inside } from "./shapes.js";

export const LONG = 18; // the card is always 18 cm along its fold
export const DEEP = 12; // and each half reaches 12 cm away from it
export const TAB = 0.9;
export const EDGE = 0.13; // the white edge around every figure
export const ROOM = 0.2; // how far everything stays inside the card
export const SPREAD = Math.PI / 3; // between the card's own fold and a glue line of a flat card
export const GAP = 1.2; // the least space between two rows
export const maxAngle = (kind) => (kind === "stage" ? Math.PI / 2 : Math.PI);

export function artOf(parts) { return parts.map((p) => ({ color: p.color, polys: outlines(p), text: p.shape === "text" })); }

// One figure in centimetres, standing on y = 0.
function cutOut(f) {
  const art = artOf(f.parts), b = bounds(art.flatMap((a) => a.polys.flat())), sink = f.height * 0.02, k = (f.height + sink) / Math.max(1e-6, b[3] - b[1]), y0 = b[1];
  const move = (l) => l.map(([x, y]) => [x * k, (y - y0) * k - sink]), big = art.map((a) => ({ ...a, polys: a.polys.map(move) })), loops = cutline(big.flatMap((a) => a.polys), EDGE);
  const loop = loops[0] ?? [[-0.5, 0], [0.5, 0], [0, 0.5]], box = bounds(loop);
  return { name: f.name, x: f.x, depth: f.depth, height: f.height, loop, bits: loops.length, box, art: big.map((a) => ({ ...a, polys: a.polys.map((p) => (Math.min(...p.map((q) => q[1])) < 0 ? clip(p, (q) => q[1]) : p)).filter((p) => p.length > 2) })) };
}

// Where there is paper, in squares of 1 mm. x runs over the width of the card.
const NX = LONG * 10, NY = DEEP * 10;
export function paper(fig) {
  const m = new Uint8Array(NX * NY), i0 = Math.max(0, Math.floor((fig.x + fig.box[0] + LONG / 2) * 10)), i1 = Math.min(NX, Math.ceil((fig.x + fig.box[2] + LONG / 2) * 10)), j1 = Math.min(NY, Math.ceil(fig.box[3] * 10));
  for (let j = 0; j < j1; j++) for (let i = i0; i < i1; i++) if (inside(fig.loop, (i + 0.5) / 10 - LONG / 2 - fig.x, (j + 0.5) / 10)) m[j * NX + i] = 1;
  return m;
}
function count(m, x0, x1, y0, y1) {
  let n = 0, all = 0; const i0 = Math.max(0, Math.round((x0 + LONG / 2) * 10)), i1 = Math.min(NX, Math.round((x1 + LONG / 2) * 10));
  for (let j = Math.max(0, Math.round(y0 * 10)); j < Math.min(NY, Math.round(y1 * 10)); j++) for (let i = i0; i < i1; i++) { all++; n += m[j * NX + i]; }
  return all ? n / all : 0;
}
// How high the paper reaches in every column.
const skyline = (f) => Array.from({ length: NX }, (_, i) => { for (let j = NY - 1; j >= 0; j--) if (f.paper[j * NX + i]) return (j + 1) / 10; return 0; });
const letter = (i) => "ABCDEFGHJKLMNPQRSTUVWXYZ"[i % 24] + (i >= 24 ? Math.floor(i / 24) + 1 : "");

function stage(figs) {
  const strips = [], layers = figs.slice().sort((a, b) => a.depth - b.depth); layers.forEach((f) => { f.paper = paper(f); });
  const cross = (a, b, s) => a < s.x1 + 0.12 && b > s.x0 - 0.12;
  // Looks for the best place for one strip behind figure f, between left and right.
  function find(f, left, right) {
    const behind = layers.filter((g) => g.depth < f.depth - 0.01).reverse(), top = f.box[3], d = f.depth, wide = right - left, crown = skyline(f); let best = null;
    for (let w = Math.min(5, Math.floor(wide * 4) / 4); w >= Math.min(1.5, wide); w -= 0.5) for (let a = left; a <= right - w + 1e-6; a += 0.25) for (let h = Math.max(1.3, Math.floor(Math.min(top - 0.3, top * 0.8) * 4) / 4); h >= 1.2; h -= 0.25) {
      const b = a + w, hidden = count(f.paper, a, b, 0, h); if (hidden * w * h < 1.5 || hidden < 0.3) continue;
      // Going back from the figure, the strip ends at the first one it can be glued to, or at the wall.
      let start = 0, on = null, blocked = false;
      for (const g of behind) {
        if (count(g.paper, a - 0.1, b + 0.1, h - TAB - 0.1, h + 0.1) === 1) { start = g.depth; on = g; break; }
        if (count(g.paper, a - 0.15, b + 0.15, h - 0.2, h + 0.2) > 0 || strips.some((s) => s.d === g.depth && cross(a, b, s) && s.h > h - 0.2)) { blocked = true; break; }
      }
      if (blocked || d - start < GAP - 0.01) continue;
      if (strips.some((s) => cross(a, b, s) && (Math.abs(s.d - d) < TAB + 0.1 // glue tabs on the floor, one on top of the other
        || (s.start < d && start < s.d && Math.abs(s.h - h) < 0.3) // two strips at the same height
        || (start >= s.start - 0.01 && start <= s.d + 0.01 && (s.start === start || start < s.d - 0.01) && s.h > h - TAB - 0.15 && s.h - (s.start === start ? TAB : 0) < h + 0.15) // this tab and another strip
        || (s.start >= start - 0.01 && s.start < d && h > s.h - TAB - 0.15 && h < s.h + 0.15)))) continue; // another tab and this strip
      // A strip that is lower than the figure can't be seen from above either.
      const seen = Math.max(0, (d - start) * 0.5 - (Math.min(...crown.slice(Math.round((a + LONG / 2) * 10), Math.round((b + LONG / 2) * 10))) - h));
      const score = -600 * (1 - hidden) + 5 * Math.min(h / top, 0.6) + 4 * Math.min(w / wide, 0.5) - Math.abs((a + b) / 2 - (left + right) / 2) * 0.8 - (d - start) * 0.12 - seen * 2.5;
      if (!best || score > best.score) best = { x0: a, x1: b, h, d, start, on, hidden, score, fig: f };
    }
    return best;
  }
  for (const f of layers) {
    const l = Math.max(-LONG / 2 + ROOM, f.x + f.box[0]), r = Math.min(LONG / 2 - ROOM, f.x + f.box[2]), parts = r - l > 9 ? [[l, (l + r) / 2 - 0.2], [(l + r) / 2 + 0.2, r]] : [[l, r]]; f.strips = [];
    for (const [a, b] of parts) { const s = b - a > 1 ? find(f, a, b) : null; if (s) { strips.push(s); f.strips.push(s); } }
  }
  strips.forEach((s, i) => { s.name = `strip ${i + 1}`; s.back = letter(i * 2); s.foot = letter(i * 2 + 1); });
  return { figs: layers, strips };
}

// The places along the floor line where a figure really touches the floor, on one side of its fold.
function feet(f, side) {
  const runs = []; let from = null; for (let r = 0.3; r < 13; r += 0.05) { const on = inside(f.loop, side * r, 0.06); if (on && from === null) from = r; if (!on && from !== null) { runs.push([from, r]); from = null; } }
  return runs.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? [0, 0];
}
function flat(figs) {
  const layers = figs.slice().sort((a, b) => a.depth - b.depth); let n = 0;
  for (const f of layers) f.tabs = [1, -1].map((side) => { const [r0, r1] = feet(f, side); return { side, r0: r0 + 0.1, r1: r1 - 0.1, name: letter(n++) }; });
  return { figs: layers, strips: [] };
}
// The outline of a glue tab that hangs under the floor line of a flat card's figure, in the figure's own measures.
export const tabLoop = (t) => { const s = TAB * 0.6; return [[t.r0, 0], [t.r0 + s, -TAB], [t.r1 - s, -TAB], [t.r1, 0]].map(([x, y]) => [x * t.side, y]); };

export function build(recipe) {
  const figs = recipe.figures.map(cutOut), all = recipe.kind === "stage" ? stage(figs) : flat(figs);
  return { recipe, kind: recipe.kind, ...all, wall: recipe.wall && { color: recipe.wall.color, art: artOf(recipe.wall.parts) }, floor: { color: recipe.floor.color, art: artOf(recipe.floor.parts) }, cover: { color: recipe.cover.color, art: artOf(recipe.cover.parts) } };
}

const add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]), mul = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
// Where every panel is when the card is open by this angle. A point (x, y) of a panel is at o + x * ex + y * ey.
// Right, up and towards you are X, Y and Z. One half of the card always lies on the table.
export function pose(card, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), X = [1, 0, 0], AWAY = [0, 0, -1], out = [], half = DEEP / 2;
  if (card.kind === "stage") {
    const up = [0, s, c], at = (u, v, x = 0) => [x, v * s, u + v * c];
    out.push({ what: "floor", o: [0, 0, half], ex: X, ey: AWAY, w: LONG, h: DEEP }, { what: "wall", o: mul(up, half), ex: X, ey: up, w: LONG, h: DEEP }, { what: "cover", o: mul(up, half), ex: X, ey: mul(up, -1), w: LONG, h: DEEP });
    for (const f of card.figs) {
      for (const t of f.strips) out.push({ what: "top", strip: t, o: at(t.d, t.h), ex: X, ey: AWAY, loop: [[t.x0, 0], [t.x1, 0], [t.x1, t.d - t.start], [t.x0, t.d - t.start]] }, { what: "front", strip: t, o: at(t.d, 0), ex: X, ey: up, loop: [[t.x0, 0], [t.x1, 0], [t.x1, t.h], [t.x0, t.h]] });
      out.push({ what: "figure", fig: f, o: at(f.depth, 0, f.x), ex: X, ey: up, loop: f.loop });
    }
  } else {
    const left = [c, s, 0], m = [Math.cos(angle / 2), Math.sin(angle / 2), 0], a = Math.atan2(Math.cos(SPREAD), -Math.sin(SPREAD) * Math.cos(angle / 2));
    const crease = add(mul(AWAY, Math.cos(a)), mul(m, Math.sin(a))), glue = (side) => add(mul(AWAY, Math.cos(SPREAD)), mul(side, Math.sin(SPREAD)));
    out.push({ what: "floor", side: 1, o: [0, 0, 0], ex: X, ey: AWAY, w: DEEP * 2, h: LONG }, { what: "floor", side: -1, o: [0, 0, 0], ex: mul(left, -1), ey: AWAY, w: DEEP * 2, h: LONG }, { what: "cover", o: mul(left, half), ex: left, ey: AWAY, w: DEEP, h: LONG });
    for (const f of card.figs) for (const side of [1, -1]) out.push({ what: "figure", fig: f, side, o: [0, 0, f.depth - LONG / 2], ex: side > 0 ? glue(X) : mul(glue(left), -1), ey: crease, loop: f.halves?.[side] ?? ((f.halves ??= {})[side] = clip(f.loop, (p) => p[0] * side)) });
  }
  return out;
}
export const place = (panel, [x, y]) => [0, 1, 2].map((i) => panel.o[i] + x * panel.ex[i] + y * panel.ey[i]);
// The same for a flat card, on paper: where a point of a figure ends up on the closed card. x is away from the fold, y is down from the far edge.
export const closed = (card, f, [x, y]) => (card.kind === "stage" ? { x: f.x + x, y: f.depth + y } : { x: Math.abs(x) * Math.sin(SPREAD) + y * Math.cos(SPREAD), y: f.depth - Math.abs(x) * Math.cos(SPREAD) + y * Math.sin(SPREAD) });
// The line on the floor where a point of a flat card's figure is glued, in the measures of the floor picture.
export const glueLine = (f, x, below = 0) => { const s = Math.sign(x) || 1, r = Math.abs(x), n = [-s * Math.cos(SPREAD), Math.sin(SPREAD)]; return [s * r * Math.sin(SPREAD) + n[0] * below, LONG / 2 - f.depth + r * Math.cos(SPREAD) + n[1] * below]; };
