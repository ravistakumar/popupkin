// Making a card your own by hand: other words, small things that pop up beside the figures, and other colors.
import { parseRecipe, plain } from "./recipe.js";
import { judge } from "./report.js";
import { unknown, letters } from "./font.js";
import { outlines, bounds } from "./shapes.js";

const oval = (w, h, x, y, color, turn) => ({ shape: "oval", size: [w, h], at: [x, y], color, ...(turn && { turn }) }), box = (w, h, x, y, color, turn) => ({ ...oval(w, h, x, y, color, turn), shape: "box" });
const stem = (color, top) => ({ shape: "line", points: [[0, 0.4], [0.15, top / 2], [0, top]], thick: 0.55, color }), foot = (color) => ({ shape: "half", size: [3, 1.1], at: [0, 0.55], color });
const eyes = (y, d = 0.55) => [oval(0.75, 0.9, -d, y, "#ffffff"), oval(0.75, 0.9, d, y, "#ffffff"), oval(0.36, 0.5, -d + 0.06, y - 0.05, "#2b1b33"), oval(0.36, 0.5, d + 0.06, y - 0.05, "#2b1b33")];
const smile = (y, w = 0.45) => ({ shape: "line", points: [[-w, y + 0.12], [0, y - 0.15], [w, y + 0.12]], thick: 0.14, color: "#2b1b33" });
export const EXTRAS = {
  cake: { icon: "🎂", name: "Cake", height: 3.4, parts: [box(0.35, 1.4, 0, 3.4, "#3f9bd1"), { shape: "drop", size: [0.6, 0.9], at: [0, 4.4], color: "#ffb52e" }, box(4, 1.7, 0, 0.85, "#e8618c"), box(3, 1.5, 0, 2.2, "#ffd9e6"), oval(0.9, 1.1, -1.1, 1.7, "#ffd9e6"), oval(0.9, 1.4, 0, 1.6, "#ffd9e6"), oval(0.9, 1, 1.1, 1.7, "#ffd9e6"), ...eyes(2.3), smile(1.6)] },
  heart: { icon: "❤️", name: "Heart", height: 3.8, parts: [stem("#3f8f4f", 2.4), foot("#3f8f4f"), { shape: "heart", size: [3.6, 3.2], at: [0, 3.5], color: "#e5344f" }, ...eyes(3.8), smile(3)] },
  star: { icon: "⭐", name: "Star", height: 4, parts: [stem("#d98a1f", 2.4), foot("#d98a1f"), { shape: "star", size: [4, 4], at: [0, 3.6], color: "#ffc727" }, ...eyes(3.8, 0.42), smile(3.1, 0.35)] },
  flower: { icon: "🌼", name: "Flower", height: 4, parts: [stem("#3f8f4f", 3), foot("#3f8f4f"), ...[0, 60, 120, 180, 240, 300].map((a) => oval(1.5, 1.5, 1.15 * Math.cos((a * Math.PI) / 180), 3.9 + 1.15 * Math.sin((a * Math.PI) / 180), "#ffffff")), oval(1.9, 1.9, 0, 3.9, "#ffc727"), oval(0.3, 0.45, -0.35, 4.1, "#2b1b33"), oval(0.3, 0.45, 0.35, 4.1, "#2b1b33"), smile(3.55, 0.35)] },
  gift: { icon: "🎁", name: "Present", height: 3.2, parts: [oval(1.5, 0.9, -0.75, 3.5, "#ffc727", 25), oval(1.5, 0.9, 0.75, 3.5, "#ffc727", -25), box(3.4, 2.6, 0, 1.3, "#7a4fd0"), box(3.8, 0.8, 0, 2.8, "#8f66e0"), box(0.7, 3.1, 0, 1.6, "#ffc727")] },
  balloon: { icon: "🎈", name: "Balloon", height: 5.4, parts: [{ shape: "line", points: [[0, 0.4], [0.35, 1.3], [-0.2, 2.3], [0, 3.3]], thick: 0.4, color: "#7a3b52" }, { shape: "half", size: [2.6, 1], at: [0, 0.5], color: "#ffc727" }, { shape: "triangle", size: [0.9, 0.7], at: [0, 3.35], color: "#b81f33" }, oval(3.2, 3.8, 0, 5.3, "#e5344f"), oval(0.6, 1.1, -0.85, 6, "#ff9aa8", 25)] },
  duck: { icon: "🐥", name: "Chick", height: 3.4, parts: [box(0.5, 1, -0.7, 0.5, "#ff8a1f"), box(0.5, 1, 0.7, 0.5, "#ff8a1f"), { shape: "half", size: [2.8, 0.5], at: [0, 0.25], color: "#ff8a1f" }, oval(3.4, 3.4, 0, 2.4, "#ffd83d"), ...eyes(3, 0.6), { shape: "triangle", size: [0.8, 0.6], at: [0, 2.3], turn: 180, color: "#ff8a1f" }] },
  ghost: { icon: "👻", name: "Ghost", height: 4, parts: [{ shape: "half", size: [3.2, 3], at: [0, 2.8], color: "#ffffff" }, box(3.2, 1.6, 0, 0.8, "#ffffff"), oval(0.55, 0.8, -0.6, 2.7, "#2b1b33"), oval(0.55, 0.8, 0.6, 2.7, "#2b1b33"), oval(0.7, 0.9, 0, 1.6, "#2b1b33")] },
};

// The words on a card, in the order in which a person reads them.
export function slots(recipe) { return ["cover", "wall", "floor"].flatMap((page) => (recipe[page]?.parts ?? []).map((p, at) => ({ page, at, text: p.text, shape: p.shape })).filter((p) => p.shape === "text").map(({ page, at, text }) => ({ page, at, text }))); }
export const writable = (text) => { const odd = unknown(text); return [...text].filter((c) => !odd.includes(c.toUpperCase()) && !unknown(c).length).join("").replace(/ {2,}/g, " "); };

const PLACES = { stage: [[6.3, 4.6], [-6.3, 4.6], [6.3, 6], [-6.3, 6], [3.6, 6.4], [-3.6, 6.4], [6.4, 3.2], [-6.4, 3.2], [0, 6.8], [4.6, 5], [-4.6, 5], [7, 2], [-7, 2]], flat: [[0, 12.4], [0, 13.6], [0, 11.2], [0, 10], [0, 14.4], [0, 3.6], [0, 2.4]] };
// On a flat card each thing stands on a strip in the color of the paper, because both sides of its fold need paper to glue.
const MAT = "#4fae5a";
function mat(e, height) { const all = e.parts.flatMap((p) => outlines({ turn: 0, at: [0, 0], size: [1, 1], ...p }).flat()), b = bounds(all), cm = (b[3] - b[1]) / height; return { shape: "box", size: [4 * cm, 0.8 * cm], at: [0, b[1] + 0.4 * cm], color: MAT }; }
// The strip takes the color of the page, whatever that is now.
export const matted = (figures, page) => figures.map((f) => (f.parts[0].color === MAT ? { ...f, parts: [{ ...f.parts[0], color: page }, ...f.parts.slice(1)] } : f));
// Tries the free places from the best to the worst, and a little smaller if it has to. Gives null when the card is full.
export function add(recipe, kind) {
  const e = EXTRAS[kind], names = new Set(recipe.figures.map((f) => f.name.toLowerCase())); if (!e || recipe.figures.length >= (recipe.kind === "flat" ? 4 : 8)) return null;
  let name = e.name.toLowerCase(), n = 2; while (names.has(name)) name = `${e.name.toLowerCase()} ${n++}`;
  // On a stage the emptiest place comes first, so that it doesn't stand in front of somebody.
  const alone = ([x, depth]) => Math.min(...recipe.figures.map((f) => Math.hypot((f.x ?? 0) - x, (f.depth - depth) * 0.7) - (f.depth > depth && Math.abs((f.x ?? 0) - x) < 3.4 ? 3 : 0))), // and not behind anybody
     places = recipe.kind === "stage" ? [...PLACES.stage].sort((a, b) => alone(b) - alone(a)) : PLACES.flat;
  for (const scale of [1, 0.78]) for (const [x, depth] of places) {
    const next = { ...recipe, figures: [...recipe.figures, { name, height: Math.round(e.height * scale * 10) / 10, ...(recipe.kind === "stage" && { x }), depth, parts: recipe.kind === "flat" ? [mat(e, e.height * scale), ...e.parts] : e.parts }] };
    try { if (judge(parseRecipe(next)).works) return plain(parseRecipe(next)); } catch { /* the next place */ }
  }
  return null;
}
export const remove = (recipe, name) => (recipe.figures.length < 2 ? null : { ...recipe, figures: recipe.figures.filter((f) => f.name !== name) });

// Turns a color around the color wheel. How light it is stays about the same, so that words stay easy to read.
export function spin(color, turn) {
  const c = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255), a = (turn * Math.PI) / 180, k = Math.cos(a), s = Math.sin(a), light = (v) => v[0] * 0.213 + v[1] * 0.715 + v[2] * 0.072, was = light(c);
  const m = [[0.213 + k * 0.787 - s * 0.213, 0.715 - k * 0.715 - s * 0.715, 0.072 - k * 0.072 + s * 0.928], [0.213 - k * 0.213 + s * 0.143, 0.715 + k * 0.285 + s * 0.14, 0.072 - k * 0.072 - s * 0.283], [0.213 - k * 0.213 - s * 0.787, 0.715 - k * 0.715 + s * 0.715, 0.072 + k * 0.928 + s * 0.072]];
  let v = m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))); const now = light(v); if (now > 0.001) v = v.map((x) => Math.min(1, x * (was / now)));
  return `#${v.map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), hex = (v) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`, apart = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const luma = (c) => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; }, whiter = (c) => hex(rgb(c).map((v) => v * 0.68 + 255 * 0.32));
// A calm neighbor of a color on the color wheel, as light and as strong as asked.
function beside(color, light, strong) {
  const v = rgb(color).map((x) => x / 255), top = Math.max(...v), low = Math.min(...v), d = top - low || 1, [r, g, b] = v, h = ((top === r ? (g - b) / d : top === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 405) % 360, part = (n) => { const k = (n + h / 30) % 12; return 255 * (light - strong * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex([part(0), part(8), part(4)]);
}
// Eight turns of the color wheel that look as different as possible on this card, starting with its own colors.
export function palette(recipe) { const all = Array.from({ length: 24 }, (_, i) => i * 15), look = (t) => recolor(recipe, t), out = [0], how = (t, u) => apart(look(t).cover.color, look(u).cover.color) + apart(look(t).table, look(u).table) * 0.5; while (out.length < 8) out.push(all.filter((t) => !out.includes(t)).reduce((a, t) => { const d = Math.min(...out.map((u) => how(t, u))); return d > a[1] ? [t, d] : a; }, [0, -1])[0]); return out.sort((a, b) => a - b); }
// The turn that brings this card closest to a color chosen on another one.
export const nearest = (recipe, color) => palette(recipe).reduce((a, t) => (apart(recolor(recipe, t).cover.color, color) < apart(recolor(recipe, a).cover.color, color) ? t : a), 0);
// The paper changes color. The figures and the pictures on the paper keep theirs, and words change along with their page. So does a bite out of a sandwich, which is made of paper color.
export function recolor(recipe, turn) {
  if (!turn) return { ...recipe }; // a copy, because the caller puts its own figures in
  // With dark words the paper gets some white, because pure cyan and lime hurt the eyes, and the words take a deep color that goes with it.
  const page = (g) => { if (!g) return g; const words = g.parts.filter((p) => p.shape === "text").map((p) => luma(p.color)), pale = luma(g.color) > 120 && words.every((w) => w < luma(g.color)), color = pale ? whiter(spin(g.color, turn)) : spin(g.color, turn); return { color, parts: g.parts.map((p) => (p.shape === "text" ? { ...p, color: pale && luma(p.color) < 130 ? beside(color, 0.24, 0.17) : spin(p.color, turn) } : p.color === g.color ? { ...p, color } : p)) }; };
  const cover = page(recipe.cover); return { ...recipe, table: beside(cover.color, 0.62, 0.2), cover, ...(recipe.wall && { wall: page(recipe.wall) }), floor: page(recipe.floor) };
}

// More words than before need more room: first a wider line, then a second one.
function roomy(p, page) { let [w, h] = p.size; const most = page - 1 - 2 * Math.abs(p.at?.[0] ?? 0), small = () => p.text.trim() && letters(p.text, w, h).tall < 0.36; if (small()) w = Math.max(w, most); while (small() && h < 1.5) h += 0.15; return [w, Math.round(h * 100) / 100]; }
// Writes the words into their places. An empty one is left out.
export function write(recipe, words) {
  const all = slots(recipe), out = structuredClone(recipe); all.forEach((s, i) => { if (words[i] === undefined || words[i] === s.text) return; const p = out[s.page].parts[s.at]; p.text = writable(words[i]).slice(0, 120); p.size = roomy(p, s.page === "floor" && out.kind === "flat" ? 24 : s.page === "cover" && out.kind === "flat" ? 12 : 18); });
  for (const page of ["cover", "wall", "floor"]) if (out[page]) out[page].parts = out[page].parts.filter((p) => p.shape !== "text" || p.text.trim()); return out;
}
