// Battle Craft server: static files + WebSocket rooms with 4-digit codes. Each room runs one Game (sim.js);
// browsers send orders and draw snapshots.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const SH = require('./public/shared.js');
const CONTENT = require('./content.js');
const PROF = require('./profiles.js');
const TESTS = require('./tests.js');
const { Game } = require('./sim.js');
const { Bot, LEVELS } = require('./ai.js');

const PORT = +process.env.PORT || 3300;
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const json = (res, o) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };

const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/health') return json(res, { ok: true, players: wss.clients.size });
  if (url === '/tests.json') return json(res, TESTS.TESTS); if (url === '/levels.json') return json(res, Object.entries(LEVELS).map(([k, l]) => [k, l.name, l.does]));
  if (url === '/') url = '/index.html';
  if (url === '/content.json') { const C = CONTENT.load(); return json(res, { units: C.units, buildings: C.buildings }); } // for the labs
  if (['/test', '/test/', '/buildings', '/units', '/effects'].includes(url)) url = url.replace(/\/$/, '') + '.html';
  const f = path.normalize(path.join(PUB, url));
  if (!f.startsWith(PUB + path.sep) || f.includes('\0')) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
});

// ---------- rooms ----------
const rooms = new Map(), BOTS = ['Basalt', 'Kestrel', 'Quill'];
let nextId = 1;

class Room {
  constructor(code, test = null) {
    this.code = code; this.test = test; this.clients = new Map(); this.hostId = null; this.game = null; this.loop = null; this.bots = []; // bots: computer players, as their level
    this.map = test ? test.map : CONTENT.mapList(CONTENT.load())[0].id;
    rooms.set(code, this);
  }
  broadcast(o) { const s = JSON.stringify(o); for (const c of this.clients.values()) if (c.ws.readyState === 1) c.ws.send(s); }
  lobby() {
    this.broadcast({ t: 'lobby', code: this.code, host: this.hostId, map: this.map, maps: CONTENT.mapList(CONTENT.load()),
      levels: Object.entries(LEVELS).map(([k, l]) => [k, l.name]), full: this.count() >= this.seats(),
      players: [...[...this.clients.values()].map((c) => ({ id: c.id, name: c.name })), ...this.bots.map((level, i) => ({ id: -2 - i, name: BOTS[i], level, bot: i }))] });
  }
  count() { return this.clients.size + this.bots.length; }
  seats() { const m = CONTENT.load().maps[this.map]; return m ? Math.min(SH.MAX_PLAYERS, SH.parseMap(m).starts.length) : 0; }
  add(c) { // returns '' or why not
    if (this.game) return 'That game has already started';
    if (this.clients.size >= SH.MAX_PLAYERS) return 'That room is full'; if (this.count() >= SH.MAX_PLAYERS) this.bots.pop(); // people go before computers
    this.clients.set(c.id, c); c.room = this; if (this.hostId == null) this.hostId = c.id;
    this.lobby(); return '';
  }
  remove(c) {
    this.clients.delete(c.id); c.room = null;
    if (this.game) this.game.leave(c.id);
    if (!this.clients.size) { clearInterval(this.loop); rooms.delete(this.code); return; }
    if (this.hostId === c.id) this.hostId = this.clients.keys().next().value;
    if (!this.game) this.lobby();
  }
  start() { // returns '' or why not
    const C = CONTENT.load(), m = C.maps[this.map];
    if (!m) return 'Unknown map';
    if (this.count() > SH.parseMap(m).starts.length) return `That map is for ${SH.parseMap(m).starts.length} players at most`; const T = this.test, bots = T && T.ai ? [T.ai] : this.bots;
    this.game = new Game(C, this.map, [...[...this.clients.values()].map((c) => ({ id: c.id, name: c.name })), ...(T && T.versus ? [{ id: -1, name: 'Red' }] : []), ...bots.map((level, i) => ({ id: -2 - i, name: BOTS[i], level: LEVELS[level].name }))], T ? { ...T, test: T.name } : { fog: true }); const minds = [...bots.map((level, i) => new Bot(this.game, -2 - i, level)), ...(T && T.plays ? [new Bot(this.game, this.clients.keys().next().value, T.plays)] : [])]; for (const b of minds) b.rng += Math.floor(Math.random() * 1e6); /* no two matches the same */
    this.broadcast(this.game.startMsg());
    // fixed timestep on a fast timer, because Windows timers are coarse
    let last = performance.now(), acc = 0;
    this.loop = setInterval(() => {
      const now = performance.now(); acc = Math.min(0.25, acc + (now - last) / 1000); last = now;
      while (acc >= 1 / SH.TICK) {
        acc -= 1 / SH.TICK; this.game.step(); for (const b of minds) b.step();
        if (this.game.tick % SH.SNAP_EVERY) continue;
        const snap = this.game.snapshot(), all = JSON.stringify(snap); for (const c of this.clients.values()) { const v = this.game.view(c.id, snap); if (c.ws.readyState === 1) c.ws.send(v === snap ? all : JSON.stringify(v)); for (const o of [this.game.sites(c.id), this.game.econ(c.id), this.game.routes(c.id)]) if (o) c.send(o); }
      }
    }, 5);
    return '';
  }
}

function newCode() {
  for (let i = 0; i < 1000; i++) { const c = String(Math.floor(Math.random() * 10000)).padStart(4, '0'); if (!rooms.has(c)) return c; }
  return null;
}

// ---------- players ----------
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });
wss.on('error', (e) => { console.error(e.message); process.exit(1); }); // e.g. the port is taken
wss.on('connection', (ws) => {
  const c = { id: nextId++, ws, token: null, name: '', room: null };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    try { const why = handle(c, m); if (why) c.send({ t: 'err', msg: why }); } catch (e) { console.error('message', m.t, e); c.send({ t: 'err', msg: 'Server error' }); }
  });
  ws.on('close', () => { if (c.room) c.room.remove(c); });
});

function handle(c, m) { // returns '' (or nothing), or an error to show the player
  if (m.t === 'hello') {
    const p = PROF.login(m.token, m.name); c.token = p.token; c.name = p.name;
    return c.send({ t: 'welcome', id: c.id, token: c.token, name: c.name });
  }
  if (!c.token) return;
  const r = c.room, host = r && r.hostId === c.id && !r.game;
  switch (m.t) {
    case 'name': c.name = PROF.rename(c.token, m.name); if (r && !r.game) r.lobby(); return;
    case 'create': { if (r) return; const code = newCode(); return code ? new Room(code).add(c) : 'No free room codes'; }
    case 'join': { if (r) return; const to = rooms.get(String(m.code || '').trim()); return to && !to.test ? to.add(c) : 'No room with that code'; }
    case 'test': {
      if (r) return; const t = TESTS.find(String(m.k)); if (!t) return 'No such test';
      const room = new Room('T' + c.id, t); return room.add(c) || room.start();
    }
    case 'map': if (host && Object.hasOwn(CONTENT.load().maps, String(m.map))) { r.map = String(m.map); r.lobby(); } return;
    case 'solo': { if (r) return; const code = newCode(); if (!code) return 'No free room codes'; const room = new Room(code); room.bots = [Object.hasOwn(LEVELS, m.level) ? m.level : 'medium']; return room.add(c); }
    case 'bot': { // the host adds a computer player, changes its level, or takes it out
      if (!host) return; if (m.add) { if (r.count() >= r.seats()) return 'There is no free place on this map'; r.bots.push(r.bots[r.bots.length - 1] || 'medium'); } else if (!r.bots[m.i]) return; else if (m.level && Object.hasOwn(LEVELS, m.level)) r.bots[m.i] = m.level; else if (m.out) r.bots.splice(m.i, 1); r.lobby(); return;
    }
    case 'start': return host ? r.start() : '';
    case 'cmd': return r && r.game ? r.game.command(c.id, m) : '';
    case 'leave': if (r) r.remove(c); return c.send({ t: 'left' });
  }
}

server.listen(PORT, () => console.log(`Battle Craft on http://localhost:${PORT}  (data: ${PROF.DIR})`));
