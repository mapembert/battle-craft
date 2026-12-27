// The form on the test page that sets up a game of computers against each other. The choices are kept in `bc_bots` and travel in the address: /?test=bots&sides=robots.hard.0,swarm.expert.1&map=broken-ridge&speed=4 (read by `bots` in tests.js).
'use strict';
(async () => {
  const $ = (id) => document.getElementById(id), D = await (await fetch('/setup.json')).json(), NAMES = ['Blue', 'Red', 'Green', 'Gold'], fill = (l, items, v) => { l.replaceChildren(...items.map(([k, n]) => new Option(n, k, false, String(k) === String(v)))); };
  let was = {}; try { was = JSON.parse(localStorage.getItem('bc_bots')) || {}; } catch (e) { /* begin afresh */ } const saved = Array.isArray(was.sides) ? was.sides : [], rows = [];
  NAMES.forEach((name, i) => {
    const row = document.createElement('div'), tag = document.createElement('b'), [force, level, team] = saved[i] || [D.forces[i % D.forces.length][0], 'hard', i], pick = (label, items, v) => { const l = document.createElement('select'); l.setAttribute('aria-label', `${name}: ${label}`); fill(l, items, v); l.onchange = check; row.append(l); return l; };
    row.className = 'botRow'; tag.textContent = name; tag.style.color = SHARED.COLORS[i]; row.append(tag); rows.push({ row, force: pick('force', D.forces, force), level: pick('level', D.levels, level), team: pick('team', NAMES.map((n, k) => [k, 'Team ' + (k + 1)]), team) }); $('sides').append(row);
  });
  const count = () => +$('count').value, state = () => ({ count: count(), map: $('map').value, speed: +$('speed').value, sides: rows.map((r) => [r.force.value, r.level.value, +r.team.value]) });
  function maps(v) { const l = D.maps.filter(([, , starts]) => starts >= count()); fill($('map'), l.map(([k, n, starts]) => [k, `${n} (up to ${starts})`]), l.some(([k]) => k === v) ? v : l[0][0]); } // only the maps with room for everybody
  function check() { const s = state(), one = new Set(s.sides.slice(0, s.count).map((q) => q[2])).size < 2; rows.forEach((r, i) => r.row.classList.toggle('hidden', i >= s.count)); $('why').textContent = one ? 'Everybody is on the same team. Put somebody on another one.' : ''; $('go').disabled = one; localStorage.setItem('bc_bots', JSON.stringify(s)); }
  $('count').value = [2, 3, 4].includes(was.count) ? was.count : 2; fill($('speed'), D.speeds.map((v) => [v, v + 'x']), was.speed || 1); maps(was.map); $('count').onchange = () => { maps($('map').value); check(); }; $('map').onchange = $('speed').onchange = check; check();
  $('bots').onsubmit = (e) => { e.preventDefault(); const s = state(); location.href = '/?' + new URLSearchParams({ test: 'bots', sides: s.sides.slice(0, s.count).map((q) => q.join('.')).join(), map: s.map, speed: s.speed }); };
})();
