// Says whether a card can be folded, closed and opened, and what to change if it can't.
import { build, closed, paper, LONG, DEEP, ROOM, GAP } from "./fold.js";
import { outlines, bounds } from "./shapes.js";
import { letters } from "./font.js";

const cm = (v) => `${Math.round(v * 10) / 10} cm`, down = (v) => `${Math.max(0, Math.floor(v * 10) / 10)} cm`;
export const reach = (card, f) => { const b = bounds(f.loop.map((p) => { const q = closed(card, f, p); return [q.x, q.y]; })), stage = card.kind === "stage"; return { left: b[0], back: b[1], right: b[2], front: b[3], limit: stage ? { left: ROOM - LONG / 2, right: LONG / 2 - ROOM, back: 0, front: DEEP - ROOM } : { left: 0, right: DEEP - ROOM, back: ROOM, front: LONG - ROOM } }; };

export function judge(recipe, card = build(recipe)) {
  const problems = [], stage = card.kind === "stage", figs = card.figs;
  for (const f of figs) {
    const n = `"${f.name}"`;
    if (f.bits > 1) { problems.push(`${n} falls into ${f.bits} pieces when you cut it out. Move its parts until they all overlap${stage ? "" : ", also in the middle where the fold is"}.`); continue; }
    if (f.box[2] - f.box[0] < 1.5) { problems.push(`${n} is only ${cm(f.box[2] - f.box[0])} wide, which is too thin to cut and glue. Make it wider.`); continue; }
    const r = reach(card, f), l = r.limit, over = Math.max(r.front - l.front, r.right - l.right, l.left - r.left, l.back - r.back);
    if (over > 0.01) {
      if (stage && r.front <= l.front) problems.push(`${n} sticks out ${cm(Math.max(0.1, over - ROOM))} past the side of the card. Move its "x" towards 0, or make it narrower.`);
      else {
        const k = stage ? (l.front - f.depth) / (r.front - f.depth) : Math.min(1, l.right / r.right, r.front > l.front ? (l.front - f.depth) / (r.front - f.depth) : 1, r.back < l.back ? (f.depth - l.back) / (f.depth - r.back) : 1), tall = f.height * k - 0.05;
        const move = stage ? `, or change its "depth" from ${f.depth} to ${down(f.depth - over)} or less` : r.front - l.front === over && f.depth - over > 3 ? `, or change its "depth" from ${f.depth} to about ${down(f.depth - over)}` : r.back < l.back && l.back - r.back === over ? `, or change its "depth" from ${f.depth} to about ${cm(f.depth + over + 0.05)}` : "";
        problems.push(`${n} would stick out of the closed card by ${cm(Math.max(0.1, over - ROOM))}. ${tall > 1.5 ? `Make its "height" ${down(tall)} or less${stage && f.depth - over < 1.5 ? "" : move}` : `It stands too close to the edge. Change its "depth"`}.`);
      }
      continue;
    }
    if (stage && f.strips.length < (r.right - r.left > 9 ? 2 : 1)) f.loose = true;
    if (!stage) {
      const [a, b] = f.tabs.map((t) => t.r1 - t.r0); if (Math.min(a, b) < 1.2) problems.push(`${n} hardly touches the floor on the ${a < b ? "right" : "left"} side of its fold, so there is nothing to glue. Give it something at least 1.5 cm wide at the bottom on both sides of x = 0, such as feet, a big body or a patch of grass.`);
    }
  }
  const sheets = new Map(figs.map((f) => [f, f.paper ?? paper(stage ? f : { ...f, x: 0 })]));
  figs.forEach((f, i) => {
    for (const g of figs.slice(i + 1)) {
      const gap = g.depth - f.depth, a = sheets.get(f), b = sheets.get(g);
      if (!stage && gap < GAP + 0.2 - 0.01) problems.push(`"${f.name}" and "${g.name}" stand too close together. Keep their "depth" at least 1.4 cm apart.`);
      if (stage && gap < GAP - 0.01 && a.some((v, k) => v && b[k])) { problems.push(`"${f.name}" and "${g.name}" are in the same place. ${gap < 0.05 ? "Move one sideways" : 'Give them the same "depth" and move one sideways'}, or keep their "depth" at least ${GAP} cm apart.`); f.loose = g.loose = false; }
    }
    const front = figs.filter((g) => g.depth > f.depth + 0.01).map((g) => sheets.get(g)); let all = 0, seen = 0; sheets.get(f).forEach((v, k) => { if (v) { all++; if (!front.some((m) => m[k])) seen++; } });
    if (all && seen / all < 0.25) problems.push(`"${f.name}" is hidden behind the figures in front of it. Move it sideways or make it taller.`);
  });
  for (const f of figs) if (f.loose) problems.push(`There is no room for the paper strip that should push "${f.name}" up. Give it a wider, solid bottom at least 2 cm wide, or move it: straight in front of a solid part of a bigger figure, or to a place with nothing behind it.`);
  // Words that nobody can read.
  const words = (page, w, h, where, hidden) => { for (const p of page?.parts ?? []) if (p.shape === "text") {
    const t = letters(p.text, ...p.size), b = bounds(outlines(p).flat()), say = `The words "${p.text.replace(/\s+/g, " ").slice(0, 40)}" ${where}`;
    if (b[0] < -w / 2 || b[2] > w / 2 || b[1] < -h / 2 || b[3] > h / 2) problems.push(`${say} run over the edge of the card. Move them, or make their "size" smaller.`);
    else if (t.tall < 0.28) problems.push(`${say} are too small to read. Give them a bigger "size" or use fewer words.`);
    else if (hidden) { const all = t.strokes.map((s) => [(s[0] + s[2]) / 2 + p.at[0], (s[1] + s[3]) / 2 + p.at[1]]), by = all.map(hidden).filter(Boolean); if (by.length > all.length * 0.25) problems.push(`${say} are hidden behind "${by.sort((a, c) => by.filter((v) => v === c).length - by.filter((v) => v === a).length)[0]}". Put them somewhere free${where === "on the wall" ? ", such as higher up" : ", such as in front of the figures"}.`); }
  } };
  const has = (f, x, y) => { const i = Math.floor((x + LONG / 2) * 10), j = Math.floor(y * 10); return i >= 0 && i < LONG * 10 && j >= 0 && j < DEEP * 10 && sheets.get(f)[j * LONG * 10 + i]; };
  const floorHides = (deep) => ([x, y]) => figs.find((f) => { const ahead = f.depth - (stage ? 0 : Math.abs(x) * 0.577) - (deep / 2 - y); return ahead > 0 && has(f, x, ahead); })?.name;
  words(recipe.cover, stage ? LONG : DEEP, stage ? DEEP : LONG, "on the cover");
  if (stage) words(recipe.wall, LONG, DEEP, "on the wall", ([x, y]) => figs.find((f) => has(f, x, y + DEEP / 2 + 0.3))?.name);
  words(recipe.floor, stage ? LONG : DEEP * 2, stage ? DEEP : LONG, "on the floor", floorHides(stage ? DEEP : LONG));
  return { name: recipe.name, works: !problems.length, opens: stage ? 90 : 180, figures: figs.length, strips: card.strips.length, spots: card.strips.length * 2 + (stage ? 0 : figs.length * 2), problems: [...new Set(problems)].slice(0, 10) };
}
