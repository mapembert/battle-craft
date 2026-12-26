// Eye candy on top of effects.js: light and shadow, damage numbers, white flashes, robots breaking into their own pixels, weather, screen cracks and an old-TV filter.
// All of it is only for looks, and the player can switch it off (CANDY.switches, kept in bc_look). Places are in map units, like in effects.js.
// A map's mood is in its JSON: air (dust, embers, rain, or none), dark (0 to 1) and tint (the colour of the shadows).
'use strict';
window.CANDY = (() => {
  const R = Math.random, H = P3D.hash, half = (v) => Math.round(v * 2) / 2, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const on = { light: true, numbers: true, air: true, tv: false }; try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('bc_look')) || {})) if (k in on) on[k] = !!v; } catch (e) {}
  const canvas = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: !!read }); return [c, g]; };

  // ---------- breaking into pixels ----------
  const SIDE = 160, kept = new Map(); let desk = null;
  function pixels(key, draw, most) { // draw(g) draws something with its feet at 0, 0. Returns `most` of its pixels, as [x, y, colour]
    if (kept.has(key)) return kept.get(key); if (!desk) desk = canvas(SIDE * 2, SIDE * 2, true); const g = desk[1]; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SIDE * 2, SIDE * 2); g.setTransform(2, 0, 0, 2, SIDE, SIDE * 1.5); g.imageSmoothingEnabled = false; draw(g);
    const d = g.getImageData(0, 0, SIDE * 2, SIDE * 2).data, l = []; for (let y = 0; y < SIDE * 2; y += 2) for (let x = 0; x < SIDE * 2; x += 2) { const i = (y * SIDE * 2 + x) * 4; if (d[i + 3] > 200) l.push([(x - SIDE) / 2, (y - SIDE * 1.5) / 2, `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`]); }
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const out = l.slice(0, most); if (kept.size > 200) kept.clear(); if (out.length) kept.set(key, out); return out;
  }
  const robot = (id, color) => pixels('r' + id + color, (g) => UNITS.draw(g, { id, face: 45, aim: 45, t: 0 }, color, 0, 0), Math.round(14 + UNITS.def[id].r * 3.5)), building = (id, tier, color) => pixels('b' + id + tier + color, (g) => BLD.draw(g, { id, from: tier - 1, to: tier, p: 1 }, color, 0, 0, 0), 190);

  // ---------- being hit: a white flash and a number ----------
  const last = new Map(), white = new Map(), owed = new Map(); let pops = [];
  const pop = (text, x, y, z, c, big) => { if (on.numbers && pops.length < 70) pops.push({ text, x: x + (R() - 0.5) * 6, y, z: z + 6, c, big, t: 0, vx: (R() - 0.5) * 14 }); };
  function hit(id, hp, full, x, y, z, foe, now) { // called every frame for whatever is in sight, with its health in percent
    const was = last.get(id); last.set(id, hp); if (was == null || was === hp) { const o = owed.get(id); if (o && now - o.t > 320) settle(id, o, x, y, z); return; }
    if (hp < was && !calm && now - (white.get(id) || 0) > 200) white.set(id, now); const o = owed.get(id) || { n: 0, t: now, foe }; o.n += (was - hp) / 100 * full; o.x = x; o.y = y; o.z = z; owed.set(id, o); if (now - o.t > 320) settle(id, o, x, y, z);
  }
  function settle(id, o, x, y, z) { owed.delete(id); const n = Math.round(Math.abs(o.n)); if (n) pop((o.n < 0 ? '+' : '') + n, x, y, z, o.n < 0 ? '#74f05a' : !o.foe ? '#ff8a7a' : n >= 40 ? '#ffd23f' : '#ffffff', n >= 40); } // a few hits together make one number
  function gone(id, full, x, y, z, foe) { const o = owed.get(id), n = Math.round((last.get(id) || 0) / 100 * full + (o ? Math.max(0, o.n) : 0)); owed.delete(id); last.delete(id); white.delete(id); if (n) pop(String(n), x, y, z, foe ? '#ffd23f' : '#ff8a7a', true); }
  let ghost = null; const lit = (id, now) => now - (white.get(id) || -1e9) < 65;
  function flash(g, x, y, draw) { // the same picture again, all white
    if (!ghost) ghost = canvas(256, 256); const q = ghost[1], X = half(x), Y = half(y); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, 256, 256); q.setTransform(2, 0, 0, 2, 128, 176); q.imageSmoothingEnabled = false; draw(q); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(255,255,255,0.85)'; q.fillRect(0, 0, 256, 256); g.drawImage(ghost[0], X - 64, Y - 88, 128, 128);
  }
  const GLYPH = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000' };
  function text(g, s, x, y, c, k) { const w = s.length * 4 * k; for (const [dx, dy, col] of [[0.5, 0.5, '#0a0b14'], [-0.5, 0, '#0a0b14'], [0.5, -0.5, '#0a0b14'], [0, 0, c]]) { g.fillStyle = col; [...s].forEach((ch, n) => { const b = GLYPH[ch]; if (b) for (let i = 0; i < 15; i++) if (b[i] === '1') g.fillRect(half(x - w / 2 + (n * 4 + i % 3) * k + dx), half(y + Math.floor(i / 3) * k + dy), k, k); }); } }
  function numbers(g, ox, oy, dt) { let n = 0; for (const p of pops) { p.t += dt; if (p.t > 0.8) continue; p.x += p.vx * dt; const up = 26 * (1 - (1 - Math.min(1, p.t / 0.6)) ** 2); g.globalAlpha = Math.min(1, (0.8 - p.t) * 4); text(g, p.text, ox + p.x, oy + p.y - p.z - up, p.c, (p.big ? 1.5 : 1) * (p.t < 0.08 && !calm ? 1.5 : 1)); pops[n++] = p; } pops.length = n; g.globalAlpha = 1; }

  // ---------- light and shadow ----------
  const round = (stops) => { const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, col] of stops) r.addColorStop(at, col); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; }, halos = new Map(), rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const halo = (c) => { if (!halos.has(c)) halos.set(c, round([[0, rgba(c, 0.6)], [0.35, rgba(c, 0.26)], [1, rgba(c, 0)]])); return halos.get(c); }; let hole = null, night = null, storm = -1;
  function light(g, w, h, ox, oy, lamps, mood, sec) { // lamps: [x, y, how far it reaches, how strong, colour or null]
    if (!on.light) return; if (!hole) { hole = round([[0, 'rgba(0,0,0,1)'], [0.4, 'rgba(0,0,0,0.75)'], [1, 'rgba(0,0,0,0)']]); night = canvas(2, 2); } const W = Math.ceil(w / 2), Q = Math.ceil(h / 2), [c, d] = night; if (c.width !== W || c.height !== Q) { c.width = W; c.height = Q; }
    let dark = mood.dark ?? 0.36; if (mood.air === 'rain' && on.air && !calm) { const n = Math.floor(sec / 11), at = sec - n * 11 - H(n, 3, 5) * 8; if (at > 0 && at < 0.5) { dark *= at < 0.08 || (at > 0.16 && at < 0.24) ? 0.25 : 0.55 + at * 0.9; storm = n; } }
    d.globalCompositeOperation = 'source-over'; d.globalAlpha = 1; d.clearRect(0, 0, W, Q); d.fillStyle = rgba(mood.tint || '#080a1c', dark); d.fillRect(0, 0, W, Q); d.globalCompositeOperation = 'destination-out'; const near = lamps.filter(([x, y, r]) => x + ox + r > 0 && y + oy + r > 0 && x + ox - r < w && y + oy - r < h);
    for (const [x, y, r, a] of near) { d.globalAlpha = Math.min(1, a); d.drawImage(hole, (x + ox - r) / 2, (y + oy - r * 0.8) / 2, r, r * 0.8); }
    const crowd = (x, y) => { let n = 0; for (const q of near) if (q[4] && Math.abs(q[0] - x) < 36 && Math.abs(q[1] - y) < 30) n++; return n - 1; }; // many fires together don't burn the picture white
    g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, W * 2, Q * 2); g.globalCompositeOperation = 'lighter'; for (const [x, y, r, a, col] of near) if (col) { g.globalAlpha = Math.min(1, a) * 0.55 / (1 + 0.16 * crowd(x, y)); g.drawImage(halo(col), x + ox - r * 0.8, y + oy - r * 0.64, r * 1.6, r * 1.28); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false;
  }

  // ---------- weather: always the same drops, wrapped round the screen, so the camera moves through them ----------
  function air(g, w, h, ox, oy, mood, sec) {
    if (!on.air || !mood.air) return; const n = Math.min(260, Math.round(w * h / (mood.air === 'rain' ? 900 : 2200))), wrap = (v, m) => ((v % m) + m) % m;
    for (let i = 0; i < n; i++) { const a = H(i, 1, 7), b = H(i, 2, 7), c = H(i, 3, 7), deep = 0.7 + c * 0.7, x0 = a * 997, y0 = b * 991;
      if (mood.air === 'rain') { const x = wrap(x0 + ox * deep + sec * 60, w + 20) - 10, y = wrap(y0 + oy * deep + sec * (330 + c * 120), h + 20) - 10; g.fillStyle = `rgba(170,205,235,${0.16 + c * 0.2})`; g.fillRect(half(x), half(y), 0.5, 4 + c * 4); if (i % 4 === 0) { const q = wrap(sec * 1.7 + b, 1), k = Math.floor(sec * 1.7 + b), X = wrap(H(i, k, 1) * 997 + ox, w), Y = wrap(H(i, k, 2) * 991 + oy, h), r = 1 + q * 3; if (q < 0.45) { g.fillStyle = `rgba(190,220,240,${0.4 - q * 0.85})`; g.fillRect(half(X - r), half(Y), 1, 0.5); g.fillRect(half(X + r), half(Y), 1, 0.5); g.fillRect(half(X - r / 2), half(Y - 1), r, 0.5); } } continue; }
      if (mood.air === 'embers') { const x = wrap(x0 + ox * deep + Math.sin(sec * 0.9 + i) * 9 + sec * 7, w + 8) - 4, y = wrap(y0 + oy * deep - sec * (9 + c * 20), h + 8) - 4, f = 0.5 + 0.5 * Math.sin(sec * (3 + c * 5) + i); g.fillStyle = i % 5 === 0 ? 'rgba(120,110,112,0.5)' : `rgba(255,${120 + Math.round(f * 90)},40,${0.35 + f * 0.6})`; const s = c > 0.7 ? 1 : 0.5; g.fillRect(half(x), half(y), s, s); continue; }
      const x = wrap(x0 + ox * deep + sec * (12 + c * 22), w + 8) - 4, y = wrap(y0 + oy * deep + Math.sin(sec * 0.7 + i) * 5 + sec * 2, h + 8) - 4; g.fillStyle = `rgba(214,190,150,${0.15 + c * 0.3})`; g.fillRect(half(x), half(y), c > 0.75 ? 1.5 : 1, 0.5); }
  }

  // ---------- the screen itself ----------
  let broken = null; function crack(now) { if (calm) return; const l = []; const branch = (x, y, a, n, deep) => { for (let i = 0; i < n; i++) { const L = 0.02 + R() * 0.045, X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L * 1.6; l.push([x, y, X, Y]); x = X; y = Y; a += (R() - 0.5) * 0.9; if (deep && R() < 0.35) branch(x, y, a + (R() < 0.5 ? 0.8 : -0.8), 3 + Math.floor(R() * 4), deep - 1); } }, x = 0.3 + R() * 0.4, y = 0.3 + R() * 0.4; for (let i = 0; i < 8; i++) branch(x, y, i / 8 * 6.28 + R() * 0.4, 7, 1); broken = { t: now, l }; }
  function cracks(g, w, h, now) { if (!broken) return; const q = (now - broken.t) / 2600; if (q > 1) { broken = null; return; } g.globalAlpha = Math.min(1, (1 - q) * 2); for (const [k, c] of [[1, 'rgba(8,10,20,0.8)'], [0, 'rgba(235,245,255,0.85)']]) { g.fillStyle = c; for (const [a, b, X, Y] of broken.l) { const n = Math.ceil(Math.hypot((X - a) * w, (Y - b) * h) * 1.4); for (let i = 0; i < n; i++) g.fillRect(half((a + (X - a) * i / n) * w + k * 0.5), half((b + (Y - b) * i / n) * h + k * 0.5), 0.5 + k * 0.5, 0.5 + k * 0.5); } } g.globalAlpha = 1; }
  const tv = () => { const e = document.getElementById('tv'); if (e) e.classList.toggle('hidden', !on.tv); }; tv();

  function switches(box) { // a tick box for each
    for (const [k, name] of [['light', 'Light and shadow'], ['numbers', 'Damage numbers'], ['air', 'Weather'], ['tv', 'Old TV screen']]) { const l = document.createElement('label'), c = document.createElement('input'); l.className = 'tick'; c.type = 'checkbox'; c.checked = on[k]; c.dataset.look = k; c.onchange = () => { on[k] = c.checked; localStorage.setItem('bc_look', JSON.stringify(on)); tv(); c.blur(); }; l.append(c, name); box.append(l); }
  }
  function clear() { last.clear(); white.clear(); owed.clear(); pops = []; broken = null; }
  return { on, switches, clear, robot, building, hit, gone, pop, lit, flash, numbers, light, air, crack, cracks, get state() { return { pops: pops.length, white: white.size, broken: !!broken }; } };
})();
