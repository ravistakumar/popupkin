import { parseRecipe, plain, RecipeError } from "../core/recipe.js";
import { build, maxAngle } from "../core/fold.js";
import { judge, reach } from "../core/report.js";
import { allPages, planSvg, howSvg, order } from "../core/sheets.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { Scene } from "./scene.js";
import { wake, mute, isMuted, tape, paper, thump, fanfare, tune } from "./sound.js";
import { copyNow, send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";
import { bench } from "./bench.js";

const $ = (id) => document.getElementById(id), canvas = $("stage"), online = location.protocol.startsWith("http"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, SHUT = 0.035;
let current = null, card = null, scene = null, problems = [], failed = null, link = "", film = null, making = false, gift = false, ready = false, guest = false, tip = "";
let angle = SHUT, speed = 0, goal = SHUT, held = null, yaw = 0, turn = 0, xray = 0, peeking = false, loud = false, fresh = false, clock = 0, wait = 0;

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
const copy = async (value, done) => toast((await copyNow(value)) ? done : "Your browser didn't allow copying."), kept = shelfOf("popupkin");
function trouble(title, list, { fixable = true } = {}) { const again = /^That isn/.test(title); if (again) list = ["This looks like ordinary chat. If your AI asked you something, answer it there first. Then copy its whole answer and paste it here. If it only chatted, send my request again."]; $("fix").textContent = again ? "Copy my request again" : "Copy a fix request for my AI"; $("fix").dataset.again = again ? "1" : "";
  problems = list; $("fix").hidden = !fixable; $("trouble").hidden = !list.length; $("trouble").querySelector("h3").textContent = title;
  $("trouble").querySelector("ul").replaceChildren(...list.map((p) => Object.assign(document.createElement("li"), { textContent: p })));
}

// How much room is left inside the closed card, at the tightest place.
function room() { let least = Infinity, who = ""; for (const f of card.figs) { const r = reach(card, f), l = card.kind === "stage" ? Math.min(12 - r.front, 9 - r.right, r.left + 9) : Math.min(12 - r.right, 18 - r.front, r.back); if (l < least) { least = l; who = f.name; } } return { least, who }; }
function news() {
  const shut = goal <= SHUT, { least, who } = room(); let text;
  if (making) text = tip;
  else if (shut && ready) text = "This is how it arrives. Open it, or send it now.";
  else if (shut && gift) text = "Someone made this card for you. Tap it to open it.";
  else if (!shut) text = fresh ? "It folds. Nothing tears, and nothing sticks out." : "Drag the card to open and close it slowly.";
  else text = least < 0 ? `The ${who} sticks out by ${(-least).toFixed(1)} cm.` : `Shut. The ${who} fits with ${(least * 10).toFixed(0)} mm to spare.`;
  $("news").textContent = text; $("news").classList.toggle("big", !making && (shut || fresh)); $("go").textContent = shut ? "Open it" : "Close it"; $("go").classList.toggle("calm", !shut); $("peek").hidden = !shut || ready; if (!shut) peeking = false; $("peek").textContent = peeking ? "Cover it up" : "Look inside";
  $("grab").setAttribute("aria-valuemax", String(card.kind === "stage" ? 90 : 180)); $("grab").setAttribute("aria-valuenow", String(Math.round((goal * 180) / Math.PI) * (shut ? 0 : 1)));
}
function swing(open, noisy = true) { if (!open) fresh = false; else { gift = ready = false; document.body.classList.remove("gift"); } goal = open ? maxAngle(card.kind) : SHUT; loud = noisy; wait = 0; if (calm) angle = goal; news(); }
$("go").onclick = () => { if (film || !card) return; wake(); swing(goal <= SHUT); };
$("peek").onclick = () => { peeking = !peeking; news(); };

const grab = $("grab");
grab.addEventListener("pointerdown", (e) => { if (film || !card) return; wake(); wait = 0; grab.setPointerCapture(e.pointerId); held = { y: e.clientY, x: e.clientX, from: angle, yaw, moved: false, way: null }; });
grab.addEventListener("pointermove", (e) => {
  if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 6) held.moved = true; if (!held.moved) return;
  // A stage lifts up. A flat card turns over like a page, so there it goes sideways.
  const flat = card.kind === "flat"; held.way ??= Math.abs(dx) > Math.abs(dy) === flat || !flat && Math.abs(dy) >= Math.abs(dx) ? "open" : "turn"; const most = maxAngle(card.kind), pull = flat ? -dx : -dy;
  if (held.way === "open") goal = Math.max(SHUT, Math.min(most, held.from + (pull / (flat ? 330 : 230)) * most)), (goal <= SHUT) !== ($("go").textContent === "Open it") && news(); else yaw = Math.max(-0.9, Math.min(0.9, held.yaw - (flat ? dy : dx) / 260));
});
const drop = () => { if (!held) return; const h = held; held = null; if (!h.moved) swing(goal <= SHUT); else if (h.way === "open") swing(goal > maxAngle(card.kind) * (h.from > maxAngle(card.kind) / 2 ? 0.7 : 0.3)); };
grab.addEventListener("pointerup", drop); grab.addEventListener("pointercancel", drop);
grab.addEventListener("keydown", (e) => { if (film || !card) return; const most = maxAngle(card.kind), step = most / 12; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wake(); swing(goal <= SHUT); } else if (["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].includes(e.key)) { e.preventDefault(); wake(); loud = false; goal = Math.max(SHUT, Math.min(most, goal + (["ArrowUp", "ArrowRight"].includes(e.key) ? step : -step))); news(); } });

// The card swings like a stiff hinge. At the end it knocks and settles.
function swinging(state, dt, most) {
  const pull = state.held ? 90 : 17, drag = state.held ? 17 : 4.6; for (let left = dt; left > 0; left -= 0.004) { const h = Math.min(left, 0.004); state.speed += ((state.goal - state.angle) * pull - state.speed * drag) * h; state.angle += state.speed * h; for (const [end, way] of [[most, 1], [SHUT, -1]]) if ((state.angle - end) * way > 0) { state.angle = end; const hit = Math.abs(state.speed); state.speed *= -0.22; if (hit > 0.5) state.hit?.(way > 0, hit); if (Math.abs(state.speed) < 0.08) state.speed = 0; } }
}
const onHit = (open, hard) => { thump(open); if (open && loud && hard > 0.5) { loud = false; setTimeout(fanfare, 120); } };
let last = 0;
function area() { const w = canvas.clientWidth, h = canvas.clientHeight, side = innerWidth > 820; return side ? [(guest ? 0 : 384) + 40, Math.max(150, $("news").getBoundingClientRect().bottom + 18), w - 40, h - (making ? 250 : 172)] : [14, $("news").offsetTop + $("news").offsetHeight + $("words").offsetTop + 14, w - 14, h - (making ? 274 : 164)]; }
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; clock += dt;
  if (film) film.tick(dt);
  else if (card && scene) {
    if (wait > 0 && (wait -= dt) <= 0) swing(true, loud);
    const s = { angle, speed, goal, held, hit: onHit }, most = maxAngle(card.kind); swinging(s, dt, most); if (calm && !held) s.angle = goal; angle = s.angle; speed = s.speed; paper(calm ? 0 : speed);
    turn = held?.way === "turn" ? 0 : calm ? 0 : Math.sin(clock * 0.7) * 0.07 * Math.min(1, angle / most); xray += ((peeking && angle < 0.3 ? 1 : 0) - xray) * Math.min(1, dt * 8); if (xray < 0.004) xray = 0;
    const dots = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const a = area(), g = grab.style; scene.draw(angle, a, yaw + turn, current.table, dots, xray); g.left = `${a[0]}px`; g.top = `${a[1]}px`; g.width = `${a[2] - a[0]}px`; g.height = `${Math.max(40, a[3] - a[1])}px`;
  }
  requestAnimationFrame(tick);
}
const pale = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 2550 > 0.52; };

const FACES = { dino: "🦖", lunch: "🦝", owls: "🦉", frog: "🐸", snail: "🐌", cactus: "🌵" };
function dress() {
  document.documentElement.style.setProperty("--on", pale(current.table) ? "#2a0f26" : "#ffffff"); document.documentElement.style.setProperty("--table", current.table);
  $("title").textContent = current.name; $("line").textContent = current.line; document.title = `${current.name}, a popupkin card`; canvas.setAttribute("aria-label", `A pop-up card: ${current.name}. ${current.line} Inside: ${card.figs.map((f) => f.name).join(", ")}.`);
  $("facts").textContent = `The card is ${card.kind === "stage" ? "18 cm wide and 12 cm high" : "12 cm wide and 18 cm high"}. ${allPages(card).length + 1} pages to print, for A4 or Letter.`;
}
// Making a card yours by hand: every change is folded and checked, and the card stays as open as it was.
const maker = bench({ box: $("bench"), cards: EXAMPLES, faces: FACES, say: toast, hint: (t) => { tip = t; if (making) news(); }, look: (on) => { if (!card) return; peeking = false; if (on !== goal > SHUT) swing(on, false); }, show(r) {
  let recipe, next; try { recipe = parseRecipe(r); next = build(recipe); if (!judge(recipe, next).works) return false; } catch { return false; }
  const most = maxAngle(next.kind); if (goal > SHUT) goal = most; angle = Math.min(angle, most); current = plain(recipe); card = next; scene?.show(card); trouble("", []); dress(); news(); makeLink(); return true;
} });
function make(on) { making = on; document.body.classList.toggle("making", on); if (on) { $("send").hidden = true; visit(false); } else $("yours").textContent = "Edit"; }
// A friend who opens a link sees the card alone. The rest of the page comes back when they make one.
function visit(on) { guest = on; document.body.classList.toggle("guest", on); $("yours").textContent = on ? "Make one like this" : "Make it yours"; }
$("yours").onclick = () => { if (film || !card) return; wake(); if (problems.length) { toast("This card needs a fix first. See step 2."); return; } gift = ready = false; wait = 0; make(true); maker.start(current, $("shelf").querySelector("[aria-current=true]")?.dataset.key ?? null); };
$("done").onclick = () => { const r = maker.done(); make(false); if (!r) { swing(true, false); return; } kept.keep({ name: r.name, text: JSON.stringify(r) }); history.replaceState(null, "", location.pathname + location.search); showMine("mine0"); $("send").hidden = false; ready = true; swing(false, false); };
$("yours2").onclick = () => $("yours").onclick(); $("begin").onclick = () => $("mine").onclick();

function open(input, { key = null, shared = false, pasted = false } = {}) {
  let recipe, next, report;
  try { recipe = parseRecipe(input); next = build(recipe); report = judge(recipe, next); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input;
    trouble(typeof input === "string" && !/\{\s*["\u201c\u201d]/.test(input) ? "That isn't a card yet" : "Your AI slipped up. Send it this:", e instanceof RecipeError ? e.problems : ["popupkin couldn't fold this. Ask your AI for a simpler card."], { fixable: !shared }); return false;
  }
  $("toast").classList.remove("on"); current = plain(recipe); card = next; scene?.show(card); failed = null; link = ""; trouble("", []); if (!report.works) trouble("It won't fold properly yet", report.problems);
  for (const b of $("shelf").querySelectorAll("button")) b.setAttribute("aria-current", String(b.dataset.key === key)); dress(); $("send").hidden = true;
  angle = SHUT; speed = 0; yaw = 0; peeking = false; xray = 0; swing(false, false); ready = false; gift = shared && report.works; document.body.classList.toggle("gift", gift); visit(gift); wait = gift ? 0 : 0.7; news(); fresh = pasted && report.works; makeLink(); return true;
}

const mode = () => document.querySelector("[name=mode]:checked").value, hints = { new: "A card for my sister Mia, who passed her driving test on the fifth try. She has a very old green car", change: "Give the dinosaur glasses, and write To Ben on the cover" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[mode()]; })); $("wish").placeholder = hints.new;
const travel = chatTrip({ shelf: kept, say: toast, request: () => mode() === "change" && current ? changePrompt($("wish").value, current) : chatPrompt($("wish").value), answer: async (t) => { $("answer").value = t; await readAnswer(); if (!$("trouble").hidden) $("trouble").scrollIntoView({ block: "center" }); } });
$("fix").onclick = () => travel.leave($("fix").dataset.again ? chatPrompt($("wish").value) : fixPrompt(problems, failed ?? current));
let typing;
function readAnswer() {
  if (film) return; if (!$("answer").value.trim()) { trouble("", []); return; }
  if (travel.own($("answer").value)) return;
  if (open($("answer").value, { pasted: true })) { travel.home(!problems.length); if (!problems.length) { kept.keep({ name: String(current?.name ?? current?.recipe?.name ?? document.title), text: $("answer").value }); showMine("mine0"); } history.replaceState(null, "", location.pathname + location.search); if (innerWidth <= 820) scrollTo({ top: 0, behavior: "smooth" }); if (problems.length) toast("Almost. Copy the fix request for your AI."); }
}
$("answer").addEventListener("paste", () => setTimeout(readAnswer));
$("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });
const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="${d}"/></svg>`, ON = SVG("M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"), OFF = SVG("m17 9 5 6m0-6-5 6");
$("sound").innerHTML = ON;
$("sound").onclick = () => { const m = !isMuted(); mute(m); $("sound").innerHTML = m ? OFF : ON; $("sound").setAttribute("aria-label", m ? "Turn the sound on" : "Turn the sound off"); };

// The printed pages: how to put it together, then the card and its pieces in real size.
function sheets() {
  const pages = allPages(card), stage = card.kind === "stage", esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]), sign = (dash) => `<svg width="1.6cm" height=".3cm" viewBox="0 0 1.6 .3"><path d="M0 .15H1.6" stroke="#2a0f26" stroke-width=".045" stroke-dasharray="${dash}"/></svg>`;
  const steps = ["You need scissors, a glue stick, a ruler and an empty pen. Print all pages at 100% on thick paper, 160 to 200 g/m².", "Cut around the outside of the two big pages and of every piece. Don't cut out the dotted boxes with letters. Children need a grown-up for the scissors.", "Go over every fold line with a ruler and an empty pen. Then it folds sharply.",
    `Fold the cover with its picture on the outside, and the inside page with its picture on the inside. Slip the inside page into the cover like a book into its jacket, fold against fold. The back of the ${stage ? "wall" : "left half"} goes on the back of the front cover. Check it before you glue: shut, the front reads the right way up with the fold ${stage ? "at the top" : "on the left"}, and open, the inside reads the right way up too.`,
    ...(stage ? ["Strips: fold all lines away from you, so that the letters end up on the outside.", "Stand the card open like a laptop. Put glue on a letter, and press it on the box with the same letter. Then glue the figure on the front of the strip, with its feet on the floor between the small corner marks."] : ["Figures: fold the middle and the tabs away from you.", "Lay the card open in front of you, so that you can read it. Put glue on a letter, and press it on the box with the same letter. The figure stands in front of its tabs, and its fold points at you."]),
    `Work from the back to the front:<ul>${order(card).map((o) => `<li>${esc(o[0].toUpperCase() + o.slice(1))}</li>`).join("")}</ul>`, "Close the card gently while the glue is still soft, and press it under a book for ten minutes. Then open it slowly."];
  $("paper").innerHTML = `<div><h2></h2><p></p><div class="look">${planSvg(card)}${howSvg(card)}</div><div class="legend"><span>${sign("none")} cut</span><span>${sign(".3 .12")} fold towards you</span><span>${sign(".4 .12 .06 .12")} fold away from you</span></div><ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol><footer><i></i>This line must be 5 cm long. If not, print again at 100%.</footer></div>${pages.map((p) => `<div>${p}</div>`).join("")}`;
  $("paper").querySelector("h2").textContent = current.name; $("paper").querySelector("p").textContent = `How to put it together. This page and ${pages.length} more.`; return pages;
}
$("print").onclick = () => { if (film || !card) return; if (problems.length) { toast("This card needs a fix first. See step 2."); return; } sheets(); print(); };

// Films the card in a square, with sound, right here in the browser.
const kind = typeof MediaRecorder === "undefined" ? null : ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
if (!kind || !canvas.captureStream) $("film").hidden = true;
const slug = (n) => n.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "card";
function save(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
const FONT = '"Arial Rounded MT Bold", ui-rounded, "SF Pro Rounded", "Nunito", "Segoe UI", system-ui, sans-serif';
function caption(x, text, y, size, color) { x.font = `${size}px ${FONT}`; x.textAlign = "center"; const l = [""]; for (const w of text.split(" ")) { const t = `${l.at(-1)} ${w}`.trim(); if (x.measureText(t).width > 980 && l.at(-1)) l.push(w); else l[l.length - 1] = t; } x.fillStyle = color; l.forEach((t, i) => x.fillText(t, 540, y + i * size * 1.2)); }
const picture = (svg) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
$("film").onclick = async () => {
  if (film) { film.cancel(); return; } if (!card || !scene) return; wake(); const recipe = current, folded = card, c = document.createElement("canvas"), g = document.createElement("canvas"); c.width = c.height = g.width = g.height = 1080; const x = c.getContext("2d"), set = new Scene(g); set.show(folded);
  const pages = allPages(folded), prints = (await Promise.all(pages.slice(1, 3).map(picture))).filter(Boolean); if (film) return;
  const sound = tape(), chunks = [], rec = new MediaRecorder(new MediaStream([...c.captureStream(30).getVideoTracks(), ...sound.stream.getAudioTracks()]), { mimeType: kind, videoBitsPerSecond: 8e6 }), ink = pale(recipe.table) ? "#2a0f26" : "#ffffff"; let dropped = false, t = 0, begun = false, step = 0, look = 0;
  const reel = document.createElement("canvas"); reel.id = "reel"; reel.width = reel.height = 540; document.body.append(reel);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => { film = null; tune(false); paper(0); sound.stop(); reel.remove(); set.gl.getExtension("WEBGL_lose_context")?.loseContext(); $("film").textContent = "Save a video"; document.body.classList.remove("filming"); if (dropped) return; save(URL.createObjectURL(new Blob(chunks, { type: kind.split(";")[0] })), `${slug(recipe.name)}.${kind.includes("mp4") ? "mp4" : "webm"}`); toast("Your video is saved."); };
  const most = maxAngle(folded.kind), END = 13, s = { angle: SHUT, speed: 0, goal: SHUT, held: null, hit: (o) => { thump(o); if (o && (step === 1 || step === 5)) { step++; fanfare(); } } };
  film = {
    cancel() { dropped = true; rec.stop(); toast("Filming stopped."); },
    tick(dt) {
      t += dt; if (step === 0 && t > 1.1) { step = 1; s.goal = most; } if (step === 2 && t > 4.7) { step = 3; s.goal = SHUT; } if (step === 3 && t > 9.4) step = 4; if (step === 4) { step = 5; s.goal = most; }
      swinging(s, dt, most); paper(s.speed); tune(t < END - 0.3); look += ((t > 6 && t < 7.2 ? 1 : 0) - look) * Math.min(1, dt * 7);
      set.draw(s.angle, [90, t > 9.8 ? 150 : 215, 990, t > 9.8 ? 890 : 1010], Math.sin((t - 1) * 0.75) * 0.32 * (s.angle / most), recipe.table, 1, look < 0.01 ? 0 : look); x.drawImage(g, 0, 0);
      if (t > 7.4 && t < 9.4) { const k = Math.min(1, (t - 7.4) * 4, (9.4 - t) * 4); x.globalAlpha = k; x.fillStyle = recipe.table; x.fillRect(0, 0, 1080, 1080); const n = prints.length, h = n > 2 ? 460 : 640, w = (h * 19) / 26.2; prints.forEach((p, i) => { const px = 540 + (i - (n - 1) / 2) * (w + 24) - w / 2, py = 600 - h / 2 + (1 - k) * 40; x.fillStyle = "#fff"; x.fillRect(px - 8, py - 8, w + 16, h + 16); x.drawImage(p, px, py, w, h); }); x.globalAlpha = 1; }
      if (t < 2) caption(x, "An AI made this card. Open it.", 125, 62, ink); else if (t < 4.9) { caption(x, recipe.name, 110, 64, ink); if (recipe.line) caption(x, recipe.line, 170, 34, ink); } else if (t < 7.4) caption(x, "Shut, and nothing sticks out.", 125, 62, ink); else if (t < 9.4) caption(x, "Print it. Cut. Glue A on A.", 125, 62, ink); else caption(x, recipe.name, 110, 64, ink);
      if (t > 9.8) { x.fillStyle = "#3a1145"; x.fillRect(0, 936, 1080, 144); caption(x, "Ask any AI for yours, then print it: popupkin", 1024, 42, "#ffffff"); }
      reel.getContext("2d").drawImage(c, 0, 0, 540, 540); const side = innerWidth > 820 ? 384 : 0, z = Math.min(innerWidth - side, canvas.clientHeight) * 0.86; Object.assign(reel.style, { width: `${z}px`, height: `${z}px`, left: `${side + (innerWidth - side - z) / 2}px`, top: `${(canvas.clientHeight - z) / 2}px` });
      if (!begun) { rec.start(500); begun = true; } $("film").textContent = `Stop filming (${Math.ceil(Math.max(0, END - t))} s)`; if (t > END && rec.state === "recording") rec.stop();
    },
  };
  document.body.classList.add("filming"); if (innerWidth <= 820) scrollTo({ top: 0 }); toast("Filming. Keep this page open.");
};

// A link holds the whole recipe after the #, which browsers never send to a server.
const squeeze = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function shorten(data) { const z = await squeeze(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(data))); return btoa(Array.from(z, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder(); let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 90000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
// The link is made as soon as a card opens, because Safari only allows copying right at the click.
function makeLink() { const r = current; if (online) shorten(r).then((z) => { if (r === current) link = `${location.origin}${location.pathname}#card=${z}`; }, () => {}); }
if (!online) $("share").textContent = "Copy to share";
const share = (say) => { if (link) send({ title: document.title, url: link, copied: "Link copied. Your friend gets to open the card.", say }); else if (current) send({ title: document.title, text: JSON.stringify(current, null, 2), copied: "Copied. Your friend can paste it into step 2.", say }); };
$("share").onclick = () => share(toast);
// "Send it" answers on the button itself, so no message covers the card or the show.
$("send").onclick = () => share((m) => { const b = $("send"); if (!m.startsWith("Link copied")) { toast(m); return; } b.textContent = "Link copied"; clearTimeout(share.timer); share.timer = setTimeout(() => { b.textContent = "Send it"; }, 3000); });
const brokenLink = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new card."], { fixable: false });
async function fromLink() {
  if (!location.hash.startsWith("#card=")) return false; const m = location.hash.match(/^#card=([\w-]+)$/) ?? [];
  try { if (!m[1] || m[1].length > 30000) throw new Error("too long"); return open(JSON.parse(await unpack(m[1])), { shared: true }); } catch { brokenLink(); return false; }
}
addEventListener("hashchange", fromLink);

// Your own come first. They are kept in this browser only.
function showMine(now = "") {
  $("shelf").querySelectorAll("[data-mine]").forEach((b) => b.remove()); $("forget").hidden = !kept.list().length && !kept.wish;
  const at = $("shelf").querySelector("button:not(#begin)"); if (now) for (const b of $("shelf").querySelectorAll("button")) b.setAttribute("aria-current", "false");
  kept.list().filter((o) => typeof o.text === "string" && typeof o.name === "string").forEach((o, i) => {
    const b = document.createElement("button"); b.dataset.key = b.dataset.mine = `mine${i}`; b.title = o.name; b.setAttribute("aria-label", o.name); b.append(Object.assign(document.createElement("span"), { textContent: "⭐" })); b.append(false ? o.name : Object.assign(document.createElement("small"), { textContent: o.name }));
    b.setAttribute("aria-current", String(b.dataset.key === now)); b.onclick = () => { if (film) return; history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; open(o.text, { key: b.dataset.key }); scrollTo({ top: 0 }); }; $("shelf").insertBefore(b, at);
  });
}
$("forget").onclick = () => { const mid = making; if (mid) { maker.done(); make(false); $("yours").textContent = "Make your own"; } kept.clear(); $("wish").value = ""; travel.home(); showMine(); travel.clean(mid); toast("Forgotten. Nothing of yours is kept here now."); };
for (const [key, r] of Object.entries(EXAMPLES)) {
  const b = document.createElement("button"); b.dataset.key = key; b.setAttribute("aria-label", r.name); b.title = r.name; b.textContent = FACES[key];
  b.onclick = () => { if (film) return; wake(); history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; open(r, { key }); if (innerWidth <= 820) scrollTo({ top: 0, behavior: "smooth" }); }; $("shelf").append(b);
}
try { scene = new Scene(canvas); } catch (e) { console.error(e); $("film").hidden = true; toast("This browser can't show the card in 3D. You can still print it."); }
canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", () => { scene = new Scene(canvas); if (card) scene.show(card); });
showMine();
const given = $("card-recipe"); // set when an AI agent saved this page with a card inside
if (!(await fromLink())) { const [key, r] = Object.entries(EXAMPLES)[0]; if (!(given && open(given.textContent))) open(r, { key }); if (location.hash.startsWith("#card=")) brokenLink(); }
$("mine").onclick = () => $("panel").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); document.body.classList.add("there");
requestAnimationFrame(tick);
window.popupkin = { get card() { return card; }, get angle() { return angle; }, swing, sheets };
