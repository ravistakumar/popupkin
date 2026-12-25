// Every sound is made here from plain waves. There are no audio files.
let ctx = null, out = null, end = null, noise = null, muted = false;
export const isMuted = () => muted;
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 1; }
export function wake() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 1; const stop = ctx.createDynamicsCompressor(); stop.threshold.value = -10; stop.knee.value = 0; stop.ratio.value = 20; stop.attack.value = 0; stop.release.value = 0.08; end = ctx.createGain(); end.gain.value = 0.85; out.connect(stop).connect(end).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
}
export function tape() { // for the video. The hum is far too quiet to hear, but some recorders cut off a silent ending
  wake(); const d = ctx.createMediaStreamDestination(), hum = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0.0001; hum.connect(g).connect(d); hum.start(); const soft = ctx.createGain(); soft.gain.value = 0.73; end.connect(soft).connect(d);
  return { stream: d.stream, stop: () => { hum.stop(); end.disconnect(soft); } };
}
// Paper: a soft slide, and small crackles from the folds. The faster the card moves, the more you hear.
let slide = null, due = 0;
export function paper(speed) {
  if (!ctx) return; const t = ctx.currentTime;
  if (!slide) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = "bandpass"; b.frequency.value = 2600; b.Q.value = 0.6; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); slide = { b, g }; }
  const v = Math.min(1, Math.abs(speed) / 3); slide.g.gain.setTargetAtTime(v * 0.16, t, 0.03); slide.b.frequency.setTargetAtTime(1700 + v * 2200, t, 0.05);
  if (v > 0.04 && t > due) { due = t + 0.02 + (Math.random() * 0.09) / (0.25 + v); const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), long = 0.008 + Math.random() * 0.02; s.buffer = noise; b.type = "bandpass"; b.frequency.value = 1500 + Math.random() * 5000; b.Q.value = 2.5; g.gain.setValueAtTime(0.25 + v * 0.55 * Math.random(), t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + long); }
}
export function thump(soft = false) { if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(soft ? 320 : 170, t); o.frequency.exponentialRampToValueAtTime(soft ? 160 : 60, t + 0.12); g.gain.setValueAtTime(soft ? 0.18 : 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(g).connect(out); o.start(t); o.stop(t + 0.17); const s = ctx.createBufferSource(), h = ctx.createGain(); s.buffer = noise; h.gain.setValueAtTime(soft ? 0.1 : 0.22, t); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(h).connect(out); s.start(t); s.stop(t + 0.06); }
function toot(f, wait, long, loud) { // a small paper trumpet
  const t = ctx.currentTime + wait, b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = "lowpass"; b.Q.value = 1.5; b.frequency.setValueAtTime(f * 1.5, t); b.frequency.linearRampToValueAtTime(f * 5, t + 0.05); b.frequency.linearRampToValueAtTime(f * 3, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.02); g.gain.setValueAtTime(loud, t + long * 0.7); g.gain.linearRampToValueAtTime(0, t + long); b.connect(g).connect(out);
  for (const [k, l] of [[1, 0.6], [1.004, 0.5], [0.5, 0.25]]) { const o = ctx.createOscillator(), m = ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(f * k * 0.96, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.04); m.gain.value = l; o.connect(m).connect(b); o.start(t); o.stop(t + long); }
}
export function fanfare() { if (!ctx) return; for (const [f, w, l] of [[523, 0, 0.1], [523, 0.13, 0.1], [523, 0.26, 0.1], [659, 0.39, 0.22], [523, 0.62, 0.1], [784, 0.75, 0.6]]) toot(f, w, l, 0.2); toot(659, 0.75, 0.6, 0.13); toot(523, 0.75, 0.6, 0.11); }
function pluck(f, wait, loud, long = 0.3) { const t = ctx.currentTime + wait; for (const [k, l, s] of [[1, 1, 1], [2, 0.3, 0.5], [4.02, 0.12, 0.2]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * l, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long * s); o.connect(g).connect(out); o.start(t); o.stop(t + long * s); } }
// A small tune on tiptoe, for the video.
const N = { c: 523, d: 587, e: 659, f: 698, g: 784, a: 880, b: 988, C: 1047, D: 1175, E: 1319 }, TUNE = "e.g.C.g.a.f.d...d.f.b.a.g.e.c...e.g.C.E.D.a.f...g.b.D.b.C.g.C...", BASS = [262, 175, 196, 262, 262, 175, 196, 262]; let next = 0, beat = 0;
export function tune(on) {
  if (!ctx || !on) { next = 0; return; } const t = ctx.currentTime; if (!next || next < t - 0.5) { next = t + 0.03; beat = 0; }
  while (next < t + 0.15) { const f = N[TUNE[beat % TUNE.length]], w = next - t, b = BASS[Math.floor(beat / 8) % 8]; if (f) pluck(f, w, 0.3, 0.32); if (beat % 4 === 0) pluck(beat % 8 ? b * 0.75 : b / 2, w, 0.42, 0.35); else if (beat % 4 === 2) { pluck(b, w, 0.16, 0.16); pluck(b * 1.25, w, 0.13, 0.16); } beat++; next += 0.125; }
}
