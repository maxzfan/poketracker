/* Landscape shape, shared by the 3D world and the drawn map. Distances are in metres of scene space; 60 per trail km.
   Each map is a full 2D landscape. The trail winds through it in long zigzags, so the same country is seen from many sides. */
const TERRAIN = (() => {
  const UNIT = 60;
  const P = new Uint8Array(512); { let s = 1337; const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = (s >>> 8) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
  const GX = [], GY = []; for (let i = 0; i < 16; i++) { const a = (i + 0.5) * Math.PI / 8; GX.push(Math.cos(a)); GY.push(Math.sin(a)); /* never axis-aligned: that leaves creases along the grid */ }
  function noise(x, y, per = 256) {                          // gradient noise, roughly -0.7..0.7; tiles every `per`
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, w = (n) => ((n % per) + per) % per & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (ix, iy, dx, dy) => { const k = P[P[w(ix)] + w(iy)] & 15; return GX[k] * dx + GY[k] * dy; };
    const a = g(xi, yi, xf, yf), b = g(xi + 1, yi, xf - 1, yf), c = g(xi, yi + 1, xf, yf - 1), d = g(xi + 1, yi + 1, xf - 1, yf - 1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  }
  function fbm(x, y, o = 4) { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += noise(x + i * 19.1, y - i * 7.7) * a; n += a; a *= 0.5; x *= 2; y *= 2; } return s / n; }
  function ridge(x, y, o = 5) { let s = 0, a = 1, n = 0, w = 1; for (let i = 0; i < o; i++) { let r = 1 - Math.abs(noise(x + i * 13.3, y + i * 5.1)) * 2; r = Math.max(0, r); r *= r; s += r * a * w; w = Math.min(1, r * 1.4); n += a; a *= 0.5; x *= 2.05; y *= 2.05; } return s / n; }
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  /* ---------- the trail: a long zigzag with hairpins, laid across a 2D landscape ---------- */
  const HW = 190, GAP = 120, PRE = 40, POST = 70, CELL = 32;
  const SEED = { forest: 11, coast: 23, canyon: 37, alpine: 41, marsh: 53, volcano: 67 }, WATER = { forest: 0, coast: 0, marsh: 0, volcano: 0 };
  const paths = {};
  function path(id, len) {
    const key = id + len; if (paths[key]) return paths[key];
    const sd = SEED[id], j = (a, b) => Math.max(-1, Math.min(1, noise(a * 0.73 + sd, b * 0.61 + sd * 1.7) * 2.4)), rows = Math.ceil(len / 400) + 2, c = [];
    for (let r = 0; r < rows; r++) { const dir = r % 2 ? -1 : 1, ext = HW * (0.8 + 0.2 * j(r, 3)); for (let k = 0; k < 5; k++) c.push([dir * (k / 2 - 1) * ext + j(r * 5 + k, 1) * 16, r * GAP + j(r * 5 + k, 2) * (k === 0 || k === 4 ? 16 : 38)]); }
    c.unshift([c[0][0] - 80, c[0][1] - 6]); c.push(c[c.length - 1]);
    const dx = [], dz = [], cum = [0];
    for (let i = 1; i < c.length - 2; i++) for (let t = 0; t < 24; t++) { const u = t / 24, u2 = u * u, u3 = u2 * u, f = (n) => 0.5 * (2 * c[i][n] + (c[i + 1][n] - c[i - 1][n]) * u + (2 * c[i - 1][n] - 5 * c[i][n] + 4 * c[i + 1][n] - c[i + 2][n]) * u2 + (3 * c[i][n] - c[i - 1][n] - 3 * c[i + 1][n] + c[i + 2][n]) * u3); dx.push(f(0)); dz.push(f(1)); }
    for (let i = 1; i < dx.length; i++) cum.push(cum[i - 1] + Math.hypot(dx[i] - dx[i - 1], dz[i] - dz[i - 1]));
    const N = len + PRE + POST + 1, X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N); let k = 0;
    for (let i = 0; i < N; i++) { const s = Math.min(i, cum[cum.length - 1] - 0.01); while (cum[k + 1] < s) k++; const t = (s - cum[k]) / (cum[k + 1] - cum[k] || 1); X[i] = dx[k] + (dx[k + 1] - dx[k]) * t; Z[i] = dz[k] + (dz[k + 1] - dz[k]) * t; }
    const p = paths[key] = { id, len, N, X, Z, Y, grid: new Map(), box: [1e9, 1e9, -1e9, -1e9] };
    for (let i = 0; i < N; i++) { p.box[0] = Math.min(p.box[0], X[i]); p.box[1] = Math.min(p.box[1], Z[i]); p.box[2] = Math.max(p.box[2], X[i]); p.box[3] = Math.max(p.box[3], Z[i]); if (i % 4 === 0) { const g = Math.floor(X[i] / CELL) * 4096 + Math.floor(Z[i] / CELL); p.grid.has(g) ? p.grid.get(g).push(i) : p.grid.set(g, [i]); } }
    const raw = new Float32Array(N), wl = WATER[id]; for (let i = 0; i < N; i++) raw[i] = lo(p, X[i], Z[i]);
    for (let i = 0; i < N; i++) { let s = 0, n = 0; for (let q = Math.max(0, i - 14); q <= Math.min(N - 1, i + 14); q += 2) { s += raw[q]; n++; } Y[i] = wl === undefined ? s / n : Math.max(wl + 0.7, s / n); }
    return p;
  }
  function near(p, x, z) {                                   // distance to the trail (99 when far) and the trail's height there
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); let best = 1e9, bi = -1;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = p.grid.get((cx + a) * 4096 + cz + b); if (l) for (const i of l) { const d = (p.X[i] - x) ** 2 + (p.Z[i] - z) ** 2; if (d < best) { best = d; bi = i; } } }
    if (bi < 0) return [99, 0];
    for (let i = Math.max(0, bi - 3); i <= Math.min(p.N - 1, bi + 3); i++) { const d = (p.X[i] - x) ** 2 + (p.Z[i] - z) ** 2; if (d < best) { best = d; bi = i; } }
    const j = bi > 0 && (bi === p.N - 1 || (p.X[bi - 1] - x) ** 2 + (p.Z[bi - 1] - z) ** 2 < (p.X[bi + 1] - x) ** 2 + (p.Z[bi + 1] - z) ** 2) ? bi - 1 : bi + 1;   // slide along the segment so the cut is smooth
    const ex = p.X[j] - p.X[bi], ez = p.Z[j] - p.Z[bi], t = Math.max(0, Math.min(1, ((x - p.X[bi]) * ex + (z - p.Z[bi]) * ez) / (ex * ex + ez * ez || 1)));
    return [Math.min(99, Math.hypot(x - p.X[bi] - ex * t, z - p.Z[bi] - ez * t)), p.Y[bi] + (p.Y[j] - p.Y[bi]) * t];
  }
  function at(id, len, s) {                                  // point on the trail at distance s: [x, y, z, dirX, dirZ]
    const p = path(id, len), f = Math.max(0, Math.min(p.N - 1.001, s + PRE)), i = Math.floor(f), t = f - i, dx = p.X[i + 1] - p.X[i], dz = p.Z[i + 1] - p.Z[i], l = Math.hypot(dx, dz) || 1;
    return [p.X[i] + dx * t, p.Y[i] + (p.Y[i + 1] - p.Y[i]) * t, p.Z[i] + dz * t, dx / l, dz / l];
  }
  const outside = (p, x, z) => Math.hypot(Math.max(p.box[0] - x, 0, x - p.box[2]), Math.max(p.box[1] - z, 0, z - p.box[3]));
  const shore = (z) => HW + 24 + fbm(z / 60, 3.3, 3) * 22;
  function lo(p, x, z) {                                     // the broad lie of the land, before the trail is cut into it
    const id = p.id, o = p.box[0] > 1e8 ? 0 : outside(p, x, z), B = sm(30, 280, o);
    if (id === 'forest') { const n = Math.abs(fbm(x / 120 + 9, z / 120, 2)); return mix(-1.4, 2.6 + (fbm(x / 70, z / 70, 3) + 0.5) * 7, sm(0.012, 0.06, n)) + B * (10 + ridge(x / 170, z / 170, 4) * 80); }
    if (id === 'coast') { const e = shore(z) - x, land = 3 + sm(0, 300, e) * 30 * (0.7 + fbm(x / 90, z / 90, 3)) + fbm(x / 45, z / 45, 3) * 4 + B * sm(0, 60, e) * ridge(x / 200, z / 200, 4) * 50; let h = mix(mix(-7, 1.2, sm(-46, 3, e)), land, sm(5, 36, e)); const st = noise(x / 23 + 4, z / 23); return h + sm(0.36, 0.5, st) * sm(22, 40, -e) * (1 - sm(120, 170, -e)) * (16 + 14 * noise(x / 50, z / 50)); }
    if (id === 'canyon') return fbm(x / 60, z / 60, 3) * 2.5;
    if (id === 'alpine') return z * 0.055 + fbm(x / 85, z / 85, 4) * 11 + B * (ridge(x / 330 + 3, z / 330, 6) * 230 + 30) + sm(p.box[3] - 60, p.box[3] + 420, z) * 90;
    if (id === 'marsh') return 0.55 + fbm(x / 16, z / 16, 4) * 3.4 + B * (10 + fbm(x / 90, z / 90, 3) * 26);
    const n = Math.abs(fbm(x / 100 + 4, z / 100, 2)), cx = x, cz = z - p.box[3] - 360, r = Math.hypot(cx, cz) * (1 + 0.1 * fbm(Math.atan2(cz, cx) * 3, 2, 3));
    return mix(-1.4, 2.4 + Math.abs(fbm(x / 45, z / 45, 3)) * 12, sm(0.012, 0.07, n)) + B * ridge(x / 140, z / 140, 5) * 70 + 270 * Math.exp(-r / 150) * sm(0, 50, r) + (r < 50 ? 170 * (1 - sm(0, 50, r)) : 0);
  }
  let lastD = 99;
  function height(id, len, x, z) {
    const p = path(id, len), [d, py] = near(p, x, z), small = fbm(x / 9, z / 9, 3); lastD = d;
    let h = lo(p, x, z) + small * (id === 'volcano' ? 2.2 : id === 'marsh' ? 0.3 : 1.6);
    if (id === 'canyon') { const open = sm(15, 62, d + fbm(x / 30, z / 30, 3) * 24), raw = (sm(-0.12, 0.3, fbm(x / 95 + 5, z / 95, 3)) * 50 + sm(30, 280, outside(p, x, z)) * 30) * open, k = raw / 8.5, f = k - Math.floor(k); h += (Math.floor(k) + sm(0.5, 0.95, f)) * 8.5; }
    return d < 5.5 ? mix(py + small * 0.1, h, sm(1.3, 5.5, d)) : h;
  }
  const water = (id) => (id in WATER ? WATER[id] : null);

  /* The drawn map: hillshade, contours and water from the very same landscape, with north-south laid left to right. */
  const INK = { forest: [[38, 58, 34], [142, 158, 96]], coast: [[92, 104, 70], [196, 186, 142]], canyon: [[128, 66, 40], [226, 164, 108]], alpine: [[74, 92, 88], [240, 244, 248]], marsh: [[38, 52, 50], [120, 138, 116]], volcano: [[34, 30, 32], [134, 108, 98]] };
  const WET = { forest: [62, 104, 98], coast: [44, 104, 122], marsh: [50, 88, 104], volcano: [255, 112, 36] };
  function frame(id, len) { const b = path(id, len).box, m = 55; return { z0: b[1] - m, z1: b[3] + m, x0: b[0] - m, x1: b[2] + m + (id === 'coast' ? 40 : 0) }; }
  const aspect = (id, len) => { const f = frame(id, len); return (f.x1 - f.x0) / (f.z1 - f.z0); };
  function chart(id, len, W) {
    const f = frame(id, len), H = Math.round(W * aspect(id, len)), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), im = g.createImageData(W, H), px = (f.z1 - f.z0) / W, hs = new Float32Array((W + 1) * (H + 1)), wl = water(id);
    let lo2 = 1e9, hi = -1e9;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) { const h = height(id, len, f.x0 + j * px, f.z0 + i * px); hs[j * (W + 1) + i] = h; if (h < lo2) lo2 = h; if (h > hi) hi = h; }
    if (wl !== null) lo2 = Math.max(lo2, wl); const gap = Math.max(2, Math.round((hi - lo2) / 11)), [A, B] = INK[id];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * (W + 1) + i, h = hs[k], dx = (hs[k + 1] - h) / px, dy = (hs[k + W + 1] - h) / px, wet = wl !== null && h < wl;
      const sh = Math.max(0.35, Math.min(1.5, (0.75 + dx * 0.55 + dy * 0.55) / Math.sqrt(1 + (dx * dx + dy * dy) * 0.5) + 0.2)), t = Math.pow(Math.max(0, (h - lo2) / (hi - lo2)), 0.6);
      let c;
      if (wet) { const deep = Math.min(1, (wl - h) / 6); c = WET[id].map((v) => v * (id === 'volcano' ? 1 : 1.15 - deep * 0.45)); }
      else { c = A.map((v, n) => mix(v, B[n], t) * sh); if (Math.floor(h / gap) !== Math.floor(hs[k + 1] / gap) || Math.floor(h / gap) !== Math.floor(hs[k + W + 1] / gap)) c = c.map((v) => v * 0.8); }
      const o = (j * W + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return cv;
  }
  function onChart(id, len, km) { const f = frame(id, len), q = at(id, len, km * UNIT); return [((q[2] - f.z0) / (f.z1 - f.z0)) * 100, ((q[0] - f.x0) / (f.x1 - f.x0)) * 100]; }
  return { UNIT, noise, fbm, ridge, sm, path, at, height, water, chart, onChart, aspect, frame, get lastD() { return lastD; } };
})();
window.TERRAIN = TERRAIN;
