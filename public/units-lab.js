// The Units page: each robot's body and top working separately, every direction, and a large view you can drive.
'use strict';
(async () => {
  const $ = (id) => document.getElementById(id), C = (await (await fetch('/content.json')).json()).units, FORCES = { robots: 'Robots', overgrowth: 'The Overgrowth', swarm: 'The Swarm' }, S = ['idle', 'move', 'attack', 'both', 'die'];
  const color = () => SHARED.COLORS[+$('team').value], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const names = (d) => ({ idle: 'Idle', move: 'Moving', attack: d.action || 'Attacking', both: 'Move + ' + (d.action || 'attack').toLowerCase(), die: 'Destroyed' });
  const W = 62, H = 62, DW = 45, DH = 54, rows = [], mouse = { cv: null, x: 0, y: 0 };
  addEventListener('mousemove', (e) => { const c = e.target.tagName === 'CANVAS' ? e.target : null; mouse.cv = c; if (c) { mouse.x = e.offsetX / c.clientWidth * c.width / FINE; mouse.y = e.offsetY / c.clientHeight * c.height / FINE; } });
  addEventListener('scroll', () => { mouse.cv = null; });
  const FINE = 2, size = (c, w, h) => { c.width = w * FINE; c.height = h * FINE; const g = c.getContext('2d'); g.scale(FINE, FINE); g.imageSmoothingEnabled = false; }; // canvas pixels per map unit
  const canvas = (w, h, z) => { const c = el('canvas'); c.style.width = w * z + 'px'; size(c, w, h); return c; };
  const feet = (id, h) => h - 14 + (UNITS.def[id].alt ? 4 : 0); // where the ground spot sits in a cell

  // one tab for each force; the address remembers which (#swarm), so it can be shared and survives a refresh
  const TABS = [...new Set(Object.values(C).map((d) => d.force))], tabs = {}, panels = {}, show = (k, focus) => { for (const q of TABS) { const on = q === k; tabs[q].setAttribute('aria-selected', on); tabs[q].tabIndex = on ? 0 : -1; panels[q].classList.toggle('hidden', !on); } if (focus) tabs[k].focus(); scrollTo(0, 0); }, go = (k, focus) => { history.replaceState(null, '', '#' + k); show(k, focus); }, pick = () => { const k = location.hash.slice(1); show(tabs[k] ? k : TABS[0]); };
  for (const k of TABS) { const b = tabs[k] = el('button', 'tab', FORCES[k] || k), p = panels[k] = el('div'); b.id = 'tab-' + k; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel-' + k); b.onclick = () => go(k); p.id = 'panel-' + k; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); $('tabs').append(b); $('rows').append(p); }
  $('tabs').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = TABS.findIndex((k) => tabs[k].getAttribute('aria-selected') === 'true'); go(TABS[(i + d + TABS.length) % TABS.length], true); }; addEventListener('hashchange', pick); pick();

  $('todoHead').classList.toggle('hidden', Object.keys(C).every((k) => UNITS.ids.includes(k)));
  Object.keys(C).forEach((k, i) => {
    const d = C[k]; if (!UNITS.ids.includes(k)) { const c = el('div', 'card'); c.append(el('b', '', d.name), d.does, el('div', 'like', `${d.at}, level ${d.level}`)); $('todo').append(c); return; }
    const box = el('section', 'brow'), head = el('div', 'bhead'), line = el('div', 'uline'), n = UNITS.def[k].r > 11 ? 12 : 16, dw = n === 12 ? 60 : DW, dh = n === 12 ? 68 : DH, info = el('dl', 'info');
    head.append(el('h2', '', d.name), el('span', 'grp', d.at + ', level ' + d.level), el('span', 'does', d.does));
    const w = d.weapon; for (const [n, v] of [['Health', d.health + (d.armour ? `, armour ${d.armour}` : '')], ['Attacks', d.attacks], ['Weapon', !w ? 'None' : `${w.heal ? 'repairs ' + w.heal : w.damage}${w.bonus ? ' (+' + w.bonus + ' against armour)' : ''} every ${w.every} s, range ${w.range || 'touching'}`], ['Cost', `${d.ore} ore, ${d.oil} oil`], ['Bandwidth', d.bandwidth], ['Similar to', d.like]]) info.append(el('dt', '', n), el('dd', '', String(v)));
    const turn = { face: S.map(() => 100), aim: S.map(() => 100) }, a = canvas(W * 5, H, 3), b = canvas(dw * n, dh, 2), s1 = el('div', 'bstrip'), s2 = el('div', 'bstrip'), caps = el('div', 'caps five');
    S.forEach((s) => { const c = el('button', 'cap', names(d)[s]); c.onclick = () => open(k); caps.append(c); }); a.onclick = b.onclick = () => open(k);
    s1.append(a, caps); s2.append(b);
    rows.push({ k, n, dw, dh, box, a, b, turn, g: a.getContext('2d'), h: b.getContext('2d'), ga: TERRAIN.strip(W * 5, H, 100, i * 71), gb: TERRAIN.strip(dw * n, dh, 900, i * 83), on: false });
    line.append(s1, info); box.append(head, line, s2); panels[d.force].append(box);
  });
  const seen = new IntersectionObserver((l) => l.forEach((e) => { for (const r of rows) if (r.box === e.target) r.on = e.isIntersecting; })); rows.forEach((r) => seen.observe(r.box));

  // ---------- one robot, large: drive with the keys, aim with the mouse, shoot with the button ----------
  let big = null; const BW = 200, BH = 110, keys = {}, DRIVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  function open(k) {
    big = { k, dead: 0, x: BW / 2, y: BH * 0.65, face: 100, aim: 100, trigger: false }; const z = Math.max(2, Math.floor(Math.min((innerWidth - 80) / BW, (innerHeight - 230) / BH)));
    size($('bigCv'), BW, BH); $('bigCv').style.width = BW * z + 'px'; big.sky = TERRAIN.strip(BW, BH, 400, 600); $('bigName').textContent = C[k].name; $('split').textContent = UNITS.def[k].top || UNITS.def[k].plant ? '' : ' This one has no separate top: its whole body turns.';
    $('big').classList.remove('hidden');
  }
  const close = () => { big = null; $('big').classList.add('hidden'); };
  $('close').onclick = close; $('blow').onclick = () => { big.dead = big.dead ? 0 : last; };
  $('big').onclick = (e) => { if (e.target === $('big')) close(); }; $('bigCv').onmousedown = (e) => { e.preventDefault(); big.trigger = true; }; addEventListener('mouseup', () => { if (big) big.trigger = false; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); if (big && (DRIVE[e.code] || e.code === 'Space')) { keys[e.code] = true; e.preventDefault(); } }); addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  let last = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(0.1, t - last); last = t;
    if (big) {
      const g = $('bigCv').getContext('2d'), d = UNITS.def[big.k], lift = (d.alt || 6) * 1.2, over = mouse.cv === $('bigCv'); let dx = 0, dy = 0;
      for (const c in DRIVE) if (keys[c]) { dx += DRIVE[c][0]; dy += DRIVE[c][1]; }
      const moving = !!(dx || dy), firing = big.trigger || !!keys.Space; big.now = { moving, firing };
      if (!big.dead) {
        if (moving) { big.face = BLD.turn(big.face, BLD.aimAt(dx, dy), 240 * dt); const a = big.face / 57.29578, [vx, vy] = P3D.project(Math.cos(a), Math.sin(a), 0); big.x = Math.max(14, Math.min(BW - 14, big.x + vx * d.speed * 0.8 * dt)); big.y = Math.max(24, Math.min(BH - 6, big.y + vy * d.speed * 0.8 * dt)); }
        if (over) { big.aim = BLD.turn(big.aim, BLD.aimAt(mouse.x - big.x, mouse.y - big.y + lift), 300 * dt); if (!d.top && !moving) big.face = big.aim; }
      }
      g.drawImage(big.sky, 0, 0, BW, BH); UNITS.draw(g, { id: big.k, moving, firing, dead: !!big.dead, face: big.face, aim: big.aim, t: big.dead ? Math.min(3.9, t - big.dead) : t }, color(), big.x, big.y); $('blow').textContent = big.dead ? 'Rebuild' : 'Destroy'; return;
    }
    const stop = performance.now() + 24; // new directions are drawn as they are needed; don't let that freeze the page
    for (const r of rows) {
      if (!r.on || performance.now() > stop) continue; const d = UNITS.def[r.k], y = feet(r.k, H), { face, aim } = r.turn;
      r.g.drawImage(r.ga, 0, 0, W * 5, H);
      S.forEach((s, j) => {
        const x = W * (j + 0.5) - 3, tt = s === 'die' ? t % 4.4 : t, to = mouse.cv === r.a ? BLD.aimAt(mouse.x - x, mouse.y - y + (d.alt ? d.alt * 1.2 : 6)) : null;
        // the body turns one way while the top turns the other, or follows the mouse
        if (s !== 'die') { aim[j] = to == null ? (aim[j] + 45 * dt) % 360 : BLD.turn(aim[j], to, 260 * dt); face[j] = d.top ? (face[j] + 360 - 20 * dt) % 360 : aim[j]; }
        UNITS.draw(r.g, { id: r.k, moving: s === 'move' || s === 'both', firing: s === 'attack' || s === 'both', dead: s === 'die', face: face[j], aim: aim[j], t: tt }, color(), x, y);
      });
      const m = $('strip').value; r.h.drawImage(r.gb, 0, 0, r.dw * r.n, r.dh); for (let i = 0; i < r.n; i++) { const a = i / r.n * Math.PI * 2, f = BLD.aimAt(Math.cos(a), Math.sin(a)); UNITS.draw(r.h, { id: r.k, moving: m === 'move' || m === 'both', firing: m === 'both', face: m === 'top' && d.top ? 0 : f, aim: f, t }, color(), r.dw * (i + 0.5) - 3, feet(r.k, r.dh)); }
    }
  }
  requestAnimationFrame(frame);
  POOL.live = POOL.on; window.LAB = { rows, open, close, get big() { return big; } };
})();
