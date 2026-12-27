// Fights every armed robot against every other, spending the same on each side, and prints how much of the winner is left.
// Run: node tools/sims/balance.js [seconds]   Numbers are the row's result: +60 = the row wins with 60% of its health left, - = it loses, . = can't fight.
'use strict';
const SH = require('../../public/shared.js'), { Game } = require('../../sim.js'), C = require('../../content.js').load(), SPEND = 1400, LIMIT = +process.argv[2] || 60;
const tiles = Array.from({ length: 30 }, (_, y) => [...'.'.repeat(56)].map((c, x) => (y === 15 && (x === 6 || x === 49) ? 'S' : c)).join('')), M = { ...C, maps: { field: { name: 'field', tiles } } };
const cost = (k) => (C.units[k].ore + C.units[k].oil) / (C.units[k].litter || 1), kinds = Object.keys(C.units).filter((k) => C.units[k].weapon && C.units[k].weapon.damage), hits = (a, b) => C.units[a].weapon.hits === 'both' || (C.units[a].weapon.hits === 'air') === !!C.units[b].air;
function duel(a, b) {
  const n = (k) => ({ [k]: Math.max(1, Math.round(SPEND / cost(k))) }), g = new Game(M, 'field', [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], { units: n(a), versus: n(b), auto: true }); const full = [0, 1].map((s) => g.units.reduce((t, u) => t + (u.seat === s ? u.max : 0), 0));
  let i = 0; for (; i < LIMIT * SH.TICK && !g.over; i++) g.step(); const l = [0, 1].map((s) => Math.round(g.units.reduce((t, u) => t + (u.seat === s ? u.hp : 0), 0) / full[s] * 100)); return l[0] - l[1];
}
const score = {}; console.log(''.padEnd(11) + kinds.map((k) => k.slice(0, 5).padStart(6)).join(''));
for (const a of kinds) console.log(a.padEnd(11) + kinds.map((b) => { if (a === b || (!hits(a, b) && !hits(b, a))) return '     .'; const r = duel(a, b); (score[a] = score[a] || []).push(r); return ((r > 0 ? '+' : '') + r).padStart(6); }).join('') + '   average ' + Math.round(score[a].reduce((x, y) => x + y, 0) / score[a].length));
