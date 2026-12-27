// UNITS: the robot models (original designs). A robot is two layers that work separately: make = the body, which faces where it
// drives, and top = the part that aims and shoots. So any robot can move, aim and fire at once, each in its own direction.
// make(u, s) / top(u, s): u draws in the robot's own space (x forward, y to its left-down side, z up); s = { k: 0-1 through the loop, moving, firing }.
// smooth: frames in the moving loop. stride: seconds for two steps, for heavy walkers (others walk to match their speed). alt: flying height. under: the top hangs below the body. fx: what its action looks like (see ACTIONS). reach: how far that goes.
'use strict';
window.UNITS = (() => {
  const TAU = Math.PI * 2, DIRS = 32, clamp = (v) => Math.max(0, Math.min(1, v)), each = (a, f) => a.forEach((v) => f(...v));
  const cos = (a) => Math.cos(a / 360 * TAU), sin = (a) => Math.sin(a / 360 * TAU), pair = (y, f) => { f(-y, -1); f(y, 1); };
  // shapes placed relative to a robot that faces `face` degrees, floats at height `lift` and is drawn at `scale`
  class Rig {
    constructor(face, lift = 0, scale = 1) { this.b = new P3D.Model(); this.face = face; this.lift = lift; this.k = scale; this.c = cos(face); this.s = sin(face); this.flashes = []; this.rotors = []; }
    at(x, y, z) { const k = this.k; return [(x * this.c - y * this.s) * k, (x * this.s + y * this.c) * k, z * k + this.lift]; }
    opt(o) { const q = { ...o, yaw: (o.yaw || 0) + this.face }; for (const n of ['ix', 'iy', 'in', 'top']) if (q[n] != null) q[n] *= this.k; return q; }
    box(m, x, y, z, w, d, h, o = {}) { const k = this.k; this.b.box(m, ...this.at(x, y, z), w * k, d * k, h * k, this.opt(o)); return this; }
    cyl(m, x, y, z, r, h, o = {}) { this.b.cyl(m, ...this.at(x, y, z), r * this.k, h * this.k, this.opt({ n: 10, ...o })); return this; }
    rod(m, x, y, z, r, len, o = {}) { return this.cyl(m, x, y, z, r, len, { pitch: 90 - (o.up || 0), ...o }); } // lies along x, pointing forward, raised by o.up degrees
    dome(m, x, y, z, r, h, o) { this.b.dome(m, ...this.at(x, y, z), r * this.k, h * this.k, o); return this; }
    ball(m, x, y, z, r) { return this.dome(m, x, y, z, r, r, { full: true }); }
    leg(m, x, y, z, w, d, len, swing) { return this.box(m, x, y, z, w, d, len, { pitch: 180 + swing }); } // hangs from (x, y, z)
    flash(x, y, z, size = 2) { this.flashes.push([...this.at(x, y, z), size]); return this; } // where shots or beams leave
    rotor(x, y, z, r) { this.rotors.push([...this.at(x, y, z), r * this.k]); return this; }
    // ---- parts shared by several robots ----
    wheel(x, y, r, w, turn = 0) { // tyre, hub, spokes and tread blocks
      const o = { yaw: 90, pitch: 90 }; this.cyl('dark', x, y - w / 2, r, r * 0.93, w, { ...o, n: 14 }).cyl('conc', x, y - w / 2 - 0.12, r, r * 0.55, w + 0.24, { ...o, n: 10 }).cyl('dark', x, y - w / 2 - 0.2, r, r * 0.22, w + 0.4, { ...o, n: 8 });
      for (let i = 0; i < 9; i++) { const a = i * 40 + turn; this.box('dark', x + sin(a) * r * 0.86, y, r + cos(a) * r * 0.86, r * 0.3, w + 0.1, r * 0.16, { pitch: a }); } return this;
    }
    track(y, d, len, w, h, roll, wheels = 4) { // a tank track: bevelled belt, road wheels, and cleats that run
      const r = h * 0.36, e = len / 2; this.box('dark', 0, y, 0.2, len * 0.84, w, h * 0.45, { ix: -len * 0.08 }).box('dark', 0, y, h * 0.45, len, w, h * 0.5, { ix: h * 0.3 });
      for (const x of [-e + h * 0.55, e - h * 0.55]) this.cyl('conc', x, y - w / 2 - 0.25, h * 0.55, r, w + 0.5, { yaw: 90, pitch: 90, n: 10 }).cyl('dark', x, y - w / 2 - 0.35, h * 0.55, r * 0.4, w + 0.7, { yaw: 90, pitch: 90, n: 8 });
      for (let i = 0; i < wheels; i++) { const x = (i - (wheels - 1) / 2) * (len - h * 2.4) / wheels; this.cyl('conc', x, y - w / 2 - 0.25, h * 0.34, r * 0.8, w + 0.5, { yaw: 90, pitch: 90, n: 10 }); }
      const gap = 1.5, off = (roll * 3) % gap; for (let x = -e + h * 0.5 + off; x < e - h * 0.4; x += gap) this.box('hull', x, y, h * 0.93, 0.6, w + 0.2, 0.35); for (let x = -e * 0.8 + gap - off; x < e * 0.8; x += gap) this.box('dark', x, y, 0, 0.6, w + 0.3, 0.3); return this;
    }
    legs(s, H, y0, w, o = {}) { // two jointed legs: hip, thigh, knee, shin guard, foot. The knee folds while the foot swings forward
      const swing = o.swing || 30, L1 = H * 0.5, L2 = H * 0.52, plate = o.plate || 'hull';
      this.box('dark', 0, 0, H - w * 0.35, w * 1.6, y0 * 2 - w * 0.2, w, { in: w * 0.12 }).box(o.belt || 'team', w * 0.75, 0, H - w * 0.2, w * 0.3, w * 0.9, w);
      pair(y0, (y, d) => {
        const ph = s.k * 360, a = s.moving ? sin(ph) * swing * d : 4 * d, up = s.moving ? Math.max(0, -cos(ph) * d) : 0, b = a + 7 + up * 46, kx = -sin(a) * L1, kz = H - cos(a) * L1, fx = kx - sin(b) * L2, fz = Math.max(w * 0.6, kz - cos(b) * L2);
        this.ball('dark', 0, y, H, w * 0.66).box('dark', 0, y, H, w, w * 0.92, L1, { pitch: 180 + a }).box('dark', kx, y, kz, w * 0.66, w * 0.66, L2, { pitch: 180 + b });
        if (o.thigh) this.box(o.thigh, w * 0.3 - sin(a) * w * 0.3, y, H + w * 0.1, w * 0.8, w * 1.1, L1 * 0.85, { pitch: 180 + a, in: w * 0.1 });
        this.box(plate, kx - sin(b) * w * 0.3 + w * 0.24, y, kz - w * 0.32, w, w, L2 * 0.62, { pitch: 180 + b, in: -w * 0.1 }).ball(o.knee || plate, kx + w * 0.3, y, kz, w * 0.54);
        if (w > 2.4) this.cyl('white', kx - w * 0.5, y, kz, w * 0.13, L2 * 0.8, { pitch: 180 + b, n: 6 });
        this.box('dark', fx + w * 0.28, y, fz - w * 0.6, w * 1.95, w * 1.05, w * 0.35).box(plate, fx + w * 0.12, y, fz - w * 0.26, w * 1.4, w * 0.9, w * 0.55, { in: w * 0.17 }); if (w > 2.4) for (const e of [-0.28, 0.28]) this.box(plate, fx + w * 1.15, y + e * w, fz - w * 0.6, w * 0.5, w * 0.4, w * 0.45, { in: w * 0.08 });
      }); return this;
    }
    insect(s, angles, r, z, up, low, w, swing = 13, plate = 'hull') { // jointed legs, stepping in two alternating groups: one swings forward in the air while the other pushes back
      angles.forEach((a0, i) => {
        const ph = s.k * 360 + (i % 2) * 180, a = a0 + (s.moving ? sin(ph) * swing * (sin(a0) > 0 ? -1 : 1) : 0), h = z + (s.moving ? Math.max(0, cos(ph)) * w : 0), at = (d, y = 0) => [cos(a) * d - sin(a) * y, sin(a) * d + cos(a) * y], [x, y] = at(r), [kx, ky] = at(r + up * 0.82), kz = h + up * 0.57, [tx, ty] = at(r + up * 0.82 + low * 0.31);
        this.ball('dark', x, y, h, w * 0.75).box('dark', x, y, h, w * 0.7, w * 0.7, up, { yaw: a, pitch: 55 }); { const [px, py] = at(r + up * 0.12); this.box(plate, px, py, h + up * 0.16, w * 0.75, w * 1.05, up * 0.66, { yaw: a, pitch: 55, in: w * 0.12 }); }
        this.ball('team', kx, ky, kz, w * 0.68).cyl('dark', kx, ky, kz, w * 0.42, low * 0.94, { yaw: a, pitch: 162, top: w * 0.2, n: 8 }).box(plate, kx, ky, kz - w * 0.3, w * 0.8, w * 0.95, low * 0.45, { yaw: a, pitch: 162, in: w * 0.2 }).box('dark', tx, ty, Math.max(0, h - z), w * 0.95, w * 0.8, w * 0.35, { yaw: a, in: w * 0.12 });
      }); return this;
    }
    arm(y, z, sx, ex, r, m = 'hull') { return this.box('dark', sx, y, z - r * 1.6, r * 1.3, r * 1.3, r * 2.2).ball(m, sx + r * 0.2, y, z - r * 1.5, r).box(m, (sx + ex) / 2, y, z - r * 2.2, ex - sx, r * 1.25, r * 1.25).box('dark', ex, y, z - r * 2.3, r, r * 1.4, r * 1.4); } // hangs from a shoulder at (sx, y, z) and reaches forward to ex
    head(x, z, w, c, m = 'white') { return this.cyl('dark', x - w * 0.1, 0, z - w * 0.28, w * 0.32, w * 0.35, { n: 8 }).box(m, x, 0, z, w, w, w * 0.9, { in: w * 0.14 }).box('dark', x + w * 0.42, 0, z + w * 0.24, w * 0.2, w * 0.86, w * 0.42).box(c, x + w * 0.5, 0, z + w * 0.34, w * 0.14, w * 0.7, w * 0.2).box('hull', x + w * 0.36, 0, z - w * 0.04, w * 0.32, w * 0.56, w * 0.24); }
    aerial(x, y, z, h, c = 'gR') { return this.cyl('dark', x, y, z, 0.2, h, { n: 6 }).ball(c, x, y, z + h + 0.2, 0.36); }
    fan(x, y, z, r, s) { // a motor; its blades are drawn live by draw, so they never stop. A wreck keeps still ones
      this.cyl('dark', x, y, z - 0.2, r * 0.13, 0.9, { n: 8 }); if (s.dead) for (const e of [20, 110]) this.box('white', x, y, z + 0.25, r * 1.75, r * 0.16, 0.25, { yaw: e }); return this.rotor(x, y, z + 0.4, r);
    }
    jet(x, y, z, r, len, thrust, c = 'gC') { return this.rod('hull:rib', x, y, z, r, len, { n: 12 }).rod('white', x + len - 0.3, y, z, r * 1.1, 0.8, { n: 12 }).rod('dark', x + len + 0.5, y, z, r * 0.8, 0.15, { n: 12 }).rod('dark', x - 0.8, y, z, r * 0.8, 0.9, { n: 12, top: r }).rod(c, x - 0.8 - thrust, y, z, r * 0.15, thrust, { top: r * 0.65, n: 8 }); } // engine pointing forward, flame behind
  }
  const kick = (s, d) => (s.firing ? d * clamp(1 - s.k / 0.35) : 0);

  const M = {
    worker: { r: 6, speed: 24, cycle: 0.6, fx: 'sparks', smooth: 12, make(u, s) {
      const roll = s.moving ? s.k * 3 : 0;
      pair(3.9, (y, d) => {
        u.box('dark', 0, y, 0.2, 8.6, 2.5, 1.6, { ix: -0.9 }).box('dark', 0, y, 1.8, 10.4, 2.5, 1.7, { ix: 1.1 }); // the track, then its wheels
        for (const x of [-3.9, 3.9]) u.cyl('conc', x, y - 1.6, 2, 1.1, 3.2, { yaw: 90, pitch: 90, n: 10 }).cyl('dark', x, y - 1.7, 2, 0.45, 3.4, { yaw: 90, pitch: 90, n: 8 }); for (const x of [-1.8, 0, 1.8]) u.cyl('conc', x, y - 1.6, 1.3, 0.8, 3.2, { yaw: 90, pitch: 90, n: 10 });
        for (let x = -3.9 + (roll % 1.5); x < 4.1; x += 1.5) u.box('hull', x, y, 3.4, 0.6, 2.7, 0.35); for (let x = -3.9 + 1.5 - (roll % 1.5); x < 4.1; x += 1.5) u.box('dark', x, y, 0, 0.6, 2.8, 0.3); // cleats, running
        u.box('haz:haz', 0, y + d * 0.2, 3.7, 6.6, 2.2, 0.45); // mudguard
      });
      u.box('dark', 0, 0, 1.4, 7.6, 5.2, 2.2).box('gA', 3.8, -1.7, 2.2, 0.4, 0.9, 0.7).box('gA', 3.8, 1.7, 2.2, 0.4, 0.9, 0.7).box('dark:grill', -3.8, 0, 1.8, 0.5, 3.4, 1.4).cyl('dark', 0, 0, 3.4, 2.4, 0.8, { n: 12 });
    }, top(u, s) {
      const z = 4.2, work = s.firing ? sin(s.k * 360) : 0, reach = 0.7 * work, open = s.firing ? 12 + 12 * work : 16;
      u.box('haz', -0.4, 0, z, 6.2, 5.6, 4, { in: 0.45 }).box('dark', -0.4, 0, z + 1, 6.3, 5.7, 0.3).box('dark', 2.5, 0, z + 0.2, 0.5, 2.6, 0.9).box('team', -1.7, 0, z + 4, 1.8, 3.6, 0.4); // body
      u.box('rust', -4.1, 0, z + 0.4, 2.2, 4.4, 0.6); pair(2.1, (y) => u.box('rust', -4.1, y, z + 0.6, 2.4, 0.4, 2.6)); u.box('rust', -5.2, 0, z + 0.6, 0.4, 4.4, 2.6); // basket, filled by the models below
      u.cyl('dark', 0.6, 0, z + 3.8, 1, 0.9, { n: 8 }).box('haz', 0.7, 0, z + 4.5, 3, 3.5, 2.9, { in: 0.5 }).rod('dark', 1.9, 0, z + 5.9, 1.35, 0.7, { n: 12 }).rod('gC', 2.5, 0, z + 5.9, 0.95, 0.35, { n: 10 }).box('white', 1.8, 0, z + 7.3, 1.6, 2.8, 0.35); // head and its one big eye
      pair(1.9, (y) => u.box('team', 0.5, y, z + 5.2, 1.3, 0.5, 1.3)); u.cyl('dark', -0.9, 1.2, z + 7, 0.2, 1.5, { n: 6 }).ball('gA', -0.9, 1.2, z + 8.8, 0.45).cyl('dark', -2.6, -1.7, z + 3.4, 0.45, 2.2, { n: 8 });
      pair(3.3, (y) => u.ball('haz', 0.6, y, z + 2.2, 1.4).box('team', 0.6, y, z + 3.3, 1.5, 1.3, 0.4)); // shoulders, then the drill arm
      u.box('hull', 1.9, -3.7, z + 1.2, 2.6, 1, 1).ball('dark', 3.2, -3.9, z + 1.6, 0.85).rod('hull', 3.2 + reach, -3.9, z + 1.6, 1.15, 1.8).rod('team', 4.4 + reach, -3.9, z + 1.6, 1.25, 0.5).rod('dark', 5 + reach, -3.9, z + 1.6, 1.4, 0.5).rod('white', 5.5 + reach, -3.9, z + 1.6, 1.25, 3.6, { top: 0.15, n: 10 });
      for (let i = 0; i < 9; i++) { const q = i / 9, r = 1.2 * (1 - q), a = q * 800 + (s.firing ? s.k * 720 : 0); u.ball('dark', 5.6 + reach + q * 3.4, -3.9 + cos(a) * r, z + 1.6 + sin(a) * r, 0.36); } u.flash(9 + reach, -3.9, z + 1.6);
      u.box('hull', 1.9, 3.7, z + 1.2, 2.6, 1, 1).ball('dark', 3.2, 3.9, z + 1.6, 0.85).rod('hull', 3.2, 3.9, z + 1.6, 0.7, 1.8).cyl('dark', 5.1, 3.9, z + 0.8, 1, 1.5, { n: 8 }); // claw arm
      pair(1, (e, d) => { const a = d * open, x = 5.4 + cos(a) * 0.9, y = 3.9 + d * 0.6 + sin(a) * 0.9; u.box('hull', x, y, z + 1, 2, 0.6, 1.1, { yaw: a }).box('white', x + 1.5, y + d * 0.1 + sin(a - d * 34) * 0.8, z + 1.1, 1.5, 0.45, 0.9, { yaw: a - d * 34 }); });
    } },
    rifle: { r: 4, speed: 26, cycle: 0.6, walks: 1, fx: 'shot', smooth: 12, make(u, s) {
      const H = 6, L1 = 3, L2 = 3.1; // hip height, thigh, shin
      u.box('dark', 0, 0, H - 0.5, 2.4, 3.2, 1.5, { in: 0.2 }).box('team', 1.1, 0, H - 0.3, 0.5, 1.3, 1.5);
      pair(1.75, (y, d) => {
        const ph = s.k * 360, a = s.moving ? sin(ph) * 30 * d : 4 * d, up = s.moving ? Math.max(0, -cos(ph) * d) : 0, b = a + 8 + up * 48; // the knee folds while the foot swings forward
        const kx = -sin(a) * L1, kz = H - cos(a) * L1, fx = kx - sin(b) * L2, fz = Math.max(0.9, kz - cos(b) * L2);
        u.ball('dark', 0, y, H, 0.95).box('dark', 0, y, H, 1.5, 1.4, L1, { pitch: 180 + a }).box('dark', kx, y, kz, 1, 1, L2, { pitch: 180 + b });
        u.box('hull', kx - sin(b) * 0.5 + 0.35, y, kz - 0.5, 1.5, 1.5, 1.9, { pitch: 180 + b, in: -0.15 }).ball('hull', kx + 0.45, y, kz, 0.8); // shin guard, knee cap
        u.box('dark', fx + 0.4, y, fz - 0.9, 2.9, 1.5, 0.5).box('hull', fx + 0.2, y, fz - 0.4, 2.1, 1.3, 0.8, { in: 0.25 });
      });
    }, top(u, s) {
      const z = 6, x = -kick(s, 1.4);
      u.cyl('dark', 0, 0, z + 0.7, 1.2, 1.2, { n: 8 }).box('dark', 0, 0, z + 1.6, 2.8, 3.8, 1.8, { in: -0.35 }).box('hull', 0, 0, z + 3.2, 3.5, 4.9, 2.3, { in: 0.3 }); // waist, belly, chest
      u.box('team', 1.7, 0, z + 3.5, 0.5, 3.4, 1.7, { iy: 0.4 }).box('gC', 2, 0, z + 4.1, 0.2, 0.9, 0.6).box('dark', 1.45, 0, z + 2.1, 0.3, 2, 0.35).box('dark', 1.45, 0, z + 2.8, 0.3, 2, 0.35);
      u.box('dark', -2.2, 0, z + 2.2, 1.4, 3.1, 3.2, { in: 0.2 }).box('hull', -3, -0.8, z + 2.6, 0.5, 0.9, 2.2).box('hull', -3, 0.8, z + 2.6, 0.5, 0.9, 2.2).box('dark', -2.3, 1.3, z + 5.2, 0.3, 0.3, 4).ball('gR', -2.3, 1.3, z + 9.3, 0.35); // power pack and aerial
      u.cyl('dark', 0, 0, z + 5.4, 0.8, 0.7, { n: 8 }).box('white', 0, 0, z + 6, 2.5, 2.5, 2.3, { in: 0.35 }).box('dark', 1.05, 0, z + 6.6, 0.5, 2.1, 1).box('gC', 1.25, 0, z + 6.8, 0.35, 1.7, 0.5).box('hull', 0.9, 0, z + 5.9, 0.8, 1.4, 0.6); // head, visor, jaw
      pair(1.35, (y) => u.box('team', -0.1, y, z + 6.7, 1, 0.35, 1)); u.box('white', -0.2, 0, z + 8.2, 1.7, 0.5, 0.4);
      pair(3.1, (y) => u.box('team', 0, y, z + 3.9, 2.5, 1.8, 1.8, { in: 0.35 }).box('white', 0, y, z + 3.7, 2.6, 1.9, 0.35)); // shoulders
      u.box('dark', 0.1 + x * 0.4, -3.1, z + 2.1, 1.1, 1.1, 1.9).ball('hull', 0.2 + x * 0.5, -3.1, z + 2.2, 0.8).box('hull', 1.4 + x, -2.9, z + 1.7, 2.6, 1.1, 1.1).box('dark', 2.8 + x, -2.7, z + 1.7, 0.9, 1.1, 1.1); // trigger arm
      u.box('dark', 0.5, 3, z + 2.2, 1.1, 1.1, 1.8).ball('hull', 0.8, 3, z + 2.2, 0.8).box('hull', 2.5 + x * 0.5, 1.1, z + 1.9, 4.8, 1.1, 1.1, { yaw: -48 }).box('dark', 4.6 + x, -1.5, z + 1.7, 1.1, 1.5, 0.8); // supporting arm
      const g = z + 2.5, y = -2.3; // the rifle: stock, body, magazine, sight, barrel, muzzle
      u.box('dark', 0.9 + x, y, g, 1.6, 0.8, 1.3).box('hull', 3.2 + x, y, g, 3.4, 1, 1.4).box('white', 3.2 + x, y, g + 0.4, 2.2, 1.15, 0.45).box('dark', 3.6 + x, y, g - 1.2, 0.8, 0.7, 1.3).box('dark', 2.9 + x, y, g + 1.4, 1.7, 0.6, 0.6).box('gA', 3.9 + x, y, g + 1.5, 0.3, 0.45, 0.4);
      u.rod('dark', 4.8 + x, y, g + 0.8, 0.6, 2.2, { n: 8 }).rod('white', 6.8 + x, y, g + 0.8, 0.38, 2.4, { n: 8 }).rod('dark', 9 + x, y, g + 0.8, 0.62, 1.2, { n: 8 }).flash(10.6, y, g + 0.8);
    } },
    shield: { r: 5, speed: 20, cycle: 0.8, walks: 1, fx: 'punch', make(u, s) { u.legs(s, 5.4, 2.4, 2.1, { swing: 26, thigh: 'hull' }); }, top(u, s) {
      const z = 5, p = s.firing ? Math.sin(clamp(s.k * 2) * Math.PI) * 4 : 0;
      u.cyl('dark', 0, 0, z + 0.6, 1.8, 1.4, { n: 8 }).box('dark', 0, 0, z + 1.5, 4, 5, 1.8, { in: -0.4 }).box('hull', 0, 0, z + 3, 5, 7, 3.6, { in: 0.5 }).box('white', 2.3, 0, z + 3.6, 0.6, 4.4, 2, { iy: 0.5 }).box('gA', 2.6, 0, z + 4.2, 0.3, 1.2, 0.8); // waist, chest
      u.box('dark:grill', -2.7, 0, z + 2.4, 1.6, 4.6, 4).cyl('dark', -2.9, -1.5, z + 6, 0.5, 1.6, { n: 8 }).cyl('dark', -2.9, 1.5, z + 6, 0.5, 1.6, { n: 8 }).head(0.6, z + 7.1, 2.6, 'gA');
      pair(4.7, (y) => u.box('team', 0, y, z + 4.4, 3.8, 2.6, 2.6, { in: 0.55 }).box('white', 0, y, z + 4.1, 3.9, 2.7, 0.4).ball('hull', 0, y, z + 7, 0.5));
      u.box('dark', 2.6, 4.2, z + 2.2, 4, 1.4, 1.4).box('dark', 4.6, 3, z + 0.6, 0.8, 1.2, 4.4); // shield arm, then the shield: rim, face, ribs and a glowing core
      u.box('white', 5.4, 2.6, z - 3, 0.9, 9.6, 12, { iy: 1.3 }).box('team', 5.8, 2.6, z - 2.5, 0.8, 8.6, 11, { iy: 1.2 }); for (const h of [-0.6, 5]) u.box('white', 6.1, 2.6, z + h, 0.6, 7.6, 0.45); u.box('dark', 6.2, 2.6, z + 1.2, 0.5, 4, 3, { in: 0.2 }).box('gC', 6.5, 2.6, z + 1.8, 0.35, 2.6, 1.7).box('gC', 6.2, 2.6, z - 2, 0.3, 0.5, 1.1).box('gC', 6.2, 2.6, z + 6.2, 0.3, 0.5, 1.4);
      u.box('dark', 0.8, -4.8, z + 2, 1.7, 1.7, 2.8).ball('hull', 1, -4.8, z + 2.3, 1.2).rod('hull', 1.4, -4.8, z + 2.3, 0.95, 2.6 + p).box('haz', 5 + p, -4.8, z + 0.9, 2.6, 2.9, 2.9, { in: 0.3 }).box('dark', 6.4 + p, -4.8, z + 1.2, 0.4, 2.9, 0.35).box('dark', 6.4 + p, -4.8, z + 2.6, 0.4, 2.9, 0.35).flash(8, -4.8, z + 2.6); // power fist
    } },
    spider: { r: 5, speed: 44, cycle: 0.4, fx: 'shot', make(u, s) { u.insect(s, [32, 90, 148, 212, 270, 328], 1.9, 3.6, 4.4, 6.2, 1).cyl('dark', 0, 0, 2.8, 2.5, 1.2, { n: 8, top: 3 }).cyl('hull', 0, 0, 3.9, 3.1, 0.6, { n: 12 }).ball('gC', 0, 0, 2.7, 0.8); }, top(u, s) {
      const x = -kick(s, 1); u.ball('hull', -2.4, 0, 5.8, 2.3).box('team', -2.8, 0, 7.2, 2.4, 1.7, 1, { in: 0.4 }).dome('hull', 0.4, 0, 4.5, 2.5, 2.5).box('dark', -0.8, 0, 6.2, 0.5, 2.6, 0.7); for (const q of [-3.8, -2.8, -1.8]) u.box('dark', q, 0, 7.6, 0.3, 2.6, 0.4);
      u.box('dark', 2.2, 0, 4.7, 1, 2.8, 1.6, { in: 0.2 }).ball('gR', 2.8, 0, 5.6, 0.75); pair(0.95, (y) => u.ball('gR', 2.6, y, 6, 0.4).ball('gR', 2.7, y * 1.05, 5.1, 0.32)); // a cluster of eyes
      u.box('hull', 0.2 + x, -2.3, 4.9, 2.6, 1, 1).rod('dark', 1.4 + x, -2.3, 5.4, 0.38, 2.8, { n: 8 }).rod('white', 3.6 + x, -2.3, 5.4, 0.5, 0.7, { n: 8 }).aerial(-2.6, 1, 7.6, 3.2).flash(4.6, -2.3, 5.4);
    } },
    repair: { r: 5, speed: 28, cycle: 1, smooth: 12, fx: 'heal', make(u, s) { pair(2.9, (y) => u.wheel(-0.4, y, 3, 1.4, s.moving ? s.k * 120 : 0)); u.box('dark', -0.4, 0, 2.2, 3, 4.4, 1.8).cyl('hull', 0, 0, 3.6, 1.6, 0.9, { n: 10 }).box('gG', 1.3, 0, 2.7, 0.3, 1.8, 0.5); }, top(u, s) {
      const z = 4.4, a = s.firing ? sin(s.k * 360) * 0.7 : 0;
      u.box('white', 0, 0, z, 4.6, 5.2, 5.6, { in: 0.6 }).box('hull', 0, 0, z, 4.8, 5.4, 0.7).box('dark', 2.1, 0, z + 0.9, 0.4, 3.6, 3.8, { in: 0.2 }).box('gG', 2.4, 0, z + 2.3, 0.35, 2.8, 0.9).box('gG', 2.4, 0, z + 1.3, 0.35, 0.9, 2.9); // body with a green cross
      u.box('team', 0, 0, z + 5.5, 3.6, 4.2, 0.6, { in: 0.2 }).cyl('dark', 0, 0, z + 6, 0.8, 0.7, { n: 8 }).box('white', 0.2, 0, z + 6.6, 2.7, 3.1, 2.1, { in: 0.5 }).box('dark', 1.4, 0, z + 7, 0.4, 2.4, 1.1).box('gG', 1.7, 0.6, z + 7.3, 0.2, 0.6, 0.6).box('gG', 1.7, -0.6, z + 7.3, 0.2, 0.6, 0.6).aerial(-0.6, 0.9, z + 8.6, 1.6, 'gG');
      u.box('team', -2.8, 0, z + 1, 1.5, 3.8, 3.6, { in: 0.2 }); pair(1.1, (y) => u.cyl('cop', -3.7, y, z + 0.9, 0.75, 3.4, { n: 8 }).cyl('white', -3.7, y, z + 4.2, 0.35, 0.5, { n: 6 })); // toolbox and two tanks
      pair(3.2, (y, d) => { u.ball('team', 0.3, y, z + 4, 1.05).box('dark', 1.5, y, z + 3.2, 2.4, 0.8, 0.8).ball('hull', 2.8, y, z + 3.6, 0.7).rod('hull', 2.8, y, z + 3.6, 0.5, 2 + a, { n: 8 }).box('dark', 5 + a, y, z + 3.1, 0.8, 1.3, 1); if (d < 0) u.ball('gG', 5.8 + a, y, z + 3.6, 0.7); else for (const e of [-0.45, 0.45]) u.box('white', 6 + a, y + e, z + 3.3, 1.4, 0.3, 0.6); }); u.flash(6.5, 0, z + 3.6);
    } },
    rocket: { r: 5, speed: 22, cycle: 1.2, walks: 1, fx: 'rocket', make(u, s) { u.legs(s, 5.8, 2.2, 1.9, { thigh: 'hull' }); }, top(u, s) {
      const z = 5.6, x = -kick(s, 1.2);
      u.cyl('dark', 0, 0, z + 0.6, 1.5, 1.2, { n: 8 }).box('dark', 0, 0, z + 1.5, 3.4, 4.6, 1.8, { in: -0.3 }).box('hull', 0, 0, z + 3, 4.2, 6, 3, { in: 0.4 }).box('team', 2, 0, z + 3.4, 0.5, 4, 1.9, { iy: 0.5 }).box('gR', 2.3, 0, z + 4.2, 0.25, 1.4, 0.5).box('dark:grill', -2.4, 0, z + 2.6, 1, 4.4, 3).head(0.7, z + 6.3, 2.3, 'gR');
      pair(4.7, (y) => {
        u.cyl('dark', -0.2, y - 0.9, z + 5, 1, 1.8, { yaw: 90, pitch: 90, n: 8 }).box('team', -0.6 + x, y, z + 5.7, 6.4, 3.6, 3.7, { iy: 0.25 }).box('white', -0.6 + x, y, z + 7.2, 6.5, 3.75, 0.35).box('hull', 2.6 + x, y, z + 5.5, 0.9, 3.9, 4.1).box('dark', 3 + x, y, z + 5.8, 0.5, 3.4, 3.5).box('dark:grill', -4 + x, y, z + 6, 0.5, 3, 3); // launcher box
        for (const a of [-0.85, 0.85]) for (const b of [6.7, 8.4]) u.rod('gR', 3 + x, y + a, z + b, 0.6, 0.9, { n: 8, top: 0.15 }); u.box('dark', -1 + x, y, z + 9.3, 2.4, 0.8, 0.4).flash(5, y, z + 7.4, 3);
      }); u.arm(-3.4, z + 4.4, 0.2, 2.6, 0.75).arm(3.4, z + 4.4, 0.2, 2.6, 0.75).aerial(-2, 0, z + 5.8, 4.4);
    } },
    hacker: { r: 5, speed: 22, cycle: 1, smooth: 12, fx: 'hack', make(u, s) { // floats on a skirt of overlapping plates
      const h = s.moving ? sin(s.k * 360) * 0.4 : 0; u.cyl('gV', 0, 0, 0.5, 1.6, 0.9, { n: 10 }).cyl('dark', 0, 0, 1.6 + h, 3.6, 4.6, { n: 10, top: 1.9 });
      for (let i = 0; i < 10; i++) { const a = i * 36 + 18; u.box(i % 2 ? 'dark' : 'hull', cos(a) * 2.9, sin(a) * 2.9, 1.3 + h, 0.6, 2, 4.4, { yaw: a, pitch: -16, iy: 0.45 }).box('gV', cos(a) * 3.9, sin(a) * 3.9, 1.3 + h, 0.4, 0.9, 0.4, { yaw: a }); } u.cyl('team', 0, 0, 4.9 + h, 2.7, 0.6, { n: 10 });
    }, top(u, s) {
      const z = 6, b = s.firing ? sin(s.k * 360) * 0.4 : 0;
      u.cyl('dark', 0, 0, z - 0.2, 1.8, 3, { n: 10, top: 2.6 }).box('dark', 0, 0, z + 2.2, 3.4, 5, 2.2, { in: 0.3 }).box('gV', 1.6, 0, z + 2.6, 0.4, 1, 1.2).box('team', 0, 0, z + 4, 3.6, 6.4, 1, { in: 0.5 }).box('hull', 0, 0, z + 3.7, 3.8, 6.6, 0.35);
      u.cyl('dark', -0.2, 0, z + 4.9, 2, 3.6, { n: 8, top: 1.1 }).box('dark', 0.7, 0, z + 5.2, 1.8, 2.4, 2.4, { in: 0.4 }).box('gV', 1.5, 0, z + 6.4, 0.35, 1.8, 0.45).box('gV', 1.6, 0, z + 5.7, 0.3, 0.5, 0.4); // hood and visor
      u.cyl('hull', -1.9, 0, z + 4, 0.3, 6.4, { n: 6 }); for (const q of [6.8, 8.2]) u.box('hull', -1.9, 0, z + q, 0.3, 2.4 - (q - 6.8) * 0.7, 0.3); u.ball('gV', -1.9, 0, z + 10.8, 0.8); pair(1.5, (y) => u.aerial(-1.7, y, z + 4.8, 2.6, 'gV'));
      pair(3.2, (y) => { u.ball('dark', 0.2, y, z + 3.4, 0.9).box('dark', 1.4, y, z + 2.6, 2.4, 0.85, 0.85).box('hull', 3, y, z + 2.5 + b, 1.4, 1, 1).ball('gV', 4.6, y, z + 3 + b, 0.7); for (const e of [-0.5, 0.5]) u.box('hull', 4.3, y + e, z + 2.7 + b, 1.3, 0.25, 0.4); }); u.flash(6, 0, z + 3.2);
    } },
    cipher: { r: 4, speed: 28, cycle: 1.3, walks: 1, cloak: true, fx: 'beam', make(u, s) { u.legs(s, 6.2, 1.5, 1.35, { plate: 'dark', knee: 'hull' }); }, top(u, s) {
      const z = 6, x = -kick(s, 1.5);
      u.cyl('dark', 0, 0, z + 0.6, 1, 1.4, { n: 8 }).box('dark', 0, 0, z + 1.7, 2.3, 3.3, 1.8, { in: -0.3 }).box('hull', 0, 0, z + 3.2, 2.8, 4.2, 2, { in: 0.35 }).box('dark', 1.3, 0, z + 3.5, 0.4, 2.6, 1.3).box('gC', 1.5, 0, z + 4, 0.2, 0.4, 0.7);
      u.box('team', -1.8, 0, z - 1.6, 0.4, 3.6, 6.8, { iy: 0.7, pitch: 6 }).box('dark', -2.1, -0.9, z - 1.4, 0.2, 0.3, 5.4, { pitch: 6 }).box('dark', -2.1, 0.9, z - 1.4, 0.2, 0.3, 5.4, { pitch: 6 }); // cape
      u.cyl('dark', -0.1, 0, z + 5, 1.5, 3, { n: 8, top: 0.8 }).box('dark', 0.5, 0, z + 5.5, 1.6, 2, 1.8, { in: 0.35 }).box('gC', 1.25, 0, z + 6.3, 0.3, 1.5, 0.35); pair(2.6, (y) => u.box('hull', 0, y, z + 4.1, 1.9, 1.4, 1.4, { in: 0.4 }).box('gC', 0.5, y, z + 4.5, 1, 1.45, 0.2));
      u.box('dark', 0.5, -2.6, z + 2.5, 0.9, 0.9, 1.7).box('dark', 1.8 + x, -2.4, z + 2.4, 2.4, 0.8, 0.8).box('dark', 3 + x * 0.6, 0.6, z + 2.6, 5, 0.8, 0.8, { yaw: -38 });
      const y = -2.1, g = z + 3.4; u.box('dark', 0.6 + x, y, g - 0.3, 2, 0.6, 1.2).box('hull', 3.2 + x, y, g, 3.6, 0.8, 1).box('gC', 3.4 + x, y, g + 0.35, 2.2, 0.9, 0.25).box('dark', 3 + x, y, g - 1, 0.6, 0.5, 1).rod('dark', 2 + x, y, g + 1.6, 0.42, 2.2, { n: 8 }).rod('gC', 4.2 + x, y, g + 1.6, 0.3, 0.15, { n: 8 }).rod('hull', 5 + x, y, g + 0.6, 0.35, 7.4, { n: 8 }).rod('dark', 11.6 + x, y, g + 0.6, 0.6, 1.6, { n: 8 }); for (const e of [-0.6, 0.6]) u.box('dark', 8.4 + x, y + e, g - 0.9, 0.2, 0.2, 1.4); u.flash(14.5, y, g + 0.6); // long rifle with a sight
    } },
    buggy: { r: 7, speed: 56, cycle: 0.35, scale: 0.95, smooth: 12, fx: 'shot', make(u, s) {
      const b = s.moving ? Math.abs(sin(s.k * 360)) * 0.5 : 0; each([[5, -4.6], [5, 4.6], [-5, -4.6], [-5, 4.6]], (x, y) => { u.wheel(x, y, 2.7, 2.2, s.moving ? s.k * 80 : 0).box('hull', x, y * 0.55, 2.6 + b * 0.5, 0.8, 3, 0.6).cyl('haz', x - 0.8, y * 0.62, 2.6, 0.4, 2.8, { n: 6 }); });
      u.box('dark', 0, 0, 2.1 + b, 13.6, 4.8, 1.2).box('dark', 7, 0, 2.4 + b, 0.6, 6.4, 0.9); pair(2.6, (y) => u.box('dark', 7.2, y, 1.6 + b, 0.5, 0.5, 2.4).box('gA', 7, y * 0.65, 3.6 + b, 0.5, 1, 0.7)); // chassis, bumper, lamps
      u.box('team', 3.8, 0, 3.3 + b, 6, 4.4, 2, { ix: 1.8, iy: 0.4 }).box('white', 4, 0, 3.3 + b, 6.2, 1, 2.05, { ix: 1.8 }).box('dark:grill', 3, 0, 5.2 + b, 1.8, 2, 0.4).box('hull', -0.2, 0, 3.3 + b, 2.6, 5, 1.6); // bonnet
      u.box('hull:panel', -4, 0, 3.3 + b, 4.6, 5.2, 2.4, { in: 0.5 }).box('dark:grill', -6.2, 0, 3.6 + b, 0.6, 3.6, 1.8); pair(1.5, (y) => u.rod('conc', -8.2, y, 4 + b, 0.55, 2, { n: 8 }).rod('dark', -8.4, y, 4 + b, 0.7, 0.5, { n: 8 }).box('gR', -6.5, y * 1.6, 5 + b, 0.3, 0.7, 0.5));
      pair(2.6, (y) => u.box('dark', 0.6, y, 4.6 + b, 0.45, 0.45, 3.2, { pitch: -18 }).box('dark', -4.6, y, 5.4 + b, 0.45, 0.45, 2, { pitch: 10 }).box('dark', -2.4, y, 7.4 + b, 4.6, 0.45, 0.45).box('team', 5, y * 1.78, 5.6, 3.4, 1.9, 0.35).box('team', -5, y * 1.78, 5.6, 3.4, 1.9, 0.35)); u.box('dark', -0.2, 0, 7.4 + b, 0.45, 5.2, 0.45).box('dark', -4.4, 0, 7.4 + b, 0.45, 5.2, 0.45); // cage and mudguards
    }, top(u, s) { const x = -kick(s, 1.2); u.cyl('dark', -2.4, 0, 7.2, 1.8, 0.8, { n: 12 }).box('hull', -2.4, 0, 8, 3.2, 2.8, 2, { in: 0.35 }).box('team', -2.8, 0, 9.9, 1.8, 1.8, 0.4).box('dark', -0.8, 0.95, 8.7, 0.5, 0.8, 0.8).box('gC', -0.5, 0.95, 8.9, 0.2, 0.55, 0.45).box('dark', -2.6, 2, 8.1, 2, 1.1, 1.5).box('haz', -2.6, 2.1, 8.6, 2.1, 1.1, 0.4); pair(0.65, (y) => u.rod('dark', -1 + x, y, 9.1, 0.55, 1.8, { n: 8 }).rod('white', 0.6 + x, y, 9.1, 0.32, 4, { n: 8 }).rod('dark', 4 + x, y, 9.1, 0.5, 0.9, { n: 8 })); u.flash(6, 0, 9.1); } },
    tank: { r: 9, speed: 20, cycle: 1.6, scale: 0.84, smooth: 12, fx: 'cannon', make(u, s) {
      const b = s.moving ? sin(s.k * 360) * 0.25 : 0; pair(6.2, (y, d) => {
        u.track(y, d, 21, 3.8, 5, s.moving ? s.k : 0, 5).box('hull', -0.5, y, 5.4, 17, 4.2, 0.5).box('team', 4.5, y, 5.9, 6, 3.6, 0.5, { in: 0.2 }).box('hull:panel', -5, y, 5.9, 6, 3.4, 1.3, { in: 0.3 }).box('dark', -5, y, 7.1, 0.5, 2, 0.4); // fenders, stowage
        for (const x of [-6, -1.4, 3.2]) u.box('hull', x, y + d * 2, 2.9, 4.2, 0.5, 2.6, { ix: 0.2 }); // side skirts
      });
      u.box('hull', 0, 0, 2 + b, 18, 8.6, 2.2, { ix: -0.8 }).box('hull:panel', -0.4, 0, 4.2 + b, 18.4, 8.8, 2.6, { ix: 2.2 }).box('team', 6.4, 0, 5.4 + b, 0.6, 5, 0.9, { pitch: 45 }).box('dark:grill', -6, 0, 6.8 + b, 4.4, 6.4, 0.5).box('dark', -9.1, 0, 3.4 + b, 0.6, 5.6, 2);
      pair(3, (y) => u.box('dark', 9, y, 4.2 + b, 0.8, 1.8, 1.4).box('gA', 9.4, y, 4.5 + b, 0.3, 1.2, 0.8).box('gR', -9.4, y * 0.9, 4.8 + b, 0.3, 1, 0.6).rod('conc', -10.6, y * 0.55, 3.8 + b, 0.7, 1.6, { n: 8 })); for (const y of [-1.8, 0, 1.8]) u.box('dark', 8.3, y, 3 + b, 1.6, 0.9, 0.7);
    }, top(u, s) {
      const x = -kick(s, 3), z = 7;
      u.cyl('dark', 0, 0, z - 0.4, 4.4, 1.1, { n: 16 }).box('hull', 0, 0, z + 0.6, 9.6, 7.4, 2, { in: -0.5 }).box('hull:panel', -0.2, 0, z + 2.5, 10.2, 8.2, 2.2, { ix: 1.8, iy: 1.4 }).box('team', -2.6, 0, z + 4.7, 3.4, 4.4, 0.4); // turret
      pair(3.7, (y, d) => u.box('team', 1.6, y + d * 0.3, z + 1.4, 5, 0.8, 1.9, { ix: 0.5 })); u.cyl('dark', -1.8, 1.7, z + 4.6, 1.35, 0.8, { n: 12 }).cyl('hull', -1.8, 1.7, z + 5.3, 1.1, 0.4, { n: 12 }).box('dark', 2.2, 1.8, z + 4.4, 1.4, 1.4, 1).box('gC', 3, 1.8, z + 4.6, 0.3, 1, 0.6); // hatch and sight
      u.box('dark', 4.4 + x * 0.3, 0, z + 1.2, 2, 3.6, 2.8, { in: 0.3 }).rod('hull', 4.6 + x, 0, z + 2.6, 1.55, 3.6, { n: 12 }).rod('dark', 8 + x, 0, z + 2.6, 1.7, 0.6, { n: 12 }).rod('hull', 8.4 + x, 0, z + 2.6, 1.15, 5.4, { n: 12 }).rod('white', 13.2 + x, 0, z + 2.6, 1.8, 2.8, { n: 12 }).rod('dark', 14.2 + x, 0, z + 2.6, 1.86, 0.5, { n: 12 }).rod('dark', 16 + x, 0, z + 2.6, 1.1, 0.1, { n: 12 }); // the gun
      u.box('dark:grill', -5.6, 0, z + 1, 2, 6.4, 2.6).box('haz', -5.8, 2.2, z + 3.6, 1.4, 1.4, 0.8).aerial(-4, -3, z + 4.4, 5.4).aerial(-4.8, -1.8, z + 4, 3.4); for (const e of [-0.7, 0.7]) u.box('dark', 0.4, -2.4 + e, z + 4.6, 1.2, 0.6, 0.8); u.flash(16.6, 0, z + 2.6, 5);
    } },
    artillery: { r: 9, speed: 15, cycle: 2.2, stride: 1.1, fx: 'lob', reach: 60, make(u, s) {
      u.insect(s, [45, 135, 225, 315], 3.6, 6, 6.4, 10.4, 2, 20).cyl('dark', 0, 0, 4.4, 3.4, 1.4, { n: 12, top: 5 }).cyl('hull:panel', 0, 0, 5.6, 5.2, 1.9, { n: 12 }).cyl('team', 0, 0, 7.4, 5.4, 0.6, { n: 16 }).cyl('dark', 0, 0, 8, 4.4, 0.6, { n: 16 }); for (let i = 0; i < 8; i++) u.box('gA', cos(i * 45) * 5.1, sin(i * 45) * 5.1, 6.2, 0.4, 1, 0.5, { yaw: i * 45 });
    }, top(u, s) {
      const x = -kick(s, 3.5), up = 38, c = cos(up), q = sin(up), p = (d, y = 0) => [1 + (d + x) * c, y, 11.4 + (d + x) * q], f = (d, y, e) => [1 + d * c - e * q, y, 11.4 + d * q + e * c];
      u.box('hull:panel', -1, 0, 8.5, 8.6, 6.4, 3.4, { in: 0.6 }).box('dark:grill', -5.2, 0, 8.9, 1.2, 4.6, 2.6); pair(2.7, (y, d) => u.box('team', -0.4, y, 10.6, 5.6, 1.2, 4, { ix: 1.8 }).cyl('dark', 1, y - 0.8, 12, 1.1, 1.6, { yaw: 90, pitch: 90, n: 12 }).rod('haz', ...f(0, y * 0.72, -1.4), 0.45, 8, { up, n: 8 }).rod('white', ...f(8, y * 0.72, -1.4), 0.25, 3 + x * 0.5, { up, n: 6 })); // cradle and recoil pistons
      u.box('dark', ...p(-4), 4, 3.2, 3.6, { pitch: 90 - up - 90 }).rod('hull', ...p(-1), 1.9, 5.4, { up, n: 12 }).rod('dark', ...p(4), 2.1, 0.7, { up, n: 12 }).rod('hull', ...p(4.6), 1.35, 8.6, { up, n: 12 }).rod('haz', ...p(8), 1.5, 0.8, { up, n: 12 }).rod('white', ...p(12.8), 2, 3.2, { up, n: 12 }).rod('dark', ...p(14), 2.06, 0.5, { up, n: 12 }).rod('dark', ...p(16), 1.3, 0.1, { up, n: 12 }); // barrel
      u.box('dark', -2.2, 0, 13.2, 1.6, 2, 0.8).box('gC', -1.3, 0, 13.3, 0.3, 1.2, 0.5).aerial(-4, 2, 11.8, 4); each([[-3.4, -1.6], [-3.4, 0]], (a, b) => u.cyl('cop', a, b, 11.6, 0.6, 1.8, { n: 8 }).cyl('gA', a, b, 13.4, 0.6, 0.4, { n: 8, top: 0.2 })); u.flash(1 + 17 * c, 0, 11.4 + 17 * q, 5);
    } },
    flakwalker: { r: 7, speed: 18, cycle: 0.4, walks: 1, fx: 'flak', make(u, s) { u.legs(s, 7.6, 3.2, 2.7, { swing: 24, thigh: 'team', plate: 'hull' }); }, top(u, s) {
      const z = 8, up = 42, c = cos(up), q = sin(up);
      u.cyl('dark', 0, 0, z + 0.8, 2.6, 1.2, { n: 12 }).box('hull', -0.4, 0, z + 1.9, 6.6, 6, 1.8, { in: -0.4 }).box('hull:panel', -0.4, 0, z + 3.6, 7.4, 6.8, 2.8, { ix: 1, iy: 0.7 }).box('team', -1.2, 0, z + 6.4, 3.8, 3.8, 0.4).box('dark', 3, 0, z + 2.6, 0.6, 4.2, 1.8, { iy: 0.3 }).box('gA', 3.3, 0, z + 3.1, 0.3, 3.2, 0.7).box('dark:grill', -4, 0, z + 2.6, 0.8, 4.6, 2.6);
      u.cyl('dark', -1.4, 0, z + 6.7, 0.5, 1.6, { n: 8 }).cyl('white', -1.4, 0, z + 8.2, 0.5, 0.7, { pitch: 48, top: 1.7, n: 12 }).ball('gR', -0.7, 0, z + 9, 0.35); // tracking dish
      pair(5.2, (y, d) => {
        u.cyl('dark', -0.4, y * 0.62, z + 4.8, 1, Math.abs(y * 0.2), { yaw: 90, pitch: 90, n: 8 }).box('hull', -0.6, y, z + 3, 3.6, 2.9, 3.8, { in: 0.35 }).box('team', -0.6, y + d * 1.4, z + 3.6, 2.6, 0.4, 2.2).box('dark', -2, y, z + 2.2, 2, 2.2, 1.6).box('haz', -2, y, z + 2.6, 2.1, 2.3, 0.4);
        for (const e of [-0.8, 0.8]) { const x = -kick({ ...s, k: (s.k + (e * d > 0 ? 0.5 : 0)) % 1 }, 1.6), a = (n) => [(n + x) * c, y + e, z + 5.6 + (n + x) * q]; u.rod('dark', ...a(0), 0.85, 3, { up, n: 10 }).rod('white', ...a(3), 0.5, 5.4, { up, n: 8 }).rod('dark', ...a(8), 0.8, 1.6, { up, n: 10 }); } u.flash(9.5 * c, y, z + 5.6 + 9.5 * q, 3);
      });
    } },
    burrower: { live: true, r: 8, speed: 20, cycle: 2.4, smooth: 12, fx: 'spikes', reach: 26, make(u, s) {
      const d = s.firing ? Math.sin(Math.min(1, s.k * 1.25) * Math.PI) * 9 : 0, z = -d, spin = s.k * 360; // sinks into the ground to strike from below
      u.lift = z; pair(4.6, (y, e) => { u.track(y, e, 13, 2.8, 4.2, s.moving ? s.k : 0, 3).box('haz:haz', -0.5, y, 4.5, 9, 3, 0.45); });
      u.box('dark', -1.5, 0, 1.6, 11, 6.4, 2.4).box('rust:panel', -2, 0, 3.6, 11, 6.6, 3.6, { ix: 0.9, iy: 0.9 }).box('team', -3.6, 0, 7.2, 5, 3.4, 0.6, { in: 0.2 }).box('dark:grill', -7.4, 0, 3.4, 0.7, 4.6, 2.8); pair(1.4, (y) => u.cyl('conc', -6, y, 6.4, 0.55, 2.8, { n: 8 }).cyl('dark', -6, y, 9.1, 0.65, 0.4, { n: 8 }));
      u.box('dark', 1.6, 0, 6.6, 1.8, 4, 1.5, { in: 0.3 }).box('gA', 2.5, 0, 7, 0.3, 3, 0.6); pair(2.9, (y) => u.ball('hull', 2.6, y, 5, 0.9).rod('white', 0, y * 1.05, 5.2, 0.35, 3, { n: 6 }));
      u.rod('dark', 3, 0, 5, 3.6, 1.2, { n: 14 }).rod('team', 4.1, 0, 5, 3.9, 0.7, { n: 14 }).rod('hull', 4.8, 0, 5, 3.7, 4, { top: 2.2, n: 12 }).rod('white', 8.8, 0, 5, 2.2, 5, { top: 0.15, n: 12 }); // drill, with three winding rows of teeth
      for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) { const h = i / 8, r = h < 0.45 ? 3.7 - h * 3.3 : 2.2 * (1 - (h - 0.45) / 0.56), a = spin + k * 120 + h * 260; u.box(i % 2 ? 'haz' : 'dark', 5 + h * 8.6, cos(a) * r, 5 + sin(a) * r - 0.35, 1, 0.8, 0.8); } u.lift = 0; u.flash(13, 0, 4);
    } },
    titan: { r: 13, speed: 13, cycle: 0.6, walks: 3, stride: 1.4, fx: 'cannon', make(u, s) { u.legs(s, 12, 4.7, 4.6, { swing: 34, thigh: 'team', plate: 'hull', knee: 'dark' }); }, top(u, s) {
      const z = 12.5;
      u.cyl('dark:rib', 0, 0, z - 0.4, 3.6, 3.4, { n: 12 }).box('dark', 0, 0, z + 2.4, 7.4, 8.6, 2.6, { in: -0.7 }).box('hull', -0.2, 0, z + 4.6, 9, 11.6, 3.6, { in: -0.5 }).box('hull:panel', -0.4, 0, z + 8, 10, 12.6, 3.8, { ix: 1.4, iy: 1.2 }); // belly and chest
      pair(2.6, (y, d) => u.box('team', 4.7, y, z + 5.6, 1, 4.4, 4.6, { in: 0.5 }).box('white', 5.1, y, z + 5.8, 0.5, 3.4, 0.5)); u.cyl('dark', 4.6, 0, z + 7.6, 1.8, 0.9, { pitch: 90, n: 14 }).cyl('gR', 5.4, 0, z + 7.6, 1.25, 0.4, { pitch: 90, n: 12 }); for (const h of [2.8, 3.7]) u.box('dark', 3.6, 0, z + h, 0.7, 5, 0.4); // reactor
      u.box('dark:grill', -6, 0, z + 4, 2.4, 8.4, 6.6, { in: 0.3 }); pair(2.8, (y) => u.cyl('conc', -6.2, y, z + 9.6, 1.2, 4.4, { n: 12, top: 0.95 }).cyl('dark', -6.2, y, z + 13.9, 1.25, 0.6, { n: 12 }).cyl('cop', -7.4, y * 1.2, z + 4.4, 0.6, 5, { n: 8 }));
      u.head(1.6, z + 12.2, 3.6, 'gR').box('team', 1.2, 0, z + 15.3, 2.6, 0.7, 0.9, { ix: 0.6 }).aerial(-1.6, 1.8, z + 11.6, 5).aerial(-1.6, -1.8, z + 11.6, 3.6);
      pair(9, (y, d) => {
        const x = -kick({ ...s, k: (s.k + (d > 0 ? 0.5 : 0)) % 1 }, 2.6); u.ball('dark', 0, y * 0.78, z + 8.6, 2).box('team', -0.4, y, z + 8.4, 7, 5.2, 3.6, { in: 0.9 }).box('white', -0.4, y, z + 7.9, 7.2, 5.4, 0.6).box('hull', -0.4, y, z + 11.9, 3.6, 2.4, 0.6, { in: 0.3 }); for (const e of [-2, 0, 2]) u.box('dark', e - 0.4, y + d * 2.4, z + 8.9, 0.8, 0.5, 1.2); // shoulders
        u.box('dark', 0, y, z + 4.4, 2.8, 2.8, 4).ball('hull', 0.2, y, z + 4, 2.1).box('hull:panel', 3.4 + x, y, z + 1.6, 7.4, 4.2, 4.2, { iy: 0.5, ix: 0.3 }).box('team', 3.2 + x, y, z + 5.7, 4.6, 1.6, 0.5).box('dark:grill', 2.4 + x, y + d * 2, z + 2.4, 3.6, 0.5, 2.2); // forearm cannons
        u.rod('dark', 7 + x, y, z + 3.6, 1.9, 1, { n: 12 }).rod('white', 8 + x, y, z + 3.6, 1.35, 3, { n: 12 }).rod('dark', 10.8 + x, y, z + 3.6, 1.7, 1.6, { n: 12 }).rod('gA', 12.3 + x, y, z + 3.6, 0.8, 0.15, { n: 10 }).flash(13, y, z + 3.6, 4);
      });
    } },
    scout: { r: 7, speed: 40, cycle: 2, alt: 16, rotors: true, under: true, fx: 'scan', make(u, s) {
      u.box('hull', 0, 0, -0.2, 5.4, 4, 1.4, { in: -0.3 }).box('white', 0, 0, 1.1, 6, 4.6, 1.5, { ix: 1, iy: 0.8 }).box('team', -0.6, 0, 2.5, 3, 2.4, 0.5, { in: 0.3 }).box('dark', 2.6, 0, 0.3, 0.7, 2.6, 1).box('gC', 2.95, 0, 0.6, 0.2, 1.9, 0.45).box('dark:grill', -2.9, 0, 0.3, 0.5, 2.6, 1).aerial(-1.6, 0.9, 2.6, 2.2);
      each([[6, 6, 1], [6, -6, -1], [-6, 6, -1], [-6, -6, 1]], (x, y, d) => { const a = Math.atan2(y, x) * 57.2958; u.box('dark', x * 0.58, y * 0.58, 0.8, 7, 0.9, 0.7, { yaw: a }).box('white', x * 0.62, y * 0.62, 1.45, 3.4, 0.5, 0.25, { yaw: a }).cyl('dark', x, y, 0, 1.2, 0.8, { n: 10, top: 1.4 }).cyl(x > 0 ? 'team' : 'hull', x, y, 0.8, 1.4, 1.4, { n: 10, top: 1 }).ball(y > 0 ? 'gG' : 'gR', x * 1.14, y * 1.14, 0.7, 0.4).fan(x, y, 2.6, 4.3, s); });
      pair(2.5, (y) => { u.box('dark', 0, y, -3.4, 5.6, 0.4, 0.4); for (const x of [-1.6, 1.6]) u.box('dark', x, y * 0.92, -3.2, 0.4, 0.4, 3.2); }); u.b.light(...u.at(-3.2, 0, 1.4), 'gR', 0.9);
    }, top(u) { u.cyl('dark', 0, 0, -1.2, 1.2, 1, { n: 10 }); pair(1.6, (y) => u.box('hull', 0, y, -3, 0.9, 0.4, 2.2)); u.ball('hull', 0, 0, -2.4, 1.5).rod('dark', 0.8, 0, -2.5, 1, 0.9, { n: 10 }).rod('gC', 1.7, 0, -2.5, 0.7, 0.15, { n: 10 }).flash(2.4, 0, -2.6); } },
    gunship: { r: 11, speed: 46, cycle: 0.3, alt: 20, smooth: 4, fx: 'shot', make(u, s) {
      const th = (s.moving ? 3.4 : 1.6) + sin(s.k * 360) * 0.4;
      u.box('hull', -1.4, 0, -0.2, 11, 3.8, 1.4, { in: -0.4 }).box('hull:panel', -1.4, 0, 1.1, 11.6, 4.8, 2.6, { ix: 0.6, iy: 0.9 }).cyl('hull', 4.2, 0, 1.6, 2.3, 3.4, { pitch: 90, top: 1.5, n: 10 }).cyl('dark', 7.5, 0, 1.6, 1.5, 2, { pitch: 90, top: 0.4, n: 10 }).rod('dark', 9.4, 0, 1.6, 0.2, 1.8, { n: 6 }); // fuselage and nose
      u.box('dark', 4, 0, 2.9, 3.6, 2.6, 1.1, { ix: 0.9, iy: 0.4 }).box('gC', 4.2, 0, 3.2, 3, 2.1, 1, { ix: 0.9, iy: 0.4 }).box('team', -3.8, 0, 3.7, 5, 1.4, 0.8, { ix: 0.8 });
      u.box('hull:panel', -1.8, 0, 2, 5, 20, 0.9, { ix: 0.5 }).box('dark', -4, 0, 2.3, 0.6, 18, 0.5); pair(6, (y, d) => { u.box('team', -1.8, y, 2.85, 4.6, 2.2, 0.3).box('white', -1.8, y + d * 1.5, 2.85, 4.6, 0.4, 0.3); for (const e of [-0.9, 0.9]) u.box('dark', -1.4, y + e, 1.2, 1.4, 0.4, 0.9).rod('white', -3, y + e, 0.9, 0.5, 3.6, { n: 8 }).rod('gR', 0.6, y + e, 0.9, 0.5, 0.9, { n: 8, top: 0.1 }); }); // wings and missiles
      pair(10, (y) => u.jet(-5, y, 2.4, 1.9, 7.4, th).box('team', -1.4, y, 4, 4, 1, 0.5, { ix: 0.4 })); u.box('hull', -7.8, 0, 1.8, 4.4, 1.6, 1.6, { ix: 0.6 }).box('hull', -9, 0, 2.5, 2.2, 6.4, 0.5); pair(2.8, (y, d) => u.box('team', -9.2, y, 2.9, 2.6, 0.5, 4, { ix: 0.8 }).box('white', -9.6, y, 6, 1.4, 0.55, 0.4)); u.b.light(...u.at(-9.8, 2.8, 7), 'gR', 1).light(...u.at(-9.8, -2.8, 7), 'gR', 1);
    }, top(u, s) { const x = -kick(s, 1.4); u.cyl('dark', -1, 0, 3.7, 2.4, 0.7, { n: 14 }).dome('team', -1, 0, 4.4, 2.1, 2).box('white', -1.4, 0, 5.8, 1.6, 0.6, 0.6).box('dark', 0.9, 0, 4.7, 1, 2.8, 1.2, { in: 0.2 }); pair(1, (y) => u.rod('dark', 1 + x, y, 5.3, 0.55, 1.8, { n: 8 }).rod('white', 2.6 + x, y, 5.3, 0.36, 3.6, { n: 8 }).rod('dark', 5.8 + x, y, 5.3, 0.55, 1.2, { n: 8 })); u.flash(7.6, 0, 5.3); } },
    lifter: { r: 11, speed: 34, cycle: 1.6, alt: 18, rotors: true, fx: 'unload', make(u, s) {
      u.box('dark', 0, 0, -0.9, 12, 5.6, 1).box('hull', 0, 0, 0, 16, 7.4, 2, { in: -0.4 }).box('hull:panel', -0.4, 0, 1.9, 16.8, 8.2, 3.6, { ix: 1.6, iy: 1 }).box('team', -1.6, 0, 5.5, 9, 3.4, 0.6, { in: 0.2 }).box('white', -1.6, 0, 6, 6, 0.8, 0.3); // hull
      u.box('dark', 7.2, 0, 2.3, 1.8, 5.6, 2.6, { ix: 0.8, iy: 0.5 }); pair(1.3, (y) => u.box('gC', 7.7, y, 2.8, 1.4, 2.1, 1.7, { ix: 0.7, iy: 0.2 }).box('gA', 8, y * 1.5, 1, 0.3, 0.8, 0.5)); u.box('haz:haz', -8.3, 0, 0.6, 0.7, 5.6, 4).box('dark', -8.5, 0, 1.3, 0.6, 4.4, 2.8); for (const x of [-4.5, -1.5, 1.5]) pair(3.9, (y) => u.box('gC', x, y, 3.2, 1.2, 0.3, 0.8)); // cockpit, ramp, windows
      each([[5, -9], [5, 9], [-5, -9], [-5, 9]], (x, y) => { u.box('dark', x, y * 0.6, 3.6, 1.6, 5.6, 0.9).box('haz', x, y * 0.6, 4.5, 0.5, 4.6, 0.3).cyl('dark', x, y, 2.2, 1.5, 0.8, { n: 12, top: 2 }).cyl('team', x, y, 3, 2, 2.2, { n: 12, top: 1.6 }).cyl('white', x, y, 3.8, 2.02, 0.4, { n: 12 }).fan(x, y, 5.8, 4.9, s); }); // rotor pods
      pair(3, (y) => { for (const x of [-4, 4]) u.box('dark', x, y, -2.6, 0.5, 0.5, 2).box('dark', x, y, -2.9, 1.8, 1, 0.4); }); u.aerial(3, 0, 5.4, 2.4).flash(0, 0, 0); u.b.light(...u.at(-7, 0, 7), 'gR', 1.1);
    } },
    bomber: { r: 13, speed: 30, cycle: 0.7, alt: 23, smooth: 4, fx: 'bombs', make(u, s) {
      const th = (s.moving ? 3 : 1.5) + sin(s.k * 360) * 0.4;
      u.box('dark', 0, 0, -0.6, 13, 4.4, 1).box('dark:panel', 0, 0, 0.3, 17, 6, 1.7, { ix: -0.4, iy: -0.3 }).box('hull:panel', -0.4, 0, 2, 16.6, 6, 2, { ix: 3, iy: 1.4 }).box('team', -2.4, 0, 3.9, 8, 1.6, 0.7, { ix: 0.8 }).box('dark', 5.2, 0, 2.7, 3.2, 2.8, 1, { ix: 0.9, iy: 0.4 }).box('gR', 5.7, 0, 2.9, 2.6, 2.2, 0.8, { ix: 0.9, iy: 0.4 }).cyl('dark', 8.2, 0, 1.4, 1.2, 2, { pitch: 90, top: 0.3, n: 8 });
      pair(1, (y, d) => {
        const w = { yaw: d * 24 }; u.box('dark:panel', -2.6, d * 8, 0.9, 7.6, 12, 0.9, { ...w, ix: -0.2 }).box('hull:panel', -2.8, d * 8, 1.7, 7, 12, 0.8, { ...w, ix: 1.2 }).box('dark', 0.9 - 0.4, d * 8.2, 1.3, 0.7, 11.6, 0.6, w).box('team', -5.2, d * 12.4, 2.4, 4.6, 1.2, 0.4, w).box('white', -4.6, d * 11, 2.4, 4.8, 0.4, 0.4, w).box('hull', -6.4, d * 14.2, 1.3, 3.2, 0.6, 4, { ix: 0.9 }).box('team', -6.9, d * 14.2, 4, 2, 0.7, 1.2, { ix: 0.4 }); // wings
        u.jet(-7, d * 4.8, 2.6, 1.6, 6, th, 'gA'); for (const q of [6.6, 9]) u.box('dark', -2 - (q - 6.6) * 0.5, d * q, 0.4, 0.8, 0.4, 0.7).rod('conc', -4 - (q - 6.6) * 0.5, d * q, 0, 0.75, 3, { n: 8 }).rod('haz', -1 - (q - 6.6) * 0.5, d * q, 0, 0.75, 0.8, { n: 8, top: 0.2 }); u.b.light(...u.at(-7.4, d * 14.2, 5.6), d > 0 ? 'gG' : 'gR', 1.2);
      }); u.flash(-1, 0, -1);
    } },
    hive: { r: 15, speed: 16, cycle: 1.8, alt: 24, smooth: 4, fx: 'swarm', reach: 34, brood: 'wasp', make(u, s) {
      const th = (s.moving ? 3 : 1.6) + sin(s.k * 360) * 0.4;
      u.cyl('dark', 0, 0, -2.4, 4, 1.6, { n: 6, top: 6.4 }).cyl('gA', 0, 0, -2.7, 2.6, 0.4, { n: 12 }).cyl('hull', 0, 0, -0.8, 8.4, 1.8, { n: 6, top: 10.6 }).cyl('hull:panel', 0, 0, 1, 10.6, 3.2, { n: 6 }).cyl('hull', 0, 0, 4.2, 10.4, 1, { n: 6, top: 8.8 }).cyl('team', 0, 0, 5.1, 8, 0.6, { n: 6 }).cyl('dark', 0, 0, 5.6, 7, 0.5, { n: 6 });
      each([[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [cos(i * 60) * 3.9, sin(i * 60) * 3.9])], (x, y) => u.cyl('haz', x, y, 5.8, 2, 0.8, { n: 6 }).cyl('dark', x, y, 6.3, 1.65, 0.4, { n: 6 }).cyl('gA', x, y, 6.5, 1.2, 0.35, { n: 6 })); // the cells the drones live in
      for (let i = 0; i < 6; i++) { const a = i * 60 + 30; if (i !== 0 && i !== 5) u.box('dark', cos(a) * 10.4, sin(a) * 10.4, 1.6, 0.6, 6, 1.8, { yaw: a }); for (const e of [-1.8, 0, 1.8]) u.box('gA', cos(a) * 10.75 - sin(a) * e, sin(a) * 10.75 + cos(a) * e, 2.1, 0.3, 1, 0.8, { yaw: a }); }
      u.box('hull:panel', 10, 0, 0.6, 7, 5.4, 3.2, { ix: 1.4, iy: 0.9 }).box('dark', 12.6, 0, 1.8, 2, 4, 1.7, { ix: 0.8, iy: 0.4 }); pair(1, (y) => u.box('gC', 13.2, y, 2.1, 1.4, 1.6, 1.1, { ix: 0.7 }).box('white', 12, y * 2.2, 0.9, 4.4, 0.4, 0.4)); // bridge
      pair(9.6, (y, d) => u.box('dark:panel', -4, y, 0.6, 10.6, 3.6, 3.8, { in: 0.6 }).box('team', -3.6, y, 4.4, 6.6, 1.2, 0.4).box('dark:grill', -4, y + d * 1.7, 1.4, 6, 0.4, 1.8).rod('dark', -9.8, y, 2.5, 1.5, 0.8, { n: 12 }).rod('gC', -9.8 - th, y, 2.5, 0.4, th, { top: 1.2, n: 10 }).ball(d > 0 ? 'gG' : 'gR', 1.6, y, 3.2, 0.5)); // side engines
      u.box('hull', -8, 0, 5, 3.4, 3.4, 3.6, { in: 0.5 }).box('dark', -7, 0, 6.8, 1.6, 2.8, 1.1).box('gC', -6.3, 0, 7, 0.3, 2.2, 0.6).box('team', -8, 0, 8.5, 2, 2, 0.4).aerial(-8.6, 1, 8.8, 4).aerial(-8.6, -1, 8.8, 2.6, 'gC').flash(0, 0, 7);
    } },
    // what a Worker Bot carries in its basket
    oreload: { mini: true, top(u) { each([[-4.6, -1.2, 6, 1.3], [-3.6, 0.9, 6.2, 1.5], [-4.8, 1.3, 6.2, 1.1], [-3.6, -0.9, 7, 1.2], [-4.3, 0.2, 7.6, 1.2]], (x, y, z, r) => u.ball('rust', x, y, z, r)); each([[-4.5, 0.5, 8.4, 0.7], [-3.7, -1.4, 7.6, 0.6], [-5.1, -0.4, 7, 0.6], [-4.4, 1.9, 7, 0.6]], (x, y, z, r) => u.ball('gA', x, y, z, r)); } },
    oilload: { mini: true, top(u) { u.cyl('cop', -4.2, 0, 4.8, 1.8, 4.6, { n: 12 }).cyl('dark', -4.2, 0, 6, 1.9, 0.5, { n: 12 }).cyl('dark', -4.2, 0, 8, 1.9, 0.5, { n: 12 }).cyl('gG', -4.2, 0, 9.4, 0.8, 0.3, { n: 8 }); } },
    // the Hive Ship's attack drone: not a unit of its own, only drawn by the swarm action
    wasp: { mini: true, scale: 0.85, top(u, s) {
      u.rod('haz', -1.6, 0, 0, 0.95, 2.4, { n: 8 }).rod('dark', -0.9, 0, 0, 1.02, 0.6, { n: 8 }).ball('hull', 1.3, 0, 0.1, 1.05).box('gR', 2, 0, 0.2, 0.6, 1.3, 0.5).rod('dark', 1.8, 0, -0.7, 0.25, 1.8, { n: 6 }); // striped body, head, stinger gun
      u.rod('dark', -2.3, 0, 0, 0.6, 0.8, { n: 8, top: 0.95 }).rod('gC', -3.2 - s.k * 5, 0, 0, 0.15, 0.9 + s.k * 5, { n: 6, top: 0.5 }); pair(2.1, (y, d) => u.box('team', -0.7, y, 0.5, 1.7, 2.9, 0.4, { yaw: d * 24, ix: 0.3 }).box('white', -1.5, y * 1.6, 0.4, 1.3, 0.4, 0.9)); // engine and swept wings
    } },
  };

  // ---------- being destroyed: the robot bursts into its own parts, which fall and burn out ----------
  function wreck(m, p, alt) {
    const drop = alt ? clamp(p / 0.35) ** 2 * alt : 0, q = alt ? clamp((p - 0.35) / 0.65) : p, t = clamp(q * 1.7), out = 1 - (1 - t) ** 2;
    m.lights = []; m.prims = m.prims.flatMap((a) => (a.R > 3.6 && !a.ell ? P3D.quarter(a) : [a])).map((a, i) => {
      const h = P3D.hash(i, 3, 1), h2 = P3D.hash(i, 7, 2), ang = h * TAU, d = (2 + h2 * 9) * out, z = Math.max(0.4, a.c[2] - drop), rest = Math.min(z, 0.6 + a.R * 0.22);
      const glow = a.mat[0] === 'g' && a.mat[1] < 'a', mat = t > 0.05 && (glow || (a.mat !== 'team' && h > 0.45) || (t > 0.7 && h2 > 0.4)) ? 'dark' : a.mat;
      return P3D.shift(a, Math.cos(ang) * d, Math.sin(ang) * d, z + (rest - z) * t + Math.sin(t * Math.PI) * h2 * 9 - a.c[2], mat);
    }); return m;
  }

  // ---------- sprites ----------
  const FR = { idle: 8, move: 8, attack: 10, both: 10, die: 16 }, LOOP = { idle: 2, move: 0.55, die: 1.5 }, cache = new Map(); let held = 0;
  const dirOf = (a) => Math.round((((a % 360) + 360) % 360) / 360 * DIRS) % DIRS;
  const frames = (d, st) => (d.rotors && st !== 'die' ? 1 : d.smooth && st === 'move' ? d.smooth : d.walks && !d.stride && st === 'move' ? 12 : d.stride && (st === 'move' || st === 'both') ? 20 : FR[st]); // slow walkers need more frames to stay smooth
  const loop = (d, st) => (st === 'attack' || st === 'both' ? d.cycle : st === 'move' && d.stride ? d.stride : LOOP[st]);
  function paint(id, part, st, dir, f, color, aim) { // one sprite; u: where its shots, rotors and lights are
    const d = M[id], u = new Rig(dir / DIRS * 360, d.alt || 0, d.scale), s = { k: st === 'die' ? 0 : f / frames(d, st), moving: st === 'move' || st === 'both', firing: st === 'attack' || st === 'both', dead: st === 'die' };
    if (st === 'die') { d.make(u, s); if (d.top) { const w = new Rig(aim / DIRS * 360, d.alt || 0, d.scale); d.top(w, s); u.b.prims.push(...w.b.prims); } wreck(u.b, f / FR.die, d.alt); } else d[part](u, s);
    const v = P3D.render(u.b, color, part === 'make' ? { air: !!d.alt } : { shadow: false }); v.u = { flashes: u.flashes, rotors: u.rotors, lights: u.b.lights }; return v;
  }
  function layer(id, part, st, dir, f, color, aim = 0) {
    const key = [id, part, st, dir, f, color, aim].join(), v = cache.get(key); if (v) return v;
    const job = { kind: 'unit', args: [id, part, st, dir, f, color, aim], done: (q) => keep(key, job.args, q), fail: () => waiting.delete(key) };
    if (typeof POOL !== 'undefined' && POOL.live && POOL.on) { const near = standIn(id, part, st, dir, color, aim); if (near) { if (!waiting.has(key)) { waiting.add(key); POOL.ask(job); } return near; } }
    return keep(key, job.args, paint(...job.args));
  }
  function keep(key, [id, part, st, dir, , color, aim], v) {
    waiting.delete(key); if (cache.has(key)) return cache.get(key);
    if (held > 80e6) for (const [q, o] of cache) { cache.delete(q); held -= o.w * o.h; if (held < 65e6) break; } // forget the oldest (4 bytes a pixel, so at most about 320 MB)
    cache.set(key, v); held += v.w * v.h; const n = [id, part, color].join(); if (st === 'die') { recent.set([n, dir, aim].join(), v); return v; }
    if (!recent.has(n)) recent.set(n, []); recent.get(n)[dir] = v; return v;
  }
  // While a sprite is being drawn in the background, a robot borrows the closest direction it has.
  const recent = new Map(), queued = new Set(), waiting = new Set();
  function standIn(id, part, st, dir, color, aim) { const n = [id, part, color].join(); if (st === 'die') { const v = recent.get([n, dir, aim].join()); if (v) return v; } const l = recent.get(n); if (l) for (let i = 0; i <= DIRS / 2; i++) { const v = l[(dir + i) % DIRS] || l[(dir - i + DIRS) % DIRS]; if (v) return v; } return null; }
  function prepare(id, color) { if (M[id].plant) return M[id].ready(color); // have the walking sprites drawn ahead, every fourth direction first
    const n = id + color; if (queued.has(n) || typeof POOL === 'undefined' || !POOL.on) return; queued.add(n); if (M[id].brood) prepare(M[id].brood, color);
    const ahead = (...args) => { const key = [...args, 0].join(); POOL.ask({ kind: 'unit', args: [...args, 0], done: (q) => keep(key, [...args, 0], q), fail() {}, skip: () => cache.has(key) || waiting.has(key) }, true); };
    for (const step of [4, 1]) for (let i = 0; i < DIRS; i += step) { if (M[id].top) ahead(id, 'top', 'idle', i, 0, color); if (M[id].make) for (let f = 0; f < frames(M[id], 'move'); f++) ahead(id, 'make', 'move', i, f, color); }
  }
  const dot = (g, x, y, c, w = 1, h = w) => { g.fillStyle = c; g.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h); };

  // s: { id, moving, firing, dead, face, aim, t, pace }. pace: how fast the legs go (1 = the lab's speed). face: where the body points; aim: where the top points (degrees).
  // In a real fight: since = seconds since it last fired (instead of firing over and over), to = [x, y] what it fired at, flight = seconds a shot takes, load = 'ore' or 'oil' in a worker's basket, bare = a hidden robot showing itself.
  // t: seconds (since destruction, if dead). (x, y) is the robot's spot on the ground.
  function draw(g, s, color, x, y) {
    if (M[s.id].plant) return M[s.id].paint(g, s, color, x, y);
    const d = M[s.id], fine = P3D.FINE, t = s.t || 0, face = dirOf(s.face || 0), aim = d.top ? dirOf(s.aim ?? s.face ?? 0) : face; x = Math.round(x * fine) / fine; y = Math.round(y * fine) / fine;
    const stamp = (v, up) => g.drawImage(v.cv, x - v.ox, y - v.oy + up, v.w / fine, v.h / fine);
    if (s.dead) {
      const k = clamp(t / LOOP.die); g.save(); g.globalAlpha = clamp((4 - t) / 1.2); const v = layer(s.id, 'make', 'die', face, Math.min(15, Math.floor(k * 16)), color, aim); stamp(v, 0);
      boom(g, x, y - (d.alt ? d.alt * 1.2 * (1 - clamp(k / 0.35) ** 2) : 4), t - (d.alt ? 0.5 : 0), d.r); g.restore(); return;
    }
    const legs = d.top ? (s.moving ? 'move' : 'idle') : s.firing ? (s.moving ? 'both' : 'attack') : s.moving ? 'move' : 'idle', arms = s.firing ? 'attack' : 'idle';
    const at = (st) => { const L = loop(d, st) / (st === 'move' && !d.stride ? s.pace || 1 : 1), k = s.since != null && (st === 'attack' || st === 'both') ? Math.min(0.999, s.since / L) : (t / L) % 1; return [Math.floor(k * frames(d, st)), k]; }, [f0, k] = at(legs), f = legs === 'idle' && !d.live ? 0 : f0, hover = d.alt ? Math.round(sin(t * 137)) : 0, step = d.walks && s.moving ? -Math.round(Math.abs(cos(k * 360)) * d.walks) : 0;
    const P = (q) => { const [a, b] = P3D.project(q[0], q[1], q[2]); return [x + a, y + b + hover]; }, body = layer(s.id, 'make', legs, face, f, color), top = d.top && layer(s.id, 'top', arms, aim, s.firing ? at(arms)[0] : 0, color), src = top || body;
    const put = (v, up) => { const faint = d.cloak && !s.firing && !s.bare; if (faint) { g.save(); g.globalAlpha = 0.45 + 0.12 * sin(t * 200); } stamp(v, hover + up); if (faint) g.restore(); };
    const act = s.firing && ACTIONS[d.fx], a = s.aim ?? s.face ?? 0, since = s.since ?? t % d.cycle, info = { flight: s.flight || 0.12, since, k: since / d.cycle, t, x, y, d, color, dir: P3D.project(cos(top ? aim / DIRS * 360 : a), sin(top ? aim / DIRS * 360 : a), 0) };
    if (act && act.below) act.draw(g, P(src.u.flashes[0]), info);
    const load = s.load && layer(s.load + 'load', 'top', 'idle', aim, 0, color), near = P3D.project(cos(aim / DIRS * 360), sin(aim / DIRS * 360), 0)[1] < 0; // near: its back is towards us
    if (top && d.under) put(top, 0); put(body, 0); if (load && !near) put(load, step); if (top && !d.under) put(top, step); if (load && near) put(load, step);
    body.u.rotors.forEach((r, i) => { // a faint disc, then a crossed pair of blades with a blurred copy just behind. Neighbours turn opposite ways
      const [q, b] = P(r), way = i % 2 ? -1 : 1, spin = way * t * 540 + i * 25; g.fillStyle = 'rgba(220,235,245,0.16)'; for (let j = -2; j <= 2; j += 0.5) { const hw = Math.round(r[3] * 1.35 * Math.sqrt(1 - (j / 2.6) ** 2) * 2) / 2; g.fillRect(Math.round(q * 2) / 2 - hw, Math.round(b * 2) / 2 + j, hw * 2, 0.5); }
      for (const [behind, c, w] of [[0, '#0a0b14', 1.5], [16, 'rgba(219,225,221,0.4)', 0.5], [0, '#eef3ee', 0.5]]) for (const e of [0, 90]) { const a = spin - way * behind + e, [u, v] = P3D.project(cos(a) * r[3] * 0.92, sin(a) * r[3] * 0.92, 0), n = Math.ceil(Math.hypot(u, v) * 2); for (let k = -n; k <= n; k++) dot(g, q + u * k / n - (w > 1 ? 0.5 : 0), b + v * k / n - (w > 1 ? 0.5 : 0), c, w, w > 1 ? 1.5 : 1); }
      dot(g, q - 0.5, b - 0.5, '#4e5863', 1.5);
    });
    for (const l of body.u.lights) if ((t / l.every) % 1 < 0.4) dot(g, ...P([l.x, l.y, l.z]), '#ff4a3c', 2);
    if (act && !act.below) src.u.flashes.forEach((q, i) => { const n = src.u.flashes.length, s2 = (since + i * d.cycle / n) % d.cycle, [px, py] = P(q), way = s.to && [s.to[0] - px, s.to[1] - py - step], far = way ? Math.max(1, Math.hypot(...way)) : 0; act.draw(g, [px, py + step], { ...info, ...(way && { to: s.to, far, dir: [way[0] / far, way[1] / far] }), since: s2, k: s2 / d.cycle, size: q[3], i }); });
  }

  // ---------- what each action looks like. p: where it leaves the robot; o: { since, k, t, dir (screen direction of 1 unit), size, d; in a real fight also to, far (pixels to it), flight } ----------
  const rnd = P3D.hash, line = (g, [x, y], [a, b], n, f) => { for (let i = 0; i <= n; i++) f(x + (a - x) * i / n, y + (b - y) * i / n, i); };
  function muzzle(g, [a, b], n) { dot(g, a - n, b - n / 2, '#ff8a2a', n * 2 + 1, n + 1); dot(g, a - n / 2, b - n, '#ffb43c', n + 1, n * 2 + 1); dot(g, a - n / 2, b - n / 2, '#fff6c0', n + 1); }
  function puffs(g, [a, b], since, len, n, spread, up) { const q = since / len; if (q > 0.03 && q < 1) for (let i = 0; i < n; i++) dot(g, a + (rnd(i, 2, 1) - 0.5) * spread * (0.4 + q), b + (rnd(i, 4, 1) - 0.5) * spread * 0.6 - q * up, `rgba(165,160,160,${0.5 * (1 - q)})`, 2); }
  const bolt = (g, [a, b], o, c, w) => { if (o.to) { const F = Math.min(0.16, o.flight + 0.04), k = o.since / F; if (k < 1) for (let i = 0; i < 6; i++) { const q = Math.max(3, o.far * k - i * 1.3); dot(g, a + o.dir[0] * q, b + o.dir[1] * q, i ? c : '#fff6c0', w); } else if (o.since < F + 0.09) hit(g, o, w); return; } if (o.since < 0.16) for (let i = 0; i < 5; i++) { const q = 5 + o.since * 150 + i * 1.3; dot(g, a + o.dir[0] * q, b + o.dir[1] * q, i > 2 ? '#fff6c0' : c, w); } };
  const hit = (g, o, n) => { muzzle(g, o.to, n); for (let i = 0; i < 4; i++) dot(g, o.to[0] + (rnd(i, Math.floor(o.t * 30), 1) - 0.5) * n * 8, o.to[1] + (rnd(i, Math.floor(o.t * 30), 2) - 0.7) * n * 6, '#ffb43c', 0.5 * n); };
  const link = (g, p, o, c, hot, jag) => { const e = o.to || [p[0] + o.dir[0] * 17, p[1] + o.dir[1] * 17 + 3]; line(g, p, e, 22, (x, y, i) => dot(g, x, y + (rnd(i, Math.floor(o.t * 14), 1) - 0.5) * jag, i % 3 ? c : hot)); return e; };
  const curl = (g, [a, b], [x, y], n, f) => { for (let i = 0; i <= n; i++) { const q = i / n; f(a + (x - a) * q, b + (y - b) * q, q, i); } };
  const ACTIONS = {
    // ---------- the Overgrowth's ----------
    scratch: { draw(g, p, o) { const q = (o.since - 0.05) / 0.2; if (q < 0 || q > 1) return; for (const e of [-3, 0, 3]) for (let i = 0; i < 9; i++) dot(g, o.to[0] + e + 4 - i, o.to[1] - 4 + i + Math.abs(e) * 0.3, `rgba(255,250,225,${(1 - q) * (1 - Math.abs(i - 4.5) / 6)})`, 1); } },
    bite: { draw(g, p, o) { const q = (o.since - 0.06) / 0.24; if (q < 0 || q > 1) return; for (const e of [-1, 1]) for (let i = -5; i <= 5; i++) { const w = 7 * (1 - Math.min(1, q * 2)) + 1; dot(g, o.to[0] + i * 1.3, o.to[1] + e * (w + Math.abs(i) * -0.5 + 1), `rgba(251,246,220,${1 - q})`, 1, i % 2 ? 2.5 : 1.5); } for (let i = 0; i < 6; i++) dot(g, o.to[0] + (rnd(i, 1, 2) - 0.5) * 16 * q, o.to[1] + (rnd(i, 2, 2) - 0.5) * 10 * q + q * q * 6, `rgba(255,180,60,${1 - q})`, 1); } },
    ram: { draw(g, p, o) { const q = (o.since - 0.1) / 0.3; if (q < 0 || q > 1) return; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, R = 3 + q * 13; dot(g, o.to[0] + Math.cos(a) * R, o.to[1] + Math.sin(a) * R * 0.6, i % 3 ? `rgba(206,180,138,${1 - q})` : `rgba(255,250,225,${1 - q})`, i % 2 ? 1 : 2); } } },
    lash: { draw(g, p, o) { const out = Math.min(1, o.since / 0.09), back = clamp((o.since - 0.16) / 0.28), k = out * (1 - back); if (k <= 0.02) return; const e = [p[0] + (o.to[0] - p[0]) * k, p[1] + (o.to[1] - p[1]) * k], n = Math.ceil(o.far * k * 1.4) + 4, w = Math.sin(o.since * 30) * 5 * (0.4 + back); curl(g, p, e, n, (x, y, q, i) => { const s = Math.sin(q * Math.PI) * (w - 5 * (1 - out)), r = 2.5 - q * 1.5, X = x - o.dir[1] * s, Y = y + o.dir[0] * s - Math.sin(q * Math.PI) * 5; dot(g, X - r / 2 - 0.5, Y - r / 2 - 0.5, '#141f16', r + 1); dot(g, X - r / 2, Y - r / 2, i % 7 === 3 ? '#eed0a0' : i % 2 ? '#547536' : '#779648', r); }); if (o.since > 0.08 && o.since < 0.2) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, R = 2 + (o.since - 0.08) * 60; dot(g, o.to[0] + Math.cos(a) * R, o.to[1] + Math.sin(a) * R * 0.7, '#fffae1', 1); } } }, // a vine there and back
    darts: { draw(g, p, o) { const F = Math.max(0.12, o.flight); for (let i = 0; i < 5; i++) { const q = (o.since - i * 0.035) / F; if (q < 0 || q > 1) continue; const s = (i - 2) * 2.4 * Math.sin(q * Math.PI), x = p[0] + (o.to[0] - p[0]) * q - o.dir[1] * s, y = p[1] + (o.to[1] - p[1]) * q + o.dir[0] * s; for (let j = 0; j < 4; j++) dot(g, x - o.dir[0] * j, y - o.dir[1] * j, ['#fffae1', '#eed0a0', '#b84078', '#84285c'][j], j ? 1 : 1.5); } if (o.since < 0.12) puffs(g, p, o.since + 0.05, 0.2, 5, 5, 2); } }, // thorns with petals for flights
    pollen: { draw(g, p, o) { const q0 = clamp(o.since / 0.9); for (let i = 0; i < 26; i++) { const q = (q0 * 1.3 - rnd(i, 1, 5) * 0.35) / 0.75; if (q < 0 || q > 1) continue; const s = (rnd(i, 2, 5) - 0.5) * 16 * Math.sin(q * Math.PI); dot(g, p[0] + (o.to[0] - p[0]) * q - o.dir[1] * s, p[1] + (o.to[1] - p[1]) * q + o.dir[0] * s - Math.sin(q * Math.PI) * 6, i % 3 ? `rgba(255,214,140,${1 - q * 0.6})` : `rgba(116,240,90,${1 - q * 0.6})`, i % 4 ? 1 : 1.5); } for (let i = 0; i < 4; i++) { const q = clamp((o.since - 0.35 - i * 0.12) / 0.5); if (q > 0 && q < 1) { const x = o.to[0] + (rnd(i, 1, 1) - 0.5) * 12, y = o.to[1] - q * 9; dot(g, x - 1, y, '#74f05a', 3, 1); dot(g, x, y - 1, '#74f05a', 1, 3); } } } },
    pod: { draw(g, p, o) { const q = o.since / Math.max(0.4, o.flight), big = o.size > 12 ? 1 : 0.8; if (q < 1) { const h = 14 + o.far * 0.3, at = (k) => [p[0] + (o.to[0] - p[0]) * k, p[1] + (o.to[1] - p[1]) * k - Math.sin(k * Math.PI) * h], [x, y] = at(q), r = 3 * big; for (let i = 1; i < 6; i++) { const [a, b] = at(Math.max(0, q - i * 0.03)); dot(g, a, b, `rgba(156,194,82,${0.6 - i * 0.1})`, 1.5); } const w = o.since * 14; for (let i = 0; i < 6; i++) { const a = w + i / 6 * TAU; dot(g, x + Math.cos(a) * (r + 1.5) - 0.5, y + Math.sin(a) * (r + 1.5) - 0.5, '#eed0a0', 1); } dot(g, x - r - 0.5, y - r + 0.5, '#1a1312', r * 2 + 1, r * 2 - 1); dot(g, x - r + 0.5, y - r - 0.5, '#1a1312', r * 2 - 1, r * 2 + 1); dot(g, x - r + 0.5, y - r + 0.5, '#80503c', r * 2 - 1); dot(g, x - r + 1, y - r + 1, '#d4a872', r); } else if (q < 1.7) { const k = (q - 1) / 0.7; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, R = o.d.r * (0.4 + k * 1.2); dot(g, o.to[0] + Math.cos(a) * R, o.to[1] + Math.sin(a) * R * 0.55 - Math.sin(k * Math.PI) * 7, i % 2 ? `rgba(156,194,82,${1 - k})` : `rgba(238,208,160,${1 - k})`, 1.5); } } } },
    seedrain: { below: true, draw(g, [a, b], o) { for (let i = 0; i < 3; i++) { const q = o.since / 0.42 - i * 0.12, x = o.to[0] + (i - 1) * 7, top = o.y - o.d.alt * 1.2 + 6; if (q > 0 && q < 1) { const y = top + (o.y + (i % 2) * 3 - top) * q * q; dot(g, x - 1.5, y - 2, '#1a1312', 4, 5); dot(g, x - 1, y - 1.5, '#ae7a50', 3, 4); dot(g, x - 1, y - 1.5, '#eed0a0', 1, 2); } } } },
    look: { draw() {} },
    shot: { draw(g, p, o) { if (o.since < 0.09) muzzle(g, p, 2); bolt(g, p, o, '#ffb43c', 1); } },
    cannon: { draw(g, p, o) { if (o.since < 0.1) muzzle(g, p, o.size > 4 ? 4 : 3); bolt(g, p, o, '#ffb43c', 2); puffs(g, p, o.since, 0.9, 7, 8, 9); } },
    beam: { draw(g, p, o) { if (o.since < 0.2) line(g, p, o.to || [p[0] + o.dir[0] * 30, p[1] + o.dir[1] * 30], o.to ? Math.ceil(o.far * 1.5) : 42, (x, y, i) => dot(g, x, y, i % 4 ? '#4fdcff' : '#ffffff', o.since < 0.08 ? 2 : 1)); } },
    sparks: { draw(g, [a, b], o) { for (let i = 0; i < 7; i++) { const w = o.t * 3 + i / 7, q = w % 1, h = rnd(Math.floor(w), i, 1); dot(g, a + (h - 0.4) * 14 * q, b - 5 * q + 12 * q * q, i % 2 ? '#fff6c0' : '#ffb43c'); } dot(g, a - 1, b - 1, '#ffffff', 2); } },
    punch: { draw(g, [a, b], o) { if (o.since > 0.12 && o.since < 0.3) { const q = 4 + o.since * 8; for (let i = 0; i < 9; i++) { const r = i / 9 * TAU + o.t; dot(g, a + o.dir[0] * 3 + Math.cos(r) * q, b + o.dir[1] * 3 + Math.sin(r) * q * 0.7, i % 2 ? '#d8ffff' : '#4fdcff', 1 + (i % 2)); } } } },
    heal: { draw(g, p, o) { const e = link(g, p, o, '#74f05a', '#e4ffc0', 1.5); for (let i = 0; i < 4; i++) { const q = (o.t + i / 4) % 1, x = e[0] + (rnd(i, 1, 1) - 0.5) * 10, y = e[1] - q * 9; dot(g, x - 1, y, '#74f05a', 3, 1); dot(g, x, y - 1, '#74f05a', 1, 3); } } },
    hack: { draw(g, p, o) { const e = link(g, p, o, '#b478ff', '#f0dcff', 5); for (let i = 0; i < 10; i++) { const r = i / 10 * TAU + o.t * 3; if (rnd(i, Math.floor(o.t * 8), 2) > 0.3) dot(g, e[0] + Math.cos(r) * 6, e[1] + Math.sin(r) * 3.5, i % 2 ? '#b478ff' : '#74f05a', 1, 2); } } },
    rocket: { draw(g, p, o) { if (o.since < 0.1) muzzle(g, p, 2); const L = o.to ? o.flight : 0.55; if (o.to && o.since >= L && o.since < L + 0.15) hit(g, o, 3); if (o.since < L) { const q = 3 + (o.since / L) ** 1.4 * (o.to ? o.far - 3 : 34); for (let i = 0; i < 9; i++) if (q - i * 2 > 2) dot(g, p[0] + o.dir[0] * (q - i * 2), p[1] + o.dir[1] * (q - i * 2) + (rnd(i, 1, 1) - 0.5) * i * 0.4, i < 1 ? '#ffffff' : i < 3 ? '#ff8a2a' : `rgba(170,165,165,${0.6 - i * 0.06})`, 2); } } },
    lob: { draw(g, p, o) { if (o.since < 0.12) muzzle(g, p, 4); puffs(g, p, o.since, 1, 8, 9, 10); const q = o.since / 0.9, R = o.d.reach / 1.6; if (o.to) { if (q < 1) { const x = p[0] + (o.to[0] - p[0]) * q, y = p[1] + (o.to[1] - p[1]) * q - Math.sin(q * Math.PI) * (14 + o.far * 0.3); for (let i = 0; i < 3; i++) dot(g, x - 1 - o.dir[0] * i * 2, y - 1 + i, i ? 'rgba(170,165,165,0.5)' : '#ffb43c', 2); dot(g, x - 0.5, y - 0.5, '#fff6c0'); } else if (q < 1.25) { muzzle(g, o.to, 7 - Math.floor((q - 1) * 16)); } else puffs(g, o.to, o.since - 1.1, 0.9, 12, 26, 9); return; } if (q < 1) { const x = p[0] + o.dir[0] * R * q, y = p[1] + (o.dir[1] * R + 14) * q - Math.sin(q * Math.PI) * 16; dot(g, x, y, '#ffb43c', 2); dot(g, x, y, '#fff6c0'); } else if (q < 1.35) muzzle(g, [p[0] + o.dir[0] * R, p[1] + o.dir[1] * R + 14], 4 - Math.floor((q - 1) * 9)); } },
    flak: { draw(g, p, o) { if (o.since < 0.08) muzzle(g, p, 2); if (o.to) { bolt(g, p, o, '#ffb43c', 1); for (let i = 0; i < 3; i++) { const w = o.t * 2.2 + i / 3 + o.i / 6, q = w % 1, h = Math.floor(w), e = [o.to[0] + (rnd(h, i, 1) - 0.5) * 30, o.to[1] + (rnd(h, i, 2) - 0.5) * 20]; if (q < 0.12) muzzle(g, e, 2); else if (q < 0.7) puffs(g, e, q, 0.7, 4, 5, 1); } return; } for (let i = 0; i < 3; i++) { const w = o.t * 2.2 + i / 3 + o.i / 6, q = w % 1, h = Math.floor(w), x = p[0] + o.dir[0] * (12 + rnd(h, i, 1) * 9), y = p[1] + o.dir[1] * 12 - 9 - rnd(h, i, 2) * 10; if (q < 0.12) muzzle(g, [x, y], 2); else if (q < 0.7) puffs(g, [x, y], q, 0.7, 4, 5, 1); } } },
    scan: { below: true, draw(g, [a, b], o) { // sweeps a patch of ground
      const cx = o.x + o.dir[0] * 13, cy = o.y + o.dir[1] * 13, R = 11; for (let j = -R / 2; j <= R / 2; j++) { const hw = R * Math.sqrt(Math.max(0, 1 - (j / (R / 2 + 0.3)) ** 2)), hot = Math.abs(((o.t * 9) % (R + 3)) - R / 2 - j) < 1; dot(g, cx - hw, cy + j, hot ? 'rgba(190,255,255,0.6)' : 'rgba(79,220,255,0.17)', Math.round(hw * 2), 1); }
      for (const e of [-1, 1]) line(g, [a, b], [cx + e * R, cy], 12, (x, y) => dot(g, x, y, 'rgba(79,220,255,0.45)')); } },
    unload: { below: true, draw(g, [a, b], o) { // lowers a crate on a tractor beam
      for (let y = Math.round(b); y < o.y + 3; y++) { const hw = 4 + (y - b) * 0.16; dot(g, a - hw, y, (y + Math.floor(o.t * 20)) % 4 ? 'rgba(79,220,255,0.18)' : 'rgba(190,255,255,0.4)', Math.round(hw * 2), 1); } const y = b + (o.y - b) * Math.min(1, o.k * 1.4); dot(g, a - 3, y - 5, '#0a0b14', 7, 7); dot(g, a - 2, y - 4, '#c18450', 5, 5); dot(g, a - 2, y - 2, '#5a3029', 5, 1); } },
    bombs: { below: true, draw(g, [a, b], o) { for (let i = 0; i < 2; i++) { const q = (o.k + i / 2) % 1, x = a + (i ? 3 : -3), y = b + (o.y - b) * Math.min(1, (q / 0.6) ** 2); if (q < 0.6) { dot(g, x - 1, y - 2, '#0a0b14', 3, 5); dot(g, x, y - 1, '#adb8bb', 1, 3); } else if (q < 0.75) muzzle(g, [x, o.y], 4); else puffs(g, [x, o.y], q - 0.72, 0.28, 8, 12, 8); } } },
    spikes: { draw(g, p, o) { const R = o.to ? Math.max(4, Math.hypot(o.to[0] - o.x, o.to[1] - o.y) - 6) : o.d.reach / 1.4; if (o.k > 0.12 && o.k < 0.8) for (let i = 0; i < 8; i++) dot(g, o.x + (rnd(i, Math.floor(o.t * 10), 1) - 0.5) * 22, o.y + (rnd(i, Math.floor(o.t * 10), 2) - 0.5) * 11, i % 2 ? '#86704f' : '#554332', 2);
      for (let i = 0; i < 4; i++) { const h = Math.round(Math.sin(clamp((o.k - 0.3 - i * 0.06) / 0.3) * Math.PI) * 9), x = Math.round(o.x + o.dir[0] * (9 + i * R / 4)), y = Math.round(o.y + o.dir[1] * (9 + i * R / 4)); for (let j = 0; j < h; j++) { const w = Math.max(1, Math.round((h - j) / 3)); dot(g, x - w, y - j, '#10131d', w * 2 + 1, 1); dot(g, x - w + 1, y - j, '#dfae74', Math.max(1, w), 1); } } } },
    swarm: { draw(g, p, o) { // each drone leaves its cell, dives at the target shooting, peels away and comes home
      const N = 7, T = 3.4, R = o.to ? o.far + 5 : o.d.reach, way = (i, q) => { const r = q * TAU, a = (1 - Math.cos(r)) / 2 * R * (0.85 + rnd(i, 3, 1) * 0.3), side = Math.sin(r) * (9 + rnd(i, 1, 1) * 8) + // all loop the same way, so they never meet head-on
        Math.sin(r * 2 + i) * 2 * Math.sin(r / 2); return [p[0] + o.dir[0] * a - o.dir[1] * side, p[1] + o.dir[1] * a + o.dir[0] * side * 0.55 - Math.sin(r / 2) * 3 + Math.sin(o.t * 5 + i * 2) * 0.7]; };
      const all = Array.from({ length: N }, (_, i) => { const q = (o.t / T + i / N) % 1, [x, y] = way(i, q), [a, b] = way(i, q + 0.015); return { i, q, x, y, dx: a - x, dy: b - y }; }).filter((w) => w.q > 0.03 && w.q < 0.97).sort((a, b) => a.y - b.y);
      for (const w of all) dot(g, w.x - 2, w.y + o.d.alt * 1.2, 'rgba(10,11,20,0.4)', 4, 1.5);
      for (const w of all) {
        const l = Math.hypot(w.dx, w.dy) || 1, ux = w.dx / l, uy = w.dy / l; for (let k = 1; k < 8; k++) { const [a, b] = way(w.i, w.q - 0.02 - k * 0.007); dot(g, a, b, `rgba(79,220,255,${0.7 - k * 0.09})`, k < 5 ? 1 : 0.5); }
        const v = layer('wasp', 'top', 'idle', dirOf(BLD.aimAt(ux, uy)), Math.floor(o.t * 16 + w.i) % 2, o.color), X = Math.round(w.x * 2) / 2, Y = Math.round(w.y * 2) / 2; g.drawImage(v.cv, X - v.ox, Y - v.oy, v.w / P3D.FINE, v.h / P3D.FINE);
        const s = (o.t * 5 + w.i * 0.37) % 1; if (w.q > 0.2 && w.q < 0.44) { if (s < 0.25) dot(g, w.x + ux * 4 - 0.5, w.y + uy * 4 - 0.5, '#fff6c0', 1.5); for (const e of [-1, 1]) for (let k = 0; k < 3; k++) { const d = 5 + s * 12 + k * 0.8; dot(g, w.x + ux * d - uy * e, w.y + uy * d + ux * e * 0.6, k ? '#fff6c0' : '#ffb43c', 0.5); } if (s > 0.8) dot(g, w.x + ux * 17 - 1, w.y + uy * 17 - 1, '#ffb43c', 2); }
      }
    } },
  };
  function boom(g, x, y, t, r) {
    if (t < 0) { for (let i = 0; i < 5; i++) dot(g, x + (P3D.hash(i, Math.floor(t * 20), 1) - 0.5) * 8, y - i * 3, i % 2 ? '#ff8a2a' : 'rgba(90,85,90,0.8)', 2); return; } // on fire, falling
    if (t < 0.4) for (let i = 0; i < 26; i++) { const a = P3D.hash(i, 1, 1) * TAU, q = P3D.hash(i, 2, 1) * (t / 0.4) * r * 2.2, w = Math.max(1, Math.round(r * 0.55 * (1 - t / 0.4))); dot(g, x + Math.cos(a) * q - w / 2, y + Math.sin(a) * q * 0.6 - w / 2 - t * 8, ['#ffffff', '#fff0a8', '#ffb43c', '#ff6a2a'][Math.min(3, Math.floor(t * 9 + P3D.hash(i, 3, 1) * 1.4))], w); }
    if (t > 0.15 && t < 2.6) for (let i = 0; i < 9; i++) { const q = clamp((t - 0.15 - i * 0.12) / 1.3); if (q > 0 && q < 1) dot(g, x + (P3D.hash(i, 5, 1) - 0.5) * r * 1.6 + q * 5, y - q * 20, `rgba(60,56,62,${0.6 * (1 - q)})`, 3); }
  }
  // a shot from something that isn't a robot (a building's gun): p and to are places on screen, since and flight are seconds
  function fire(g, fx, p, to, since, flight, size = 3) { const dx = to[0] - p[0], dy = to[1] - p[1], far = Math.max(1, Math.hypot(dx, dy)); ACTIONS[fx].draw(g, p, { to, far, dir: [dx / far, dy / far], since, k: Math.min(0.99, since), t: since, i: 0, size, flight, d: { reach: 60, r: 9, cycle: 1 }, x: p[0], y: p[1] }); }
  function drone(g, dx, dy, t, color, x, y) { // one of the Hive Ship's drones, flying towards (dx, dy)
    const v = layer('wasp', 'top', 'idle', dirOf(BLD.aimAt(dx, dy)), Math.floor(t * 16) % 2, color); g.drawImage(v.cv, x - v.ox, y - v.oy, v.w / P3D.FINE, v.h / P3D.FINE);
  }
  // the whole robot as shapes, body and top facing the same way, for others to change (the Rusted in creatures-more.js). k: 0-1 through its loop
  function model(id, st, deg, k) { const d = M[id], s = { k, moving: st === 'move', firing: st === 'attack', dead: false }, u = new Rig(deg, d.alt || 0, d.scale); if (d.make) d.make(u, s); if (d.top) d.top(u, s); return u.b; }
  return { adopt(id, d) { M[id] = d; }, actions: ACTIONS, model, boom, fire, drone, get ids() { return Object.keys(M).filter((k) => !M[k].mini); }, def: M, draw, paint, prepare, cached: () => cache.size, get held() { return held; } }; // held: pixels in memory
})();
