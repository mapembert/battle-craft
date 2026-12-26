// The bald eagle in the corner of the front page, in full flight: seen from below, coming towards the left front. Drawn by code.
// The body, wings and tail are feathers placed in 3D (x forward, y to its right, z up) and projected, a picture for each moment of the wing beat; the head is painted flat on top.
// EAGLE.draw(g, x, y, t, since): x, y is the top left corner in map units, t the time in seconds, since: seconds since the hawk in the music began to scream. Then it opens its beak and glimmers.
'use strict';
window.EAGLE = (() => {
  const W = 350, H = 250, BEATS = 28, LONG = 1.7, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v) => Math.max(0, Math.min(1, v)), rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return p.map((v, i) => Math.round(v + (q[i] - v) * clamp(k))); };
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const YAW = 0.8, PITCH = 0.44, FAR = 340, SIZE = 1.08, CX = 158, CY = 158, sy = Math.sin(YAW), cy = Math.cos(YAW), sp = Math.sin(PITCH), cp = Math.cos(PITCH); // it flies towards us and to the left; we look up at it
  const view = ([f, r, u]) => { const x = -sy * f - cy * r, d = -cy * f + sy * r, k = SIZE * FAR / (FAR + u * sp + d * cp); return [CX + x * k, CY - (u * cp - d * sp) * k, k]; };

  function sheet(w, h) { // a picture made of pixels
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
    const dot = (x, y, col) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; D[i] = col[0]; D[i + 1] = col[1]; D[i + 2] = col[2]; D[i + 3] = 255; };
    const fill = (l, col) => { const y0 = Math.max(0, Math.floor(Math.min(...l.map((q) => q[1])))), y1 = Math.min(h - 1, Math.ceil(Math.max(...l.map((q) => q[1])))); for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y + 0.5) !== (l[j][1] > y + 0.5)) xs.push((l[j][0] - l[i][0]) * (y + 0.5 - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - 0.5); x < xs[i + 1] - 0.5 || x === Math.ceil(xs[i] - 0.5); x++) dot(x, y, typeof col === 'function' ? col(x, y) : col); } };
    const line = (a, b, col, wide = 1) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; for (let p = 0; p < wide; p++) for (let q = 0; q < wide; q++) dot(x + p - wide / 2 + 0.5, y + q - wide / 2 + 0.5, col); } };
    const done = (edge) => { if (edge) { const full = (x, y) => x >= 0 && y >= 0 && x < w && y < h && D[(y * w + x) * 4 + 3] === 255 && !out.has(y * w + x), out = new Set(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1))) { out.add(y * w + x); dot(x, y, edge); } } g.putImageData(im, 0, 0); return c; };
    return { dot, fill, line, done };
  }

  // ---------- body, wings and tail ----------
  const SHAPE = [[0, 0.55], [0.3, 1], [0.78, 1], [0.93, 0.68], [1, 0]];
  const FINGER = [[0, 0.55], [0.25, 1], [0.5, 1], [0.62, 0.62], [0.9, 0.5], [1, 0]]; // the long ones at the wing tip are narrow at the end, with gaps between them
  function feather(s, at, dir, flat, len, wide, light, dark, k, SHAPE_ = SHAPE) { // at: its root; dir: where it points; flat: across it
    const D = unit(dir), A = unit(flat), ring = (l, w) => [...SHAPE_.map(([q, p]) => [q * l, p * w]), ...SHAPE_.slice(0, -1).reverse().map(([q, p]) => [q * l, -p * w])].map(([q, p]) => view(add(add(at, D, q), A, p)));
    s.fill(ring(len, wide / 2), mix(light, dark, k + 0.55)); s.fill(ring(len * 0.95, wide / 2 - 1.1), mix(light, dark, k)); s.line(view(add(at, D, len * 0.15)), view(add(at, D, len * 0.9)), mix(light, dark, k + 0.28));
  }
  function wing(s, side, beat) { // side: 1 its right wing (left in the picture, further off), -1 its left
    const inner = side > 0 ? 0.13 * Math.sin(beat) : 0.3 + 0.17 * Math.sin(beat), outer = inner * 0.7 + 0.02 + (side > 0 ? 0.17 : 0.26) * Math.sin(beat - 0.95), root = [13, 8 * side, 4], arm = [side > 0 ? 0.42 : 0.12, Math.cos(inner) * side, Math.sin(inner)], hand = [side > 0 ? 0.12 : -0.12, Math.cos(outer) * side, Math.sin(outer)], wrist = add(root, arm, 60), tip = add(wrist, hand, 28), back = [-1, 0.06 * side, -0.24], lit = side < 0 ? 0 : 0.14; // the far wing is a little darker
    const primary = (n) => { for (let i = 0; i < n; i++) { const q = i / (n - 1), a = 0.12 + q * 1.36, d = add(add(back.map((v) => v * Math.cos(a)), hand, Math.sin(a)), [0, 0, 1], q * 0.16); feather(s, add(wrist, hand, q * 28), d, cross(cross(hand, back), d), 50 + 20 * Math.sin(q * 2.3), 9.4 - q * 1.6, '#7a604e', '#140d0d', 0.34 + lit + (i % 2) * 0.1, q > 0.25 ? FINGER : SHAPE); } };
    primary(9); for (let i = 0; i < 14; i++) { const q = 1 - i / 13; feather(s, add(root, arm, q * 60), back, arm, 38 + q * 11, 8, '#7a604e', '#140d0d', 0.34 + lit + (i % 2) * 0.1); } // the long feathers
    for (const [len, wide, n, light, k] of [[28, 7, 15, '#62473a', 0.3], [19, 6.4, 16, '#6e4e3c', 0.26], [11, 5.6, 18, '#82603f', 0.22]]) { for (let i = 0; i < 7; i++) { const q = 1 - i / 6, a = q * 1.0, d = add(back.map((v) => v * Math.cos(a)), hand, Math.sin(a)); feather(s, add(wrist, hand, q * 24), d, cross(cross(hand, back), d), len * 0.95, wide, light, '#1c1210', k + lit + rnd(i, len) * 0.14); } for (let i = 0; i < n; i++) { const q = 1 - i / (n - 1); feather(s, add(root, arm, q * 60), back, arm, len, wide, light, '#1c1210', k + lit + rnd(i, len + 5) * 0.16); } } // rows of shorter ones over them
    const rim = mix('#a87c58', '#1c1210', 0.1 + lit); s.line(view(add(root, [3, 0, 0])), view(add(wrist, [3, 0, 0])), rim, 3); s.line(view(add(wrist, [3, 0, 0])), view(add(tip, [1, 0, 0])), rim, 2);
  }
  function foot(s, side) { // tucked away under the tail
    const G = rgb('#ffc02a'), Q = rgb('#b87012'), K = rgb('#14121c'), heel = [-21, side * 5, -11], ball = [-34, side * 5.5, -9]; for (let i = 0; i < 5; i++) feather(s, [-14 - i * 1.4, side * (7 - (i % 3) * 2), -10], [-1, 0, -0.08], [0, 1, 0], 13, 6.5, '#694a38', '#140d0d', 0.2 + (i % 2) * 0.14);
    s.line(view(heel), view(ball), Q, 4); s.line(view(add(heel, [0, 0, 1])), view(add(ball, [0, 0, 1])), G, 2); for (const y of [-3, 0, 3]) { const k = add(ball, [-5, y, -3]), e = add(ball, [-3, y * 1.2, -7]), c = add(e, [4, 0, -2]); s.line(view(ball), view(k), Q, 3); s.line(view(k), view(e), G, 2); s.line(view(e), view(c), K, 1); }
  }
  function bird(beat) {
    const s = sheet(W, H); for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) { const a = (i - 4) * 0.15; feather(s, [-34, (i - 4) * 1.6, 1], [-Math.cos(a), Math.sin(a), -0.04], [Math.sin(a), Math.cos(a), 0], 46 - Math.abs(i - 4), 9, '#ffffff', '#5f7398', 0.1 + (i % 2) * 0.1 + Math.max(0, 4 - i) * 0.03); } // the white tail, spread
    wing(s, 1, beat); wing(s, -1, beat);
    for (let r = 0; r < 14; r++) { const x = -36 + r * 4.9, fat = 12.5 * Math.sqrt(Math.max(0.05, 1 - ((x + 2) / 42) ** 2)); for (let i = 0; i < 9; i++) { const a = -1.45 + (i + (r % 2) / 2) * 0.34, y = Math.sin(a) * fat, z = -Math.cos(a) * fat; if (Math.abs(a) > 1.6) continue; feather(s, [x, y, z], [-1, 0, 0.06], [0, Math.cos(a), Math.sin(a)], 12, 6.4, '#694a38', '#140d0d', 0.12 + Math.abs(a - 0.35) * 0.2 + rnd(i, r) * 0.14); } } // the belly, from the tail forward
    foot(s, 1); foot(s, -1); return s.done(rgb('#0a0b14'));
  }

  // ---------- the head: long and low, stretched out in front ----------
  const HEAD = [[13, 10], [17, 6], [23, 3], [31, 3], [40, 6], [50, 9], [60, 13], [64, 22], [60, 33], [50, 33], [40, 30], [30, 26], [21, 22], [14, 19]], UPPER = [[16, 8], [10, 8], [5, 11], [2, 16], [2, 22], [5, 19], [10, 18], [18, 18]], SHUT = [[18, 18], [8, 18], [7, 20], [10, 22], [19, 21]], OPEN = [[19, 19], [12, 23], [7, 28], [10, 30], [17, 27], [22, 22]], MOUTH = [[18, 17], [8, 18], [9, 25], [15, 24], [20, 20]];
  const inside = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
  function head(open) {
    const s = sheet(78, 48), T = (l) => l.map(([x, y]) => [x + 1, y + 2]), fill = (l, col) => s.fill(T(l), typeof col === 'function' ? (x, y) => col(x - 1, y - 2) : col), p = (x, y, c) => s.dot(x + 1, y + 2, rgb(c));
    const tuft = (x, y, a, len, wide, k) => { const u = Math.cos(a), v = Math.sin(a), P = (l, w) => [...SHAPE.map(([q, m]) => [q * l, m * w]), ...SHAPE.slice(0, -1).reverse().map(([q, m]) => [q * l, -m * w])].map(([q, m]) => [x + u * q - v * m, y + v * q + u * m]); fill(P(len, wide), mix('#ffffff', '#6f83a8', k + 0.36)); fill(P(len * 0.88, wide - 0.9), mix('#ffffff', '#6f83a8', k)); };
    fill(HEAD, rgb('#dfe6f0')); const l = []; for (let r = 0; r < 11; r++) for (let i = 0; i < 9; i++) { const x = 22 + i * 5 + (r % 2) * 2.5, y = 4 + r * 3; if (inside(HEAD, x, y)) l.push([x, y]); } l.sort((a, b) => b[0] - a[0]); // feathers lie back along the neck, the nearest to the face on top
    for (const [x, y] of l) tuft(x, y, 0.3 + (y - 14) * 0.012, 7 + clamp((x - 22) / 40) * 5, 2 + clamp((x - 22) / 40) * 0.9, clamp((y - 12) / 24) * 0.42 + rnd(x, y) * 0.1);
    if (open) { fill(MOUTH, rgb('#4a0f18')); s.line([18, 22], [12, 26], rgb('#e0687a'), 2); } fill(open ? OPEN : SHUT, (x, y) => mix('#ffb21e', '#8a4a10', (y - (open ? 21 : 17)) / 8 + 0.1)); fill(UPPER, (x, y) => mix('#ffe27a', '#d07a12', (y - 8) / 12)); for (let x = 6; x < 13; x++) p(x, 10 + (x < 8 ? 1 : 0), '#fff6cc'); p(12, 12, '#6a3408'); for (let x = 9; x < 20; x++) p(x, 18, '#a05a10');
    for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) < 5) p(22 + x, 12 + y, '#54627e'); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) p(22 + x, 12 + y, y < 0 ? '#ffb000' : '#ffe04a'); p(22, 12, '#0a0b14'); p(21, 12, '#0a0b14'); for (let x = 17; x < 28; x++) { p(x, 9 + Math.round((x - 17) * 0.12), '#ffffff'); p(x, 10 + Math.round((x - 17) * 0.12), '#3a4560'); } // the eye under its angry brow
    return s.done(rgb('#0a0b14'));
  }

  // ---------- on the page ----------
  const poses = [], heads = []; let shine = null, all = null; const STARS = [[40, 52, 0.1, 10], [66, 60, 0.3, 8], [212, 40, 0.45, 13], [22, 118, 0.6, 9], [168, 150, 0.8, 11], [140, 92, 1.0, 9]];
  function draw(g, x, y, t, since = 1e9) {
    if (!heads.length) { heads.push(head(false), head(true)); for (const f of [(c) => { all = c; }, (c) => { shine = c; }]) { const c = document.createElement('canvas'); c.width = W; c.height = H; f(c); } }
    const on = since >= 0 && since < LONG, k = on ? since / LONG : 0, alpha = g.globalAlpha, beat = calm ? 0.5 : t * 3, want = ((Math.floor(beat / (Math.PI * 2) * BEATS) % BEATS) + BEATS) % BEATS; if (!poses[want]) poses[want] = bird(want / BEATS * Math.PI * 2); // each picture is made the first time it is needed
    const rise = calm ? 0 : -Math.cos(want / BEATS * Math.PI * 2) * 2, lunge = on && !calm ? Math.sin(k * Math.PI) * 5 : 0; x = Math.round((x - lunge) * 2) / 2; y = Math.round((y + rise + lunge * 0.4) * 2) / 2; const n = view([31, 0, 1]);
    const a = all.getContext('2d'); a.clearRect(0, 0, W, H); a.drawImage(poses[want], 0, 0); a.drawImage(heads[on && since < 1.45 ? 1 : 0], Math.round(n[0] - 54), Math.round(n[1] - 21));
    if (on) { const X = x + W / 4, Y = y + H / 4, r = g.createRadialGradient(X, Y, 6, X, Y, 66); r.addColorStop(0, `rgba(255,214,120,${0.5 * Math.sin(k * Math.PI)})`); r.addColorStop(1, 'rgba(255,214,120,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = r; g.fillRect(X - 66, Y - 66, 132, 132); g.globalCompositeOperation = 'source-over'; } // a golden glow
    g.drawImage(all, x, y, W / 2, H / 2); if (!on) return;
    const s = shine.getContext('2d'), at = -40 + k * (W + H + 80); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, W, H); s.drawImage(all, 0, 0); s.globalCompositeOperation = 'source-in'; const b = s.createLinearGradient(0, 0, (W + H) / 2, (W + H) / 2), p = (v) => clamp(v / (W + H)); b.addColorStop(p(at - 46), 'rgba(255,255,255,0)'); b.addColorStop(p(at - 14), 'rgba(255,240,190,0.5)'); b.addColorStop(p(at), 'rgba(255,255,255,0.95)'); b.addColorStop(p(at + 10), 'rgba(255,240,190,0.45)'); b.addColorStop(p(at + 32), 'rgba(255,255,255,0)'); s.fillStyle = b; s.fillRect(0, 0, W, H); g.drawImage(shine, x, y, W / 2, H / 2); // a band of light runs over it
    for (const [u, v, from, r] of STARS) { const q = (since - from) / 0.55; if (q < 0 || q > 1) continue; const m = Math.round(r * Math.sin(q * Math.PI)), X = x + u / 2, Y = y + v / 2; g.fillStyle = '#ffffff'; for (let i = -m; i <= m; i++) { g.globalAlpha = alpha * (1 - Math.abs(i) / (m + 1)); g.fillRect(X + i / 2, Y, 0.5, 0.5); g.fillRect(X, Y + i / 2, 0.5, 0.5); if (Math.abs(i) < m / 2.5) { g.fillRect(X + i / 2, Y + i / 2, 0.5, 0.5); g.fillRect(X + i / 2, Y - i / 2, 0.5, 0.5); } } } g.globalAlpha = alpha; // stars
  }
  return { draw, w: W / 2, h: H / 2 };
})();
