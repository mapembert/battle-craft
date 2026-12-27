// Fights every opposing force (public/forces.json) and our robots against each other for equal money, early, in the middle and late in a match, and writes public/forces-results.json for the Compare tab of /creatures.html.
// Run after changing forces.json: node tools/sims/forces.js        node tools/sims/forces.js tune Early  (or Middle, Late; in that order, each builds on the one before) first nudges health and damage until every force comes out about even (our robots stay as they are).
// +60 = the first one wins with 60% of its health left. The special powers come from powers.js; for each force it also measures how much its power is worth, by fighting without it.
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), os = require('os');
const SH = require('../../public/shared.js'), { Powered } = require('./powers.js'), FILE = path.join(__dirname, '../../public/forces.json'), OUT = path.join(__dirname, '../../public/forces-results.json');
// STAGES: name, highest level, money for each side
const STAGES = [['Early', 1, 800], ['Middle', 2, 2000], ['Late', 3, 4200]], LIMIT = 90, OURS = { rifle: 1, shield: 1, rocket: 2, tank: 2, titan: 3 }, EXTRA = { drillers: 1.1 }; // EXTRA: they mine faster, so they bring this much more army (an estimate)
const HELD = { rusted: 'carrier' }; // whose power is a unit: without the power, it isn't bought

if (!isMainThread) { // one fight at a time, as asked
  const C = require('../../content.js').load(), tiles = Array.from({ length: 30 }, (_, y) => [...'.'.repeat(56)].map((c, x) => (y === 15 && (x === 6 || x === 49) ? 'S' : c)).join(''));
  const warn = console.warn; console.warn = () => {}; parentPort.on('message', ({ id, units, a, b, powers }) => {
    const g = new Powered({ ...C, units: { ...C.units, ...units }, maps: { field: { name: 'field', tiles } } }, 'field', [{ id: 1, name: 'A' }, { id: 2, name: 'B' }], { units: a, versus: b, auto: true, powers }), sum = (s, f) => g.units.reduce((t, u) => t + (u.seat === s ? u[f] : 0), 0), full = [sum(0, 'max'), sum(1, 'max')];
    let i = 0; for (; i < LIMIT * SH.TICK && !g.over; i++) g.step(); const l = [0, 1].map((s) => Math.min(100, sum(s, 'hp') / full[s] * 100)); parentPort.postMessage({ id, r: l[0] - l[1], late: !g.over });
  }); void warn; void workerData;
} else (async () => {
  const file = JSON.parse(fs.readFileSync(FILE, 'utf8')), doc = file._doc, units = file; delete units._doc; const own = JSON.parse(fs.readFileSync(path.join(__dirname, '../../content/units.json'), 'utf8')), sides = ['robots', ...new Set(Object.values(units).map((u) => u.side))];
  const crew = Array.from({ length: Math.max(1, Math.min(8, os.cpus().length - 2)) }, () => new Worker(__filename)), wait = new Map(), queue = []; let n = 0;
  const feed = (w) => { const j = queue.shift(); w.idle = !j; if (j) w.postMessage(j); }; for (const w of crew) { w.idle = true; w.on('message', (m) => { wait.get(m.id)(m); wait.delete(m.id); feed(w); }); w.on('error', (e) => { console.error(e); process.exit(1); }); }
  const fight = (a, b, powers) => new Promise((r) => { const id = ++n; wait.set(id, r); queue.push({ id, units, a, b, powers }); const w = crew.find((q) => q.idle); if (w) feed(w); });
  // three mixes: the same money for each kind the force has by then, more on the cheap ones, more on the dear ones. What can't be split goes to the cheapest
  const MIX = [0, -0.7, 0.7];
  const kinds = (side, lv, no) => ( (side === 'robots' ? Object.keys(OURS).filter((k) => OURS[k] <= lv) : Object.keys(units).filter((k) => units[k].side === side && units[k].level <= lv))).filter((k) => !no || k !== HELD[side]), cost = (k) => { const u = units[k] || own[k]; return u.ore + u.oil; };
  const army = (side, lv, money, mix = 0, no = false) => { const l = kinds(side, lv, no).sort((p, q) => cost(q) - cost(p)), o = {}, w = l.map((k) => cost(k) ** mix); let left = money * (no ? 1 : EXTRA[side] || 1); l.forEach((k, i) => { o[k] = Math.max(1, Math[i === l.length - 1 ? 'round' : 'floor'](left * w[i] / w.slice(i).reduce((x, y) => x + y) / cost(k) + (i === l.length - 1 ? 0 : 0.5))); left -= o[k] * cost(k); }); return o; };
  let late = 0; const stage = async ([, lv, money], mixes = MIX, bare = null) => { const r = {}, jobs = []; for (const s of sides) r[s] = {}; late = 0; sides.forEach((a, i) => sides.slice(i + 1).forEach((b) => (!bare || a === bare || b === bare) && jobs.push((async () => { const l = await Promise.all(mixes.flatMap((m) => { const x = army(a, lv, money, m, a === bare), y = army(b, lv, money, m, b === bare), p = [a !== bare, b !== bare]; return [fight(x, y, p), fight(y, x, [p[1], p[0]])]; })), v = Math.round(l.reduce((t, p, i) => t + (i % 2 ? -p.r : p.r), 0) / l.length); late += l.filter((p) => p.late).length; r[a][b] = v; r[b][a] = -v; })()))); await Promise.all(jobs); return r; };
  const mean = (o) => { const l = Object.values(o); return l.reduce((x, y) => x + y, 0) / l.length; }, t0 = Date.now();
  const tune = process.argv[2] === 'tune' && STAGES.find(([k]) => k === process.argv[3]); if (process.argv[2] === 'tune' && !tune) { console.log('tune Early, Middle or Late?'); process.exit(1); }
  for (const st of tune ? [tune] : []) { const f = Object.fromEntries(sides.map((s) => [s, 1])), base = JSON.parse(JSON.stringify(units)); let best = null; for (let i = 0; i < 12; i++) {
    const rough = i < 5, r = await stage(st, rough ? [0] : MIX), worst = Math.max(...sides.map((s) => Math.abs(mean(r[s])))); if (!rough) if (!best || worst < best.worst) best = { worst, was: JSON.parse(JSON.stringify(units)) }; if (!rough && worst < 6) break;
    for (const s of sides.slice(1)) { f[s] = Math.max(0.5, Math.min(2, f[s] * Math.exp((mean(r.robots) - mean(r[s])) / 100 * (i < 5 ? 0.3 : 0.14)))); for (const k in units) { const u = units[k], b = base[k]; if (u.side !== s || u.level !== st[1]) continue; u.health = Math.round(b.health * f[s] / 5) * 5; if (b.weapon.damage) u.weapon.damage = Math.max(1, Math.round(b.weapon.damage * f[s])); } }
  } Object.assign(units, best.was); console.log(st[0], 'tuned: furthest from even', best.worst.toFixed(1)); }
  if (tune) fs.writeFileSync(FILE, '{\n  "_doc": ' + JSON.stringify(doc) + ',\n' + Object.entries(units).map(([k, u]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(u).replace(/([:,])(?=["\d{t])/g, '$1 ')).join(',\n') + '\n}\n');
  if (tune) { console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(); }
  const out = { sides, stages: {}, armies: {}, worth: {} }; let slow = 0; for (const st of STAGES) { out.stages[st[0]] = await stage(st); slow += late; for (const s of sides) (out.armies[s] ||= {})[st[0]] = army(s, st[1], st[2]); }
  for (const s of sides.slice(1)) { const l = []; for (const st of STAGES) l.push(mean(out.stages[st[0]][s]) - mean((await stage(st, MIX, s))[s])); out.worth[s] = Object.fromEntries(STAGES.map(([k], i) => [k, Math.round(l[i])])); }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n'); const all = (a, b) => Math.round(STAGES.reduce((t, [k]) => t + out.stages[k][a][b], 0) / STAGES.length), show = (v) => ((v > 0 ? '+' : '') + Math.round(v)).padStart(6);
  console.log(''.padEnd(11) + sides.map((s) => s.slice(0, 5).padStart(6)).join('') + ' | early   mid  late   all'); for (const a of sides) { const m = STAGES.map(([k]) => mean(out.stages[k][a])); console.log(a.padEnd(11) + sides.map((b) => (a === b ? '     .' : show(all(a, b)))).join('') + ' |' + m.map(show).join('') + show(m.reduce((x, y) => x + y) / 3) + '   power worth ' + JSON.stringify(out.worth[a] || {})); }
  console.log(`${n} fights in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${slow} of the last round ran out of time`); process.exit();
})();
