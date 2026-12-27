// Battle effects that live on after the shot: sparks, debris, smoke, dust, light, scorch marks and shaking, together with the sounds that go with them.
// units.js draws the shot itself (flash, tracer, beam). Everything here is only for looks: the server decides what is hit.
// FX.make(say) gives a set of effects of its own (the game has one, the Effects page one per picture). say(name, x, y, far) plays a sound at a place; far: how far off screen it carries.
// Places are in map units: x, y on the ground and z above it.
'use strict';
window.FX = (() => {
  const R = Math.random, TAU = Math.PI * 2, spread = (n) => (R() - 0.5) * 2 * n, pick = (l) => l[Math.floor(R() * l.length)], clamp = (v) => Math.max(0, Math.min(1, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, HOT = ['#ffffff', '#fff0a8', '#ffb43c', '#ff6a2a', '#a03418'], METAL = ['#10131d', '#2a303a', '#4e5863', '#8593a0'], LEAVES = ['#3f7a34', '#5c9a3e', '#8cbf52', '#684c36', '#9a7450'], DUST = '#9a8462', SMOKE = '#77727c', EARTH = ['#554332', '#86704f', '#3a2c20'], MAX = 2200;
  // each weapon. sound: when it fires. hit: what happens where it lands, r: how big. lands: seconds until then (matches how units.js draws the shot). glow: size of the flash on the ground. shell: throws out empty cases. kick: dust from the recoil
  const WEAPONS = {
    worker: { sound: 'weld', hit: 'bullet', r: 0.8, lands: 0.05 }, rifle: { sound: 'rifle', hit: 'bullet', r: 1, lands: 0.04, glow: 7, shell: 1 }, spider: { sound: 'spider', hit: 'bullet', r: 0.7, lands: 0.04, glow: 5 },
    buggy: { sound: 'buggy', hit: 'bullet', r: 0.9, lands: 0.04, glow: 7, shell: 1 }, gunship: { sound: 'gunship', hit: 'bullet', r: 1.2, lands: 0.04, glow: 0, shell: 1 }, shield: { sound: 'punch', hit: 'punch', r: 1, lands: 0.15 },
    rocket: { sound: 'rocket', hit: 'rocket', r: 7, lands: 0.4, glow: 9, kick: 3 }, tank: { sound: 'cannon', hit: 'shell', r: 7, lands: 0.14, glow: 18, kick: 8 }, titan: { sound: 'titan', hit: 'shell', r: 10, lands: 0.14, glow: 26, kick: 6 },
    artillery: { sound: 'artillery', hit: 'lob', r: 14, lands: 0.9, glow: 22, kick: 12, land: 'blast' }, cipher: { sound: 'beam', hit: 'beam', r: 1, lands: 0.02, glow: 9 }, flakwalker: { sound: 'flak', hit: 'flak', r: 5, lands: 0.14, glow: 7, shell: 1 },
    burrower: { sound: 'drill', hit: 'spikes', r: 12, lands: 0.75 }, bomber: { sound: 'release', hit: 'lob', r: 12, lands: 0.42, land: 'blast' }, hive: { sound: 'wasp', hit: 'bullet', r: 0.8, lands: 0.1 }, hacker: { sound: 'hack', hit: 'hack', r: 1, lands: 0.6 }, repair: { sound: 'heal' },
    // the Overgrowth
    sprig: { sound: 'scratch', hit: 'cut', r: 0.6, lands: 0.08 }, thornling: { sound: 'scratch', hit: 'cut', r: 1, lands: 0.08 }, tumbler: { sound: 'scratch', hit: 'cut', r: 1.2, lands: 0.08 }, snapper: { sound: 'chomp', hit: 'cut', r: 1.6, lands: 0.08, land: 'clang' }, strangler: { sound: 'lash', hit: 'whip', r: 1.2, lands: 0.09 }, lasher: { sound: 'lash', hit: 'whip', r: 1.8, lands: 0.09 },
    briar: { sound: 'ram', hit: 'slam', r: 8, lands: 0.12 }, oldroot: { sound: 'slam', hit: 'slam', r: 14, lands: 0.12 }, sporecap: { sound: 'puff' }, stormpetal: { sound: 'spit', hit: 'cut', r: 1.2, lands: 0.2 }, dartbloom: { sound: 'spit', hit: 'thorns', r: 7, lands: 0.28 },
    podlobber: { sound: 'fling', hit: 'sprout', r: 13, lands: 0.9, land: 'podburst' }, mortar: { sound: 'bigfling', hit: 'sprout', r: 20, lands: 0.8, kick: 6, land: 'podburst' }, isle: { sound: 'let', hit: 'sprout', r: 12, lands: 0.42, land: 'podburst' },
    // the Swarm
    ladybug: { sound: 'snip', hit: 'cut', r: 0.6, lands: 0.08 }, nipper: { sound: 'snip', hit: 'cut', r: 0.8, lands: 0.08 }, cricket: { sound: 'snip', hit: 'cut', r: 1.2, lands: 0.08 }, scarab: { sound: 'ram', hit: 'slam', r: 6, lands: 0.12 }, centipede: { sound: 'crunch', hit: 'cut', r: 1.8, lands: 0.08, land: 'clang' }, mantis: { sound: 'slice', hit: 'whip', r: 1.8, lands: 0.08 }, honeypot: { sound: 'puff' }, hornet: { sound: 'sting', hit: 'cut', r: 1.2, lands: 0.1 }, stinger: { sound: 'sting', hit: 'whip', r: 1.6, lands: 0.2 }, needler: { sound: 'sting', hit: 'thorns', r: 7, lands: 0.28 },
    spitter: { sound: 'squirt', hit: 'acid', r: 4, lands: 0.3 }, bombardier: { sound: 'bigsquirt', hit: 'acid', r: 13, lands: 0.9, land: 'splat' }, queen: { sound: 'bigsquirt', hit: 'acid', r: 11, lands: 0.5, land: 'splat' }, boiler: { sound: 'bigsquirt', hit: 'acid', r: 20, lands: 0.8, kick: 6, land: 'splat' }, dreadfly: { sound: 'let', hit: 'lob', r: 11, lands: 0.42, land: 'splat' },
    turret: { sound: 'turret', hit: 'bullet', r: 1.5, lands: 0.04, glow: 11, shell: 1 }, flak: { sound: 'missile', hit: 'flak', r: 8, lands: 0.16, glow: 14, kick: 4 }, siege: { sound: 'siege', hit: 'lob', r: 20, lands: 0.9, glow: 34, kick: 14, land: 'bigblast' },
  };

  const pics = new Map(); // glows and scorch marks, drawn once
  function pic(key, w, h, f) { let c = pics.get(key); if (c) return c; c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); pics.set(key, c); return c; }
  const glowPic = (color) => pic('g' + color, 48, 30, (g) => { g.fillStyle = color; for (let i = 0; i < 5; i++) { g.globalAlpha = 0.07 + i * 0.03; const r = 1 - i * 0.19; for (let y = 0; y < 30; y++) { const v = (y - 14.5) / 15 / r; if (Math.abs(v) < 1) { const n = Math.round(24 * r * Math.sqrt(1 - v * v)); g.fillRect(24 - n, y, n * 2, 1); } } } });
  function scorchPic(r, seed) { const w = r * 4, h = Math.round(r * 2.5); return pic(`s${r}.${seed}`, w, h, (g) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = (x - w / 2) / (w / 2), v = (y - h / 2) / (h / 2), a = Math.atan2(v, u), d = Math.hypot(u, v) + 0.16 * Math.sin(a * 5 + seed * 2) + 0.12 * Math.sin(a * 9 + seed) + P3D.hash(x, y, seed) * 0.3; if (d < 1) { g.fillStyle = `rgba(14,11,12,${d < 0.45 ? 0.62 : d < 0.75 ? 0.42 : 0.22})`; g.fillRect(x, y, 1, 1); } } }); }

  function make(say = () => {}, near = () => 1) { // near(x, y): 0 to 1, how much a blast there shakes the view
    let bits = [], marks = [], glows = [], rings = [], later = [], now = 0, power = 0;
    // k: s spark, c chunk, m smoke or dust, f fire
    const bit = (k, x, y, z, vx, vy, vz, life, size, c) => { const b = { k, x, y, z, vx, vy, vz, life, size, c, age: 0 }; if (bits.length < MAX) bits.push(b); else bits[Math.floor(R() * MAX)] = b; };
    const after = (s, f) => later.push({ t: now + s, f });
    const sparks = (x, y, z, n, v, c) => { for (let i = 0; i < n; i++) { const a = R() * TAU, q = v * (0.3 + R() * 0.7); bit('s', x, y, z, Math.cos(a) * q, Math.sin(a) * q * 0.6, (0.2 + R()) * v * 0.7, 0.18 + R() * 0.3, 1, c); } };
    const chunks = (x, y, z, n, v, colors, size = 1.5) => { for (let i = 0; i < n; i++) { const a = R() * TAU, q = v * (0.2 + R() * 0.8); bit('c', x, y, z, Math.cos(a) * q, Math.sin(a) * q * 0.6, (0.4 + R()) * v, 1.2 + R() * 1.6, size * (0.6 + R() * 0.9), pick(colors)); } };
    const shatter = (px, x, y, z = 0, power = 1, cold = false) => { for (const [dx, dy, c] of px) { const a = Math.atan2(dy + 6, dx) + spread(0.7), v = (16 + R() * 62) * power; bit('c', x + dx, y + spread(3), z + Math.max(0, -dy), Math.cos(a) * v, spread(v * 0.6), (25 + R() * 95) * power, 1.2 + R() * 1.6, 1 + R() * power, c); if (!cold && R() < 0.09) bits[bits.length - 1].hot = 0.5 + R() * 0.7; } }; // flies apart into the pixels it was drawn with (candy.js); hot: burns and smokes for that long; plants (cold) don't
    const cloud = (x, y, z, n, wide, size, c, life = 1.2, rise = 12) => { for (let i = 0; i < n; i++) bit('m', x + spread(wide), y + spread(wide * 0.5), z + R() * 2, spread(wide * 0.9), spread(wide * 0.4), rise * (0.4 + R() * 0.8), life * (0.6 + R() * 0.7), size * (0.7 + R() * 0.6), c); };
    const fire = (x, y, z, r) => { for (let i = 0; i < 6 + r * 1.3; i++) { const a = R() * TAU, q = R() * r * 2.6; bit('f', x, y, z + R() * r * 0.4, Math.cos(a) * q, Math.sin(a) * q * 0.6, R() * r * 2.4, 0.22 + R() * 0.3, 1.5 + r * 0.32 * R()); } };
    const glow = (x, y, r, c = '#ffb43c', life = 0.12) => glows.push({ x, y, r, c, life, age: 0 }), ring = (x, y, r, c = '#fff0a8', life = 0.3) => rings.push({ x, y, r, c, life, age: 0 });
    function mark(x, y, r) { r = [3, 5, 8, 12, 18, 26, 80].find((q) => q >= r) || 80; const near = marks.find((m) => Math.hypot(m.x - x, (m.y - y) * 1.6) < r * 0.6 && m.r >= r); if (near) { near.t = now; return; } marks.push({ x, y, r, t: now, seed: Math.floor(R() * 4) }); if (marks.length > 140) marks.shift(); }
    const shake = (n, x, y) => { if (!calm) power = Math.min(3, Math.max(power, n * near(x, y))); };

    // where a shot lands. z over 6: it hit a flyer, so nothing marks the ground
    const HITS = {
      bullet(p, r) { sparks(p.x, p.y, p.z, 3 + r * 2, 45); if (R() < 0.3) cloud(p.x, p.y, p.z, 1, 1, 1.5, '#a5a0a0', 0.4, 8); },
      punch(p) { sparks(p.x, p.y, p.z, 8, 60, '#4fdcff'); glow(p.x, p.y, 10, '#4fdcff', 0.15); },
      beam(p) { sparks(p.x, p.y, p.z, 9, 55, '#4fdcff'); glow(p.x, p.y, 12, '#4fdcff', 0.2); cloud(p.x, p.y, p.z, 3, 2, 1.5, '#a5a0a0', 0.8); },
      hack(p) { for (let i = 0; i < 4; i++) after(i * 0.12, () => { sparks(p.x, p.y, p.z, 4, 40, i % 2 ? '#74f05a' : '#b478ff'); ring(p.x, p.y, 7 + i * 3, i % 2 ? '#74f05a' : '#b478ff', 0.3); }); },
      flak(p, r) { fire(p.x, p.y, p.z, r * 0.6); sparks(p.x, p.y, p.z, 6, 70); cloud(p.x, p.y, p.z, 4, r * 0.7, 2.5, SMOKE, 0.8, 4); },
      rocket(p, r) { fire(p.x, p.y, p.z, r); sparks(p.x, p.y, p.z, 8, 80); cloud(p.x, p.y, p.z, 4, r * 0.5, 2.5, SMOKE, 1); if (p.z < 14) { glow(p.x, p.y, r * 2.6, '#ff8a2a', 0.18); mark(p.x, p.y, r * 0.6); } },
      shell(p, r) { fire(p.x, p.y, p.z, r * 0.8); sparks(p.x, p.y, p.z, 10, 90); if (p.z < 14) { chunks(p.x, p.y, 1, 3, 55, EARTH); glow(p.x, p.y, r * 2.6, '#ffb43c', 0.16); mark(p.x, p.y, r * 0.6); cloud(p.x, p.y, 0, 4, r * 0.7, 2.5, DUST, 0.9, 7); } },
      lob(p, r) { fire(p.x, p.y, 1, r); sparks(p.x, p.y, 2, 10 + r * 0.5, 110); chunks(p.x, p.y, 1, 6 + r * 0.5, 85, EARTH, 2); glow(p.x, p.y, r * 3.2, '#ff8a2a', 0.3); ring(p.x, p.y, r * 1.8); mark(p.x, p.y, r * 0.85); cloud(p.x, p.y, 0, 8, r, 3, DUST, 1.3, 6); cloud(p.x, p.y, 4, 5, r * 0.5, 3.5, SMOKE, 1.8, 16); shake(r > 16 ? 2.2 : 1, p.x, p.y); },
      spikes(p, r) { chunks(p.x, p.y, 0, 12, 70, EARTH, 2); cloud(p.x, p.y, 0, 9, r * 0.8, 3, DUST, 1.1, 8); mark(p.x, p.y, 5); shake(0.7, p.x, p.y); },
      acid(p, r) { sparks(p.x, p.y, p.z, 5 + r * 0.6, 40 + r * 3, '#74f05a'); cloud(p.x, p.y, p.z, 2 + r * 0.5, r * 0.7, 2.5, '#8fd86a', 1.2, 10); if (r > 8 && p.z < 14) { chunks(p.x, p.y, 1, r * 0.6, 60, ['#74f05a', '#2a8a34', '#e4ffc0'], 1.8); ring(p.x, p.y, r * 1.5, '#74f05a'); glow(p.x, p.y, r * 2.4, '#74f05a', 0.3); mark(p.x, p.y, r * 0.6); if (r > 16) shake(1.4, p.x, p.y); } },
      cut(p, r) { sparks(p.x, p.y, p.z, 2 + r * 2, 40, '#fff0a8'); if (R() < 0.4) chunks(p.x, p.y, p.z, 1, 28, LEAVES, 1); },
      whip(p, r) { sparks(p.x, p.y, p.z, 5 + r * 3, 60, '#fffae1'); chunks(p.x, p.y, p.z, 2, 36, LEAVES, 1); if (p.z < 14) cloud(p.x, p.y, 0, 3, 4, 2, DUST, 0.6, 4); },
      thorns(p, r) { sparks(p.x, p.y, p.z, 8, 70, '#eed0a0'); chunks(p.x, p.y, p.z, 4, 45, ['#b84078', '#eed0a0', '#84285c'], 1); cloud(p.x, p.y, p.z, 3, r * 0.6, 2, '#c890a8', 0.7, 4); },
      slam(p, r) { sparks(p.x, p.y, p.z, 5 + r * 0.6, 80); chunks(p.x, p.y, 1, 3 + r * 0.4, 45, EARTH, 1.8); cloud(p.x, p.y, 0, 4 + r * 0.4, r * 0.8, 2.5, DUST, 0.9, 6); ring(p.x, p.y, r * 1.4, '#c9b48c'); if (r > 10) shake(1, p.x, p.y); },
      sprout(p, r) { chunks(p.x, p.y, 1, 6 + r * 0.6, 80, [...EARTH, ...LEAVES], 2); cloud(p.x, p.y, 0, 7, r, 3, DUST, 1.1, 6); cloud(p.x, p.y, 3, 8, r * 0.8, 3, '#7ea04a', 1.6, 9); ring(p.x, p.y, r * 1.6, '#b8e878'); mark(p.x, p.y, r * 0.6); shake(r > 16 ? 1.6 : 0.8, p.x, p.y); for (let i = 0; i < r * 0.8; i++) { const a = R() * TAU, q = R() * r; after(0.08 + R() * 0.2, () => bit('c', p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.6, 0, 0, 0, 40 + R() * 40, 1.4, 1.5, '#d8b87a')); } }, // a shell of thorns bursts, and more shoot out of the ground
    }, LAND = { cut: 'ping', whip: 'thwack', thorns: 'spray', slam: 'clang', bullet: 'ping', punch: 'clang', beam: 'sizzle', flak: 'pop', rocket: 'burst', shell: 'burst', spikes: 'quake', acid: 'sizzle' };

    // kind: a robot or a gun. a: where it leaves from. where(): where the target is now, or null if it is gone (then it lands where it last was)
    function shot(kind, a, where) {
      const w = WEAPONS[kind]; if (!w) return; let p = where() || a; say(w.sound, a.x, a.y, w.kick > 5 ? 220 : 60);
      if (w.glow && a.z < 14) glow(a.x + (p.x - a.x) * 0.1, a.y + (p.y - a.y) * 0.1, w.glow, '#ffb43c', 0.09); if (w.kick) cloud(a.x, a.y, 0, Math.round(w.kick * 0.6), w.kick, 2.2, DUST, 0.8, 4);
      if (w.shell && R() < 0.6) bit('c', a.x, a.y, a.z, spread(18), 8 + R() * 10, 30 + R() * 20, 0.9, 0.7, '#dfae74'); if (!w.hit) return;
      after(w.lands, () => { p = where() || p; const q = { x: p.x + spread(1.5), y: p.y, z: p.z + spread(2) }; HITS[w.hit](q, w.r); const s = w.land || LAND[w.hit]; if (s && (s !== 'ping' || R() < 0.35)) say(s, p.x, p.y, w.land ? 260 : 60); });
    }
    const flutter = (x, y, z, n, wide, colors = LEAVES) => { for (let i = 0; i < n; i++) bit('m', x + spread(wide), y + spread(wide * 0.5), z + R() * wide, spread(wide * 1.6), spread(wide * 0.6), -3 - R() * 5, 1.4 + R() * 1.6, 1.8, pick(colors)); }; // leaves coming down
    const SHELL = ['#25736c', '#3f9c84', '#2a2532', '#575060', '#cc8028'], rests = (kind) => (kind === 'bug' ? SHELL : LEAVES);
    function burst(size, x, y, up, color) { // an insect breaks open: bits of shell, and what was in it
      const big = size >= 15, mid = size >= 10; say(big ? 'crack2' : mid ? 'crack1' : 'crack0', x, y, big ? 300 : mid ? 160 : 70); chunks(x, y, up + 3, Math.round(6 + size), 45 + size * 3, [...SHELL, color], big ? 2.4 : mid ? 1.9 : 1.4); sparks(x, y, up + 3, 4 + size, 40 + size * 2, '#b8f078');
      after(up ? 0.5 : 0.05, () => { cloud(x, y, 1, mid ? 7 : 3, size * 0.6, 2.5, '#9cc870', 1, 5); if (big) { shake(1.6, x, y); ring(x, y, size * 2.2, '#c9b48c'); } });
    }
    function wither(size, x, y, up, color) { // a plant is torn apart: wood, leaves and dust, no fire
      const big = size >= 15, mid = size >= 10; say(big ? 'fell2' : mid ? 'fell1' : 'snap', x, y, big ? 300 : mid ? 160 : 70); chunks(x, y, up + 3, Math.round(6 + size), 40 + size * 2.5, [...LEAVES, color], big ? 2.4 : mid ? 1.9 : 1.4); flutter(x, y, up + size * 0.8, Math.round(6 + size * 1.2), size * 0.9, [...LEAVES, color]);
      after(up ? 0.5 : 0.1, () => { cloud(x, y, 1, mid ? 8 : 4, size * 0.6, 2.5, DUST, 1.1, 6); if (big) { shake(1.6, x, y); ring(x, y, size * 2.2, '#c9b48c'); } });
    }
    // a robot blows up. up: how high it was flying; it hits the ground half a second later
    function death(size, x, y, up, color, plant) {
      if (plant === 'bug') return burst(size, x, y, up, color); if (plant) return wither(size, x, y, up, color);
      if (up) { say('falling', x, y, 80); for (let i = 0; i < 9; i++) after(i * 0.05, () => cloud(x, y, up * (1 - (i / 9) ** 2), 1, 2, 2.5, SMOKE, 1.2, 6)); sparks(x, y, up, 12, 80); }
      after(up ? 0.5 : 0, () => {
        const big = size >= 15, mid = size >= 10; say(big ? 'boom3' : mid ? 'boom2' : 'boom1', x, y, big ? 300 : mid ? 160 : 70);
        fire(x, y, 3, size * 0.7); sparks(x, y, 4, 6 + size, 70 + size * 3); chunks(x, y, 3, Math.round(4 + size * 0.8), 45 + size * 2.5, [...METAL, color], big ? 2.4 : mid ? 1.9 : 1.4); glow(x, y, size * 3, '#ff8a2a', 0.28); mark(x, y, size * 0.75); cloud(x, y, 2, mid ? 7 : 3, size * 0.5, mid ? 3 : 2, SMOKE, 1.7, 16);
        if (mid) { ring(x, y, size * 2.2); cloud(x, y, 0, 6, size, 2.5, DUST, 1, 5); } if (big) { shake(1.8, x, y); for (const s of [0.18, 0.36]) after(s, () => { const X = x + spread(size), Y = y + spread(size * 0.5); fire(X, Y, 5, size * 0.5); sparks(X, Y, 5, 10, 90); }); }
        for (let i = 1; i < (mid ? 10 : 4); i++) after(i * 0.28, () => cloud(x, y, 2, 1, size * 0.3, 2.5, SMOKE, 1.5, 15)); // it goes on smoking
      });
    }
    function collapse(size, x, y, color, plant) {
      if (plant) { const big = size >= 17; say(plant === 'bug' ? (big ? 'crack3' : 'crack2') : big ? 'fell3' : 'fell2', x, y, 400); const L = rests(plant); shake(big ? 2.6 : 1.4, x, y); for (let k = 0; k < 4 + size / 4; k++) after(k * 0.13, () => { const X = x + spread(size), Y = y + spread(size * 0.4), z = R() * size * 1.6; chunks(X, Y, z, 6, 60, [...L, color], 2.4); if (plant === 'bug') sparks(X, Y, z, 8, 70, '#ffd27a'); else flutter(X, Y, z + size, 10, size * 0.7, [...L, color]); }); after(0.6, () => { ring(x, y, size * 2.6, '#c9b48c', 0.5); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, v = size * (1.2 + R()); bit('m', x + Math.cos(a) * size * 0.6, y + Math.sin(a) * size * 0.35, 1, Math.cos(a) * v, Math.sin(a) * v * 0.55, 3 + R() * 5, 1.3 + R(), 4, DUST); } }); return; } // a building comes down: blasts all over it, then its dust rolls out
      const big = size >= 17; say(big ? 'crash2' : 'crash', x, y, 400); shake(big ? 2.8 : 1.6, x, y);
      for (let k = 0; k < 4 + size / 4; k++) after(k * 0.13, () => { const X = x + spread(size), Y = y + spread(size * 0.4), z = R() * size; fire(X, Y, z, size * 0.4); sparks(X, Y, z, 8, 100); chunks(X, Y, z, 4, 70, [...METAL, color, '#a9b2b6'], 2.4); glow(X, y, size * 2, '#ff8a2a', 0.2); });
      after(0.55, () => { mark(x, y, size * 1.3); ring(x, y, size * 2.6, '#c9b48c', 0.5); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, v = size * (1.2 + R()); bit('m', x + Math.cos(a) * size * 0.6, y + Math.sin(a) * size * 0.35, 1, Math.cos(a) * v, Math.sin(a) * v * 0.55, 3 + R() * 5, 1.3 + R(), 4, DUST); } });
      for (let i = 0; i < 22; i++) after(0.6 + i * 0.35, () => cloud(x, y, 2, 1, size * 0.5, 3.5, SMOKE, 2, 16));
    }
    function lights(size, x, y, c, n = 14) { ring(x, y, size * 1.7, c, 0.6); after(0.15, () => ring(x, y, size * 1.3, '#ffffff', 0.45)); glow(x, y, size * 3, c, 0.5); for (let i = 0; i < n; i++) bit('m', x + spread(size), y + spread(size * 0.5), R() * size, 0, 0, 22 + R() * 14, 0.7 + R() * 0.5, 1, c); } // finished or upgraded
    function nuke(x, y) { // a Doomsday missile: light, a wall of dust, a burning column and its cap
      shake(3, x, y); glow(x, y, 210, '#ffd98a', 1.4); glow(x, y, 110, '#ff8a2a', 2.6); mark(x, y, 80); for (let i = 0; i < 9; i++) mark(x + spread(85), y + spread(60), 18); for (const [s, r, c] of [[0, 130, '#ffffff'], [0.12, 175, '#ffb43c'], [0.3, 215, '#c9b48c']]) after(s, () => ring(x, y, r, c, 0.9));
      for (let i = 0; i < 5; i++) after(i * 0.06, () => { for (let k = 0; k < 4; k++) fire(x + spread(30), y + spread(18), 4 + i * 5 + R() * 10, 13); chunks(x, y, 6, 14, 190, [...METAL, ...EARTH], 2.6); sparks(x, y, 8, 22, 240); });
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, v = 110 + R() * 60; bit('m', x + Math.cos(a) * 20, y + Math.sin(a) * 12, 2, Math.cos(a) * v * 1.7, Math.sin(a) * v, 6 + R() * 8, 1.8 + R() * 1.4, 7, DUST); } // the wall of dust
      for (let i = 0; i < 34; i++) after(0.1 + i * 0.05, () => { const z = Math.min(88, 8 + i * 4.2); for (let k = 0; k < 5; k++) bit('m', x + spread(11), y + spread(4), z * R(), spread(5), spread(3), 16 + R() * 14, 3.4 + R() * 1.8, 8, pick(['#8a6a52', SMOKE, '#5a4a48'])); if (i < 16) { bit('f', x + spread(11), y, z, spread(14), 0, 34, 0.7, 11); bit('f', x + spread(24), y, z + 20, spread(26), 0, 12, 0.8, 10); } }); // the column
      for (let i = 0; i < 130; i++) after(0.6 + R() * 0.8, () => { const a = R() * TAU, r = 6 + R() * 40; if (i < 26) bit('f', x + Math.cos(a) * r * 0.7, y, 78 + R() * 18, Math.cos(a) * 12, 0, 8, 1.1, 9); bit('m', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.25, 76 + (1 - r / 46) * 22 + R() * 14, Math.cos(a) * 14, 0, 7 + R() * 5, 4 + R() * 2.5, 12, pick(['#8a6a52', '#a5836a', SMOKE, '#5a4a48'])); }); // the cap
      for (let i = 0; i < 12; i++) after(1 + i * 0.4, () => cloud(x, y, 2, 2, 50, 4, SMOKE, 2, 14));
    }
    const chips = (x, y, c = ['#ffb43c', '#8a4a2a', '#c18450']) => { chunks(x, y, 3, 4, 34, c, 1); sparks(x, y, 4, 3, 40); };
    let beams = []; // laser cutters at work
    function build(s, dt, plant) {
      if (plant) { if (R() < dt * 5) cloud(s.x, s.y + s.size * 0.3, 0, 1, s.size, 1.6, R() < 0.5 ? DUST : '#8cbf52', 1, 8); if (now >= (s.rest || 0)) { s.rest = now + 1 + R() * 1.4; say(plant === 'bug' ? 'chew' : R() < 0.6 ? 'grow' : 'creak', s.x, s.y, 45); chunks(s.x + spread(s.size * 0.7), s.y + s.size * 0.2, 1, 4, 26, [...EARTH, '#8cbf52'], 1); } return; } // roots pushing through the ground
      // a building site, called every frame: s needs x, y and size. One job after another: welding, moving an arm, cutting
      if (s.job && now < s.job.end) { const j = s.job; if (j.k === 'arc' && R() < dt * 22) weld(j.x, j.y, j.z); if (j.k === 'laser' && R() < dt * 30) sparks(j.x + (now - j.t) * j.v, j.y, 0, 2, 40); return; } if (now < (s.rest || 0)) return;
      const r = R(), k = r < 0.45 ? 'arc' : r < 0.78 ? 'servo' : 'laser', n = k === 'servo' ? 0.5 : 0.6, x = s.x + spread(s.size * 0.8), y = s.y + s.size * (0.1 + R() * 0.3); s.job = { k, t: now, end: now + n, x, y, z: R() * s.size * 0.8, v: spread(14) }; s.rest = now + n + 0.1 + R() * 0.35; say(k, s.x, s.y, 45); if (k === 'laser') beams.push({ ...s.job, top: s.size * 1.7, x0: s.x });
    }
    const weld = (x, y, z) => { sparks(x, y, z, 4, 36); glow(x, y, 6, '#bfe8ff', 0.07); };
    const dust = (x, y, n = 1, wide = 3) => cloud(x, y, 0, n, wide, 2, DUST, 0.7, 4);
    const hurt = (x, y, z, bad) => { cloud(x, y, z, 1, 1.5, 2, SMOKE, 1.1, 15); if (bad && R() < 0.5) sparks(x, y, z, 3, 35); };

    function step(dt) {
      now += dt; power = Math.max(0, power - dt * 5); if (later.length) { const due = later.filter((q) => q.t <= now); if (due.length) { later = later.filter((q) => q.t > now); for (const q of due) q.f(); } }
      let n = 0; for (const b of bits) {
        b.age += dt; if (b.age >= b.life) continue; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (b.k === 's' || b.k === 'c') { b.vz -= 190 * dt; if (b.z < 0) { b.z = 0; b.vz = b.vz < -25 ? -b.vz * 0.35 : 0; b.vx *= 0.5; b.vy *= 0.5; } if (b.hot > b.age && R() < dt * 34) bit(R() < 0.5 ? 'f' : 'm', b.x, b.y, b.z + 1, spread(3), 0, 8, R() < 0.5 ? 0.3 : 0.7, 1.6, SMOKE); } else { const q = Math.max(0, 1 - dt * (b.k === 'f' ? 4 : 1.8)); b.vx *= q; b.vy *= q; if (b.k === 'm') b.vx += 4 * dt; /* a light wind */ } bits[n++] = b;
      } bits.length = n;
      for (const l of [glows, rings]) { let m = 0; for (const q of l) { q.age += dt; if (q.age < q.life) l[m++] = q; } l.length = m; } marks = marks.filter((m) => now - m.t < 45);
    }
    const half = (v) => Math.round(v * 2) / 2;
    function ground(g, ox, oy) { // under everything: scorch marks, light and shock rings
      for (const m of marks) { const c = scorchPic(m.r, m.seed); g.globalAlpha = clamp((45 - now + m.t) / 12); g.drawImage(c, half(ox + m.x - m.r), half(oy + m.y - m.r * 0.62), c.width / 2, c.height / 2); }
      g.globalCompositeOperation = 'lighter'; for (const q of glows) { g.globalAlpha = 1 - q.age / q.life; g.drawImage(glowPic(q.c), ox + q.x - q.r, oy + q.y - q.r * 0.62, q.r * 2, q.r * 1.25); } g.globalCompositeOperation = 'source-over';
      for (const q of rings) { const k = q.age / q.life, r = q.r * (1 - (1 - k) ** 2), n = Math.max(16, Math.round(r * 5)); g.globalAlpha = 0.75 * (1 - k); g.fillStyle = q.c; for (let i = 0; i < n; i++) { const a = i / n * TAU; g.fillRect(half(ox + q.x + Math.cos(a) * r), half(oy + q.y + Math.sin(a) * r * 0.6), 1.5, 1); } } g.globalAlpha = 1;
    }
    function over(g, ox, oy, w = 1e9, h = 1e9) { // w, h: how much of the map is on screen
      for (const b of bits) {
        const x = ox + b.x, y = oy + b.y - b.z, k = b.age / b.life; if (x < -9 || y < -9 || x > w + 9 || y > h + 9) continue;
        if (b.k === 'm') { const s = half(b.size * (0.8 + k)); g.globalAlpha = 0.55 * (1 - k); g.fillStyle = b.c; g.fillRect(half(x - s / 2), half(y - s / 2), s, s); continue; }
        if (b.k === 'f') { const s = Math.max(1, half(b.size * (1.2 - k))); g.globalAlpha = 1; g.fillStyle = HOT[Math.min(4, Math.floor(k * 5))]; g.fillRect(half(x - s / 2), half(y - s / 2), s, s); continue; }
        if (b.k === 'c') { const s = half(Math.max(1, b.size)); g.globalAlpha = clamp((1 - k) * 3); if (b.z > 1) { g.fillStyle = 'rgba(10,11,20,0.35)'; g.fillRect(half(x), half(y + b.z), s, 0.5); } g.fillStyle = b.c; g.fillRect(half(x), half(y), s, s); continue; }
        g.globalAlpha = 1; for (let i = 0; i < 3; i++) { g.fillStyle = i ? b.c || HOT[Math.min(3, 1 + Math.floor(k * 3))] : '#ffffff'; g.fillRect(half(x - b.vx * i * 0.012), half(y - (b.vy - b.vz) * i * 0.012), i ? 0.5 : 1, i ? 0.5 : 1); }
      } g.globalAlpha = 1; beams = beams.filter((b) => b.end > now); for (const b of beams) { const x = ox + b.x + (now - b.t) * b.v, y = oy + b.y, X = ox + b.x0, Y = oy + b.y - b.top, n = Math.ceil(Math.hypot(x - X, y - Y) * 2); for (let i = 0; i <= n; i++) { g.fillStyle = (i + Math.floor(now * 60)) % 5 ? '#ff5a4a' : '#fff0e0'; g.fillRect(half(X + (x - X) * i / n), half(Y + (y - Y) * i / n), 1, 1); } g.fillStyle = '#ffffff'; g.fillRect(half(x - 0.5), half(y - 0.5), 2, 2); }
    }
    function lamps() { // everything that gives light, for candy.js
      const l = glows.map((q) => [q.x, q.y, q.r * 2.6, 1.1 * (1 - q.age / q.life), q.c]); let n = 0; for (const b of bits) if (b.k === 'f' && n++ % 3 === 0 && l.length < 90) l.push([b.x, b.y - b.z, 10 + b.size * 5, 0.5 * (1 - b.age / b.life), '#ff8a2a']); return l;
    }
    return { lamps, shatter, shot, death, collapse, nuke, lights, chips, build, weld, dust, hurt, after, shake, step, ground, over, clear() { bits = []; marks = []; glows = []; rings = []; later = []; beams = []; power = 0; }, sway: () => (power < 0.05 ? [0, 0] : [half(spread(power)), half(spread(power))]), get count() { return bits.length; }, get scars() { return marks.length; } };
  }
  return { make, WEAPONS, calm };
})();
