// The special powers of the opposing forces, for the test fights in forces.js only: the real rules (sim.js) don't have them. Each unit's numbers are its `power` in public/forces.json.
// rises: gets up again once, unless a blast killed it. raises: small ground units that fall near it get up as `kind` on its side. mends: share of its health back each second. roots: standing still for `after` seconds gives armour and range.
// lays: a new `kind` every `every` seconds in battle, `most` in all. mines: drops one every `every` seconds. splits: what comes out when it is destroyed. opt.powers: [first side, second side] true or false
'use strict';
const SH = require('../../public/shared.js'), { Game } = require('../../sim.js'), T = SH.TILE || 32, tick = (s) => Math.round(s * SH.TICK);
class Powered extends Game {
  constructor(...a) { super(...a); this.graves = []; this.mines = []; }
  power(u) { return (this.opt.powers[u.home] && this.C.units[this.kinds[u.kind]].power) || {}; }
  add(kind, seat, x, y, hp = 1) { // a new unit joins the attack
    const u = this.unit(kind, seat, x, y, 0); for (let i = 0; i < 24 && !this.free(u.x, u.y, u.r); i++) { u.x = x + Math.cos(i * 2.4) * (4 + i); u.y = y + Math.sin(i * 2.4) * (4 + i); } u.hp = Math.max(1, u.max * hp); this.units.push(u);
    const e = this.seats[1 - seat].start; this.command(this.seats[seat].id, { k: 'fight', ids: [u.id], pts: [[(e.x + 0.5) * T, (e.y + 0.5) * T]] }); return u;
  }
  hurt(f, n, by) {
    const was = f.hp; super.hurt(f, n, by); if (f.bld || was <= 0 || f.hp > 0) return; const p = this.power(f), at = { x: f.x, y: f.y }, kind = this.kinds[f.kind];
    if (p.splits) for (let i = 0; i < p.splits.count; i++) this.graves.push({ ...at, kind: p.splits.kind, seat: f.home, at: this.tick + 1, hp: 1 });
    const v = !f.air && f.r <= 8 && this.units.find((u) => u.hp > 0 && u.home !== f.home && this.power(u).raises && Math.hypot(u.x - f.x, u.y - f.y) < this.power(u).raises.within); if (v) { const r = this.power(v).raises; this.graves.push({ ...at, kind: r.kind, seat: v.home, at: this.tick + tick(r.after), hp: r.health, raised: true }); return; }
    if (p.rises && !f.risen && !by.w.splash) this.graves.push({ ...at, kind, seat: f.home, at: this.tick + tick(p.rises.after), hp: p.rises.health, raised: true });
  }
  bury() { // the fight isn't over while somebody is still going to get up
    const fell = this.units.filter((u) => u.hp <= 0).length, alive = [0, 1].map((s) => this.units.some((u) => u.hp > 0 && u.seat === s && u.w && !u.w.heal && !u.w.hack)); if (alive.includes(false) && this.graves.some((g) => !alive[g.seat])) { if (fell) this.units = this.units.filter((u) => u.hp > 0); this.owing = true; return; }
    if (this.owing && alive.includes(false)) this.over = true; super.bury();
  }
  step() {
    super.step(); const now = this.graves.filter((g) => g.at <= this.tick); if (now.length) { this.graves = this.graves.filter((g) => g.at > this.tick); for (const g of now) this.add(g.kind, g.seat, g.x, g.y, g.hp).risen = !!g.raised; }
    for (const u of [...this.units]) {
      const p = this.power(u); if (p.mends && this.tick % SH.TICK === 0) u.hp = Math.min(u.max, u.hp + u.max * p.mends);
      if (p.roots && u.w) { const on = u.rest >= tick(p.roots.after); if (on !== !!u.rooted) { u.rooted = on; if (!u.own) { u.own = { armour: u.armour, w: u.w }; } u.armour = u.own.armour + (on ? p.roots.armour : 0); u.w = on ? { ...u.own.w, reach: u.own.w.reach + p.roots.range * this.C.rules.range } : u.own.w; } }
      const l = p.lays; if (l && u.foe && (u.laid || 0) < l.most && this.tick >= (u.next || 0)) { if (u.next) { this.add(l.kind, u.home, u.x, u.y); u.laid = (u.laid || 0) + 1; } u.next = this.tick + tick(l.every); }
      const m = p.mines; if (m && (u.laid || 0) < m.most && this.tick >= (u.next || tick(m.every))) { this.mines.push({ x: u.x, y: u.y, seat: u.home, m, by: { hp: 0, seat: u.home, w: { bonus: 0, splash: m.splash } } }); u.laid = (u.laid || 0) + 1; u.next = this.tick + tick(m.every); }
    }
    if (this.mines.length) this.mines = this.mines.filter((m) => { if (!this.units.some((u) => u.hp > 0 && !u.air && u.seat !== m.seat && Math.hypot(u.x - m.x, u.y - m.y) < u.r + 8)) return true; for (const u of this.units) if (!u.air && u.seat !== m.seat && Math.hypot(u.x - m.x, u.y - m.y) - u.r <= m.m.splash) this.hurt(u, m.m.damage, m.by); return false; });
  }
}
module.exports = { Powered };
