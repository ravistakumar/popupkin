import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe } from "../src/core/recipe.js";
import { build, pose, maxAngle } from "../src/core/fold.js";
import { judge } from "../src/core/report.js";
import { glue, pack, pieces, allPages, AREA } from "../src/core/sheets.js";
import { EXAMPLES, random, world, far, within } from "./measure.mjs";

const cards = EXAMPLES.map((r) => build(parseRecipe(r))); for (let i = 0; cards.length < 24; i++) { const r = random(i % 3 ? "stage" : "flat"), c = build(r); if (judge(r, c).works) cards.push(c); }

test("every glue tab has the same size and shape as its spot, and its own letter", () => {
  for (const c of cards) { const all = glue(c); assert.equal(all.length, c.strips.length * 2 + (c.kind === "flat" ? c.figs.length * 2 : 0)); assert.equal(new Set(all.map((g) => g.name)).size, all.length);
    for (const g of all) for (let i = 0; i < g.tab.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(far(g.tab[i], g.tab[j]) - far(g.spot[i], g.spot[j])) < 1e-9, g.name); }
});
test("when a tab folds over, it lands on its spot", () => {
  for (const c of cards) for (const a of [0.7, maxAngle(c.kind)]) { const panels = pose(c, a); for (const g of glue(c)) for (const k of [0, c.kind === "flat" ? 3 : 1]) {
    const x = g.tab[k][0], from = c.kind === "flat" ? world(panels.find((p) => p.fig === g.piece && p.side === Math.sign(x)), g.tab[k]) : g.name === g.piece.foot ? world(panels.find((p) => p.strip === g.piece && p.what === "front"), g.tab[k]) : world(panels.find((p) => p.strip === g.piece && p.what === "top"), [x, g.tab[k][1] - g.piece.h]);
    const page = typeof g.on === "string" ? panels.find((p) => p.what === g.on && (!p.side || p.side === Math.sign(x))) : panels.find((p) => p.fig === g.on); assert.ok(far(from, world(page, g.spot[k])) < 1e-9, `${g.name}: ${far(from, world(page, g.spot[k]))}`); } }
});
test("spots lie on the paper and never on top of each other", () => {
  for (const c of cards) { const all = glue(c); for (const g of all) { for (const p of g.spot) if (typeof g.on === "string") { const [w, h] = c.kind === "stage" ? [9, 6] : [12, 9]; assert.ok(Math.abs(p[0]) < w && Math.abs(p[1]) < h + 1e-9, `${g.name} is on the page`); } else assert.ok(within(g.on.loop, p, 0), `${g.name} is on the ${g.on.name}`);
    for (const o of all) if (o !== g && o.on === g.on) { const m = [0, 1].map((i) => g.spot.reduce((s, p) => s + p[i], 0) / g.spot.length); for (const p of [...g.spot, m]) assert.ok(!within(o.spot, p, 0.02), `${g.name} on ${o.name}`); } } }
});
const placed = (i) => i.piece.loop.map(([x, y]) => { const [a, b] = [[x, y], [-y, x], [-x, -y], [y, -x]][i.quarter]; return [a + i.x, b + i.y]; });
test("all pieces are printed once, inside the page, without touching", () => {
  for (const c of cards) { const pages = pack(c), names = pages.flat().map((i) => i.piece.name); assert.deepEqual(names.sort(), pieces(c).map((p) => p.name).sort()); assert.equal(names.length, c.figs.length + c.strips.length);
    for (const page of pages) { const all = page.map(placed); for (const [i, l] of all.entries()) { for (const p of l) assert.ok(p[0] >= 0 && p[1] >= 0 && p[0] <= AREA[0] && p[1] <= AREA[1], "on the page"); all.forEach((o, j) => { if (i !== j) for (const p of l) assert.ok(!within(o, p, 0), `${page[i].piece.name} overlaps ${page[j].piece.name}`); }); } } }
});
test("pages are in real size and fit both A4 and Letter", () => {
  for (const c of cards.slice(0, 6)) for (const svg of allPages(c)) { const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number); assert.ok(svg.includes(`width="${w}cm" height="${h}cm"`)); assert.ok(w <= 21 - 1.2 && h <= 27.94 - 1.2, `${w} x ${h}`); assert.doesNotMatch(svg, /NaN|undefined|Infinity/); }
});
test("figure outlines with tabs are still one simple shape", () => {
  for (const c of cards) for (const p of pieces(c)) { const l = p.loop; for (const t of p.tabs) for (const q of t.tab) assert.ok(l.some((v) => far(v, q) < 1e-9), `${p.name} has tab ${t.name}`);
    const side = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); for (let i = 0; i < l.length; i++) for (let j = i + 2; j < l.length; j++) { if (i === 0 && j === l.length - 1) continue; const [a, b, u, v] = [l[i], l[i + 1], l[j], l[(j + 1) % l.length]]; assert.ok(!(side(a, b, u) * side(a, b, v) < -1e-9 && side(u, v, a) * side(u, v, b) < -1e-9), `${p.name} crosses itself`); } }
});
