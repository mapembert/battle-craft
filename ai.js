// Bot: a computer player. It gives the same orders as a person, through Game.command, and pays for everything.
// It only fights what it can see; its one unfair hint is where the enemy bases start, and the last building when it can't find any.
'use strict';
const SH = require('./public/shared.js');
const SEC = SH.TICK, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// every: seconds between thoughts. workers: how many it wants. first: army size (in bandwidth) of its first attack; grow: how much bigger each next one is. bases: how many Mainframes. waits: seconds before its first attack. army: how much of one it wants before spending on anything else. rest: seconds between attacks (25 if not given). most: the biggest army it keeps, in bandwidth. wary: it pulls back from a fight it is losing.
const LEVELS = {
  easy: { name: 'Easy', does: 'Small attacks, a long way apart. For learning the game.', every: 4, workers: 9, first: 4, grow: 2, bases: 1, waits: 420, rest: 140, most: 13, queue: 1, army: 0.5, plan: ['barracks', 'gas', 'barracks+2', 'turret', 'factory'] },
  medium: { name: 'Medium', does: 'Builds up steadily and gives you time between attacks.', every: 3, workers: 13, first: 8, grow: 4, bases: 1, waits: 330, rest: 90, most: 26, queue: 1, army: 0.7, plan: ['barracks', 'gas', 'barracks+2', 'factory', 'turret', 'barracks*2', 'armory', 'factory+2', 'weapons', 'hq+2', 'airfield'] },
  hard: { name: 'Hard', does: 'Attacks early and keeps coming.', every: 1.5, workers: 26, first: 14, grow: 8, bases: 2, waits: 210, queue: 1, army: 1, plan: ['barracks', 'gas', 'barracks*2', 'barracks+2', 'factory', 'turret', 'armory', 'hq*2', 'weapons', 'gas*2', 'factory+2', 'flak', 'hq+2', 'armour', 'supply+2', 'airfield', 'factory*2', 'weapons+2', 'hq+3', 'factory+3', 'barracks+3'] },
  expert: { name: 'Expert', does: 'Expands fast, researches everything and picks its fights.', every: 0.6, workers: 40, first: 26, grow: 14, bases: 3, waits: 200, queue: 2, army: 1.5, wary: true, plan: ['barracks', 'gas', 'barracks*2', 'barracks+2', 'factory', 'hq*2', 'armory', 'weapons', 'gas*2', 'factory+2', 'turret', 'factory*2', 'hq+2', 'armour', 'flak', 'supply+2', 'weapons+2', 'hq*3', 'airfield', 'armour+2', 'hq+3', 'factory+3', 'gas*3', 'airfield+2', 'barracks+3', 'weapons+3', 'armour+3', 'airfield+3', 'factory*3'] },
};
const LIKES = { rifle: 5, shield: 3, spider: 0.4, repair: 0.8, rocket: 3, hacker: 0.5, cipher: 0.6, buggy: 2, tank: 5, artillery: 2.5, flakwalker: 0.3, burrower: 1, titan: 6, scout: 0.3, gunship: 3, lifter: 0, bomber: 1.5, hive: 5 };

class Bot {
  constructor(game, id, level) {
    this.g = game; this.id = id; this.seat = game.seats.find((s) => s.id === id); this.me = this.seat.seat; this.L = LEVELS[level] || LEVELS.medium; this.next = 1 + this.me; this.rng = 7 + this.me * 131 + game.seats.length;
    this.size = this.L.first; this.wave = null; this.last = 0; this.rallied = new Set();
    this.fields = []; for (const n of game.nodes) if (n.type === 'ore') { const f = this.fields.find((q) => q.l.some((m) => dist(m, n) < 90)); if (f) f.l.push(n); else this.fields.push({ l: [n] }); }
    const G = game.g, seen = new Uint8Array(G.w * G.h), todo = [[this.seat.start.x, this.seat.start.y]]; while (todo.length) { const [x, y] = todo.pop(), t = G.at(x, y); if (!t || !t.walk || seen[y * G.w + x]) continue; seen[y * G.w + x] = 1; todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    this.fields = this.fields.filter((f) => seen[Math.floor(f.l[0].y / SH.TILE) * G.w + Math.floor(f.l[0].x / SH.TILE)]); // not the ones only a Lifter can reach
    for (const f of this.fields) { f.x = f.l.reduce((a, n) => a + n.x, 0) / f.l.length; f.y = f.l.reduce((a, n) => a + n.y, 0) / f.l.length; }
  }
  rand() { this.rng = (this.rng * 1103515245 + 12345) % 2147483648; return this.rng / 2147483648; }
  cmd(k, o) { return this.g.command(this.id, { k, ...o }); }
  step() { if (this.g.tick < this.next || this.seat.out || this.g.over) return; this.next = this.g.tick + Math.round(this.L.every * SEC); this.think(); }
  think() {
    const g = this.g, me = this.me; this.units = g.units.filter((u) => u.seat === me); this.workers = this.units.filter((u) => u.digs); this.army = this.units.filter((u) => u.w && !u.digs && !u.until); this.blds = g.blds.filter((b) => b.seat === me);
    this.hqs = this.blds.filter((b) => b.kind === 'hq' && b.ready); this.home = this.hqs[0] || this.blds[0]; if (!this.home) return; const mid = { x: g.W / 2, y: g.H / 2 }, d = dist(this.home, mid) || 1; this.front = { x: this.home.x + (mid.x - this.home.x) / d * 120, y: this.home.y + (mid.y - this.home.y) / d * 95 };
    this.keep = { ore: 0, oil: 0 }; this.labour(); this.grow(); this.train(); this.fight();
  }
  can(d) { return this.seat.ore - this.keep.ore >= d.ore && (!d.oil || this.seat.oil - this.keep.oil >= d.oil); }

  // ---------- workers ----------
  labour() {
    const g = this.g, on = (n) => this.workers.filter((u) => u.order && u.order.node === n).length, free = (u) => u.order && u.order.k === 'gather' && u.order.node.type === 'ore' && !u.carry;
    for (const u of this.workers) if (!u.order) { const b = [...this.hqs].sort((a, c) => dist(a, u) - dist(c, u))[0], n = b && (g.seam(u, 'ore', b, 260) || g.seam(u, 'ore', u, 1e9)); if (n) this.cmd('gather', { ids: [u.id], node: n.id }); }
    for (const b of this.blds) {
      if (!b.ready && !this.workers.some((u) => u.order && u.order.sites && u.order.sites.includes(b))) this.send(b, 1);
      if (b.ready && b.hp < b.max * 0.75 && this.seat.ore > 30 && !this.workers.some((u) => u.order && u.order.sites && u.order.sites.includes(b)) && !this.foes(b, 200).length) this.send(b, 2);
      if (b.kind === 'gas' && b.ready && b.node.left > 0) { const n = on(b.node); if (n < 3 && this.workers.length > 6) { const u = this.workers.filter(free).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (u && dist(u, b) < 500) this.cmd('gather', { ids: [u.id], node: b.id }); } }
    }
    for (const b of this.hqs) if (!b.moved && b !== this.hqs[0]) { b.moved = true; const n = g.seam(this.workers[0] || { id: 0 }, 'ore', b, 260), l = this.workers.filter(free).filter((u) => dist(u, b) > 260).slice(0, 6); if (n && this.workers.length > 14) this.cmd('gather', { ids: l.map((u) => u.id), node: n.id }); } // a new base gets a start
  }
  send(b, n) { const l = this.workers.filter((u) => !u.order || u.order.k === 'gather').sort((p, q) => dist(p, b) - dist(q, b)).slice(0, n); if (l.length) this.cmd('gather', { ids: l.map((u) => u.id), node: b.id }); }

  // ---------- building ----------
  count(kind) { return this.blds.filter((b) => b.kind === kind).length; }
  spot(kind) { // room with two free squares all round, so robots can get past; towards the middle of the map
    const g = this.g, mid = Math.atan2(g.H / 2 - this.home.y, g.W / 2 - this.home.x), guns = ['turret', 'flak', 'siege'].includes(kind), base = guns ? this.hqs[Math.floor(this.rand() * this.hqs.length)] || this.home : this.home, S = SH.SQ;
    for (let R = guns ? 110 : 75; R < 330; R += 22) for (let k = 0; k < 15; k++) {
      const a = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3, p = g.plot(kind, base.x + Math.cos(a) * R, base.y + Math.sin(a) * R * 0.8, this.me); if (!p.ok) continue;
      if ([[2, 2], [-2, -2], [2, -2], [-2, 2]].every(([i, j]) => g.plot(kind, p.x + i * S.x, p.y + j * S.y, this.me).ok) && !g.blds.some((b) => dist(b, p) < 40)) return p;
    } return null;
  }
  place(kind) { // true once it is on its way
    const g = this.g; let p = null; if (this.workers.length < 3) return false;
    if (kind === 'gas') { for (const b of this.hqs) p = p || g.nearest(b, (n) => n.type === 'oil' && n.left > 0 && !n.pump && !g.blds.some((q) => q.node === n), 230); } else if (kind === 'hq') p = this.site(); else p = this.spot(kind); if (!p) return false;
    const u = this.workers.filter((w) => !w.order || w.order.k === 'gather').sort((a, b) => dist(a, p) - dist(b, p))[0]; return !!u && !this.cmd('place', { ids: [u.id], kind, x: p.x, y: p.y });
  }
  site() { // where the next Mainframe goes: the nearest ore field nobody has
    const g = this.g, l = this.fields.filter((f) => f.l.filter((n) => n.left > 0).length > 2 && !g.blds.some((b) => b.kind === 'hq' && dist(b, f) < 230)).sort((a, b) => dist(a, this.home) - dist(b, this.home));
    for (const f of l.slice(0, 2)) { let best = null, bd = 1e9; for (let R = 50; R < 130; R += 16) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, p = g.plot('hq', f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, this.me); if (!p.ok) continue; const s = f.l.reduce((t, n) => t + dist(n, p), 0) / f.l.length; if (s < bd) { bd = s; best = p; } } if (best) return best; } return null;
  }
  grow() {
    const g = this.g, B = g.C.buildings, R = g.C.rules.research.list, [used, cap] = g.bandwidth(this.me), makers = this.blds.filter((b) => b.ready && ['hq', 'barracks', 'factory', 'airfield'].includes(b.kind)).length;
    const seams = this.hqs.reduce((t, b) => t + g.nodes.filter((n) => n.type === 'ore' && dist(n, b) < 200).length, 0), want = Math.min(this.L.workers, seams * 2 + this.count('gas') * 3 + 2), d = g.C.units.worker, saving = (x) => { this.keep.ore += x.ore; this.keep.oil += x.oil || 0; };
    if (!this.hqs.length) { if (this.count('hq') === 0 && this.can(B.hq)) this.place('hq'); return saving(B.hq); }
    let have = this.workers.length + this.hqs.reduce((t, b) => t + b.queue.length, 0); for (const b of this.hqs) if (!b.up && have < want && b.queue.length < 1 && this.can(d) && !this.cmd('build', { at: b.id, kind: 'worker' })) have++;
    if (cap < g.C.rules.maxBandwidth && used + 3 + makers * 2 > cap && this.blds.filter((b) => b.kind === 'supply' && !b.ready).length < (makers > 4 ? 2 : 1)) { if (this.can(B.supply)) this.place('supply'); saving(B.supply); }
    if (this.workers.length < 8 && this.count('barracks') === 0) return; let tries = 0; const mins = g.tick / SEC / 60, strong = this.army.reduce((t, u) => t + u.band, 0) >= Math.min(24, 3 + mins * 2.5) * this.L.army;
    for (const step of this.L.plan) { // the first thing on the list not done yet: do it, or save for it
      const m = /^([a-z]+)([*+]?)(\d*)$/.exec(step), kind = m[1], n = +m[3] || 1;
      if (R[kind]) { const at = this.blds.find((b) => b.kind === 'armory' && b.ready && !b.up); if (this.seat.tech[kind] >= n || !at || at.queue.length) continue; const x = g.item(kind, this.me); if (!x || !g.owns(this.me, x.needs)) continue; if (this.can(x)) this.cmd('build', { at: at.id, kind }); else if (strong) saving(x); if (++tries > 1) return; continue; }
      if (m[2] === '+') { if (this.blds.some((b) => b.kind === kind && (b.tier + 1 >= n || b.up))) continue; const b = this.blds.find((q) => q.kind === kind && q.ready), x = b && B[kind].upgrades[b.tier]; if (!x || !g.owns(this.me, x.needs)) continue; if (this.can(x)) this.cmd('upgrade', { at: b.id }); else if (strong) saving(x); if (++tries > 1) return; continue; }
      if (this.count(kind) >= (m[2] === '*' ? Math.min(n, kind === 'hq' ? this.L.bases : 9) : 1) || !g.owns(this.me, B[kind].needs) || (this.blocked && this.blocked[kind] > g.tick)) continue; if (this.can(B[kind]) && (strong || makers < 3)) { if (!this.place(kind)) (this.blocked = this.blocked || {})[kind] = g.tick + 20 * SEC; } else if (strong || makers < 3) saving(B[kind]); if (++tries > 1) return;
    }
    if (this.seat.ore > 900) for (const k of ['barracks', 'factory', 'turret']) if (this.count(k) < (this.L.bases + 2) && g.owns(this.me, B[k].needs)) { this.place(k); break; } // too much ore: more of everything
  }

  // ---------- the army ----------
  foes(p, r) { const g = this.g; return g.units.filter((u) => u.seat !== this.me && dist(u, p) < r && g.seen(u, this.me)); }
  train() {
    const g = this.g, seenAir = g.units.some((u) => u.air && u.seat !== this.me && u.w && g.seen(u, this.me)); if (seenAir) this.air = g.tick;
    if (this.L.most && this.army.reduce((t, u) => t + u.band, 0) + this.blds.reduce((t, b) => t + b.queue.reduce((q, k) => q + ((g.C.units[k] || {}).gathers ? 0 : (g.C.units[k] || {}).bandwidth || 0), 0), 0) >= this.L.most) return;
    for (const b of this.blds) {
      if (!b.ready || b.up || !['barracks', 'factory', 'airfield'].includes(b.kind) || b.queue.length >= this.L.queue) continue; const name = g.C.buildings[b.kind].name;
      if (!this.rallied.has(b.id)) { this.rallied.add(b.id); this.cmd('rally', { at: b.id, pts: [[this.front.x, this.front.y]] }); }
      const l = Object.keys(g.C.units).filter((k) => { const u = g.C.units[k]; return u.at === name && u.time && u.level <= b.tier + 1 && LIKES[k]; }).map((k) => { const u = g.C.units[k], n = this.army.filter((q) => q.kind === g.kinds.indexOf(k)).length; return { k, d: u, w: LIKES[k] * (this.air > g.tick - 60 * SEC && u.weapon && ['air', 'both'].includes(u.weapon.hits) ? 4 : 1) / (1 + n * (k === 'repair' || k === 'hacker' || k === 'scout' ? 1 : 0.12)) }; });
      let r = this.rand() * l.reduce((t, q) => t + q.w, 0), pick = l[0]; for (const q of l) { r -= q.w; if (r <= 0) { pick = q; break; } } if (!pick) continue;
      if (!this.can(pick.d)) { const cheap = l.filter((q) => this.can(q.d) && !q.d.oil && q.w > 0.5)[0]; if (!cheap || this.seat.ore < 250) continue; pick = cheap; } this.cmd('build', { at: b.id, kind: pick.k });
    }
  }
  target() { // the nearest enemy building it knows of; otherwise where they began; otherwise a hint
    const g = this.g, from = this.wave || this.home, l = [...this.seat.known.values()].filter((q) => q[2] !== this.me).map((q) => ({ x: q[3], y: q[4] })); if (l.length) return l.sort((a, b) => dist(a, from) - dist(b, from))[0];
    const s = g.seats.filter((q) => q.seat !== this.me && !q.out).map((q) => ({ x: (q.start.x + 0.5) * SH.TILE, y: (q.start.y + 0.5) * SH.TILE })).filter((p) => !g.sees(this.me, p.x, p.y)).sort((a, b) => dist(a, this.home) - dist(b, this.home))[0]; if (s) return s;
    return g.blds.filter((b) => b.seat !== this.me).sort((a, b) => dist(a, from) - dist(b, from))[0] || null;
  }
  go(l, p, k = 'fight') { if (l.length) this.cmd(k, { ids: l.map((u) => u.id), pts: [[p.x, p.y]] }); }
  fight() {
    const g = this.g, now = g.tick, size = this.army.reduce((t, u) => t + u.band, 0), all = this.army; g.sites(this.id, true); // keeps what it knows up to date
    let threat = null; for (const b of this.blds) { const f = this.foes(b, 230)[0]; if (f) { threat = f; break; } }
    if (threat && !(this.wave && dist(this.wave, threat) < 400)) { if (now - (this.alert || -999) > 3 * SEC) { this.alert = now; const near = this.wave ? all.filter((u) => dist(u, this.home) < 450) : all; this.go(near.filter((u) => !u.chasing), threat); } if (!this.wave) return; }
    if (this.wave) {
      const w = this.wave, l = all.filter((u) => w.ids.has(u.id)), left = l.reduce((t, u) => t + u.band, 0); if (left < w.size * 0.3 || !l.length) { this.go(l, this.front, 'move'); this.wave = null; this.last = now; return; }
      const cx = l.reduce((t, u) => t + u.x, 0) / l.length, cy = l.reduce((t, u) => t + u.y, 0) / l.length; w.x = cx; w.y = cy;
      if (this.L.wary) { const them = this.foes(w, 240).reduce((t, u) => t + (u.w ? u.band : 0), 0) + g.blds.filter((b) => g.armed(b) && b.ready && b.seat !== this.me && dist(b, w) < 240 && g.sees(this.me, b.x, b.y)).length * 3; if (them > left * 1.5 && dist(w, this.home) > 350) { this.go(l, this.front, 'move'); this.wave = null; this.last = now; this.size = Math.max(this.size, Math.min(90, them * 1.3)); return; } }
      if (w.stage) { const close = l.filter((u) => dist(u, w.stage) < 130).length; if (close > l.length * 0.7 || now > w.until) { w.stage = null; w.sent = 0; } else return; }
      const idle = l.filter((u) => !u.order && !u.foe); if (idle.length > l.length * 0.4 || now - w.sent > 20 * SEC || !w.sent) { const t = this.target(); if (t) { this.go(w.sent && now - w.sent <= 20 * SEC ? idle : l.filter((u) => !u.chasing), t); w.sent = now; } }
      const more = all.filter((u) => !w.ids.has(u.id)); if (!this.L.rest && more.reduce((t, u) => t + u.band, 0) >= Math.max(8, w.size * 0.4)) { for (const u of more) w.ids.add(u.id); w.size += more.reduce((t, u) => t + u.band, 0) * 0.6; const t = this.target(); if (t) this.go(more, t); } return;
    }
    const [used, cap] = g.bandwidth(this.me); if ((size >= this.size && now > this.L.waits * SEC && now - this.last > (this.L.rest || 25) * SEC) || (used > cap - 4 && size > 60)) {
      const t = this.target(); if (!t) return; const d = dist(t, this.home), k = Math.max(0, d - 330) / d, stage = d > 450 ? { x: this.home.x + (t.x - this.home.x) * k, y: this.home.y + (t.y - this.home.y) * k } : null;
      this.wave = { ids: new Set(all.map((u) => u.id)), size, stage, until: now + 30 * SEC, sent: 0, x: this.home.x, y: this.home.y }; this.size += this.L.grow; this.waves = (this.waves || 0) + 1; this.began = this.began || now; this.go(all, stage || t); if (!stage) this.wave.sent = now;
    }
  }
}
module.exports = { Bot, LEVELS };
