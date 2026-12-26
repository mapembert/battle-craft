// POOL: draws sprites on background threads, so a new picture never holds up the game.
// While POOL.live is on, a missing sprite is asked for here and the caller shows the nearest one it already has.
'use strict';
window.POOL = (() => {
  const MOST = typeof Worker === 'undefined' ? 0 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)), soon = [], later = [], free = []; let made = 0, busy = 0;
  // the worker sends raw pixels; a canvas has to be made here
  function toCanvas(v) { const cv = document.createElement('canvas'); cv.width = v.w; cv.height = v.h; cv.getContext('2d').putImageData(new ImageData(v.data, v.w, v.h), 0, 0); v.cv = cv; delete v.data; return v; }
  function run() {
    while (soon.length || later.length) {
      let w = free.pop(); if (!w) { if (made >= MOST) return; made++; w = new Worker('sprite-worker.js'); w.onmessage = (e) => { const j = w.job; busy--; free.push(w); j.done(toCanvas(e.data)); run(); }; w.onerror = (e) => { console.error('sprite worker', e.message); busy--; made--; w.terminate(); w.job.fail(); run(); }; }
      const j = soon.pop() || later.shift(); if (j.skip && j.skip()) { free.push(w); continue; } w.job = j; busy++; w.postMessage([j.kind, j.args]);
    }
  }
  // job: { kind: 'unit' or 'building', args, done(sprite), fail(), skip() }. ahead: not needed yet, do it when nothing else is waiting
  function ask(job, ahead) { if (ahead) later.push(job); else { soon.push(job); if (soon.length > 300) soon.shift().fail(); } run(); }
  return { ask, live: false, on: MOST > 0, get left() { return soon.length + later.length + busy; } };
})();
