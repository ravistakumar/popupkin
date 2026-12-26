// Reads what a chatbot wrote and turns it into a clean card, or a list of things to fix.
import { unknown, clean } from "./font.js";
import { SHAPES, outlines, bounds } from "./shapes.js";
export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a card."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/,(\s*[}\]])/g, "$1"), (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([text.includes("{") ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no card in this text. Copy your AI's whole answer, with the part between { and }."]);
}
const strip = (s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ");
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? strip(String(v)).replace(/\s+/g, " ").trim().slice(0, max) : "");

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const num = (v, what, min, max, usual) => { if (v === undefined || v === null) return usual; const n = Number(v); if (!Number.isFinite(n) || typeof v === "object") { problems.push(`${what} should be a number.`); return usual; } return Math.round(Math.min(max, Math.max(min, n)) * 1000) / 1000; };
  const pair = (v, what, min, max, usual) => { if (v === undefined || v === null) return [...usual]; if (!Array.isArray(v) || v.length !== 2) { problems.push(`${what} should be a list of 2 numbers.`); return [...usual]; } return v.map((x, i) => num(x, what, min, max, usual[i])); };
  const color = (v, what, usual) => { if (v === undefined || v === null) return usual; if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase(); if (typeof v === "string" && /^#[0-9a-f]{3}$/i.test(v)) return v.toLowerCase().replace(/[0-9a-f]/g, "$&$&"); problems.push(`${what} should look like "#e09f3e".`); return usual; };
  const parts = (v, w, max) => {
    const list = Array.isArray(v) ? v : []; if (v !== undefined && v !== null && !Array.isArray(v)) problems.push(`${w}: "parts" should be a list.`); if (list.length > max) problems.push(`${w} can have at most ${max} parts.`);
    return list.slice(0, max).map((q, j) => {
      const p = obj(q) ?? {}, at = `${w}, part ${j + 1}`, shape = text(p.shape, 20).toLowerCase(); if (!SHAPES.includes(shape)) problems.push(`${at}: "shape" should be one of: ${SHAPES.join(", ")}.`);
      const part = { shape, size: pair(p.size, `${at}: "size"`, 0.02, 200, [2, 2]), at: pair(p.at, `${at}: "at"`, -200, 200, [0, 0]), turn: num(p.turn, `${at}: "turn"`, -360, 360, 0), color: color(p.color, `${at}: "color"`, "#d6336c") };
      if (["polygon", "blob", "line"].includes(shape)) { const least = shape === "line" ? 2 : 3; if (!Array.isArray(p.points) || p.points.length < least || p.points.length > 60) { problems.push(`${at}: "points" should be a list of ${least} to 60 points, like [[0, 0], [2, 3], [4, 0]].`); part.points = [[0, 0], [1, 1], [2, 0]]; } else part.points = p.points.map((z) => pair(z, `${at}: every point`, -200, 200, [0, 0])); }
      if (shape === "line") part.thick = num(p.thick, `${at}: "thick"`, 0.02, 40, 0.3);
      if (shape === "text") {
        part.text = strip(typeof p.text === "string" || typeof p.text === "number" ? String(p.text) : "").trim().slice(0, 120); const odd = unknown(part.text);
        if (odd.length) problems.push(`${at}: these can't be written: ${odd.slice(0, 6).join(" ")}. Use the letters A to Z (accents are fine), numbers and simple punctuation, no emoji.`); else if (!clean(part.text).trim()) problems.push(`${at}: "text" is empty.`);
      }
      return part;
    });
  };
  const kinds = { stage: "stage", flat: "flat", 90: "stage", 180: "flat" }, kind = kinds[text(raw.kind, 10).toLowerCase()]; if (!kind) problems.push('The recipe needs "kind": "stage" or "kind": "flat".');
  const page = (v, name, usual) => { const o = obj(v); if (v !== undefined && v !== null && !o) problems.push(`"${name}" should look like { "color": "#ffd6e7", "parts": [...] }.`); return { color: color(o?.color, `"${name}": "color"`, usual), parts: parts(o?.parts, `"${name}"`, 80) }; };
  const recipe = { name: text(raw.name, 40) || "A pop-up card", line: text(raw.line, 120), kind: kind ?? "stage", table: color(raw.table, '"table"', "#8fd3c4"), cover: page(raw.cover, "cover", "#ff8fb1"), ...(kind !== "flat" && { wall: page(raw.wall, "wall", "#bfe6f5") }), floor: page(raw.floor, "floor", "#9ad17b"), figures: [] };
  const list = Array.isArray(raw.figures) ? raw.figures : [], most = kind === "flat" ? 4 : 8;
  if (!list.length) problems.push('The recipe needs "figures", for example "figures": [{ "name": "cat", "height": 7, "x": 0, "depth": 3, "parts": [{ "shape": "oval", "size": [5, 7], "at": [0, 0], "color": "#ff9f1c" }] }].'); if (list.length > most) problems.push(`A ${kind} card can hold at most ${most} figures.`);
  const names = new Set();
  list.slice(0, most).forEach((l, i) => {
    const o = obj(l); if (!o) { problems.push(`Figure ${i + 1} should look like { "name": "cat", "height": 7, "x": 0, "depth": 3, "parts": [...] }.`); return; }
    const name = text(o.name, 24) || `figure ${i + 1}`, w = `"${name}"`; if (names.has(name.toLowerCase())) problems.push(`Two figures are called ${w}. Give each its own name.`); names.add(name.toLowerCase());
    if (!Array.isArray(o.parts) || !o.parts.length) problems.push(`${w} needs "parts".`);
    recipe.figures.push({ name, height: num(o.height, `${w}: "height"`, 1.5, 16, 6), x: kind === "flat" ? 0 : num(o.x, `${w}: "x"`, -8, 8, 0), depth: num(o.depth, `${w}: "depth"`, 1.5, kind === "flat" ? 17 : 9, kind === "flat" ? 7 : 3), parts: parts(o.parts, w, 60) });
  });
  const dots = [recipe.cover, recipe.wall, recipe.floor, ...recipe.figures].flatMap((f) => f?.parts ?? []).reduce((a, p) => a + (p.points?.length ?? 0), 0); if (dots > 2000) problems.push(`All "points" together are ${dots}. Use at most 2000 in the whole recipe, with simpler shapes.`);
  if (problems.length) throw new RecipeError([...new Set(problems)].slice(0, 12));
  // A figure is scaled until its height fits. A very low, wide one would grow to many metres.
  for (const f of recipe.figures) { const b = bounds(f.parts.flatMap((p) => outlines(p).flat())), wide = ((b[2] - b[0]) * f.height) / Math.max(1e-6, b[3] - b[1]); if (!(wide <= 40)) problems.push(`"${f.name}" is much too wide for its height: at ${f.height} cm high it would be ${wide < 1000 ? Math.round(wide) : "more than 1000"} cm wide. Make it taller or narrower.`); }
  if (problems.length) throw new RecipeError(problems);
  return recipe;
}
// The shape an AI writes, without the values that are always the same.
export function plain(recipe) {
  const tidy = (p) => { const { turn, size, at, ...rest } = p, points = p.points; return { ...rest, ...(!points && { size }), ...((!points || at[0] || at[1]) && { at }), ...(turn && { turn }) }; }, page = (g) => ({ color: g.color, parts: g.parts.map(tidy) });
  return { ...recipe, cover: page(recipe.cover), ...(recipe.wall && { wall: page(recipe.wall) }), floor: page(recipe.floor), figures: recipe.figures.map(({ x, ...f }) => ({ ...f, ...(recipe.kind === "stage" && { x }), parts: f.parts.map(tidy) })) };
}
