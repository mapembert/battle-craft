// TERRAIN: continuous painted ground. The map file is a coarse grid, but only the rules see it; here its edges are
// warped with noise and painted per pixel, so no tiles show. Canvases have FINE pixels per map unit: draw them at half size.
'use strict';
window.TERRAIN = (() => {
  const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const DIRT = '#2b2624 #38302a #463b31 #54473a #625444 #716250'.split(' ').map(hx), MOSS = '#22291f #2c3527 #37422f #434f38 #505d42'.split(' ').map(hx);
  const ROCK = '#1b1a22 #2a2831 #3b3841 #4f4b52 #656063 #7f7975 #9a9388'.split(' ').map(hx);
  const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = h2(X, Y), b = h2(X + 1, Y), c = h2(X, Y + 1), d = h2(X + 1, Y + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const at = (R, v) => R[Math.max(0, Math.min(R.length - 1, Math.round(v)))];
  // Painted at FINE pixels per map unit. The broad shapes are smooth, so they are worked out every 2 units and blended between;
  // only the grain, pebbles and tufts are worked out for every pixel. x, y: map units; i, j: whole pixels.
  const FINE = 2, STEP = 2, CELLS = STEP * FINE;
  function broad(x, y) {
    // bend and turn the noise so none of its features line up with the axes
    const wx = x + (noise(x / 21, y / 21 + 30) - 0.5) * 34 + (noise(x / 7, y / 7 + 90) - 0.5) * 9, wy = (y + (noise(x / 21 + 60, y / 21) - 0.5) * 34 + (noise(x / 7 + 20, y / 7) - 0.5) * 9) * 1.45, p = wx * 0.8 + wy * 0.6, r = wy * 0.8 - wx * 0.6;
    return [noise(p / 90, r / 90), noise(r / 27 + 40, p / 27), noise(r / 40 + 9, p / 40 + 70), noise(x / 70 + 5, y / 50 + 5)];
  }
  function lattice(w, h, ox, oy, n, f) { // f gives n smooth numbers at a spot. Returns read(i, j, out)
    const W = Math.ceil(w / CELLS) + 2, H = Math.ceil(h / CELLS) + 2, A = new Float32Array(W * H * n);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) A.set(f(ox + i * STEP, oy + j * STEP), (j * W + i) * n);
    return (i, j, out) => { const X = i / CELLS | 0, Y = j / CELLS | 0, u = i / CELLS - X, v = j / CELLS - Y, a = (Y * W + X) * n, b = a + W * n; for (let k = 0; k < n; k++) { const t = A[a + k] + (A[a + n + k] - A[a + k]) * u, s = A[b + k] + (A[b + n + k] - A[b + k]) * u; out[k] = t + (s - t) * v; } };
  }
  // A small thing in each square of a hidden, jittered lattice: a pebble on dirt, a tuft on moss. Returns how much lighter or darker this pixel is.
  function litter(i, j, moss) {
    const S = 13, a = Math.floor(i / S), b = Math.floor(j / S), k = h2(a + 700, b); if (k > (moss ? 0.5 : 0.26)) return 0;
    const x = i - a * S - 3 - Math.floor(h2(a, b + 300) * 7), y = j - b * S - 3 - Math.floor(h2(a + 90, b + 40) * 7);
    if (moss) return x === 0 && y >= -2 && y <= 1 ? 1.7 - y * 0.3 : (x === -2 && (y === 0 || y === -1)) || (x === 2 && y === 0) || (x === -1 && y === 1) || (x === 1 && y === 1) ? 1.2 : y === 2 && Math.abs(x) < 3 ? -1.2 : 0;
    const big = k < 0.07 ? 2 : 1; if (Math.abs(x) <= big && y >= -big && y <= 0 && Math.abs(x) - y < big * 2) return y === -big || (x === -big && y < 0) ? 2.3 : 1; return (y === 1 && x >= -big && x <= big + 1) || (y === 0 && x === big + 1) ? -1.6 : 0;
  }
  function strip(w, h, ox = 0, oy = 0) { // open ground, w x h map units: draw it at that size
    const W = w * FINE, H = h * FINE, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), img = g.createImageData(W, H), D = img.data, read = lattice(W, H, ox, oy, 4, broad), q = [0, 0, 0, 0], I = ox * FINE, J = oy * FINE;
    for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
      read(i, j, q); const x = ox + i / FINE, y = oy + j / FINE, [big, mid, line, dry] = q, d = BAYER[(j & 3) * 4 + (i & 3)], grain = noise(x / 5, y / 3.5), spot = h2((i + I) >> 1, j + J), v = mid * 2.6 + grain * 1.5 + big + d * 0.6 - 0.4, moss = big * 0.65 + mid * 0.45 + d * 0.12 > 0.62, bit = litter(i + I, j + J, moss); let c;
      if (moss) c = at(MOSS, v - 0.3 + bit + (spot > 0.98 ? 1.2 : spot < 0.02 ? -0.8 : 0));
      else { const k = Math.abs(line - 0.5), wide = (dry - 0.56) * 0.07; c = at(DIRT, v + bit + (dry > 0.56 ? (k < wide ? -1.9 : k < wide * 1.7 && line > 0.5 ? 0.9 : 0) : 0) + (spot > 0.992 ? 1.3 : spot < 0.01 ? -1 : 0)); } // short dry cracks with a lit edge, only in places
      D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
    }
    g.putImageData(img, 0, 0); return cv;
  }
  function map(grid, T) { // a whole map, with raised rock wherever ground units can't walk
    const w = grid.w * T * FINE, h = grid.h * T * FINE, cv = strip(grid.w * T, grid.h * T), g = cv.getContext('2d'), img = g.getImageData(0, 0, w, h), D = img.data, FACE = 13 * FINE, SHADE = 3 * FINE, SIDE = 9 * FINE;
    const wall = (X, Y) => { const t = grid.at(X, Y); return !t || !t.walk ? 1 : 0; }, high = new Uint8Array(w * h), bend = lattice(w, h, 0, 0, 2, (x, y) => [noise(x / 13, y / 13), noise(x / 13 + 50, y / 13)]), q2 = [0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      bend(x, y, q2); const fx = x / FINE / T - 0.5 + (q2[0] - 0.5) * 1.1, fy = y / FINE / T - 0.5 + (q2[1] - 0.5) * 1.1, X = Math.floor(fx), Y = Math.floor(fy), u = fx - X, v = fy - Y;
      const m = (wall(X, Y) * (1 - u) + wall(X + 1, Y) * u) * (1 - v) + (wall(X, Y + 1) * (1 - u) + wall(X + 1, Y + 1) * u) * v; high[y * w + x] = m > 0.5 ? 1 : 0;
    }
    const put = (o, c) => { D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; }, up = new Uint16Array(w); // up: pixels down from the rock edge above, in this column
    for (let y = 0; y < h; y++) { let side = 999; for (let x = 0; x < w; x++) {
      const q = y * w + x, o = q * 4, d = BAYER[(y & 3) * 4 + (x & 3)] * 0.6, a = x / FINE, b = y / FINE;
      if (high[q]) {
        up[x] = 0; side = 0; const lip = y + 1 < h && !high[q + w], edge = y + 3 < h && !high[q + 3 * w], seam = Math.abs(noise(a / 17 + 30, b / 11 + 8) - 0.5);
        put(o, at(ROCK, 2.4 + noise(a / 19, b / 12) * 2 + noise(a / 4, b / 3) + d + (lip ? 1.9 : edge ? 0.8 : 0) + (x && !high[q - 1] ? 1 : 0) + (seam < 0.012 ? -1.7 : seam < 0.03 ? 0.5 : 0) + litter(x, y, false) * 0.7)); continue;
      }
      const k = y ? (up[x] = up[x] === 65535 || (y === 1 && !high[x]) ? 65535 : up[x] + 1) : (up[x] = 65535); side++;
      if (k <= FACE) { const col = noise(a / 3, b / 14) - 0.5, ledge = (k + Math.round(noise(a / 9, 3) * 8)) % 9; put(o, at(ROCK, 2.6 - k / FINE * 0.13 + col * 3.4 + d + (ledge === 0 ? -1.1 : ledge === 1 ? 0.7 : 0) + (Math.abs(noise(a / 2.2 + 80, b / 20) - 0.5) < 0.03 ? -1.2 : 0))); } // broken ledges and upright cracks
      else if (side <= SIDE || k <= FACE + SHADE) put(o, [D[o] * 0.6, D[o + 1] * 0.6, D[o + 2] * 0.7]);
    } }
    g.putImageData(img, 0, 0); return cv;
  }
  return { strip, map };
})();
