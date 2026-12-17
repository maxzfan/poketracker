/* The live landscape. Everything here is generated: terrain, plants, sky, water and weather. */
import * as THREE from './vendor/three.module.min.js';
const T = window.TERRAIN, { UNIT, sm } = T;
const C = (h) => new THREE.Color(h);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const LOOK = {
  forest: { sun: [-0.45, 0.5, -0.74], sunC: '#ffe9bd', sunI: 3.4, zen: '#5f8fa8', fog: '#a9bda9', glow: '#f6e6b4', den: 0.0062, mist: 0.006, mistY: 1, cloud: 0.55, hemi: ['#cfe3d2', '#4c5a34', 1.5], a: '#3a4720', b: '#5c5a30', rock: '#58564a', path: '#7a6145', rockAt: [0.3, 0.5], wet: ['#1b2f2a', '#4d6a55'], part: ['dust', '#fff3c4', 260], tint: '#f2f5e4', exp: 1.12 },
  coast: { sun: [0.62, 0.34, -0.7], sunC: '#ffe3b8', sunI: 3.6, zen: '#3f78ad', fog: '#b9cdd6', glow: '#ffe2b0', den: 0.0034, mist: 0.004, mistY: 0, cloud: 0.5, hemi: ['#cfe2f2', '#6b6046', 0.9], a: '#59632f', b: '#8c8146', rock: '#7d7466', path: '#9c8560', sand: '#c4ab7d', rockAt: [0.26, 0.42], wet: ['#0b3344', '#2f8087'], part: ['dust', '#ffffff', 90], tint: '#fff6e8', exp: 0.9 },
  canyon: { sun: [0.5, 0.3, -0.8], sunC: '#ffc98a', sunI: 4, zen: '#4a7fb5', fog: '#e0b890', glow: '#ffd79a', den: 0.0028, mist: 0.003, mistY: 2, cloud: 0.3, hemi: ['#c6d4ea', '#9c5a34', 0.95], a: '#a8623a', b: '#bd8250', rock: '#a4502e', path: '#c79a6c', rockAt: [0.2, 0.36], part: ['dust', '#ffd9a6', 240], tint: '#ffeeda', exp: 0.82 },
  alpine: { sun: [-0.55, 0.42, -0.72], sunC: '#fff1dc', sunI: 3.6, zen: '#2f68ae', fog: '#bfd2e6', glow: '#fff0d8', den: 0.0017, mist: 0.0035, mistY: 4, cloud: 0.45, hemi: ['#cfe0f7', '#5f6a6c', 0.9], a: '#4a5230', b: '#6f6c46', rock: '#6a6c70', path: '#776a58', rockAt: [0.3, 0.46], snow: '#e9f0f8', part: ['snow', '#ffffff', 700], tint: '#f6f9ff', exp: 0.8 },
  marsh: { sun: [-0.36, 0.36, -0.86], sunC: '#a9c4ec', sunI: 1.9, zen: '#0b1830', fog: '#2f4658', glow: '#7f9fc0', den: 0.011, mist: 0.03, mistY: 0.2, cloud: 0.4, night: 1, hemi: ['#7d9fc4', '#24302c', 0.8], a: '#27301f', b: '#454630', rock: '#3d4040', path: '#4a4234', rockAt: [0.4, 0.6], wet: ['#07131a', '#1c3638'], part: ['fly', '#e4ff8a', 130], tint: '#b9cbe0', exp: 1.25 },
  volcano: { sun: [0.55, 0.2, -0.82], sunC: '#ff9a5c', sunI: 2.6, zen: '#2a2430', fog: '#6b4a42', glow: '#ff8d4a', den: 0.0019, mist: 0.0035, mistY: 0, cloud: 0.8, hemi: ['#a98c8c', '#4a241a', 1.5], a: '#3a3532', b: '#544a44', rock: '#4a4341', path: '#75655a', rockAt: [0.3, 0.5], lava: 1, part: ['ember', '#ff9a3c', 320], tint: '#ffe0cc', exp: 1.3 },
};

/* ---------- shared shader pieces ---------- */
const U = { uT: { value: 0 }, uNoise: { value: null }, uSun: { value: new THREE.Vector3() }, uSunC: { value: C('#fff') }, uFogC: { value: C('#fff') }, uGlow: { value: C('#fff') }, uZen: { value: C('#fff') }, uDen: { value: 0.01 }, uMist: { value: 0 }, uMistY: { value: 0 }, uCloud: { value: 0.5 }, uNight: { value: 0 }, uHole: { value: 150 } };
const AIR = `
uniform float uT; uniform sampler2D uNoise; uniform vec3 uSun, uSunC, uFogC, uGlow, uZen; uniform float uDen, uMist, uMistY, uCloud, uNight;
vec3 airCol(vec3 d){ float s = max(dot(d, uSun), 0.); return mix(uFogC, uGlow, pow(s, 5.) * .75); }
vec3 airMix(vec3 c, vec3 d, float dist){
  float f = 1. - exp(-pow(dist * uDen, 1.35));
  float y = cameraPosition.y + d.y * dist - uMistY;
  f = max(f, 1. - exp(-dist * uMist * exp(-max(y, 0.) * .22)));
  return mix(c, airCol(d), clamp(f, 0., 1.)); }
vec3 skyCol(vec3 d, float detail){
  float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(airCol(d), uZen, 1. - exp(-y * 3.4));
  if (uNight > .5 && detail > .5) { vec3 q0 = d * 170., p = floor(q0); float h = fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); c += step(.991, h) * fract(h * 911.) * smoothstep(.3, .04, length(fract(q0) - .5)) * smoothstep(.06, .4, d.y) * vec3(.75, .85, 1.); }
  vec2 q = d.xz / (d.y + .14) * .085 + uT * .0011;
  float n = texture2D(uNoise, q).r * .62 + texture2D(uNoise, q * 2.7 + .3).r * .26 + texture2D(uNoise, q * 7.1).r * .12;
  float k = smoothstep(.62 - uCloud * .28, .8 - uCloud * .1, n) * smoothstep(.015, .2, d.y);
  float thick = smoothstep(.45, .8, texture2D(uNoise, q + uSun.xz * .02).r);
  vec3 lit = mix(uFogC * 1.12 + uGlow * .22, uFogC * .62, thick) + uSunC * pow(s, 10.) * .5 * (1. - thick * .7);
  c = mix(c, lit, k * .86);
  c += uSunC * (pow(s, 900.) * (uNight > .5 ? 0. : 5.) + pow(s, 40.) * .16) * (1. - k * .6);
  if (uNight > .5) { float m = smoothstep(.99935, .99955, s); c += vec3(.95, .97, 1.) * m * (.75 + .5 * texture2D(uNoise, d.xy * 6.).r) * (1. - k * .6); }
  return c; }`;
const FOG = `{ vec3 wd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz); gl_FragColor.rgb = airMix(gl_FragColor.rgb, wd, length(vViewPosition)); }`;
function patch(mat, { vHead = '', vert = '', fHead = '', col = '', norm = '', emis = '', noFlip = false }, key) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, mat.userData.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; varying vec3 vW; ${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nmat4 iM = modelMatrix;\n#ifdef USE_INSTANCING\n iM = modelMatrix * instanceMatrix;\n#endif\n vW = (iM * vec4(position, 1.)).xyz; ${vert}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${AIR} ${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${col}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${norm}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emis}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${FOG}`);
    if (noFlip) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'));
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key; return mat;
}

/* ---------- textures, all drawn in code ---------- */
function noiseTex() {
  const N = 512, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 0.5; for (let p = 8; p <= 128; p *= 2) { s += T.noise(x / N * p, y / N * p, p) * a; a *= 0.56; } h[y * N + x] = s; }
  let lo = 1e9, hi = -1e9; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, r = y * N + (x + 1) % N, u = ((y + 1) % N) * N + x, o = i * 4;
    d[o] = (h[i] - lo) / (hi - lo) * 255; d[o + 1] = 127 + (h[r] - h[i]) * 1500; d[o + 2] = 127 + (h[u] - h[i]) * 1500; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let sd = 7; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
function cut(w, h, base, draw) {                              // alpha cut-out with bled colour so edges never go dark
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); draw(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4), b = C(base).getHex(); const br = [b >> 16 & 255, b >> 8 & 255, b & 255];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = src[i + 3] / 255; for (let k = 0; k < 3; k++) d[o + k] = a > 0.02 ? src[i + k] * a + br[k] * (1 - a) : br[k]; d[o + 3] = Math.min(255, src[i + 3] * 1.25); }
  const t = new THREE.DataTexture(d, w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const hsl = (h, s, l) => `hsl(${(+h).toFixed(1)}, ${(+s).toFixed(1)}%, ${(+l).toFixed(1)}%)`;
function leaf(g, x, y, len, wid, ang, hue, sat, lig) {
  g.save(); g.translate(x, y); g.rotate(ang); const gr = g.createLinearGradient(0, -wid, 0, wid); gr.addColorStop(0, hsl(hue, sat, lig * 1.2)); gr.addColorStop(0.5, hsl(hue, sat, lig)); gr.addColorStop(0.52, hsl(hue, sat, lig * 0.8)); gr.addColorStop(1, hsl(hue, sat, lig * 0.95));
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.4, -wid, len, 0); g.quadraticCurveTo(len * 0.4, wid, 0, 0); g.fill();
  g.strokeStyle = hsl(hue, sat * 0.7, lig * 1.35); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.9, 0); g.stroke(); g.restore();
}
const leavesTex = (hue, sat, lig) => cut(256, 256, hsl(hue, sat, lig), (g) => { for (let i = 0; i < 95; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 92; leaf(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 22 + rnd() * 14, 6 + rnd() * 4, a + (rnd() - 0.5) * 2.2, hue + (rnd() - 0.5) * 22, sat, lig * (0.65 + rnd() * 0.7)); } });
const needleTex = () => cut(256, 256, '#2c3f2b', (g) => { const twig = (x, y, len, a) => { const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; g.strokeStyle = '#3a2d20'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); for (let i = 0; i < len * 1.5; i++) { const t = rnd(), l = 9 + rnd() * 9, s = rnd() < 0.5 ? 1 : -1, b = a + s * (0.6 + rnd() * 0.4); g.strokeStyle = hsl(110 + rnd() * 35, 22 + rnd() * 14, 13 + rnd() * 18); g.lineWidth = 1.5; g.beginPath(); const px = x + (ex - x) * t, py = y + (ey - y) * t; g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } }; twig(4, 128, 240, 0); for (let i = 0; i < 13; i++) { const t = i / 13, s = i % 2 ? 1 : -1; twig(14 + t * 200, 128, (1 - t) * 100 + 18, s * 0.85); } });
const frondTex = () => cut(128, 512, '#3f5f26', (g) => { g.strokeStyle = '#5a6b32'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 512); g.lineTo(64, 6); g.stroke(); for (let i = 0; i < 46; i++) { const t = i / 46, y = 500 - t * 486, l = 62 * Math.sin(Math.min(1, t * 1.6 + 0.25) * 1.57) * (1 - t * t * 0.85); for (const s of [1, -1]) leaf(g, 64, y, l, 5.5, s > 0 ? -0.35 : Math.PI + 0.35, 88 + rnd() * 18, 42, 22 + rnd() * 12); } });
const grassTex = (hue, sat, lig) => cut(256, 256, hsl(hue, sat, lig * 0.8), (g) => { for (let i = 0; i < 42; i++) { const x = 30 + rnd() * 196, h = 110 + rnd() * 136, lean = (rnd() - 0.5) * 96, w = 3 + rnd() * 3.5, gr = g.createLinearGradient(0, 256, 0, 256 - h), hh = hue + (rnd() - 0.5) * 18; gr.addColorStop(0, hsl(hh, sat, lig * 0.45)); gr.addColorStop(1, hsl(hh, sat, lig * (1 + rnd() * 0.5))); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 256); g.quadraticCurveTo(x, 256 - h * 0.6, x + lean, 256 - h); g.quadraticCurveTo(x + w * 1.4, 256 - h * 0.55, x + w, 256); g.fill(); } });

/* ---------- plant and rock geometry ---------- */
class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, c = 1) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u[0], u[1]); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  done() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
  tube(pts, rads, seg = 8) {
    const up = new THREE.Vector3(0.31, 0.2, 0.93), base = this.p.length / 3;
    pts.forEach((p, k) => { const t = pts[Math.min(k + 1, pts.length - 1)].clone().sub(pts[Math.max(k - 1, 0)]).normalize(), a = t.clone().cross(up).normalize(), b = t.clone().cross(a); for (let j = 0; j <= seg; j++) { const w = j / seg * 6.2832, n = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); this.v(p.clone().addScaledVector(n, rads[k]), n, [j / seg, k]); } });
    for (let k = 0; k < pts.length - 1; k++) for (let j = 0; j < seg; j++) { const a = base + k * (seg + 1) + j, b = a + seg + 1; this.i.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  card(c, x, y, n, shade, uv = [0, 0, 1, 1]) { const q = (a, b, u, v) => this.v(c.clone().addScaledVector(x, a).addScaledVector(y, b), n, [u, v], shade), i = q(-1, -1, uv[0], uv[1]); q(1, -1, uv[2], uv[1]); q(1, 1, uv[2], uv[3]); q(-1, 1, uv[0], uv[3]); this.i.push(i, i + 1, i + 2, i, i + 2, i + 3); }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z), dir = () => { const a = rnd() * 6.28, y = rnd() * 2 - 1, r = Math.sqrt(1 - y * y); return V(Math.cos(a) * r, y, Math.sin(a) * r); };
function tree({ h, r, spread, blobs, cards, size, low = 0.62, flare = 2 }) {
  const wood = new Geo(), leafs = new Geo(), bend = (t) => V(Math.sin(t * 2.2) * h * 0.035, t * h, Math.cos(t * 1.7) * h * 0.03), pts = [], rad = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(bend(t * 0.9)); rad.push(r * ((1 - t * 0.72) + (flare - 1) * Math.exp(-t * 16))); } pts[0].y = -0.8; wood.tube(pts, rad, 9);
  for (let b = 0; b < blobs; b++) {
    const t = low + (b / blobs) * (0.95 - low), a = b * 2.4 + rnd(), l = spread * (0.45 + rnd() * 0.6) * (1 - (t - low) * 1.1), s = bend(t), e = s.clone().add(V(Math.cos(a) * l, l * 0.38 + h * 0.03, Math.sin(a) * l)), m = s.clone().lerp(e, 0.5); m.y -= l * 0.06;
    wood.tube([s, m, e], [r * 0.34, r * 0.2, r * 0.06], 5);
    const br = V(spread * 0.5, spread * 0.3, spread * 0.5);
    for (let k = 0; k < cards; k++) { const d = dir(), q = 0.55 + rnd() * 0.5, c = e.clone().add(d.clone().multiply(br).multiplyScalar(q)), x = dir(), y = x.clone().cross(dir()).normalize(), z = size * (0.7 + rnd() * 0.5), n = d.clone().add(V(0, 0.55, 0)).normalize(); leafs.card(c, x.multiplyScalar(z), y.multiplyScalar(z), n, Math.min(1, 0.42 + 0.4 * q + d.y * 0.22)); }
  }
  return [wood.done(), leafs.done()];
}
function conifer() {
  const wood = new Geo(), l = new Geo(), H = 13; wood.tube([V(0, -0.8, 0), V(0.05, 3, 0), V(0, H, 0)], [0.27, 0.19, 0.02], 8);
  for (let i = 0; i < 23; i++) { const t = i / 23, y = 1.5 + t * (H - 1.4), R = 2.9 * Math.pow(1 - t, 0.8) + 0.28; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i * 1.9 + rnd() * 0.4, o = V(Math.cos(a), -0.28 - rnd() * 0.16, Math.sin(a)), len = R * (0.8 + rnd() * 0.35), side = V(-Math.sin(a), (rnd() - 0.5) * 0.5, Math.cos(a)); l.card(V(0, y, 0).addScaledVector(o, len / 2), o.clone().multiplyScalar(len / 2), side.multiplyScalar(len * 0.36), V(Math.cos(a), 0.75, Math.sin(a)).normalize(), 0.6 + t * 0.4); } }
  return [wood.done(), l.done()];
}
function fern(n, len, w, arch) {
  const g = new Geo(); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + rnd() * 0.5, L = len * (0.75 + rnd() * 0.4), o = V(Math.cos(a), 0, Math.sin(a)), sd2 = V(-Math.sin(a), 0, Math.cos(a)), b = g.p.length / 3; for (let i = 0; i <= 6; i++) { const t = i / 6, c = o.clone().multiplyScalar(L * (t * 0.95)).add(V(0, L * (arch * t - (arch + 0.22) * t * t * 0.95) + 0.03, 0)), ww = w * (i ? 1 : 0.7); for (const s of [-1, 1]) g.v(c.clone().addScaledVector(sd2, s * ww).add(V(0, ww * 0.28, 0)), V(o.x * 0.3, 1, o.z * 0.3).normalize(), [s < 0 ? 0 : 1, t], 0.5 + t * 0.5); } for (let i = 0; i < 6; i++) { const q = b + i * 2; g.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } return g.done();
}
function tuft() { const g = new Geo(); for (let k = 0; k < 3; k++) { const a = k * 1.047 + 0.2, x = V(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5); g.card(V(0, 0.46, 0), x, V(0, 0.5, 0), V(0, 1, 0), 1); } return g.done(); }
function bare() {
  const g = new Geo(); const grow = (p, d, len, r, n) => { const m = p.clone().addScaledVector(d, len * 0.5).add(dir().multiplyScalar(len * 0.09)), e = p.clone().addScaledVector(d, len).add(dir().multiplyScalar(len * 0.08)); g.tube([p, m, e], [r, r * 0.82, r * 0.6], n > 3 ? 8 : 5); if (n <= 0) return; const c = n > 3 ? 3 : 2 + (rnd() < 0.4); for (let i = 0; i < c; i++) { const q = d.clone().add(dir().multiplyScalar(0.85)); q.y = q.y * 0.8 + 0.12; grow(e, q.normalize(), len * (0.6 + rnd() * 0.22), r * 0.58, n - 1); } };
  grow(V(0, -0.8, 0), V(0.08, 1, 0.03), 3.6, 0.34, 5); return g.done();
}
function boulder(seed) { const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, q = V(0, 0, 0); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const a = T.ridge(q.x * 0.9 + seed, q.z * 0.9 + q.y * 0.8, 4), b = T.fbm(q.x * 2.4 + seed, q.y * 2.4 + q.z * 1.7, 3); q.multiplyScalar(0.72 + a * 0.4 + b * 0.22); q.y *= 0.72; p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); const n = g.attributes.normal, map = {}; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; (map[k] = map[k] || []).push(i); } for (const ids of Object.values(map)) { const s = V(0, 0, 0); ids.forEach((i) => s.add(q.fromBufferAttribute(n, i))); s.normalize(); ids.forEach((i) => n.setXYZ(i, s.x, s.y, s.z)); } return g; }

/* ---------- materials ---------- */
const f3 = (h) => { const c = C(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
function groundMat(id, L, isRock, far) {
  const col = `${far ? 'if (distance(vW.xz, cameraPosition.xz) < uHole) discard;' : ''}
  vec3 gN = normalize(vN); float steep = 1. - gN.y;
  vec2 fuv = vW.xz, suv = vec2(vW.x * .7 + vW.z * .7, vW.y); float side = smoothstep(.3, .6, steep);
  #define TX(s) mix(texture2D(uNoise, fuv * s), texture2D(uNoise, suv * s), side)
  vec4 n0 = TX(.011), n1 = TX(.057), n2 = TX(.31), n3 = TX(1.37);
  vec3 alb = mix(${f3(L.a)}, ${f3(L.b)}, smoothstep(.36, .64, n0.r * .5 + n1.r * .5));
  float rk = ${isRock ? '1.' : `smoothstep(${L.rockAt[0].toFixed(2)}, ${L.rockAt[1].toFixed(2)}, steep + (n1.r - .5) * .22)`};
  vec3 rc = ${f3(L.rock)} * (.62 + .76 * n1.r);
  ${id === 'canyon' ? `float bd = vW.y * .34 + (n0.r - .5) * 1.5; float b1 = texture2D(uNoise, vec2(.37, bd * .13)).r, b2 = texture2D(uNoise, vec2(.71, bd * .61)).r; rc = mix(rc, vec3(.70,.38,.20) * (.7 + .5 * n1.r), smoothstep(.45, .62, b1)); rc = mix(rc, vec3(.27,.09,.05), smoothstep(.56, .7, b2) * .6); alb = mix(alb, rc, .0);` : ''}
  alb = mix(alb, rc, rk);
  ${L.sand && !isRock ? `alb = mix(alb, ${f3(L.sand)}, smoothstep(3.1, 1.7, vW.y + (n1.r - .5) * 1.6) * (1. - rk));` : ''}
  ${isRock ? (id === 'forest' ? `alb = mix(alb, vec3(.075,.105,.025), smoothstep(.35, .8, gN.y + (n2.r - .5) * .8));` : '') : `float pm = 1. - smoothstep(.75, 1.75, abs(vD) + (n2.r - .5) * 1.5 + (n1.r - .5) * .9); alb = mix(alb, ${f3(L.path)} * (.75 + .5 * n2.r), pm * .88);`}
  ${L.snow ? `float sn = smoothstep(.46, .62, gN.y + (n1.r - .5) * .35) * smoothstep(${isRock ? '10., 30.' : '8., 28.'}, vW.y + (n1.r - .5) * 26. + (n2.r - .5) * 6.); ${isRock ? '' : 'sn *= 1. - pm * .75;'} ` : 'float sn = 0.;'}
  alb *= (.5 + n2.r * .55 + n3.r * .45);
  ${L.snow ? `alb = mix(alb, ${f3(L.snow)} * (.88 + .12 * n2.r), sn);` : ''}
  ${L.wet && !isRock ? `alb *= 1. - .5 * smoothstep(.55, -.1, vWl);` : ''}
  diffuseColor.rgb = alb;`;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, envMapIntensity: 0.55 });
  return patch(m, {
    vHead: `varying vec3 vN; ${isRock ? '' : 'attribute float aD; attribute float aWl; varying float vD; varying float vWl;'}`,
    vert: `vN = normalize(mat3(iM) * normal); ${isRock ? '' : 'vD = aD; vWl = aWl;'}`,
    fHead: `varying vec3 vN; uniform float uHole; ${isRock ? '' : 'varying float vD; varying float vWl;'}`, col,
    norm: `{ vec2 gg = (n1.gb - .5) * .7 + (n2.gb - .5) * 1.5 + (n3.gb - .5) * 1.1; gg *= mix(1., .35, sn) * mix(.8, 1.5, rk) * smoothstep(140., 10., length(vViewPosition)); vec3 wp = mix(vec3(gg.x, 0., gg.y), vec3(gg.x * .7, gg.y, gg.x * .7), side); normal = normalize(normal - (viewMatrix * vec4(wp, 0.)).xyz); }`,
    emis: L.lava && !isRock ? `{ float cr = smoothstep(.055, .0, abs(n1.r - .5)) * smoothstep(.5, .7, n0.r) * smoothstep(3., 8., vD); totalEmissiveRadiance += vec3(2.6, .5, .06) * cr * (.5 + n2.r); totalEmissiveRadiance += vec3(.9, .2, .03) * smoothstep(1.3, -.2, vWl) * .9; }` : '',
  }, `ground-${id}-${isRock}-${!!far}`);
}
const barkMat = (hex, key) => patch(new THREE.MeshStandardMaterial({ color: hex, roughness: 1, envMapIntensity: 0.5 }), {
  col: `vec2 bu = vec2(atan(vW.x, vW.z) * .2 + (vW.x + vW.z) * .9, vW.y * .16); float bk = texture2D(uNoise, bu).r, bf = texture2D(uNoise, bu * 3.7).r; diffuseColor.rgb *= .35 + bk * .8 + bf * .5; ${key === 'forest' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07,.10,.025), smoothstep(.5, .75, bk) * smoothstep(9., 0., vW.y) * .8);' : ''}`,
  norm: `{ vec4 q = texture2D(uNoise, vec2((vW.x + vW.z) * .9, vW.y * .16)); normal = normalize(normal - (viewMatrix * vec4((q.g - .5) * 1.6, 0., (q.g - .5) * 1.6, 0.)).xyz); }` }, 'bark-' + key);
function leafMat(map, { sway = 0.05, grass = false, snow = false, tint = '#ffffff' } = {}) {
  return patch(new THREE.MeshStandardMaterial({ map, color: tint, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75, vertexColors: true, envMapIntensity: 0.6 }), {
    vHead: 'varying vec3 vN;', fHead: 'varying vec3 vN;', noFlip: true,
    vert: `vN = normalize(mat3(iM) * normal); { vec3 o = iM[3].xyz; float w = sin(uT * 1.1 + o.x * .21 + o.z * .17) + .45 * sin(uT * 2.7 + vW.x * .9 + vW.z * .7); transformed.x += w * ${sway.toFixed(3)} * ${grass ? 'position.y * position.y' : '(1. + position.y * .06)'}; transformed.z += w * ${(sway * 0.6).toFixed(3)} * ${grass ? 'position.y * position.y' : '1.'}; }`,
    col: `{ float lv = texture2D(uNoise, vW.xz * .031).r; diffuseColor.rgb *= .62 + lv * .76; ${snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.86,.93), smoothstep(.35,.8, vN.y * .6 + texture2D(uNoise, vW.xz * .4 + vW.y * .2).r * .6) * smoothstep(12., 30., vW.y) * .85);' : ''} }`,
    emis: `{ vec3 wd = normalize((vec4(-vViewPosition, 0.) * viewMatrix).xyz); totalEmissiveRadiance += diffuseColor.rgb * uSunC * (.1 + .9 * pow(max(dot(wd, uSun), 0.), 3.)) * .34; }`,
  }, `leaf-${sway}-${grass}-${snow}`);
}
const raw = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.u || {}) }, vertexShader: vs, fragmentShader: `${AIR}\n${fs}`, ...(o.m || {}) });
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const waterMat = (L, far) => raw(`attribute float aDep; varying float vDep; varying vec3 vP; void main(){ vDep = aDep; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
  L.lava ? `varying float vDep; varying vec3 vP; uniform float uFar, uHole; void main(){ if (vDep < -.02) discard; if (uFar > .5 && distance(vP.xz, cameraPosition.xz) < uHole) discard; vec3 d = normalize(vP - cameraPosition); float dist = length(vP - cameraPosition); vec2 p = vP.xz; vec2 wa = (texture2D(uNoise, p * .02 + uT * .004).gb - .5) * .9; float a = texture2D(uNoise, p * .06 + wa * .3 + vec2(0., uT * .006)).r, b = texture2D(uNoise, p * .21 + wa + vec2(0., uT * .011)).r; float crust = smoothstep(.42, .62, a * .6 + b * .4); vec3 hot = mix(vec3(3.4, .62, .05), vec3(5., 2.1, .4), smoothstep(.42, .2, a)); vec3 c = mix(hot, vec3(.035, .025, .022) + vec3(.5, .06, 0.) * smoothstep(.75, .5, b), crust); gl_FragColor = vec4(airMix(c, d, dist), 1.); ${END} }`
    : `varying float vDep; varying vec3 vP; uniform vec3 uDeep, uShal; uniform float uWave; void main(){ if (vDep < -.02) discard; if (uFar > .5 && distance(vP.xz, cameraPosition.xz) < uHole) discard; vec3 v = vP - cameraPosition; float dist = length(v); vec3 d = v / dist; vec2 p = vP.xz;
      vec2 g = (texture2D(uNoise, p * .05 + uT * vec2(.011, .017)).gb - .5) + (texture2D(uNoise, p * .17 - uT * vec2(.021, .012)).gb - .5) * .8 + (texture2D(uNoise, p * .55 + uT * vec2(-.03, .04)).gb - .5) * .5 * smoothstep(60., 5., dist);
      vec3 n = normalize(vec3(g.x * uWave, 1., g.y * uWave)); float f = .03 + .97 * pow(1. - max(dot(-d, n), 0.), 5.); vec3 r = reflect(d, n); r.y = abs(r.y) + .02;
      vec3 c = mix(uShal, uDeep, smoothstep(0., 3.5, vDep)); c = mix(c, skyCol(normalize(r), 0.), clamp(f, 0., .95)); c += uSunC * pow(max(dot(normalize(r), uSun), 0.), 260.) * 4.;
      float fn = texture2D(uNoise, p * .23 + g * .3).r; float edge = vDep + sin(uT * .7 + p.y * .12) * .18 * uWave; float foam = smoothstep(.55, .0, edge) * smoothstep(.38, .6, fn) ; foam += smoothstep(.16, .0, abs(fract(vDep * .45 + uT * .06) - .5)) * smoothstep(2.6, .6, vDep) * smoothstep(.5, .68, fn) * step(1., uWave); c = mix(c, uFogC * .9 + uSunC * .12, clamp(foam, 0., 1.) * ${'uFoam'});
      gl_FragColor = vec4(airMix(c, d, dist), smoothstep(-.02, .5, vDep) * .5 + .5 * smoothstep(0., 1.6, vDep) + f * .3); ${END} }`.replace('uniform float uWave;', 'uniform float uWave, uFoam, uFar, uHole;'),
  { u: L.lava ? { uFar: { value: far ? 1 : 0 } } : { uFar: { value: far ? 1 : 0 }, uDeep: { value: C(L.wet[0]) }, uShal: { value: C(L.wet[1]) }, uWave: { value: L === LOOK.coast ? 1.1 : 0.4 }, uFoam: { value: L === LOOK.coast ? 0.85 : L === LOOK.forest ? 0.35 : 0 } }, m: { transparent: !L.lava, depthWrite: !!L.lava } });

/* ---------- world ---------- */
let lift = 0, R, scene, cam, sky, sun, hemi, pm, light = false, cur = null, group = null, canvas;
const hashC = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const geoCache = {}; const once = (k, f) => geoCache[k] || (geoCache[k] = f());

const TILE = 64;
/* A square of landscape. Normals come from the height field itself, so neighbouring tiles meet without a seam. */
function patchGeo(x0, z0, w, d, nx, nz, sink) {
  const { id, len } = cur, wl = T.water(id), sx = w / nx, sz = d / nz, W = nx + 3, hs = new Float32Array(W * (nz + 3)), ds = new Float32Array(W * (nz + 3));
  for (let j = -1; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++) { const k = (j + 1) * W + i + 1; hs[k] = T.height(id, len, x0 + i * sx, z0 + j * sz); ds[k] = T.lastD; }
  const n = (nx + 1) * (nz + 1), p = new Float32Array(n * 3), no = new Float32Array(n * 3), aD = new Float32Array(n), aW = new Float32Array(n), idx = []; let wet = false;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, q = (j + 1) * W + i + 1, h = hs[q], gx = (hs[q + 1] - hs[q - 1]) / (2 * sx), gz = (hs[q + W] - hs[q - W]) / (2 * sz), l = Math.hypot(gx, 1, gz);
    p[k * 3] = x0 + i * sx; p[k * 3 + 1] = h - sink; p[k * 3 + 2] = z0 + j * sz; no[k * 3] = -gx / l; no[k * 3 + 1] = 1 / l; no[k * 3 + 2] = -gz / l; aD[k] = ds[q]; aW[k] = wl === null ? 9 : h - wl; if (wl !== null && h < wl + 0.3) wet = true;
    if (j < nz && i < nx) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
  }
  const g = new THREE.BufferGeometry(), f = (name, a, sz2) => g.setAttribute(name, new THREE.BufferAttribute(a, sz2)); f('position', p, 3); f('normal', no, 3); f('aD', aD, 1); f('aWl', aW, 1); g.setIndex(idx); g.computeBoundingSphere();
  let wg = null; if (wet) { const wp = p.slice(), dep = new Float32Array(n); for (let k = 0; k < n; k++) { wp[k * 3 + 1] = wl; dep[k] = -aW[k]; } wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aDep', new THREE.BufferAttribute(dep, 1)); wg.setIndex(idx); wg.computeBoundingSphere(); }
  return [g, wg];
}
function tiles(cx, cz, budget) {                               // keep detailed ground under and around the camera
  const R = light ? 2 : 3, ti = Math.floor(cx / TILE), tj = Math.floor(cz / TILE), n = Math.round(TILE / (light ? 2.6 : 1.6)); let made = 0;
  for (const [k, t] of cur.tiles) if (Math.abs(t.i - ti) > R + 1 || Math.abs(t.j - tj) > R + 1) { for (const m of t.m) { group.remove(m); m.geometry.dispose(); } cur.tiles.delete(k); }
  for (let r = 0; r <= R; r++) for (let i = ti - r; i <= ti + r; i++) for (let j = tj - r; j <= tj + r; j++) {
    const k = i + ',' + j; if (Math.max(Math.abs(i - ti), Math.abs(j - tj)) !== r || cur.tiles.has(k)) continue; if (made >= budget) return false;
    const [g, wg] = patchGeo(i * TILE, j * TILE, TILE, TILE, n, n, 0), m = [new THREE.Mesh(g, cur.gm)]; m[0].receiveShadow = true; if (wg) { const w = new THREE.Mesh(wg, cur.wm); w.renderOrder = 1; m.push(w); }
    group.add(...m); cur.tiles.set(k, { i, j, m }); made++;
  }
  U.uHole.value = R * TILE - 22; return true;
}
function inst(geo, mat, max, shadow) { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; group.add(m); return m; }

function plants(id) {                                         // what grows where: spacing, density, how far out, and a site test
  const q = light ? 0.45 : 1, out = [], add = (o) => out.push(o);
  const wood = (parts, bark, leaves, o) => add({ meshes: [inst(parts[0], bark, o.max, true), ...(leaves ? [inst(parts[1], leaves, o.max, true)] : [])], ...o });
  const rocks = (o) => { const gs = [1.3, 7.7].map((s) => once('b' + s, () => boulder(s))), m = groundMat(id, LOOK[id], true); gs.forEach((g, i) => add({ meshes: [inst(g, m, o.max, true)], squash: 1, ...o, seed: o.seed + i * 50 })); };
  const grass = (tex, o) => add({ meshes: [inst(once('tuft', tuft), leafMat(tex, { sway: 0.09, grass: true, tint: o.tint }), o.max, false)], ...o, p: o.p * q });
  const ok = (min, slope = 0.7, dry0 = 0.25) => (d, sl, dry) => d > min && sl < slope && dry > dry0;
  if (id === 'forest') {
    const a = once('fa', () => tree({ h: 21, r: 0.5, spread: 6.2, blobs: 9, cards: 30, size: 1.35, low: 0.5, flare: 2.6 })), b = once('fb', () => tree({ h: 11, r: 0.22, spread: 4, blobs: 8, cards: 24, size: 1, low: 0.34 }));
    const L1 = leafMat(once('l1', () => leavesTex(96, 40, 24)), { sway: 0.05 }), L2 = leafMat(once('l2', () => leavesTex(82, 46, 28)), { sway: 0.06 });
    wood(a, barkMat('#6d5a45', 'forest'), L1, { seed: 1, cell: 10, p: 0.7, rad: 125, max: 420, size: [0.75, 1.25], ok: ok(5.5) });
    wood(b, barkMat('#6f6250', 'forest'), L2, { seed: 2, cell: 7, p: 0.5, rad: 75, max: 320, size: [0.6, 1.2], ok: ok(4.2) });
    add({ meshes: [inst(once('fern', () => fern(11, 1.5, 0.23, 0.95)), leafMat(once('frond', frondTex), { sway: 0.04 }), 1500, !light)], seed: 3, cell: 1.9, p: 0.5 * q, rad: 32, max: 1500, size: [0.5, 1.25], ok: ok(1.9) });
    add({ meshes: [inst(once('palm', () => fern(9, 3.4, 0.5, 1.25)), leafMat(once('frond', frondTex), { sway: 0.06 }), 260, true)], seed: 4, cell: 6, p: 0.32, rad: 55, max: 260, size: [0.7, 1.3], ok: ok(3.6) });
    grass(once('g1', () => grassTex(88, 40, 27)), { seed: 5, cell: 0.62, p: 0.6, rad: 24, max: 7000, size: [0.25, 0.6], ok: ok(1.2) });
    rocks({ seed: 6, cell: 7, p: 0.28, rad: 70, max: 240, size: [0.3, 1.5], ok: (d, sl, dry) => d > 2.6 && dry > -0.9 });
  } else if (id === 'coast') {
    grass(once('g2', () => grassTex(66, 36, 38)), { seed: 5, cell: 0.6, p: 0.7, rad: 28, max: 9500, size: [0.35, 0.85], ok: ok(1.15, 0.6, 2.6) });
    wood(once('cb', () => tree({ h: 4.6, r: 0.15, spread: 2.6, blobs: 8, cards: 26, size: 0.62, low: 0.3 })), barkMat('#75695a', 'coast'), leafMat(once('l3', () => leavesTex(78, 26, 27)), { sway: 0.06 }), { seed: 2, cell: 8, p: 0.3, rad: 150, max: 360, size: [0.5, 1.4], ok: ok(4, 0.6, 5) });
    rocks({ seed: 6, cell: 8, p: 0.4, rad: 110, max: 320, size: [0.3, 2.1], ok: (d, sl, dry) => d > 3.2 && dry > -2 });
  } else if (id === 'canyon') {
    grass(once('g3', () => grassTex(42, 44, 48)), { seed: 5, cell: 1.0, p: 0.34, rad: 34, max: 3800, size: [0.3, 0.75], ok: ok(1.4, 0.35) });
    wood(once('cs', () => tree({ h: 2.1, r: 0.08, spread: 1.5, blobs: 8, cards: 16, size: 0.36, low: 0.2 })), barkMat('#7a6450', 'canyon'), leafMat(once('l4', () => leavesTex(68, 20, 36)), { sway: 0.03 }), { seed: 2, cell: 5.5, p: 0.34, rad: 80, max: 460, size: [0.5, 1.5], ok: ok(2.6, 0.35) });
    rocks({ seed: 6, cell: 6.5, p: 0.36, rad: 90, max: 420, size: [0.25, 2.3], ok: ok(3, 1) });
  } else if (id === 'alpine') {
    const c = once('con', conifer), n = leafMat(once('needle', needleTex), { sway: 0.025, snow: true, tint: '#ffffff' });
    wood(c, barkMat('#5c4a3c', 'alpine'), n, { seed: 1, cell: 6.5, p: 0.62, rad: 160, max: light ? 420 : 900, size: [0.45, 1.25], ok: ok(4.2, 0.75), thin: (y) => 1 - sm(16, 34, y) * 0.9 });
    grass(once('g4', () => grassTex(62, 30, 36)), { seed: 5, cell: 0.7, p: 0.5, rad: 26, max: 6000, size: [0.22, 0.5], ok: ok(1.2, 0.6), thin: (y) => 1 - sm(4, 18, y) });
    rocks({ seed: 6, cell: 7.5, p: 0.4, rad: 100, max: 460, size: [0.3, 2.2], ok: ok(2.9, 1.2) });
  } else if (id === 'marsh') {
    wood([once('bare', bare)], barkMat('#6a6560', 'marsh'), null, { seed: 1, cell: 9, p: 0.5, rad: 120, max: 300, size: [0.55, 1.2], ok: (d, sl, dry) => d > 4 && dry > -0.9 });
    grass(once('g5', () => grassTex(70, 26, 27)), { seed: 5, cell: 0.66, p: 0.62, rad: 27, max: 8500, size: [0.4, 1.15], ok: (d, sl, dry) => d > 1.2 && dry > -0.22 && dry < 1.5 });
    rocks({ seed: 6, cell: 9, p: 0.22, rad: 70, max: 160, size: [0.3, 1.1], ok: (d, sl, dry) => d > 2.8 && dry > -0.5 });
  } else {
    wood([once('bare', bare)], barkMat('#2b2524', 'volcano'), null, { seed: 1, cell: 16, p: 0.3, rad: 130, max: 120, size: [0.35, 0.8], ok: ok(4.5, 0.6, 1) });
    rocks({ seed: 6, cell: 5, p: 0.42, rad: 90, max: 800, size: [0.25, 2], ok: (d, sl, dry) => d > 2.5 && dry > 0.6 });
  }
  return out;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), PV = new THREE.Vector3(), SV = new THREE.Vector3();
function populate(cx, cz) {
  const { id, len } = cur, wl = T.water(id);
  for (const o of cur.plants) {
    let n = 0; const i0 = Math.floor((cx - o.rad) / o.cell), i1 = Math.ceil((cx + o.rad) / o.cell), j0 = Math.floor((cz - o.rad) / o.cell), j1 = Math.ceil((cz + o.rad) / o.cell);
    for (let i = i0; i <= i1 && n < o.max; i++) for (let j = j0; j <= j1 && n < o.max; j++) {
      const r = hashC(i, j, o.seed); if (r > o.p) continue;
      const x = (i + hashC(i, j, o.seed + 1)) * o.cell, z = (j + hashC(i, j, o.seed + 2)) * o.cell; if ((x - cx) ** 2 + (z - cz) ** 2 > o.rad * o.rad) continue;
      const h = T.height(id, len, x, z), d = T.lastD; if (o.thin && r > o.p * o.thin(h)) continue;
      const sl = Math.hypot(T.height(id, len, x + 0.8, z) - h, T.height(id, len, x, z + 0.8) - h) / 0.8;
      if (!o.ok(d, sl, wl === null ? 9 : h - wl)) continue;
      const k = hashC(i, j, o.seed + 3), s = o.size[0] + (o.size[1] - o.size[0]) * k * k, y = o.squash ? -s * 0.12 : -0.06 - Math.min(0.5, sl * 0.25) * (o.cell > 4 ? 1 : 0.1);
      E.set(o.squash ? k * 5 : (k - 0.5) * 0.1, r * 777, o.squash ? k * 3 : (r - 0.3) * 0.1); Q.setFromEuler(E); M4.compose(PV.set(x, h + y, z), Q, SV.set(s, s * (0.85 + k * 0.3), s)); for (const m of o.meshes) m.setMatrixAt(n, M4); n++;
    }
    for (const m of o.meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  }
  cur.popAt = [cx, cz];
}
function weather(L) {
  const [kind, hex, n0] = L.part, n = light ? n0 >> 1 : n0, p = new Float32Array(n * 3), r = new Float32Array(n), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); r[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1));
  const K = { dust: ['vec3(.25,.04,.1)', 'vec3(26.,9.,26.)', 1.1, 'sin(uT*.5+aR*40.)*.5+.5'], snow: ['vec3(.7,-1.5,.2)', 'vec3(30.,15.,30.)', 2.6, '1.'], ember: ['vec3(.5,1.1,.15)', 'vec3(30.,13.,30.)', 2.2, 'sin(uT*3.+aR*60.)*.4+.6'], fly: ['vec3(0.)', 'vec3(30.,3.6,30.)', 4.2, 'smoothstep(.35,1.,sin(uT*1.2+aR*50.))'] }[kind];
  const m = raw(`attribute float aR; uniform float uT; varying float vA; void main(){ vec3 box = ${K[1]}; vec3 q = position * box + ${K[0]} * uT * (.6 + aR * .8) + vec3(sin(uT * .6 + aR * 30.), sin(uT * .45 + aR * 70.) * .5, cos(uT * .5 + aR * 50.)) * .7; vec3 c = cameraPosition + vec3(0., ${kind === 'fly' ? '-.1' : '1.5'}, 0.); q = mod(q - c, box) - box * .5 + c; vec4 v = viewMatrix * vec4(q, 1.); vA = (${K[3]}) * smoothstep(15., 8., -v.z) * smoothstep(.4, 1.6, -v.z); gl_PointSize = min(${K[2].toFixed(1)} * (.5 + aR) * uPx / max(-v.z, .5), 60.); gl_Position = projectionMatrix * v; }`.replace('uniform float uT;', 'uniform float uT, uPx;'),
    `varying float vA; uniform vec3 uCol; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = ${kind === 'fly' ? 'pow(max(1. - d, 0.), 3.) + smoothstep(.22, .1, d)' : 'smoothstep(1., .3, d)'}; gl_FragColor = vec4(uCol * ${kind === 'ember' ? '3.' : kind === 'fly' ? '1.6' : '1.'}, a * vA * ${kind === 'dust' ? '.34' : '.85'}); ${END} }`,
    { u: { uCol: { value: C(hex) }, uPx: { value: canvas.height / 90 } }, m: { transparent: true, depthWrite: false, blending: kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending } });
  cur.part = m; const o = new THREE.Points(g, m); o.frustumCulled = false; group.add(o);
}
function drop(o) { o.traverse((x) => { if (x.isInstancedMesh) x.dispose(); else if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); scene.remove(o); }
function build(id, km) {
  if (group) drop(group); group = new THREE.Group(); scene.add(group); guests.clear();
  const L = LOOK[id], len = km * UNIT; cur = { id, len, L, popAt: [1e9, 1e9], tiles: new Map() };
  U.uSun.value.set(...L.sun).normalize(); for (const [u, k] of [['uSunC', 'sunC'], ['uFogC', 'fog'], ['uGlow', 'glow'], ['uZen', 'zen']]) U[u].value.set(L[k]);
  U.uDen.value = L.den; U.uMist.value = L.mist; U.uMistY.value = L.mistY; U.uCloud.value = L.cloud; U.uNight.value = L.night || 0;
  R.toneMappingExposure = L.exp; sun.color.set(L.sunC); sun.intensity = L.sunI; hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  const es = new THREE.Scene(), em = new THREE.Mesh(sky.geometry, sky.material); es.add(em); if (cur.env) cur.env.dispose(); const env = pm.fromScene(es, 0, 1, 2000); if (scene.userData.env) scene.userData.env.dispose(); scene.userData.env = env; scene.environment = env.texture;
  cur.gm = groundMat(id, L, false); cur.wm = L.wet || L.lava ? waterMat(L, false) : null;
  const f = T.frame(id, len), pad = 560, step = light ? 14 : 9, w = f.x1 - f.x0 + pad * 2, d = f.z1 - f.z0 + pad * 2;   // the whole country at low detail, for the distance
  const [g, wg] = patchGeo(f.x0 - pad, f.z0 - pad, w, d, Math.round(w / step), Math.round(d / step), 0.9); group.add(new THREE.Mesh(g, groundMat(id, L, false, true)));
  if (wg) { const m = new THREE.Mesh(wg, waterMat(L, true)); m.material.uniforms.uHole = U.uHole; m.renderOrder = 1; group.add(m); }
  cur.plants = plants(id); weather(L);
}

/* ---------- Pokémon: the project's own sprite files, stood on the trail unaltered ---------- */
const guests = new Map(), texs = {};
function spriteTex(url) { return texs[url] || (texs[url] = new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let b = 0, l = c.width, r = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 100) { b = y; l = Math.min(l, x); r = Math.max(r, x); } const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok({ t, foot: 1 - (b + 1) / c.height, wide: Math.max(0.2, (r - l) / c.width) }); }; im.onerror = no; im.src = url; })); }
function setGuests(list) {
  const want = new Set(list.map((g) => g.id)); for (const [k, g] of guests) if (!want.has(k)) { group.remove(g.o); guests.delete(k); }
  for (const g of list) { if (guests.has(g.id)) continue; const o = new THREE.Group(), rec = { o, stop: g.km * UNIT }; guests.set(g.id, rec); group.add(o);
    const a = T.at(cur.id, cur.len, rec.stop + 6), off = (hashC(g.km * 10 | 0, 3, 9) - 0.5) * 1.4, x = a[0] - a[4] * off, z = a[2] + a[3] * off; o.position.set(x, T.height(cur.id, cur.len, x, z), z); rec.x = x; const home = group;
    spriteTex(g.url).then(({ t, foot, wide }) => { if (home !== group || !guests.has(g.id)) return; const z = g.size || 2;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z, z), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05, color: cur.L.tint })); m.position.y = z * (0.5 - foot); m.renderOrder = 3; o.add(m); rec.m = m;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(z * wide * 1.25, z * wide * 0.7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ float d = length(v - .5) * 2.; gl_FragColor = vec4(0., 0., 0., pow(max(1. - d, 0.), 1.3) * .75); }' })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.07; sh.renderOrder = 2; o.add(sh); dirty = true; }).catch(() => {}); }
}

/* ---------- camera and loop ---------- */
let pos = 0, from = 0, goal = 0, t0 = 0, dur = 0, yaw = 0, pitch = 0, ty = 0, tp = 0, focus = 0, focusOn = false, running = false, dirty = true, last = 0, slow = 0, frames = 0, mode = 'auto', onArrive = null, onSlow = null;
const look = new THREE.Vector3();
function place(now) {
  const { id, len } = cur, c = T.at(id, len, pos), moving = now < t0 + dur, bob = moving && !reduced.matches ? Math.sin(pos * 2.1) * 0.035 : 0, idle = reduced.matches ? 0 : Math.sin(now / 2600) * 0.012;
  cam.position.set(c[0], T.height(id, len, c[0], c[2]) + 1.62 + bob - focus * 0.35 + idle, c[2]);
  const a = T.at(id, len, pos + 15), g = [...guests.values()].find((q) => Math.abs(q.stop - pos) < 2); look.set(a[0], a[1] + 1.9 + (id === 'alpine' || id === 'canyon' || id === 'volcano' ? 1.5 : 0.4), a[2]);
  if (focus > 0 && g) look.lerp(PV.set(g.x, g.o.position.y + 0.55, g.o.position.z), focus);
  cam.lookAt(look); yaw += (ty - yaw) * 0.12; pitch += (tp - pitch) * 0.12; cam.rotateOnWorldAxis(PV.set(0, 1, 0), yaw); cam.rotateX(pitch);
  for (const q of guests.values()) q.o.rotation.y = Math.atan2(cam.position.x - q.o.position.x, cam.position.z - q.o.position.z);
  sky.position.copy(cam.position); sun.target.position.copy(cam.position).add(PV.set(c[3] * 20, -2, c[4] * 20)); sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 90);
}
function frame(now) {
  if (!running) return; requestAnimationFrame(frame); if (document.hidden) { last = 0; return; }
  const dt = last ? now - last : 16; last = now; if (!reduced.matches) U.uT.value += Math.min(dt, 60) / 1000;
  if (dur) { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k); pos = from + (goal - from) * e; if (k >= 1) { dur = 0; pos = goal; if (onArrive) onArrive(); } }
  const f0 = focus; focus += ((focusOn ? 1 : 0) - focus) * (reduced.matches ? 1 : 0.07); if (Math.abs(focus - f0) < 1e-4) focus = focusOn ? 1 : 0;
  place(now); const cx = cam.position.x, cz = cam.position.z;
  if (!tiles(cx, cz, 2)) dirty = true;
  if (Math.hypot(cx - cur.popAt[0], cz - cur.popAt[1]) > 10) { populate(cx, cz); dirty = true; }
  R.shadowMap.needsUpdate = dirty || dur > 0; dirty = false; R.render(scene, cam);
  if (mode === 'auto' && !light && ++frames > 40) { slow = dt > 40 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45) { slow = 0; setLight(true); if (onSlow) onSlow(); } }
}
function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, light ? 1 : 1.75)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 64 : 50; lift ? cam.setViewOffset(w, h, 0, Math.min(lift, h * 0.55) * 0.5, w, h) : cam.clearViewOffset(); cam.updateProjectionMatrix(); if (cur && cur.part) cur.part.uniforms.uPx.value = canvas.height / 90; dirty = true; }
function setLight(v) { if (light === v) return; light = v; R.shadowMap.enabled = !v; sun.castShadow = !v; if (cur) { const { id, len } = cur, g = guestList; build(id, len / UNIT); setGuests(g); } size(); }
let guestList = [];

window.Trail = {
  start(cv) {
    canvas = cv; R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, 0.1, 2400); cam.rotation.order = 'YXZ'; U.uNoise.value = noiseTex(); pm = new THREE.PMREMGenerator(R);
    sky = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 24), raw('varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `varying vec3 vP; void main(){ gl_FragColor = vec4(skyCol(normalize(vP), 1.), 1.); ${END} }`, { m: { side: THREE.BackSide, depthWrite: false } })); sky.frustumCulled = false; scene.add(sky);
    hemi = new THREE.HemisphereLight(); sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; scene.add(hemi, sun, sun.target);
    let drag = null; canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, ty, tp]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const k = 2.4 / canvas.clientHeight; ty = Math.max(-2.2, Math.min(2.2, drag[2] + (e.clientX - drag[0]) * k)); tp = Math.max(-0.5, Math.min(0.6, drag[3] + (e.clientY - drag[1]) * k)); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
    new ResizeObserver(size).observe(canvas); size();
  },
  /* Show a map at a distance. Walks there from `fromKm` when that differs. */
  show({ map, len, km, fromKm, guests: g, focusKm }) {
    const now = performance.now(), fresh = !cur || cur.id !== map; if (fresh) { build(map, len); dur = 0; pos = goal = (fromKm ?? km) * UNIT; ty = tp = yaw = pitch = 0; }
    if (fresh) { const c = T.at(map, len * UNIT, pos); tiles(c[0], c[2], 1e9); }
    guestList = g; setGuests(g); focusOn = focusKm != null; const to = (focusKm ?? km) * UNIT;
    if (focusOn) { ty = tp = 0; }
    if (Math.abs(to - goal) > 0.01 || (fresh && Math.abs(to - pos) > 0.01)) { from = pos; goal = to; const d = Math.abs(to - pos); if (reduced.matches) { pos = to; dur = 0; } else { t0 = now; dur = Math.min(9000, 1200 + d * 38); ty = tp = 0; } }
    dirty = true; this.run(true);
  },
  run(v) { if (v && !running && cur) { running = true; last = 0; requestAnimationFrame(frame); } else if (!v) running = false; },
  quality(q) { mode = q; if (q !== 'auto') setLight(q === 'light'); frames = slow = 0; },
  /* Pixels covered at the bottom of the screen; the view slides up to stay clear of them. */
  inset(px) { if (Math.abs(px - lift) > 2) { lift = px; size(); } },
  walking: () => dur > 0, km: () => pos / UNIT,
  set onArrive(f) { onArrive = f; }, set onSlow(f) { onSlow = f; },
};
window.dispatchEvent(new Event('trail-ready'));
