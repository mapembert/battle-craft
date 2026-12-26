// The front page: one of the animated scenes from splash.js behind the menu and the lobby. It stops during a game.
'use strict';
const FRONT = (() => {
  const HOME = 'hangar'; // the id of any scene in SPLASH.list
  const $ = (id) => document.getElementById(id), cv = $('scene'), g = cv.getContext('2d'), H = 200, make = SPLASH.list.find((s) => s.id === HOME).make; let W = 0, scene = null, t = 0, last = 0, mouse = null, entered = false, wait = 0;
  const say = (k, x) => SFX.play(k, { pan: (x / W * 2 - 1) * 0.5, vol: 0.6 });
  function build() { W = Math.round(innerWidth / innerHeight * H); cv.width = W * 2; cv.height = H * 2; g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false; scene = make({ C: {}, W, H, say }); }
  function eagle() { const a = Math.max(0, Math.min(1, (t - 2) / 1.5)); if (!a || W < 150) return; g.globalAlpha = a; EAGLE.draw(g, W - EAGLE.w + 6, -6, t, ARCADE.scream()); g.globalAlpha = 1; } // its head just under the end of the title
  function enter() { if (entered) return; entered = true; setTimeout(() => SFX.play('coin'), 120); $('press').classList.add('hidden'); show(screen); }
  addEventListener('keydown', (e) => { if (entered || screen !== 'menu' || ['Shift', 'Control', 'Alt', 'Meta', 'F5', 'F11', 'F12'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); enter(); }, true);
  addEventListener('pointerdown', () => { if (screen === 'menu') enter(); }); addEventListener('mousemove', (e) => { mouse = [e.clientX / innerWidth * W, e.clientY / innerHeight * H]; }); document.addEventListener('mouseleave', () => { mouse = null; });
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(build, 200); }); if (new URLSearchParams(location.search).get('test')) { entered = true; $('press').classList.add('hidden'); cv.classList.add('hidden'); } else { build(); SFX.wake(); ARCADE.start(); }
  function frame(ms) { requestAnimationFrame(frame); const dt = Math.min(0.1, ms / 1000 - last); last = ms / 1000; const on = screen !== 'game'; cv.classList.toggle('hidden', !on); if (!on || screen === 'lobby') { entered = true; $('press').classList.add('hidden'); } if (!on) return; if (!scene) build(); t += dt; scene.draw(g, t, dt, mouse); eagle(); } requestAnimationFrame(frame);
  return { get entered() { return entered; }, enter };
})();
