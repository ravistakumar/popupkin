// The printed pages in real size: the cover, the inside, and all pieces to cut out. They fit both A4 and Letter.
import { LONG, DEEP, TAB, tabLoop, glueLine, maxAngle, artOf } from "./fold.js";
import { away, bounds, clip } from "./shapes.js";
import { drawing, stripColor, box } from "./picture.js";
export const AREA = [19, 25.6]; // the printable part of a page, in cm
const G = 0.25, NX = Math.floor(AREA[0] / G), NY = Math.floor(AREA[1] / G), CUT = 0.12; // tabs get slightly slanted corners

// A glue tab at the end of a strip, w wide and TAB long, starting at y = 0 and going up.
const tab = (x0, x1) => [[x0, 0], [x1, 0], [x1 - CUT, TAB], [x0 + CUT, TAB]];
const middle = (l) => [0, 1].map((i) => l.reduce((s, p) => s + p[i], 0) / l.length);

// Every glue tab and the spot it belongs on. Tabs are in the measures of their piece, spots in those of the page or figure they are on.
export function glue(card) {
  const out = [];
  for (const s of card.strips) {
    const L = s.d - s.start, t = tab(s.x0, s.x1), ox = s.on ? s.on.x : 0, oy = s.on ? 0 : DEEP / 2;
    out.push({ name: s.back, piece: s, tab: t.map(([x, y]) => [x, s.h + L + y]), on: s.on ?? "wall", spot: t.map(([x, y]) => [x - ox, s.h - y - oy]) });
    out.push({ name: s.foot, piece: s, tab: t.map(([x, y]) => [x, -y]), on: "floor", spot: t.map(([x, y]) => [x, DEEP / 2 - s.d + y]) });
  }
  if (card.kind === "flat") for (const f of card.figs) for (const t of f.tabs) { const l = tabLoop(t); out.push({ name: t.name, piece: f, tab: l, on: "floor", spot: l.map(([x, y]) => glueLine(f, x, -y)) }); }
  return out;
}
// Adds the glue tabs of a flat card's figure to its outline.
function withTabs(f) {
  let loop = f.loop; const low = (p) => p[1] < 0.03;
  for (const t of f.tabs) {
    const l = tabLoop(t).sort((p, q) => p[0] - q[0]), [a, b] = [l[0][0], l[3][0]], n = loop.length;
    // The outline comes from the left. Leave it at the last point before the tab, also where a round edge lifts off a little earlier.
    let i = -1, first = Infinity; loop.forEach((p, k) => { const q = loop[(k + 1) % n]; if (low(q) && q[0] > a && q[0] < first && (!low(p) || p[0] <= a) && p[0] < q[0]) { i = k; first = q[0]; } }); if (i < 0) continue; // only when the figure falls into pieces, which the report says
    const out = []; let k = i + 1; while (k < i + n && low(loop[k % n]) && loop[k % n][0] < b) k++;
    out.push(...l); for (; k <= i + n; k++) out.push(loop[k % n]); loop = out;
  }
  return loop;
}
// Everything that has to be cut out, apart from the two big pages. Folds: "away" folds the paper away from you.
export function pieces(card) {
  const tabs = glue(card), of = (p) => tabs.filter((t) => t.piece === p), on = (f) => tabs.filter((t) => t.on === f);
  const figs = card.figs.map((f) => {
    const flat = card.kind === "flat", folds = []; if (flat) { const c = clip(f.loop, (p) => p[0]).filter((p) => Math.abs(p[0]) < 1e-6).map((p) => p[1]).sort((a, b) => a - b); for (let i = 0; i + 1 < c.length; i += 2) if (c[i + 1] - c[i] > 0.1) folds.push([[0, c[i]], [0, c[i + 1]]]); for (const t of f.tabs) folds.push([[t.r0 * t.side, 0], [t.r1 * t.side, 0]]); }
    return { name: f.name, fig: f, loop: flat ? withTabs(f) : f.loop, folds, tabs: of(f), spots: on(f) };
  });
  const strips = card.strips.map((s) => { const L = s.d - s.start; return { name: s.name, strip: s, loop: [...tab(s.x0, s.x1).slice(2).map(([x, y]) => [x, -y]).reverse(), [s.x1, 0], [s.x1, s.h + L], ...tab(s.x0, s.x1).slice(2).map(([x, y]) => [x, s.h + L + y]), [s.x0, s.h + L], [s.x0, 0]], folds: [0, s.h, s.h + L].map((y) => [[s.x0, y], [s.x1, y]]), tabs: of(s), spots: [] }; });
  return [...figs, ...strips];
}

function mask(loop, quarter) {
  const t = loop.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][quarter]), b = bounds(t), x0 = b[0] - 0.15, y0 = b[1] - 0.15, w = Math.ceil((b[2] + 0.15 - x0) / G), h = Math.ceil((b[3] + 0.15 - y0) / G), cells = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (away(t, x0 + (i + 0.5) * G, y0 + (j + 0.5) * G) < 0.15 + G * 0.72) cells.push([i, j]);
  return { quarter, x0, y0, w, h, cells };
}
// Lays the pieces out on as few pages as possible, without overlaps.
export function pack(card) {
  const list = pieces(card).map((p) => ({ ...p, turns: [0, 1, 2, 3].map((q) => mask(p.loop, q)).filter((m) => m.w <= NX && m.h <= NY) })), tall = (p) => Math.max(...p.turns.map((m) => m.h)); let best = null;
  for (const by of [tall, (p) => p.turns[0].cells.length, (p) => p.turns[0].w * p.turns[0].h]) { const pages = fill([...list].sort((a, b) => by(b) - by(a))), cost = pages.length * 1e4 + Math.max(...pages.at(-1).map((i) => i.y)); if (!best || cost < best.cost) best = { pages, cost }; }
  return best.pages;
}
function fill(list) {
  const pages = [];
  const spot = (page, p) => { let best = null; for (const m of p.turns) for (let j = 0; j <= NY - m.h && (!best || j + m.h <= best.end); j++) for (let i = 0; i <= NX - m.w; i++) { if (m.cells.some(([a, b]) => page.used[(j + b) * NX + i + a])) continue; const end = j + m.h, cost = end * 100 + i + (m.quarter ? 30 : 0); if (!best || cost < best.cost) best = { m, i, j, end, cost }; break; } return best; };
  for (const p of list) { let page = null, at = null; for (const g of pages) if ((at = spot(g, p))) { page = g; break; } if (!page) { page = { used: new Uint8Array(NX * NY), items: [] }; pages.push(page); at = spot(page, p); } for (const [a, b] of at.m.cells) page.used[(at.j + b) * NX + at.i + a] = 1; page.items.push({ piece: p, quarter: at.m.quarter, x: at.i * G - at.m.x0, y: at.j * G - at.m.y0 }); }
  return pages.map((p) => p.items);
}

const f = (v) => String(Math.round(v * 1000) / 1000), d = (l) => `M${l.map((p) => `${f(p[0])} ${f(p[1])}`).join("L")}Z`, esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const INK = "#2a0f26", art = (l) => l.map((a) => `<path d="${a.polys.map(d).join("")}" fill="${a.color}" fill-rule="${a.polys.length > 1 && a.text === undefined ? "evenodd" : "nonzero"}"/>`).join("");
const words = (s, x, y, size, color = INK, turn = 0) => `<text transform="translate(${f(x)} ${f(y)}) scale(1 -1) rotate(${turn})" font-size="${size}" text-anchor="middle" fill="${color}">${esc(s)}</text>`;
const DASH = { away: ".5 .14 .06 .14", toward: ".3 .18" };
export const foldLine = ([a, b], way) => ["#fff", INK].map((c, i) => `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" fill="none" stroke="${c}" stroke-width="${i ? 0.035 : 0.09}"${i ? ` stroke-dasharray="${DASH[way]}"` : ' stroke-opacity=".75"'}/>`).join("");
const spotMark = (g) => { const [x, y] = middle(g.spot); return `<path d="${d(g.spot)}" fill="#fff" fill-opacity=".85" stroke="#8a7a88" stroke-width=".04" stroke-linecap="round" stroke-dasharray="0 .1"/>${words(g.name, x, y - 0.22, 0.62)}`; };
const tabMark = (g) => { const [x, y] = middle(g.tab); return `<path d="${d(g.tab)}" fill="#fff"/>${words(g.name, x, y - 0.22, 0.62)}`; };
const cutLine = (l) => `<path d="${d(l)}" fill="none" stroke="${INK}" stroke-width=".03" stroke-linejoin="round"/>`;
const page = (body, note) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${AREA[0]} ${AREA[1] + 0.6}" width="${AREA[0]}cm" height="${AREA[1] + 0.6}cm" font-family="ui-rounded, 'SF Pro Rounded', 'Segoe UI', system-ui, sans-serif" font-weight="700"><g transform="translate(0 ${AREA[1]}) scale(1 -1)">${body}</g><g font-size=".34" fill="${INK}"><text x="0" y="${AREA[1] + 0.45}">${esc(note)}</text><text x="${AREA[0]}" y="${AREA[1] + 0.45}" text-anchor="end">popupkin</text></g></svg>`;
let ids = 0;
const sheet = (w, h, x, y, color, content, turn = 0) => { const id = `c${(ids = (ids + 1) % 1e6)}`; return `<g transform="translate(${f(x)} ${f(y)}) rotate(${turn})"><clipPath id="${id}"><path d="${d(box(w, h))}"/></clipPath><g clip-path="url(#${id})"><path d="${d(box(w, h))}" fill="${color}"/>${content}</g></g>`; };

export function coverPage(card) {
  const stage = card.kind === "stage", { color } = card.cover, light = parseInt(color.slice(1, 3), 16) * 3 + parseInt(color.slice(3, 5), 16) * 6 + parseInt(color.slice(5), 16) > 1300, note = art(artOf([{ shape: "text", text: "Made with scissors, glue and popupkin", size: [8, 1.2], at: [0, 0], turn: 0, color: light ? INK : "#ffffff" }]));
  const body = stage ? sheet(LONG, DEEP, 0, -DEEP / 2, color, art(card.cover.art)) + sheet(LONG, DEEP, 0, DEEP / 2, color, note, 180) : sheet(DEEP, LONG, DEEP / 2, 0, color, art(card.cover.art)) + sheet(DEEP, LONG, -DEEP / 2, 0, color, note);
  return page(big(stage, body, "away"), `The cover. Cut out, and fold in half with the picture on the outside.`);
}
const big = (stage, body, way) => `<g transform="translate(${AREA[0] / 2} ${AREA[1] / 2})${stage ? "" : " rotate(90)"}">${body}${foldLine(stage ? [[-LONG / 2, 0], [LONG / 2, 0]] : [[0, -LONG / 2], [0, LONG / 2]], way)}${cutLine(stage ? box(LONG, DEEP * 2) : box(DEEP * 2, LONG))}</g>`;
export function insidePage(card) {
  const stage = card.kind === "stage", all = glue(card), marks = (on) => all.filter((g) => g.on === on).map(spotMark).join("");
  if (!stage) return page(big(false, sheet(DEEP * 2, LONG, 0, 0, card.floor.color, art(card.floor.art) + marks("floor")), "toward"), "The inside. Cut out, and fold in half with the picture on the inside.");
  // Small marks on the floor show where the left and right end of each figure go.
  const ends = card.figs.map((g) => { const y = DEEP / 2 - g.depth, xs = g.loop.filter((p) => p[1] < 0.2).map((p) => p[0] + g.x), a = Math.max(-LONG / 2, Math.min(...xs)), b = Math.min(LONG / 2, Math.max(...xs)); return ["#fff", "#6d5a6b"].map((c, i) => `<path d="M${f(a)} ${f(y + 0.45)}V${f(y)}H${f(a + 0.45)}M${f(b)} ${f(y + 0.45)}V${f(y)}H${f(b - 0.45)}" fill="none" stroke="${c}" stroke-width="${i ? 0.05 : 0.12}" stroke-linecap="round"${i ? ' stroke-dasharray="0 .1"' : ""}/>`).join(""); }).join("");
  return page(big(true, sheet(LONG, DEEP, 0, DEEP / 2, card.wall.color, art(card.wall.art) + marks("wall")) + sheet(LONG, DEEP, 0, -DEEP / 2, card.floor.color, art(card.floor.art) + marks("floor") + ends), "toward"), "The inside. Cut out, and fold in half with the picture on the inside.");
}
export function piecePage(card, items, number, count) {
  const body = items.map(({ piece: p, quarter, x, y }) => {
    const inner = p.fig ? `<path d="${d(p.loop)}" fill="#fff"/>${art(p.fig.art)}` : `<path d="${d(p.loop)}" fill="${stripColor(card, p.strip)}"/><path d="${d([[p.strip.x0 + 0.1, 0.1], [p.strip.x1 - 0.1, 0.1], [p.strip.x1 - 0.1, p.strip.h - 0.1], [p.strip.x0 + 0.1, p.strip.h - 0.1]])}" fill="#fff" fill-opacity=".85"/>${label(p.strip)}`;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${quarter * 90})">${inner}${p.tabs.map(tabMark).join("")}${p.spots.map(spotMark).join("")}${p.folds.map((l) => foldLine(l, "away")).join("")}${cutLine(p.loop)}</g>`;
  }).join("");
  return page(body, `Pieces, page ${number} of ${count}. Dots and dashes: fold away from you.`);
}
function label(s) { // what has to be glued on the front of a strip
  const w = s.x1 - s.x0, lines = ["glue on:", ...s.fig.name.split(" ").reduce((l, v) => (l.length && (l.at(-1) + v).length < w * 4 ? [...l.slice(0, -1), `${l.at(-1)} ${v}`] : [...l, v]), [])].slice(0, 4), size = Math.min(0.4, (w - 0.3) / (Math.max(...lines.map((l) => l.length)) * 0.6), (s.h - 0.3) / (lines.length * 1.25)), y = s.h / 2 + (lines.length * size * 1.25) / 2;
  return lines.map((l, i) => words(l, (s.x0 + s.x1) / 2, y - (i + 0.85) * size * 1.25, f(size))).join("");
}
export const allPages = (card) => { const pages = pack(card); return [coverPage(card), insidePage(card), ...pages.map((p, i) => piecePage(card, p, i + 1, pages.length))]; };

// The open card as a small drawing, for the page with the steps.
export function planSvg(card, w = 11, h = 7.6) {
  const g = drawing(card, maxAngle(card.kind), [0.1, 0.1, w - 0.1, h - 0.1]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}cm" height="${h}cm">${g.shapes.map((s) => `<path d="${s.polys.map(d).join("")}" fill="${s.color}"/>`).join("")}</svg>`;
}
// How the paper folds, seen from the side (stage) or from above (flat).
export function howSvg(card) {
  const line = (l, w = 0.09, c = INK) => `<path d="M${l.map((p) => p.map(f).join(" ")).join("L")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`, say = (x, y, s, a = "start") => `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`, red = "#d61f69";
  const inner = card.kind === "stage"
    ? line([[1, 0.4], [1, 6.2], [6.8, 6.2]], 0.14) + line([[1.14, 3.9], [1.14, 2.9], [4.4, 2.9], [4.4, 6.06], [3.4, 6.06]], 0.12, red) + line([[4.62, 6.06], [4.62, 1]], 0.09, "#5b2ea6") + say(1.3, 0.9, "wall") + say(5.2, 5.9, "floor") + say(4.85, 1.4, "figure") + say(2.75, 2.6, "strip", "middle") + say(1.4, 3.75, "tab") + say(3.35, 5.75, "tab", "end")
    : line([[3.6, 0.3], [3.6, 6.4]], 0.05) + line([[0.3, 0.3], [6.9, 0.3], [6.9, 6.4], [0.3, 6.4], [0.3, 0.3]], 0.05) + line([[1, 2.9], [3.6, 4.4], [6.2, 2.9]], 0.12, "#5b2ea6") + `<path d="M1.5 3.1L1.9 2.7L3 3.35L3 3.95ZM5.7 3.1L5.3 2.7L4.2 3.35L4.2 3.95Z" fill="${red}" fill-opacity=".35" stroke="${red}" stroke-width=".05"/>` + say(3.8, 5.05, "points at you") + say(2.3, 2.35, "tab", "middle") + say(4.9, 2.35, "tab", "middle");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 7.2 6.7" width="7.2cm" height="6.7cm" font-size=".42" font-weight="700" font-family="ui-rounded, system-ui, sans-serif" fill="${INK}">${inner}</svg>`;
}
// What to glue, in which order. A strip that sits on another figure comes after that figure.
export function order(card) {
  if (card.kind === "flat") return card.figs.map((g) => `${g.name}: ${g.tabs[0].name} and ${g.tabs[1].name} on the page.`);
  return card.figs.map((g) => `${g.name}: ${g.strips.map((s) => `${s.back} on the ${s.on ? s.on.name : "wall"}, ${s.foot} on the floor`).join(". ")}. Then the ${g.name} on the front.`);
}
