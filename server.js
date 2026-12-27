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
const TESTS = require('./tests.js'), SCENES = process.env.BC_SCENES ? require(process.env.BC_SCENES) : null; // SCENES: prepared games, only for the automatic checks
const { Game } = require('./sim.js');
const { Bot, LEVELS } = require('./ai.js');

const PORT = +process.env.PORT || 3300;
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
const json = (res, o) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };

const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/health') return json(res, { ok: true, players: wss.clients.size });
  if (url === '/setup.json') { const C = CONTENT.load(); return json(res, { levels: Object.entries(LEVELS).map(([k, l]) => [k, l.name]), forces: Object.entries(C.rules.forces).map(([k, f]) => [k, f.name]), maps: CONTENT.mapList(C).map((q) => [q.id, q.name, q.starts]), speeds: SH.SPEEDS.filter((v) => v) }); } if (url === '/levels.json') return json(res, Object.entries(LEVELS).map(([k, l]) => [k, l.name, l.does]));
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
let nextId = 1; const WAIT = +process.env.BC_WAIT || 120, IDLE = 300; // seconds a lost player's place is kept, and a game with nobody left in it

class Room {
  constructor(code, test = null) {
    this.code = code; this.test = test; this.clients = new Map(); this.hostId = this.maker = null; /* maker: the first host, who gets the job back after a lost connection */ this.game = null; this.loop = null; this.bots = []; // bots: computer players, as { level, team, force }
    this.speed = 1; // of the game, one of SH.SPEEDS; the host sets it for everybody
    this.away = new Map(); this.idle = 0; // away: players who lost the connection, as { id, name, token, left: seconds until they are out }; idle: seconds nobody has been here
    this.map = test ? test.map : CONTENT.mapList(CONTENT.load())[0].id;
    rooms.set(code, this);
  }
  broadcast(o) { const s = JSON.stringify(o); for (const c of this.clients.values()) if (c.ws.readyState === 1) c.ws.send(s); }
  pace(v, by) { // sets the speed, or (without v) only tells everybody what it is and who may change it
    if (v != null) this.speed = v; this.broadcast({ t: 'speed', v: this.speed, host: this.hostId, by });
  }
  tell() { for (const c of this.clients.values()) for (const o of [this.game.sites(c.id), this.game.econ(c.id), this.game.routes(c.id)]) if (o) c.send(o); }
  heir(c) { if (this.hostId !== c.id || !this.clients.size) return; this.hostId = this.clients.keys().next().value; if (this.game) this.pace(this.speed || 1); } // the host is gone: somebody else takes over, and a paused game goes on
  lobby() {
    this.broadcast({ t: 'lobby', code: this.code, host: this.hostId, map: this.map, maps: CONTENT.mapList(CONTENT.load()),
      levels: Object.entries(LEVELS).map(([k, l]) => [k, l.name]), full: this.count() >= this.seats(),
      players: [...[...this.clients.values()].map((c) => ({ id: c.id, name: c.name, team: c.team, force: c.force })), ...this.bots.map((b, i) => ({ id: -2 - i, name: BOTS[i], level: b.level, team: b.team, force: b.force, bot: i }))],
      forces: Object.entries(CONTENT.load().rules.forces).map(([k, f]) => [k, f.name, f.does]) });
  }
  count() { return this.clients.size + this.bots.length; }
  seats() { const m = CONTENT.load().maps[this.map]; return m ? Math.min(SH.MAX_PLAYERS, SH.parseMap(m).starts.length) : 0; }
  newTeam() { const l = [...this.clients.values(), ...this.bots].map((q) => q.team); return [0, 1, 2, 3].find((t) => !l.includes(t)) ?? 0; } // everybody starts on a team of their own
  add(c) { // returns '' or why not
    if (this.game) return 'That game has already started';
    if (this.clients.size >= SH.MAX_PLAYERS) return 'That room is full'; if (this.count() >= SH.MAX_PLAYERS) this.bots.pop(); // people go before computers
    c.team = this.newTeam(); this.clients.set(c.id, c); c.room = this; if (this.hostId == null) this.hostId = this.maker = c.id;
    this.lobby(); return '';
  }
  close() { clearInterval(this.loop); rooms.delete(this.code); }
  remove(c) { // for good
    this.clients.delete(c.id); c.room = null;
    if (this.game) this.game.leave(c.id);
    if (!this.clients.size && !this.away.size) return this.close(); if (!this.clients.size) return;
    this.heir(c);
    if (!this.game) this.lobby();
  }
  drop(c) { // the connection is gone: in a game their place is kept for a while
    const s = this.game && !this.test && !this.game.over && this.game.seats.find((q) => q.id === c.id); if (!s || s.out) return this.remove(c);
    this.clients.delete(c.id); c.room = null; this.away.set(c.id, { id: c.id, name: c.name, token: c.token, left: WAIT }); this.idle = 0; this.heir(c);
    this.broadcast({ t: 'note', msg: `${c.name} lost the connection. Keeping their place for ${WAIT >= 60 ? Math.round(WAIT / 60) + ' minutes' : WAIT + ' seconds'}` });
  }
  back(c, id) { // the same player on a new connection
    this.away.delete(id); c.id = id; c.room = this; this.clients.set(id, c); c.send({ t: 'welcome', id, token: c.token, name: c.name, back: true }); c.send(this.game.resume(id)); if (this.clients.size === 1 || id === this.maker) this.hostId = id; this.pace();
    for (const o of this.clients.values()) if (o !== c) o.send({ t: 'note', msg: `${c.name} is back`, good: true });
  }
  wait(dt) { // true while the game stands still because nobody is here
    if (!this.clients.size) { this.idle += dt; if (this.idle > IDLE) this.close(); return true; } this.idle = 0;
    for (const a of this.away.values()) if ((a.left -= dt) <= 0) { this.away.delete(a.id); this.broadcast({ t: 'note', msg: `${a.name} did not come back` }); this.game.leave(a.id); } return false;
  }
  start() { // returns '' or why not
    const C = CONTENT.load(), m = C.maps[this.map];
    if (!m) return 'Unknown map';
    if (this.count() > SH.parseMap(m).starts.length) return `That map is for ${SH.parseMap(m).starts.length} players at most`; const T = this.test, S = T && T.sides, bots = S ? S.slice(1) : this.bots, COLOUR = ['Blue', 'Red', 'Green', 'Gold']; /* S: a game of computers, set up on the test page */ if (!T && this.count() > 1 && new Set([...this.clients.values(), ...this.bots].map((q) => q.team)).size < 2) return 'Everybody is on the same team. Put somebody on another one';
    this.game = new Game(C, this.map, [...[...this.clients.values()].map((c) => ({ id: c.id, name: c.name, ...(S ? { name: COLOUR[0], level: LEVELS[S[0].level].name, team: S[0].team, force: S[0].force } : T ? {} : { team: c.team, force: c.force }) })), ...(T && T.versus ? [{ id: -1, name: 'Red' }] : []), ...bots.map((b, i) => ({ id: -2 - i, name: S ? COLOUR[i + 1] : BOTS[i], level: LEVELS[b.level].name, team: b.team, force: b.force }))], T ? { ...T, test: T.name } : { fog: true }); const minds = [...bots.map((b, i) => new Bot(this.game, -2 - i, b.level)), ...(T && T.plays ? [new Bot(this.game, this.clients.keys().next().value, T.plays)] : [])]; for (const b of minds) b.rng += Math.floor(Math.random() * 1e6); /* no two matches the same */
    this.broadcast(this.game.startMsg()); this.pace((T && T.speed) || 1);
    // fixed timestep on a fast timer, because Windows timers are coarse
    let last = performance.now(), acc = 0;
    this.loop = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000; last = now; if (this.wait(dt)) return; acc = Math.min(0.25 * Math.max(1, this.speed), acc + dt * this.speed);
      while (acc >= 1 / SH.TICK) {
        if (performance.now() - now > 25) { acc = 0; break; } // too much for this computer: run as fast as it can, and leave time for the other rooms
        acc -= 1 / SH.TICK; this.game.step(); for (const b of minds) b.step();
        if (this.game.tick % (SH.SNAP_EVERY * Math.max(1, this.speed))) continue; // never more than 15 a second
        const snap = this.game.snapshot(), all = JSON.stringify(snap); for (const c of this.clients.values()) { const v = this.game.view(c.id, snap); if (c.ws.readyState === 1) c.ws.send(v === snap ? all : JSON.stringify(v)); } this.tell();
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
  const c = { id: nextId++, ws, token: null, name: '', room: null, force: 'robots' };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  ws.on('error', () => {});
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    try { const why = handle(c, m); if (why) c.send({ t: 'err', msg: why }); } catch (e) { console.error('message', m.t, e); c.send({ t: 'err', msg: 'Server error' }); }
  });
  ws.on('close', () => { if (c.room) c.room.drop(c); }); ws.alive = 2; ws.on('pong', () => { ws.alive = 2; });
});
setInterval(() => { for (const ws of wss.clients) if (ws.alive-- <= 0) ws.terminate(); else ws.ping(); }, 5000).unref(); // a tunnel can lose somebody without a word

function comeBack(c, was) { // is there a game this player dropped out of? was: the id this tab had, so a second tab doesn't push out the first
  for (const r of rooms.values()) if (r.game && !r.test) {
    const old = r.clients.get(was); if (old && old !== c && old.token === c.token) { old.room = null; old.send({ t: 'moved' }); old.ws.close(); r.back(c, was); return true; }
    const a = [...r.away.values()].filter((q) => q.token === c.token).sort((p, q) => (q.id === was) - (p.id === was))[0]; if (a) { r.back(c, a.id); return true; }
  } return false;
}

function handle(c, m) { // returns '' (or nothing), or an error to show the player
  if (m.t === 'hello') {
    if (c.token) return;
    const p = PROF.login(m.token, m.name); c.token = p.token; c.name = p.name; if (!m.fresh && comeBack(c, m.was)) return; /* fresh: a test page, which wants its own game */
    return c.send({ t: 'welcome', id: c.id, token: c.token, name: c.name });
  }
  if (!c.token) return;
  const r = c.room, host = r && r.hostId === c.id && !r.game;
  switch (m.t) {
    case 'name': c.name = PROF.rename(c.token, m.name); if (r && !r.game) r.lobby(); return;
    case 'create': { if (r) return; const code = newCode(); return code ? new Room(code).add(c) : 'No free room codes'; }
    case 'join': { if (r) return; const to = rooms.get(String(m.code || '').trim()); return to && !to.test ? to.add(c) : 'No room with that code'; }
    case 'test': {
      if (r) return; const t = m.k === 'bots' ? TESTS.bots(m, CONTENT.load(), LEVELS) : SCENES && SCENES.find(String(m.k)); if (!t) return 'No such test'; if (typeof t === 'string') return t;
      const room = new Room('T' + c.id, t); return room.add(c) || room.start();
    }
    case 'map': if (host && Object.hasOwn(CONTENT.load().maps, String(m.map))) { r.map = String(m.map); r.lobby(); } return;
    case 'solo': { if (r) return; const code = newCode(); if (!code) return 'No free room codes'; const room = new Room(code); room.bots = [{ level: Object.hasOwn(LEVELS, m.level) ? m.level : 'medium', team: 1, force: 'robots' }]; return room.add(c); }
    case 'bot': { // the host adds a computer player, changes its level, or takes it out
      if (!host) return; if (m.add) { if (r.count() >= r.seats()) return 'There is no free place on this map'; r.bots.push({ level: r.bots.length ? r.bots[r.bots.length - 1].level : 'medium', team: r.newTeam(), force: 'robots' }); } else if (!r.bots[m.i]) return; else if (m.level && Object.hasOwn(LEVELS, m.level)) r.bots[m.i].level = m.level; else if (m.out) r.bots.splice(m.i, 1); r.lobby(); return;
    }
    case 'team': { // your own, or anybody's for the host
      if (!r || r.game || ![0, 1, 2, 3].includes(m.team) || (m.id !== c.id && !host)) return; const who = r.clients.get(m.id) || r.bots[-2 - m.id]; if (who) { who.team = m.team; r.lobby(); } return;
    }
    case 'force': { // robots or the Overgrowth: your own, or a computer's for the host
      if (!r || r.game || !Object.hasOwn(CONTENT.load().rules.forces, String(m.force)) || (m.id !== c.id && !host)) return; const who = m.id === c.id ? c : r.bots[-2 - m.id]; if (who) { who.force = m.force; r.lobby(); } return;
    }
    case 'start': return host ? r.start() : '';
    case 'cmd': { if (!r || !r.game) return ''; const why = r.game.command(c.id, m); if (!r.speed) r.tell(); return why; } // orders can be given while the game is paused
    case 'speed': { if (!r || !r.game || !SH.SPEEDS.includes(m.v)) return; if (r.hostId !== c.id) return 'Only the host can change the speed'; if (m.v !== r.speed) r.pace(m.v, c.id); return; }
    case 'leave': if (r) r.remove(c); return c.send({ t: 'left' });
  }
}

server.listen(PORT, () => console.log(`Battle Craft on http://localhost:${PORT}  (data: ${PROF.DIR})`));
