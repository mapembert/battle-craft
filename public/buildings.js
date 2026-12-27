// BLD: the building models (original designs) and their life: site, foundation, frame, cladding, finished, and each upgrade.
// aim: the first tier whose guns turn all the way round; for those, t is the direction they face (0-1 = 0-360 degrees).
// Every model is a function (b, i, t): b is a P3D.Model, i the tier (0-2), t a 0-1 loop for moving parts.
// The footprint stays the same across tiers. x+ faces right-down, y+ faces left-down (the lit side), so detail goes there.
'use strict';
window.BLD = (() => {
  const wave = (t) => Math.sin(t * Math.PI * 2);
  const ant = (b, x, y, z, h, c = 'gR') => b.cyl('dark', x, y, z, 0.7, h, { n: 6 }).light(x, y, z + h, c);
  const each = (a, f) => a.forEach((v) => f(...v));
  const corners = (d, f) => each([[-d, -d], [-d, d], [d, -d], [d, d]], f);
  const crate = (b, x, y, m = 'rust') => { b.box(m + ':panel', x, y, 0, 3.8, 3.8, 3.3); corners(1.8, (u, v) => b.box('dark', x + u, y + v, 0, 0.6, 0.6, 3.6)); return b.box('dark', x, y, 3.3, 4, 0.5, 0.3).box('white', x, y + 1.95, 1.2, 1.4, 0.2, 1); };
  const barrel = (b, m, x, y, z, r, len, yaw, up = 0, o = {}) => b.cyl(m, x, y, z, r, len, { yaw, pitch: 90 - up, n: 10, ...o }); // points along yaw, raised by up degrees
  const along = (x, y, z, yaw, up, d) => { const a = yaw * Math.PI / 180, u = up * Math.PI / 180; return [x + Math.cos(a) * Math.cos(u) * d, y + Math.sin(a) * Math.cos(u) * d, z + Math.sin(u) * d]; };
  const dish = (b, x, y, z, r, yaw, up = 35) => { b.cyl('white:panel', x, y, z, r * 0.3, r * 0.5, { top: r, yaw, pitch: 90 - up }); const c = along(x, y, z, yaw, up, r * 0.5 + 0.1); b.cyl('hull', ...c, r * 0.75, 0.4, { yaw, pitch: 90 - up }); barrel(b, 'dark', ...c, 0.6, r * 0.7, yaw, up); const e = along(...c, yaw, up, r * 0.7); b.dome('gR', ...e, 1, 1, { full: true }); };

  // a robot eye looking along yaw, and a small combat bot standing about
  const eye = (b, x, y, z, r, yaw, c = 'gC') => { barrel(b, 'dark', x, y, z, r + 1.1, 1, yaw, 0, { n: 12 }); barrel(b, c, ...along(x, y, z, yaw, 0, 1), r, 0.4, yaw, 0, { n: 12 }); };
  const bot = (b, x, y, z = 1.5) => b.box('dark', x, y - 1.1, z, 1.4, 1.2, 2).box('dark', x, y + 1.1, z, 1.4, 1.2, 2).box('hull', x, y, z + 2, 2.4, 3, 3).box('team', x, y - 1.9, z + 3.6, 2, 1.3, 1.5, { in: 0.3 }).box('team', x, y + 1.9, z + 3.6, 2, 1.3, 1.5, { in: 0.3 }).box('white', x, y, z + 5, 2, 2, 1.9, { in: 0.3 }).box('gC', x + 0.9, y + 0.5, z + 5.8, 0.5, 1.2, 0.5).box('dark', x + 1.4, y - 1.6, z + 2.8, 3.6, 0.6, 0.8).box('dark', x + 0.3, y - 1.1, z - 0.2, 2.2, 1.3, 0.5).box('dark', x + 0.3, y + 1.1, z - 0.2, 2.2, 1.3, 0.5);

  const M = {
    hq: { r: 18, make(b, i, t) {
      corners(12, (x, y) => b.box('dark:panel', x, y, 1.5, 8, 8, 7 + i, { in: 1.5 }).box('team', x, y, 8.5 + i, 5, 5, 1));
      b.cyl('hull:panel', 0, 0, 1.5, 15, 11, { n: 8, top: 13 }).cyl('team', 0, 0, 10, 13.8, 2, { n: 8 }).cyl('dark:rib', 0, 0, 12.5, 10, 3, { n: 8 });
      b.box('dark:grill', 0, 14.6, 1.5, 8, 2, 6).box('haz:haz', 0, 14.8, 7.5, 9, 2, 1.4).box('gA', 14.4, 0, 5, 1.2, 7, 2);
      if (i === 0) { b.cyl('hull:panel', 0, 0, 15.5, 8, 5, { n: 8, top: 6.5 }).cyl('gA', 0, 0, 17, 7.9, 1.3, { n: 8 }).dome('hull', 0, 0, 20.5, 5, 3); eye(b, 6, 6, 14.5, 2.6, 45); ant(b, -5, -5, 18, 12); dish(b, 5, -5, 19, 3.5, 60 + 40 * wave(t)); }
      else {
        b.cyl('hull:rack', 0, 0, 15.5, 9, 9, { n: 8, top: 8 }).cyl('team', 0, 0, 24.5, 9, 1.6, { n: 8 });
        corners(12, (x, y) => b.cyl('hull:panel', x, y, 9.5, 3, 7).cyl('dark', x, y, 16.5, 3.6, 1.4).light(x, y, 18.5, 'gA', 2.2));
        eye(b, 5.8, 5.8, 20, 3.2, 45, i > 1 ? 'gR' : 'gC');
        if (i === 1) { b.cyl('dark:rib', 0, 0, 26, 6, 3, { n: 8 }); dish(b, 0, 0, 30, 5.5, t * 360); ant(b, -7, -4, 25, 13); }
        else { b.cyl('hull:panel', 0, 0, 26, 6.5, 12, { n: 8, top: 4.5 }).cyl('gC', 0, 0, 30, 6.2, 1.6, { n: 8 }).cyl('gC', 0, 0, 34, 5.5, 1.2, { n: 8 }).cyl('team', 0, 0, 38, 5.6, 1.5, { n: 8 }).dome('gC', 0, 0, 39.5, 3.2, 4.5);
          each([[-12, -12], [12, -12], [-12, 12]], (x, y) => b.cyl('hull:panel', x, y, 17.5, 2.6, 6, { top: 1.6 }).dome('gC', x, y, 23.5, 1.5)); barrel(b, 'dark', 12, 12, 19.5, 1.2, 8, 45); b.dome('hull', 12, 12, 18, 3.2); ant(b, 0, 0, 43, 8); }
      }
    } },
    supply: { r: 11, make(b, i) {
      b.box('hull:panel', 0, 0, 1.5, 18, 18, 6, { in: 1 }).box('team', 0, 0, 7.5, 13, 13, 1.2).box('dark:grill', 0, 9, 1.5, 6, 1.4, 4.5).box('gA', 9, 0, 4, 1.4, 8, 1.6);
      if (i === 0) b.dome('hull:panel', 0, 0, 8.7, 6, 5).cyl('dark', 0, 0, 13, 1.6, 1.6);
      if (i > 0) { b.box('hull:rack', 0, 0, 8.7, 13, 13, 9).box('team', 0, 0, 17.7, 14, 14, 1.2); if (i === 1) { b.box('dark:grill', -2, -2, 18.9, 6, 6, 2.5); ant(b, 4, -4, 18.9, 6); } }
      if (i > 1) { b.box('hull:rack', -1, -1, 18.9, 10, 10, 9).dome('gG', -1, -1, 27.9, 5, 5).cyl('team', -1, -1, 27.4, 5.8, 1).box('cop', 7.5, 7.5, 7.5, 3, 3, 2); ant(b, -5, -5, 28, 8); }
    } },
    refinery: { r: 16, make(b, i) {
      b.box('rust:panel', -5, -3, 1.5, 17, 20, 10, { iy: 2 }).box('team', -5, -3, 11.5, 12, 6, 1.2).box('dark:grill', -5, 7, 1.5, 9, 1.6, 6).box('haz:haz', -5, 7.2, 7.5, 10, 1.6, 1.4);
      b.box('dark', 9.5, 2, 1.5, 9, 18, 3).box('gA', 9.5, 2, 4.2, 5, 14, 0.8).box('rust', 9.5, -8, 1.5, 9, 3, 7);
      const st = (x, y, h) => b.cyl('conc:rib', x, y, 11, 2.6, h, { top: 1.9 }).cyl('haz', x, y, 9 + h, 2.3, 1.2).smoke(x, y, 12 + h);
      st(-10, -9, 13); if (i > 0) { st(-3, -9, 13); b.cyl('hull:panel', 10, -11, 1.5, 4.5, 14).dome('hull', 10, -11, 15.5, 4.5, 2.5).box('dark', 3, -11, 12, 12, 1.6, 1.6); }
      if (i > 1) { b.box('hull:rack', -5, 0, 12.5, 12, 9, 7).box('team', -5, 0, 19.5, 13, 10, 1.3).cyl('conc:rib', -10, -9, 24, 2.8, 6, { top: 2.3 }).box('haz:haz', 3, 12, 8, 20, 2, 1.6).box('dark', 12, 12, 1.5, 2, 2, 7).box('gA', 9.5, 2, 5, 3, 16, 1.6); }
    } },
    gas: { r: 13, make(b, i, t) {
      b.cyl('soil', 0, 0, 0, 13, 2, { top: 10, n: 10 }).cyl('hull:panel', 0, 0, 1.5, 8, 6, { top: 6 }).cyl('team', 0, 0, 7.5, 6.6, 1.4).cyl('gA', 0, 0, 8.9, 4.2, 0.6);
      each([[0, 9], [120, 9], [240, 9]], (a, d) => { const x = Math.cos(a / 57.3) * d, y = Math.sin(a / 57.3) * d; b.box('dark:panel', x, y, 0, 3.4, 3.4, 11, { in: 0.8, yaw: a }); });
      if (i === 0) b.box('haz', 0, 0, 10 + wave(t), 2.4, 2.4, 6).box('dark', 0, 0, 16 + wave(t), 9, 2.4, 1.8);
      if (i > 0) { b.cyl('hull:rib', 0, 0, 9, 4.8, 9, { top: 4 }).cyl('gA', 0, 0, 13, 4.9, 1.2).cyl('dark', 0, 0, 18, 4.8, 1.4); each([[9, -5], [-5, 9]], (x, y) => b.cyl('cop:panel', x, y, 1, 3.4, 9).dome('cop', x, y, 10, 3.4, 2.4)); }
      if (i > 1) { b.cyl('hull:panel', 0, 0, 19.4, 3.8, 11, { top: 2.2 }).cyl('team', 0, 0, 24, 3.6, 1.5).cyl('gA', 0, 0, 30.4, 2, 1).box('dark', 5, -3, 12, 8, 1.6, 1.6).box('dark', -3, 5, 12, 1.6, 8, 1.6).cyl('cop:panel', 9, 7, 1, 3, 7).dome('cop', 9, 7, 8, 3, 2); b.smoke(0, 0, 33, 0); }
      else b.smoke(0, 0, i ? 20 : 9, 0);
    } },
    power: { r: 14, make(b, i) {
      b.box('hull:panel', -3, -3, 1.5, 19, 19, 7, { in: 1 }).box('team', -3, 6.6, 5, 12, 1.2, 1.8).box('dark:grill', 6.4, -3, 2.5, 1.4, 12, 4);
      if (i < 2) { b.cyl('dark:rib', -3, -3, 8.5, 6, 6).cyl('gA', -3, -3, 10.5, 6.2, 1.2).cyl('hull', -3, -3, 14.5, 4.5, 1.5); if (!i) b.smoke(-3, -3, 16); }
      b.box('dark:panel', 9.5, 8, 1.5, 5, 7, 5).cyl('white', 9.5, 6.5, 6.5, 0.9, 4, { n: 6 }).cyl('white', 9.5, 9.5, 6.5, 0.9, 4, { n: 6 });
      if (i > 0) { each([[-10, 9.5], [0, 9.5]], (x, y) => barrel(b, 'hull:rib', x, y, 4.5, 3, 8, 0)); b.box('team', -1, 9.5, 7.3, 14, 2, 0.8); if (i === 1) b.cyl('conc:rib', 8, -9, 1.5, 5, 17, { top: 3.6 }).cyl('dark', 8, -9, 18, 3, 0.8).smoke(8, -9, 19); }
      if (i > 1) { b.cyl('dark:panel', -3, -3, 8.5, 8, 3, { n: 8 }).dome('gC', -3, -3, 16, 5.6, 5.6, { full: true }).cyl('hull', -3, -3, 15.2, 7.4, 1.6); corners(6.5, (x, y) => b.box('hull', x - 3, y - 3, 8.5, 2.2, 2.2, 15, { in: 0.4 })); b.cyl('hull:panel', -3, -3, 22, 5, 2.4, { top: 3.4 }).cyl('conc:rib', 9, -10, 1.5, 4, 14, { top: 3 }).light(-3, -3, 26, 'gC', 0.9); }
    } },
    barracks: { r: 16, make(b, i) {
      b.box('hull:panel', -1, -4, 1.5, 28, 18, 9, { iy: 1 }).box('dark', -1, -4, 10.5, 28, 12, 3, { iy: 4 }).box('team', -1, -4, 13.5, 28, 4, 1);
      each([[-9], [1]], (x) => b.box('dark:grill', x, 5, 1.5, 6, 1.6, 6).box('team', x, 5.8, 7.5, 7.5, 3, 1)); b.box('gC', 13.2, -4, 5.5, 1.2, 9, 1.8); bot(b, -9, 10); bot(b, 1, 10); if (i > 0) bot(b, 10, 10); 
      if (i === 0) ant(b, -12, -10, 11, 11);
      if (i > 0) { b.box('hull:rack', 8, -5, 10.5, 9, 13, 10).box('team', 8, -5, 20.5, 10, 14, 1.3); if (i === 1) ant(b, 6, -9, 21.8, 9); }
      if (i > 1) { b.box('hull:rack', -9, -5, 10.5, 9, 13, 10).box('team', -9, -5, 20.5, 10, 14, 1.3).box('hull:panel', -0.5, -5, 13, 9, 9, 15).box('gC', -0.5, -0.2, 16, 5, 0.8, 8).box('dark', -0.5, -5, 28, 10, 10, 1.4).box('team', -0.5, -5, 29.4, 6, 6, 3, { in: 2 }); ant(b, -0.5, -5, 32, 8, 'gC'); barrel(b, 'dark', 8, -2, 23.5, 1, 7, 40); b.dome('dark', 8, -2, 21.8, 2.6); }
    } },
    factory: { r: 18, make(b, i, t) {
      b.box('hull:panel', -3, -5, 1.5, 28, 23, 11).box('dark:rib', -3, -5, 12.5, 28, 23, 3, { iy: 6 }).box('dark:grill', -3, 7, 1.5, 15, 1.4, 9).box('haz:haz', -3, 7.4, 10.5, 17, 1.6, 1.6).box('team', -14, 7, 2, 3.5, 1.2, 9).box('team', 8, 7, 2, 3.5, 1.2, 9);
      b.box('conc', -3, 13, 0, 16, 9, 1).box('gA', 11.2, -5, 6, 1, 14, 2);
      b.cyl('conc:rib', -12, -12, 12, 2.4, 11, { top: 1.8 }).smoke(-12, -12, 24);
      if (i > 0) { b.box('haz', 14.5, 12, 0, 2, 2, 19).box('haz', 14.5, -14, 0, 2, 2, 19).box('haz:haz', 14.5, -1, 19, 3, 30, 2).box('dark', 14.5, -1 + 9 * wave(t), 15, 4, 4, 4).box('hull:rack', -7, -7, 15, 11, 12, 6).box('team', -7, -7, 21, 12, 13, 1.2); crate(b, 14.5, 3); }
      if (i > 1) { b.box('hull:panel', 5, -7, 15, 11, 15, 10).box('gA', 5, 0.8, 18, 7, 0.8, 3).box('team', 5, -7, 25, 12, 16, 1.4).cyl('conc:rib', 2, -11, 26, 2.2, 9, { top: 1.7 }).cyl('conc:rib', 8, -11, 26, 2.2, 9, { top: 1.7 }).smoke(2, -11, 36).smoke(8, -11, 36).box('dark:grill', -7, -7, 22.2, 7, 7, 3).light(5, 0, 27, 'gA', 1); }
    } },
    airfield: { r: 17, make(b, i, t) {
      b.cyl('dark:panel', 3, 3, 1.5, 13, 4, { n: 8 }).cyl('conc', 3, 3, 5.5, 11.5, 0.8, { n: 8 }).cyl('team', 3, 3, 6.3, 8, 0.3).cyl('conc', 3, 3, 6.4, 6.6, 0.4).box('team', 3, 3, 6.7, 2, 8, 0.4).box('team', 3, 3, 6.7, 8, 2, 0.4);
      each([[14, 3], [3, 14], [12, 12]], (x, y) => b.light(x - 1, y - 1, 7, 'gG', 1.2));
      b.box('hull:panel', -11, -10, 1.5, 11, 13, 12).box('team', -11, -10, 13.5, 12, 14, 1.2).cyl('hull:panel', -11, -10, 14.7, 3, 6).cyl('gA', -11, -10, 20.7, 4.4, 2.6, { n: 8, top: 5 }).cyl('dark', -11, -10, 23.3, 5.4, 1.2, { n: 8 });
      if (i === 0) ant(b, -11, -10, 24.5, 7);
      if (i > 0) { b.box('hull:panel', 5, -12.5, 1.5, 19, 8, 10).box('dark:rib', 5, -12.5, 11.5, 19, 8, 3, { iy: 3.5 }).box('dark:grill', 5, -8.2, 1.5, 12, 1, 8).box('haz:haz', 5, -8, 9.5, 13, 1, 1.4); if (i === 1) dish(b, -11, -10, 26, 3.6, t * 360); }
      if (i > 1) { b.box('hull:panel', -12.5, 6, 1.5, 8, 17, 14).box('team', -12.5, 6, 15.5, 9, 18, 1.2).box('gC', -8.3, 6, 7, 0.8, 11, 3).box('haz', -12.5, 10, 16.7, 2, 2, 11).box('haz:haz', -6, 10, 27, 17, 2, 2).box('dark', 1 + 1.5 * wave(t), 10, 22, 0.8, 0.8, 5).box('hull', 1 + 1.5 * wave(t), 10, 19.5, 5, 3, 2.5); b.cyl('hull:rack', -11, -10, 24.5, 3.4, 5).dome('gC', -11, -10, 29.5, 3); }
    } },
    annex: { r: 10, make(b, i, t) {
      b.box('dark:panel', 0, 0, 1.5, 16, 16, 5, { in: 0.5 }).box('haz:haz', -8.5, 0, 2, 3, 6, 3.5).box('team', 0, 8, 3, 9, 1, 2);
      if (i === 0) b.box('hull:panel', 1, 0, 6.5, 10, 10, 4, { in: 1.5 }).box('gA', 1, 5, 7.5, 5, 1, 1.5).cyl('dark', -5, -5, 6.5, 1.6, 6);
      if (i === 1) each([[-3.5], [4]], (y) => { barrel(b, 'hull:rib', -6, y, 9.5, 3.3, 13, 0); b.box('gA', 0, y, 12.6, 9, 1.4, 0.8); });
      if (i === 2) { b.cyl('hull:panel', 0, 0, 6.5, 6.5, 3, { n: 8 }).dome('gV', 0, 0, 9.5, 4.8, 6.5); each([[0], [120], [240]], (a) => { const q = (a + t * 120) / 57.3; b.box('hull', Math.cos(q) * 6, Math.sin(q) * 6, 9, 1.8, 1.8, 8.5, { in: 0.4, yaw: a + t * 120 }); }); b.cyl('team', 0, 0, 17, 3.6, 1.1, { n: 8 }).light(0, 0, 20, 'gV', 0.8); }
    } },
    academy: { r: 14, make(b, i) {
      b.box('conc', 4, 5, 1.5, 17, 15, 0.8).box('hull:panel', -8, -4, 1.5, 9, 18, 8).box('team', -8, -4, 9.5, 10, 19, 1.2).box('dark:grill', -3.4, 1, 1.5, 1, 5, 5.5).box('gA', -8, 5.2, 5, 5, 0.8, 1.6);
      each([[3, 9], [8, 9], [3, 3]], (x, y) => b.box('rust', x, y, 2.3, 1, 1, 5).box('haz', x, y, 5, 1.2, 3.4, 3.4)); bot(b, 11, 6, 2.3); if (i > 0) bot(b, 11, 1, 2.3);
      if (i === 0) ant(b, -10, -10, 10.7, 10);
      if (i > 0) { b.box('hull:rack', 5, -9, 1.5, 15, 7, 12).box('team', 5, -9, 13.5, 16, 8, 1.2); if (i === 1) ant(b, 10, -9, 14.7, 8); }
      if (i > 1) { b.box('hull:panel', -8, -9, 10.7, 8, 8, 14).box('gC', -8, -4.8, 14, 4, 0.8, 7).box('team', -8, -9, 24.7, 9, 9, 1.3).box('dark', -8, -9, 26, 7, 7, 5, { in: 3 }).box('hull:rack', 5, -9, 14.7, 11, 6, 5).box('dark', 5, -9, 19.7, 12, 7, 1.2); ant(b, -8, -9, 31, 7, 'gC'); }
    } },
    armory: { r: 14, make(b, i) {
      b.box('dark:panel', -2, -2, 1.5, 21, 21, 8, { in: 2 }).box('gA', -2, 8, 1.5, 8, 2, 5).box('hull', -2, 8.3, 6.5, 10, 2.4, 1.6).box('team', -2, -2, 9.5, 15, 15, 1.3).box('rust', 10.5, 8, 0, 4, 6, 3).box('hull', 10.5, 8, 3, 5, 2, 1.2);
      b.cyl('conc:rib', -7, -7, 10.8, 2.8, 8, { top: 2.1 }).smoke(-7, -7, 20);
      if (i > 0) { b.box('hull:panel', 2, -2, 10.8, 9, 12, 7).box('gA', 2, 4.2, 12.5, 5, 0.8, 3).box('dark', 2, -2, 17.8, 10, 13, 1.4).box('haz', 9.5, -9, 1.5, 2, 2, 17).box('haz', 9.5, 1, 1.5, 2, 2, 17).box('haz:haz', 9.5, -4, 18.5, 2.4, 13, 1.8); }
      if (i > 1) { b.cyl('dark:rib', 2, -2, 19.2, 4.5, 6).cyl('gA', 2, -2, 21, 4.7, 2).cyl('team', 2, -2, 25.2, 5.2, 1.4).dome('gA', 2, -2, 26.6, 3.6, 3).cyl('conc:rib', -7, 3, 10.8, 2.8, 11, { top: 2.1 }).smoke(-7, 3, 23).light(2, -2, 30, 'gA', 0.7); }
    } },
    lab: { r: 15, make(b, i, t) {
      b.cyl('white:panel', 0, 0, 1.5, 12.5, 6, { n: 8, top: 11 }).cyl('team', 0, 0, 7.5, 11.2, 1.3, { n: 8 }).box('gC', 0, 11.6, 2, 6, 1.4, 4).box('gC', 11.6, 0, 3.5, 1.4, 8, 1.6);
      b.cyl('white:rack', 0, 0, 8.8, 6.5, 8, { n: 8, top: 5.5 }).cyl('dark', 0, 0, 16.8, 6.4, 1.2, { n: 8 });
      if (i === 0) b.dome('gC', 0, 0, 18, 4, 4);
      if (i > 0) { each([[-9, 7], [7, -9]], (x, y) => b.cyl('white:panel', x, y, 7, 4.2, 5).dome('gC', x, y, 12, 4, 3.5)); b.cyl('white:rack', 0, 0, 18, 5, 8, { n: 8, top: 4 }).cyl('team', 0, 0, 26, 5, 1.2, { n: 8 }); if (i === 1) { b.dome('white', 0, 0, 27.2, 4, 3); ant(b, 0, 0, 30, 7, 'gC'); } }
      if (i > 1) { b.box('white', -4, 0, 27, 1.8, 2.4, 13, { ix: 0.4 }).box('white', 4, 0, 27, 1.8, 2.4, 13, { ix: 0.4 }).dome('gV', 0, 0, 34 + wave(t), 3.2, 3.2, { full: true }); each([[0], [180]], (a) => { const q = a / 57.3 + t * Math.PI * 2; b.dome('gC', Math.cos(q) * 8, Math.sin(q) * 8, 34, 1.3, 1.3, { full: true }); }); b.light(0, 0, 34, 'gV', 0.6); }
    } },
    radar: { r: 10, make(b, i, t) {
      b.box('dark:panel', 0, 0, 1.5, 14, 14, 5, { in: 1.5 }).box('team', 0, 6.3, 3, 7, 1.4, 1.8).box('gG', 6.6, 0, 3, 1.2, 5, 1.6);
      if (i < 2) { b.box('hull:panel', 0, 0, 6.5, 6, 6, i ? 14 : 9, { in: 1.4 }); const z = i ? 20.5 : 15.5; b.cyl('team', 0, 0, z, 3, 1.4); dish(b, 0, 0, z + 4, i ? 7.5 : 5.5, t * 360, 20); }
      if (i === 1) { each([[-5, 5], [5, -5]], (x, y) => ant(b, x, y, 6.5, 12, 'gG')); }
      if (i === 2) { b.cyl('hull:panel', 0, 0, 6.5, 6, 8, { n: 8, top: 5 }).cyl('gG', 0, 0, 11, 5.9, 1.2, { n: 8 }).cyl('team', 0, 0, 14.5, 6, 1.4, { n: 8 }); dish(b, 0, 0, 20, 10.5, t * 360, 50); corners(6, (x, y) => ant(b, x, y, 6, 13, 'gG')); }
    } },
    repair: { r: 15, make(b, i, t) {
      b.cyl('dark:panel', 0, 0, 1.5, 13.5, 1.6, { n: 8 }).cyl('haz:haz', 0, 0, 3.1, 11, 0.5, { n: 8 }).cyl('conc:panel', 0, 0, 3.2, 9.5, 0.6, { n: 8 }).box('team', 0, 0, 3.8, 9, 2.6, 0.3).box('team', 0, 0, 3.8, 2.6, 9, 0.3);
      const arm = (x, y, yaw, h) => { b.box('hull:panel', x, y, 1.5, 5, 5, h).box('team', x, y, 1.5 + h, 5.5, 5.5, 1); const e = [x, y, h + 3.5]; barrel(b, 'haz', ...e, 1.1, 8, yaw, 20 + 6 * wave(t)); const q = along(...e, yaw, 20 + 6 * wave(t), 8); b.box('dark', q[0], q[1], q[2] - 4, 1.4, 1.4, 4.5).light(q[0], q[1], q[2] - 4, 'gC', 0.4); };
      arm(-10, -10, 45, 9); if (i > 0) { arm(10, -10, 135, 9); b.box('dark:panel', 0, -12, 1.5, 11, 5, 7).box('gG', 0, -9.4, 4, 7, 0.6, 2); }
      if (i > 1) { arm(-10, 10, -45, 9); b.box('hull:panel', 0, -12, 8.5, 9, 5, 12).box('hull', 0, -6, 20.5, 6, 17, 2.4).box('team', 0, -6, 22.9, 3, 17, 0.8).cyl('gG', 0, 0, 18.5, 3.4, 2).light(0, 0, 17, 'gG', 0.8); }
    } },
    shield: { r: 11, make(b, i, t) {
      b.cyl('dark:panel', 0, 0, 1.5, 9, 4, { n: 6, top: 7.5 }).cyl('team', 0, 0, 5.5, 6.6, 1.2, { n: 6 });
      const pr = (d, h, n) => { for (let k = 0; k < n; k++) { const a = k / n * 360 + 30, q = a / 57.3; b.box('hull', Math.cos(q) * d, Math.sin(q) * d, 1.5, 3, 2.2, h, { yaw: a, pitch: -8, ix: 0.6 }); } };
      if (i === 0) { pr(6, 12, 3); b.dome('gC', 0, 0, 11 + 0.6 * wave(t), 3, 3, { full: true }); }
      if (i === 1) { pr(7.5, 17, 3); b.cyl('hull:panel', 0, 0, 6.7, 3.4, 5).cyl('gC', 0, 0, 11.7, 2, 6).dome('gC', 0, 0, 19 + 0.6 * wave(t), 3.8, 3.8, { full: true }); }
      if (i === 2) { pr(8, 20, 6); b.cyl('hull:panel', 0, 0, 6.7, 4, 6).cyl('gC', 0, 0, 12.7, 2.4, 9).cyl('team', 0, 0, 15 + 2 * wave(t), 5, 1.4).dome('gC', 0, 0, 26, 5.2, 5.2, { full: true }).cyl('hull', 0, 0, 25.4, 7, 1.2); }
      b.light(0, 0, [11, 19, 26][i], 'gC', 0.7);
    } },
    wall: { r: 15, slab: [32, 9], make(b, i) {
      const h = [6, 9, 11][i], m = ['rust:rib', 'conc:panel', 'hull:panel'][i];
      each([[-11.5], [11.5]], (x) => { b.box(m, x, 0, 0, 9, i ? 5 : 3, h, { iy: i ? 0.8 : 0 }); if (i) b.box('dark', x, 0, h, 9, 5, 1.2); if (i > 1) b.box('gC', x, 2.5, 5, 7, 0.8, 1.6); });
      each([[-6], [6]], (x) => { b.box(i ? 'hull:panel' : 'dark:panel', x, 0, 0, 4.5, 6.5, h + 5, { in: 0.4 }).box('team', x, 0, h + 5, 5, 7, 1.2); if (i > 1) b.dome('gC', x, 0, h + 6.2, 1.8, 2.4); else b.light(x, 0, h + 7, 'gR'); });
      if (i < 2) b.box('haz:haz', 0, 0, 0.5, 8, 1.6, h - 1); else for (let z = 2; z < 14; z += 3) b.box('gC', 0, 0, z, 8, 0.8, 1);
      if (i > 0) each([[-14], [14]], (x) => b.box('dark', x, 0, h + 1, 3, 3, 2));
    } },
    bunker: { r: 13, aim: 2, make(b, i, t) {
      b.cyl('conc:panel', 0, 0, 1, 12, 7, { n: 8, top: 9 }).cyl('dark', 0, 0, 8, 9, 1, { n: 8 }).box('dark', 0, 10.4, 3.5, 8, 2, 2).box('dark', 10.4, 0, 3.5, 2, 8, 2).cyl('team', 0, 0, 9, 5, 1.2, { n: 8 });
      if (i === 0) { corners(10.5, (x, y) => b.dome('soil', x, y, 0, 3, 3)); b.cyl('dark', 0, 0, 10.2, 2.4, 1); }
      if (i > 0) { b.cyl('hull:panel', 0, 0, 9, 7.5, 5, { n: 8, top: 6 }).box('gA', 0, 6.8, 10.5, 5, 1, 1.5).box('gA', 6.8, 0, 10.5, 1, 5, 1.5).cyl('team', 0, 0, 14, 5.4, 1.2, { n: 8 }); corners(10, (x, y) => b.box('hull', x, y, 0, 4, 4, 7, { in: 1 })); }
      if (i > 1) { b.dome('hull:panel', 0, 0, 15.2, 4.6, 4); each([[-12], [12]], (k) => { barrel(b, 'hull', 0, 0, 17, 1.2, 10, t * 360 + k); barrel(b, 'dark', ...along(0, 0, 17, t * 360 + k, 0, 9), 1.7, 2, t * 360 + k); }); corners(10, (x, y) => b.box('team', x, y, 7, 2.6, 2.6, 1).box('dark', x, y, 8, 1.6, 1.6, 4)); ant(b, -4, -4, 15, 9); }
      if (i > 0) eye(b, 4.3, 4.3, 12, 1.5, 45, 'gR');
    } },
    turret: { r: 9, aim: 0, make(b, i, t) {
      const a = t * 360, z = [8, 9, 11][i], d = (k, s) => [Math.cos(a / 57.3) * k - Math.sin(a / 57.3) * s, Math.sin(a / 57.3) * k + Math.cos(a / 57.3) * s];
      const gun = (s, h, r, len) => { const q = [...d(3, s), z + h]; barrel(b, 'hull', ...q, r, len, a); barrel(b, 'dark', ...along(...q, a, 0, len - 2.5), r + 0.6, 2.5, a); barrel(b, 'gA', ...along(...q, a, 0, len), r * 0.55, 0.3, a); };
      b.cyl('conc:panel', 0, 0, 0, 8.5, 3, { n: 8, top: 7.5 }).cyl('dark:rib', 0, 0, 3, 4.6, z - 4).cyl('team', 0, 0, z - 1.6, 5.4, 1.4);
      if (i > 0) corners(5.2, (x, y) => b.box('hull', x, y, 1, 3, 3, 6, { in: 0.6 }));
      b.box('hull:panel', ...d(-1, 0), z, [10, 11, 13][i], [9, 12, 10][i], [6, 6.5, 7][i], { yaw: a, in: 1.2 }).box('team', ...d(-2, 0), z + [6, 6.5, 7][i], 5, 5, 1, { yaw: a });
      if (i === 0) gun(0, 3, 1.7, 11);
      if (i === 1) { gun(-3.2, 3.2, 1.7, 12); gun(3.2, 3.2, 1.7, 12); }
      if (i === 2) { each([[-2.2], [2.2]], (s) => b.box('hull', ...d(11, s), z + 1.6, 17, 1.6, 4, { yaw: a })); b.box('gC', ...d(10.5, 0), z + 3, 16, 2.6, 1.4, { yaw: a }).dome('gC', ...d(-3, 0), z + 7.6, 2.4, 2.4); }
    } },
    flak: { r: 9, aim: 0, make(b, i, t) {
      const a = t * 360, d = (k, s) => [Math.cos(a / 57.3) * k - Math.sin(a / 57.3) * s, Math.sin(a / 57.3) * k + Math.cos(a / 57.3) * s], z = [8, 9, 11][i];
      b.box('dark:panel', 0, 0, 0, 14, 14, 4, { in: 1.5 }).cyl('hull:rib', 0, 0, 4, 3.4, z - 4).cyl('team', 0, 0, z - 1.4, 4.4, 1.4);
      b.box('hull:panel', ...d(0, 0), z, 5, 4, 6, { yaw: a });
      const pod = (s, w) => { const [x, y] = d(-3.5, s); b.box('hull:panel', x, y, z + 1, 5, w, 11, { yaw: a, pitch: 50 }); const e = along(x, y, z + 1, a, 40, 11.1); each([[-0.25], [0.25]], (k) => each([[-1.2], [1.2]], (u) => { const c = [e[0] - Math.sin(a / 57.3) * w * k, e[1] + Math.cos(a / 57.3) * w * k, e[2]]; const f = along(...c, a, 130, u); b.cyl('gR', ...f, 0.9, 0.5, { yaw: a, pitch: 50, n: 6 }); })); };
      pod(4.2, 4); if (i > 0) pod(-4.2, 4); else b.box('dark:grill', ...d(0, -3.6), z + 1, 4, 3, 4, { yaw: a });
      if (i > 1) { pod(8.4, 4); pod(-8.4, 4); b.box('team', ...d(0, 0), z + 6, 4, 4, 1, { yaw: a }); dish(b, ...d(-1, 0), z + 9.5, 3.4, a, 40); }
    } },
    siege: { r: 14, aim: 0, make(b, i, t) {
      const a = t * 360, up = 24, d = (k, s) => [Math.cos(a / 57.3) * k - Math.sin(a / 57.3) * s, Math.sin(a / 57.3) * k + Math.cos(a / 57.3) * s], len = [17, 20, 24][i], r = [2.2, 2.9, 3.4][i];
      b.cyl('conc:panel', 0, 0, 0, 13, 4, { n: 8, top: 11.5 }).cyl('haz:haz', 0, 0, 4, 10, 1).cyl('dark:rib', 0, 0, 5, 8.6, 3);
      if (i > 0) corners(9.5, (x, y) => b.box('hull:panel', x, y, 0, 5, 5, 7, { in: 1 }).box('team', x, y, 7, 3, 3, 0.8));
      b.box('hull:panel', ...d(-2, 0), 8, 14, 5 + r * 3.4, 7, { yaw: a, in: 1.4 }).box('team', ...d(-4, 0), 15, 6, 5, 1, { yaw: a });
      const s = [...d(1, 0), 13]; barrel(b, 'dark', ...s, r, len, a, up); barrel(b, 'hull:rib', ...s, r + 0.9, len * 0.45, a, up); const m = along(...s, a, up, len - 3); barrel(b, 'white', ...m, r + 1, 3.4, a, up); barrel(b, 'soil', ...along(...m, a, up, 3.4), r * 0.8, 0.2, a, up); barrel(b, 'gA', ...along(...m, a, up, 3.6), r * 0.35, 0.1, a, up);
      if (i > 0) each([[-1], [1]], (k) => barrel(b, 'haz', ...d(-2, k * (r + 3)), 14, 1, len * 0.55, a, up));
      if (i > 1) { const g = along(...s, a, up, len * 0.5); barrel(b, 'gA', ...g, r + 0.5, 1.4, a, up); const h = along(...s, a, up, len * 0.65); barrel(b, 'gA', ...h, r + 0.5, 1.4, a, up); b.box('dark:grill', ...d(-7, 0), 15, 4, 8, 4, { yaw: a }).light(...d(-7, 0), 20, 'gA', 1); }
    } },
    silo: { r: 17, dig: { x: 1, y: 1, r: 9.5, depth: 20 }, make(b, i, t) {
      b.cyl('conc:panel', 1, 1, 1.5, 14, 4, { n: 8, top: 12.5 }).cyl('haz:haz', 1, 1, 5.5, 10.5, 1).cyl('dark', 1, 1, 6.5, 8.5, 0.6);
      b.box('hull:panel', -12, -11, 1.5, 9, 9, 11).box('team', -12, -11, 12.5, 10, 10, 1.3).box('gR', -12, -6.4, 7, 5, 0.6, 2); ant(b, -14, -13, 13.8, 9);
      if (i === 0) b.box('hull:panel', 1, -3.2, 7, 14, 8, 1.6).box('hull:panel', 1, 5.2, 7, 14, 8, 1.6).box('gR', 1, 1, 7.4, 13, 0.8, 1);
      else {
        b.hole = { x: 1, y: 1, r: 8.8, z: 6.5, depth: 20, lining: 1 }; // doors open: the missile stands in the shaft
        b.box('hull:panel', 1, -9.5, 7, 14, 3, 9).box('hull:panel', 1, 11.5, 7, 14, 3, 3.5);
        const h = i > 1 ? 15 : 3, w = i > 1 ? 4.6 : 3.8; b.cyl('white:panel', 1, 1, -13, w, 20.2 + h).down().cyl('team', 1, 1, 5 + h, w + 0.2, 2).down().cyl(i > 1 ? 'gR' : 'rust', 1, 1, 7.2 + h, w, 9, { top: 0.6 }).down();
        if (i > 1) { each([[-10], [12]], (x) => { b.box('haz', x, -7, 5.5, 2.4, 2.4, 26).box('haz', (x + 1) / 2, -7, 23, Math.abs(x - 1) - 1, 1.4, 1.6).box('dark', (x + 1) / 2, -4, 15, Math.abs(x - 1) * 0.7, 1.6, 1.6); }); b.box('haz:haz', 1, -7, 31, 25, 2.8, 2).light(-10, -7, 34, 'gR', 0.8).light(12, -7, 34, 'gR', 0.8).smoke(6, 6, 7, 2).smoke(-4, 6, 7, 2); corners(11, (x, y) => b.box('hull', x + 1, y + 1, 1.5, 3, 3, 8, { in: 0.6 })); }
      }
    } },
  };

  // Things in the ground, not buildings. Ore seams come in three shapes; their tiers are full, half used and nearly gone
  const seam = (v) => ({ r: 9, prop: true, make(b, i) {
    const h = (k, j) => P3D.hash(k, v * 7 + 3, j); b.cyl('soil', 0, 0, 0, 9, 1.2, { n: 9, top: 7 });
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + h(k, 1), d = 5 + h(k, 2) * 3; b.dome('rust', Math.cos(a) * d, Math.sin(a) * d, 0.4, 1.3 + h(k, 3) * 1.2, 1.2 + h(k, 4)); }
    for (let k = 0; k < 7 - i * 2; k++) { // leaning spikes of metal ore, with glowing veins
      const a = k * 2.4 + v, d = k ? 2.2 + h(k, 5) * 3 : 0, x = Math.cos(a) * d, y = Math.sin(a) * d, tall = (k ? 5 + h(k, 6) * 5 : 11) * (1 - i * 0.24), w = k ? 1.5 + h(k, 7) : 2.5, o = { n: 5, yaw: a * 57.3, pitch: k ? 12 + h(k, 8) * 16 : 4 };
      b.cyl(k % 3 === 1 ? 'hull' : 'rust', x, y, 0.4, w, tall, { ...o, top: 0.35 }); if (k % 2 === 0) b.cyl('gA', x + 0.5, y + 0.5, 1, w * 0.72, tall * 0.62, { ...o, top: 0.5 });
    }
  } });
  for (const v of [0, 1, 2]) M['seam' + v] = seam(v);
  M.well = { r: 13, prop: true, make(b) { // oil seeping up through a cracked mound
    b.cyl('soil', 0, 0, 0, 13, 1.6, { n: 11, top: 10 }).cyl('dark', 0, 0, 1.2, 7, 0.7, { n: 14 }).cyl('cop', 0, 0, 1.5, 5, 0.6, { n: 14 }).cyl('dark', 0.5, 0.5, 1.8, 3.4, 0.5, { n: 12 });
    for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.2, d = 7.5 + P3D.hash(k, 4, 1) * 2; b.dome(k % 3 ? 'conc' : 'soil', Math.cos(a) * d, Math.sin(a) * d, 0.8, 1.2 + P3D.hash(k, 5, 1) * 1.3, 1.2 + P3D.hash(k, 6, 1) * 1.4); } b.smoke(0, 0, 3, 2);
  } };

  M.rubble = { r: 16, prop: true, make(b, i) { // what is left of a building: small, middling or large
    const R = [10, 15, 18][i]; b.cyl('dark', 0, 0, 0, R, 0.5, { n: 13, top: R * 0.9 });
    for (let k = 0; k < 12 + i * 6; k++) { const h = (j) => P3D.hash(k, 31 + i, j), a = h(1) * 6.28, d = Math.sqrt(h(2)) * R * 0.85, w = 1.5 + h(3) * 3; b.box(['conc:panel', 'dark:panel', 'rust', 'hull:panel', 'conc'][k % 5], Math.cos(a) * d, Math.sin(a) * d, 0.3, w * 1.5, w, 0.8 + h(4) * 3.2 * (1 - d / R / 1.3), { yaw: h(5) * 180 }); }
    for (let k = 0; k < 4 + i; k++) { const a = k * 1.9 + i, d = R * 0.45; b.cyl('gird', Math.cos(a) * d, Math.sin(a) * d, 0.5, 0.5, 5 + P3D.hash(k, 8, 1) * 5, { n: 5, yaw: a * 57.3, pitch: 25 + k * 9 }); } b.box('team', R * 0.3, R * 0.35, 1.5, 5, 3, 0.6, { yaw: 35 });
  } };

  // ---------- small parts ----------
  const face = (b, side) => (side === 'y' ? (m, x, y, z, w, d, h, o) => b.box(m, x, y, z, w, d, h, o) : (m, x, y, z, w, d, h, o) => b.box(m, y, x, z, d, w, h, o)); // the same part on either visible wall: x runs along it, y out of it
  const windows = (b, side, x, y, z, n, c = 'gC', gap = 2, h = 1.1) => { const f = face(b, side); f('dark', x, y, z - 0.35, n * gap + 0.4, 0.5, h + 0.7); for (let k = 0; k < n; k++) f(c, x + (k - (n - 1) / 2) * gap, y + 0.2, z, gap * 0.62, 0.4, h); };
  const door = (b, side, x, y, z, w, h) => { const f = face(b, side); f('dark', x, y, z, w + 1, 0.6, h + 0.6); f('hull', x, y + 0.25, z, w, 0.5, h); f('dark', x, y + 0.4, z, 0.3, 0.5, h); f('gA', x, y + 0.5, z + h + 0.1, w * 0.5, 0.4, 0.35); };
  const ladder = (b, side, x, y, z, h) => { const f = face(b, side); for (const e of [-0.8, 0.8]) f('haz', x + e, y, z, 0.3, 0.4, h); for (let k = 0.7; k < h; k += 1.3) f('haz', x, y, z + k, 1.6, 0.35, 0.3); };
  const rail = (b, x, y, z, w, d, m = 'haz') => { for (const s of [-1, 1]) b.box(m, x + s * w / 2, y, z + 1.3, 0.3, d, 0.3).box(m, x, y + s * d / 2, z + 1.3, w, 0.3, 0.3); const n = Math.max(1, Math.round(w / 3.5)), q = Math.max(1, Math.round(d / 3.5)); for (let k = 0; k <= n; k++) for (const s of [-1, 1]) b.box(m, x - w / 2 + w * k / n, y + s * d / 2, z, 0.3, 0.3, 1.4); for (let k = 1; k < q; k++) for (const s of [-1, 1]) b.box(m, x + s * w / 2, y - d / 2 + d * k / q, z, 0.3, 0.3, 1.4); };
  const vent = (b, x, y, z, w = 2.6) => b.box('dark:grill', x, y, z, w, w, 1).box('hull', x, y, z + 1, w + 0.5, w + 0.5, 0.35);
  const fan = (b, x, y, z, r, a = 20) => { b.cyl('hull', x, y, z, r, 0.9, { n: 14 }).cyl('dark', x, y, z + 0.6, r * 0.82, 0.4, { n: 14 }); for (const e of [0, 60, 120]) b.box('conc', x, y, z + 0.9, r * 1.55, r * 0.22, 0.2, { yaw: a + e }); b.cyl('hull', x, y, z + 0.9, r * 0.22, 0.4, { n: 8 }); };
  const pipe = (b, x, y, z, len, yaw, r = 0.7, m = 'cop') => { barrel(b, m, x, y, z, r, len, yaw); for (const k of [0.05, 0.5, 0.92]) barrel(b, 'dark', ...along(x, y, z, yaw, 0, len * k), r + 0.25, 0.5, yaw); };
  const ring = (b, m, x, y, z, r, n, w = 0.9, h = 0.6, from = 0) => { for (let k = 0; k < n; k++) { const a = from + k / n * 360, q = a / 57.2958; b.box(m, x + Math.cos(q) * r, y + Math.sin(q) * r, z, 0.5, w, h, { yaw: a }); } };
  const lamp = (b, x, y, z, c = 'gA', h = 3) => b.box('dark', x, y, z, 0.4, 0.4, h).box(c, x, y, z + h, 0.9, 0.9, 0.5);
  const rungs = (b, m, x, y, z, r, step, h, n = 16) => { for (let k = step; k < h; k += step) b.cyl(m, x, y, z + k, r, 0.4, { n }); }; // bands round a tank or chimney

  // What each building carries on its walls and roofs, by tier. Same arguments as make.
  const PLUS = {
    hq(b, i, t) {
      corners(12, (x, y) => { rail(b, x, y, 9.5 + i, 4.4, 4.4, 'hull'); }); windows(b, 'y', 12, 15.6, 4, 2); windows(b, 'x', 12, 15.6, 4, 2); windows(b, 'y', -12, 15.6, 4, 2); windows(b, 'x', -12, 15.6, 4, 2);
      b.box('conc', 0, 16.6, 0, 9, 3, 1).box('conc', 0, 17.8, 0, 10, 2, 0.5); for (const x of [-5.2, 5.2]) lamp(b, x, 16.5, 1, 'gA', 4); ring(b, 'gC', 0, 0, 11.6, 13.95, 24, 0.8, 0.5, 7.5); ring(b, 'hull', 0, 0, 12.4, 12, 16, 0.6, 1.4);
      ladder(b, 'x', 5.4, 13.9, 2, 9); vent(b, 12, -12, 9.5 + i, 2); if (i === 0) { ring(b, 'gC', 0, 0, 19, 7.1, 12, 0.8, 0.7, 15); b.cyl('dark', 0, 0, 20.3, 6.7, 0.5, { n: 8 }); } else { ring(b, 'dark', 0, 0, 26.1, 8.2, 16, 0.5, 1.2); pipe(b, -10, 9, 13, 9, -40, 0.7); pipe(b, 9, -10, 13, 9, 130, 0.7); }
      if (i > 1) { ring(b, 'gC', 0, 0, 36, 5, 12, 0.6, 0.8); rungs(b, 'dark', 0, 0, 26, 6.6, 3.2, 3, 8); }
    },
    supply(b, i) {
      corners(7.6, (x, y) => b.box('dark', x, y, 7.2, 2.4, 2.4, 0.8).box('gA', x, y, 8, 0.8, 0.8, 0.5)); windows(b, 'y', -5.6, 9.1, 4, 2, 'gG'); windows(b, 'y', 5.6, 9.1, 4, 2, 'gG'); pipe(b, 9.6, -7, 2.8, 14, 90, 0.6); pipe(b, 9.6, -7, 1.6, 14, 90, 0.6, 'dark');
      if (!i) { rail(b, 0, 0, 8.7, 12.4, 12.4, 'hull'); rungs(b, 'dark', 0, 0, 8.7, 6.15, 1.4, 2, 16); } else { for (const x of [-4, 0, 4]) b.box('hull', x, 6.6, 8.7, 0.6, 0.6, 9); for (const y of [-4, 0, 4]) b.box('hull', 6.6, y, 8.7, 0.6, 0.6, 9); }
      if (i === 1) { fan(b, 3.6, 3.6, 18.9, 2.2); fan(b, -2, -2, 21.4, 2.2); } if (i > 1) { rail(b, 0, 0, 18.9, 12.6, 12.6, 'hull'); ring(b, 'gG', -1, -1, 28.4, 5.8, 12, 0.5, 0.5); ladder(b, 'x', -4, 6.9, 8.7, 9); }
    },
    refinery(b, i) {
      rail(b, -5, 4, 11.4, 15, 5); windows(b, 'x', -3, 3.7, 7, 5, 'gA', 2.2); door(b, 'x', 4.4, 3.8, 1.5, 3, 4); ladder(b, 'x', -9.6, 3.9, 1.5, 10); for (let y = -4; y < 10; y += 2.4) b.box('hull', 9.5, y, 4.4, 7.6, 0.5, 0.9); b.box('hull', 5.4, 2, 4.4, 0.8, 17.4, 1).box('hull', 13.6, 2, 4.4, 0.8, 17.4, 1); // rollers over the hot channel
      for (const [x, n] of [[-10, 1], [-3, i]]) if (n) rungs(b, 'dark', x, -9, 11, 2.7, 3, 11); each([[8, 9.5], [11, 6], [9, 1], [10.5, -3]], (x, y) => b.dome('rust', x, y, 4.8, 1.2, 1)); vent(b, -11, 2, 11.4, 2.2); pipe(b, 4.2, 9, 9.2, 13, -90, 0.8);
      if (i > 0) { rungs(b, 'dark', 10, -11, 1.5, 4.7, 3.4, 13); ring(b, 'gA', 10, -11, 10.2, 4.6, 8, 1, 0.8); ladder(b, 'y', 10, -6.2, 1.5, 14); } if (i > 1) { rail(b, -5, 0, 20.8, 12, 9); fan(b, -7.4, 0, 20.8, 2.2); fan(b, -2.6, 0, 20.8, 2.2); }
    },
    gas(b, i) {
      ring(b, 'dark', 0, 0, 3, 7.4, 12, 0.7, 3); ring(b, 'gA', 0, 0, 7.9, 6.6, 12, 0.5, 0.6, 15); each([[120, 9], [0, 9]], (a, d) => { const q = a / 57.2958, x = Math.cos(q) * d, y = Math.sin(q) * d; b.box('haz:haz', x, y, 4, 3.4, 3.4, 1.2, { yaw: a }).box('gA', x + Math.cos(q) * 1.6, y + Math.sin(q) * 1.6, 7, 0.4, 1, 1, { yaw: a }); });
      pipe(b, 4, 8.5, 2.4, 9, 0, 0.8); b.cyl('hull', 13, 8.5, 0.5, 1.2, 3.4, { n: 10 }).cyl('gR', 13, 8.5, 3.9, 0.9, 0.4, { n: 8 }); if (i) { rungs(b, 'dark', 9, -5, 1, 3.55, 2.8, 8.4); rungs(b, 'dark', -5, 9, 1, 3.55, 2.8, 8.4); ladder(b, 'y', 0, 4.9, 9, 9); }
    },
    power(b, i) {
      windows(b, 'y', -3, 6.5, 2.8, 5); rail(b, -3, -3, 8.4, 16, 16); for (const y of [6.5, 9.5]) for (const z of [7.2, 8.5, 9.8]) b.cyl('dark', 9.5, y, z, 1.4, 0.4, { n: 10 }); b.box('haz:haz', 9.5, 11.6, 2.2, 4, 0.4, 1.6).box('gA', 12.1, 8, 4, 0.4, 3, 0.8); pipe(b, 4, 4.6, 9.2, 5, 30, 0.45, 'dark');
      if (i < 2) { ring(b, 'gA', -3, -3, 13, 6.1, 12, 0.7, 0.6); fan(b, 3, 3, 8.4, 1.9); fan(b, -9, 3, 8.4, 1.9); } if (i === 1) { rungs(b, 'dark', 8, -9, 1.5, 4.7, 5, 14); b.cyl('haz:haz', 8, -9, 14.4, 4.1, 1.4); } if (i) for (const x of [-7.5, 2.5]) windows(b, 'y', x, 12.4, 4, 2, 'gA'); if (i > 1) { ring(b, 'gC', -3, -3, 9.2, 7.6, 16, 0.7, 0.9, 11); b.cyl('white', -3, -3, 24.4, 1.2, 1.2, { n: 10 }); rungs(b, 'dark', 9, -10, 1.5, 3.95, 4, 12); }
    },
    barracks(b, i) {
      windows(b, 'y', 8.6, 5.1, 6, 3); windows(b, 'x', -8.4, 13.1, 2.6, 3); windows(b, 'x', 1, 13.1, 2.6, 3); each([[-9], [1]], (x) => { b.box('haz:haz', x, 8, 1.4, 6, 3.6, 0.2); for (const e of [-3.8, 3.8]) lamp(b, x + e, 6.6, 1.5, 'gG', 3.4); }); for (const x of [-13, -6, 1, 8, 12.6]) b.box('hull', x, -4, 10.6, 0.7, 17, 1.6, { iy: 2 }); vent(b, 5, -4, 14.4, 2); vent(b, -4, -4, 14.4, 2); ladder(b, 'x', -11.6, 13.3, 1.5, 9);
      if (i) { windows(b, 'x', -5, 12.6, 12, 4); for (const x of [6, 10]) b.box('hull', x, 1.7, 10.6, 0.6, 0.6, 10); rail(b, 8, -5, 21.8, 9, 13, 'hull'); } if (i > 1) { rail(b, -9, -5, 21.8, 9, 13, 'hull'); fan(b, -9, -7, 21.8, 2.4); fan(b, -9, -1.6, 21.8, 2.4); b.box('dark', -0.5, 0.2, 19.6, 5.4, 0.5, 0.6).box('dark', -0.5, 0.2, 22, 5.4, 0.5, 0.6); }
    },
    factory(b, i) {
      b.box('dark', -3, 7.8, 2, 0.5, 0.5, 8.6); for (const z of [4, 6.4, 8.8]) b.box('hull', -3, 7.7, z, 14.6, 0.5, 0.35); for (const x of [-11.8, 5.8]) lamp(b, x, 8.8, 0, 'gA', 5); b.box('haz:haz', -3, 17.2, 0.4, 15, 0.8, 0.8); for (const x of [-9, 3]) b.box('haz', x, 13, 0.7, 0.6, 8, 0.4);
      windows(b, 'x', -5, 11.1, 9.6, 6); door(b, 'x', -13, 11.1, 1.5, 3, 4.4); ladder(b, 'x', 4, 11.2, 1.5, 11); rungs(b, 'dark', -12, -12, 12, 2.5, 3, 10); if (!i) { fan(b, 2, -5, 15.5, 2.6); fan(b, -5, -5, 15.5, 2.6); } for (let x = -15; x < 11; x += 4.3) b.box('hull', x, -5, 12.6, 0.6, 22, 1.7, { iy: 5 });
      if (i) { rail(b, -7, -7, 22.2, 11, 12, 'hull'); for (const y of [-14, 12]) for (const z of [4, 9, 14]) b.box('dark', 14.5, y, z, 2.3, 2.3, 0.5); if (i === 1) fan(b, -7, -7, 22.2, 3); } if (i > 1) { windows(b, 'x', -7, 10.6, 18, 5); rail(b, 5, -7, 26.4, 11, 15, 'hull'); rungs(b, 'dark', 2, -11, 26, 2.35, 3, 8); rungs(b, 'dark', 8, -11, 26, 2.35, 3, 8); fan(b, 5, -3.5, 26.4, 2.4); }
    },
    airfield(b, i) {
      ring(b, 'haz', 3, 3, 6.4, 10.3, 24, 1.3, 0.2, 4); ring(b, 'gG', 3, 3, 6.3, 11.2, 12, 0.6, 0.5, 15); ring(b, 'hull', 3, 3, 2, 13, 16, 0.6, 3); windows(b, 'x', -10, -5.3, 8, 4); door(b, 'y', -12.6, -3.4, 1.5, 2.6, 4.2); rail(b, -11, -10, 14.7, 11, 13, 'hull'); ladder(b, 'y', -8, -3.3, 1.5, 12); ring(b, 'dark', -11, -10, 20.9, 4.75, 8, 0.4, 2.2);
      ladder(b, 'x', 6, 16, 1.5, 4.4); b.box('haz', 10, 14.5, 0, 2.6, 3.6, 1.6).box('dark', 10, 14.5, 1.6, 1.4, 2, 1); if (i) { windows(b, 'x', -12.5, 14.6, 5, 3); for (const x of [-2, 2, 6, 10]) b.box('hull', x + 1, -12.5, 11.7, 0.5, 7.8, 1.8, { iy: 2.6 }); for (const z of [3.5, 5.5, 7.5]) b.box('hull', 5, -7.6, z, 11.6, 0.4, 0.3); } if (i > 1) { b.box('dark', -8, 6, 8.2, 0.5, 11.4, 0.4); for (const y of [2, 6, 10]) b.box('dark', -7.8, y, 7, 0.6, 0.5, 3); rail(b, -12.5, 2, 16.7, 8, 8, 'hull'); door(b, 'x', 12, -8.4, 1.5, 3, 4); }
    },
    annex(b, i) { corners(6.6, (x, y) => b.box('hull', x, y, 6.4, 1.8, 1.8, 0.7).box('gA', x, y, 7, 0.7, 0.7, 0.4)); windows(b, 'x', 0, 7.8, 3, 4, 'gA'); pipe(b, -7, 8.6, 1.8, 14, 0, 0.5); if (i === 0) { fan(b, 1, 0, 10.5, 2.4); b.box('hull', 6.4, 0, 6.5, 1, 7, 1.6); } if (i === 1) for (const x of [-4, 0, 4]) b.box('dark', x, 0.2, 6.5, 0.7, 14, 0.8); if (i === 2) ring(b, 'gV', 0, 0, 8.2, 6.4, 12, 0.7, 0.5); },
    academy(b, i) {
      windows(b, 'x', -8.5, -3.4, 5, 3); rail(b, -8, -4, 10.7, 9, 18, 'hull'); fan(b, -8, 1, 10.7, 2.4); for (let x = -3; x < 13; x += 3) b.box('haz', x, 12.2, 2.3, 0.4, 0.4, 1.4); b.box('haz', 4, 12.2, 3.6, 16.4, 0.3, 0.3); for (const y of [-1.5, 2, 5.5, 9]) b.box('haz', 12.2, y, 2.3, 0.3, 0.4, 1.4); b.box('haz', 12.2, 4, 3.6, 0.3, 15, 0.3); each([[3, 9], [8, 9], [3, 3]], (x, y) => b.cyl('gR', x + 0.7, y, 6.7, 0.9, 0.3, { pitch: 90, n: 10 })); lamp(b, -2.6, 11.4, 2.3, 'gA', 6); lamp(b, 11.6, -1.6, 2.3, 'gA', 6);
      if (i) { windows(b, 'y', 5, -5.3, 4, 6); windows(b, 'x', -9, 12.7, 8, 2); rail(b, 5, -9, 14.7, 15, 7, 'hull'); } if (i > 1) { for (const z of [16, 18.4]) b.box('dark', -8, -4.4, z, 4.4, 0.6, 0.4); vent(b, 9, -9, 20.9, 2); vent(b, 1, -9, 20.9, 2); }
    },
    armory(b, i) {
      windows(b, 'x', -2, 8.1, 3, 6, 'gA'); rail(b, -2, -2, 10.8, 14, 14); for (const x of [-7, 3]) lamp(b, x, 9.6, 1.5, 'gA', 4.6); rungs(b, 'dark', -7, -7, 10.8, 2.8, 2.6, 7.6); b.box('hull', 10.5, 5.6, 4.2, 1, 1, 1).cyl('dark', 13, 4, 0, 1.4, 2.6, { n: 10 }).cyl('gA', 13, 4, 2.6, 1, 0.2, { n: 10 }).box('rust', 5, 11, 0, 3, 2, 1.6).box('hull', 5, 11, 1.6, 2.4, 0.5, 0.6); if (!i) { fan(b, 1.5, -1.5, 10.8, 2.8); vent(b, 2, -7, 10.8, 2); }
      if (i) { windows(b, 'x', -2, 6.6, 14, 4, 'gA'); for (const y of [-9, 1]) for (const z of [5, 10, 15]) b.box('dark', 9.5, y, z, 2.3, 2.3, 0.4); b.box('dark', 9.5, -4, 12, 0.5, 0.5, 6.6).box('hull', 9.5, -4, 10.6, 2.4, 3, 1.6); if (i === 1) fan(b, 2, -2, 19.2, 3); } if (i > 1) { ring(b, 'dark', 2, -2, 21, 4.8, 12, 0.5, 2); rungs(b, 'dark', -7, 3, 10.8, 2.8, 2.8, 10); }
    },
    lab(b, i) {
      ring(b, 'gC', 0, 0, 4, 12.05, 32, 0.9, 1, 5.6); ring(b, 'hull', 0, 0, 1.6, 12.4, 16, 0.7, 5.6); for (const x of [-4, 4]) lamp(b, x, 13.4, 0, 'gC', 4); b.box('conc', 0, 13.8, 0, 7, 3, 0.8); ring(b, 'dark', 0, 0, 17, 6.3, 16, 0.4, 1.2); pipe(b, -9, 5, 9.6, 8, -30, 0.55); pipe(b, 5, -9, 9.6, 8, 120, 0.55); ladder(b, 'x', -6.8, 11.8, 1.6, 6);
      if (!i) { ring(b, 'white', 0, 0, 18, 4, 8, 0.4, 2); fan(b, 7.4, 4, 8.8, 1.8); fan(b, 3, 8, 8.8, 1.8); } else { each([[-9, 7], [7, -9]], (x, y) => { b.cyl('dark', x, y, 11.6, 4.3, 0.6, { n: 16 }); ring(b, 'gC', x, y, 8.6, 4.15, 10, 0.7, 0.8); }); ring(b, 'dark', 0, 0, 27.2, 4.6, 12, 0.4, 0.9); fan(b, 7, 7, 8.8, 1.9); }
    },
    radar(b, i) { windows(b, 'y', -4.8, 7.2, 4.4, 1, 'gG'); corners(5.4, (x, y) => b.box('hull', x, y, 6.2, 1.6, 1.6, 0.7)); b.box('dark', 7.6, -4.4, 0.5, 2, 3, 3.6).box('gG', 8.7, -4.4, 2.4, 0.3, 1.8, 0.8); pipe(b, -7, 7.4, 2.2, 13, 0, 0.4, 'dark'); if (i < 2) { ladder(b, 'y', 0, 2.9, 6.5, i ? 12 : 7.6); b.box('dark', 0, 0, i ? 13 : 11, 5.6, 5.6, 0.5); if (i) rail(b, 0, 0, 13.4, 5.6, 5.6); } else { ring(b, 'gG', 0, 0, 13, 5.3, 12, 0.6, 0.6); ladder(b, 'y', 0, 5.8, 6.5, 8); } },
    repair(b, i) { ring(b, 'gA', 0, 0, 3.7, 10.2, 16, 0.6, 0.4, 11); ring(b, 'hull', 0, 0, 1.2, 13, 16, 0.7, 2); windows(b, 'x', -10, -7.4, 5.4, 2, 'gC'); windows(b, 'y', -10, -7.4, 5.4, 2, 'gC'); ladder(b, 'x', 0, 13.4, 0, 3); b.cyl('cop', 11, 9, 1.5, 1.3, 4, { n: 12 }).cyl('dark', 11, 9, 5.5, 0.6, 0.7, { n: 8 }).cyl('cop', 13.2, 7, 1.5, 1.3, 4, { n: 12 }).cyl('dark', 13.2, 7, 5.5, 0.6, 0.7, { n: 8 }).box('rust', 8, 12.4, 1.5, 3.4, 2, 1.6).box('hull', 8, 12.4, 3.1, 3.4, 2, 0.3); if (i) { windows(b, 'x', -10, 12.6, 5.4, 2, 'gC'); vent(b, 2.6, -12, 8.5, 2); vent(b, -2.6, -12, 8.5, 2); } if (i > 1) { windows(b, 'y', 0, -9.4, 15, 4, 'gG'); for (const y of [-10, -5, 0]) b.box('dark', 0, y, 22.8, 6.2, 0.5, 0.4); } },
    shield(b, i) { ring(b, 'gC', 0, 0, 3.4, 8, 18, 0.8, 0.7, 10); ring(b, 'dark', 0, 0, 1.4, 8.6, 12, 0.7, 2, 15); for (let k = 0; k < 3; k++) { const a = k * 120 + 90; pipe(b, ...along(0, 0, 2, a, 0, 6.5), 4, a, 0.7); b.box('hull', ...along(0, 0, 0, a, 0, 11), 2.2, 2.6, 2.8, { yaw: a }).box('gC', ...along(0, 0, 1.4, a, 0, 12.1), 0.3, 1.4, 0.7, { yaw: a }); } b.cyl('hull', 0, 0, 6.6, i ? 4.6 : 3.2, 0.7, { n: 12 }); ring(b, 'gC', 0, 0, 7, i ? 4.4 : 3, 8, 0.5, 0.6); if (i) rungs(b, 'dark', 0, 0, 6.7, i > 1 ? 4.15 : 3.55, 1.6, 5); },
    wall(b, i) { const h = [6, 9, 11][i]; each([[-11.5], [11.5]], (x) => { if (!i) { for (const e of [-3.4, 0, 3.4]) b.box('dark', x + e, 1.5, 0, 0.6, 0.6, 6.6); b.box('hull', x, 1.6, 4.4, 9, 0.4, 0.6); } else { for (const e of [-3, 3]) b.box('dark', x + e, 2.7, 1, 0.7, 0.6, h - 2); rail(b, x, 0, h + 1.2, 8, 4, 'hull'); } }); each([[-6], [6]], (x) => { b.box('haz:haz', x, 3.3, 1, 3.4, 0.5, 1.8).box(i > 1 ? 'gC' : 'gA', x, 3.3, h + 1.6, 1.4, 0.5, 1.2); for (const e of [-1.6, 1.6]) b.box('hull', x + e, 3.2, 3.6, 0.5, 0.5, h - 3); }); if (i < 2) { b.box('dark', 0, 0.9, 0.5, 0.4, 0.4, h - 1); for (const e of [-3, 3]) b.box('hull', e, 0.9, 0.5, 0.5, 0.4, h - 1); } },
    bunker(b, i) { ring(b, 'dark', 0, 0, 2, 11.6, 8, 1, 4.4, 22.5); b.box('gR', 0, 11.5, 4.2, 6, 0.4, 0.5).box('gR', 11.5, 0, 4.2, 0.4, 6, 0.5).box('hull', 0, 10.6, 5.5, 9, 2, 0.6).box('hull', 10.6, 0, 5.5, 2, 9, 0.6); for (const x of [-2, 2]) { barrel(b, 'dark', x, 10, 4.5, 0.5, 3.4, 90); barrel(b, 'dark', 10, x, 4.5, 0.5, 3.4, 0); } each([[8, 11], [10.4, 9.4], [12, 7]], (x, y) => b.box('soil', x, y, 0, 2.8, 1.7, 1.2, { yaw: -45, in: 0.3 }).box('soil', x, y, 1.2, 2.4, 1.5, 1, { yaw: -45, in: 0.3 })); if (!i) { b.box('hull', 0, 0, 11.2, 2.4, 0.5, 0.5); vent(b, -5, 2, 9, 1.8); ant(b, -4, -4, 9, 7); } if (i) { ring(b, 'dark', 0, 0, 9.4, 7.3, 16, 0.4, 3); ring(b, 'gA', 0, 0, 15, 5, 8, 0.6, 0.4); } },
    turret(b, i, t) { const a = t * 360; ring(b, 'haz', 0, 0, 0.6, 8, 16, 1.2, 1.2, 11); ring(b, 'dark', 0, 0, 3, 6.8, 8, 0.8, 0.8, 22.5); const z = [8, 9, 11][i], w = [9, 12, 10][i], h = [6, 6.5, 7][i], at = (k, s, q) => { const [x, y] = along(0, 0, 0, a, 0, k), r = a / 57.2958; return [x - Math.sin(r) * s, y + Math.cos(r) * s, z + q]; }; for (const s of [-1, 1]) b.box('dark', ...at(-1, s * (w / 2 - 0.2), 1.6), 5, 0.6, 2.6, { yaw: a }).box('gA', ...at(1.6, s * (w / 2 - 0.05), 2.2), 1.2, 0.5, 0.8, { yaw: a }).box('hull', ...at(-2, s * 2.9, h + 0.1), 5, 0.5, 0.9, { yaw: a }); b.box('dark:grill', ...at(-5.8, 0, 1.4), 1.2, w * 0.6, 3.4, { yaw: a }).box('gC', ...at(3.6, i ? 0 : 2.6, h - 1.6), 0.6, 1.6, 0.8, { yaw: a }); b.cyl('dark', ...at(-3.6, -2, h), 0.25, 5, { n: 6 }).dome('gR', ...at(-3.6, -2, h + 5), 0.5, 0.5, { full: true }); },
    flak(b, i, t) { const a = t * 360, z = [8, 9, 11][i], at = (k, s, q) => { const [x, y] = along(0, 0, 0, a, 0, k), r = a / 57.2958; return [x - Math.sin(r) * s, y + Math.cos(r) * s, z + q]; }; corners(5.6, (x, y) => b.box('hull', x, y, 3, 1.8, 1.8, 1.4).box('gA', x, y, 4.4, 0.6, 0.6, 0.4)); windows(b, 'y', 0, 6.6, 1.8, 3, 'gR'); windows(b, 'x', 0, 6.6, 1.8, 3, 'gR'); b.box('dark', ...at(0, 0, 1), 5.2, 4.2, 0.4, { yaw: a }).box('gC', ...at(2.5, 0, 3), 0.4, 2, 1, { yaw: a }).box('dark:grill', ...at(-2.6, 0, 1.6), 0.5, 3, 3, { yaw: a }); for (const s of i ? [-4.2, 4.2] : [4.2]) { const [x, y, q] = at(-3.5, s, 1); b.box('white', ...along(x, y, q, a, 40, 7), 5.2, 4.2, 0.6, { yaw: a, pitch: 50 }).box('dark', ...along(x, y, q, a, 40, 3), 5.2, 4.2, 0.4, { yaw: a, pitch: 50 }); } },
    siege(b, i, t) { const a = t * 360, r = [2.2, 2.9, 3.4][i], at = (k, s, q) => { const [x, y] = along(0, 0, 0, a, 0, k), g = a / 57.2958; return [x - Math.sin(g) * s, y + Math.cos(g) * s, q]; }; ring(b, 'dark', 0, 0, 1, 12.2, 16, 1, 2, 11); ring(b, 'gA', 0, 0, 5.1, 9.2, 12, 0.7, 0.4, 15); ladder(b, 'y', 0, 13, 0, 4.4); for (const s of [-1, 1]) { b.box('dark', ...at(-3, s * (2.4 + r * 1.6), 9), 7, 0.7, 3.4, { yaw: a }); for (const k of [-5, -3, -1]) b.box('hull', ...at(k, s * (2.6 + r * 1.6), 9.6), 0.6, 0.7, 2.2, { yaw: a }); b.box('gA', ...at(2.4, s * (2.4 + r * 1.6), 10.4), 1, 0.6, 1, { yaw: a }); } b.box('dark', ...at(-6.4, i > 1 ? 2.8 : 0, 15), 2.2, 2.2, 1.4, { yaw: a }).box('gC', ...at(-5.2, i > 1 ? 2.8 : 0, 15.4), 0.3, 1.5, 0.7, { yaw: a }); b.cyl('dark', ...at(-8, -2.4, 14), 0.25, 6, { n: 6 }).dome('gR', ...at(-8, -2.4, 20), 0.5, 0.5, { full: true }); const s = [...at(1, 0, 0).slice(0, 2), 13], len = [17, 20, 24][i]; for (const k of [0.56, 0.72]) barrel(b, 'hull', ...along(...s, a, 24, len * k), r + 0.35, 0.8, a, 24); },
    silo(b, i) { ring(b, 'gR', 1, 1, 6.3, 11.4, 16, 0.6, 0.5, 11); ring(b, 'hull', 1, 1, 1.8, 13.3, 16, 0.8, 3); windows(b, 'x', -11, -7.4, 8.6, 3, 'gR'); door(b, 'x', -13.4, -7.4, 1.5, 2.2, 4); rail(b, -12, -11, 13.8, 9, 9, 'hull'); vent(b, -10, -9, 13.8, 2); ladder(b, 'y', -9.4, -6.3, 1.5, 11); pipe(b, -8, -4, 2.6, 7, 50, 0.7); lamp(b, 14, 12, 1.5, 'gR', 4); lamp(b, 12, 14, 1.5, 'gR', 4); if (!i) for (const x of [-4, 6]) b.box('haz:haz', x, 1, 8.6, 1.6, 15, 0.3); if (i > 1) { for (const x of [-10, 12]) { ladder(b, 'y', x, -5.6, 5.5, 25); for (const z of [10, 16, 22, 28]) b.box('dark', x, -7, z, 2.7, 2.7, 0.4); } rail(b, 1, -7, 33, 24, 2.6, 'hull'); } },
  };

  // ---------- construction ----------
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const tierModel = (id, i, t) => { if (M[id].grow) return building(id, i - 1, i, 1, t); const b = new P3D.Model(), d = M[id]; slab(b, d, 1.5); d.make(b, i, t); if (PLUS[id]) PLUS[id](b, i, t); return b; };
  function slab(b, d, h) { const [w, l] = d.slab || [d.r * 2, d.r * 2]; if ((d.r > 8 && !d.prop) || d.slab) b.box('conc:panel', 0, 0, 0, w, l, h, { in: 0.4 }); }
  function crane(b, d, H, p) { const x = -d.r - 1, y = d.slab ? -8 : -d.r + 3, h = H + 9, a = 30 + 50 * Math.sin(p * 9), e = along(x, y, h - 2, a, 0, d.r * 1.3);
    b.box('haz:haz', x, y, 0, 2, 2, h); b.box('haz', ...along(x, y, h - 3, a, 0, d.r * 0.6), d.r * 2, 1.4, 1.4, { yaw: a }); b.box('dark', ...along(x, y, h - 5, a, 0, -4), 3, 3, 3, { yaw: a }); b.box('dark', e[0], e[1], h - 9, 0.7, 0.7, 7); b.box('gird', e[0], e[1], h - 10.5, 5, 1.6, 1.6, { yaw: a }); }
  // from: -1 builds from nothing, otherwise the tier being upgraded. p: 0-1 progress. Returns a model; .cut is the height being worked on.
  function building(id, from, to, p, t = 0) {
    const d = M[id]; if (d.grow) { const b = new P3D.Model(), v = p >= 1 ? to + 1 : from + 1 + p; d.grow(b, v, t); b.cut = b.height() * 0.6; b.work = p < 1; b.plant = true; return b; } /* a plant (grove.js) */ const full = tierModel(id, to, t); if (p >= 1) return full;
    const b = new P3D.Model(), H = full.height(), [w, l] = d.slab || [d.r * 2, d.r * 2]; let news = full.prims;
    if (from < 0) {
      corners(1, (sx, sy) => b.box('haz:haz', sx * w / 2, sy * l / 2, 0, 1.4, 1.4, 4).light(sx * w / 2, sy * l / 2, 5, 'gA', 0.8));
      if (p < 0.2) { b.box('soil', 0, 0, 0, w - 2, l - 2, 0.8); for (const s of [1, -1]) b.box('team', 0, s * l / 2, 2.4, w, 0.5, 0.8).box('team', s * w / 2, 0, 2.4, 0.5, l, 0.8); }
      if (d.dig && p < 0.45) { // spoil heaps, and a drill turning in the shaft until it is deep enough
        const g = clamp(p / 0.25); each([[-13, 13, 6], [13.5, -13, 7], [18.5, -6, 5], [-6, 18, 4.5]], (x, y, r) => b.cyl('rust', x, y, 0, r * (0.5 + g / 2), r * g + 0.8, { n: 11, top: 0.8 }).cyl('soil', x + 2, y + 2, 0, r * 0.7 * (0.5 + g / 2), r * 0.55 * g + 0.5, { n: 9, top: 0.6 }));
        if (p < 0.4) { const z = -d.dig.depth * g; b.cyl('hull', d.dig.x, d.dig.y, z + 4, 0.9, 11 - z).down().cyl('haz:haz', d.dig.x, d.dig.y, z + 0.5, 1.2, 6, { top: 4.2 }).down().box('hull:panel', d.dig.x, d.dig.y, 15, 4.5, 4.5, 4).down().box('team', d.dig.x, d.dig.y, 19, 3, 3, 1).down(); b.box('haz', -10, 1, 0, 1.6, 1.6, 17).box('haz', 1, -10, 0, 1.6, 1.6, 17).box('haz', -4.5, 1, 16, 11, 1.4, 1.4).box('haz', 1, -4.5, 16, 1.4, 11, 1.4); }
      }
      if (!d.dig) { crate(b, -w / 4, l / 4 - 1); crate(b, w / 4, -l / 4 + 1, 'cop'); } if (p > 0.15) { const g = clamp((p - 0.15) / 0.1); b.box('conc:panel', 0, 0, 0, w * g, l, 1.5); for (let x = -w / 2 + 3; x < w / 2 && p < 0.35; x += 5) for (let y = -l / 2 + 3; y < l / 2; y += 5) if (x < w * (g - 0.5)) b.box('gird', x, y, 1.5, 0.8, 0.8, 3); }
      news = news.slice(1);
    } else { const old = tierModel(id, from, t), keys = new Set(old.prims.map((q) => q.key)); b.prims.push(...old.prims); news = news.filter((q) => !keys.has(q.key)); }
    const lo = from < 0 ? 1.5 : Math.min(...news.map((q) => Math.max(0, q.T[2])), H * 0.6), at = (k) => lo + (H - lo) * k + 0.01;
    const wire = at(clamp(from < 0 ? (p - 0.28) / 0.34 : p / 0.55)), solid = at(from < 0 ? clamp((p - 0.45) / 0.53) : clamp((p - 0.25) / 0.73));
    const started = from < 0 ? p > 0.3 : p > 0.02;
    if (started) for (const q of news) { const z0 = q.T[2] - (q.ell || q.sp ? q.R : 0); if (solid > lo + 0.1 && z0 < solid) b.take(q, q.inside ? -99 : 0, solid, false); if (wire > solid && z0 < wire && q.top > solid && !(d.dig && from < 0 && q.R > 8 && z0 < 6.4)) b.take(q, solid, wire, true); }
    if (p < 0.97) crane(b, d, H * 0.85, p);
    if (d.dig) { // dig first, then line the shaft from the bottom up; its doors and missile come last
      const up = from >= 0, open = up ? p > 0.08 : p < 0.9;
      if (open) {
        const o = b.hole = { ...d.dig, z: up ? 6.5 : p < 0.16 ? 0.8 : started ? Math.max(1.5, Math.min(6.5, solid)) : 1.5, depth: up ? d.dig.depth : 1 + (d.dig.depth - 1) * clamp((p - 0.02) / 0.24), lining: up ? 1 : clamp((p - 0.3) / 0.3) };
        if (!up) o.r *= 0.55 + 0.45 * clamp(p / 0.12);
        b.prims = b.prims.filter((q) => q.inside || Math.hypot(q.T[0] - o.x, q.T[1] - o.y) > o.r || (q.R > 3 && q.T[2] < 6.4) || q.T[2] >= 12);
      }
      b.dug = !up && p < 0.3;
    }
    b.cut = started ? Math.min(H, solid) : 1.5; b.work = true; return b;
  }

  // ---------- sprites ----------
  const FRAMES = 24, DIRS = 32, REST = 100, cache = new Map(), stage = new Map(), recent = new Map(), waiting = new Set();
  const moving = (id) => !!M[id].sways || !!M[id].make && /\bt\b/.test(M[id].make.toString().slice(12)); // models that use t have moving parts
  const MOVES = Object.fromEntries(Object.keys(M).map((k) => [k, moving(k)]));
  const turns = (id, tier) => M[id].aim != null && tier >= M[id].aim;
  // The facing (degrees) that points from a building towards a spot dx, dy pixels away on the map. Undoes the slanted view.
  const aimAt = (dx, dy) => (Math.atan2(dy - dx / 2, dy + dx / 2) * 180 / Math.PI + 360) % 360;
  // Turn from one facing towards another, the short way round, by at most `step` degrees.
  const turn = (a, to, step) => { const d = ((to - a + 540) % 360) - 180; return (a + Math.max(-step, Math.min(step, d)) + 360) % 360; };
  // state: { id, from, to, p, aim }. aim: the facing in degrees; without it, finished guns slowly scan all round.
  // For other moving buildings, time in seconds picks the frame.
  function sprite(s, color, time = 0) {
    const gun = turns(s.id, s.to), n = gun ? DIRS : FRAMES;
    const f = gun ? Math.round((s.aim ?? (s.p >= 1 ? time * 40 : REST)) / 360 * n) % n : s.p >= 1 && MOVES[s.id] && M[s.id].aim == null ? Math.floor(time / 6 * n) % n : 0, key = [s.id, s.from, s.to, s.p, color, f].join();
    let v = cache.get(key); if (v) { stage.set([s.id, s.from, s.to, color].join(), v); return v; }
    const kind = [s.id, s.from, s.to, s.p, color].join(), args = [s.id, s.from, s.to, s.p, f / n, color], keep = (q) => { if (cache.size > 1200) { cache.clear(); recent.clear(); } waiting.delete(key); cache.set(key, q); if (!recent.has(kind)) recent.set(kind, []); recent.get(kind)[f] = q; };
    const site = [s.id, s.from, s.to, color].join(), was = stage.get(site), show = (q) => { stage.set(site, q); return q; };
    const l = recent.get(kind) || (was && [was]); if (l && typeof POOL !== 'undefined' && POOL.live && POOL.on) { // drawn in the background; meanwhile, the nearest one there is
      if (!waiting.has(key)) { waiting.add(key); POOL.ask({ kind: 'building', args, done: keep, fail: () => waiting.delete(key) }); }
      for (let i = 1; i <= n / 2; i++) { const o = l[(f + i) % n] || l[(f - i + n) % n]; if (o) return o; }
      if (l[f]) return l[f]; // one going up keeps its last look until the next is drawn
    }
    v = paint(...args); keep(v); return show(v);
  }
  function paint(id, from, to, p, t, color) { const m = building(id, from, to, p, t), v = P3D.render(m, color); v.m = { plant: m.plant, lights: m.lights, smokes: m.smokes, cut: m.cut, work: m.work, dug: m.dug }; return v; }
  const rgb = (c, a) => `rgba(${c.join()},${a})`;
  // Draws a building standing on (x, y), with its lights, smoke and welding sparks.
  function builder(color, f) { // the little four-rotor drone that welds
    const key = 'builder' + color + f; let v = cache.get(key); if (v) return v; const b = new P3D.Model();
    b.box('haz', 0, 0, 0, 2.6, 2.6, 1.3, { in: 0.3 }).box('team', 0, 0, 1.3, 1.6, 1.6, 0.4).box('gC', 1.2, 1.2, 0.3, 0.8, 0.8, 0.6).cyl('dark', 0, 0, -1.2, 0.35, 1.2, { n: 6 });
    corners(2.3, (x, y) => b.box('dark', x * 0.6, y * 0.6, 0.6, 2.4, 0.5, 0.4, { yaw: x * y > 0 ? 45 : -45 }).cyl('hull', x, y, 0.4, 0.5, 0.9, { n: 6 }).box('white', x, y, 1.4, 2.6, 0.45, 0.2, { yaw: f * 60 + x * 9 })); v = P3D.render(b, color, { shadow: false }); cache.set(key, v); return v;
  }
  const half = (v) => Math.round(v * P3D.FINE) / P3D.FINE;
  function draw(g, s, color, x, y, time) {
    const v = sprite(s, color, time), m = v.m, work = m.work && !s.idle /* nobody is working on it */; x = half(x); y = half(y); g.drawImage(v.cv, x - v.ox, y - v.oy, v.w / P3D.FINE, v.h / P3D.FINE);
    const dot = (X, Y, c, w = 1) => { g.fillStyle = c; g.fillRect(half(X), half(Y), w, w); };
    for (const l of m.lights) { const on = ((time + l.x * 0.13) / l.every) % 1; if (on > 0.55) continue; const [a, b] = P3D.project(l.x, l.y, l.z), c = P3D.GLOW[l.c]; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) dot(x + a + i, y + b + j, rgb(c[1], 0.45)); dot(x + a, y + b, rgb(c[2], 1)); }
    for (const q of m.smokes) for (let k = 0; k < 6; k++) { const a = (time * 0.35 + k / 6 + q.x * 0.07) % 1, [u, w] = P3D.project(q.x, q.y, q.z), c = [[150, 145, 150], [130, 235, 110], [220, 220, 230]][q.c]; dot(x + u + a * 6 + Math.sin(a * 7 + k) * 1.5, y + w - a * 15, rgb(c, 0.5 * (1 - a)), a > 0.35 ? 3 : 2); }
    if (work && m.plant) { for (let k = 0; k < 14; k++) { const a = (time * 0.45 + P3D.hash(k, 1, 3)) % 1, r = M[s.id].r, c = k * 2.4 + a * 3; dot(x + Math.cos(c) * r * 1.1 * (1 - a * 0.6), y + Math.sin(c) * r * 0.55 * (1 - a * 0.6) - a * (m.cut + 14), k % 3 ? `rgba(116,240,90,${0.9 * (1 - a)})` : `rgba(255,240,168,${1 - a})`, k % 4 ? 1 : 1.5); } return; } // light rises round something that grows
    if (work) for (let k = 0; k < 2; k++) { // builder drones circle the work, welding with a flickering beam
      const a = time * 0.9 + k * Math.PI, R = M[s.id].r * 0.75, [u, w] = P3D.project(Math.cos(a) * R, Math.sin(a) * R, m.cut + 9 + Math.sin(time * 3 + k) * 1.5), X = half(x + u), Y = half(y + w);
      if (Math.sin(time * 5 + k * 2) > -0.2) for (let j = 2; j < 9; j++) dot(X + (x - X) * j * 0.05, Y + j, j % 2 ? '#d8ffff' : '#4fdcff');
const v = builder(color, Math.floor(time * 20) % 3); g.drawImage(v.cv, X - v.ox, Y - v.oy, v.w / P3D.FINE, v.h / P3D.FINE);
    }
    if (work) { const n = Math.floor(time * 3), r = M[s.id].r * 0.6; for (let k = 0; k < 2; k++) { if (P3D.hash(n, k, 5) < 0.4) continue; const X = (P3D.hash(n, k, 1) - 0.5) * 2 * r, [a, b] = P3D.project(X, r * (k ? 1 : 0.4), m.cut), f = (time * 3) % 1; for (let j = 0; j < 6; j++) dot(x + a + (P3D.hash(n, j, 3) - 0.5) * 12 * f, y + b + f * f * 9 - P3D.hash(n, j, 4) * 5 * f, m.dug ? (j % 2 ? '#86704f' : '#554332') : j % 2 ? '#fff6c0' : '#ffb43c'); } }
  }
  // The nine steps of a building's life, in order
  const STAGES = [['Marked out', -1, 0, 0.1], ['Foundation', -1, 0, 0.27], ['Frame', -1, 0, 0.5], ['Cladding', -1, 0, 0.76], ['tier', -1, 0, 1], ['Upgrading', 0, 1, 0.5], ['tier', 0, 1, 1], ['Upgrading', 1, 2, 0.5], ['tier', 1, 2, 1]]
    .map(([label, from, to, p]) => ({ label, from, to, p }));
  const GROWTH = ['Seed', 'Sprout', 'Sapling', 'Young'], HATCH = ['Egg', 'Hatched', 'Half grown', 'Young'], label = (id, s) => (!M[id].grow || s.label === 'tier' ? s.label : s.label === 'Upgrading' ? 'Growing' : (M[id].bug ? HATCH : GROWTH)[STAGES.indexOf(s)]);
  function join(more) { Object.assign(M, more); for (const k in more) MOVES[k] = moving(k); } // grove.js adds the Overgrowth's, swarm.js the Swarm's
  return { get ids() { return Object.keys(M).filter((k) => !M[k].prop); }, join, label, plant: (id) => (M[id].grow ? (M[id].bug ? 'bug' : 'plant') : ''), draw, sprite, paint, building, STAGES, size: (id) => M[id].r, turns, aimAt, turn };
})();
