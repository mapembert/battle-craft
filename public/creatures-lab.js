// The Mutants and zombies page: each side lined up beside two robots, then every creature standing, moving and attacking, and from all directions.
'use strict';
(() => {
  const $ = (id) => document.getElementById(id), C = CREATURES, FINE = P3D.FINE, W = 84, H = 70, N = 8, DW = 72, LW = 440, LH = 84, color = () => SHARED.COLORS[+$('team').value], rows = [], mouse = { cv: null, x: 0, y: 0 };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const canvas = (w, h, z) => { const c = el('canvas'); c.width = w * FINE; c.height = h * FINE; c.style.width = w * z + 'px'; const g = c.getContext('2d'); g.scale(FINE, FINE); g.imageSmoothingEnabled = false; return c; };
  addEventListener('mousemove', (e) => { const c = e.target.tagName === 'CANVAS' ? e.target : null; mouse.cv = c; if (c) { mouse.x = e.offsetX / c.clientWidth * c.width / FINE; mouse.y = e.offsetY / c.clientHeight * c.height / FINE; } }); addEventListener('scroll', () => { mouse.cv = null; });
  const STATES = [['idle', 'Standing'], ['move', 'Moving'], ['attack', 'Attacking']], feet = (d, h) => h - (d.alt ? 12 : 15);
  const SIDES = [['mutant', 'Mutants', 'Few but tough. They heal, grow and change.'], ['zombie', 'Zombies', 'Cheap and endless. What falls gets up again.'], ['rusted', 'The Rusted', 'Our own dead robots, raised by a virus.'], ['overgrowth', 'Overgrowth', 'Slow to start, and very hard to remove.'], ['swarm', 'Swarm', 'Insects: fast, and from every side at once.'], ['resistance', 'Resistance', 'People. Hit and run, traps and stolen machines.'], ['pit', 'The Pit', 'Demons. They forge ore into iron, and burn oil to keep their gates open.'], ['tar', 'The Tar', 'Living oil. Every well is a nest, and ore becomes its bones.'], ['drillers', 'Deep Drillers', 'A mining company whose machines were never told to stop.']];
  // one tab for each force; the address remembers which (#swarm), so it can be shared and survives a refresh
  const TABS = [...SIDES, ['compare', 'Compare']], tabs = {}, panels = {}, show = (k, focus) => { for (const [q] of TABS) { const on = q === k; tabs[q].setAttribute('aria-selected', on); tabs[q].tabIndex = on ? 0 : -1; panels[q].classList.toggle('hidden', !on); } if (focus) tabs[k].focus(); scrollTo(0, 0); }, pick = () => { const k = location.hash.slice(1); show(tabs[k] ? k : SIDES[0][0]); };
  for (const [side, title] of TABS) { const b = tabs[side] = el('button', 'tab', title), p = panels[side] = el('div'); b.id = 'tab-' + side; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'panel-' + side); b.onclick = () => { history.replaceState(null, '', '#' + side); show(side); }; p.id = 'panel-' + side; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); $('tabs').append(b); $('rows').append(p); }
  $('tabs').onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = TABS.map(([k]) => k), i = l.findIndex((k) => tabs[k].getAttribute('aria-selected') === 'true'), k = l[(i + d + l.length) % l.length]; history.replaceState(null, '', '#' + k); show(k, true); }; addEventListener('hashchange', pick); pick(); COMPARE.show(panels.compare);
  for (const [side, title, about] of SIDES) {
    const ids = C.ids.filter((k) => C.def[k].side === side), box = el('section', 'brow'), head = el('div', 'bhead'); const strip = el('div', 'bstrip'), cv = canvas(LW, LH, 2.5); head.append(el('h2', '', title), el('span', 'does', about + ' Beside a Rifle Bot and a Titan, for size.')); strip.append(cv); box.append(head, strip); panels[side].append(box);
    rows.push({ box, line: ids, cv, g: cv.getContext('2d'), ground: TERRAIN.strip(LW, LH, 40 + SIDES.findIndex((q) => q[0] === side) * 660, 300), on: false });
    ids.forEach((k, i) => {
      const d = C.def[k], box = el('section', 'brow'), head = el('div', 'bhead'), line = el('div', 'uline'), info = el('dl', 'info'), a = canvas(W * 3, H, 3), b = canvas(DW * N, H, 2), s1 = el('div', 'bstrip'), s2 = el('div', 'bstrip'), caps = el('div', 'caps'); caps.style.gridTemplateColumns = 'repeat(3, 1fr)';
      head.append(el('h2', '', d.name), el('span', 'grp', d.job), el('span', 'does', d.does)); for (const [, n] of STATES) caps.append(el('div', 'cap wip', n)); info.append(el('dt', '', 'Trick'), el('dd', '', d.trick)); s1.append(a, caps); s2.append(b); line.append(s1, info); box.append(head, line, s2); panels[side].append(box);
      rows.push({ box, k, d, a, b, g: a.getContext('2d'), h: b.getContext('2d'), ground: TERRAIN.strip(W * 3, H, 100, i * 71), under: TERRAIN.strip(DW * N, H, 900, i * 83), face: [60, 90, 60], on: false });
    });
  }
  const seen = new IntersectionObserver((l) => l.forEach((e) => { for (const r of rows) if (r.box === e.target) r.on = e.isIntersecting; })); rows.forEach((r) => seen.observe(r.box));
  let last = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(0.1, t - last), c = color(); last = t;
    for (const r of rows) {
      if (!r.on) continue;
      if (r.line) { // the family picture
        r.g.drawImage(r.ground, 0, 0, LW, LH); const y = LH - 20; UNITS.draw(r.g, { id: 'rifle', face: 65, aim: 65, t }, c, 28, y); UNITS.draw(r.g, { id: 'titan', face: 65, aim: 65, t }, c, LW - 46, y); r.line.forEach((k, i) => C.draw(r.g, { id: k, state: 'idle', face: 65, t: t + i * 0.7 }, c, 82 + i * 66, y + (i % 2 ? 6 : 0))); continue;
      }
      r.g.drawImage(r.ground, 0, 0, W * 3, H); const y = feet(r.d, H);
      STATES.forEach(([st], j) => { // each turns slowly, or towards the mouse
         const x = W * (j + 0.5) - 4; r.face[j] = mouse.cv === r.a ? BLD.turn(r.face[j], BLD.aimAt(mouse.x - x, mouse.y - y + 8), 300 * dt) : (r.face[j] + 24 * dt) % 360; C.draw(r.g, { id: r.k, state: st, face: r.face[j], t }, c, x, y); });
      r.h.drawImage(r.under, 0, 0, DW * N, H); for (let i = 0; i < N; i++) C.draw(r.h, { id: r.k, state: $('strip').value, face: i * 45, t }, c, DW * (i + 0.5) - 4, y);
    }
  }
  POOL.live = POOL.on; requestAnimationFrame(frame); window.LAB = { rows, show };
})();
