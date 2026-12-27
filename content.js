// Loads and checks content/*.json. Re-read at the start of every game, so content edits need no server restart.
'use strict';
const fs = require('fs');
const path = require('path');
const SH = require('./public/shared.js');

const DIR = path.join(__dirname, 'content');
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const noDoc = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k[0] !== '_')); // "_doc" keys are comments

function load() {
  const problems = [], maps = {};
  const rules = noDoc(readJSON('rules.json')), units = noDoc(readJSON('units.json')), buildings = noDoc(readJSON('buildings.json'));
  for (const f of fs.readdirSync(path.join(DIR, 'maps')).filter((n) => n.endsWith('.json'))) {
    const id = f.replace(/\.json$/, '');
    try { const m = readJSON('maps/' + f); m.id = id; checkMap(m); maps[id] = m; } catch (e) { problems.push(`maps/${f}: ${e.message}`); }
  }
  for (const id in units) { const u = units[id], w = u.weapon; // a bad robot is reported, but the game still starts
    if (!(u.health > 0) || !(u.size > 0) || !(u.speed > 0)) problems.push(`units.json: ${id} needs health, size and speed`);
    if (w && (!(w.every > 0) || !(w.range >= 0) || !(w.heal > 0 || w.hack > 0 || (w.damage > 0 && ['ground', 'air', 'both'].includes(w.hits))))) problems.push(`units.json: ${id} has a bad weapon`); }
  for (const id in buildings) { const b = buildings[id]; if (b.time && !(b.size > 0 && b.health > 0 && b.ore >= 0 && b.oil >= 0)) problems.push(`buildings.json: ${id} needs size, health, ore and oil`); }
  for (const id in buildings) { const b = buildings[id]; b.force = b.force || 'robots'; b.role = b.role || id; } for (const id in units) units[id].force = units[id].force || 'robots';
  for (const f in rules.forces) { const at = {}; for (const id in buildings) if (buildings[id].force === f && buildings[id].time) at[buildings[id].role] = id; rules.forces[f].kinds = at; for (const k of ['hq', 'gas', 'supply', 'barracks']) if (!at[k]) problems.push(`rules.json: ${f} has no building for the role ${k}`); } // kinds: { role: its building }
  if (problems.length) console.warn('[content] ' + problems.join('\n[content] '));
  return { rules, units, buildings, maps, problems };
}

function checkMap(m) {
  if (!m.name) throw new Error('needs a name');
  if (new Set(m.tiles.map((r) => r.length)).size !== 1) throw new Error('rows have different lengths');
  for (const ch of new Set(m.tiles.join(''))) if (!SH.TILES[ch]) throw new Error(`unknown tile "${ch}"`);
  if (!SH.parseMap(m).starts.length) throw new Error('no S (start) tile');
}

const mapList = (C) => Object.values(C.maps).map((m) => ({ id: m.id, name: m.name, desc: m.desc || '', starts: SH.parseMap(m).starts.length }));

module.exports = { load, mapList };
