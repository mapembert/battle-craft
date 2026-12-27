// The Buildings page: one row per building, one step per stage of its life.
'use strict';
(async () => {
  const $ = (id) => document.getElementById(id), CELL = 80, FINE = P3D.FINE, N = BLD.STAGES.length, C = (await (await fetch('/content.json')).json()).buildings;
  const keys = Object.keys(C).filter((k) => BLD.ids.includes(k)), rows = [];
  const color = () => SHARED.COLORS[+$('team').value], label = (d, s) => (s.label === 'tier' ? d.tiers[s.to] : BLD.label(Object.keys(C).find((k) => C[k] === d), s)), FORCES = { robots: 'Robots', overgrowth: 'The Overgrowth', swarm: 'The Swarm' };
  for (const f in FORCES) $('group').append(new Option(FORCES[f], f)); if (['#overgrowth', '#swarm'].includes(location.hash)) $('group').value = location.hash.slice(1);
  for (const g of new Set(keys.map((k) => C[k].group))) $('group').append(new Option(g, g));
  if (innerWidth < 1440) $('zoom').value = '1'; else if (innerWidth > 2200) $('zoom').value = '3';

  const size = (c, w, h) => { c.width = w * FINE; c.height = h * FINE; const g = c.getContext('2d'); g.scale(FINE, FINE); g.imageSmoothingEnabled = false; }; // sprites have FINE pixels per map unit
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const seen = new IntersectionObserver((l) => l.forEach((e) => { rows[+e.target.dataset.i].on = e.isIntersecting; }), { rootMargin: '150px' });
  keys.forEach((k, i) => {
    const d = C[k], box = el('section', 'brow'), head = el('div', 'bhead'), wrap = el('div', 'bstrip'), cv = el('canvas'), caps = el('div', 'caps');
    head.append(el('h2', '', d.name), el('span', 'grp', d.group), el('span', 'does', d.does), el('span', 'like', 'Same job as: ' + d.like));
    const H = Math.max(66, Math.ceil(BLD.building(k, -1, 2, 1).height() * 1.22 + BLD.size(k) * 2 + 24)); // room for the tallest tier
    size(cv, CELL * N, H); const sky = TERRAIN.strip(CELL * N, H, 300, i * 97);
    BLD.STAGES.forEach((s, j) => { const c = el('button', 'cap' + (s.p < 1 ? ' wip' : ''), label(d, s)); c.onclick = () => open(k, j); caps.append(c); });
    cv.onclick = (e) => open(k, Math.min(N - 1, Math.floor(e.offsetX / cv.clientWidth * N)));
    wrap.append(cv, caps); box.append(head, wrap); box.dataset.i = i; $('rows').append(box);
    rows.push({ k, box, cv, wrap, g: cv.getContext('2d'), sky, H, done: 0, on: false, aim: [] }); seen.observe(box);
  });
  function layout() { const z = +$('zoom').value; for (const r of rows) { r.cv.style.width = r.wrap.querySelector('.caps').style.width = CELL * N * z + 'px'; r.box.classList.toggle('hidden', !!$('group').value && ![C[r.k].group, C[r.k].force].includes($('group').value)); } }
  $('zoom').onchange = $('group').onchange = layout; $('team').onchange = () => rows.forEach((r) => { r.done = 0; }); layout();

  // ---------- one building, large ----------
  let big = null; const SEG = [[-1, 0], [0, 1], [1, 2]]; // life runs 0-3: build, first upgrade, second upgrade; the last 15% of each is the finished tier
  const stateAt = (v) => { const n = Math.min(2, Math.floor(v)), p = Math.min(1, (v - n) / 0.85); return { from: SEG[n][0], to: SEG[n][1], p: Math.round(p * 60) / 60 }; };
  const pos = (s) => s.to + (s.p >= 1 ? 0.9 : s.p * 0.85);
  function open(k, j) { const r = rows.find((q) => q.k === k), h = r.H + 10; big = { k, h, v: pos(BLD.STAGES[j]), play: false, sky: TERRAIN.strip(130, h, 900, 200) }; size($('bigCv'), 130, h); const z = Math.max(2, Math.floor(Math.min((innerWidth - 100) / 130, (innerHeight - 260) / h))); $('bigCv').style.width = 130 * z + 'px'; $('bigName').textContent = C[k].name; $('big').classList.remove('hidden'); $('play').focus(); }
  const close = () => { big = null; $('big').classList.add('hidden'); };
  $('close').onclick = close; $('big').onclick = (e) => { if (e.target === $('big')) close(); }; addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('life').oninput = () => { big.v = Math.min(2.999, $('life').value / 1000 * 3); big.play = false; };
  $('play').onclick = () => { big.play = !big.play; if (big.play && big.v > 2.9) big.v = 0; };

  // guns follow the mouse while it is over their picture, and scan all round when it isn't
  const mouse = { cv: null, x: 0, y: 0 }, TURN = 200; // degrees per second
  addEventListener('mousemove', (e) => { const c = e.target.tagName === 'CANVAS' ? e.target : null; mouse.cv = c; if (c) { mouse.x = e.offsetX / c.clientWidth * c.width / FINE; mouse.y = e.offsetY / c.clientHeight * c.height / FINE; } });
  addEventListener('scroll', () => { mouse.cv = null; });
  const facing = (a, cv, x, y, dt) => (mouse.cv === cv ? BLD.turn(a, BLD.aimAt(mouse.x - x, mouse.y - y), TURN * dt) : (a + 40 * dt) % 360);

  let last = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(0.1, t - last), stop = performance.now() + 24; last = t;
    if (big) {
      if (big.play) { big.v += dt / 5; if (big.v >= 2.999) { big.v = 2.999; big.play = false; } }
      const s = stateAt(big.v), g = $('bigCv').getContext('2d'), d = C[big.k]; g.drawImage(big.sky, 0, 0, 130, big.h); const y = big.h - BLD.size(big.k) - 10, gun = BLD.turns(big.k, s.to);
      if (gun) big.aim = facing(big.aim ?? 100, $('bigCv'), 60, y - 10, dt);
      BLD.draw(g, { id: big.k, ...s, aim: big.aim }, color(), 60, y, t); $('hint').classList.toggle('hidden', !gun);
      $('life').value = big.v / 3 * 1000; $('play').textContent = big.play ? 'Pause' : 'Play';
      $('bigStage').textContent = s.p >= 1 ? d.tiers[s.to] : (BLD.plant(big.k) ? (s.from < 0 ? 'Growing: ' : 'Growing into: ') : s.from < 0 ? 'Building ' : 'Upgrading to ') + d.tiers[s.to] + ': ' + Math.round(s.p * 100) + '%';
      return;
    }
    // sprites are made as rows come into view, a few per frame, so the page never freezes
    for (const r of rows) {
      if (!r.on || (performance.now() > stop && r.done)) continue;
      r.g.drawImage(r.sky, 0, 0, CELL * N, r.H); let j = 0;
      for (; j < N; j++) { if (j >= r.done && performance.now() > stop) break; const s = BLD.STAGES[j], x = CELL * (j + 0.5) - 2, y = r.H - BLD.size(r.k) - 9; if (s.p >= 1 && BLD.turns(r.k, s.to)) r.aim[j] = facing(r.aim[j] ?? 100, r.cv, x, y - 10, dt); BLD.draw(r.g, { id: r.k, ...s, aim: r.aim[j] }, color(), x, y, t); }
      r.done = Math.max(r.done, j);
    }
  }
  requestAnimationFrame(frame);
  POOL.live = POOL.on; window.LAB = { rows, open, get ready() { return rows.filter((r) => r.on).every((r) => r.done === N); }, set life(v) { big.v = v; } };
})();
