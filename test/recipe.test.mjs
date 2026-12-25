import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRecipe, plain, RecipeError } from "../src/core/recipe.js";
import { SHAPES } from "../src/core/shapes.js";
import { build } from "../src/core/fold.js";
import { judge } from "../src/core/report.js";
import { allPages } from "../src/core/sheets.js";
import { chatPrompt, changePrompt, fixPrompt, EXAMPLE } from "../src/core/prompt.js";

const part = { shape: "oval", size: [5, 5], at: [0, 0], color: "#e4572e" }, one = (p, kind = "stage") => ({ kind, cover: { color: "#ffffff", parts: [] }, floor: { color: "#ffffff" }, figures: [{ name: "a", height: 6, x: 0, depth: 4, parts: [p] }] });
test("finds the recipe inside a chatty answer", () => { assert.equal(parseRecipe(`Sure! Here it is:\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nEnjoy!`).name, "Cat on the keyboard"); assert.equal(parseRecipe(EXAMPLE.replace(/"/g, (q, i) => (i % 2 ? "\u201c" : "\u201d"))).name, "Cat on the keyboard"); });
test("the example in the guide folds", () => { assert.deepEqual(judge(parseRecipe(EXAMPLE)).problems, []); });
test("the recipe in the README folds", () => { const [, json] = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8").match(/```json\n(\{\n  "name"[^]*?)```/); assert.deepEqual(judge(parseRecipe(json)).problems, []); });
test("reading a recipe twice changes nothing", () => { const r = parseRecipe(EXAMPLE); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(plain(r)))), r); });
test("every shape in the guide can be cut out, in both kinds of card", () => { for (const kind of ["stage", "flat"]) for (const shape of SHAPES) { const c = build(parseRecipe(one({ ...part, shape, text: "HI", points: [[-2, 0], [2, 0], [0, 4]], thick: 1 }, kind))); assert.ok(c.figs[0].loop.length > 2, shape); assert.ok(allPages(c).length > 1); } });
test("short colors and other words for the kind work", () => { assert.equal(parseRecipe(one({ ...part, color: "#fA3" })).figures[0].parts[0].color, "#ffaa33"); assert.equal(parseRecipe({ ...one(part), kind: 180 }).kind, "flat"); });
test("mistakes are explained, never crash", () => {
  const good = one(part);
  for (const bad of ["", "hello", "{", '{"figures":', null, undefined, 7, [], {}, { ...good, figures: [] }, { ...good, kind: "spinning" }, { ...good, cover: "red" }, { ...good, figures: [null] }, { ...good, figures: [good.figures[0], good.figures[0]] }, { ...good, figures: Array(9).fill(good.figures[0]) }, one({ ...part, shape: "cat" }), one({ ...part, shape: "blob" }), one({ ...part, color: "red" }), one({ ...part, shape: "text", text: "\u{1F600}" })]) {
    assert.throws(() => parseRecipe(bad), (e) => e instanceof RecipeError && e.problems.length > 0 && e.problems.every((p) => typeof p === "string" && p), JSON.stringify(bad)?.slice(0, 80));
  }
});
test("wild numbers get an explanation or a finite card, and never a crash", () => {
  for (const v of [1e9, -1e9, 0, "7", NaN, null, {}]) for (const kind of ["stage", "flat"]) for (const change of [{ size: [v, v] }, { at: [v, v] }, { turn: v }, { shape: "polygon", points: [[v, 0], [1, v], [2, 2]] }]) {
    try { const r = parseRecipe(one({ ...part, ...change }, kind)), c = build(r), j = judge(r, c); assert.ok(c.figs.every((f) => f.loop.flat().every(Number.isFinite))); assert.ok(j.works || j.problems.length); if (j.works) assert.doesNotMatch(allPages(c).join(""), /NaN|undefined/); } catch (e) { assert.ok(e instanceof RecipeError, `${kind} ${JSON.stringify(change)} ${e.stack}`); }
  }
});
test("the prompts carry the wish, the guide and the card", () => {
  assert.match(chatPrompt("a llama"), /a llama[^]*THE RECIPE[^]*Cat on the keyboard/);
  assert.match(changePrompt("add a hat", plain(parseRecipe(EXAMPLE))), /add a hat[^]*Cat on the keyboard/);
  assert.match(fixPrompt(["the hat sticks out"], "{ broken"), /the hat sticks out[^]*\{ broken/);
});

test("a figure that would grow to many metres is refused at once", () => {
  const figure = (size) => ({ kind: "stage", figures: [{ name: "worm", height: 16, x: 0, depth: 3, parts: [{ shape: "box", size, at: [0, 0] }] }] });
  for (const size of [[200, 0.02], [200, 1], [50, 10]]) { const start = Date.now(); assert.throws(() => parseRecipe(figure(size)), /too wide for its height/); assert.ok(Date.now() - start < 500); }
  assert.equal(parseRecipe(figure([8, 10])).figures.length, 1);
});
test("too many points in all are refused, and a full recipe is still folded quickly", () => {
  const full = (lines) => ({ kind: "stage", figures: ["a", "b"].map((name, n) => ({ name, height: 14, x: 0, depth: 3 + n * 3, parts: Array.from({ length: lines }, (_, k) => ({ shape: "line", points: Array.from({ length: 50 }, (_, i) => [Math.cos(i * 2.6 + k) * 6, Math.sin(i * 2.6 + k) * 6]), thick: 0.3, color: "#e4572e" })) })) });
  assert.throws(() => parseRecipe(full(21)), /2100. Use at most 2000/);
  const t = process.cpuUsage(); judge(parseRecipe(full(20))); assert.ok(process.cpuUsage(t).user < 4e6);
});
