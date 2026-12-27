// Game: the authoritative simulation. No sockets or files in here, so sims can run it headless.
// So far: robots that move, patrol, attack, heal and gather, finding their way round rock, bases and each other; workers that put up buildings, and buildings that make robots.
// A player whose last building falls is out; the last one standing wins.
// STUB: some buildings in content/buildings.json have no rules yet (no `time`).
// Positions are map pixels. A flyer's position is where its body appears, not the ground below it.
'use strict';
const SH = require('./public/shared.js');
const T = SH.TILE, TURN = 0.26, N = T / 2, PATHS = 8; // N: spacing of the points a route can use (half a tile, or big robots miss narrow gaps); TURN: radians a tick; PATHS: route searches allowed per tick, the rest wait
const LIP = SH.LIP, WORK = new Set(['gather', 'raise', 'enter', 'mark']), MAX_PLANS = 12, RAW = 0.1; // RAW: the share of its health a building has when work starts; WORK: what workers do; MAX_PLANS: buildings a player can have waiting to be started
const TOUCH = 8, BARE = 2.5, PERCH = 34; // a range of 0, in pixels; seconds a hidden robot shows itself after firing; extra range from inside a bunker (measured from its middle)
const MAX_STOPS = 12, MAX_ORDERS = 20; // stops in one route; orders per player per tick
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), toward = (a, to, by) => angle(a + Math.max(-by, Math.min(by, angle(to - a))));

const orders = (n, k) => (k ? Array.from({ length: n }, (_, i) => i).flatMap((i) => orders(n, k - 1).filter((l) => !l.includes(i)).map((l) => [i, ...l])) : [[]]); // every way to give k players one of n places

class Game {
  // seats: [{ id, name, team, force }]; force: 'robots' (if left out), 'overgrowth' or 'swarm'; opt.forces: the same as a list, for tests. team: a number, players with the same one are allies (left out: everybody for themselves); seat order picks the start position and colour. opt.units: { kind: count } instead of the rules' startUnits; versus: the same for every seat after the first (a test battle, won by destroying the armed robots; buildings are left alone unless opt.bases is set, and opt.extra gives red more of them, opt.mine the first player); auto: they all attack by themselves
  constructor(content, mapId, seats, opt = {}) {
    this.C = content; this.map = content.maps[mapId]; this.opt = opt; this.kinds = Object.keys(content.units); this.items = [...this.kinds, ...Object.keys(content.rules.research.list), 'missile']; // items: what a building can have in its queue
    const F = content.rules.forces, forceOf = (s, i) => { const f = (opt.forces && opt.forces[i]) || s.force; return Object.hasOwn(F, String(f)) ? f : 'robots'; }; // force: the robots, the Overgrowth or the Swarm
    this.g = SH.parseMap(this.map); this.W = this.g.w * T; this.H = this.g.h * T;
    this.tick = 0; this.nextId = 1; this.nextOrder = 1; this.count = new Map(); this.open = new Map();
    this.seats = seats.map((s, i) => ({ ...s, seat: i, force: forceOf(s, i), team: s.team ?? 'own' + i, start: this.g.starts[i], here: true }));
    for (const s of this.seats) s.side = this.seats.reduce((m, q) => m | (q.team === s.team ? 1 << q.seat : 0), 0); // side: a bit for every seat of the team
    if (new Set(this.seats.map((s) => s.team)).size < this.seats.length) { // allies start next to each other
      let best = null, least = 1e9; for (const l of orders(this.g.starts.length, this.seats.length)) { let d = 0; for (const a of this.seats) for (const b of this.seats) if (a.seat < b.seat && a.team === b.team) { const p = this.g.starts[l[a.seat]], q = this.g.starts[l[b.seat]]; d += Math.hypot(p.x - q.x, p.y - q.y); } if (d < least - 0.01) { least = d; best = l; } } for (const s of this.seats) s.start = this.g.starts[best[s.seat]];
    }
    const E = this.E = content.rules.economy, mid = (t) => ({ x: (t.x + 0.5) * T, y: (t.y + 0.5) * T }), fit = (kind, p) => { const { x, y } = SH.snap(this.g, content.buildings[kind].size, p.x, p.y); return { x, y }; }; // starts and wells sit on the building grid
    this.nodes = ['ore', 'oil'].flatMap((type) => this.g[type].map((t) => ({ id: this.nextId++, type, ...(type === 'oil' ? fit('gas', mid(t)) : mid(t)), left: E.amount[type], ...SH.NODE[type], by: null, pump: null }))); // by: the worker digging there. pump: the oil pump on it
    this.blds = []; for (const s of this.seats) { s.tech = Object.fromEntries(Object.keys(content.rules.research.list).map((k) => [k, 0])); s.stat = { mined: 0, made: 0, lost: 0, kills: 0, razed: 0 }; s.ore = opt.ore ?? E.ore; s.oil = opt.oil ?? E.oil; const p = fit(F[s.force].kinds.hq, mid(s.start)); this.raise(F[s.force].kinds.hq, s.seat, p.x, p.y); }
    this.block(); this.calm = !!opt.versus && !opt.bases; // calm: nothing attacks buildings
    for (const role of opt.extra || []) this.settle(this.kindOf(role, 1), 1); for (const role of opt.mine || []) this.settle(this.kindOf(role, 0), 0); for (const b of this.blds) b.armed = !!opt.armed && b.role === 'silo';
    this.marks = []; this.strikes = []; // marks: Ciphers marking a target right now; strikes: missiles on their way
    this.units = []; this.waiting = []; this.hits = []; this.over = false; // hits: shots still in the air
    this.fx = []; // one-off event tuples for the client (explosions, sounds...), cleared by each snapshot
    this.fog = !!opt.fog; for (const s of this.seats) { const mate = this.seats.find((q) => q.team === s.team); s.vis = mate.vis || new Uint8Array(this.g.w * this.g.h); s.known = new Map(); } /* allies share one picture */ // what each player sees now, a byte a tile; known: buildings as last seen
    for (const s of this.seats) this.spawn(s.seat, (s.seat && opt.versus) || opt.units || F[s.force].startUnits || {});
    this.scout();
  }
  kindOf(role, seat) { return this.C.rules.forces[this.seats[seat].force].kinds[role]; } // the building that does this job for a seat's force: 'hq' is a Mainframe or a Mother Tree. undefined if it has none
  // ---------- what each player can see ----------
  scout() {
    if (!this.fog) return; const w = this.g.w, h = this.g.h, def = this.C.rules.view; for (const s of this.seats) s.vis.fill(0);
    const light = (o, r) => { const v = this.seats[o.seat].vis, cx = o.x / T, cy = o.y / T, R = r / T; for (let y = Math.max(0, Math.ceil(cy - R - 0.5)); y <= Math.min(h - 1, cy + R - 0.5); y++) { const d = Math.sqrt(Math.max(0, R * R - (y + 0.5 - cy) ** 2)), a = Math.max(0, Math.round(cx - d)), b = Math.min(w, Math.round(cx + d)); if (b > a) v.fill(1, y * w + a, y * w + b); } };
    for (const u of this.units) light(u, u.view || def); for (const b of this.blds) if (b.begun) light(b, b.ready ? this.C.buildings[b.kind].view || def : 90);
  }
  ally(a, b) { return a === b || this.seats[a].team === this.seats[b].team; }
  watches(s) { return !!s.out && (this.over || !this.seats.some((q) => !q.out && q.team === s.team)); } // out, with nobody left to help: may see everything
  sees(seat, x, y) { return !this.fog || this.seats[seat].vis[Math.min(this.g.h - 1, Math.max(0, Math.floor(y / T))) * this.g.w + Math.min(this.g.w - 1, Math.max(0, Math.floor(x / T)))] === 1; }
  weapon(d) { const w = d.weapon, t = (s) => Math.round((s || 0) * SH.TICK); return w ? { damage: w.damage || 0, bonus: w.bonus || 0, heal: w.heal || 0, hack: t(w.hack), every: t(w.every), flight: t(w.flight), still: t(w.still), reach: w.range ? w.range * this.C.rules.range : TOUCH, ground: w.hits !== 'air', air: w.hits !== 'ground', splash: w.splash || 0, any: !!w.any, drop: w.drop || 0 } : null; } // in ticks and pixels
  // ---------- buildings and what is in the ground ----------
  // t: ticks spent on the first in the queue. A building is a plan until a worker gets there (begun), then goes up (done: ticks of work so far) until it is ready. node: the well a pump stands on
  raise(kind, seat, x, y, ready = true, node = null) { const d = this.C.buildings[kind], b = { id: this.nextId++, kind, role: d.role, seat, x, y, tier: 0, up: 0, size: d.size, r: d.size * 0.8, ...SH.foot(d.size), w: d.weapon ? this.weapon(d) : null, foe: null, aim: 0, cool: 0, detect: d.detect || 0, bld: true, max: d.health, hp: ready ? d.health : d.health * RAW, due: 0, armour: d.armour || 0, bill: 0, queue: [], t: 0, rally: null, ready, begun: ready, done: 0, worked: -9, push: 0, node, cargo: d.holds ? [] : null, armed: false }; if (node && ready) node.pump = b; this.blds.push(b); return b; }
  owns(seat, needs) { return Object.entries(needs || {}).every(([k, l]) => this.blds.some((b) => b.seat === seat && b.role === k && b.ready && b.tier + 1 >= l)); }
  lacking(seat, needs) { const [k, l] = Object.entries(needs)[0]; return `That needs a ${l > 1 ? `level ${l} ` : ''}${this.C.buildings[this.kindOf(k, seat)].name}`; }
  item(kind, seat) { if (kind === 'missile') return this.C.rules.missile; const r = this.C.rules.research.list[kind]; return r ? r.levels[this.seats[seat].tech[kind]] : this.C.units[kind]; } // what a queue entry costs and takes; undefined when there is no next level
  guard(b) { // a building with a gun
    const w = b.w; if (b.foe && (!this.can(b, b.foe) || this.gap(b, b.foe) > w.reach)) b.foe = null; if (!b.foe && (this.tick + b.id) % 5 === 0) b.foe = this.look(b, w.reach); const f = b.foe; if (!f) return;
    const to = Math.atan2(f.y - b.y, f.x - b.x); b.aim = toward(b.aim, to, 0.2); if (this.tick < b.cool || Math.abs(angle(to - b.aim)) > 0.3) return; if (f.due >= f.hp) { b.foe = null; return; }
    const due = w.splash ? 0 : this.harm(w, f, w.damage, b.seat); f.due += due; b.cool = this.tick + w.every; this.fx.push(['s', this.tick, b.id, f.id]); this.hits.push({ at: this.tick + w.flight, due, u: b, f, x: f.x, y: f.y });
  }
  holds(b) { const d = this.C.buildings[b.kind]; return (b.tier && d.upgrades[b.tier - 1].holds) || d.holds || 0; }
  armed(b) { return !!(b.w || (b.cargo && b.cargo.length)); } // a building that shoots
  shelters(u) { return !u.air && !u.digs && !u.until && u.r <= 8 && !!u.w && u.w.damage > 0 && u.w.reach > TOUCH; } // small robots with a gun
  enter(u) { // walk to a bunker and climb in
    const b = u.order.site; if (!this.blds.includes(b)) return this.setOrder(u, null); if (!this.reached(u, b)) { if (!this.go(u, b)) this.setOrder(u, null); return; }
    this.halt(u); this.setOrder(u, null); if (b.cargo.reduce((a, c) => a + c.band, 0) + u.band > this.holds(b)) { this.fx.push(['m', this.tick, u.seat, `That ${this.C.buildings[b.kind].tiers[b.tier]} is full`]); return; } u.aboard = true; u.inside = b; b.cargo.push(u); this.gone = true;
  }
  empty(b) { // everybody out
    const l = b.cargo; if (!l.length) return; b.cargo = []; const spots = this.place(b.x, b.y + b.ry + 12, l); l.forEach((c, i) => { [c.x, c.y] = spots[i]; c.aboard = false; c.inside = c.foe = null; c.rest = 0; this.units.push(c); });
  }
  garrison(b) { // the robots inside shoot by themselves, all from the middle of the bunker
    b.foe = null; for (const c of b.cargo) {
      const w = c.w, reach = w.reach + PERCH; c.x = b.x; c.y = b.y; if (c.foe && (!this.can(c, c.foe) || this.gap(c, c.foe) > reach || (c.foe.bld && !this.armed(c.foe) && (this.tick + c.id) % 30 === 0))) c.foe = null; if (!c.foe && (this.tick + c.id) % 6 === 0) c.foe = this.look(c, reach);
      const f = c.foe; if (!f) continue; b.foe = f; if (this.tick < c.cool) continue; if (f.due >= f.hp) { c.foe = null; continue; }
      const due = w.splash ? 0 : this.harm(w, f, w.damage, c.seat); f.due += due; c.cool = this.tick + w.every; this.fx.push(['s', this.tick, b.id, f.id, c.kind]); this.hits.push({ at: this.tick + w.flight, due, u: c, f, x: f.x, y: f.y });
    }
  }

  // ---------- the Doomsday missile ----------
  mark(u) { // a Cipher gets near enough, then keeps still while it marks the target; any other order calls it off
    const o = u.order, M = this.C.rules.missile, [x, y] = o.p; if (!this.blds.includes(o.silo) || !o.silo.armed) return this.setOrder(u, null);
    if (!o.t && Math.hypot(x - u.x, y - u.y) > this.C.units[this.kinds[u.kind]].marks * this.C.rules.range) { if (!u.path && !u.asked) { if (++o.walks > 6) { this.fx.push(['m', this.tick, u.seat, 'The Cipher can\'t get near enough']); return this.setOrder(u, null); } u.goal = { s: o, p: o.p }; this.ask(u); } return; }
    this.halt(u); u.a = toward(u.a, Math.atan2(y - u.y, x - u.x), 0.2); if (!o.t++) { o.id = this.nextId++; this.marks.push({ u, o }); this.fx.push(['k', this.tick, u.seat, o.id, Math.round(x), Math.round(y), this.tick + M.mark * SH.TICK, u.id]); return; } if (o.t < M.mark * SH.TICK) return;
    const at = this.tick + M.flight * SH.TICK; o.silo.armed = false; this.strikes.push({ at, x, y, seat: u.seat }); this.marks = this.marks.filter((q) => q.o !== o); this.fx.push(['j', this.tick, u.seat, o.id, Math.round(x), Math.round(y), at, o.silo.id]); this.setOrder(u, null);
  }
  doom() {
    if (this.marks.length) this.marks = this.marks.filter((q) => { if (q.u.order === q.o && q.u.hp > 0) return true; this.fx.push(['h', this.tick, q.u.seat, q.o.id]); return false; });
    for (const s of this.strikes) { if (s.at > this.tick) continue; const by = { w: { bonus: 0 }, seat: s.seat, hp: 0 }, B = this.C.rules.missile.blast, n = (f, d) => { const b = B.find(([r]) => d <= r); if (b && f.hp > 0) this.hurt(f, b[1], by); };
      this.fx.push(['z', this.tick, Math.round(s.x), Math.round(s.y)]); for (const u of this.units) n(u, Math.hypot(u.x - s.x, u.y - s.y) - u.r); if (!this.calm) for (const b of [...this.blds]) if (b.begun) n(b, this.gap({ x: s.x, y: s.y, r: 0, w: { drop: 0 } }, b)); } this.strikes = this.strikes.filter((s) => s.at > this.tick);
  }
  mend() { // repair bays
    for (const b of this.blds) { const m = b.ready && this.C.buildings[b.kind].mend; if (m) for (const u of this.units) if (this.ally(u.seat, b.seat) && u.hp < u.max && this.gap({ x: u.x, y: u.y, r: u.r, w: { drop: 0 } }, b) < m.range) u.hp = Math.min(u.max, u.hp + m.heal / 2); }
  }
  settle(kind, seat) { // a finished building somewhere sensible near its owner's Mainframe
    const h = this.blds.find((b) => b.seat === seat && b.role === 'hq'), a = Math.atan2(this.H / 2 - h.y, this.W / 2 - h.x); if (!kind) return; if (this.C.buildings[kind].role === 'gas') { const n = this.nearest(h, (q) => q.type === 'oil' && !q.pump, 200); if (n) this.raise(kind, seat, n.x, n.y, true, n); return; }
    for (let R = 70; R < 200; R += 15) for (let k = 0; k < 16; k++) { const t = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, { x, y, ok } = this.plot(kind, h.x + Math.cos(t) * R, h.y + Math.sin(t) * R, seat); if (ok) { this.raise(kind, seat, x, y); return this.block(); } }
  }
  plot(kind, x, y, seat, but) { return SH.plot(this.g, this.nodes, this.blds.filter((b) => b !== but && (b.begun || b.seat === seat)), this.C.buildings[kind].size, x, y); }
  plan(seat, us, m) { // a player places a building: it is paid for now, and refunded if nobody starts it
    const s = this.seats[seat], d = typeof m.kind === 'string' && Object.hasOwn(this.C.buildings, m.kind) && this.C.buildings[m.kind]; us = us.filter((u) => u.digs); if (!d || !d.time || d.force !== s.force || !us.length || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return '';
    let { x, y } = m, node = null;
    if (d.role === 'gas') { node = this.nearest(m, (n) => n.type === 'oil' && n.left > 0 && !n.pump && !this.blds.some((b) => b.node === n && b.seat === seat), 30); if (!node) return `The ${d.name} has to stand on a free oil well`; ({ x, y } = node); } else { const p = this.plot(m.kind, x, y, seat); if (!p.ok) return 'There is no room for that here'; ({ x, y } = p); }
    if (!this.owns(seat, d.needs)) return this.lacking(seat, d.needs); if (s.ore < d.ore) return 'Not enough ore'; if (s.oil < d.oil) return 'Not enough oil'; if (this.blds.filter((b) => b.seat === seat && !b.begun).length >= MAX_PLANS) return 'Too many buildings are waiting to be started';
    const jobs = (u) => (u.order && u.order.k === 'raise' ? u.order.sites.length : 0), cost = (u) => jobs(u) * 1e4 + Math.hypot(u.x - x, u.y - y); // the nearest with the least to do
    const u = us.reduce((a, b) => (cost(b) < cost(a) ? b : a)); s.ore -= d.ore; s.oil -= d.oil; const b = this.raise(m.kind, seat, x, y, false, node);
    if (m.add && jobs(u)) u.order.sites.push(b); else this.assign(u, b); return '';
  }
  assign(u, b) { const o = u.order, back = o && (o.k === 'gather' ? o.node : o.back); u.hold = false; this.setOrder(u, { k: 'raise', sites: [b], back: back || null, stops: [], i: 0, no: 0, dug: 0 }); } // back: where to go on gathering afterwards
  scrap(b) { const s = this.seats[b.seat], d = this.C.buildings[b.kind]; s.ore += d.ore; s.oil += d.oil; this.blds = this.blds.filter((q) => q !== b); if (b.node && b.node.pump === b) b.node.pump = null; if (b.begun) this.block(); } // unfinished ones only: everything back
  construct(u) { // go there, put it up, then the next one, then back to gathering
    const o = u.order, b = o.sites[0], there = this.blds.includes(b); if (there && b.ready && b.hp < b.max) { // mend it: each worker does its share, and it costs ore
      if (!this.reached(u, b)) { o.dug = 0; if (!this.go(u, b)) this.setOrder(u, null); return; }
      this.halt(u); u.a = toward(u.a, Math.atan2(b.y - u.y, b.x - u.x), 0.2); const d = this.C.buildings[b.kind], s = this.seats[u.seat], part = 1 / ((d.time || 60) * SH.TICK);
      if (b.bill >= 1) { if (s.ore < 1) { o.dug = 0; return; } s.ore--; b.bill--; } o.dug = 1; b.bill += (d.ore || 0) / 4 * part; b.hp = Math.min(b.max, b.hp + b.max * part); if (b.hp < b.max) return;
    }
    if (there && !b.ready) {
      if (!this.reached(u, b)) { o.dug = 0; if (!this.go(u, b)) this.setOrder(u, null); return; }
      this.halt(u); u.a = toward(u.a, Math.atan2(b.y - u.y, b.x - u.x), 0.2);
      if (!b.begun) { if (b.node ? b.node.pump : !this.plot(b.kind, b.x, b.y, b.seat, b).ok) return this.scrap(b); b.begun = true; b.push = 90; if (b.node) b.node.pump = b; this.block(); }
      o.dug = 1; if (b.worked === this.tick) return; b.worked = this.tick; // more workers don't make it faster
      b.hp = Math.min(b.max, b.hp + b.max * (1 - RAW) / this.C.buildings[b.kind].time / SH.TICK);
      if (++b.done < this.C.buildings[b.kind].time * SH.TICK) return; b.ready = true; this.fx.push(['c', this.tick, b.seat, b.id]);
    }
    o.dug = 0; this.halt(u); o.sites.shift(); if (there && b.ready && b.node) o.back = b.node; if (o.sites.length) return;
    const n = o.back && this.usable(o.back, u.seat) ? o.back : this.seam(u, 'ore', u, 300); if (n) this.dig(u, n); else this.setOrder(u, null);
  }
  makeRoom() { // robots standing where a building goes up are pushed out of the way
    for (const b of this.blds) { if (!b.push) continue; b.push--; for (const u of this.units) { if (u.air) continue; const dx = u.x - b.x, dy = u.y - b.y; if (!b.node && (dx / (b.rx + u.r)) ** 2 + (dy / (b.ry + u.r)) ** 2 < 1) { const d = Math.hypot(dx, dy) || 1; u.x += (dx / d || 1) * 1.5; u.y += dy / d * 1.5; } if (!b.push && Math.abs(dx) < 80 && Math.abs(dy) < 80 && !this.fits(u, u.x, u.y)) [u.x, u.y] = this.place(u.x, u.y, [u])[0]; } }
    if (this.tick % 15 === 0) for (const b of this.blds) if (!b.begun && !this.units.some((u) => u.order && u.order.sites && u.order.sites.includes(b))) this.scrap(b); // its worker was sent elsewhere or destroyed
  }
  nearest(p, ok, within = 1e9) { let best = null, bd = within; for (const n of this.nodes) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd && ok(n)) { bd = d; best = n; } } return best; }
  block() { // what stands in the way, sorted into squares of 64 pixels
    const w = this.lots = Math.ceil(this.W / 64), l = this.solid = Array.from({ length: w * Math.ceil(this.H / 64) }, () => []);
    for (const s of [...this.blds.filter((b) => b.begun && !b.node), ...this.nodes]) for (let j = Math.floor((s.y - s.ry - 24) / 64); j <= (s.y + s.ry + 24) / 64; j++) for (let i = Math.floor((s.x - s.rx - 24) / 64); i <= (s.x + s.rx + 24) / 64; i++) if (i >= 0 && i < w && l[j * w + i]) l[j * w + i].push(s);
    this.open.clear();
  }
  unit(kind, seat, x, y, a) { const d = this.C.units[kind]; return { id: this.nextId++, kind: this.kinds.indexOf(kind), seat, x, y, a, r: d.size, v: d.speed / SH.TICK, air: !!d.air, order: null, path: null, hold: false, moving: false, slip: 1, hp: d.health, max: d.health, due: 0, armour: d.armour || 0, plate: d.armour || 0, w: this.weapon(d), free: null, roots: d.roots || null, rooted: false, lurks: (d.lurks || 0) * SH.TICK, lays: d.lays || null, brood: [], laid: 0, cloak: !!d.cloak, detect: d.detect || 0, bare: 0, spotted: 0, aim: a, foe: null, chasing: false, post: null, skip: null, cool: 0, rest: 0, digs: !!d.gathers, carry: null, goal: null, band: d.bandwidth / (d.litter || 1), level: d.level, view: d.view || 0, home: seat, until: 0, cargo: d.carries ? [] : null, aboard: false, dropAt: null }; } // cargo: the robots a Lifter carries
  spawn(seat, army) { // an army in front of its base, on the side facing the middle of the map
    const b = this.blds.find((q) => q.seat === seat && q.role === 'hq'), a = Math.atan2(this.H / 2 - b.y, this.W / 2 - b.x), x = b.x + Math.cos(a) * 115, y = b.y + Math.sin(a) * 100, made = [];
    for (const kind in army) for (let i = 0; i < army[kind]; i++) made.push(this.unit(kind, seat, x, y, a));
    for (const air of [false, true]) { // flyers wait further out, so they don't hide the ground robots
      const l = made.filter((u) => u.air === air), spots = this.place(x + (air ? Math.cos(a) * 130 : 0), y + (air ? Math.sin(a) * 130 : 0), l); l.forEach((u, i) => { [u.x, u.y] = spots[i]; });
    }
    this.units.push(...made);
    for (const u of made) if (u.digs) this.dig(u, this.seam(u, 'ore', b, 260)); // workers start straight away
  }

  // ---------- where a robot of radius r fits ----------
  free(x, y, r) {
    if (x < r || y < r || x > this.W - r || y > this.H - r) return false;
    for (let Y = Math.floor((y - r - LIP) / T); Y <= Math.floor((y + r) / T); Y++) for (let X = Math.floor((x - r) / T); X <= Math.floor((x + r) / T); X++) {
      const t = this.g.at(X, Y); if (t && t.walk) continue;
      const dx = x - Math.max(X * T, Math.min(X * T + T, x)), dy = y - Math.max(Y * T, Math.min(Y * T + T + LIP, y)); if (dx * dx + dy * dy < r * r) return false;
    }
    return !this.solid[Math.floor(y / 64) * this.lots + Math.floor(x / 64)].some((s) => ((x - s.x) / (s.rx + r)) ** 2 + ((y - s.y) / (s.ry + r)) ** 2 < 1);
  }
  fits(u, x, y) { return u.air ? x >= u.r && y >= u.r && x <= this.W - u.r && y <= this.H - u.r : this.free(x, y, u.r); }
  clear(x, y, X, Y, r) { const n = Math.ceil(Math.hypot(X - x, Y - y) / 5); for (let i = 1; i <= n; i++) if (!this.free(x + (X - x) * i / n, y + (Y - y) * i / n, r)) return false; return true; }
  cells(r) { // which route points fit a robot this size
    let c = this.open.get(r); if (c) return c; const w = this.g.w * 2, h = this.g.h * 2; c = new Uint8Array(w * h);
    for (let i = 0; i < c.length; i++) c[i] = this.free((i % w + 0.5) * N, (Math.floor(i / w) + 0.5) * N, r) ? 1 : 0;
    this.open.set(r, c); return c;
  }

  // ---------- finding a way (A* over the hidden grid, then pulled straight) ----------
  route(u, X, Y) {
    if (u.air || this.clear(u.x, u.y, X, Y, u.r)) return [[X, Y]]; this.searched = true;
    const w = this.g.w * 2, h = this.g.h * 2, ok = this.cells(u.r), mid = (i) => [(i % w + 0.5) * N, (Math.floor(i / w) + 0.5) * N];
    const near = (x, y) => { let best = -1, bd = 1e9; const cx = Math.floor(x / N), cy = Math.floor(y / N); for (let j = cy - 5; j <= cy + 5; j++) for (let i = cx - 5; i <= cx + 5; i++) { if (i < 0 || j < 0 || i >= w || j >= h || !ok[j * w + i]) continue; const [a, b] = mid(j * w + i), d = Math.hypot(a - x, b - y) + (this.clear(x, y, a, b, u.r) ? 0 : 1000); if (d < bd) { bd = d; best = j * w + i; } } return best; };
    const from = near(u.x, u.y), to = near(X, Y); if (from < 0 || to < 0) return null;
    const cost = new Float32Array(w * h).fill(1e9), prev = new Int32Array(w * h).fill(-1), done = new Uint8Array(w * h), heap = [], tx = to % w, ty = Math.floor(to / w);
    const guess = (i) => { const a = Math.abs(i % w - tx), b = Math.abs(Math.floor(i / w) - ty); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    const push = (f, i) => { let k = heap.length; heap.push([f, i]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return top[1]; };
    cost[from] = 0; push(guess(from), from); let best = from;
    while (heap.length) {
      const i = pop(); if (done[i]) continue; done[i] = 1; if (guess(i) < guess(best)) best = i; if (i === to) break;
      const x = i % w, y = Math.floor(i / w), can = (a, b) => a >= 0 && b >= 0 && a < w && b < h && ok[b * w + a];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if ((!a && !b) || !can(x + a, y + b) || (a && b && (!can(x + a, y) || !can(x, y + b)))) continue;
        const n = i + b * w + a, c = cost[i] + (a && b ? 1.414 : 1); if (c < cost[n] - 1e-4) { cost[n] = c; prev[n] = i; push(c + guess(n), n); }
      }
    }
    const pts = []; for (let i = best; i >= 0; i = prev[i]) pts.push(mid(i)); pts.reverse(); if (best === to) pts.push([X, Y]); // no way through: go as near as it can
    const out = []; let x = u.x, y = u.y, i = 0;
    while (i < pts.length) { let j = pts.length - 1; while (j > i && !this.clear(x, y, ...pts[j], u.r)) j--; out.push(pts[j]); [x, y] = pts[j]; i = j + 1; }
    return out;
  }
  // A spot for each robot around a point, without overlaps: big ones in the middle, each spot to the nearest robot of that size
  place(x, y, us) {
    const spots = new Array(us.length), GAP = 5;
    for (const air of [false, true]) {
      const all = us.map((u, i) => i).filter((i) => us[i].air === air), taken = []; if (!all.length) continue;
      const sizes = [...new Set(all.map((i) => us[i].r))].sort((a, b) => b - a), big = us[all.find((i) => us[i].r === sizes[0])];
      let cx = Math.max(big.r, Math.min(this.W - big.r, x)), cy = Math.max(big.r, Math.min(this.H - big.r, y));
      for (let R = 0; R < 500 && !this.fits(big, cx, cy); R += 4) for (let k = 0, n = Math.max(1, Math.round(R * 1.2)); k < n; k++) { const a = k / n * Math.PI * 2, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R; if (this.fits(big, X, Y)) { cx = X; cy = Y; break; } }
      for (const r of sizes) {
        const mine = all.filter((i) => us[i].r === r), got = [], u = us[mine[0]];
        for (let R = 0; R < 340 && got.length < mine.length; R += 5) for (let k = 0, n = Math.max(1, Math.floor(R * 1.25)); k < n && got.length < mine.length; k++) {
          const a = k / n * Math.PI * 2, X = cx + Math.cos(a) * R, Y = cy + Math.sin(a) * R; if (taken.some((t) => (t[0] - X) ** 2 + (t[1] - Y) ** 2 < (t[2] + r + GAP) ** 2)) continue;
          if (this.fits(u, X, Y) && (air || this.clear(cx, cy, X, Y, r))) { taken.push([X, Y, r]); got.push([X, Y]); }
        }
        while (got.length < mine.length) got.push([cx, cy]);
        for (const s of got) { let b = 0; mine.forEach((i, k) => { if (Math.hypot(us[i].x - s[0], us[i].y - s[1]) < Math.hypot(us[mine[b]].x - s[0], us[mine[b]].y - s[1])) b = k; }); spots[mine.splice(b, 1)[0]] = s; }
      }
    }
    return spots;
  }

  // ---------- orders ----------
  // What a building is told: { k: 'build', at, kind }, { k: 'upgrade', at }, { k: 'cancel', at, i } (up: true for its upgrade) or { k: 'rally', at, node or pts }. Returns why not, or ''.
  manage(s, m) {
    const b = this.blds.find((q) => q.id === m.at && q.seat === s.seat); if (!b) return '';
    if (m.k === 'cancel' && !b.ready) { this.scrap(b); return ''; } if (!b.ready) return ''; if (m.k === 'empty') { if (b.cargo) this.empty(b); return ''; }
    if (m.k === 'build' && m.kind === 'missile') { const d = this.C.rules.missile; if (b.role !== d.at) return ''; if (b.armed) return 'That silo has a missile ready'; if (b.queue.length) return 'That is being worked on already'; if (s.ore < d.ore) return 'Not enough ore'; if (s.oil < d.oil) return 'Not enough oil'; s.ore -= d.ore; s.oil -= d.oil; b.queue.push('missile'); return ''; }
    const next = (this.C.buildings[b.kind].upgrades || [])[b.tier];
    if (m.k === 'upgrade') { if (!next || b.up) return ''; if (!this.owns(s.seat, next.needs)) return this.lacking(s.seat, next.needs); if (s.ore < next.ore) return 'Not enough ore'; if (s.oil < next.oil) return 'Not enough oil'; s.ore -= next.ore; s.oil -= next.oil; b.up = 1; return ''; }
    if (m.k === 'cancel' && m.up) { if (b.up) { s.ore += next.ore; s.oil += next.oil; b.up = 0; } return ''; }
    if (m.k === 'cancel') { const kind = Number.isInteger(m.i) && b.queue[m.i]; if (!kind) return ''; const d = this.item(kind, s.seat); s.ore += d.ore; s.oil += d.oil; b.queue.splice(m.i, 1); if (!m.i) b.t = 0; return ''; }
    if (m.k === 'rally') { const n = this.nodes.find((q) => q.id === m.node || (q.pump && q.pump.id === m.node)), p = Array.isArray(m.pts) && m.pts[0]; if (n) b.rally = { node: n, x: n.x, y: n.y }; else if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) b.rally = { x: Math.max(0, Math.min(this.W, p[0])), y: Math.max(0, Math.min(this.H, p[1])) }; return ''; }
    const R = this.C.rules.research; if (typeof m.kind === 'string' && Object.hasOwn(R.list, m.kind)) {
      const d = this.item(m.kind, s.seat); if (!d || b.role !== R.at) return ''; if (this.blds.some((q) => q.seat === s.seat && q.queue.includes(m.kind))) return 'That is being worked on already'; if (!this.owns(s.seat, d.needs)) return this.lacking(s.seat, d.needs);
      if (s.ore < d.ore) return 'Not enough ore'; if (s.oil < d.oil) return 'Not enough oil'; s.ore -= d.ore; s.oil -= d.oil; b.queue.push(m.kind); return '';
    }
    const d = typeof m.kind === 'string' && Object.hasOwn(this.C.units, m.kind) && this.C.units[m.kind]; if (!d || !d.time || d.at !== this.C.buildings[b.kind].name || d.level > b.tier + 1) return '';
    if (b.queue.length >= this.E.queue) return 'That building has enough to do'; if (s.ore < d.ore) return 'Not enough ore'; if (s.oil < d.oil) return 'Not enough oil';
    const [used, cap] = this.bandwidth(s.seat); if (used + d.bandwidth > cap) return 'Not enough bandwidth'; s.ore -= d.ore; s.oil -= d.oil; b.queue.push(m.kind); return '';
  }
  bandwidth(seat) { // [in use, counting robots being built; the most there can be]
    let used = 0, cap = 0; for (const u of this.units) { if (u.home === seat) used += u.band; if (u.cargo) for (const c of u.cargo) if (c.home === seat) used += c.band; }
    for (const b of this.blds) if (b.seat === seat && b.ready) { const d = this.C.buildings[b.kind]; if (b.cargo) for (const c of b.cargo) used += c.band; cap += (b.tier && d.upgrades[b.tier - 1].bandwidth) || d.bandwidth || 0; for (const k of b.queue) used += this.item(k, seat).bandwidth || 0; } return [used, Math.min(cap, this.C.rules.maxBandwidth)];
  }
  produce(b) {
    if (b.up) { const d = this.C.buildings[b.kind].upgrades[b.tier]; if (++b.up > d.time * SH.TICK) { b.up = 0; b.tier++; b.hp += d.health - b.max; b.max = d.health; if (d.weapon) b.w = this.weapon(d); this.fx.push(['l', this.tick, b.seat, b.id]); } return; } // robots wait until it is done
    if (!b.queue.length || ++b.t < this.item(b.queue[0], b.seat).time * SH.TICK) return; b.t = 0; const kind = b.queue.shift(), litter = (this.C.units[kind] || {}).litter || 1; if (kind === 'missile') { b.armed = true; this.fx.push(['a', this.tick, b.seat, b.id]); return; } if (!this.C.units[kind]) { this.seats[b.seat].tech[kind]++; this.fx.push(['r', this.tick, b.seat, kind]); return; }
    for (let i = 0; i < litter; i++) this.hatch(b, kind);
  }
  hatch(b, kind) { // one comes out
    this.seats[b.seat].stat.made++; const r = b.rally, n = r && r.node ? r.node : null, u = this.unit(kind, b.seat, b.x, b.y, 0);
    const ore = u.digs && !r ? this.seam(u, 'ore', b, 260) : null, to = r || ore || { x: this.W / 2, y: this.H / 2 }; [u.x, u.y] = this.dock(u, b, to, 6) || this.place(b.x, b.y, [u])[0]; u.a = u.aim = Math.atan2(u.y - b.y, u.x - b.x); this.units.push(u);
    if (u.digs && (ore || n)) this.dig(u, ore || n); else if (r) this.setOrder(u, { k: 'move', stops: [{ to: this.place(r.x, r.y, [u])[0], at: [r.x, r.y] }], i: 0, no: this.nextOrder++ });
    this.fx.push(['b', this.tick, b.seat, u.id]);
  }

  // ---------- gathering ----------
  usable(n, seat) { return n.left > 0 && (n.type === 'ore' || (!!n.pump && n.pump.ready && n.pump.seat === seat)); }
  busy(n, u) { const w = n.by; return !!w && w !== u && w.hp > 0 && !!w.order && w.order.node === n && w.order.dug > 0; }
  seam(u, type, near, within = 200) { // the best one to work: close, and with few others on it
    let best = null, bs = 1e9; for (const n of this.nodes) { if (n.type !== type || !this.usable(n, u.seat)) continue; const d = Math.hypot(n.x - near.x, n.y - near.y); if (d > within) continue; let s = d; for (const w of this.units) if (w !== u && w.order && w.order.node === n) s += 60; if (s < bs) { bs = s; best = n; } } return best;
  }
  dig(u, n) { if (!n) return; const taken = n.type === 'ore' && this.units.some((w) => w !== u && w.order && w.order.node === n); u.hold = false; this.setOrder(u, { k: 'gather', node: (taken && this.seam(u, 'ore', n, 100)) || n, stops: [], i: 0, no: 0, dug: 0 }); } // several sent to one seam share out the ones around it
  dock(u, s, from, gap = 2) { // a free place to stand against something, on the side facing `from`
    const a0 = Math.atan2((from.y - s.y) / s.ry, (from.x - s.x) / s.rx) + ((u.id % 5) - 2) * 0.14;
    for (let k = 0; k < 24; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27, x = s.x + Math.cos(a) * (s.rx + u.r + gap), y = s.y + Math.sin(a) * (s.ry + u.r + gap); if (this.fits(u, x, y)) return [x, y]; } return null;
  }
  reached(u, s) { return ((u.x - s.x) / (s.rx + u.r + 5)) ** 2 + ((u.y - s.y) / (s.ry + u.r + 5)) ** 2 <= 1; }
  halt(u) { u.path = u.goal = null; u.moving = false; u.tries = 0; }
  go(u, s) { if (!u.goal || u.goal.s !== s) { const p = this.dock(u, s, u); if (!p) return false; u.goal = { s, p }; u.path = null; u.tries = 0; } if (!u.path) this.ask(u); return true; }
  gather(u) { // there, dig, back, unload, again. Workers doing this pass through each other, or they would jam
    const o = u.order, at = (s) => this.reached(u, s), halt = () => this.halt(u), go = (s) => this.go(u, s);
    if (u.carry) {
      let b = null; for (const q of this.blds) if (q.ready && q.seat === u.seat && [u.carry.type, 'all'].includes(this.C.buildings[q.kind].drop) && (!b || Math.hypot(q.x - u.x, q.y - u.y) < Math.hypot(b.x - u.x, b.y - u.y))) b = q; if (!b) return this.setOrder(u, null);
      if (at(b)) { this.seats[u.seat][u.carry.type] += u.carry.n; this.seats[u.seat].stat.mined += u.carry.n; u.carry = null; halt(); } else if (!go(b)) this.setOrder(u, null); return;
    }
    let n = o.node; if (!this.usable(n, u.seat)) { n = o.node = this.seam(u, n.type, n) || this.seam(u, 'ore', u, 300); o.dug = 0; halt(); if (!n) return this.setOrder(u, null); }
    if (!at(n)) { o.dug = 0; if (!go(n)) this.setOrder(u, null); return; }
    halt(); u.a = toward(u.a, Math.atan2(n.y - u.y, n.x - u.x), 0.2);
    if (!o.dug && this.busy(n, u)) { if (n.type === 'ore' && (this.tick + u.id) % 10 === 0) { const f = this.nodes.find((q) => q !== n && q.type === 'ore' && q.left > 0 && !this.busy(q, u) && Math.hypot(q.x - n.x, q.y - n.y) < 100 && !this.units.some((w) => w !== u && w.order && w.order.node === q)); if (f) o.node = f; } return; } // wait for a turn, or try the one next to it
    n.by = u; if (++o.dug < this.E.seconds * SH.TICK) return;
    o.dug = 0; n.by = null; const got = Math.min(this.E.trip[n.type], n.left); n.left -= got; u.carry = { type: n.type, n: got }; this.fx.push(['n', this.tick, n.id, n.left]); if (n.left <= 0) { this.nodes = this.nodes.filter((q) => q !== n || q.pump); this.block(); }
  }

  // A player's order. Never trust it: check the owner and clamp every number. Returns '' or the reason it was refused.
  // { k: 'move'|'fight'|'patrol'|'attack'|'gather'|'place'|'follow'|'stop'|'hold', ids, pts: [[x, y]...], foe, add }. fight: go there, stopping to fight on the way. attack: foe is a robot's id (or a damaged friend, for Repair Bots). A patrol with one point runs between here and there. add: put it after the current stops.
  command(id, m) {
    const seat = this.seats.find((s) => s.id === id); if (!seat || (seat.out && m.k !== 'ping')) return '';
    const n = (this.count.get(id) || 0) + 1; this.count.set(id, n); if (n > MAX_ORDERS) return '';
    if (m.k === 'ping') { // show my team a place
      const p = Array.isArray(m.pts) && m.pts[0]; if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || this.tick < (seat.pinged || 0)) return ''; seat.pinged = this.tick + SH.TICK / 2; this.fx.push(['p', this.tick, seat.seat, Math.round(Math.max(0, Math.min(this.W, p[0]))), Math.round(Math.max(0, Math.min(this.H, p[1])))]); return '';
    }
    if (['build', 'upgrade', 'cancel', 'rally', 'empty'].includes(m.k)) return this.manage(seat, m); if (!Array.isArray(m.ids)) return '';
    const ids = new Set(m.ids.slice(0, 500)), us = this.units.filter((u) => u.seat === seat.seat && ids.has(u.id)); if (!us.length) return '';
    if (m.k === 'stop' || m.k === 'hold') { for (const u of us) { this.setOrder(u, null); u.hold = m.k === 'hold'; } return ''; }
    if (m.k === 'place') return this.plan(seat.seat, us, m);
    if (m.k === 'gather') { // node: a seam, or the player's own pump, or its Mainframe (to bring in what they carry), or a building to finish or repair
      const b = this.blds.find((q) => q.id === m.node && q.seat === seat.seat); if (b && (!b.ready || b.hp < b.max)) { for (const u of us) if (u.digs) this.assign(u, b); return ''; } const n = b ? this.nodes.find((q) => q.pump === b) : this.nodes.find((q) => q.id === m.node); if (!n && !(b && this.C.buildings[b.kind].drop)) return '';
      if (n && !this.usable(n, seat.seat)) return `Build the ${this.C.buildings[this.kindOf('gas', seat.seat)].name} on that well first`;
      for (const u of us) if (u.digs && (n || u.carry)) this.dig(u, n || (u.order && u.order.node) || this.seam(u, 'ore', u)); return '';
    }
    if (m.k === 'follow') { // lead: one of the player's own robots
      const lead = this.units.find((u) => u.id === m.lead && u.seat === seat.seat && u.hp > 0); if (!lead) return ''; this.tail(us, lead); return '';
    }
    if (m.k === 'strike') { // a Cipher marks a target for a missile that is ready
      const p = Array.isArray(m.pts) && m.pts[0], l = us.filter((u) => this.C.units[this.kinds[u.kind]].marks); if (!l.length || !Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return ''; const x = Math.max(0, Math.min(this.W, p[0])), y = Math.max(0, Math.min(this.H, p[1]));
      const silo = this.blds.find((b) => b.seat === seat.seat && b.armed && !this.units.some((u) => u.order && u.order.silo === b && !l.includes(u))); if (!silo) return 'You need a Missile Silo with a missile ready'; const u = l.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a));
      for (const q of l) if (q !== u && q.order && q.order.silo === silo) this.setOrder(q, null); u.hold = false; this.setOrder(u, { k: 'mark', silo, p: [x, y], t: 0, walks: 0, stops: [], i: 0, no: this.nextOrder++, dug: 0 }); return '';
    }
    if (m.k === 'board') { // lead: a bunker, for small robots that shoot, or a Lifter; only ground robots fit
      const site = this.blds.find((b) => b.id === m.lead && b.seat === seat.seat && b.cargo && b.ready); if (site) { const l = us.filter((u) => this.shelters(u)); if (!l.length) return 'Only small robots that shoot can go in there'; for (const u of l) { u.hold = false; this.setOrder(u, { k: 'enter', site, stops: [], i: 0, no: 0, dug: 0 }); } return ''; }
      const lead = this.units.find((u) => u.id === m.lead && u.seat === seat.seat && u.cargo); if (!lead) return ''; const l = us.filter((u) => !u.air), no = this.nextOrder++; if (!l.length) return 'It carries only what walks on the ground';
      for (const u of l) { u.hold = false; this.setOrder(u, { k: 'follow', board: true, lead, want: lead.r + u.r + 8, wait: 0, stops: [], i: 0, no }); } return '';
    }
    if (m.k === 'drop') { // Lifters fly there and set down what they carry
      const l = us.filter((u) => u.cargo && u.cargo.length); if (!l.length) return 'There is nobody inside'; const why = this.command(id, { k: 'move', ids: l.map((u) => u.id), pts: m.pts }); for (const u of l) if (u.order) u.dropAt = u.order.stops[u.order.stops.length - 1].to; return why;
    }
    if (m.k === 'attack') {
      const f = this.units.find((u) => u.id === m.foe) || this.blds.find((b) => b.id === m.foe && b.begun); if (!f || !this.seen(f, seat.seat)) return ''; const no = this.nextOrder++;
      for (const u of us) { if (!u.w || u === f) continue; u.hold = false; // those who can't hurt it come along and fight what they can
        if (this.can(u, f)) { this.setOrder(u, { k: 'attack', foe: f, stops: [], i: 0, no }); u.foe = f; } else if (!this.ally(f.seat, u.seat)) this.setOrder(u, { k: 'fight', stops: [{ to: [f.x, f.y], at: [f.x, f.y] }], i: 0, no }); }
      return '';
    }
    if (!['move', 'fight', 'patrol'].includes(m.k)) return '';
    const pts = (Array.isArray(m.pts) ? m.pts : []).slice(0, 2).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [Math.max(0, Math.min(this.W, p[0])), Math.max(0, Math.min(this.H, p[1]))]);
    if (!pts.length) return '';
    const patrol = m.k === 'patrol', no = this.nextOrder++, spots = pts.map((p) => this.place(p[0], p[1], us)); let full = false;
    const cx = us.reduce((a, u) => a + u.x, 0) / us.length, cy = us.reduce((a, u) => a + u.y, 0) / us.length;
    us.forEach((u, i) => { // stop: this robot's own spot, and the point the player clicked (for drawing the route)
      const stops = spots.map((s, k) => ({ to: s[i], at: pts[k] })), old = m.add ? u.order : null; u.hold = false;
      if (old && old.k === m.k && !old.quiet) { if (old.stops.length + stops.length > MAX_STOPS) { full = true; return; } old.stops.push(...stops); old.no = no; u.news = true; return; }
      if (patrol && stops.length === 1) stops.unshift(old && old.stops.length ? old.stops[old.stops.length - 1] : { to: [u.x, u.y], at: [cx, cy] });
      this.setOrder(u, { k: m.k, patrol, stops, i: patrol && pts.length === 1 && !old ? 1 : 0, no });
    });
    return full ? `A route can have ${MAX_STOPS} stops at most` : '';
  }
  setOrder(u, o) { u.order = o; if (o) u.dropAt = null; u.path = null; u.moving = false; u.news = true; u.tries = 0; u.foe = u.post = u.skip = u.goal = null; u.chasing = false; if (o && o.stops.length) this.ask(u); } // o: { k, stops, i: the current stop, no, patrol, foe, quiet: walking back by itself }
  ask(u, keep) { if (!keep) u.path = null; // keep: go on walking the old way until the new one is found
    if (!u.asked) { u.asked = true; this.waiting.push(u); } }
  next(u) { // reached a stop
    const o = u.order; u.path = null; u.tries = 0;
    if (o.patrol) { o.i = (o.i + 1) % o.stops.length; return this.ask(u); }
    o.stops.shift(); u.news = true; if (o.stops.length) this.ask(u); else { u.order = null; u.moving = false; }
  }

  load(u, l) { // u climbs into the Lifter l
    if (l.cargo.reduce((a, c) => a + c.band, 0) + u.band > this.C.units[this.kinds[l.kind]].carries) { this.setOrder(u, null); this.fx.push(['m', this.tick, u.seat, 'There is no more room inside']); return; }
    this.setOrder(u, null); u.aboard = true; l.cargo.push(u); this.gone = true;
  }
  unload(l) { // sets down everyone there is room for, close by
    const spots = this.place(l.x, l.y, l.cargo), stay = []; l.cargo.forEach((c, i) => { const [x, y] = spots[i]; if (Math.hypot(x - l.x, y - l.y) > 60 || !this.fits(c, x, y)) { stay.push(c); return; } c.x = x; c.y = y; c.aboard = false; c.rest = 0; this.units.push(c); });
    if (stay.length) this.fx.push(['m', this.tick, l.seat, 'There is no room to set them down here']); l.cargo = stay;
  }
  tail(us, lead) { // set robots to follow another; nobody follows in a circle
    const up = new Set(), no = this.nextOrder++; for (let l = lead; l && !up.has(l); l = l.order && l.order.k === 'follow' ? l.order.lead : null) up.add(l);
    const l = us.filter((u) => !up.has(u)), space = 8 + Math.sqrt(l.length) * 7; for (const u of l) { u.hold = false; this.setOrder(u, { k: 'follow', lead, want: lead.r + u.r + space, wait: 0, stops: [], i: 0, no }); }
  }
  follow(u) { // keep near the leader; fighting is up to fight()
    const o = u.order, l = o.lead; if (l.hp <= 0 || l.seat !== u.seat) return this.setOrder(u, null); if (u.chasing) return;
    const d = Math.hypot(l.x - u.x, l.y - u.y); if (d <= o.want) { if (o.board) return this.load(u, l); o.tried = false; if (u.goal || u.path) this.halt(u); return; }
    if (!u.goal) { if (u.path || u.moving) this.halt(u); if (o.tried) { o.tried = false; o.wait = this.tick + 45; } if ((d < o.want + 14 && !o.board) || this.tick < o.wait) return; o.tried = true; u.goal = { s: l, p: [l.x, l.y] }; this.ask(u); }
    else if ((this.tick + u.id) % 10 === 0 && Math.hypot(l.x - u.goal.p[0], l.y - u.goal.p[1]) > 8) { u.goal.p = [l.x, l.y]; this.ask(u, true); } else if (!u.path) this.ask(u);
  }

  // ---------- fighting ----------
  // Enemies can't see a hidden robot unless it has just fired or a scout is near
  seen(f, seat) { return this.ally(f.seat, seat) || (this.sees(seat, f.x, f.y) && (!f.cloak || f.bare > this.tick || !!(f.spotted & (1 << seat)))); }
  can(u, f) { if (f.aboard) return false; if (u.w && u.w.hack && (f.bld || f.level > 2 || f.until)) return false; if (f.bld) return !!u.w && !u.w.heal && u.w.ground && f.hp > 0 && f.begun && !this.ally(f.seat, u.seat) && !this.calm && this.sees(u.seat, f.x, f.y); return !!u.w && f.hp > 0 && (u.w.heal ? this.ally(f.seat, u.seat) && f !== u && f.hp < f.max : !this.ally(f.seat, u.seat) && (f.air ? u.w.air : u.w.ground) && this.seen(f, u.seat)); }
  gap(u, f) { if (f.bld) { const dx = f.x - u.x, dy = f.y - u.y - u.w.drop, d = Math.hypot(dx, dy) || 1; return d - 1 / Math.hypot(dx / d / f.rx, dy / d / f.ry) - (u.w.drop ? 0 : u.r); } return Math.hypot(f.x - u.x, f.y - u.y - u.w.drop) - f.r - (u.w.drop ? 0 : u.r); } // between their edges; bombs only care what is underneath
  look(u, within) { // the best target near enough: the closest, but armed ones first
    let best = null, bs = 1e9; for (const f of this.units) {
      if (Math.abs(f.x - u.x) > within + 60 || Math.abs(f.y - u.y) > within + 60 || !this.can(u, f) || (u.skip && u.skip.f === f && u.skip.until > this.tick)) continue;
      const g = this.gap(u, f), s = g + (u.w.heal || (f.w && !f.w.heal && !f.w.hack) ? 0 : 50) + (!u.w.heal && f.due >= f.hp ? 40 : 0) - (u.w.hack ? f.band * 30 : 0); if (g <= within && s < bs) { bs = s; best = f; }
    }
    if (!u.w.heal && !(u.digs && !u.order)) for (const f of this.blds) if (this.armed(f) && f.ready && this.can(u, f)) { const g = this.gap(u, f) , s = g + 10; if (g <= within && s < bs) { bs = s; best = f; } } // guns count as fighters
    if (!best && !u.w.heal && !(u.digs && !u.order)) for (const f of this.blds) { if (!this.can(u, f) || (u.skip && u.skip.f === f && u.skip.until > this.tick)) continue; const g = this.gap(u, f); if (g <= within && g < bs) { bs = g; best = f; } } // unarmed buildings only when there is nobody to fight
    return best;
  }
  drop(u, ignore) { // done with this target: back to its orders, or to where it was standing
    if (ignore) u.skip = { f: u.foe, until: this.tick + 2 * SH.TICK };
    u.foe = null; if (!u.chasing) return; const p = u.post; u.chasing = false; u.post = null; u.path = null; u.moving = false; u.tries = 0;
    if (u.order) { if (u.order.stops.length) this.ask(u); } else if (p && Math.hypot(p[0] - u.x, p[1] - u.y) > 12) this.setOrder(u, { k: 'move', quiet: true, stops: [{ to: p, at: p }], i: 0, no: this.nextOrder++ });
  }
  fight(u) {
    const w = u.w, o = u.order, forced = !!o && o.k === 'attack', lead = o && o.k === 'follow' ? o.lead : null, beside = lead && (!lead.moving || lead.chasing) && Math.hypot(lead.x - u.x, lead.y - u.y) < this.C.rules.sight + 40, free = !u.hold && (!o || o.k === 'fight' || o.k === 'patrol' || !!beside); if (lead && u.chasing && !beside) this.drop(u, u.foe !== lead); // free: may leave its path to fight
    if (forced && !this.can(u, o.foe)) { const was = o.foe, gone = was.hp > 0 && !this.ally(was.seat, u.seat) && !this.sees(u.seat, was.x, was.y); this.setOrder(u, gone ? { k: 'fight', stops: [{ to: [was.x, was.y], at: [was.x, was.y] }], i: 0, no: this.nextOrder++ } : null); if (w.heal && was.hp > 0 && o.foe.seat === u.seat) this.tail([u], o.foe); return; } // lost sight of it: go and look; mended: stay with it
    if (forced) u.foe = o.foe; else {
      if (u.foe && !this.can(u, u.foe)) this.drop(u);
      if ((this.tick + u.id) % 6 === 0 && !(u.foe && !(u.foe.bld && !this.armed(u.foe)) && this.gap(u, u.foe) <= w.reach) && !(u.cloak && !u.lurks && !o && !u.hold)) { // an idle hidden robot doesn't give itself away; a mantis is hidden to strike
        const f = this.look(u, free ? Math.max(w.reach, this.C.rules.sight) : w.reach); if (f && f !== u.foe && !(u.foe && f.bld && !this.armed(f)) && (!u.foe || u.foe.bld || this.gap(u, f) <= w.reach)) { u.foe = f; u.path = u.chasing ? null : u.path; }
      }
    }
    const f = u.foe; if (!f) { u.aim = toward(u.aim, u.a, 0.3); return; }
    const near = this.gap(u, f) <= w.reach + (u.chasing && !u.moving ? 4 : 0);
    if (forced || free) {
      if (!u.chasing) { u.chasing = true; u.post = [u.x, u.y]; u.path = null; u.moving = false; }
      if (near) { u.path = null; u.moving = false; u.tries = 0; }
      else if (!forced && Math.hypot(u.x - u.post[0], u.y - u.post[1]) > this.C.rules.leash) { this.drop(u, true); return; }
      else if (!u.path || (this.tick + u.id) % 15 === 0) this.ask(u, true);
    } else if (!near) { u.foe = null; return; }
    const to = Math.atan2(f.y - u.y - w.drop, f.x - u.x); u.aim = toward(u.aim, to, 0.3); if (near && !u.moving) u.a = toward(u.a, to, 0.12);
    if (!near || this.tick < u.cool || (!w.any && Math.abs(angle(to - u.aim)) > 0.35) || (w.still && u.rest < w.still)) return;
    if (f.due >= f.hp && !w.heal) { if (!forced && (this.tick + u.id) % 3 === 0) { const o = this.look(u, w.reach); if (o && o.due < o.hp) u.foe = o; } return; } // shots already in the air will finish this one
    const due = w.heal || w.splash || w.hack ? 0 : this.harm(w, f, w.damage, u.seat); f.due += due; u.cool = this.tick + w.every; if (u.cloak || u.lurks) u.bare = this.tick + BARE * SH.TICK;
    this.fx.push(['s', this.tick, u.id, f.id]); this.hits.push({ at: this.tick + w.flight, due, u, f, x: f.x, y: f.y });
  }
  land() { // shots that arrive this tick. A splash lands where the target was, so moving robots can escape it; it never hurts friends
    const now = this.hits.filter((h) => h.at <= this.tick); if (!now.length) return; this.hits = this.hits.filter((h) => h.at > this.tick);
    for (const { u, f, x, y, due } of now) {
      const w = u.w; f.due -= due; if (w.heal) { if (f.hp > 0) f.hp = Math.min(f.max, f.hp + w.heal); continue; }
      if (w.hack) { if (u.hp > 0 && f.hp > 0 && this.can(u, f)) this.take(f, u.seat, this.tick + w.hack); continue; }
      if (!w.splash) { this.hurt(f, w.damage, u); continue; }
      for (const o of this.units) { if (this.ally(o.seat, u.seat) || o.air !== f.air) continue; const d = Math.hypot(o.x - x, o.y - y) - o.r; if (d <= w.splash) this.hurt(o, d <= w.splash / 2 ? w.damage : w.damage / 2, u); }
      if (!f.air) for (const b of this.blds) { if (this.ally(b.seat, u.seat) || !b.begun || this.calm) continue; const d = b === f ? 0 : this.gap({ x, y, r: 0, w: { drop: 0 } }, b); if (d <= w.splash) this.hurt(b, d <= w.splash / 2 ? w.damage : w.damage / 2, u); }
    }
  }
  take(u, seat, until) { // a hacked robot changes sides for a while; until 0 gives it back
    u.seat = seat; u.until = until; u.hold = false; this.setOrder(u, null); for (const o of this.units) if (o.foe === u && !this.can(o, u)) { if (o.order && o.order.k === 'attack') this.setOrder(o, null); else this.drop(o); }
  }
  harm(w, f, n, seat) { return Math.max(1, (n + (f.plate ? w.bonus : 0)) * (1 + 0.1 * this.seats[seat].tech.weapons) - f.armour - (f.bld ? 0 : this.seats[f.seat].tech.armour)); }
  hurt(f, n, by) {
    if (f.hp <= 0 || f.inside) return; f.hp -= this.harm(by.w, f, n, by.seat); by = by.inside || by; const foul = this.ally(by.seat, f.seat); /* a missile spares nobody */ if (f.bld) { f.struck = this.tick; if (f.hp <= 0) { if (!foul) this.seats[by.seat].stat.razed++; this.fell(f); } return; }
    if (f.hp <= 0) { f.hp = 0; if (!foul) this.seats[by.seat].stat.kills++; this.seats[f.home].stat.lost++; if (f.cargo) for (const c of f.cargo) { c.hp = 0; this.seats[by.seat].stat.kills++; this.seats[c.home].stat.lost++; } this.fx.push(['d', this.tick, f.id, f.kind, f.seat, Math.round(f.x), Math.round(f.y), Math.round(f.a / Math.PI * 128) & 255]); return; }
    if (!f.foe && !f.order && !f.hold && f.w && !f.w.heal && by.hp > 0 && this.can(f, by)) f.foe = by; // hit from far away: go after whoever did it
  }
  fell(b) { // a building is destroyed, with whatever it was making
    b.hp = 0; this.blds = this.blds.filter((q) => q !== b); if (b.node && b.node.pump === b) { b.node.pump = null; if (b.node.left <= 0) this.nodes = this.nodes.filter((q) => q !== b.node); } this.block(); if (b.cargo) this.empty(b); this.fx.push(['x', this.tick, b.id, b.kind, b.seat, Math.round(b.x), Math.round(b.y), b.armed ? 1 : b.tier]);
  }
  lose(s) { // out of the game: everything they had left goes with them
    for (const u of this.units) if (u.until && u.seat === s.seat) this.take(u, u.home, 0);
    s.out = true; this.fx.push(['q', this.tick, s.seat, this.scores()]); for (const b of this.blds.filter((q) => q.seat === s.seat)) if (b.begun) this.fell(b); this.blds = this.blds.filter((b) => b.seat !== s.seat);
    for (const u of this.units) if (u.home === s.seat && u.hp > 0) { u.hp = 0; this.fx.push(['d', this.tick, u.id, u.kind, u.seat, Math.round(u.x), Math.round(u.y), Math.round(u.a / Math.PI * 128) & 255]); }
  }
  scores() { return this.seats.map((s) => [s.seat, s.stat.mined, s.stat.made, s.stat.lost, s.stat.kills, s.stat.razed]); }
  judge() { // who is out, and has anybody won
    if (this.over || this.calm || this.seats.length < 2) return; for (const s of this.seats) if (!s.out && !this.blds.some((b) => b.begun && b.seat === s.seat)) this.lose(s);
    const left = this.seats.filter((s) => !s.out); if (new Set(left.map((s) => s.team)).size < 2) { this.over = true; this.fx.push(['v', this.tick, left.length ? left[0].seat : -1, this.scores()]); }
  }
  spot() { // scouts reveal hidden robots
    const l = [...this.units, ...this.blds.filter((b) => b.ready)].filter((u) => u.detect); for (const f of this.units) if (f.cloak) { f.spotted = 0; for (const u of l) if (Math.hypot(u.x - f.x, u.y - f.y) < u.detect) f.spotted |= this.seats[u.seat].side; }
  }
  bury() { // take the destroyed off the field
    if (!this.units.some((u) => u.hp <= 0)) return; this.units = this.units.filter((u) => u.hp > 0);
    if (this.calm && !this.over) { const left = new Set(this.units.filter((u) => u.w && !u.w.heal && !u.w.hack).map((u) => u.seat)); if (left.size < 2) { this.over = true; const s = left.size ? [...left][0] : -1; this.fx.push(['w', this.tick, s, this.units.filter((u) => u.seat === s).length]); } }
  }

  // ---------- a step ----------
  step() {
    this.tick++; this.count.clear();
    if (this.opt.auto && this.tick === 3 * SH.TICK) for (const s of this.seats) { const e = this.seats.find((x) => x !== s); if (e) this.command(s.id, { k: 'fight', ids: this.units.filter((u) => u.seat === s.seat).map((u) => u.id), pts: [[(e.start.x + 0.5) * T, (e.start.y + 0.5) * T]] }); }
    if (this.opt.raid && this.tick === this.opt.raid * SH.TICK && this.seats[1]) this.command(this.seats[1].id, { k: 'fight', ids: this.units.filter((u) => u.seat === 1 && !u.digs).map((u) => u.id), pts: [[(this.seats[0].start.x + 0.5) * T, (this.seats[0].start.y + 0.5) * T]] });
    if (this.tick % 6 === 0) this.scout(); if (this.tick % 5 === 0) this.spot(); for (const u of this.units) if (u.until && this.tick >= u.until) this.take(u, u.home, 0);
    for (const b of this.blds) { this.produce(b); if (b.w && b.ready) this.guard(b); if (b.cargo && b.cargo.length) this.garrison(b); } if (this.tick % 15 === 0) this.mend(); if (this.tick % SH.TICK === 0) this.regrow();
    for (const u of this.units) if (u.order && WORK.has(u.order.k)) { if (u.order.k === 'gather') this.gather(u); else if (u.order.k === 'raise') this.construct(u); else this[u.order.k](u); u.aim = toward(u.aim, u.a, 0.3); } else { if (u.w) this.fight(u); if (u.order && u.order.k === 'follow') this.follow(u); }
    for (let left = PATHS; left > 0 && this.waiting.length;) {
      const u = this.waiting.shift(); u.asked = false; if (u.hp <= 0) continue; const chase = u.chasing && u.foe; if (chase ? this.gap(u, u.foe) <= u.w.reach : !u.goal && (!u.order || !u.order.stops.length)) continue;
      const to = chase ? (u.foe.bld && !u.air && this.dock(u, u.foe, u)) || [u.foe.x, u.foe.y - u.w.drop] : u.goal ? u.goal.p : u.order.stops[u.order.i].to, fresh = !u.path; this.searched = false; u.path = this.route(u, ...to); left -= this.searched ? 1 : 0.2; if (fresh) { u.best = 1e9; u.stuck = 0; } else if (u.path) u.best = Math.max(u.best, Math.hypot(u.path[0][0] - u.x, u.path[0][1] - u.y));
      if (!u.path && !chase && u.order && u.order.k === 'follow') { u.goal = null; continue; } // over rock, say: try again in a while
      if (!u.path) { if (!chase) this.setOrder(u, null); else if (u.order && u.order.k === 'attack') this.setOrder(u, null); else this.drop(u, true); }
    }
    for (const u of this.units) { if (u.path) this.walk(u); u.rest = u.moving ? 0 : u.rest + 1; if (u.roots && u.rooted !== u.rest >= u.roots.after * SH.TICK) this.root(u); if (u.lurks) u.cloak = u.rest >= u.lurks && u.bare <= this.tick; if (u.lays && u.foe) this.lay(u); }
    if (this.born) { this.units.push(...this.born); this.born = null; } if (this.gone) { this.gone = false; this.units = this.units.filter((u) => !u.aboard); }
    for (const u of this.units) if (u.dropAt && !u.order) { const [x, y] = u.dropAt; u.dropAt = null; if (Math.hypot(x - u.x, y - u.y) < 25) this.unload(u); }
    this.makeRoom(); this.land(); this.doom(); this.judge(); this.bury();
    this.spread();
  }
  root(u) { // a plant that stands still for a moment takes root: more armour and reach, until it walks again
    u.rooted = !u.rooted; const r = u.roots; u.free = u.free || u.w; u.armour = u.plate + (u.rooted ? r.armour : 0); u.w = u.rooted ? { ...u.free, reach: u.free.reach + r.range * this.C.rules.range } : u.free;
  }
  lay(u) { // the Hive Mother in battle: the first egg hatches after a while, and there are never more than `most` of her own about
    const l = u.lays; if (!u.laid) u.laid = this.tick + l.every * SH.TICK; if (this.tick < u.laid) return; u.laid = this.tick + l.every * SH.TICK; u.brood = u.brood.filter((c) => c.hp > 0); if (u.brood.length >= l.most) return;
    const c = this.unit(l.kind, u.seat, u.x, u.y, u.a); c.band = 0; [c.x, c.y] = this.place(u.x, u.y + u.r + 6, [c])[0]; u.brood.push(c); this.born = [...(this.born || []), c]; this.tail([c], u);
  }
  regrow() { // the Overgrowth's buildings heal by themselves once nobody has hit them for a while
    for (const b of this.blds) { const g = this.C.rules.forces[this.seats[b.seat].force].regrow; if (g && b.ready && b.hp < b.max && this.tick - (b.struck ?? -1e9) > g.after * SH.TICK) b.hp = Math.min(b.max, b.hp + b.max * g.share); }
  }
  walk(u) {
    if (u.path.length > 1 && (this.tick + u.id) % 4 === 0 && this.clear(u.x, u.y, ...u.path[1], u.r)) { u.path.shift(); u.best = 1e9; }
    const [X, Y] = u.path[0], dx = X - u.x, dy = Y - u.y, d = Math.hypot(dx, dy), last = u.path.length === 1;
    u.moving = true;
    if (d > 0.5) { const to = Math.atan2(dy, dx), off = angle(to - u.a); u.a = angle(u.a + Math.max(-TURN, Math.min(TURN, off))); const v = u.v * (Math.abs(off) < 0.8 ? 1 : Math.abs(off) < 1.8 ? 0.35 : 0); if (v < d) this.shift(u, dx / d * v, dy / d * v); else this.shift(u, dx, dy); }
    if (d <= u.v + 0.5) { if (last && (u.chasing || u.goal)) { u.path = null; u.moving = false; return; } if (last) return this.next(u); u.path.shift(); u.best = 1e9; return; }
    if (d < u.best - 0.5) { u.best = d; u.stuck = 0; } else if (++u.stuck > 20) { // blocked by a crowd: near enough counts as there; otherwise try the other side, then a new route
      if (u.chasing) { u.slip = -u.slip; u.stuck = -15; if (++u.tries > 5 && !(u.order && u.order.k === 'attack')) return this.drop(u, true); return this.ask(u, true); } // can't get to this one: try another
      if (u.goal) { u.slip = -u.slip; u.stuck = -15; if (++u.tries > 6) { u.goal = null; u.path = null; } else this.ask(u); return; }
      if (last && d < 45) return this.next(u);
      u.slip = -u.slip; u.stuck = -15; if (++u.tries > 6) { u.tries = 0; return u.order.patrol ? this.next(u) : this.setOrder(u, null); } this.ask(u);
    }
  }
  shift(u, dx, dy) { if (this.fits(u, u.x + dx, u.y + dy)) { u.x += dx; u.y += dy; } else if (this.fits(u, u.x + dx, u.y)) u.x += dx; else if (this.fits(u, u.x, u.y + dy)) u.y += dy; }
  spread() { // robots don't overlap: walkers nudge their own idle robots aside, but go round enemies and anyone holding position
    const CELL = 34, grid = new Map(), key = (x, y) => x * 4096 + y;
    for (const u of this.units) { const k = key(Math.floor(u.x / CELL), Math.floor(u.y / CELL)); if (grid.has(k)) grid.get(k).push(u); else grid.set(k, [u]); }
    for (const a of this.units) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const b of grid.get(key(Math.floor(a.x / CELL) + i, Math.floor(a.y / CELL) + j)) || []) {
      if (b.id <= a.id || a.air !== b.air || (a.seat === b.seat && a.order && b.order && WORK.has(a.order.k) && WORK.has(b.order.k))) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); const over = a.r + b.r - d; if (over <= 0) continue;
      if (d < 0.01) { dx = Math.cos(a.id); dy = Math.sin(a.id); d = 1; } dx /= d; dy /= d;
      const firm = (u, v) => !u.moving && (u.hold || !this.ally(u.seat, v.seat)), fa = firm(a, b), fb = firm(b, a); if (fa && fb) continue;
      const wa = fa ? 0 : fb ? 1 : a.moving === b.moving ? 0.5 : a.moving ? 0.3 : 0.7, push = Math.min(over, 3) * 0.6;
      const give = (u, s, w) => { if (!w) return; const side = u.moving ? 0.6 * u.slip : 0; this.shift(u, (dx * s - dy * s * side) * push * w, (dy * s + dx * s * side) * push * w); };
      give(a, -1, wa); give(b, 1, 1 - wa);
    }
  }

  leave(id) { const s = this.seats.find((x) => x.id === id); if (s) { s.here = false; if (this.seats.length > 1 && !this.over && !s.out) this.lose(s); else for (const u of this.units) if (u.seat === s.seat) this.setOrder(u, null); } }
  resume(id) { // a player is back after losing the connection: everything is sent again
    const s = this.seats.find((x) => x.id === id); s.saw = s.told = null; for (const u of this.units) if (u.seat === s.seat) u.news = true; return { ...this.startMsg(), back: true };
  }
  // What a client needs once, at the start
  startMsg() { return { t: 'start', watch: !!this.opt.watch, map: this.map, units: this.C.units, buildings: this.C.buildings, seats: this.seats.map((s) => ({ id: s.id, name: s.name, level: s.level, force: s.force, seat: s.seat, team: s.team, out: !!s.out, start: s.start })), nodes: this.nodes.map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y, left: n.left })), economy: this.E, rules: { research: this.C.rules.research, missile: this.C.rules.missile, view: this.C.rules.view, forces: this.C.rules.forces }, test: this.opt.test || null, fog: this.fog }; }
  // What everyone gets 15 times a second. u: [id, kind, seat, x, y, heading (0-255), 1 moving + 2 holding + 4 patrolling + 8 a hidden robot showing itself + 16 carrying ore + 32 carrying oil + 64 digging + 128 hacked + 256 rooted + 512 a mantis nobody can see, health (0-100), target's id or 0, bandwidth carried by a Lifter that isn't empty].
  // fx: ['s', tick, shooter, target] a shot; ['d', tick, id, kind, seat, x, y, heading] destroyed; ['w', tick, seat, robots left] a test battle is won; ['n', tick, node, left] something was dug up; ['b', tick, seat, id] a robot was built; ['c', tick, seat, id] a building is finished; ['l', tick, seat, id] one is upgraded; ['x', tick, id, kind, seat, x, y, tier] one is destroyed; ['q', tick, seat, scores] a player is out; ['v', tick, seat or -1, scores] the game is won; ['r', tick, seat, kind] research is done; ['m', tick, seat, text] a message; a shot from inside a bunker also has the robot's kind; ['a', tick, seat, id] a missile is ready; ['k', tick, seat, mark, x, y, until, robot] a target is being marked, ['h', tick, seat, mark] that was called off, ['j', tick, seat, mark, x, y, landing, silo] launched, ['p', tick, seat, x, y] somebody shows their team a place; ['z', tick, x, y] it lands (x is -1 for enemies who can't see the place)
  snapshot() {
    const fx = this.fx, one = (v) => Math.round(v * 10) / 10; this.fx = [];
    return { t: 's', k: this.tick, u: this.units.map((u) => [u.id, u.kind, u.seat, one(u.x), one(u.y), Math.round(u.a / Math.PI * 128) & 255, (u.moving ? 1 : 0) + (u.hold ? 2 : 0) + (u.order && u.order.patrol ? 4 : 0) + (u.cloak && u.bare > this.tick ? 8 : 0) + (u.carry ? (u.carry.type === 'ore' ? 16 : 32) : 0) + (u.order && u.order.dug ? 64 : 0) + (u.until ? 128 : 0) + (u.rooted ? 256 : 0) + (u.lurks && u.cloak ? 512 : 0), Math.ceil(u.hp / u.max * 100), u.foe ? u.foe.id : 0, ...(u.cargo && u.cargo.length ? [Math.ceil(u.cargo.reduce((a, c) => a + c.band, 0))] : [])]), fx };
  }
  view(id, snap) { // a snapshot without what this player can't see
    const s = this.seats.find((x) => x.id === id), hidden = this.fog && s && !this.watches(s); if (snap.fx && snap.fx.some((e) => e[0] === 'p')) snap = { ...snap, fx: snap.fx.filter((e) => e[0] !== 'p' || (s && this.ally(e[2], s.seat))) }; if (hidden && snap.fx.some((e) => e[0] === 'k' || e[0] === 'j')) snap = { ...snap, fx: snap.fx.map((e) => ((e[0] !== 'k' && e[0] !== 'j') || this.ally(e[2], s.seat) || this.sees(s.seat, e[4], e[5]) ? e : [...e.slice(0, 4), -1, -1, ...e.slice(6)])) };
    if (hidden) {
      const at = new Map(this.units.map((u) => [u.id, u])), ok = (q) => { const u = at.get(q); return !u || this.seen(u, s.seat); };
      return { ...snap, u: snap.u.filter((q) => ok(q[0])), fx: snap.fx.filter((e) => e[0] === 's' ? (at.has(e[2]) ? ok(e[2]) : true) && (at.has(e[3]) || at.has(e[2])) && ok(e[3]) : e[0] === 'd' ? this.ally(e[4], s.seat) || this.sees(s.seat, e[5], e[6]) : e[0] === 'x' ? this.ally(e[4], s.seat) || this.sees(s.seat, e[5], e[6]) : 'bclrm'.includes(e[0]) ? e[2] === s.seat : true) };
    }
    const no = new Set(this.units.filter((u) => u.cloak && (!s || !this.seen(u, s.seat))).map((u) => u.id)); return no.size ? { ...snap, u: snap.u.filter((q) => !no.has(q[0])) } : snap;
  }
  // Buildings as a player sees them; null if nothing changed. b: [id, kind, seat, x, y, tier, percent built, 0 ready / 1 a plan (its owner's only) / 2 going up / 3 nobody working on it, the well under it or 0, health (0-100), percent upgraded or 0, target's id or 0, bandwidth inside a bunker of your own]. A silo with a missile ready shows as tier 1
  sites(id, quiet) { // quiet: only bring up to date what the seat knows (a computer player), without using up the player's update
    const s = this.seats.find((x) => x.id === id); if (!s) return null;
    const all = !this.fog || this.watches(s), K = s.known; for (const [k, q] of K) if (!this.blds.some((b) => b.id === k) && (all || q[2] === s.seat || this.sees(s.seat, q[3], q[4]))) K.delete(k); // remembered until seen to be gone
    for (const b of this.blds) if (b.seat === s.seat || (b.begun && (all || this.sees(s.seat, b.x, b.y)))) K.set(b.id, [b.id, b.kind, b.seat, Math.round(b.x), Math.round(b.y), b.armed ? 1 : b.tier, b.ready ? 100 : Math.floor(b.done / this.C.buildings[b.kind].time / SH.TICK * 50) * 2, b.ready ? 0 : !b.begun ? 1 : this.tick - b.worked < 9 ? 2 : 3, b.node ? b.node.id : 0, Math.ceil(b.hp / b.max * 100), b.up ? Math.max(1, Math.floor(b.up / this.C.buildings[b.kind].upgrades[b.tier].time / SH.TICK * 50) * 2) : 0, b.foe ? b.foe.id : 0, b.cargo && b.seat === s.seat ? b.cargo.reduce((a, c) => a + c.band, 0) : 0]);
    if (quiet) return null; const m = { t: 'b', b: [...K.values()] }, now = JSON.stringify(m);
    if (now === s.saw) return null; s.saw = now; return m;
  }
  // A player's money and buildings, for them only; null if nothing changed. b: [building, queue of robot kinds, percent of the first done, [rally x, y] or 0]
  econ(id) {
    const s = this.seats.find((x) => x.id === id); if (!s) return null; const [used, cap] = this.bandwidth(s.seat);
    const m = { t: 'e', ore: s.ore, oil: s.oil, used: Math.ceil(used), cap, tech: s.tech, b: this.blds.filter((b) => b.seat === s.seat && b.ready && !b.node).map((b) => [b.id, b.queue.map((k) => this.items.indexOf(k)), b.queue.length ? Math.floor(b.t / this.item(b.queue[0], s.seat).time / SH.TICK * 50) * 2 : 0, b.rally ? [Math.round(b.rally.x), Math.round(b.rally.y)] : 0]) }, now = JSON.stringify(m);
    if (now === s.told) return null; s.told = now; return m;
  }
  // Changed routes, for their owner only: [unit, order number, 0 move / 1 patrol / 2 fight, [[x, y]...], the robot it follows or 0] or [unit]. null if nothing changed
  routes(id) {
    const s = this.seats.find((x) => x.id === id), l = s ? this.units.filter((u) => u.news && u.seat === s.seat) : []; if (!l.length) return null;
    return { t: 'o', o: l.map((u) => { u.news = false; return u.order && !u.order.quiet && !WORK.has(u.order.k) ? [u.id, u.order.no, u.order.patrol ? 1 : u.order.k === 'move' || u.order.k === 'follow' ? 0 : 2, u.order.stops.map((q) => q.at.map(Math.round)), u.order.lead ? u.order.lead.id : 0] : [u.id]; }) };
  }
}

module.exports = { Game };
