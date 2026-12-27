// Constants and helpers used by both sides: the server require()s this, the browser loads it as window.SHARED.
'use strict';
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SHARED = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const TICK = 30;          // simulation steps per second
  const SPEEDS = [0, 0.5, 1, 2, 4, 8, 16]; // how fast a game can run; 0 is paused
  const SNAP_EVERY = 2;     // a snapshot every N steps (15 per second)
  const TILE = 16;          // pixels per map tile, before the screen is scaled up
  const MAX_PLAYERS = 4;
  const COLORS = ['#4aa8ff', '#ff5a4a', '#5ad86a', '#ffc83a']; // one per seat

  // Map characters. walk: ground units can cross it; build: structures can go on it.
  const TILES = {
    '.': { name: 'ground', walk: true, build: true },
    '#': { name: 'cliff', walk: false, build: false },
    'S': { name: 'start', walk: true, build: true },
    'o': { name: 'ore seam', walk: true, build: false }, // the seam itself blocks the way until it is used up, see sim.js
    'w': { name: 'oil well', walk: true, build: false },
  };

  function parseMap(m) {
    const h = m.tiles.length, w = m.tiles[0].length, starts = [], ore = [], oil = [], lists = { S: starts, o: ore, w: oil };
    m.tiles.forEach((row, y) => [...row].forEach((ch, x) => { if (lists[ch]) lists[ch].push({ x, y }); }));
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? TILES[m.tiles[y][x]] : null);
    return { w, h, starts, ore, oil, at };
  }

  const LIP = 8; // the painted rock face hangs this far below its tile
  const SMALL = { rx: 12, ry: 7 }, foot = (size) => (size < 14 ? { ...SMALL } : { rx: size * 1.3, ry: size * 0.75 }), NODE = { ore: { rx: 10, ry: 6 }, oil: SMALL }; // the ground something covers: an oval, flattened by the slanted view. One square between buildings lets robots up to size 8 through, two up to 14, three a Titan (smoke.js checks)
  // The building grid: squares seen at the same slant as the buildings, SQ.x by SQ.y from middle to corner, laid out from the middle of the map so every start is alike.
  const SQ = { x: 12, y: 6 }, span = (size) => (size < 14 ? 2 : size < 17 ? 3 : 4); // small, medium and large buildings: 2, 3 or 4 squares a side
  function snap(g, size, x, y) { // the nearest place on the grid, and the squares it takes up
    const n = span(size), X = g.w * TILE / 2, Y = g.h * TILE / 2, a = (x - X) / SQ.x, b = (y - Y) / SQ.y, fit = (v) => (n % 2 ? Math.floor(v) + 0.5 : Math.round(v)), i = fit((a + b) / 2), j = fit((b - a) / 2), cells = [];
    for (let k = 0; k < n * n; k++) { const p = i - n / 2 + 0.5 + k % n, q = j - n / 2 + 0.5 + Math.floor(k / n); cells.push({ x: X + (p - q) * SQ.x, y: Y + (p + q) * SQ.y, key: p + ',' + q }); }
    return { x: X + (i - j) * SQ.x, y: Y + (i + j) * SQ.y, cells };
  }
  // Is there room for a building of this size near x, y? nodes: seams and wells; blds: buildings, as { x, y, size }. Returns the snapped place, whether it fits, and each square with its own ok.
  function plot(g, nodes, blds, size, x, y) {
    const s = snap(g, size, x, y), taken = new Set(blds.flatMap((b) => snap(g, b.size, b.x, b.y).cells.map((c) => c.key))), walk = (a, b) => { const t = g.at(Math.floor(a / TILE), Math.floor(b / TILE)); return !!t && t.walk; };
    for (const c of s.cells) c.ok = !taken.has(c.key) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([p, q]) => walk(c.x + p * SQ.x, c.y + q * SQ.y) && walk(c.x + p * SQ.x, c.y + q * SQ.y - LIP)) && !nodes.some((n) => ((c.x - n.x) / (NODE[n.type].rx + 20)) ** 2 + ((c.y - n.y) / (NODE[n.type].ry + 16)) ** 2 < 1); // workers need to get round a seam
    s.ok = s.cells.every((c) => c.ok); return s;
  }

  return { LIP, foot, NODE, SQ, span, snap, plot, TICK, SPEEDS, SNAP_EVERY, TILE, MAX_PLAYERS, COLORS, TILES, parseMap };
});
