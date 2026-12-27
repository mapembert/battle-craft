// The client: socket, menu and lobby, camera, and pixel rendering.
'use strict';
const S = window.SHARED, T = S.TILE;
const $ = (id) => document.getElementById(id);
const FINE = P3D.FINE; // canvas pixels per map unit
const cv = $('game'), ctx = cv.getContext('2d');
const BAR_H = 124; // the command bar under the map (CSS px), same as #bar
const TEST = new URLSearchParams(location.search).get('test');

let ws, myId = null, screen = 'menu', game = null, grid = null, ground = null, snap = null;
let snaps = [], offset = 0, units = [], routes = new Map(), sel = new Set(), groups = {}; // units: what is on the field this frame, smoothed between snapshots
let scale = 3, VW = 480, VH = 270;       // the map is drawn at VW x VH, then scaled up by a whole number
const cam = { x: 0, y: 0 }, keys = {};
let pan = null; // middle-mouse drag

// ---------- network ----------
const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
let moved = false; // this game went on in another tab
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = () => { toast(''); send({ t: 'hello', token: localStorage.getItem('bc_token'), name: $('name').value, was: +sessionStorage.getItem('bc_was') || 0, fresh: !!TEST }); };
  ws.onmessage = (ev) => onMsg(JSON.parse(ev.data));
  ws.onclose = () => { if (moved) return; if (screen !== 'game') show('menu'); /* a game stays on screen: the server keeps the place */ toast('Lost the server. Reconnecting...', true); setTimeout(connect, 1500); };
}
function onMsg(m) {
  switch (m.t) {
    case 'welcome':
      myId = m.id; sessionStorage.setItem('bc_was', m.id); if (screen === 'game' && !m.back && !TEST) { show('menu'); toast('That game is over'); } localStorage.setItem('bc_token', m.token); $('name').value = m.name;
      if (TEST) send({ ...Object.fromEntries(new URLSearchParams(location.search)), t: 'test', k: TEST });
      break;
    case 'lobby': renderLobby(m); show('lobby'); break;
    case 'start': begin(m); break;
    case 's': onSnap(m); break;
    case 'speed': onSpeed(m); break;
    case 'b': onSites(m.b); break;
    case 'e': eco = m; showEco(); break;
    case 'o': for (const r of m.o) if (r.length > 1) routes.set(r[0], { no: r[1], patrol: r[2] === 1, fight: r[2] === 2, pts: r[3], lead: r[4] }); else routes.delete(r[0]); break;
    case 'left': show('menu'); break;
    case 'note': toast(m.msg, false, m.good); SFX.play(m.good ? 'ready' : 'no'); break;
    case 'moved': moved = true; show('menu'); toast('The game went on in another tab. Refresh to use this one', true); break;
    case 'err': toast(m.msg); SFX.play('no'); break;
  }
}

// ---------- menu and lobby ----------
function show(s) {
  screen = s; volume(false); if (s === 'game') { ARCADE.stop(); MUSIC.start(); } else { MUSIC.stop(); if (!TEST) ARCADE.start(); } $('bTune').classList.toggle('hidden', s === 'game'); $('menu').classList.toggle('hidden', s !== 'menu' || !FRONT.entered); $('lobby').classList.toggle('hidden', s !== 'lobby'); for (const id of ['bar', 'res']) $(id).classList.toggle('hidden', s !== 'game');
  $('end').classList.add('hidden'); if (s !== 'game') { game = null; snap = null; }
}
let toastT = 0;
function toast(msg, stay, good) { $('toast').textContent = msg; $('toast').classList.toggle('good', !!good); clearTimeout(toastT); if (msg && !stay) toastT = setTimeout(() => toast(''), 3000); }
let asked = ''; // the room that has been told which force I played last
function renderLobby(m) {
  $('roomcode').textContent = m.code;
  const boss = m.host === myId, map = m.maps.find((x) => x.id === m.map);
  $('players').replaceChildren(...m.players.map((p, i) => {
    const li = document.createElement('li'); li.style.color = S.COLORS[i]; li.append('\u25a0 ' + p.name + (p.id === m.host ? ' (host)' : '')); const side = document.createElement('select'); side.className = 'team'; side.append(...[0, 1, 2, 3].map((k) => new Option('Team ' + (k + 1), k, false, k === p.team))); side.setAttribute('aria-label', 'Team of ' + p.name); side.disabled = !boss && p.id !== myId; side.onchange = () => send({ t: 'team', id: p.id, team: +side.value }); li.append(side);
    const f = document.createElement('select'), mineToo = p.id === myId; f.append(...m.forces.map(([k, name]) => new Option(name, k, false, k === p.force))); f.title = m.forces.find(([k]) => k === p.force)[2]; f.setAttribute('aria-label', 'Force of ' + p.name); f.disabled = !mineToo && !(boss && p.bot != null); f.onchange = () => { if (mineToo) localStorage.setItem('bc_force', f.value); send({ t: 'force', id: p.id, force: f.value }); }; li.append(f); /* robots or plants */ if (mineToo && asked !== m.code) { asked = m.code; const last = localStorage.getItem('bc_force'); if (last && last !== p.force) send({ t: 'force', id: myId, force: last }); }
    if (p.bot == null) return li;
    const l = document.createElement('select'), x = document.createElement('button'); l.append(...m.levels.map(([k, name]) => new Option(name + ' computer', k, false, k === p.level))); l.setAttribute('aria-label', 'Level of ' + p.name); l.disabled = !boss; l.onchange = () => send({ t: 'bot', i: p.bot, level: l.value }); li.append(l);
    if (boss) { x.textContent = 'Remove'; x.onclick = () => send({ t: 'bot', i: p.bot, out: true }); li.append(x); } return li;
  }));
  $('bBot').classList.toggle('hidden', !boss || m.full); $('mapDesc').textContent = map ? map.desc : '';
  $('map').replaceChildren(...m.maps.map((x) => new Option(`${x.name} (up to ${x.starts})`, x.id, false, x.id === m.map)));
  $('map').disabled = $('bStart').disabled = m.host !== myId;
}
$('name').value = localStorage.getItem('bc_name') || '';
$('name').onchange = () => { localStorage.setItem('bc_name', $('name').value); send({ t: 'name', name: $('name').value }); };
$('bHost').onclick = () => send({ t: 'create' }); fetch('/levels.json').then((r) => r.json()).then((l) => { for (const [level, name, does] of l) { const b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('small'); n.textContent = name; d.textContent = does; b.dataset.level = level; b.append(n, d); b.onclick = () => send({ t: 'solo', level }); $('levels').append(b); } }).catch(() => {}); $('bBot').onclick = () => send({ t: 'bot', add: true });
$('bJoin').onclick = () => send({ t: 'join', code: $('code').value });
$('code').onkeydown = (e) => { if (e.key === 'Enter') $('bJoin').click(); };
$('map').onchange = () => send({ t: 'map', map: $('map').value });
$('bStart').onclick = () => send({ t: 'start' });
$('bEndWatch').onclick = () => $('end').classList.add('hidden');
$('bLeave').onclick = $('bQuit').onclick = $('bEndLeave').onclick = () => { if (TEST) location.href = '/test'; else send({ t: 'leave' }); };
$('sSlow').onclick = () => { $('sSlow').blur(); pace(-1); }; $('sFast').onclick = () => { $('sFast').blur(); pace(1); }; $('speed').onclick = () => { $('speed').blur(); pace(0); };
MUSIC.sliders($('vol')); ARCADE.chooser($('vol')); CANDY.switches($('vol')); const volume = (on) => { $('vol').classList.toggle('hidden', !on); $('vol').classList.toggle('low', screen !== 'game'); $('bSound').setAttribute('aria-expanded', on); }; $('bSound').onclick = $('bTune').onclick = () => volume($('vol').classList.contains('hidden')); addEventListener('pointerdown', (e) => { if (!e.target.closest('#vol, #bSound, #bTune')) volume(false); });
addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') SFX.play('click'); });

// ---------- the map ----------
function begin(m) {
  game = m; grid = S.parseMap(m.map); snap = null; snaps = []; units = []; routes.clear(); groups = {}; aims.clear(); marks.length = wrecks.length = events.length = 0; shots.clear(); fx.clear(); CANDY.clear(); loads.clear(); ruins.length = 0; alarm = { t: -1e9 }; pick = null; eco = null; sites = m.nodes; laying = ''; box = null; order = null; aiming = ''; kinds = Object.keys(m.units); items = [...kinds, ...Object.keys(m.rules.research.list), 'missile']; dooms.length = pings.length = 0; fallen = new Set(m.seats.filter((s) => s.out).map((s) => s.seat)); fogStart(m.back); hideCard(); $('end').classList.add('hidden');
  ground = TERRAIN.map(grid, T);
  show('game'); resize(); mini.width = grid.w * 2; mini.height = grid.h * 2; miniBack = null; select([]);
  me = m.seats.find((s) => s.id === myId); panel();
  cam.x = (me.start.x + 0.5) * T - VW / 2; cam.y = (me.start.y + 0.5) * T - VH / 2; clampCam(); if (m.back) toast('Welcome back', false, true); if (fallen.has(me.seat) && !allies()) fogOff = true;
}
function clampCam() {
  const fit = (v, view, size) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)));
  cam.x = fit(cam.x, VW, grid.w * T); cam.y = fit(cam.y, VH, grid.h * T);
}
// zoom: how many screen pixels one art pixel takes. 0 = the usual one. Even numbers are the sharpest.
const ZOOMS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6]; let zoom = ZOOMS.find((z) => z === +localStorage.getItem('bc_zoom')) || 0, wheel = 0; const USUAL = 2.5;
function setZoom(z, x = innerWidth / 2, y = (innerHeight - BAR_H) / 2) { // keeps the spot under (x, y) where it is
  if (!game) return; const wx = cam.x + x / scale, wy = cam.y + y / scale; zoom = z; localStorage.setItem('bc_zoom', z); resize(); cam.x = wx - x / scale; cam.y = wy - y / scale; clampCam();
}
const zoomBy = (d, x, y) => { let i = ZOOMS.indexOf(scale) + d; setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i))], x, y); };
cv.addEventListener('wheel', (e) => { if (!game) return; e.preventDefault(); wheel += e.deltaMode ? e.deltaY * 40 : e.deltaY; if (Math.abs(wheel) >= 60) { zoomBy(wheel < 0 ? 1 : -1, e.clientX, e.clientY); wheel = 0; } }, { passive: false });
$('zIn').onclick = () => zoomBy(1); $('zOut').onclick = () => zoomBy(-1);
function resize() {
  const w = innerWidth, h = innerHeight - (screen === 'game' ? BAR_H : 0);
  const s = zoom || USUAL, vw = Math.ceil(w / s), vh = Math.ceil(h / s);
  if (s === scale && cv.width === vw * FINE && cv.height === vh * FINE) return;
  scale = s; $('zoom').textContent = `Zoom ${s}x`; VW = vw; VH = vh; cv.width = vw * FINE; cv.height = vh * FINE; ctx.setTransform(FINE, 0, 0, FINE, 0, 0);
  cv.style.width = vw * s + 'px'; cv.style.height = vh * s + 'px';
  ctx.imageSmoothingEnabled = false;
}

// ---------- the field: robots, smoothed between snapshots ----------
// Everything that happens on the field is timed by the game's own clock, in ms: it runs at the speed the host chose. Only the camera and the buttons use real time.
let rate = 1, gameMs = performance.now(), realMs = gameMs, retime = false, paceHost = null; const clock = () => { const n = performance.now(); gameMs += (n - realMs) * rate; realMs = n; return gameMs; };
const SPEEDS = S.SPEEDS, speedName = (v) => (v ? `${v}x` : 'Paused');
function onSpeed(m) { clock(); if (m.v !== rate) { rate = m.v; retime = true; } paceHost = m.host; const i = SPEEDS.indexOf(rate), may = m.host === myId; $('speed').textContent = rate ? `Speed ${speedName(rate)}` : 'Paused'; $('sSlow').disabled = !may || !i; $('sFast').disabled = !may || i === SPEEDS.length - 1; if (m.by != null && m.by !== myId) toast(`The host set the speed: ${speedName(rate)}`, false, true); }
let wasRate = 1; function pace(d) { // d: one step slower or faster; 0: pause, or go on
  if (paceHost !== myId) { SFX.play('no'); toast('Only the host can change the speed'); return; } const i = SPEEDS.indexOf(rate) + d, v = d ? SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i))] : rate ? 0 : wasRate; if (v === rate) return; if (rate) wasRate = rate; send({ t: 'speed', v }); SFX.play('click');
}
const DELAY = 3.2; // ticks behind the server, so there is always a next snapshot to move towards
let items = [], me = null, kinds = [], miniBack = null; const mini = $('mini'), aims = new Map(), marks = [];
const shots = new Map(), wrecks = [], events = [], FOE = '#ff5a4a', NAMES = ['Blue', 'Red', 'Green', 'Gold']; // shots: each robot's last one. events: what happened, waiting for the moment on screen to catch up
const lift = (kind) => { const d = UNITS.def[kinds[kind]]; return d.alt ? d.alt * 1.2 : 0; }; // a flyer's position is its body, so its ground spot is lower
const def = (u) => game.units[kinds[u.kind]];
function onSnap(m) {
  const at = clock() - m.k * 1000 / S.TICK; offset = snaps.length && !retime ? Math.min(offset + 0.5 * Math.max(1, rate * rate), at) : at; retime = false; // the fastest arrival is the truest clock
  snap = m; m.by = new Map(m.u.map((u) => [u[0], u])); snaps.push(m); for (const e of m.fx) if (e[0] === 'x') fall(e); else events.push(e); if (snaps.length > 8) snaps.shift();
}
function place(now) {
  if (!snaps.length) return; const k = (now - offset) * S.TICK / 1000 - DELAY * Math.max(1, rate); let i = snaps.length - 1; while (i > 0 && snaps[i].k > k) i--;
  const a = snaps[i], b = snaps[i + 1] || a, f = b === a ? 0 : Math.max(0, Math.min(1, (k - a.k) / (b.k - a.k)));
  while (events.length && events[0][1] <= k) happen(events.shift(), now, k);
  units = b.u.map((q) => { const p = a.by.get(q[0]) || q, turn = ((q[5] - p[5] + 384) & 255) - 128; return { id: q[0], kind: q[1], seat: q[2], x: p[3] + (q[3] - p[3]) * f, y: p[4] + (q[4] - p[4]) * f, a: (p[5] + turn * f) / 128 * Math.PI, moving: !!(q[6] & 1), hold: !!(q[6] & 2), patrol: !!(q[6] & 4), bare: !!(q[6] & 8), load: q[6] & 16 ? 'ore' : q[6] & 32 ? 'oil' : null, digging: !!(q[6] & 64), hacked: !!(q[6] & 128), rooted: !!(q[6] & 256), lurk: !!(q[6] & 512), hp: q[7], foe: q[8], cargo: q[9] || 0 }; });
  byId = new Map(units.map((u) => [u.id, u])); let lost = false; for (const id of sel) { const u = byId.get(id); if (u && !mine(u)) { sel.delete(id); lost = true; } } if (lost) panel(); /* hacked away, or given back */ for (const s of shots.values()) { const f = thing(s.foe); if (f) [s.x, s.y] = heart(f); }
}
let byId = new Map();
// ---------- effects and where their sounds come from ----------
function ear(x, y, far) { // how a sound at this place reaches you: from the left or right, quieter to the sides and gone `far` map units off screen
  const dx = (x - cam.x) / VW * 2 - 1, dy = (y - cam.y) / VH * 2 - 1, off = Math.hypot(Math.max(0, Math.abs(dx) - 1) * VW / 2, Math.max(0, Math.abs(dy) - 1) * VH / 2); return off >= far ? null : { pan: Math.max(-1, Math.min(1, dx)) * 0.7, vol: (1 - 0.3 * Math.min(1, Math.hypot(dx, dy) / 1.4)) * (1 - off / far) };
}
const say = (name, x, y, far = 60) => { const q = ear(x, y, far); if (q) SFX.play(name, q); }, fx = FX.make(say, (x, y) => { const q = ear(x, y, 80); return q ? q.vol : 0; });
const middle = (f) => (f.bld ? { x: f.x, y: f.y, z: f.size * 0.5 } : def(f).air ? { x: f.x, y: f.y + lift(f.kind), z: lift(f.kind) } : { x: f.x, y: f.y, z: def(f).size * 0.7 }), whereIs = (id) => () => { const f = thing(id); return f ? middle(f) : null; }; // the middle of what you see, as a spot on the ground and a height
const fullOf = (s) => { const d = game.buildings[s.kind]; return (s.tier && d.upgrades && d.upgrades[s.tier - 1] && d.upgrades[s.tier - 1].health) || d.health; }; // a building's whole health
const loads = new Map(); // what my workers carried in the last frame
function pains(now) { // who lost health since the last frame, and who brought something home
  for (const u of units) if (mine(u) && def(u).gathers) { const was = loads.get(u.id); if (was && !u.load && u.hp > 0) CANDY.pop('+' + game.economy.trip[was], u.x, u.y, 12, was === 'ore' ? '#ffb43c' : '#9adbb0'); loads.set(u.id, u.load); }
  for (const u of units) { const p = middle(u); CANDY.hit(u.id, u.hp, def(u).health, p.x, p.y, p.z, enemy(u), now); } for (const s of sites) if (s.bld && !s.state && !s.up) CANDY.hit(s.id, s.hp, fullOf(s), s.x, s.y, s.size, enemy(s), now);
}
function lamps(seen, sec) { // what gives light: robots and buildings a little, shots and fires a lot
  const l = fx.lamps(), x0 = cam.x - 90, x1 = cam.x + VW + 90, y0 = cam.y - 90, y1 = cam.y + VH + 90; for (const u of seen) { const r = def(u).size; l.push([u.x, u.y + lift(u.kind) - r * 0.5, 20 + r * 3.6, 0.8, null]); }
  for (const s of sites) { if (s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1 || s.state === 1) continue; if (!s.bld) { if (!s.pump) l.push(s.type === 'ore' ? [s.x, s.y - 4, 30, 0.5, '#ff9a3a'] : [s.x, s.y, 26, 0.4, null]); continue; } l.push([s.x, s.y - s.size * 0.5, 30 + s.size * 3.4, s.state ? 0.6 : 0.95, '#ffcf8a']); if (s.hp < 67 && !s.state) l.push([s.x, s.y - s.size * 0.6, 24 + s.size * 3, 0.55 + 0.25 * Math.sin(sec * 17 + s.id) * Math.sin(sec * 7), '#ff6a2a']); if (s.state === 2) l.push([s.x, s.y - 6, 40, 0.4, '#bfe8ff']); }
  for (const d of dooms) if (d.x >= 0) l.push([d.x, d.y, 120, 0.6, FOE]); return l;
}
function ambient(u, sec, dt) { // dust behind heavy robots, a Titan's footsteps, smoke from the badly damaged
  const d = def(u), id = kinds[u.kind], p = middle(u), bad = u.hp < 25; if (u.hp < 50 && Math.random() < dt * (bad ? 7 : 2.5)) fx.hurt(p.x, p.y, p.z, bad); if (!u.moving || d.air) return;
  const plant = UNITS.def[id].plant, stride = UNITS.def[id].stride; if (stride) { const n = (sec + u.id * 0.37) / stride * 2; if (Math.floor(n) !== Math.floor(n - dt / stride * 2)) { fx.dust(u.x, u.y, id === 'titan' || id === 'oldroot' || id === 'queen' ? 5 : 2, d.size * 0.6); say(plant === 'bug' ? 'scuttle' : plant ? 'tread' : id === 'titan' ? 'stomp' : 'step', u.x, u.y, 40); } } else if (d.size >= 10 && Math.random() < dt * d.speed * 0.07) fx.dust(u.x - Math.cos(u.a) * d.size * 0.7, u.y - Math.sin(u.a) * d.size * 0.5);
}
function happen(e, now, k) { // see snapshot() in sim.js for what each event holds
  const t = now - (k - e[1]) * 1000 / S.TICK;
  if (e[0] === 's' && e[4] != null) { const b = sites.find((s) => s.id === e[2]), f = thing(e[3]); if (!b || !f) return; if (me && (b.seat === me.seat || f.seat === me.seat)) MUSIC.heat(); const p = heart(f), L = Math.hypot(p[0] - b.x, p[1] - b.y) || 1, from = [b.x + (p[0] - b.x) / L * 12, b.y - 5 + (p[1] - b.y) / L * 7]; (b.volley = b.volley || []).push({ t, kind: kinds[e[4]], from, to: p, foe: e[3] }); fx.shot(kinds[e[4]], { x: from[0], y: from[1] + 5, z: 5 }, whereIs(e[3])); }
  else if (e[0] === 's') { const u = byId.get(e[2]), f = thing(e[3]), gun = !u && sites.find((s) => s.id === e[2]); if (me && [u, f, gun].some((q) => q && q.seat === me.seat) && !(u && f && u.seat === f.seat)) MUSIC.heat(); /* my side is fighting */ if (gun && f) { gun.shot = { t, to: heart(f), foe: e[3] }; const g = GUNS[gun.kind], p = heart(f), L = Math.hypot(p[0] - gun.x, p[1] - gun.y) || 1; fx.shot(gun.kind, { x: gun.x + (p[0] - gun.x) / L * g.out, y: gun.y + (p[1] - gun.y) / L * g.out * 0.7, z: g.up }, whereIs(e[3])); } if (!u) return; const [x, y] = f ? heart(f) : [u.x, u.y], old = shots.get(u.id); shots.set(u.id, { t, foe: e[3], x: f || !old ? x : old.x, y: f || !old ? y : old.y }); fx.shot(kinds[u.kind], middle(u), whereIs(e[3])); }
  else if (e[0] === 'd') { const [, , id, kind, seat, x, y, a] = e, r = a / 128 * Math.PI; wrecks.push({ t, kind, seat, x, y, face: Math.round(BLD.aimAt(Math.cos(r), Math.sin(r)) / 45) * 45 }); shots.delete(id); aims.delete(id); { const h = lift(kind); const k = game.units[kinds[kind]]; const plant = UNITS.def[kinds[kind]].plant; fx.death(k.size, x, y + h, h, S.COLORS[seat], plant); fx.after(h ? 0.12 : 0.04, () => fx.shatter(CANDY.robot(kinds[kind], S.COLORS[seat]), x, y + h, h, k.size >= 15 ? 1.7 : k.size >= 10 ? 1.3 : 1, plant)); CANDY.gone(id, k.health, x, y + h, h + k.size, !mate(seat)); } if (sel.delete(id)) panel(); } // eight directions are enough for a wreck
  else if (e[0] === 'n') { const n = sites.find((s) => s.id === e[2]); if (!n) return; n.left = e[3]; say('dig', n.x, n.y, 40); if (n.type === 'ore') fx.chips(n.x, n.y); if (!n.left && n.type === 'ore') { sites = sites.filter((s) => s !== n); if (pick === n) choose(null); } else if (pick && (pick === n || pick.id === n.pump)) panel(); }
  else if (e[0] === 'l') { const b = sites.find((s) => s.id === e[3]); if (b) fx.lights(b.size, b.x, b.y, '#4fdcff'); if (own(b)) { SFX.play('upgrade'); toast('Upgraded: ' + game.buildings[b.kind].tiers[b.tier], false, true); } }
  else if (e[0] === 'r') { if (e[2] === me.seat) { const n = eco ? eco.tech[e[3]] : 0; SFX.play('tech'); toast(`${studyName(e[3]).name} research finished`, false, true); } }
  else if (e[0] === 'a') { if (e[2] === me.seat) { SFX.play('ready'); toast('Missile ready. Select a Cipher and use its Tag Laser (M) on the target', false, true); } }
  else if (e[0] === 'k') { dooms.push({ id: e[3], seat: e[2], by: e[7], x: e[4], y: e[5], end: t + (e[6] - e[1]) * 1000 / S.TICK }); SFX.play('siren'); toast(e[2] === me.seat ? 'Marking the target. Keep the Cipher safe' : `${nameOf(e[2])} is marking a target for a Doomsday Missile!`, false, e[2] === me.seat); }
  else if (e[0] === 'h') { const i = dooms.findIndex((d) => d.id === e[3]); if (i >= 0) dooms.splice(i, 1); toast(e[2] === me.seat ? 'The strike was called off. The missile is still ready' : 'The missile strike was stopped', false, e[2] !== me.seat); }
  else if (e[0] === 'j') { let d = dooms.find((q) => q.id === e[3]); if (!d) dooms.push(d = { id: e[3], seat: e[2] }); Object.assign(d, { x: e[4], y: e[5], end: t + (e[6] - e[1]) * 1000 / S.TICK, flying: true }); const s = sites.find((q) => q.id === e[7]); if (s) { s.launch = t; for (let i = 0; i < 16; i++) fx.after(i * 0.06, () => fx.dust(s.x, s.y, 4, 16)); } SFX.play('siren'); if (s) say('launch', s.x, s.y, 500); toast(e[2] === me.seat ? 'Missile launched' : 'Doomsday Missile launched! Move away!', false, e[2] === me.seat); }
  else if (e[0] === 'z') { for (let i = dooms.length - 1; i >= 0; i--) if (dooms[i].flying && dooms[i].end < t + 500) dooms.splice(i, 1); fx.nuke(e[2], e[3]); say('doom', e[2], e[3], 1500); if (ear(e[2], e[3], 60)) { flash = t; CANDY.crack(t); } for (let i = 0; i < 12; i++) MUSIC.heat(); }
  else if (e[0] === 'm') { if (e[2] === me.seat) { toast(e[3]); SFX.play('no'); } }
  else if (e[0] === 'b') { if (me && e[2] === me.seat) SFX.play('built'); fx.after(0.25, () => { const u = byId.get(e[3]); if (u && mine(u) && performance.now() - spokeAt > 2500) answer('select', u); if (u) fx.lights(def(u).size, u.x, u.y + lift(u.kind), '#74f05a', 5); }); }
  else if (e[0] === 'c') { const b = sites.find((s) => s.id === e[3]); if (b) { fx.lights(b.size, b.x, b.y, '#74f05a'); fx.dust(b.x, b.y, 8, b.size); } if (own(b)) { SFX.play('ready'); toast(siteName(b) + ' finished', false, true); } }
  else if (e[0] === 'p') { pings.push({ seat: e[2], x: e[3], y: e[4], t: now }); SFX.play('look'); if (e[2] !== me.seat) toast(`${nameOf(e[2])}: look here! (Space goes there)`, false, true); }
  else if (e[0] === 'q') { fallen.add(e[2]); if (e[2] === me.seat && !game.watch) { if (allies()) toast('Your last building is gone. Your team fights on: you can still watch and show places', true); else finish(false, e[3]); } else toast(`${nameOf(e[2])} is out of the game`, false, true); }
  else if (e[0] === 'v') { if (game.watch) finish(true, e[3], e[2]); else if (e[2] >= 0 && mate(e[2])) finish(true, e[3]); else if (fallen.has(me.seat) && game.seats.some((s) => s !== me && mate(s.seat))) finish(false, e[3]); else { endTable(e[3]); if (e[2] >= 0) toast(`${nameOf(e[2])} has won`, true, true); } }
  else if (e[0] === 'w') toast(e[2] < 0 ? 'Nobody is left standing' : `${NAMES[e[2]]} wins with ${e[3]} left`, true, e[2] === me.seat);
}

// ---------- losing buildings, and the end ----------
const pings = [], mate = (seat) => !!me && (seat === me.seat || game.seats[seat].team === me.team), allies = () => game.seats.some((s) => s !== me && mate(s.seat) && !fallen.has(s.seat)); let fallen = new Set(); // pings: places a team mate shows; mate: is that seat on my team; allies: is anybody of my team left; fallen: seats that are out
const dooms = []; let flash = -1e9; // dooms: strikes being marked or on their way; x is -1 when you can't see where. flash: the last missile to land on screen
const ruins = []; let alarm = { t: -1e9 }; // ruins: fallen buildings, for as long as they show. alarm: the last time and place my buildings were hit
const nameOf = (seat) => { const n = game.seats[seat].name || 'Player'; return n === NAMES[seat] ? n : `${n} (${NAMES[seat]})`; }, thing = (id) => byId.get(id) || sites.find((s) => s.bld && s.id === id);
function fall(e) { const [, , id, kind, seat, x, y, tier] = e, size = game.buildings[kind].size; ruins.push({ t: clock(), tier, id, kind, seat, x, y, size }); fx.collapse(size, x, y, S.COLORS[seat], BLD.plant(kind)); for (const [k, at] of [0.1, 0.45].entries()) fx.after(at, () => fx.shatter(CANDY.building(kind, tier, S.COLORS[seat]).filter((_, i) => i % 2 === k), x, y, 0, 1.6, BLD.plant(kind))); if (own({ bld: true, seat })) toast(`${game.buildings[kind].name} destroyed`); }
const GUNS = { turret: { fx: 'shot', up: 14, out: 11 }, flak: { fx: 'flak', up: 15, out: 9 }, siege: { fx: 'lob', up: 18, out: 16 }, lasher: { fx: 'lash', up: 16, out: 6 }, dartbloom: { fx: 'darts', up: 14, out: 6 }, mortar: { fx: 'pod', up: 18, out: 9 }, stinger: { fx: 'needles', up: 18, out: 7 }, needler: { fx: 'needles', up: 15, out: 7 }, boiler: { fx: 'boil', up: 18, out: 11 } }; // up, out: where the shot leaves the gun
function endTable(l) { // how everybody did, see scores() in sim.js
  if (!l) return; const row = (cells, tag, color) => { const r = document.createElement('tr'); for (const c of cells) { const d = document.createElement(tag); d.textContent = c; if (color) d.style.color = color; r.append(d); } return r; };
  $('endTable').replaceChildren(row(['Player', 'Gathered', 'Built', 'Lost', 'Destroyed', 'Buildings razed'], 'th'), ...l.map(([seat, ...n]) => row([game.seats[seat].name + (game.seats[seat].level ? ` (${game.seats[seat].level})` : '') + (new Set(game.seats.map((s) => s.team)).size < game.seats.length ? `, team ${game.seats[seat].team + 1}` : ''), ...n.map((v) => v.toLocaleString())], 'td', S.COLORS[seat])));
}
function finish(won, l, by) { endTable(l); // by: the seat that won, when only watching
  if (!won) fogOff = true; $('end').classList.toggle('lost', !won); const team = by >= 0 ? game.seats.filter((s) => s.team === game.seats[by].team).map((s) => s.name.toUpperCase()) : []; $('endTitle').textContent = by == null ? (won ? 'VICTORY' : 'DEFEAT') : team.length ? `${team.join(' + ')} WIN${team.length > 1 ? '' : 'S'}` : 'NOBODY WINS'; const secs = Math.floor(snap.k / S.TICK); $('endText').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}. ` + (won ? 'Every enemy base has been destroyed.' : 'Your last building has been destroyed.'); $('end').classList.remove('hidden'); SFX.play(won ? 'win' : 'lost'); }
function hitAlarm(b, now) { if (now - alarm.t > 12000) { toast('Your base is under attack'); SFX.play('alarm'); alarm = { t: now, x: b.x, y: b.y }; } }
function ruin(r, ox, oy, age, sec) { // it drops into its own dust while the blasts go off, then lies there and fades
  const x = ox + r.x, y = oy + r.y, down = Math.min(1, age / 0.9), c = S.COLORS[r.seat];
  if (down < 1) { ctx.save(); ctx.beginPath(); ctx.rect(x - 60, y - 120, 120, 120 + r.size * 0.75); ctx.clip(); BLD.draw(ctx, { id: r.kind, from: r.tier - 1, to: r.tier, p: 1 }, c, x + Math.sin(age * 60), y + down * down * r.size * 1.8, sec); ctx.restore(); }
  if (age > 0.35) { ctx.globalAlpha = Math.min(1, (age - 0.35) * 2, Math.max(0, (14 - age) / 3)); const i = r.size < 12 ? 0 : r.size < 17 ? 1 : 2; BLD.draw(ctx, { id: { bug: 'husk', plant: 'stump' }[BLD.plant(r.kind)] || 'rubble', from: i - 1, to: i, p: 1 }, c, x, y, sec); ctx.globalAlpha = 1; }
  if (!BLD.plant(r.kind)) for (let k = 0; k < 6; k++) if (age > k * 0.13) UNITS.boom(ctx, x + (P3D.hash(k, r.id, 1) - 0.5) * r.size * 2, y - P3D.hash(k, r.id, 2) * r.size, age - k * 0.13, r.size * 0.75);
}
function burn(s, x, y, sec) { // fires on a damaged building: more of them the worse it is
  const n = s.hp > 66 ? 0 : s.hp > 33 ? 2 : 4, r = game.buildings[s.kind].size;
  for (let k = 0; k < n; k++) { const X = x + (P3D.hash(k, s.id, 1) - 0.5) * r * 1.6, Y = y - r * 0.2 - P3D.hash(k, s.id, 2) * r * 0.8;
    for (let j = 0; j < 7; j++) { const a = (sec * 1.6 + P3D.hash(j, k, 3)) % 1, w = a < 0.5 ? 2 : 1; px(X + (P3D.hash(j, k, 4) - 0.5) * 6 * (1 - a), Y - a * 9, ['#fff0a8', '#ffb43c', '#ff6a2a', '#a03418'][Math.floor(a * 4)], w, w); }
    for (let j = 0; j < 4; j++) { const a = (sec * 0.5 + j / 4 + k * 0.13) % 1; px(X + a * 7, Y - 8 - a * 20, `rgba(50,46,52,${0.55 * (1 - a)})`, 3, 3); } }
}

// ---------- buildings, ore and oil ----------
let sites = [], pick = null, eco = null, queueKey = '', laying = '', menuKey = ''; // laying: the kind of building being placed. sites: buildings, seams and wells. pick: the one selected (never together with robots). eco: my money and what my buildings are doing
const own = (b) => !!(b && b.bld && me && b.seat === me.seat), roleOf = (kind) => game.buildings[kind].role, myKind = (role) => game.rules.forces[me.force].kinds[role], folk = () => ({ overgrowth: 'plants', swarm: 'insects' }[me.force] || 'robots'), studyName = (k) => ({ ...game.rules.research.list[k], ...((game.rules.forces[me.force].research || {})[k] || {}) }), base = () => sites.find((b) => own(b) && roleOf(b.kind) === 'hq'), siteName = (s) => (s.bld ? (game.buildings[s.kind].tiers || [])[s.tier] || game.buildings[s.kind].name : s.type === 'ore' ? 'Ore seam' : 'Oil well');
function onSites(l) { // the buildings I can see, see sites() in sim.js
  const old = new Map(sites.map((s) => [s.id, s])), wells = new Map();
  const made = l.map(([id, kind, seat, x, y, tier, done, state, node, hp, up, foe, inside]) => { if (node && state !== 1) wells.set(node, id); const was = old.get(id); if (was && hp < was.hp && own(was)) hitAlarm(was, clock()); return Object.assign(was || { id, bld: true }, { hp, up, foe, inside, size: game.buildings[kind].size, kind, seat, x, y, tier, done, state }, S.foot(game.buildings[kind].size)); });
  sites = [...made, ...sites.filter((s) => !s.bld)]; for (const n of sites) if (!n.bld) n.pump = wells.get(n.id) || 0;
  if (pick && !sites.includes(pick)) choose(null); else if (pick) panel(); else menu();
  if (game && $('cMark')) $('cMark').classList.toggle('off', !canMark()); // a missile got ready or left
}
const KEYS = 'QERTGZCYUJKLMNO', ORDER = ['supply', 'gas', 'barracks', 'refinery', 'hq', 'turret', 'flak', 'armory', 'radar', 'factory', 'repair', 'airfield', 'siege', 'bunker', 'silo'], owns = (needs) => Object.entries(needs || {}).every(([k, l]) => sites.some((b) => own(b) && roleOf(b.kind) === k && b.state === 0 && b.tier + 1 >= l)), needText = (needs) => 'Needs a ' + Object.entries(needs).map(([k, l]) => (l > 1 ? `level ${l} ` : '') + game.buildings[myKind(k)].name).join(' and a '), UPKEY = 'V', nextTier = (b) => (own(b) && b.state === 0 && (game.buildings[b.kind].upgrades || [])[b.tier]) || null, makes = (b) => own(b) && b.state === 0 && Object.values(game.units).some((u) => u.time && u.at === game.buildings[b.kind].name);
function choices() { // what the Q, E, R... buttons offer: buildings for workers, robots for a building
  if (!game || !me) return []; const list = (o, ok) => Object.keys(o).filter((k) => o[k].time && ok(o[k])).map((k) => ({ kind: k, d: o[k] }));
  const next = nextTier(pick); if (pick) return [...arming(), ...studies(), ...(makes(pick) ? Object.entries(game.units).filter(([, d]) => d.at === game.buildings[pick.kind].name).map(([kind, d]) => ({ kind, d, bot: true, locked: !d.time || d.level > pick.tier + 1 })).sort((a, b) => a.d.level - b.d.level || a.d.ore + a.d.oil - b.d.ore - b.d.oil) : []), ...(next ? [{ kind: 'up', up: true, d: { ...next, bandwidth: 0, name: pick.up ? 'Cancel upgrade' : 'Upgrade', does: `Turns it into a ${game.buildings[pick.kind].tiers[pick.tier + 1]}: tougher, ${makes(pick) && roleOf(pick.kind) !== 'hq' ? `and it unlocks level ${pick.tier + 2} ${folk()}` : next.holds ? `with room for ${next.holds} small robots` : next.weapon ? 'with a stronger gun and more range' : next.bandwidth ? `and it gives ${next.bandwidth} bandwidth` : 'and it unlocks better upgrades elsewhere'}.` } }] : [])]; // weakest first, with the ones still locked
  return sel.size && diggers().length === sel.size ? list(game.buildings, (d) => d.force === me.force).sort((a, b) => ORDER.indexOf(a.d.role) - ORDER.indexOf(b.d.role)).map((c) => ({ ...c, site: true })) : [];
}
const loading = () => !!eco && eco.b.some((q) => pick && q[0] === pick.id && q[1].length > 0), arming = () => (own(pick) && !pick.state && pick.kind === game.rules.missile.at && eco ? [{ kind: 'missile', bot: true, study: true, arm: true, d: { ...game.rules.missile, bandwidth: 0, level: 1 } }] : []); // the silo's one button
function studies() { // what the selected building can research: the next level of each thing
  const R = game.rules.research; if (!own(pick) || pick.state || roleOf(pick.kind) !== R.at || !eco) return [];
  return Object.entries(R.list).map(([kind]) => [kind, studyName(kind)]).map(([kind, r]) => { const n = eco.tech[kind], next = r.levels[n]; return { kind, bot: true, study: true, done: !next, d: { ore: 0, oil: 0, ...next, bandwidth: 0, level: n + 1, name: next ? `${r.name} ${n + 1}` : `${r.name} complete`, does: r.does } }; });
}
const lacks = (d) => (!eco || eco.ore < d.ore ? 'Not enough ore' : eco.oil < d.oil ? 'Not enough oil' : pick && d.bandwidth && eco.used + d.bandwidth > eco.cap ? `Not enough bandwidth: build a ${game.buildings[myKind('supply')].name}` : '');
function whyNot(c) { // '' if it can be made right now
  if (c.arm) return pick.tier ? 'A missile is ready' : loading() ? 'That is being worked on already' : lacks(c.d); if (c.up && pick.up) return ''; if (c.done) return 'That is fully researched'; if (c.study && eco.b.some((q) => q[1].some((k) => items[k] === c.kind))) return 'That is being worked on already'; if (!c.bot && c.d.needs && !owns(c.d.needs)) return needText(c.d.needs); if (c.study && c.d.needs && !owns(c.d.needs)) return needText(c.d.needs); if (c.locked) return `${c.d.name} is locked: it needs a level ${c.d.level} ${game.buildings[pick.kind].name}`; const b = pick && eco && eco.b.find((q) => q[0] === pick.id);
  return lacks(c.d) || (!c.up && b && b[1].length >= game.economy.queue ? 'That building has enough to do' : '');
}
function facade(kind, tier) { const c = document.createElement('canvas'), v = BLD.paint(kind, tier - 1, tier, 1, 0, S.COLORS[me.seat]); c.width = v.w; c.height = v.h; c.getContext('2d').drawImage(v.cv, 0, 0); return c; }
const portrait = (kind) => trim(face(kind));
function trim(c, W = 66, H = 54) { // a picture without the empty space round it, no bigger than W x H
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const o = document.createElement('canvas'), k = Math.min(1, W / (x1 - x0 + 1), H / (y1 - y0 + 1)); o.width = Math.max(1, x1 - x0 + 1); o.height = Math.max(1, y1 - y0 + 1); o.getContext('2d').drawImage(c, -x0, -y0); o.style.width = o.width * k + 'px'; o.style.height = o.height * k + 'px'; return o;
}
const stand = (k) => (me.force === 'robots' ? { weapons: 'rocket', armour: 'shield' }[k] || 'worker' : me.force === 'swarm' ? { weapons: 'nipper', armour: 'scarab' }[k] || 'ladybug' : { weapons: 'thornling', armour: 'briar' }[k] || 'sprig');
function icon(kind) { // a robot's portrait, or for research the robot it helps
  if (kind === 'missile') return trim(facade('silo', 1));
  return portrait(kinds.includes(kind) ? kind : stand(kind));
}
function siteButton(c, i) { const b = document.createElement('button'), k = document.createElement('b'), p = facade(c.kind, 0), v = trim(p, 50, 42); b.className = 'site'; k.textContent = KEYS[i]; b.append(v, k); b.setAttribute('aria-label', c.d.name); return b; }
// the card over the buttons: what it is, what it costs, and why it can't be had yet
const HITS = { ground: 'ground', air: 'flyers', both: 'ground and flyers' }; let carded = null; function hideCard() { carded = null; $('card').classList.add('hidden'); }
function showCard(c, el) {
  carded = { c, el }; const card = $('card'), add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; card.append(e); return e; }; card.replaceChildren(); add('h3', c.d.name);
  const cost = add('div', '', 'cost'); for (const [type, v, have] of [['ore', c.d.ore, eco && eco.ore], ['oil', c.d.oil, eco && eco.oil], ['band', c.d.bandwidth && pick ? c.d.bandwidth : 0, 1e9]]) if (v && !(c.up && pick.up)) { const e = document.createElement('em'), i = document.createElement('i'); i.className = type; if (have < v) e.className = 'short'; e.append(i, v + ' ' + (type === 'band' ? 'bandwidth' : type)); cost.append(e); } if (c.d.time && !(c.up && pick.up)) { const e = document.createElement('em'); e.textContent = c.d.time + ' s'; cost.append(e); }
  add('p', c.up && pick.up ? 'Stops the upgrade and gives everything back.' : c.d.does); const w = c.d.weapon; if (w && w.damage) add('p', `${w.damage} damage every ${w.every} s, range ${w.range}, hits ${HITS[w.hits]}`); if (c.bot && !c.study) add('p', `Health ${c.d.health}, speed ${c.d.speed}`); else if (c.site) add('p', `Health ${c.d.health}${c.d.bandwidth ? `, gives ${c.d.bandwidth} bandwidth` : ''}`);
  if (c.d.roots) add('p', `Standing still for a second it takes root: ${c.d.roots.armour} more armour, and more reach`);
  if (c.d.litter) add('p', `${c.d.litter} hatch for this price`); if (c.d.lurks) add('p', `Can't be seen after standing still for ${c.d.lurks} seconds, except by scouts and towers that find hidden robots`); if (c.d.lays) add('p', `In battle a new ${game.units[c.d.lays.kind].name} hatches every ${c.d.lays.every} seconds, up to ${c.d.lays.most} at a time`);
  const why = whyNot(c); if (why) add('p', why, 'why'); card.classList.remove('hidden'); const r = el.getBoundingClientRect(); card.style.left = Math.max(8, Math.min(innerWidth - 310, r.left + r.width / 2 - 150)) + 'px';
}
function botButton(c, i) { // a picture, the name, what it costs and its key
  const b = document.createElement('button'), n = document.createElement('span'), cost = document.createElement('small'), k = document.createElement('b'); b.className = 'bot' + (c.locked ? ' locked' : ''); n.textContent = c.d.name;
  if (c.done) cost.textContent = 'Done'; else if (c.locked) cost.textContent = 'Level ' + c.d.level; else { k.textContent = c.up ? UPKEY : KEYS[i]; if (!(c.up && pick.up)) for (const [type, v] of [['ore', c.d.ore], ['oil', c.d.oil]]) if (v) { const s = document.createElement('i'), t = document.createElement('em'); s.className = type; t.className = type; t.textContent = v; cost.append(s, t); } }
  const pic = document.createElement('div'); pic.className = 'pic'; pic.append(c.up ? trim(facade(pick.kind, pick.tier + 1)) : icon(c.kind)); if (c.up) b.classList.add('up'); b.append(pic, n, cost, k); return b;
}
function choice(i) { // i: a place in the row, or 'up'
  const c = i === 'up' ? choices().find((q) => q.up) : choices()[i]; if (!c || (c.up && i !== 'up')) return; const why = whyNot(c); if (why) { toast(why); SFX.play('no'); return; }
  if (c.up) send({ t: 'cmd', k: pick.up ? 'cancel' : 'upgrade', at: pick.id, up: true }); else if (pick) send({ t: 'cmd', k: 'build', at: pick.id, kind: c.kind }); else { laying = laying === c.kind ? '' : c.kind; aiming = ''; panel(); }
}
function menu() {
  const l = choices(), stop = own(pick) && pick.state > 0; if (!l.length) laying = ''; const key = [l.map((c) => c.kind + !!c.locked + (c.study ? c.d.level + '' + c.done : '') + (c.up ? pick.kind + pick.tier + !!pick.up : '')).join(), stop, me && me.seat].join('|');
  if (key !== menuKey) { menuKey = key; hideCard(); $('make').replaceChildren(...l.map((c, i) => { if (c.site) { const b = siteButton(c, i); b.onclick = () => { b.blur(); choice(i); }; return b; } if (c.bot) { const b = botButton(c, i); b.onclick = () => { b.blur(); choice(i); }; return b; } if (c.up) { const b = botButton(c, i); b.onclick = () => { b.blur(); choice('up'); }; return b; } const b = document.createElement('button'), s = document.createElement('small'); s.textContent = `${c.d.ore} ore${c.d.oil ? `, ${c.d.oil} oil` : ''}, ${c.d.time} s`; b.append(`${c.d.name} (${KEYS[i]})`, document.createElement('br'), s); b.title = c.d.does; b.onclick = () => { b.blur(); choice(i); }; return b; }));
    if (stop) { const b = document.createElement('button'); b.textContent = 'Cancel it'; b.title = 'Gives back everything it cost'; b.onclick = () => { if (pick) send({ t: 'cmd', k: 'cancel', at: pick.id }); }; $('make').append(b); } }
  [...$('make').children].forEach((b, i) => { if (l[i]) { const c = l[i], why = whyNot(c); b.classList.toggle('poor', !!why); b.setAttribute('aria-disabled', !!why); b.title = ''; b.onmouseenter = () => showCard(choices()[i] || c, b); b.onmouseleave = hideCard; if (c.bot || c.up) { for (const e of b.querySelectorAll('em')) e.classList.toggle('short', !eco || eco[e.className.split(' ')[0]] < c.d[e.className.split(' ')[0]]); } b.classList.toggle('on', laying === l[i].kind); } }); if (carded && carded.el.isConnected) { const c = l.find((q) => q.kind === carded.c.kind); if (c) showCard(c, carded.el); }
}
function spotFor(kind, x, y) { // where the building being placed would stand, and whether it fits (the server checks again)
  if (roleOf(kind) === 'gas') { const n = sites.filter((s) => s.type === 'oil' && !s.pump && s.left > 0 && !sites.some((b) => b.state === 1 && b.x === Math.round(s.x) && b.y === Math.round(s.y))).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; return n && Math.hypot(n.x - x, n.y - y) < 30 ? { x: n.x, y: n.y, ok: true } : { x, y, ok: false }; }
  return S.plot(grid, sites.filter((s) => !s.bld), sites.filter((s) => s.bld), game.buildings[kind].size, x, y);
}
function lay(x, y, add) {
  const p = spotFor(laying, x, y), why = lacks(game.buildings[laying]) || (p.ok ? '' : roleOf(laying) === 'gas' ? `The ${game.buildings[laying].name} has to stand on a free oil well` : 'There is no room for that here'); if (why) { toast(why); SFX.play('no'); return; }
  send({ t: 'cmd', k: 'place', ids: [...sel], kind: laying, x: p.x, y: p.y, add: !!add }); SFX.play('place'); if (!add) { laying = ''; panel(); }
}
let lines = null; function gridPattern() { // one square's worth of slanted lines, repeated over the view
  const w = S.SQ.x * 2 * FINE, h = S.SQ.y * 2 * FINE, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.fillStyle = '#d8ecff'; for (let x = 0; x < w; x++) { const y = Math.floor(x / 2); g.fillRect(x, y, 1, 1); g.fillRect(x, h - 1 - y, 1, 1); } return ctx.createPattern(c, 'repeat');
}
function square(x, y, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - S.SQ.x + 0.5, y); ctx.lineTo(x, y - S.SQ.y + 0.25); ctx.lineTo(x + S.SQ.x - 0.5, y); ctx.lineTo(x, y + S.SQ.y - 0.25); ctx.fill(); }
function drawGrid(ox, oy, p) { // while placing: a light grid, the squares in use, and the ones this would take
  lines = lines || gridPattern(); ctx.save(); ctx.globalAlpha = 0.16; const X = ox + grid.w * T / 2, Y = oy + grid.h * T / 2; ctx.translate(X, Y); ctx.scale(1 / FINE, 1 / FINE); ctx.fillStyle = lines; ctx.fillRect(-X * FINE, -Y * FINE, VW * FINE, VH * FINE); ctx.restore();
  for (const s of sites) if (s.bld) for (const c of S.snap(grid, s.size, s.x, s.y).cells) square(ox + c.x, oy + c.y, 'rgba(255,180,60,0.13)');
  for (const c of p.cells || S.snap(grid, game.buildings[laying].size, p.x, p.y).cells) square(ox + c.x, oy + c.y, (p.cells ? c.ok : p.ok) ? 'rgba(116,240,90,0.38)' : 'rgba(255,70,50,0.45)');
}
const ghostCv = document.createElement('canvas');
function ghost(kind, color, x, y, bad) { // a see-through building, red where it can't go
  const v = BLD.sprite({ id: kind, from: -1, to: 0, p: 1 }, color, 0), g = ghostCv.getContext('2d'); ghostCv.width = v.w; ghostCv.height = v.h; g.drawImage(v.cv, 0, 0); if (bad) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,50,40,0.6)'; g.fillRect(0, 0, v.w, v.h); }
  ctx.globalAlpha = 0.55; ctx.drawImage(ghostCv, Math.round((x - v.ox) * FINE) / FINE, Math.round((y - v.oy) * FINE) / FINE, v.w / FINE, v.h / FINE); ctx.globalAlpha = 1;
}
function siteAt(x, y) { for (const s of [...sites].sort((a, b) => b.y - a.y)) { if (!s.bld && s.pump) continue; const r = s.bld ? game.buildings[s.kind].size : s.type === 'ore' ? 9 : 13, up = s.bld ? r * 2 : r * 1.2; if (Math.abs(x - s.x) < r * 1.3 && y < s.y + r * 0.8 && y > s.y - up) return s; } return null; }
const diggers = () => units.filter((u) => sel.has(u.id) && def(u).gathers), digAt = (x, y) => { const s = siteAt(x, y); return s && (!s.bld || (own(s) && (s.state > 0 || s.hp < 100 || game.buildings[s.kind].drop || roleOf(s.kind) === 'gas'))) ? s : null; };
// ---------- robots answering ----------
let spokeAt = -1e9; function answer(mood, u) { // select, order or attack. The biggest of the selected speaks; with orders in quick succession it just beeps
  if (!u) for (const q of units) if (sel.has(q.id) && (!u || def(q).bandwidth > def(u).bandwidth)) u = q; const t = performance.now(); if (u && t - spokeAt > (mood === 'select' ? 150 : 700) && SFX.voice(`${kinds[u.kind]}.${mood}`)) { spokeAt = t; return; } SFX.play(mood === 'select' ? 'select' : 'order');
}
function choose(s) { sel = new Set(); aiming = laying = ''; pick = s; if (s) SFX.play('select'); panel(); }
const friendAt = (x, y) => under(x, y, (u) => mine(u) && !sel.has(u.id)); // one of mine that the selected robots could follow
function followIt(u) { send({ t: 'cmd', k: def(u).carries && [...sel].some((id) => { const q = byId.get(id); return q && !def(q).air; }) ? 'board' : 'follow', ids: [...sel], lead: u.id }); answer('order'); marks.push({ x: u.x, y: u.y, t: clock(), c: WATCH }); }
function sendDig(s, add) { // workers gather there, or put a pump on a free oil well; any others in the selection just walk over
  const w = diggers(), rest = [...sel].filter((id) => !w.some((u) => u.id === id)), ids = w.map((u) => u.id), bare = s.type === 'oil' && !s.pump, plan = bare && sites.find((b) => b.state === 1 && roleOf(b.kind) === 'gas' && Math.hypot(b.x - s.x, b.y - s.y) < 2);
  if (bare && !plan) { const why = lacks(game.buildings[myKind('gas')]); if (why) { toast(why); SFX.play('no'); return; } send({ t: 'cmd', k: 'place', ids, kind: myKind('gas'), x: s.x, y: s.y, add: !!add }); } else send({ t: 'cmd', k: 'gather', ids, node: (plan || s).id }); if (rest.length) send({ t: 'cmd', k: 'move', ids: rest, pts: [[s.x, s.y]] });
  answer('order'); marks.push({ x: s.x, y: s.y, t: clock(), c: '#ffc83a' });
}
function setRally(x, y) { const s = digAt(x, y), n = s && s !== pick ? s : null; send({ t: 'cmd', k: 'rally', at: pick.id, node: n ? n.id : undefined, pts: [[x, y]] }); SFX.play('order'); marks.push({ x: n ? n.x : x, y: n ? n.y : y, t: clock(), c: '#ffc83a' }); }
const idlers = () => units.filter((u) => mine(u) && def(u).gathers && !u.moving && !u.digging && !u.foe && !routes.has(u.id) && still.get(u.id) > 1);
const still = new Map(); let idleAt = 0; function nextIdle() { const l = idlers(); if (!l.length) return; const u = l[idleAt++ % l.length]; select([u.id]); look(u.x, u.y); } $('bIdle').onclick = nextIdle;
function showEco() {
  $('rOre').textContent = eco.ore; $('rOil').textContent = eco.oil; $('rBand').textContent = `${eco.used} / ${eco.cap}`; $('rBand').classList.toggle('full', eco.used >= eco.cap); if (pick) panel(); else menu();
}
function face(id) { const c = document.createElement('canvas'), d = UNITS.def[id], g = c.getContext('2d'), a = BLD.aimAt(-1, 0.7); c.width = c.height = 48 * FINE; g.scale(FINE, FINE); g.imageSmoothingEnabled = false; POOL.live = false; UNITS.draw(g, { id, face: a, aim: a, t: 1, bare: true }, S.COLORS[me.seat], 23, d.alt ? 26 + d.alt * 1.2 : 38); POOL.live = POOL.on; return c; }
const room = (s) => { const d = game.buildings[s.kind]; return (s.tier && d.upgrades && d.upgrades[s.tier - 1].holds) || d.holds || 0; };
function sitePanel() { // what a selected building or seam shows in the bar
  const maker = makes(pick), busy = maker || (own(pick) && [game.rules.research.at, game.rules.missile.at].includes(roleOf(pick.kind))), d = pick.bld ? game.buildings[pick.kind] : null, well = pick.bld ? sites.find((n) => n.pump === pick.id) : pick, mineB = eco && eco.b.find((b) => b[0] === pick.id), q = busy && mineB ? mineB[1] : [];
  $('selName').textContent = siteName(pick) + (pick.bld && !own(pick) ? ` (${NAMES[pick.seat]})` : ''); $('selInfo').textContent = q.length ? '' : pick.state ? (pick.state === 1 ? 'Waiting for its worker to arrive.' : `${pick.done}% built.${pick.state === 3 ? ' Nobody is working on it: right click it with a worker.' : ''}`) : (d ? d.does : pick.type === 'ore' ? 'Workers dig ore here.' : `Right click it with a worker to build a ${game.buildings[myKind('gas')].name}.`) + (well && well.left != null ? ` ${well.left} left.` : '') + (maker ? ` Right click to choose where new ${folk()} go.` : '') + (own(pick) && !pick.state && room(pick) ? ` ${pick.inside} of ${room(pick)} spaces filled. Right click it with Rifle Bots or other small shooters.` : '') + (own(pick) && pick.kind === 'silo' && pick.tier ? ' A missile is ready: select a Cipher and use its Tag Laser (M).' : '');
  const key = pick.id + ':' + q.join(); if (key !== queueKey || !$('sel').children.length) { queueKey = key; $('sel').replaceChildren(...q.map((kind, i) => { const b = document.createElement('button'), bar = document.createElement('div'); b.className = 'chip' + (i ? '' : ' first'); bar.className = 'bar'; bar.append(document.createElement('div')); b.append(kinds[kind] ? face(kinds[kind]) : items[kind] === 'missile' ? icon('missile') : face(stand(items[kind])), i ? 'next' : bar); b.title = 'Click to cancel and get the ore back'; b.onclick = () => send({ t: 'cmd', k: 'cancel', at: pick.id, i }); return b; })); }
  const full = pick.bld ? ((pick.tier && d.upgrades && d.upgrades[pick.tier - 1]) || d).health : 0; $('sel').classList.toggle('many', q.length > 2 && innerWidth < 1450);
  if (pick.bld && pick.state !== 1) $('selName').textContent += `  ${Math.ceil(pick.hp / 100 * full)} / ${full}${pick.up ? `  Upgrading ${pick.up}%` : ''}`; if (own(pick) && !pick.state && pick.hp < 100 && !q.length) $('selInfo').textContent += ' Damaged: right click it with a worker to repair it.';
  const bar = $('sel').querySelector('.bar div'); if (bar) bar.style.width = mineB[2] + '%';
}

// ---------- selecting ----------
const mine = (u) => me && u.seat === me.seat, heart = (u) => u.bld ? [u.x, u.y - game.buildings[u.kind].size * 0.5] : [u.x, u.y - (def(u).air ? 0 : def(u).size * 0.7)]; // the middle of what you see
function under(x, y, which = mine) { let best = null, bd = 1e9; for (const u of units) if (which(u)) { const [a, b] = heart(u), d = Math.hypot(a - x, b - y) - def(u).size * 1.2; if (d < 3 && d < bd) { bd = d; best = u; } } return best; }
const enemy = (u) => me && !mate(u.seat), healers = () => sel.size > 0 && [...sel].every((id) => { const u = byId.get(id), w = u && def(u).weapon; return w && w.heal; });
const foeSite = (x, y) => { const s = siteAt(x, y); return s && s.bld && enemy(s) ? s : null; }, targetAt = (x, y) => under(x, y, enemy) || (!healers() && foeSite(x, y)) || (healers() ? under(x, y, (u) => !enemy(u) && u.hp < 100 && !sel.has(u.id)) : null); // what a right click there would attack (or repair)
const inBox = (b, x, y) => units.filter((u) => { const [p, q] = heart(u); return mine(u) && p >= Math.min(b.x, x) && p <= Math.max(b.x, x) && q >= Math.min(b.y, y) && q <= Math.max(b.y, y); }).map((u) => u.id);
function select(ids, how) { // how: 'add', or 'flip' for a shift-click on one that may already be selected
  pick = null; laying = '';
  if (!how) sel = new Set(ids); else for (const id of ids) if (how === 'flip' && sel.has(id)) sel.delete(id); else sel.add(id);
  if (ids.length) answer('select'); if (!sel.size) aiming = ''; panel();
}
function panel() { // the command bar: one button per kind selected; click it to keep only that kind
  for (const id of ['cFight', 'cPatrol', 'cStop', 'cHold']) $(id).classList.toggle('hidden', !!pick); $('cDrop').classList.toggle('hidden', pick ? !(own(pick) && pick.inside) : !carriers().length); $('cMark').classList.toggle('hidden', !taggers()); $('cMark').classList.toggle('off', !canMark()); $('cMark').classList.toggle('on', aiming === 'mark'); $('cDrop').classList.toggle('on', aiming === 'drop'); $('selInfo').textContent = ''; menu(); if (pick) { $('help').classList.add('hidden'); return sitePanel(); } queueKey = '';
  const by = new Map(); for (const u of units) if (sel.has(u.id)) by.set(u.kind, (by.get(u.kind) || 0) + 1);
  $('help').classList.toggle('hidden', by.size > 0); for (const id of ['cFight', 'cPatrol', 'cStop', 'cHold']) $(id).disabled = !by.size; $('cPatrol').classList.toggle('on', aiming === 'patrol'); $('cFight').classList.toggle('on', aiming === 'fight');
  const n = [...by.values()].reduce((a, v) => a + v, 0), one = by.size === 1 && game.units[kinds[[...by.keys()][0]]]; $('selName').textContent = one ? one.name : n ? `${n} ${folk()}` : ''; if (one && n === 1) $('selInfo').textContent = one.does; if (one && one.carries) $('selInfo').textContent = `Carrying ${units.reduce((a, u) => a + (sel.has(u.id) ? u.cargo : 0), 0)} of ${one.carries * n}. Right click it with ground ${folk()} to load them.`;
  $('sel').classList.toggle('many', by.size > 8); $('sel').replaceChildren(...[...by].sort((a, b) => a[0] - b[0]).map(([kind, n]) => {
    const b = document.createElement('button'), id = kinds[kind]; b.className = 'chip'; b.append(face(id), '\u00d7' + n); b.title = game.units[id].name; b.onclick = () => select(units.filter((u) => u.kind === kind && sel.has(u.id)).map((u) => u.id)); return b;
  }));
}

// ---------- orders ----------
let box = null, order = null, aiming = '', lastClick = { t: 0 }; // box: a left drag; order: a right drag; aiming: 'patrol' or 'fight' was pressed, waiting for a click
const mouse = { x: 0, y: 0 }, world = (e) => [cam.x + e.clientX / scale, cam.y + e.clientY / scale];
const SHOW = { move: '#74f05a', patrol: '#4fdcff', fight: FOE, attack: FOE, drop: '#ffc83a', mark: FOE };
function give(k, pts, add, foe) {
  if (!sel.size) return; send({ t: 'cmd', k: k === 'mark' ? 'strike' : k, ids: [...sel], pts, foe: foe && foe.id, add: !!add }); if (k === 'fight' || k === 'attack' || k === 'mark') answer('attack'); else if (k === 'move' || k === 'drop' || k === 'patrol') answer('order'); else SFX.play('stop');
  for (const p of pts || []) marks.push({ x: p[0], y: p[1], t: clock(), c: SHOW[k] }); if (aiming) { aiming = ''; panel(); }
}
const taggers = () => !pick && units.some((u) => sel.has(u.id) && mine(u) && def(u).marks), tagLaser = () => { if (canMark() || aiming === 'mark') aimFor('mark'); else { SFX.play('no'); toast('The Tag Laser needs a Missile Silo with a missile ready'); } }, canMark = () => taggers() && sites.some((s) => own(s) && s.kind === 'silo' && s.tier && !s.state), unloadAny = () => { if (pick) { if (own(pick) && pick.inside) { send({ t: 'cmd', k: 'empty', at: pick.id }); SFX.play('order'); } } else if (carriers().length) aimFor('drop'); };
const shooters = () => units.some((u) => { const d = sel.has(u.id) && mine(u) && def(u), w = d && d.weapon; return w && w.damage && w.range && !d.air && d.size <= 8 && !d.gathers; }), shelter = (x, y) => { const s = siteAt(x, y); return s && s.bld && own(s) && !s.state && room(s) && shooters() ? s : null; }, goIn = (s) => { send({ t: 'cmd', k: 'board', ids: [...sel], lead: s.id }); answer('order'); marks.push({ x: s.x, y: s.y, t: clock(), c: WATCH }); };
const carriers = () => units.filter((u) => sel.has(u.id) && mine(u) && u.cargo);
const far = (a, e) => Math.hypot(e.clientX - a.sx, e.clientY - a.sy);
const aimFor = (k) => { laying = ''; aiming = aiming === k ? '' : k; panel(); }, strike = (foe) => give('attack', [heart(foe)], false, foe); $('cPatrol').onclick = () => aimFor('patrol'); $('cFight').onclick = () => aimFor('fight'); $('cDrop').onclick = unloadAny; $('cMark').onclick = tagLaser; $('cStop').onclick = () => give('stop'); $('cHold').onclick = () => give('hold');
const ping = (x, y) => send({ t: 'cmd', k: 'ping', pts: [[x, y]] }); // Alt + click: show my team a place
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('mousedown', (e) => {
  if (!game) return; e.preventDefault(); if (document.activeElement) document.activeElement.blur(); const [x, y] = world(e); if (e.altKey && e.button === 0) return ping(x, y);
  if (e.button === 1) pan = { x: e.clientX, y: e.clientY };
  else if (laying) { if (e.button === 0) lay(x, y, e.shiftKey); else { laying = ''; panel(); } }
  else if (aiming) { const f = aiming === 'fight' && targetAt(x, y); if (f) strike(f); else give(aiming, [[x, y]], e.shiftKey); }
  else if (e.button === 0) box = { x, y, sx: e.clientX, sy: e.clientY, live: false };
  else if (e.button === 2 && makes(pick)) setRally(x, y);
  else if (e.button === 2 && sel.size) order = { x, y, sx: e.clientX, sy: e.clientY, live: false };
});
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.shift = e.shiftKey; if (box && far(box, e) > 6) box.live = true; if (order && far(order, e) > 30) order.live = true;
  if (pan && game) { cam.x -= (e.clientX - pan.x) / scale; cam.y -= (e.clientY - pan.y) / scale; pan = { x: e.clientX, y: e.clientY }; clampCam(); }
});
addEventListener('mouseup', (e) => {
  if (e.button === 1) pan = null; if (!game) { box = order = null; return; } const [x, y] = world(e);
  if (e.button === 0 && box) {
    const b = box; box = null;
    if (b.live) { select(inBox(b, x, y), e.shiftKey && 'add'); return; }
    const u = under(x, y), now = performance.now(); if (!u) { if (!e.shiftKey) choose(siteAt(x, y)); return; }
    if (now - lastClick.t < 350 && lastClick.kind === u.kind) select(units.filter((o) => mine(o) && o.kind === u.kind && o.x > cam.x && o.x < cam.x + VW && o.y > cam.y && o.y < cam.y + VH).map((o) => o.id), e.shiftKey && 'add');
    else select([u.id], e.shiftKey && 'flip');
    lastClick = { t: now, kind: u.kind };
  }
  if (e.button === 2 && order) { const o = order; order = null; if (o.live) give('patrol', [[o.x, o.y], [x, y]], e.shiftKey); else { const f = targetAt(x, y), s = !f && diggers().length ? digAt(x, y) : null, pal = !f && !s && friendAt(x, y); if (f) strike(f); else if (s) sendDig(s, e.shiftKey); else if (shelter(x, y)) goIn(shelter(x, y)); else if (pal) followIt(pal); else give('move', [[x, y]], e.shiftKey); } }
});
// the overview: left click looks there, right click sends there
const onMini = (e) => { const r = mini.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * grid.w * T, (e.clientY - r.top) / r.height * grid.h * T]; };
const look = (x, y) => { cam.x = x - VW / 2; cam.y = y - VH / 2; clampCam(); };
mini.addEventListener('contextmenu', (e) => e.preventDefault());
mini.addEventListener('mousedown', (e) => { if (!game) return; e.preventDefault(); const p = onMini(e); if (e.altKey && e.button === 0) ping(...p); else if (aiming) give(aiming, [p], e.shiftKey); else if (e.button === 2) { if (makes(pick)) setRally(...p); else give('move', [p], e.shiftKey); } else if (e.button === 0) look(...p); });
mini.addEventListener('mousemove', (e) => { if (game && e.buttons === 1 && !e.altKey) look(...onMini(e)); });

let lastGroup = { t: 0 };
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT/.test(e.target.tagName)) return; if (!game) return; if (e.code === 'Space') { e.preventDefault(); const p = pings[pings.length - 1], q = p && p.t > alarm.t ? p : alarm; if (q.x != null) look(q.x, q.y); return; } const n = /^Digit([1-9])$/.exec(e.code), set = e.ctrlKey || e.altKey || e.metaKey;
  if (n) {
    e.preventDefault(); if (e.repeat) return; const g = n[1];
    if (set) { groups[g] = [...sel]; toast(sel.size ? `Group ${g}: ${sel.size} selected` : '', false, true); return; }
    if (e.shiftKey) { groups[g] = [...new Set([...(groups[g] || []), ...sel])]; return; }
    const l = units.filter((u) => (groups[g] || []).includes(u.id)); if (!l.length) return; select(l.map((u) => u.id)); // twice: go and look at them
    if (lastGroup.g === g && performance.now() - lastGroup.t < 400) look(l.reduce((a, u) => a + u.x, 0) / l.length, l.reduce((a, u) => a + u.y, 0) / l.length); lastGroup = { g, t: performance.now() }; return;
  }
  if (set) return; keys[e.code] = true; if (/^Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomBy(1); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomBy(-1); else if (e.code === 'Digit0') setZoom(0); else if (e.code === 'Comma') pace(-1); else if (e.code === 'Period') pace(1); else if (e.code === 'Pause' || e.code === 'Slash') { e.preventDefault(); pace(0); }
  else if (e.code === 'KeyP' && sel.size) { laying = ''; aiming = 'patrol'; panel(); } else if (e.code === 'KeyF' && sel.size) { laying = ''; aiming = 'fight'; panel(); } else if (e.code === 'Key' + UPKEY) choice('up'); else if (e.code === 'KeyU' && (pick ? own(pick) && pick.inside : carriers().length)) unloadAny(); else if (e.code === 'KeyM' && taggers()) tagLaser(); else if (/^Key[QERTGZCYUJKLMNO]$/.test(e.code)) choice(KEYS.indexOf(e.code[3])); else if (e.code === 'KeyI') nextIdle(); else if (e.code === 'KeyB' && base()) { const b = base(); if (pick === b) look(b.x, b.y); choose(b); } else if (e.code === 'KeyX') give('stop'); else if (e.code === 'KeyH') give('hold');
  else if (e.code === 'Escape') { if (laying) { laying = ''; panel(); } else if (aiming) { aiming = ''; panel(); } else if (order) order = null; else choose(null); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; pan = box = order = null; });

// ---------- drawing ----------
const px = (x, y, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
function ring(x, y, r, c) { const n = Math.ceil(r * 5); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; px(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, c); } }
function dashes(x, y, X, Y, c, t) { const d = Math.hypot(X - x, Y - y), run = (t * 14) % 8; for (let i = run; i < d; i += 8) for (let j = 0; j < 3 && i + j < d; j++) px(x + (X - x) * (i + j) / d, y + (Y - y) * (i + j) / d, c); }
const flag = (x, y, c) => { px(x - 2, y - 1, '#0a0b14', 5, 3); px(x - 1, y - 2, '#0a0b14', 3, 5); px(x - 1, y, c, 3, 1); px(x, y - 1, c, 1, 3); };
const GO = '#74f05a', WATCH = '#4fdcff';
function drawRoutes(ox, oy, t) { // one line per order, not per robot
  const by = new Map(); for (const u of units) { const r = sel.has(u.id) && routes.get(u.id); if (!r) continue; const g = by.get(r.no) || { r, x: 0, y: 0, n: 0 }; g.x += u.x; g.y += u.y; g.n++; if (r.pts.length > g.r.pts.length) g.r = r; by.set(r.no, g); }
  for (const { r, x, y, n } of by.values()) { const c = r.patrol ? WATCH : r.fight ? FOE : GO; let p = r.patrol ? r.pts[0] : [x / n, y / n]; for (const q of r.patrol ? [...r.pts.slice(1), ...(r.pts.length > 2 ? [r.pts[0]] : [])] : r.pts) { dashes(ox + p[0], oy + p[1], ox + q[0], oy + q[1], c, t); p = q; } for (const q of r.pts) flag(ox + q[0], oy + q[1], c); const l = r.lead && byId.get(r.lead); if (l) { dashes(ox + x / n, oy + y / n, ox + l.x, oy + l.y, WATCH, t); ring(ox + l.x, oy + l.y, def(l).size * 1.35, WATCH); } }
}
function drawMini() {
  const g = mini.getContext('2d'); g.imageSmoothingEnabled = true; if (!miniBack) { miniBack = document.createElement('canvas'); miniBack.width = mini.width; miniBack.height = mini.height; miniBack.getContext('2d').drawImage(ground, 0, 0, mini.width, mini.height); }
  g.drawImage(miniBack, 0, 0); const k = 2 / T; for (const s of sites) { if ((!s.bld && s.pump) || s.state === 1) continue; const w = s.bld ? (roleOf(s.kind) === 'hq' ? 7 : 4) : 2; g.fillStyle = s.bld ? S.COLORS[s.seat] : s.type === 'ore' ? '#ffb43c' : '#8bbb99'; g.fillRect(Math.round(s.x * k - w / 2), Math.round(s.y * k - w / 2), w, s.bld ? w - 1 : 2); }
  for (const u of units) { g.fillStyle = sel.has(u.id) ? '#ffffff' : S.COLORS[u.seat]; g.fillRect(Math.round(u.x * k) - 1, Math.round(u.y * k) - 1, 2, 2); }
  if (!fogOff) g.drawImage(veil, 0, 0, veil.width * FOG * k, veil.height * FOG * k);
  const hit = performance.now() - alarm.t; if (hit < 6000 && hit % 600 < 350) { g.strokeStyle = FOE; g.lineWidth = 2; g.strokeRect(Math.round(alarm.x * k) - 7, Math.round(alarm.y * k) - 6, 14, 12); } // where my base is being hit
  for (const p of pings) { const age = (performance.now() - p.t) / 1000; if (age > 6) continue; const r = 3 + (age * 1.5 % 1) * 10; g.strokeStyle = S.COLORS[p.seat]; g.lineWidth = 2; g.beginPath(); g.arc(p.x * k, p.y * k, r, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(p.x * k - 1.5, p.y * k - 1.5, 3, 3); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.strokeRect(Math.round(cam.x * k) + 0.5, Math.round(cam.y * k) + 0.5, Math.round(VW * k) - 1, Math.round(VH * k) - 1);
}
const REST_AIM = 45; function gunAim(s, dt) { // where a building's gun points: at its target, or slowly round
  if (!GUNS[s.kind] || s.state) return undefined; const f = s.foe && thing(s.foe); s.aim = f ? BLD.turn(s.aim ?? REST_AIM, BLD.aimAt(f.x - s.x, heart(f)[1] - s.y), 360 * dt) : ((s.aim ?? REST_AIM) + 20 * dt) % 360; return s.aim;
}
function volley(s, ox, oy, now) { // shots from the robots inside a bunker
  if (!s.volley) return; s.volley = s.volley.filter((q) => now - q.t < 1200); for (const q of s.volley) { const f = thing(q.foe), age = (now - q.t) / 1000; if (f) q.to = heart(f); if (age >= 0) UNITS.fire(ctx, UNITS.def[q.kind].fx, [ox + q.from[0], oy + q.from[1]], [ox + q.to[0], oy + q.to[1]], age, game.units[q.kind].weapon.flight || 0.12, 3); }
}
function rocketArt(x, y, sec, way) { // the missile in flight. way: 1 going up, -1 coming down
  for (let i = 0; i < 14; i++) { const h = Math.floor(sec * 30 + i * 7) % 5; px(x - 2 + (h % 3), y + way * (15 + i * 1.6), ['#fff6c0', '#ffb43c', '#ff6a2a'][Math.min(2, Math.floor(i / 5))], 3, 2); } const p = (a, b, c, w, h) => px(x + a, y + (way > 0 ? b : -b - h), c, w, h); p(-5, -13, '#0a0b14', 10, 28); p(-4, -8, '#d6dcda', 8, 21); p(-4, -8, '#ffffff', 2, 21); p(2, -8, '#8d979b', 2, 21); p(-3, -12, '#c8382c', 6, 4); p(-1, -15, '#c8382c', 2, 3); p(-4, 0, '#c8382c', 8, 2); p(-7, 9, '#3a3f4c', 3, 6); p(4, 9, '#3a3f4c', 3, 6);
}
function tagSpot(x, y, sec, k) { // the highlighted circle of the Tag Laser: a glow over each strength of the blast, and a ring closing in
  const B = game.rules.missile.blast, pulse = 0.75 + Math.sin(sec * 6) * 0.25; ctx.save(); for (const [r] of B) { ctx.globalAlpha = 0.09 * k * pulse; ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 0.9; ctx.strokeStyle = r === B[0][0] ? '#ffc83a' : '#ff5a4a'; ctx.lineWidth = r === B[0][0] ? 2 : 1; ctx.stroke(); }
  const q = sec * 0.8 % 1; ctx.globalAlpha = q * 0.9; ctx.lineWidth = 2; ctx.strokeStyle = '#fff0e0'; ctx.beginPath(); ctx.arc(x, y, B[B.length - 1][0] * (1 - q) + 6, 0, 7); ctx.stroke(); ctx.restore();
}
function tagBeam(d, ox, oy, sec) { // from the Cipher to the target, if you can see the Cipher
  const u = byId.get(d.by); if (!u) return; const h = heart(u), x0 = ox + h[0], y0 = oy + h[1], x = ox + d.x, y = oy + d.y; ctx.save(); ctx.lineCap = 'round'; for (const [w, c, a] of [[5, '#ff2a1a', 0.22 + Math.sin(sec * 20) * 0.08], [2, '#ff4a3a', 0.8], [0.7, '#fff0e0', 1]]) { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); } ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff0e0'; ctx.beginPath(); ctx.arc(x, y, 2 + Math.sin(sec * 24), 0, 7); ctx.fill(); ctx.restore();
}
function drawDooms(ox, oy, now, sec) { // where a missile is going to land: the circles are the three strengths of its blast
  if (aiming === 'mark') tagSpot(ox + cam.x + mouse.x / scale, oy + cam.y + mouse.y / scale, sec, 1);
  for (const d of dooms) { if (d.x < 0) continue; tagSpot(ox + d.x, oy + d.y, sec, d.flying ? 1.5 : 1); if (!d.flying) tagBeam(d, ox, oy, sec); const x = ox + d.x, y = oy + d.y, left = Math.max(0, (d.end - now) / 1000), hot = d.flying ? sec * 8 % 2 < 1 : true; for (const [r] of game.rules.missile.blast) { const n = Math.round(r * 1.3 / 4) * 4; for (let i = 0; i < n; i++) if (i % 4 < 2) { const a = i / n * Math.PI * 2 + sec * (d.flying ? 1.2 : 0.4); px(x + Math.cos(a) * r, y + Math.sin(a) * r, hot ? '#ff3a2a' : '#ffc83a', 2, 2); } }
    px(x - 9, y, '#ff3a2a', 7, 1); px(x + 3, y, '#ff3a2a', 7, 1); px(x, y - 8, '#ff3a2a', 1, 6); px(x, y + 3, '#ff3a2a', 1, 6); ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#0a0b14'; ctx.fillText(Math.ceil(left), x + 1, y - 15); ctx.fillStyle = d.flying ? '#ff5a4a' : '#ffc83a'; ctx.fillText(Math.ceil(left), x, y - 16); ctx.textAlign = 'left'; if (d.flying && left < 0.7) rocketArt(x, y - left * 520 - 12, sec, -1); }
}
function gunShot(s, x, y, ox, oy, now) {
  const g = GUNS[s.kind], q = s.shot; if (!g || !q) return; const age = (now - q.t) / 1000; if (age < 0) return; if (age > 1.6) { s.shot = null; return; } const f = thing(q.foe); if (f) q.to = heart(f); const w = (s.tier && game.buildings[s.kind].upgrades[s.tier - 1].weapon) || game.buildings[s.kind].weapon, dx = q.to[0] - s.x, dy = q.to[1] - (s.y - g.up), L = Math.hypot(dx, dy) || 1, flight = w.flight || 0.12;
  UNITS.fire(ctx, g.fx, [x + dx / L * g.out, y - g.up + dy / L * g.out * 0.7], [ox + q.to[0], oy + q.to[1]], age, flight, 4); if (s.kind === 'siege' && age > 0.9) UNITS.boom(ctx, ox + q.to[0], oy + q.to[1], age - 0.9, 9);
}

// ---------- the hidden map: black until explored, dim where nothing of mine can see ----------
// Two small pictures, a pixel for every FOG map units, blurred by being scaled up: `lit` is seen now, `known` has been seen. The server decides what is really visible.
const FOG = 6, lit = document.createElement('canvas'), known = document.createElement('canvas'), veil = document.createElement('canvas'); let fogOff = false, fogAt = 0, spotLight = null;
function fogStart(keep) { // keep: back in the same game, so what was explored stays
  if (keep && known.width === Math.ceil(grid.w * T / FOG) && known.height === Math.ceil(grid.h * T / FOG)) { fogAt = 0; fogOff = !game.fog; return; }
  fogOff = !game.fog; fogAt = 0; for (const c of [lit, known, veil]) { c.width = Math.ceil(grid.w * T / FOG); c.height = Math.ceil(grid.h * T / FOG); } }
function fogStep(now) {
  if (now - fogAt < 120) return; fogAt = now; if (!spotLight) { spotLight = document.createElement('canvas'); spotLight.width = spotLight.height = 128; const g = spotLight.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.86, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const g = lit.getContext('2d'), k = known.getContext('2d'), v = veil.getContext('2d'), show = (o, r) => { r = (r + 8) / FOG; g.drawImage(spotLight, o.x / FOG - r, o.y / FOG - r, r * 2, r * 2); }; g.clearRect(0, 0, lit.width, lit.height);
  for (const u of units) if (!enemy(u)) show(u, def(u).view || game.rules.view); for (const s of sites) if (s.bld && !enemy(s) && s.state !== 1) show(s, s.state ? 90 : game.buildings[s.kind].view || game.rules.view);
  k.drawImage(lit, 0, 0); v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, veil.width, veil.height); v.fillStyle = '#05070c'; v.fillRect(0, 0, veil.width, veil.height); v.globalCompositeOperation = 'destination-out'; v.globalAlpha = 0.5; v.drawImage(known, 0, 0); v.globalAlpha = 1; v.drawImage(lit, 0, 0);
}
function drawFog(ox, oy, now) { if (fogOff) return; fogStep(now); ctx.imageSmoothingEnabled = true; ctx.drawImage(veil, ox, oy, veil.width * FOG, veil.height * FOG); ctx.imageSmoothingEnabled = false; }
let lastT = performance.now(), shown = 0; // shown: rings this frame, for the checks
function frame(t) {
  requestAnimationFrame(frame); const began = clock(); // game time, like dt and sec
  const real = Math.min(0.1, (t - lastT) / 1000), dt = real * rate, sec = began / 1000; lastT = t;
  resize(); ctx.fillStyle = '#070a10'; ctx.fillRect(0, 0, VW, VH);
  if (!game) return;
  const on = (...k) => k.some((c) => keys[c]), v = 260 * real;
  cam.x += v * (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')); cam.y += v * (on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW')); clampCam(); place(began); pains(began);
  fx.step(dt); const [swayX, swayY] = fx.sway(), ox = -Math.round(cam.x * FINE) / FINE + swayX, oy = -Math.round(cam.y * FINE) / FINE + swayY, seen = units.filter((u) => u.x > cam.x - 50 && u.x < cam.x + VW + 50 && u.y > cam.y - 50 && u.y < cam.y + VH + 60);
  ctx.drawImage(ground, ox, oy, grid.w * T, grid.h * T); fx.ground(ctx, ox, oy); for (const u of seen) ambient(u, sec, dt); drawRoutes(ox, oy, sec); const spotNow = laying ? spotFor(laying, cam.x + mouse.x / scale, cam.y + mouse.y / scale) : null; if (laying) drawGrid(ox, oy, spotNow);
  // while a box is being dragged, ring what letting go would select
  const ringed = box && box.live ? new Set([...inBox(box, cam.x + mouse.x / scale, cam.y + mouse.y / scale), ...(mouse.shift ? sel : [])]) : sel;
  const things = seen.map((u) => ({ y: u.y + (def(u).air ? 1e5 : 0), u })); for (const s of sites) if ((s.bld || !s.pump) && s.x > cam.x - 60 && s.x < cam.x + VW + 60 && s.y > cam.y - 40 && s.y < cam.y + VH + 90) things.push({ y: s.y, s });
  for (let i = ruins.length - 1; i >= 0; i--) if (began - ruins[i].t > 14000) ruins.splice(i, 1);
  for (const r of ruins) things.push({ y: began - r.t > 900 ? -2e4 : r.y, r });
  for (const w of wrecks) things.push({ y: began - w.t > (game.units[kinds[w.kind]].air ? 900 : 350) ? -1e4 : w.y, w }); // after the first flash it lies under everyone still fighting
  for (let i = wrecks.length - 1; i >= 0; i--) if (began - wrecks[i].t > 4000) wrecks.splice(i, 1);
  const mx = mouse.x / scale, my = mouse.y / scale, target = sel.size && !box && !laying ? targetAt(cam.x + mx, cam.y + my) : null, spot = !target && !box && !laying && sel.size ? (diggers().length ? digAt(cam.x + mx, cam.y + my) : null) || shelter(cam.x + mx, cam.y + my) : null, pal = sel.size && !target && !spot && !box && !laying && !aiming ? friendAt(cam.x + mx, cam.y + my) : null;
  let whited = 0; for (const { u, s, w, r: fallen } of things.sort((a, b) => a.y - b.y)) { // back to front, flyers over everything
    if (fallen) { ruin(fallen, ox, oy, (began - fallen.t) / 1000, sec); continue; }
    if (w) { const age = (began - w.t) / 1000; if (age < 4) UNITS.draw(ctx, { id: kinds[w.kind], dead: true, face: w.face, aim: w.face, t: Math.max(0, age) }, S.COLORS[w.seat], ox + w.x, oy + w.y + lift(w.kind)); continue; }
    if (s) {
      const x = ox + s.x, y = oy + s.y, r = s.bld ? game.buildings[s.kind].size * 1.55 : s.type === 'ore' ? 12 : 18; if (s === pick || s === spot || s === target) { ring(x, y + 1, r, '#0a0b14'); ring(x, y, r, s === target || (s.bld && enemy(s)) ? FOE : s === spot ? '#ffc83a' : GO); }
      if (s.state === 1) { ghost(s.kind, S.COLORS[s.seat], x, y); continue; }
      const p = s.state ? Math.max(0.03, Math.min(0.96, Math.floor(s.done / 4) * 0.04)) : 1, part = s.bld ? 1 : s.left / game.economy.amount[s.type], tier = s.bld ? s.tier : s.type === 'oil' ? 0 : part > 0.6 ? 0 : part > 0.25 ? 1 : 2; BLD.draw(ctx, { id: s.bld ? s.kind : s.type === 'ore' ? 'seam' + s.id % 3 : 'well', from: s.up ? tier : tier - 1, to: s.up ? tier + 1 : tier, p: s.up ? Math.max(0.03, Math.min(0.96, Math.floor(s.up / 4) * 0.04)) : p, aim: gunAim(s, dt), idle: s.state === 3 }, s.bld ? S.COLORS[s.seat] : '#8593a0', x, y, sec); if (s.state === 2 || (s.up && !s.state)) fx.build(s, dt, BLD.plant(s.kind)); /* going up, or being upgraded */ if (s.bld && !s.state) { burn(s, x, y, sec); gunShot(s, x, y, ox, oy, began); volley(s, ox, oy, began); if (s.launch && began - s.launch < 1600) { const q = Math.max(0, (began - s.launch) / 1600); rocketArt(x + 1, y - 14 - q * q * 420, sec, 1); } } continue;
    }
    const id = kinds[u.kind], d = def(u), face = BLD.aimAt(Math.cos(u.a), Math.sin(u.a)), foe = thing(u.foe), x = ox + u.x, y = oy + u.y, shot = shots.get(u.id), since = shot ? (began - shot.t) / 1000 : 1e9, firing = u.digging || since < Math.max(UNITS.def[id].cycle, d.weapon ? d.weapon.every : 0) + 0.05, aim = BLD.turn(aims.get(u.id) ?? face, foe ? BLD.aimAt(foe.x - u.x, foe.y - u.y) : face, (foe ? 540 : 260) * dt); aims.set(u.id, aim); UNITS.prepare(id, S.COLORS[u.seat]);
    if (u === pal) ring(x, y, d.size * 1.35, WATCH);
    if (u === target) ring(x, y, d.size * 1.35, enemy(u) ? FOE : WATCH);
    if (ringed.has(u.id)) { ring(x, y + 1, d.size * 1.35, '#0a0b14'); ring(x, y, d.size * 1.35, u.hold ? '#ffc83a' : GO); }
    const pose = { id, moving: u.moving, face, aim, t: sec + u.id * 0.37, pace: d.speed / UNITS.def[id].speed, firing, bare: u.bare, load: u.load, rooted: u.rooted, lurk: u.lurk, ...(firing && !u.digging && { since: Math.max(0, since), to: [ox + shot.x, oy + shot.y], flight: d.weapon.flight }) }; UNITS.draw(ctx, pose, S.COLORS[u.seat], x, y + lift(u.kind)); if (CANDY.lit(u.id, began) && whited++ < 14) CANDY.flash(ctx, x, y + lift(u.kind), (g) => UNITS.draw(g, { ...pose, firing: false, to: null }, S.COLORS[u.seat], 0, 0));
  }
  for (const u of seen) if (u.cargo && mine(u)) { const n = Math.ceil(u.cargo / 2); for (let i = 0; i < 4; i++) px(ox + u.x - 7 + i * 4, oy + u.y - def(u).size - 9, i < n ? '#ffc83a' : '#3a3f4c', 3, 2); } // how full a Lifter is
  fx.over(ctx, ox, oy, VW, VH); CANDY.light(ctx, VW, VH, ox, oy, CANDY.on.light ? lamps(seen, sec) : [], game.map, sec); CANDY.air(ctx, VW, VH, ox, oy, game.map, sec); drawDooms(ox, oy, began, sec); drawFog(ox, oy, began);
  { const q = (began - flash) / 1400; if (q >= 0 && q < 1) { ctx.globalAlpha = (1 - q) ** 2 * (FX.calm ? 0.25 : 0.85); ctx.fillStyle = '#fff4dc'; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; } }
  CANDY.cracks(ctx, VW, VH, began); CANDY.numbers(ctx, ox, oy, dt);
  for (const s of sites) if (own(s) && s.inside) { const n = room(s), w = 4, x0 = Math.round(ox + s.x - n * w / 2), y0 = Math.round(oy + s.y - s.size * 1.7); for (let i = 0; i < n; i++) px(x0 + i * w, y0, i < s.inside ? '#ffc83a' : '#3a3f4c', 3, 2); } // how full a bunker is
  if (own(pick) && eco) { const b = eco.b.find((q) => q[0] === pick.id); if (b && b[3]) { dashes(ox + pick.x, oy + pick.y, ox + b[3][0], oy + b[3][1], '#ffc83a', sec); flag(ox + b[3][0], oy + b[3][1], '#ffc83a'); } } // where new robots go
  for (const u of seen) if (u.hp < 100 || ringed.has(u.id) || u === target) { const r = def(u).size, w = Math.round(r * 1.8), x = Math.round(ox + u.x - w / 2), y = Math.round(oy + u.y + r * 0.75 + 2); px(x - 1, y - 1, '#0a0b14', w + 2, 3.5); px(x, y, '#3a3f4c', w, 1.5); px(x, y, u.hp > 60 ? GO : u.hp > 30 ? '#ffc83a' : FOE, Math.max(1, w * u.hp / 100), 1.5); } // health
  for (const s of sites) if (s.up && s.x > cam.x - 40 && s.x < cam.x + VW + 40) { const w = Math.round(s.rx * 1.6), x = Math.round(ox + s.x - w / 2), y = Math.round(oy + s.y + s.ry + 10); px(x - 1, y - 1, '#0a0b14', w + 2, 4); px(x, y, '#3a3f4c', w, 2); px(x, y, WATCH, Math.max(1, w * s.up / 100), 2); } // upgrading
  for (const u of seen) if (u.hacked) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + sec * 4, [hx, hy] = heart(u); px(ox + hx + Math.cos(a) * def(u).size, oy + hy - def(u).size + Math.sin(a) * 2, i % 2 ? '#b478ff' : '#74f05a', 1.5, 1.5); }
  for (const s of sites) if (s.state > 1 && s.x > cam.x - 40 && s.x < cam.x + VW + 40) { const w = Math.round(s.rx * 1.6), x = Math.round(ox + s.x - w / 2), y = Math.round(oy + s.y + s.ry + 5); px(x - 1, y - 1, '#0a0b14', w + 2, 4); px(x, y, '#3a3f4c', w, 2); px(x, y, s.state === 3 ? '#8593a0' : '#ffc83a', Math.max(1, w * s.done / 100), 2); } // how far along
  for (const s of sites) if (s.bld && !s.state && (s.hp < 100 || s === pick || s === target) && s.x > cam.x - 40 && s.x < cam.x + VW + 40) { const w = Math.round(s.rx * 1.6), x = Math.round(ox + s.x - w / 2), y = Math.round(oy + s.y + s.ry + 5); px(x - 1, y - 1, '#0a0b14', w + 2, 4); px(x, y, '#3a3f4c', w, 2); px(x, y, s.hp > 66 ? GO : s.hp > 33 ? '#ffc83a' : FOE, Math.max(1, w * s.hp / 100), 2); } // health
  if (laying) { if (roleOf(laying) === 'gas') for (const n of sites) if (n.type === 'oil' && !n.pump) ring(ox + n.x, oy + n.y, 18, '#ffc83a'); const p = spotNow; ghost(laying, S.COLORS[me.seat], ox + p.x, oy + p.y, !p.ok); }
  for (const p of pings) { const age = (began - p.t) / 1000; if (age > 6) continue; const c = S.COLORS[p.seat]; for (const o of [0, 0.5]) { const q = (age * 0.8 + o) % 1; ring(ox + p.x, oy + p.y, 6 + q * 34, c); } flag(ox + p.x, oy + p.y, c); } // places my team shows
  for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i], q = (began - m.t) / 450; if (q > 1) { marks.splice(i, 1); continue; } ring(ox + m.x, oy + m.y, 12 * (1 - q) + 1, m.c); ring(ox + m.x, oy + m.y, 7 * (1 - q) + 1, m.c); }
  if (box && box.live) { const x = Math.round(Math.min(ox + box.x, mx)), y = Math.round(Math.min(oy + box.y, my)), w = Math.round(Math.abs(mx - ox - box.x)), h = Math.round(Math.abs(my - oy - box.y)); ctx.fillStyle = 'rgba(116,240,90,0.12)'; ctx.fillRect(x, y, w, h); px(x, y, GO, w, 1); px(x, y + h, GO, w + 1, 1); px(x, y, GO, 1, h); px(x + w, y, GO, 1, h); }
  if (order && order.live) { dashes(ox + order.x, oy + order.y, mx, my, WATCH, sec); flag(ox + order.x, oy + order.y, WATCH); flag(mx, my, WATCH); }
  shown = ringed.size; for (const u of units) if (mine(u) && def(u).gathers) still.set(u.id, u.moving || u.digging ? 0 : (still.get(u.id) || 0) + dt);
  const lazy = idlers().length; $('bIdle').classList.toggle('hidden', !lazy); if (lazy) $('bIdle').textContent = `Idle workers: ${lazy} (I)`;
  cv.style.cursor = aiming || laying || target || spot || pal ? 'crosshair' : 'default'; drawMini();
  const s = snap ? Math.floor(snap.k / S.TICK) : 0; $('info').textContent = `${game.test ? 'TEST: ' + game.test : game.map.name}  ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
POOL.live = POOL.on; connect(); requestAnimationFrame(frame);
