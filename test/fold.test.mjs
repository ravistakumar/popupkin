import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe } from "../src/core/recipe.js";
import { build, pose, maxAngle, glueLine } from "../src/core/fold.js";
import { judge } from "../src/core/report.js";
import { EXAMPLES, random, world, loopOf, far, crashes } from "./measure.mjs";

const good = [], failed = []; for (const r of EXAMPLES.map(parseRecipe)) good.push([r, build(r)]);
for (let i = 0; i < 160; i++) { const r = random(i % 3 ? "stage" : "flat"), c = build(r); (judge(r, c).works ? good : failed).push([r, c]); }
const angles = (c, n = 24) => Array.from({ length: n + 1 }, (_, i) => (i / n) * maxAngle(c.kind));
const near = (a, b, why) => assert.ok(far(a, b) < 1e-9, `${why}: ${far(a, b)} cm apart`);

test("the examples work, and enough random cards do too", () => { for (const [r, c] of good.slice(0, EXAMPLES.length)) assert.deepEqual(judge(r, c).problems, [], r.name); assert.ok(good.length > 30 && failed.length > 30, `${good.length} good, ${failed.length} not`); assert.ok(good.some(([, c]) => c.strips.some((s) => s.on)), "some strips sit on another figure"); assert.ok(good.slice(6).some(([, c]) => c.kind === "flat")); });

test("no panel ever stretches, from shut to open", () => {
  for (const [r, c] of good) for (const a of angles(c)) for (const p of pose(c, a)) { const flat = loopOf(p), real = flat.map((q) => world(p, q)); for (let i = 0; i < flat.length; i++) for (const j of [(i + 1) % flat.length, (i + Math.floor(flat.length / 2)) % flat.length]) assert.ok(Math.abs(far(flat[i], flat[j]) - far(real[i], real[j])) < 1e-9, `${r.name}: ${p.what}`); }
});

test("every fold and every glued edge stays joined, from shut to open", () => {
  for (const [r, c] of good) for (const a of angles(c)) {
    const panels = pose(c, a), get = (what, k, v) => panels.find((p) => p.what === what && (!k || p[k] === v)), floor = get("floor"), wall = get("wall");
    for (const s of c.strips) for (const x of [s.x0, s.x1]) {
      const top = get("top", "strip", s), front = get("front", "strip", s), fig = get("figure", "fig", s.fig);
      near(world(top, [x, 0]), world(front, [x, s.h]), `${r.name}: the fold along the top of ${s.name}`);
      near(world(front, [x, 0]), world(floor, [x, 6 - s.d]), `${r.name}: ${s.name} on the floor`);
      near(world(front, [x, s.h]), world(fig, [x - s.fig.x, s.h]), `${r.name}: ${s.fig.name} on its strip`);
      const end = world(top, [x, s.d - s.start]); if (s.on) near(end, world(get("figure", "fig", s.on), [x - s.on.x, s.h]), `${r.name}: ${s.name} on ${s.on.name}`); else near(end, world(wall, [x, s.h - 6]), `${r.name}: ${s.name} on the wall`);
    }
    if (c.kind === "flat") for (const f of c.figs) {
      const [right, left] = [1, -1].map((side) => panels.find((p) => p.fig === f && p.side === side)), pages = { 1: panels.find((p) => p.what === "floor" && p.side === 1), [-1]: panels.find((p) => p.what === "floor" && p.side === -1) };
      for (const y of [0, 1, f.box[3]]) near(world(right, [0, y]), world(left, [0, y]), `${r.name}: the middle fold of ${f.name}`);
      for (const x of [0.5, 2, f.box[2], -0.5, f.box[0]]) near(world(x > 0 ? right : left, [x, 0]), world(pages[Math.sign(x)], glueLine(f, x)), `${r.name}: ${f.name} on the floor`);
    }
  }
});

// Where the third corner of a paper triangle must be, found by trying, from lengths alone.
function settle(points, lengths, start) { let p = start.slice(); for (let k = 0; k < 4000; k++) for (const [i, q] of points.entries()) { const d = far(p, q) || 1e-9, m = ((d - lengths[i]) / d) * 0.9; p = p.map((v, j) => v - (v - q[j]) * m); } return p; }
test("the middle fold is where paper of these lengths has to be", () => {
  for (const [r, c] of good.filter(([, c]) => c.kind === "flat").slice(0, 8)) for (const a of [0.4, 1.2, 2, 2.8]) for (const f of c.figs) {
    const page = (side, [x, y]) => (side > 0 ? [x, 0, -y] : [-x * Math.cos(a), -x * Math.sin(a), -y]), z = 9 - f.depth, tip = [0, 0, -z], g1 = page(1, glueLine(f, 3)), g2 = page(-1, glueLine(f, -3)).map((v, i) => (i < 2 ? v : v));
    const left = [Math.abs(glueLine(f, -3)[0]) * Math.cos(a), Math.abs(glueLine(f, -3)[0]) * Math.sin(a), g2[2]], up = world(pose(c, a).find((p) => p.fig === f), [0, 5]), found = settle([tip, g1, left], [5, Math.hypot(3, 5), Math.hypot(3, 5)], up.map((v, i) => v + [0.4, 0.5, 0.3][i]));
    assert.ok(far(up, found) < 0.02, `${r.name} at ${a}: ${far(up, found)}`);
  }
});

test("shut, everything is flat and inside the card", () => {
  for (const [r, c] of good) for (const p of pose(c, 0)) for (const q of loopOf(p)) { const [x, y, z] = world(p, q); assert.ok(Math.abs(y) < 1e-9, "flat"); if (c.kind === "stage") assert.ok(Math.abs(x) <= 9 && z >= -1e-9 && z <= 12 + 1e-9, `${r.name}: ${p.what} ${p.fig?.name} at ${x}, ${z}`); else assert.ok(x >= -1e-9 && x <= 12 + 1e-9 && Math.abs(z) <= 9 + 1e-9, `${r.name}: ${p.what} ${p.fig?.name} at ${x}, ${z}`); }
});

test("nothing goes through anything else while the card opens", () => { for (const [r, c] of good) for (const a of angles(c, 12).slice(1)) assert.equal(crashes(pose(c, a)), null, `${r.name} at ${a}`); });
test("the crash test itself can see a crash", () => {
  const [, c] = good.find(([, k]) => k.strips.some((s) => s.on)), s = c.strips.find((v) => v.on), bad = { ...c, strips: [], figs: c.figs.map((f) => ({ ...f, strips: f.strips.map((v) => (v === s ? { ...v, start: 0 } : v)) })) };
  assert.match(crashes(pose(bad, 1)) ?? "", /goes through/);
});

test("a figure that is too tall is caught, and the advice works", () => {
  let checked = 0; for (const base of EXAMPLES) { const big = structuredClone(base); big.figures[0].height = 16; const r = parseRecipe(big), c = build(r), report = judge(r, c); assert.equal(report.works, false); if (/falls into/.test(report.problems[0])) continue; checked++; assert.ok(pose(c, 0).some((p) => loopOf(p).some((q) => { const [x, , z] = world(p, q); return c.kind === "stage" ? z > 12 : x > 12 || Math.abs(z) > 9; })), "it really sticks out");
    const tall = Number(report.problems.join("\n").match(/"height" ([\d.]+)/)[1]); big.figures[0].height = tall; assert.doesNotMatch(judge(parseRecipe(big)).problems.join("\n"), /stick/); assert.ok(tall > 5); }
  assert.ok(checked >= 5);
});
test("other mistakes get clear advice", () => {
  const box = (name, height, x, depth, w = 4) => ({ name, height, x, depth, parts: [{ shape: "box", size: [w, height], at: [0, 0] }] }), says = (kind, figures, more = {}) => judge(parseRecipe({ kind, cover: {}, floor: {}, ...more, figures })).problems.join("\n");
  assert.match(says("stage", [box("cat", 5, 0, 3), box("dog", 5, 1, 3)]), /same place/);
  assert.match(says("stage", [box("cat", 5, 0, 2), box("dog", 5, 1, 2.6)]), /at least 1.2 cm apart/);
  assert.match(says("stage", [box("mouse", 3, 0, 2), box("whale", 6, 0, 5, 8)]), /"mouse" is hidden/);
  assert.match(says("stage", [box("cat", 5, 8, 3)]), /past the side/);
  assert.match(says("stage", [{ ...box("cat", 6, 0, 3), parts: [{ shape: "oval", size: [2, 2], at: [0, 0] }, { shape: "oval", size: [2, 2], at: [0, 6] }] }]), /falls into 2 pieces/);
  assert.match(says("flat", [{ ...box("flower", 8, 0, 6), parts: [{ shape: "line", points: [[0, 0], [0, 6]], thick: 0.5 }, { shape: "oval", size: [4, 4], at: [0, 6] }] }]), /nothing to glue/);
  assert.match(says("flat", [box("cat", 5, 0, 6), box("dog", 4, 0, 6.8)]), /1.4 cm apart/);
  const words = (at, size) => ({ parts: [{ shape: "text", text: "Hello there", at, size }] });
  assert.match(says("stage", [box("wall-e", 8, 0, 2, 12)], { wall: words([0, -1], [8, 1]) }), /hidden behind "wall-e"/);
  assert.match(says("stage", [box("cat", 5, 0, 3)], { cover: words([7, 0], [8, 1]) }), /over the edge/);
  assert.match(says("stage", [box("cat", 5, 0, 3)], { cover: words([0, 0], [1, 1]) }), /too small/);
});
