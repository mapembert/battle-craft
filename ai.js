// Bot: a computer player. It gives the same orders as a person, through Game.command, and pays for everything.
// It only fights what it can see; its one unfair hint is where the enemy bases start, and the last building when it can't find any.
'use strict';
const SH = require('./public/shared.js');
const SEC = SH.TICK, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// every: seconds between thoughts. workers: how many it wants. first: army size (in bandwidth) of its first attack; grow: how much bigger each next one is. bases: how many Mainframes. waits: seconds before its first attack. army: how much of one it wants before spending on anything else. rest: seconds between attacks (25 if not given). most: the biggest army it keeps, in bandwidth. wary: it pulls back from a fight it is losing. raids: seconds between landings behind an enemy base with a Lifter. dodges: it clears the spot a missile is aimed at. strikes: seconds between its own missiles. thrifty: 1: when ore piles up or oil runs short, it builds more pumps and factories; 2: it also expands early and saves for better technology (too slow for Hard, which attacks early).
const LEVELS = {
  easy: { name: 'Easy', does: 'Small attacks, a long way apart. For learning the game.', every: 4, workers: 9, first: 4, grow: 2, bases: 1, waits: 420, rest: 140, most: 13, queue: 1, army: 0.5, plan: ['barracks', 'gas', 'barracks+2', 'turret', 'factory'] },
  medium: { name: 'Medium', does: 'Builds up steadily and gives you time between attacks.', every: 3, workers: 13, first: 8, grow: 4, bases: 1, waits: 330, rest: 90, most: 26, queue: 1, army: 0.7, plan: ['barracks', 'gas', 'barracks+2', 'factory', 'turret', 'barracks*2', 'armory', 'factory+2', 'weapons', 'hq+2', 'airfield'] },
  hard: { name: 'Hard', does: 'Attacks early, keeps coming, and lands behind your base.', raids: 150, dodges: true, thrifty: 1, every: 1.5, workers: 26, first: 14, grow: 8, bases: 2, waits: 210, queue: 1, army: 1, plan: ['barracks', 'gas', 'barracks*2', 'barracks+2', 'factory', 'turret', 'armory', 'hq*2', 'weapons', 'gas*2', 'airfield', 'bunker', 'hq+2', 'flak', 'factory+2', 'armour', 'supply+2', 'factory*2', 'weapons+2', 'hq+3', 'factory+3', 'barracks+3'] },
  expert: { name: 'Expert', does: 'Expands fast, raids, picks its fights and builds missiles.', raids: 90, dodges: true, thrifty: 2, strikes: 60, every: 0.6, workers: 40, first: 26, grow: 14, bases: 3, waits: 200, queue: 2, army: 1.5, wary: true, plan: ['barracks', 'gas', 'barracks*2', 'barracks+2', 'factory', 'hq*2', 'armory', 'weapons', 'gas*2', 'airfield', 'hq+2', 'factory+2', 'turret', 'bunker', 'factory*2', 'armour', 'flak', 'supply+2', 'weapons+2', 'hq*3', 'armour+2', 'hq+3', 'factory+3', 'bunker*2', 'gas*3', 'airfield+2', 'barracks+3', 'silo', 'weapons+3', 'armour+3', 'airfield+3', 'factory*3'] },
};
const LIKES = { rifle: 5, shield: 3, spider: 0.4, repair: 0.8, rocket: 3, hacker: 0.5, cipher: 0.6, buggy: 2, tank: 5, artillery: 2.5, flakwalker: 0.3, burrower: 1, titan: 6, scout: 0.3, gunship: 3, lifter: 0, bomber: 1.5, hive: 5,
  thornling: 4, snapper: 4, sporecap: 0.8, strangler: 5, tumbler: 1, briar: 5, podlobber: 2.5, oldroot: 6, seedwing: 0.3, stormpetal: 3, driftpod: 0, isle: 2.5,
  nipper: 4, scarab: 4, honeypot: 0.8, spitter: 5, cricket: 1, centipede: 5, mantis: 3, bombardier: 2.5, queen: 6, firefly: 0.3, hornet: 3, moth: 0, dreadfly: 2.5 }, FEW = new Set(['repair', 'hacker', 'scout', 'sporecap', 'seedwing', 'honeypot', 'firefly']); // FEW: one or two are enough

class Bot {
  constructor(game, id, level) {
    this.g = game; this.id = id; this.seat = game.seats.find((s) => s.id === id); this.me = this.seat.seat; this.L = LEVELS[level] || LEVELS.medium; this.next = 1 + this.me; this.rng = 7 + this.me * 131 + game.seats.length;
    const U = game.C.units, own = Object.keys(U).filter((k) => U[k].force === this.seat.force); this.B = Object.fromEntries(Object.entries(game.C.rules.forces[this.seat.force].kinds).map(([role, k]) => [role, game.C.buildings[k]])); this.digger = own.find((k) => U[k].gathers); this.lifter = own.find((k) => U[k].carries); this.own = own; // B: my force's buildings by role; plans name roles, so every force can follow them
    if (this.seat.force !== 'robots') { const plants = this.seat.force === 'overgrowth'; // plants and insects fight close up: they win by numbers, and lose more by running away than by fighting on. They have no bunkers: more guns instead. Only the plants save up for a big first attack: insects that did beat robots nearly every time
      let guns = 1; this.L = { ...this.L, wary: false, first: this.L.wary && plants ? 36 : this.L.first, plan: this.L.plan.flatMap((s) => (/^bunker/.test(s) ? [`turret*${guns += 1}`] : this.L.wary && plants && s === 'armory' ? ['barracks*3', s] : [s])) };
    }
    this.size = this.L.first; this.wave = null; this.last = 0; this.rallied = new Set(); this.raid = null; this.raided = 0; this.away = new Set(); this.did = { raids: 0, landed: 0, strikes: 0, manned: 0, dodged: 0 }; // away: robots on a raid, who don't march with the army
    this.fields = []; for (const n of game.nodes) if (n.type === 'ore') { const f = this.fields.find((q) => q.l.some((m) => dist(m, n) < 90)); if (f) f.l.push(n); else this.fields.push({ l: [n] }); }
    const G = game.g, seen = new Uint8Array(G.w * G.h), todo = [[this.seat.start.x, this.seat.start.y]]; while (todo.length) { const [x, y] = todo.pop(), t = G.at(x, y); if (!t || !t.walk || seen[y * G.w + x]) continue; seen[y * G.w + x] = 1; todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    this.fields = this.fields.filter((f) => seen[Math.floor(f.l[0].y / SH.TILE) * G.w + Math.floor(f.l[0].x / SH.TILE)]); // not the ones only a Lifter can reach
    for (const f of this.fields) { f.x = f.l.reduce((a, n) => a + n.x, 0) / f.l.length; f.y = f.l.reduce((a, n) => a + n.y, 0) / f.l.length; }
  }
  rand() { this.rng = (this.rng * 1103515245 + 12345) % 2147483648; return this.rng / 2147483648; }
  cmd(k, o) { return this.g.command(this.id, { k, ...o }); }
  step() { if (this.g.tick < this.next || this.seat.out || this.g.over) return; this.next = this.g.tick + Math.round(this.L.every * SEC); this.think(); }
  think() {
    const g = this.g, me = this.me; this.units = g.units.filter((u) => u.seat === me); this.workers = this.units.filter((u) => u.digs); this.danger = this.L.dodges ? this.dangers() : []; const safe = (u) => !this.danger.some((p) => dist(p, u) < 215); this.army = this.units.filter((u) => u.w && !u.digs && !u.until && !this.away.has(u.id) && u !== this.agent && safe(u)); this.safe = safe; this.blds = g.blds.filter((b) => b.seat === me);
    this.hqs = this.blds.filter((b) => b.role === 'hq' && b.ready); this.home = this.hqs[0] || this.blds[0]; if (!this.home) return; const mid = { x: g.W / 2, y: g.H / 2 }, d = dist(this.home, mid) || 1; this.front = { x: this.home.x + (mid.x - this.home.x) / d * 120, y: this.home.y + (mid.y - this.home.y) / d * 95 };
    this.keep = { ore: 0, oil: 0 }; this.labour(); this.grow(); this.train(); this.fight(); if (this.L.dodges) this.man(); if (this.L.raids) this.land(); if (this.L.strikes) this.doom(); if (this.danger.length) this.dodge();
  }
  can(d) { return this.seat.ore - this.keep.ore >= d.ore && (!d.oil || this.seat.oil - this.keep.oil >= d.oil); }

  // ---------- workers ----------
  labour() {
    const g = this.g, on = (n) => this.workers.filter((u) => u.order && u.order.node === n).length, free = (u) => u.order && u.order.k === 'gather' && u.order.node.type === 'ore' && !u.carry;
    for (const u of this.workers) if (!u.order && this.safe(u)) { const b = [...this.hqs].sort((a, c) => dist(a, u) - dist(c, u))[0], n = b && (g.seam(u, 'ore', b, 260) || g.seam(u, 'ore', u, 1e9)); if (n) this.cmd('gather', { ids: [u.id], node: n.id }); }
    for (const b of this.blds) {
      if (!b.ready && !this.workers.some((u) => u.order && u.order.sites && u.order.sites.includes(b))) this.send(b, 1);
      if (b.ready && b.hp < b.max * 0.75 && this.seat.ore > 30 && !this.workers.some((u) => u.order && u.order.sites && u.order.sites.includes(b)) && !this.foes(b, 200).length) this.send(b, 2);
      if (b.role === 'gas' && b.ready && b.node.left > 0) { const n = on(b.node); if (n < 3 && this.workers.length > 6) { const u = this.workers.filter(free).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (u && dist(u, b) < 500) this.cmd('gather', { ids: [u.id], node: b.id }); } }
    }
    for (const b of this.hqs) if (!b.moved && b !== this.hqs[0]) { b.moved = true; const n = g.seam(this.workers[0] || { id: 0 }, 'ore', b, 260), l = this.workers.filter(free).filter((u) => dist(u, b) > 260).slice(0, 6); if (n && this.workers.length > 14) this.cmd('gather', { ids: l.map((u) => u.id), node: n.id }); } // a new base gets a start
  }
  send(b, n) { const l = this.workers.filter((u) => !u.order || u.order.k === 'gather').sort((p, q) => dist(p, b) - dist(q, b)).slice(0, n); if (l.length) this.cmd('gather', { ids: l.map((u) => u.id), node: b.id }); }

  // ---------- building ----------
  count(role) { return this.blds.filter((b) => b.role === role).length; }
  kind(role) { return this.g.kindOf(role, this.me); }
  spot(kind) { // room with two free squares all round, so robots can get past; towards the middle of the map
    const g = this.g, mid = Math.atan2(g.H / 2 - this.home.y, g.W / 2 - this.home.x), guns = ['turret', 'flak', 'siege', 'bunker'].includes(kind), base = guns ? this.hqs[Math.floor(this.rand() * this.hqs.length)] || this.home : this.home, S = SH.SQ;
    for (let R = guns ? 110 : 75; R < 330; R += 22) for (let k = 0; k < 15; k++) {
      const a = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3, p = g.plot(this.kind(kind), base.x + Math.cos(a) * R, base.y + Math.sin(a) * R * 0.8, this.me); if (!p.ok) continue;
      if ([[2, 2], [-2, -2], [2, -2], [-2, 2]].every(([i, j]) => g.plot(this.kind(kind), p.x + i * S.x, p.y + j * S.y, this.me).ok) && !g.blds.some((b) => dist(b, p) < 40)) return p;
    } return null;
  }
  place(kind) { // true once it is on its way
    const g = this.g; let p = null; if (this.workers.length < 3) return false;
    if (kind === 'gas') { for (const b of this.hqs) p = p || g.nearest(b, (n) => n.type === 'oil' && n.left > 0 && !n.pump && !g.blds.some((q) => q.node === n), 230); } else if (kind === 'hq') p = this.site(); else p = this.spot(kind); if (!p) return false;
    const u = this.workers.filter((w) => !w.order || w.order.k === 'gather').sort((a, b) => dist(a, p) - dist(b, p))[0]; return !!u && !this.cmd('place', { ids: [u.id], kind: this.kind(kind), x: p.x, y: p.y });
  }
  site() { // where the next Mainframe goes: the nearest ore field nobody has
    const g = this.g, l = this.fields.filter((f) => f.l.filter((n) => n.left > 0).length > 2 && !g.blds.some((b) => b.role === 'hq' && dist(b, f) < 230)).sort((a, b) => dist(a, this.home) - dist(b, this.home));
    for (const f of l.slice(0, 2)) { let best = null, bd = 1e9; for (let R = 50; R < 130; R += 16) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, p = g.plot(this.kind('hq'), f.x + Math.cos(a) * R, f.y + Math.sin(a) * R, this.me); if (!p.ok) continue; const s = f.l.reduce((t, n) => t + dist(n, p), 0) / f.l.length; if (s < bd) { bd = s; best = p; } } if (best) return best; } return null;
  }
  grow() {
    const g = this.g, B = this.B, R = g.C.rules.research.list, [used, cap] = g.bandwidth(this.me), makers = this.blds.filter((b) => b.ready && ['hq', 'barracks', 'factory', 'airfield'].includes(b.role)).length;
    const seams = this.hqs.reduce((t, b) => t + g.nodes.filter((n) => n.type === 'ore' && dist(n, b) < 200).length, 0), want = Math.min(this.L.workers, seams * 2 + this.count('gas') * 3 + 2), d = g.C.units[this.digger], saving = (x) => { this.keep.ore += x.ore; this.keep.oil += x.oil || 0; };
    if (!this.hqs.length) { if (this.count('hq') === 0 && this.can(B.hq)) this.place('hq'); return saving(B.hq); }
    let have = this.workers.length + this.hqs.reduce((t, b) => t + b.queue.length, 0); for (const b of this.hqs) if (!b.up && have < want && b.queue.length < 1 && this.can(d) && !this.cmd('build', { at: b.id, kind: this.digger })) have++;
    if (cap < g.C.rules.maxBandwidth && used + 3 + makers * 2 > cap && this.blds.filter((b) => b.role === 'supply' && !b.ready).length < (makers > 4 ? 2 : 1)) { if (this.can(B.supply)) this.place('supply'); saving(B.supply); }
    if (this.workers.length < 8 && this.count('barracks') === 0) return; let tries = 0; const mins = g.tick / SEC / 60, strong = this.army.reduce((t, u) => t + u.band, 0) >= Math.min(24, 3 + mins * 2.5) * this.L.army || (this.L.thrifty > 1 && this.seat.ore > 500);
    if (this.L.thrifty && this.workers.length >= 12 && this.count('barracks')) { // short of oil: a pump on every well there is; too much ore: another base
      const once = (kind) => { if ((this.blocked = this.blocked || {})[kind] > g.tick || this.blds.some((b) => b.role === kind && !b.ready)) return; if (this.can(B[kind]) && !this.place(kind)) this.blocked[kind] = g.tick + 15 * SEC; };
      if (this.seat.oil < 150) once('gas'); if (this.L.thrifty > 1 && this.seat.ore > B.hq.ore + 60 && this.count('hq') < this.L.bases) once('hq');
    }
    for (const step of this.L.plan) { // the first thing on the list not done yet: do it, or save for it
      const m = /^([a-z]+)([*+]?)(\d*)$/.exec(step), kind = m[1], n = +m[3] || 1; if (!R[kind] && !B[kind]) continue; // something this force doesn't have
      if (R[kind]) { const at = this.blds.find((b) => b.role === 'armory' && b.ready && !b.up); if (this.seat.tech[kind] >= n || !at || at.queue.length) continue; const x = g.item(kind, this.me); if (!x || !g.owns(this.me, x.needs)) continue; if (this.can(x)) this.cmd('build', { at: at.id, kind }); else if (strong) saving(x); if (++tries > 1) return; continue; }
      if (m[2] === '+') { if (this.blds.some((b) => b.role === kind && (b.tier + 1 >= n || b.up))) continue; const b = this.blds.find((q) => q.role === kind && q.ready), x = b && (B[kind].upgrades || [])[b.tier]; if (!x || !g.owns(this.me, x.needs)) continue; if (this.can(x)) this.cmd('upgrade', { at: b.id }); else if (strong) saving(x); if (++tries > 1) return; continue; }
      if (this.count(kind) >= (m[2] === '*' ? Math.min(n, kind === 'hq' ? this.L.bases : 9) : 1) || !g.owns(this.me, B[kind].needs) || (this.blocked && this.blocked[kind] > g.tick)) continue; if (this.can(B[kind]) && (strong || makers < 3)) { if (!this.place(kind)) (this.blocked = this.blocked || {})[kind] = g.tick + 20 * SEC; } else if (strong || makers < 3) saving(B[kind]); if (++tries > 1) return;
    }
    if (this.seat.ore > (this.L.thrifty ? 600 : 900)) for (const k of ['barracks', 'factory', 'turret']) if (this.count(k) < (this.L.bases + 2) && g.owns(this.me, B[k].needs)) { this.place(k); break; } // too much ore: more of everything
  }

  // ---------- the army ----------
  foes(p, r) { const g = this.g; return g.units.filter((u) => !this.g.ally(u.seat, this.me) && dist(u, p) < r && g.seen(u, this.me)); }
  train() {
    const g = this.g, seenAir = g.units.some((u) => u.air && !this.g.ally(u.seat, this.me) && u.w && g.seen(u, this.me)); if (seenAir) this.air = g.tick;
    const one = (at, tier, kind) => { const b = this.blds.find((q) => q.role === at && q.ready && !q.up && q.tier + 1 >= tier && q.queue.length < 2), d = g.C.units[kind], k = g.kinds.indexOf(kind); if (!b || this.units.some((u) => u.kind === k) || this.blds.some((q) => q.queue.includes(kind))) return; if (this.can(d)) this.cmd('build', { at: b.id, kind }); else { this.keep.ore += d.ore; this.keep.oil += d.oil; } };
    if (this.L.raids) one('airfield', 1, this.lifter); if (this.L.strikes && this.count('silo')) { one('barracks', 3, 'cipher'); const b = this.blds.find((q) => q.role === 'silo' && q.ready), m = g.C.rules.missile; if (b && !b.armed && !b.queue.length && this.can({ ore: m.ore + 150, oil: m.oil + 100 })) this.cmd('build', { at: b.id, kind: 'missile' }); }
    if (this.L.most && this.army.reduce((t, u) => t + u.band, 0) + this.blds.reduce((t, b) => t + b.queue.reduce((q, k) => q + ((g.C.units[k] || {}).gathers ? 0 : (g.C.units[k] || {}).bandwidth || 0), 0), 0) >= this.L.most) return;
    for (const b of this.blds) {
      if (!b.ready || b.up || !['barracks', 'factory', 'airfield'].includes(b.role) || b.queue.length >= this.L.queue + (this.L.thrifty && this.seat.ore > 500 ? 1 : 0)) continue; const name = g.C.buildings[b.kind].name;
      if (!this.rallied.has(b.id)) { this.rallied.add(b.id); this.cmd('rally', { at: b.id, pts: [[this.front.x, this.front.y]] }); }
      const l = Object.keys(g.C.units).filter((k) => { const u = g.C.units[k]; return u.at === name && u.time && u.level <= b.tier + 1 && LIKES[k]; }).map((k) => { const u = g.C.units[k], n = this.army.filter((q) => q.kind === g.kinds.indexOf(k)).length; return { k, d: u, w: LIKES[k] * (this.air > g.tick - 60 * SEC && u.weapon && ['air', 'both'].includes(u.weapon.hits) ? 4 : 1) / (1 + n * (FEW.has(k) ? 1 : 0.12)) }; });
      let r = this.rand() * l.reduce((t, q) => t + q.w, 0), pick = l[0]; for (const q of l) { r -= q.w; if (r <= 0) { pick = q; break; } } if (!pick) continue;
      if (!this.can(pick.d)) { const cheap = l.filter((q) => this.can(q.d) && !q.d.oil && q.w > 0.5)[0]; if (!cheap || this.seat.ore < 250) continue; pick = cheap; } this.cmd('build', { at: b.id, kind: pick.k });
    }
  }
  // ---------- bunkers, raids and missiles ----------
  man() { // idle small shooters near a bunker climb in
    const g = this.g; if (this.wave && !this.wave.stage) return; for (const b of this.blds) { if (!b.cargo || !b.ready) continue; let room = g.holds(b) - b.cargo.reduce((t, u) => t + u.band, 0) - this.units.reduce((t, u) => t + (u.order && u.order.site === b ? u.band : 0), 0); this.did.manned = Math.max(this.did.manned, b.cargo.length); if (room <= 0 || this.army.reduce((t, u) => t + u.band, 0) < 8) continue;
      const l = this.army.filter((u) => !u.order && !u.foe && g.shelters(u) && !(this.wave && this.wave.ids.has(u.id)) && dist(u, b) < 420).sort((p, q) => q.w.reach - p.w.reach || dist(p, b) - dist(q, b)).filter((u) => (room >= u.band ? (room -= u.band, true) : false)); if (l.length) this.cmd('board', { ids: l.map((u) => u.id), lead: b.id }); }
  }
  land() { // a Lifter carries a few robots round the edge of the map and sets them down among the enemy's workers
    const g = this.g, now = g.tick, r = this.raid, edge = (v, m) => Math.max(40, Math.min(m - 40, v)); for (const id of this.away) if (!this.units.some((u) => u.id === id) && !(r && r.lift.cargo.some((c) => c.id === id))) this.away.delete(id);
    if (!r) {
      if (now < this.raided + this.L.raids * SEC || this.threat || this.wave && this.wave.stage) return; const k = g.kinds.indexOf(this.lifter), lift = this.units.find((u) => u.kind === k); if (!lift) return; if (lift.cargo.length) { this.cmd('drop', { ids: [lift.id], pts: [[this.front.x, this.front.y]] }); return; }
      let room = g.C.units[this.lifter].carries; const crew = this.army.filter((u) => !u.air && u.w.damage > 0 && u.w.hits !== 'air' && !u.foe && !(this.wave && this.wave.ids.has(u.id)) && dist(u, this.home) < 450).sort((p, q) => dist(p, lift) - dist(q, lift)).filter((u) => (room >= u.band ? (room -= u.band, true) : false)); if (room > 2) return;
      const bases = [...this.seat.known.values()].filter((q) => !this.g.ally(q[2], this.me) && g.C.buildings[q[1]].role === 'hq').map((q) => ({ x: q[3], y: q[4] })), t = bases.length ? bases[Math.floor(this.rand() * bases.length)] : this.target(); if (!t) return; const f = this.fields.filter((q) => dist(q, t) < 260).sort((p, q) => dist(p, t) - dist(q, t))[0], at = f ? { x: t.x + (f.x - t.x) * 0.6, y: t.y + (f.y - t.y) * 0.6 } : t;
      const mx = g.W / 2, my = g.H / 2, H = this.home, ways = [{ x: at.x, y: H.y }, { x: H.x, y: at.y }].map((p) => ({ x: edge(p.x + Math.sign(p.x - mx) * 160, g.W), y: edge(p.y + Math.sign(p.y - my) * 160, g.H) })), way = ways[Math.floor(this.rand() * 2)];
      for (const u of crew) this.away.add(u.id); this.cmd('board', { ids: crew.map((u) => u.id), lead: lift.id }); this.raid = { lift, crew: crew.map((u) => u.id), way, at, step: 'load', until: now + 20 * SEC }; return;
    }
    const L = r.lift, crew = this.units.filter((u) => r.crew.includes(u.id)), over = () => { this.raid = null; this.raided = now; };
    if (L.hp <= 0 || !this.units.includes(L)) { if (r.step !== 'fight') { for (const u of crew) this.away.delete(u.id); return over(); } }
    if (r.step === 'load') { if (crew.length && now < r.until) return; for (const u of crew) { this.away.delete(u.id); this.cmd('stop', { ids: [u.id] }); } if (L.cargo.reduce((t, u) => t + u.band, 0) < 4) { if (L.cargo.length) this.cmd('drop', { ids: [L.id], pts: [[this.front.x, this.front.y]] }); this.away.clear(); return over(); } r.crew = L.cargo.map((u) => u.id); r.step = 'round'; this.did.raids++; this.cmd('move', { ids: [L.id], pts: [[r.way.x, r.way.y]] }); return; }
    if (r.step === 'round') { if (L.order && dist(L, r.way) > 60) return; r.step = 'drop'; r.until = now + 60 * SEC; this.cmd('drop', { ids: [L.id], pts: [[r.at.x, r.at.y]] }); return; }
    if (r.step === 'drop') { if (L.cargo.length) { if (!L.order) { if (now > r.until) { this.away.clear(); return over(); } this.cmd('drop', { ids: [L.id], pts: [[r.at.x + (this.rand() - 0.5) * 160, r.at.y + (this.rand() - 0.5) * 160]] }); } return; } r.step = 'fight'; r.until = now + 75 * SEC; this.did.landed++; this.cmd('move', { ids: [L.id], pts: [[r.way.x, r.way.y]] }); this.go(crew, r.at); return; }
    if (!r.home && dist(L, r.way) < 60) { r.home = true; this.cmd('move', { ids: [L.id], pts: [[this.home.x, this.home.y]] }); }
    if (!crew.length || now > r.until) { for (const u of crew) this.away.delete(u.id); this.go(crew, this.target() || r.at); if (!r.home && L.hp > 0) this.cmd('move', { ids: [L.id], pts: [[this.home.x, this.home.y]] }); return over(); }
    const idle = crew.filter((u) => !u.order && !u.foe); if (idle.length) { const prey = g.units.filter((u) => !this.g.ally(u.seat, this.me) && u.digs && g.seen(u, this.me)).sort((p, q) => dist(p, idle[0]) - dist(q, idle[0]))[0], b = prey && dist(prey, idle[0]) < 300 ? prey : this.target(); if (b) this.go(idle, b); }
  }
  doom() { // a missile for the thickest part of an enemy base it knows of, well away from its own robots
    const g = this.g, now = g.tick, k = g.kinds.indexOf('cipher'), silo = this.blds.find((b) => b.armed); if (this.agent && (this.agent.hp <= 0 || !this.units.includes(this.agent))) this.agent = null; this.agent = this.agent || (this.count('silo') ? this.units.find((u) => u.kind === k && !this.away.has(u.id)) : null) || null;
    if (!silo || !this.agent || (this.agent.order && this.agent.order.k === 'mark') || now < (this.struck || 0) + this.L.strikes * SEC) return; const worth = { hq: 5, factory: 4, airfield: 4, barracks: 3, silo: 5 }, l = [...this.seat.known.values()].filter((q) => !this.g.ally(q[2], this.me));
    let best = null, most = 5; for (const q of l) { const p = { x: q[3], y: q[4] }, v = l.reduce((t, o) => { const d = Math.hypot(o[3] - p.x, o[4] - p.y); return t + (d < 100 ? (worth[g.C.buildings[o[1]].role] || 1.5) * (d < 55 ? 2 : 1) : 0); }, 0); if (v > most && !this.units.some((u) => u !== this.agent && dist(u, p) < 175) && !this.blds.some((b) => dist(b, p) < 190)) { most = v; best = p; } }
    if (best && !this.cmd('strike', { ids: [this.agent.id], pts: [[best.x, best.y]] })) { this.struck = now; this.did.strikes++; }
  }
  dangers() { const g = this.g; return [...g.marks.map((q) => ({ x: q.o.p[0], y: q.o.p[1], seat: q.u.seat })), ...g.strikes].filter((p) => g.ally(p.seat, this.me) || g.sees(this.me, p.x, p.y)); } // where a missile is about to land, if a person in this seat would see the circle
  dodge() { // everybody out of the circle, straight away from its middle
    for (const p of this.danger) for (const u of this.units) { const d = dist(u, p); if (d > 165 || u === this.agent || (u.order && u.order.k === 'move' && u.fled > this.g.tick - 5 * SEC)) continue; const a = d > 4 ? Math.atan2(u.y - p.y, u.x - p.x) : u.id; u.fled = this.g.tick; this.did.dodged++; this.cmd('move', { ids: [u.id], pts: [[p.x + Math.cos(a) * 200, p.y + Math.sin(a) * 200]] }); }
  }
  target() { // the nearest enemy building it knows of; otherwise where they began; otherwise a hint
    const g = this.g, from = this.wave || this.home, l = [...this.seat.known.values()].filter((q) => !this.g.ally(q[2], this.me)).map((q) => ({ x: q[3], y: q[4] })); if (l.length) return l.sort((a, b) => dist(a, from) - dist(b, from))[0];
    const s = g.seats.filter((q) => !this.g.ally(q.seat, this.me) && !q.out).map((q) => ({ x: (q.start.x + 0.5) * SH.TILE, y: (q.start.y + 0.5) * SH.TILE })).filter((p) => !g.sees(this.me, p.x, p.y)).sort((a, b) => dist(a, this.home) - dist(b, this.home))[0]; if (s) return s;
    return g.blds.filter((b) => !this.g.ally(b.seat, this.me)).sort((a, b) => dist(a, from) - dist(b, from))[0] || null;
  }
  go(l, p, k = 'fight') { if (l.length) this.cmd(k, { ids: l.map((u) => u.id), pts: [[p.x, p.y]] }); }
  fight() {
    const g = this.g, now = g.tick, size = this.army.reduce((t, u) => t + u.band, 0), all = this.army; g.sites(this.id, true); // keeps what it knows up to date
    let threat = null; for (const b of this.blds) { const f = this.foes(b, 230)[0]; if (f) { threat = f; break; } } this.threat = threat;
    if (threat && !(this.wave && dist(this.wave, threat) < 400)) { if (now - (this.alert || -999) > 3 * SEC) { this.alert = now; const near = this.wave ? all.filter((u) => dist(u, this.home) < 450) : all; this.go(near.filter((u) => !u.chasing), threat); } if (!this.wave) return; }
    if (this.wave) {
      const w = this.wave, l = all.filter((u) => w.ids.has(u.id)), left = l.reduce((t, u) => t + u.band, 0); if (left < w.size * 0.3 || !l.length) { this.go(l, this.front, 'move'); this.wave = null; this.last = now; return; }
      const cx = l.reduce((t, u) => t + u.x, 0) / l.length, cy = l.reduce((t, u) => t + u.y, 0) / l.length; w.x = cx; w.y = cy;
      if (this.L.wary) { const them = this.foes(w, 240).reduce((t, u) => t + (u.w ? u.band : 0), 0) + g.blds.filter((b) => g.armed(b) && b.ready && !this.g.ally(b.seat, this.me) && dist(b, w) < 240 && g.sees(this.me, b.x, b.y)).length * 3; if (them > left * 1.5 && dist(w, this.home) > 350) { this.go(l, this.front, 'move'); this.wave = null; this.last = now; this.size = Math.max(this.size, Math.min(90, them * 1.3)); return; } }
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
