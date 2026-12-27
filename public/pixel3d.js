// P3D: a tiny software renderer that turns simple solid shapes into pixel-art sprites (dimetric view, one ray per pixel).
// Shapes are convex solids (half-spaces) and ellipsoids. World units are pixels: x runs right-down, y left-down, z up.
// A shape can be clipped at a height or drawn as bare girders, which is how construction stages are made.
'use strict';
window.P3D = (() => {
  const FINE = 2; // sprite pixels per unit: canvases showing sprites need this many pixels per map pixel
  const K = 1.22, DZ = 1 / K;                     // screen: sx = x - y, sy = (x + y) / 2 - K z; the view ray is (1, 1, DZ)
  const L = [-0.34, 0.53, 0.777];                 // towards the light: tops brightest, left faces lit, right faces dark, shadows fall right
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const ramp = (s) => s.split(' ').map(hex);
  // seven steps each, dark to light, shifting cool in the shade and warm in the light
  const RAMPS = {
    hull: ramp('#1a1f2e #2b3446 #435064 #617083 #8593a0 #adb8bb #d9ddd2'),
    dark: ramp('#10131d #1a1f2c #272e3d #38414f #4e5863 #6b757c #929a9a'),
    conc: ramp('#24242a #38373b #4d4b4c #65615d #7f7a71 #9b9586 #bab39f'),
    rust: ramp('#22141a #3b2022 #5a3029 #7d4630 #a0623c #c18450 #dfae74'),
    haz: ramp('#2e2016 #573a18 #85591a #b57d1f #dba22c #f3c64a #ffe68c'),
    gird: ramp('#2c1718 #50261d #7d3b20 #a85526 #cd7434 #e89a50 #ffc983'),
    cop: ramp('#13242a #1d3b3e #2b5753 #3f7768 #5f997f #8bbb99 #c0dcb8'),
    white: ramp('#2a3040 #4a5468 #717d90 #98a4b0 #bcc6ca #dbe1dd #f8f8ee'),
    soil: ramp('#1c1614 #2c221c #3f3126 #554332 #6d573f #86704f #a08a66'),
    // living and once living things (creatures.js)
    flesh: ramp('#1e1220 #37203a #55344f #774d60 #9b6c70 #c09482 #e6c9a6'), hide: ramp('#100d18 #1e1829 #30273d #473a52 #64526a #897485 #b8a4a4'), membrane: ramp('#1e1020 #381a38 #54284e #743c5e #96546c #b8747e #d69c98'), rot: ramp('#141b19 #27342d #405243 #60755c #869a74 #aebc90 #d9dfb8'), pale: ramp('#1c1d26 #353845 #565b66 #7b8286 #a1a9a2 #c5cbbd #e6e8d6'), gore: ramp('#240a10 #43121a #681c22 #8e2e2c #b24a3c #d2765c #ecab8c'), bone: ramp('#2c241e #524536 #7d6c50 #a8966e #ccbd90 #e6ddb6 #fbf6dc'),
    shirt: ramp('#1c1a18 #35302a #544b3e #766a55 #988a6e #b8ab8c #d6ccb0'), jeans: ramp('#10141f #1b2333 #2a364b #3c4c64 #54667e #728398 #98a6b4'), gown: ramp('#232029 #403b48 #635d6b #89838e #afaab0 #d0ccce #ebe8e4'), hair: ramp('#0e0c10 #1a171b #282327 #393135 #4c4145 #62555a #7a6b70'), skin: ramp('#2a1a18 #4e2f28 #7a4a3a #a56c50 #c98f6a #e4b48c #f8dcb8'),
    leaf: ramp('#0f1f18 #1a3522 #2a522a #437532 #6a9a3c #9cc252 #d6e88a'), vine: ramp('#141f16 #233820 #38552a #547536 #779648 #a2b868 #d2dc9c'), bark: ramp('#1a1312 #30221c #4a3528 #684c36 #886848 #aa8a62 #ceb48a'), moss: ramp('#1a2014 #2e3a20 #485a2c #66793a #87994c #aebb6c #d8dc9c'), thorn: ramp('#2a1a1c #50302c #80503c #ae7a50 #d4a872 #eed0a0 #fff0d0'), petal: ramp('#2a0f24 #521a40 #84285c #b84078 #e06a94 #f6a0b4 #ffd8d8'), stem: ramp('#28241f #4a4236 #746852 #a09070 #c6b792 #e2d6b6 #f8f0d8'), cap: ramp('#160e2a #2b1c4e #472f78 #6a4a9e #9270c0 #ba9cdc #e6d2f4'),
    ash: ramp('#120b10 #22161c #38262c #523a3e #725454 #967670 #c4a698'), smoke: ramp('#17131c #28222e #3e3644 #5a505e #7a6e7a #a0949a #ccc2c0'), ember: ramp('#260b10 #481414 #742018 #a2341c #cc5626 #ec883c #ffc67c'), oil: ramp('#07070d #0b0b13 #12121d #1a1a29 #252539 #3a3a5c #8f94c4'), tar: ramp('#07070d #0f1019 #191a29 #28283f #43426a #7f82b0 #dce8f8'),
    ink: ramp('#050507 #08080b #0b0b0f #0f0f14 #14141a #1c1c24 #2c2c36'), lady: ramp('#26080e #4e0f16 #82181c #b62a22 #dc4a2e #f47e4c #ffc49a'), wax: ramp('#2e1d10 #5a3a16 #8a5e20 #b88830 #dcb050 #f2d080 #fff0bc'), silk: ramp('#2a2832 #4c4a58 #74727e #9c9aa0 #c4c1be #e2dfd4 #faf8ec'), mud: ramp('#1e1416 #38241f #583a2a #7a5438 #9c724c #bc9468 #dcbc90'), paper: ramp('#29231f #4a4037 #6e6152 #928370 #b4a58e #d2c5ac #eee4cc'),
    shell: ramp('#0b1820 #12303a #1a4e54 #25736c #3f9c84 #78c4a0 #c8ecca'), chitin: ramp('#0e0c14 #1a1722 #2a2532 #3e3744 #575060 #7b7484 #aaa4ae'), amber: ramp('#24110e #46200f #743814 #a4581c #cc8028 #ebb04c #ffe09a'), mantis: ramp('#13220f #244016 #3c621e #5e882a #88ac40 #b8d066 #e6f0a6'), wing: ramp('#37424c #55656f #788b92 #9db0b2 #c0d0cc #dde8e0 #f6fbf2'),
  };
  const GLOW = { gA: ['#c8661a', '#ffb43c', '#fff0a8'], gC: ['#1c7fb0', '#4fdcff', '#d8ffff'], gG: ['#2a8a34', '#74f05a', '#e4ffc0'], gR: ['#a01c28', '#ff4a3c', '#ffc8a0'], gV: ['#6a2cc0', '#b478ff', '#f0dcff'] };
  for (const k in GLOW) GLOW[k] = GLOW[k].map(hex);
  function teamRamp(c) {
    const [r, g, b] = hex(c), mix = (t, k) => [r + (t[0] - r) * k, g + (t[1] - g) * k, b + (t[2] - b) * k].map(Math.round);
    const D = [14, 12, 34], W = [255, 250, 225];
    return [mix(D, 0.82), mix(D, 0.64), mix(D, 0.44), mix(D, 0.24), mix(D, 0.06), mix(W, 0.28), mix(W, 0.6)];
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const mod = (a, n) => ((a % n) + n) % n;

  // ---------- shapes ----------
  class Model {
    constructor() { this.prims = []; this.lights = []; this.smokes = []; }
    // m: "material" or "material:texture"; o: { yaw, pitch } in degrees. The shape stands on its local z = 0 at (x, y, z).
    _add(m, x, y, z, planes, R, cz, top, o, extra) {
      const [mat, tex] = m.split(':'), a = (o.yaw || 0) * Math.PI / 180, p = (o.pitch || 0) * Math.PI / 180;
      const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p);
      const rot = (n) => { const u = n[0] * cp + n[2] * sp, w = -n[0] * sp + n[2] * cp; return [u * ca - n[1] * sa, u * sa + n[1] * ca, w]; };
      const out = planes.map(([nx, ny, nz, d, smooth]) => { const n = rot([nx, ny, nz]); return { n, d: d + n[0] * x + n[1] * y + n[2] * z, a: n[0] + n[1] + n[2] * DZ, l: n[0] * L[0] + n[1] * L[1] + n[2] * L[2], smooth }; });
      const c = rot([0, 0, cz]);
      this.prims.push({ mat, tex, planes: out, c: [x + c[0], y + c[1], z + c[2]], R, T: [x, y, z], ca, sa, cp, sp, key: [m, x, y, z, R, cz, top, o.yaw, o.pitch, o.key].join(), top: z + (p ? R + c[2] : top), ...extra });
      return this;
    }
    // box w (x) by d (y) by h; ix / iy: how far each side leans in by the top
    box(m, x, y, z, w, d, h, o = {}) {
      const ix = o.ix ?? o.in ?? 0, iy = o.iy ?? o.in ?? 0, lx = Math.hypot(h, ix), ly = Math.hypot(h, iy), P = [];
      for (const s of [1, -1]) { P.push([s * h / lx, 0, ix / lx, w / 2 * h / lx], [0, s * h / ly, iy / ly, d / 2 * h / ly]); }
      P.push([0, 0, 1, h], [0, 0, -1, 0]);
      return this._add(m, x, y, z, P, Math.hypot(w, d, h) / 2, h / 2, h, o);
    }
    // n-sided drum, radius r at the bottom and o.top at the top
    cyl(m, x, y, z, r, h, o = {}) {
      const n = o.n || 16, r1 = o.top ?? r, l = Math.hypot(h, r - r1), P = [];
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI * 2; P.push([Math.cos(t) * h / l, Math.sin(t) * h / l, (r - r1) / l, r * h / l, n > 8]); }
      P.push([0, 0, 1, h], [0, 0, -1, 0]);
      const q = Math.max(r, r1) / Math.cos(Math.PI / n); return this._add(m, x, y, z, P, Math.hypot(q, h / 2), h / 2, h, { ...o, key: [r, r1, n].join('/') });
    }
    // half ellipsoid (o.full: the whole ball, z is then its centre)
    dome(m, x, y, z, r, h = r, o = {}) { return this._add(m, x, y, z, o.full ? [] : [[0, 0, -1, 0]], Math.max(r, h), 0, h, { key: o.full, yaw: o.yaw }, { ell: [r, h] }); }
    down() { this.prims[this.prims.length - 1].inside = true; return this; } // the last shape stands in the hole
    light(x, y, z, c, every = 1.6) { this.lights.push({ x, y, z, c, every }); return this; }
    smoke(x, y, z, c = 0) { this.smokes.push({ x, y, z, c }); return this; }
    height() { return this.prims.reduce((a, p) => Math.max(a, p.top), 0); }
    // take a shape from another model, clipped to a height band; wire: girders only
    take(p, lo, hi, wire) {
      const planes = p.planes.slice(), pl = (s, d) => planes.push({ n: [0, 0, s], d, a: s * DZ, l: s * L[2], cut: true });
      if (hi < p.top) pl(1, hi); if (lo > 0) pl(-1, -lo);
      this.prims.push({ ...p, planes, wire }); return this;
    }
  }

  // The stretch of the ray O + s D inside a shape: sets hi / lo and which plane (-1 = ellipsoid) each end lies on.
  const H = { hi: 0, lo: 0, hp: null, lp: null };
  function span(p, ox, oy, oz, dx, dy, dz, light) {
    let hi = 1e9, lo = -1e9, hp = null, lp = null;
    if (p.ell) {
      const [r, h] = p.ell, k = r / h, X = ox - p.T[0], Y = oy - p.T[1], Z = (oz - p.T[2]) * k, dzz = dz * k;
      const A = dx * dx + dy * dy + dzz * dzz, B = X * dx + Y * dy + Z * dzz, C = X * X + Y * Y + Z * Z - r * r, q = B * B - A * C;
      if (q <= 0) return false; const s = Math.sqrt(q); hi = (-B + s) / A; lo = (-B - s) / A;
    }
    for (const pl of p.planes) {
      const a = light ? pl.l : pl.a, c = pl.d - pl.n[0] * ox - pl.n[1] * oy - pl.n[2] * oz;
      if (a > 1e-7) { const s = c / a; if (s < hi) { hi = s; hp = pl; } } else if (a < -1e-7) { const s = c / a; if (s > lo) { lo = s; lp = pl; } } else if (c < 0) return false;
      if (hi <= lo) return false;
    }
    H.hi = hi; H.lo = lo; H.hp = hp; H.lp = lp; return true;
  }
  function shadowed(prims, x, y, z, self) {
    for (const p of prims) {
      if (p.inside && p !== self) continue; // things down the shaft throw no shadow on the ground
      if (p.wire && p !== self && ((x + y | 0) & 1)) continue; // girders throw a thin, broken shadow
      const cx = p.c[0] - x, cy = p.c[1] - y, cz = p.c[2] - z, t = cx * L[0] + cy * L[1] + cz * L[2];
      if (t < -p.R || cx * cx + cy * cy + cz * cz - t * t > p.R * p.R) continue;
      if (p.wire && p === self) continue;
      if (span(p, x, y, z, L[0], L[1], L[2], true) && H.hi > 0.25 && H.lo > -0.2) return true;
    }
    return false;
  }
  // To draw quickly, shapes are sorted into squares: by where they are on screen, and by where the light sees them.
  // Each point then only tests the shapes in its own square, in their original order.
  const SQ = 4, NONE = [], E1 = [0.53, 0.34, 0].map((v) => v / Math.hypot(0.53, 0.34)), LN = Math.hypot(...L), E2 = [E1[1] * L[2], -E1[0] * L[2], E1[0] * L[1] - E1[1] * L[0]].map((v) => v / LN);
  function squares(list) { // list: [shape, x, y, radius]. Returns (x, y) => shapes near there
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [, x, y, r] of list) { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); }
    const w = Math.max(1, Math.ceil((x1 - x0) / SQ) + 1), h = Math.max(1, Math.ceil((y1 - y0) / SQ) + 1), g = new Array(w * h);
    for (const [p, x, y, r] of list) for (let j = Math.floor((y - r - y0) / SQ); j <= (y + r - y0) / SQ; j++) for (let i = Math.floor((x - r - x0) / SQ); i <= (x + r - x0) / SQ; i++) (g[j * w + i] || (g[j * w + i] = [])).push(p);
    return (x, y) => { const i = Math.floor((x - x0) / SQ), j = Math.floor((y - y0) / SQ); return i < 0 || j < 0 || i >= w || j >= h ? NONE : g[j * w + i] || NONE; };
  }
  const local = (p, x, y, z) => { const X = x - p.T[0], Y = y - p.T[1], Z = z - p.T[2], u = X * p.ca + Y * p.sa, v = -X * p.sa + Y * p.ca; return [u * p.cp - Z * p.sp, v, u * p.sp + Z * p.cp]; };
  let LW = 1; // width of a drawn line: one pixel, which is half a unit in double detail
  function girder(p, pl, x, y, z) { // is this point of the surface a beam?
    const [u, v, w] = local(p, x, y, z);
    if (pl && pl.cut) return false;
    const flat = pl && !p.sp && Math.abs(pl.n[2]) > 0.7; // tops and floors get a grid of beams, walls get bands
    if (flat ? mod(u, 5) < 1 || mod(v, 5) < 1 : mod(w, 6) < 1) return true;
    if (p.ell || (pl && pl.smooth)) return mod(Math.atan2(v, u) / Math.PI * 6, 1) < 0.14;
    for (const q of p.planes) if (q !== pl && q.d - q.n[0] * x - q.n[1] * y - q.n[2] * z < 0.75) return true;
    return !flat && mod(Math.abs(pl.n[0]) > 0.6 ? v : u, 6) < 0.9;
  }
  // a ladybug's dots, painted on: [towards the head, to either side, up], each as a direction from the middle of the shell. The seam only shows on a closed back (the big one)
  const DOTS = [[0.62, 0.5], [0.05, 0.42], [-0.55, 0.36], [0.3, 0.84], [-0.3, 0.8], [-0.82, 0.5]].map(([a, b]) => [a, b, Math.sqrt(Math.max(0, 1 - a * a - b * b))]);
  function texture(p, pl, x, y, z, nz) { // returns a brightness offset, or a string: another ramp to use
    const [u, v, w] = local(p, x, y, z), side = p.ell || !pl || Math.abs(nz) < 0.7;
    const s = p.ell || (pl && pl.smooth) ? Math.atan2(v, u) * 8 : pl && Math.abs(pl.n[0] * p.ca + pl.n[1] * p.sa) > 0.6 ? v : u;
    if (p.tex === 'mott') { const a = Math.sin(u * 1.5) * Math.sin(v * 1.35 + 1) + Math.sin(w * 1.25 + u * 0.4); return a > 0.85 ? -1.1 : a < -1.1 ? 0.55 : 0; } // blotchy skin
    if (p.tex === 'dots') { const [r, h] = p.ell, a = u / r, b = Math.abs(v) / r, c = w / h; return DOTS.some((q) => q[0] * a + q[1] * b + q[2] * c > 0.98) || (r > 4 && Math.abs(v) < 0.24) ? 'ink' : 0; }
    if (LW < 1) switch (p.tex) { // double detail: thin seams with a bright edge, rivets, finer slats and lights
      case 'panel': { const a = side ? mod(w, 5) : mod(u, 6), b = side ? mod(s + (Math.floor(w / 5) & 1) * 3, 7) : mod(v, 6); if (a < LW || b < LW) return -1.1; if (a < 2 * LW || b < 2 * LW) return 0.45; return a >= 1.5 && a < 2 && b >= 1.5 && b < 2 ? 1.3 : 0; }
      case 'grill': return mod(side ? w : u, 1.5) < 0.6 ? -1.6 : 0.4;
      case 'rib': if (side) { const a = mod(s, 2.5); return a < 0.6 ? -1.3 : a < 1.1 ? 0.7 : 0.1; } return 0.2;
      case 'rack': { if (!side || mod(w, 4) < 0.5 || w < 0.5) return 0.4; if (mod(s, 5) < 0.5) return 0; const r = mod(w, 4), k = hash(Math.floor(s), Math.floor(w * 0.5), p.T[0] | 0); return mod(r, 1.5) < 0.6 && mod(s, 1) < 0.55 && k > 0.45 ? (k > 0.93 ? 'gA' : k > 0.75 ? 'gG' : 'gC') : 'dark'; }
    }
    switch (p.tex) {
      case 'panel': return (side ? mod(w, 5) < 1 || mod(s + (Math.floor(w / 5) & 1) * 3, 7) < 1 : mod(u, 6) < 1 || mod(v, 6) < 1) ? -0.9 : 0;
      case 'grill': return side ? (mod(w, 2) < 1 ? -1.4 : 0.3) : mod(u, 2) < 1 ? -1.4 : 0.3;
      case 'rib': return side && mod(s, 3) < 1 ? -1.1 : 0.2;
      case 'haz': return mod(Math.floor(side ? s + w : u + v), 4) < 2 ? 'dark' : 0;
      case 'rack': { // server racks: dark bays with rows of status lights
        if (!side || mod(w, 4) < 1 || w < 1) return 0; const k = hash(Math.floor(s / 2), Math.floor(w / 4), p.T[0] | 0);
        return mod(w, 4) >= 2 && mod(w, 4) < 3 && mod(s, 2) < 1.1 && k > 0.35 ? (k > 0.9 ? 'gA' : k > 0.7 ? 'gG' : 'gC') : 'dark'; }
      default: return 0;
    }
  }

  // A model can have one round shaft: hole = { x, y, r, z (height of its mouth), depth, lining (0-1: how much of the wall is concrete) }.
  // Where a view ray passes the mouth, returns how far down the ray meets the wall or floor, and its look; otherwise null.
  function shaft(o, ox, oy) {
    const s0 = o.z * K, X = ox + s0 - o.x, Y = oy + s0 - o.y; if (X * X + Y * Y > o.r * o.r) return null;
    const B = X + Y, C = X * X + Y * Y - o.r * o.r, w = (-B - Math.sqrt(B * B - 2 * C)) / 2, f = -o.depth * K, s = Math.max(w, f), d = -s * DZ, u = X + s, v = Y + s;
    if (w <= f) return { s: s0 + s, R: RAMPS.soil, v: 3 - o.depth * 0.36 + (hash(Math.floor(u), Math.floor(v), 3) - 0.5) * 1.4 };
    const lined = d > o.depth * (1 - o.lining), a = Math.atan2(v, u) * o.r, lit = (-u * 0.5 + v * -0.85) / o.r; // the far wall catches the light
    const bands = lined ? (mod(d, 5) < 1 ? -1.3 : mod(a, 6) < 1 ? -0.7 : 0.3) : (Math.floor(d / 3 + Math.sin(a * 0.5) * 0.6) & 1 ? -0.6 : 0.4) + (hash(Math.floor(a), Math.floor(d), 9) - 0.5) * 1.8;
    return { s: s0 + s, R: lined ? RAMPS.conc : RAMPS.soil, v: (d < 1 ? 5 : 3.3) + lit * 0.8 - d * 0.42 + bands * 0.8 }; // a bright lip, then quickly into the dark
  }

  // ---------- drawing ----------
  // Returns { cv, ox, oy }: draw the canvas at (x - ox, y - oy), at 1 / FINE of its size, to stand the model's ground centre on (x, y).
  function render(model, color, opt = {}) { // opt.shadow false: no shadow on the ground (for a turret drawn over its body); opt.air: it flies; opt.detail: pixels per unit
    const ground = opt.shadow !== false, D2 = opt.detail || FINE;
    const hole = model.hole, prims = model.prims, team = teamRamp(color); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of prims) {
      p.sx = p.c[0] - p.c[1]; p.sy = (p.c[0] + p.c[1]) / 2 - K * p.c[2]; p.sr = p.R * 1.42;
      const sh = Math.min(46, p.c[2] + p.R); // how far its shadow reaches to the right
      x0 = Math.min(x0, p.sx - p.sr); x1 = Math.max(x1, p.sx + p.sr + sh * 1.1); y0 = Math.min(y0, p.sy - p.sr); y1 = Math.max(y1, p.sy + p.sr);
      if (opt.air && ground) for (const z of [Math.max(0, p.c[2] - p.R), p.c[2] + p.R]) { // a flyer's shadow lands away from its body
        const gx = p.c[0] - L[0] / L[2] * z, gy = p.c[1] - L[1] / L[2] * z; x0 = Math.min(x0, gx - gy - p.sr); x1 = Math.max(x1, gx - gy + p.sr); y0 = Math.min(y0, (gx + gy) / 2 - p.sr); y1 = Math.max(y1, (gx + gy) / 2 + p.sr);
      }
    }
    x0 = Math.floor(x0) - 2; y0 = Math.floor(y0) - 2; const W = (Math.ceil(x1) + 3 - x0) * D2, Hh = (Math.ceil(y1) + 3 - y0) * D2, N = W * Hh;
    const seen = squares(prims.map((p) => [p, p.sx, p.sy, p.sr])), lightAt = squares(prims.map((p) => [p, p.c[0] * E1[0] + p.c[1] * E1[1], p.c[0] * E2[0] + p.c[1] * E2[1] + p.c[2] * E2[2], p.R + 0.4])); // 0.4: L is not quite of length 1
    const dark = (x, y, z, self) => shadowed(lightAt(x * E1[0] + y * E1[1], x * E2[0] + y * E2[1] + z * E2[2]), x, y, z, self); prims.forEach((p, i) => { p.i = i; }); LW = 1 / D2;
    let cx0 = W, cy0 = Hh, cx1 = 0, cy1 = 0; // what was really drawn, to trim the sprite
    const lvl = new Float32Array(N), dep = new Float32Array(N).fill(-1e9), id = new Int16Array(N).fill(-1), ups = new Uint8Array(N), rmp = new Array(N), sh = new Uint8Array(N);
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      const sx = (i + 0.5) / D2 + x0, sy = (j + 0.5) / D2 + y0, ox = sy + sx / 2, oy = sy - sx / 2, q = j * W + i;
      let best = -1e9, bp = null, bpl = null; const pit = hole ? shaft(hole, ox, oy) : null;
      for (const p of seen(sx, sy)) {
        const ex = sx - p.sx, ey = sy - p.sy; if (ex * ex + ey * ey > p.sr * p.sr) continue;
        if (!span(p, ox, oy, 0, 1, 1, DZ, false)) continue;
        let s = H.hi, pl = H.hp;
        if (p.wire && !girder(p, pl, ox + s, oy + s, s * DZ)) { s = H.lo; pl = H.lp; if (!girder(p, pl, ox + s, oy + s, s * DZ)) continue; }
        const z = s * DZ; if (hole && (p.inside ? !pit && z < hole.z : pit && z <= hole.z + 0.05)) continue; // the mouth cuts through slabs and pads
        if (s > best + 1e-4 && (z > -0.01 || (pit && p.inside && s > pit.s))) { best = s; bp = p; bpl = pl; }
      }
      if (!bp && pit) { id[q] = -2; dep[q] = pit.s; rmp[q] = pit.R; lvl[q] = pit.v; continue; }
      if (!bp) { if (ground && dark(ox, oy, 0, null)) sh[q] = 1; continue; }
      const x = ox + best, y = oy + best, z = best * DZ; let n;
      if (bpl) n = bpl.n; else { const [r, h] = bp.ell, a = (x - bp.T[0]) / (r * r), b = (y - bp.T[1]) / (r * r), c = (z - bp.T[2]) / (h * h), l = Math.hypot(a, b, c); n = [a / l, b / l, c / l]; }
      dep[q] = best; id[q] = bp.i; ups[q] = n[2] > 0.8 ? 1 : 0;
      let R = bp.mat === 'team' ? team : RAMPS[bp.mat], v = 0;
      if (bp.wire) R = RAMPS.gird; else if (bpl && bpl.cut) { R = RAMPS.dark; v = mod(x, 5) < 1 || mod(y, 5) < 1 ? 2 : -1.5; if (v > 0) R = RAMPS.gird; } else if (bp.tex) {
        const t = texture(bp, bpl, x, y, z, n[2]); if (typeof t === 'string') R = RAMPS[t] || GLOW[t]; else v = t;
      }
      R = R || GLOW[bp.mat];
      if (R.length === 3) { rmp[q] = R; lvl[q] = n[2] > 0.8 ? 2 : 1; continue; }
      const nl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], lit = nl > 0.02 && !dark(x + n[0] * 0.3, y + n[1] * 0.3, z + n[2] * 0.3, bp) ? nl : 0;
      v += 1.15 + 0.5 * Math.max(0, n[2]) + 0.45 * Math.max(0, n[0]) + 4.1 * lit;
      v += (hash(Math.floor(x / 2), Math.floor(y / 2), Math.floor(z / 2)) - 0.5) * (D2 > 1 ? 0.25 : 0.7); // grime
      if (z < 3 && n[2] < 0.5) v -= 0.5;
      rmp[q] = R; lvl[q] = v;
    }
    const D = new Uint8ClampedArray(N * 4), mark = (i, j) => { if (i < cx0) cx0 = i; if (i > cx1) cx1 = i; if (j < cy0) cy0 = j; if (j > cy1) cy1 = j; };
    const solid = (q) => id[q] >= 0 && !prims[id[q]].wire;
    for (let j = 1; j < Hh - 1; j++) for (let i = 1; i < W - 1; i++) {
      const q = j * W + i, o = q * 4;
      if (id[q] === -1) {
        if (solid(q - 1) || solid(q + 1) || solid(q - W) || solid(q + W) || (D2 > 1 && i > 1 && j > 1 && i < W - 2 && j < Hh - 2 && (solid(q - 2) || solid(q + 2) || solid(q - 2 * W) || solid(q + 2 * W) || solid(q - W - 1) || solid(q - W + 1) || solid(q + W - 1) || solid(q + W + 1)))) { D[o] = 9; D[o + 1] = 10; D[o + 2] = 18; D[o + 3] = 215; mark(i, j); } // outline
        else if (sh[q]) { D[o] = 8; D[o + 1] = 8; D[o + 2] = 22; D[o + 3] = 105; mark(i, j); }
        continue;
      }
      let v = lvl[q]; const R = rmp[q];
      if (R.length === 7) {
        const near = Math.max(dep[q - 1], dep[q + 1], dep[q - W], dep[q + W]) - dep[q];
        if (near > 3.5) v -= 1; // something stands in front: a dark contact line
        else if (ups[q] && !ups[q + W] && id[q + W] >= 0 && dep[q + W] > dep[q] - 3) v += 1.1; // a worn, bright top edge
        v += BAYER[(j & 3) * 4 + (i & 3)] * (D2 > 1 ? 0.35 : 0.55);
      }
      const c = id[q] === -2 && v < -0.2 ? [7, 6, 13] : R[Math.max(0, Math.min(R.length - 1, Math.round(v)))];
      D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; mark(i, j);
    }
    if (cx1 < cx0) cx0 = cx1 = cy0 = cy1 = 0; const w = cx1 - cx0 + 1, h = cy1 - cy0 + 1, data = new Uint8ClampedArray(w * h * 4), at = { w, h, ox: -x0 - cx0 / D2, oy: -y0 - cy0 / D2 }; for (let j = 0; j < h; j++) data.set(D.subarray(((j + cy0) * W + cx0) * 4, ((j + cy0) * W + cx0 + w) * 4), j * w * 4);
    if (typeof document === 'undefined') return { ...at, data }; // on a background thread: just the pixels
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h); img.data.set(data); g.putImageData(img, 0, 0); return { ...at, cv };
  }
  // a copy of a shape, moved, and optionally in another material
  const shift = (p, x, y, z, mat = p.mat) => ({ ...p, mat, T: [p.T[0] + x, p.T[1] + y, p.T[2] + z], c: [p.c[0] + x, p.c[1] + y, p.c[2] + z], top: p.top + z, planes: p.planes.map((q) => ({ ...q, d: q.d + q.n[0] * x + q.n[1] * y + q.n[2] * z })) });
  // a boxy shape broken into four pieces, showing torn insides
  function quarter(p) {
    const U = [p.ca, p.sa, 0], V = [-p.sa, p.ca, 0], out = [];
    for (const i of [1, -1]) for (const j of [1, -1]) {
      const cut = (A, k) => { const n = [A[0] * k, A[1] * k, 0]; return { n, d: n[0] * p.c[0] + n[1] * p.c[1], a: n[0] + n[1], l: n[0] * L[0] + n[1] * L[1], cut: true }; }, m = p.R * 0.4;
      out.push({ ...p, planes: [...p.planes, cut(U, i), cut(V, j)], c: [p.c[0] - (U[0] * i + V[0] * j) * m, p.c[1] - (U[1] * i + V[1] * j) * m, p.c[2]], R: p.R * 0.85 });
    }
    return out;
  }
  const project = (x, y, z) => [x - y, (x + y) / 2 - K * z];
  return { FINE, Model, render, shift, quarter, project, GLOW, hash };
})();
