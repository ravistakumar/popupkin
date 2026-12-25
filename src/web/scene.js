// Draws the paper card in 3D with plain WebGL. Where everything is comes from fold.js, for exactly this opening angle.
import { pose, place } from "../core/fold.js";
import { camera, stripColor, shape } from "../core/picture.js";
import { bounds } from "../core/shapes.js";

const VS = `#version 300 es
in vec3 at; in vec2 uv; in vec3 normal; uniform mat4 see, sun; out vec2 vuv; out vec3 vn, vs; out vec3 vp;
void main() { gl_Position = see * vec4(at, 1.); vuv = uv; vn = normal; vp = at; vec4 s = sun * vec4(at, 1.); vs = s.xyz * .5 + .5; }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec2 vuv; in vec3 vn, vs, vp; uniform sampler2D art; uniform sampler2DShadow shade; uniform vec4 color; uniform vec3 eye, light; uniform float table, through, solid; out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 c = color; vec3 n = normalize(vn); bool back = dot(n, eye - vp) < 0.; if (back) n = -n;
  if (solid < .5) { c = texture(art, vuv); float a = c.a; c.rgb /= max(a, .001); c.a = clamp((a - .5) / max(fwidth(a), .02) + .5, 0., 1.); if (c.a < .02) discard; if (back) c.rgb = mix(vec3(.97, .96, .98), c.rgb, through); }
  float lit = max(0., dot(n, light)), free = 0., turn = hash(gl_FragCoord.xy) * 6.283; vec3 p = vs; p.z -= .0016 + .003 * (1. - lit);
  for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.) * .0062, a = float(i) * 2.4 + turn; free += texture(shade, vec3(p.xy + r * vec2(cos(a), sin(a)), p.z)); } free /= 12.;
  if (table > .5) { float far = smoothstep(16., 26., length(vp.xz)); o = vec4(c.rgb * mix(vec3(.68, .64, .74), vec3(1.), max(free, far)), 1.); return; }
  float grain = (hash(floor(vuv * 900.)) - .5) * .018; vec3 warm = mix(vec3(.70, .67, .76), vec3(.72), free) + vec3(.40, .39, .37) * lit * free;
  o = vec4(min(vec3(1.), c.rgb * warm + grain), c.a * color.a);
}`;
const DS = `#version 300 es
precision highp float; in vec2 vuv; uniform sampler2D art; uniform float solid; void main() { if (solid < .5 && texture(art, vuv).a < .5) discard; }`;
const LIGHT = (() => { const l = [-0.45, 0.82, 0.5], k = Math.hypot(...l); return l.map((v) => v / k); })(), MAP = 2048;

function paint(w, h, dots, draw) { const c = document.createElement("canvas"); c.width = Math.round(w * dots); c.height = Math.round(h * dots); const x = c.getContext("2d"); x.setTransform(dots, 0, 0, -dots, c.width / 2, c.height / 2); draw(x); return c; }
function trace(x, polys, color) { x.fillStyle = color; for (const l of polys) { if (l.length < 3) continue; x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); } }
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

export class Scene {
  constructor(canvas) {
    this.canvas = canvas; const gl = (this.gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: true })); if (!gl) throw new Error("no webgl");
    const make = (fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } ["at", "uv", "normal"].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.main = make(FS); this.dark = make(DS); this.buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); [[3, 0], [2, 12], [3, 20]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    this.map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, MAP, MAP); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.art = new Map();
  }
  show(card) {
    const gl = this.gl; for (const t of this.art.values()) gl.deleteTexture(t.id); this.art.clear(); this.card = card; const stage = card.kind === "stage", floor = stage ? [18, 12] : [24, 18], cover = stage ? [18, 12] : [12, 18];
    const page = (key, [w, h], g) => this.keep(key, w, h, 0, 0, paint(w, h, 72, (x) => { x.fillStyle = g.color; x.fillRect(-w, -h, w * 2, h * 2); for (const a of g.art) trace(x, a.polys, a.color); }));
    page("floor", floor, card.floor); page("cover", cover, card.cover); if (stage) page("wall", [18, 12], card.wall);
    for (const f of card.figs) { const b = bounds(f.loop), w = b[2] - b[0] + 0.3, h = b[3] - b[1] + 0.3, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; this.keep(f, w, h, cx, cy, paint(w, h, 96, (x) => { x.translate(-cx, -cy); trace(x, [f.loop], "#ffffff"); x.globalCompositeOperation = "source-atop"; for (const a of f.art) trace(x, a.polys, a.color); })); }
  }
  keep(key, w, h, cx, cy, picture) {
    const gl = this.gl, id = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); this.art.set(key, { id, w, h, cx, cy });
  }
  // xray from 0 to 1 makes the cover see-through.
  draw(angle, area, yaw, table, dots = 1, xray = 0) {
    const gl = this.gl, card = this.card, panels = pose(card, angle), W = this.canvas.width, H = this.canvas.height, cam = camera(card, angle, area, yaw, panels), quads = [];
    const quad = (p, key, loop, color, lift = 0, late = false) => {
      const t = this.art.get(key), n = [p.ex[1] * p.ey[2] - p.ex[2] * p.ey[1], p.ex[2] * p.ey[0] - p.ex[0] * p.ey[2], p.ex[0] * p.ey[1] - p.ex[1] * p.ey[0]], k = Math.hypot(...n) || 1; for (let i = 0; i < 3; i++) n[i] /= k;
      quads.push({ t, color, late, v: [0, 1, 2, 0, 2, 3].flatMap((i) => { const q = loop[i], a = place(p, q); return [a[0] + n[0] * lift, a[1] + n[1] * lift, a[2] + n[2] * lift, t ? (q[0] - t.cx) / t.w + 0.5 : q[0], t ? (q[1] - t.cy) / t.h + 0.5 : q[1], ...n]; }), page: ["wall", "cover", "floor"].includes(p.what) });
    };
    const half = (b, side) => { const x0 = side === 1 ? 0 : b[0], x1 = side === -1 ? 0 : b[2]; return [[x0, b[1]], [x1, b[1]], [x1, b[3]], [x0, b[3]]]; };
    for (const p of panels) {
      if (p.what === "floor") quad(p, "floor", half([-p.w / 2, -p.h / 2, p.w / 2, p.h / 2], p.side), null, 0, xray > 0 && p.side === -1); else if (p.what === "wall") quad(p, "wall", shape(p), null, 0, xray > 0); else if (p.what === "cover") quad(p, "cover", shape(p), null, 0.02, xray > 0);
      else if (p.what === "figure") { const t = this.art.get(p.fig); quad(p, p.fig, half([t.cx - t.w / 2, Math.max(0, t.cy - t.h / 2), t.cx + t.w / 2, t.cy + t.h / 2], p.side), null); } else quad(p, null, p.loop, rgb(stripColor(card, p.strip)), p.what === "front" ? -0.03 : 0);
    }
    // The sun looks at a square of 44 cm around the card.
    const up = [0, 0, -1], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (v) => { const k = Math.hypot(...v); return v.map((x) => x / k); }, r = norm(cross(up, LIGHT)), u = cross(LIGHT, r), mid = [0, 3, 1], R = 22, D = 40, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const sun = new Float32Array([r[0] / R, u[0] / R, -LIGHT[0] / D, 0, r[1] / R, u[1] / R, -LIGHT[1] / D, 0, r[2] / R, u[2] / R, -LIGHT[2] / D, 0, -dot(r, mid) / R, -dot(u, mid) / R, dot(LIGHT, mid) / D, 1]);
    const { eye, right, up: v, back } = cam, f = cam.f * dots, sx = (2 * f) / W, sy = (2 * f) / H, ox = (2 * cam.cx * dots) / W - 1, oy = 1 - (2 * cam.cy * dots) / H, near = 20, far = 140, A = (far + near) / (far - near), B = (-2 * far * near) / (far - near);
    // depth along the view is w = -dot(back, p - eye)
    const row = (a, b) => [0, 1, 2].map((i) => a * right[i] + 0 * v[i] - b * back[i]).concat(-a * dot(right, eye) + b * dot(back, eye)), X = row(sx, ox), Y = [0, 1, 2].map((i) => sy * v[i] - oy * back[i]).concat(-sy * dot(v, eye) + oy * dot(back, eye)), wR = [-back[0], -back[1], -back[2], dot(back, eye)], Z = wR.map((q, i) => q * A + (i === 3 ? B : 0)), see = new Float32Array([0, 1, 2, 3].flatMap((i) => [X[i], Y[i], Z[i], wR[i]]));
    const S = 400, ground = { color: rgb(table), table: true, v: [[-S, S], [S, S], [S, -S], [-S, S], [S, -S], [-S, -S]].flatMap(([x, z]) => [x, -0.12, z, x, z, 0, 1, 0]) }, all = [ground, ...quads]; let at = 0; const data = new Float32Array(all.flatMap((q) => ((q.at = at), (at += 6), q.v))); gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, MAP, MAP); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.dark.p); gl.uniformMatrix4fv(this.dark.u.see, false, sun); gl.uniform1i(this.dark.u.art, 0); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    for (const q of quads) { gl.uniform1f(this.dark.u.solid, q.t ? 0 : 1); if (q.t) gl.bindTexture(gl.TEXTURE_2D, q.t.id); gl.drawArrays(gl.TRIANGLES, q.at, 6); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(...rgb(table), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const m = this.main.u; gl.useProgram(this.main.p); gl.uniformMatrix4fv(m.see, false, see); gl.uniformMatrix4fv(m.sun, false, sun); gl.uniform3fv(m.eye, eye); gl.uniform3fv(m.light, LIGHT); gl.uniform1i(m.art, 0); gl.uniform1i(m.shade, 1); gl.uniform1f(m.through, 0.55 * xray); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.activeTexture(gl.TEXTURE0);
    const put = (q, alpha = 1) => { gl.uniform1f(m.table, q.table ? 1 : 0); gl.uniform1f(m.solid, q.t ? 0 : 1); gl.uniform4f(m.color, ...(q.color ?? [1, 1, 1]), alpha); if (q.t) gl.bindTexture(gl.TEXTURE_2D, q.t.id); if (q.page) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, q.at, 6); };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); for (const q of all) if (!q.late) put(q); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (xray > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const q of all) if (q.late) put(q, 1 - 0.84 * xray); gl.depthMask(true); gl.disable(gl.BLEND); }
    return cam;
  }
}
