// "Make it yours": your words, small pop-ups and colors, all by hand. Every change is folded and checked before it shows.
import { parseRecipe, plain } from "../core/recipe.js";
import { matted, EXTRAS, slots, write, add, recolor, palette, nearest } from "../core/make.js";
const HINT = { card: "Pick a card. Your words stay.", front: "Write on the front.", inside: "Write inside.", add: "Tap to add. Tap again to take away.", color: "Pick your colors." }, FIELDS = [["front", "Big words on the front", 34], ["front", "Small words on the front", 60], ["inside", "Big words inside", 34], ["inside", "Small words inside", 60]];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// "cards" are the examples with their pictures. "show" folds a recipe and gives false when it doesn't work. "look" opens or shuts the card.
export function bench({ box, cards, faces, show, look, say, hint }) {
  let base = null, key = null, words = [], own = [], extras = [], turn = 0, tab = "front", hand = false, later, before = "";
  const figureOf = (name) => Object.keys(EXTRAS).find((k) => name.replace(/ \d+$/, "") === EXTRAS[k].name.toLowerCase());
  const compose = () => { const r = recolor(base, turn), all = slots(base).map((s, i) => (own[i] ? words[i] : s.text)); r.figures = matted([...base.figures, ...extras], r.floor.color); const out = write(r, all); if (own.some(Boolean)) { out.name = (all[0] || all[2] || "My card").slice(0, 60); out.line = ""; } return out; };
  const now = () => { try { return plain(parseRecipe(compose())); } catch { return null; } };
  // A change that doesn't fold is taken back at once.
  function change(edit) { const was = { base, key, words: [...words], own: [...own], extras: [...extras], turn }; edit(); const r = now(); if (r && show(r)) return true; ({ base, key, words, own, extras, turn } = was); say("That doesn't fit on this card."); return false; }
  function take(recipe, from) { const mine = recipe.figures.filter((f) => figureOf(f.name)), rest = recipe.figures.filter((f) => !figureOf(f.name)); base = { ...recipe, figures: rest.length ? rest : recipe.figures }; extras = rest.length ? mine : []; key = from; }

  const rows = {
    card: () => Object.keys(cards).map((k) => { const b = el("button", { className: "pick", textContent: faces[k], title: cards[k].name }); b.setAttribute("aria-label", cards[k].name); b.setAttribute("aria-pressed", String(k === key)); b.onclick = () => { if (change(() => { const added = extras.filter((f) => !base.figures.includes(f)).map((f) => figureOf(f.name)), keep = hand, color = turn ? recolor(base, turn).cover.color : null; take(plain(parseRecipe(cards[k])), k); if (keep) { extras = []; for (const kind of added) { const r = add(compose(), kind); if (r) extras.push(r.figures.at(-1)); } } turn = color ? nearest(base, color) : 0; })) draw(); }; return b; }),
    front: () => inputs("front"), inside: () => inputs("inside"),
    add: () => Object.entries(EXTRAS).map(([k, e]) => { const has = extras.findLastIndex((f) => figureOf(f.name) === k), b = el("button", { className: "pick", textContent: e.icon, title: e.name }); b.setAttribute("aria-label", e.name); b.setAttribute("aria-pressed", String(has >= 0)); b.onclick = () => { look(true); if (has >= 0) change(() => { extras = extras.filter((_, i) => i !== has); hand = true; }); else { const r = add(compose(), k); if (!r) say("This card is full. Take something out first."); else change(() => { extras = [...extras, r.figures.at(-1)]; hand = true; }); } draw(); }; return b; }),
    color: () => palette(base).map((t, i) => { const seen = recolor(base, t); const b = el("button", { className: "pick swatch" }); b.style.setProperty("--a", seen.cover.color); b.style.setProperty("--b", seen.table); b.setAttribute("aria-label", `Colors ${i + 1}`); b.setAttribute("aria-pressed", String(t === turn)); b.onclick = () => { if (change(() => { turn = t; })) draw(); }; return b; }),
  };
  const inputs = (page) => slots(base).map((s, i) => [s, i]).filter(([, i]) => FIELDS[i]?.[0] === page).map(([s, i]) => {
    const f = el("input", { type: "text", maxLength: FIELDS[i][2], value: own[i] ? words[i] : s.text.replace(/\s+/g, " "), placeholder: FIELDS[i][1], autocomplete: "off", spellcheck: false, enterKeyHint: "done" }); f.setAttribute("aria-label", FIELDS[i][1]);
    f.onfocus = () => { look(page === "inside"); if (!own[i]) f.select(); }; f.onkeydown = (e) => { if (e.key === "Enter") f.blur(); };
    f.oninput = () => { own[i] = true; words[i] = f.value; clearTimeout(later); later = setTimeout(() => change(() => {}), 160); }; return f;
  });
  const TABS = { card: ["🃏", "Card"], front: ["✏️", "Front"], inside: ["💬", "Inside"], add: ["🎈", "Add"], color: ["🎨", "Colors"] };
  function draw() {
    hint(HINT[tab]);
    const tabs = el("div", { className: "tabs" }); tabs.setAttribute("role", "tablist"); for (const [k, [icon, name]] of Object.entries(TABS)) { const b = el("button", { onclick: () => { tab = k; draw(); look(k === "inside" || k === "add"); } }, el("span", { textContent: icon }), name); b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(k === tab)); tabs.append(b); }
    const row = el("div", { className: `tray ${tab}` }, ...rows[tab]()), at = box.querySelector(".tray")?.classList.contains(tab) ? box.querySelector(".tray").scrollLeft : 0; box.replaceChildren(tabs, row); row.scrollLeft = at;
  }
  return {
    start(recipe, from) { take(recipe, from); words = []; own = []; turn = 0; hand = false; tab = "front"; before = JSON.stringify(now()); box.hidden = false; draw(); look(false); },
    // Gives the finished card, or nothing when nobody changed it.
    done() { clearTimeout(later); const r = now(); box.hidden = true; return r && JSON.stringify(r) !== before ? r : null; },
  };
}
