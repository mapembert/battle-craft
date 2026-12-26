// The music in a game, made by code like the sounds (no files; the front page's is in arcade.js). Six passages, each worked out once in the background as two recordings that fit together:
// calm (slow chords, a low drone, a few distant notes) always plays, and battle (drums and a driving bass) fades in over it while MUSIC.heat() says there is fighting.
// Also the volume sliders (MUSIC.sliders), used by the game and the Effects page.
'use strict';
window.MUSIC = (() => {
  const RATE = 24000, BPM = 96, BEAT = 60 / BPM, BARS = 8, LONG = BARS * 4 * BEAT, TAIL = 4, R = Math.random, hz = (n) => 440 * 2 ** ((n - 69) / 12); // LONG: a passage in seconds; TAIL: it rings on into the next one
  const PASSAGES = [ // four chords of two bars each: [the bass note, the notes above], as piano key numbers
    [[38, 50, 57, 62, 65], [34, 53, 58, 62, 65], [31, 50, 55, 58, 62], [33, 52, 57, 61, 64]], [[38, 50, 57, 60, 65], [41, 53, 57, 60, 65], [36, 52, 55, 60, 64], [34, 50, 58, 62, 65]], [[38, 50, 57, 62, 64], [38, 51, 58, 62, 67], [31, 50, 55, 58, 65], [33, 50, 57, 62, 64]],
    // machines: a pulse that never stops and struck steel; in a battle distorted guitars (beat: which of BEATS)
    Object.assign([[38, 50, 57, 62, 65], [39, 51, 58, 63, 67], [38, 50, 57, 62, 65], [32, 51, 56, 60, 63]], { beat: 1 }), Object.assign([[28, 52, 55, 59, 64], [29, 53, 57, 60, 65], [28, 52, 55, 59, 64], [34, 53, 58, 62, 65]], { beat: 2 }), Object.assign([[36, 51, 55, 60, 63], [37, 53, 56, 61, 65], [36, 51, 55, 60, 63], [30, 54, 58, 61, 66]], { beat: 1 }),
  ];
  const BEATS = [ // drums: [sixteenth, Hz, how hard, left or right]; press: where the big one comes down; loud: how hard the bass hits on each sixteenth of a beat
    { drums: [[0, 52, 1], [3, 70, 0.55, -0.4], [6, 62, 0.75, 0.3], [8, 52, 0.95], [11, 70, 0.55, -0.4], [14, 62, 0.7, 0.3]], press: [4, 12], loud: [1, 0.42, 0.7, 0.42] },
    { drums: [[0, 52, 1], [2, 62, 0.5, 0.3], [3, 62, 0.6, 0.3], [6, 52, 0.85], [8, 52, 0.95], [10, 70, 0.5, -0.4], [11, 70, 0.6, -0.4], [14, 84, 0.6, -0.5]], press: [4, 12], loud: [1, 0, 0.8, 0.6], chug: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12] }, // a gallop
    { drums: [[0, 48, 1.1], [1, 48, 0.5], [7, 58, 0.7, 0.3], [10, 48, 0.9], [13, 70, 0.6, -0.4], [15, 62, 0.6, 0.4]], press: [8], loud: [1, 0.5, 0.35, 0.75], chug: [0, 1, 3, 6, 7, 10, 11] }, // slow and heavy
  ];
  let noise = null, hall = null;
  function setup() { if (noise) return; noise = new AudioBuffer({ length: RATE * 2, sampleRate: RATE }); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    hall = new AudioBuffer({ length: RATE * 3, sampleRate: RATE, numberOfChannels: 2 }); for (const ch of [0, 1]) { const h = hall.getChannelData(ch); let low = 0; for (let i = 0; i < h.length; i++) { const t = i / RATE; low += (R() * 2 - 1 - low) * (0.1 + 0.4 * Math.exp(-t * 2.5)); h[i] = low * Math.exp(-t * 2.1); } } }
  async function record(chords, battle) {
    setup(); const c = new OfflineAudioContext(2, Math.round(RATE * (LONG + TAIL)), RATE), dry = c.createGain(), wet = c.createGain(), room = c.createConvolver(); room.buffer = hall; dry.connect(c.destination); wet.connect(room); room.connect(c.destination);
    const osc = (type, f, at, dur) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(at); o.stop(at + dur); return o; }, hiss = (at, dur) => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.start(at, R() * 1.5); s.stop(at + dur); return s; };
    const amp = (at, up, dur, vol) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.setTargetAtTime(0.0001, at + Math.max(up, dur * 0.55), dur * 0.13); return g; }, hit = (at, dur, vol) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); return g; };
    const filter = (type, f, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, pan = (v) => { const p = c.createStereoPanner(); p.pan.value = v; return p; }, wire = (...l) => { for (let i = 1; i < l.length; i++) l[i - 1].connect(l[i]); return l[l.length - 1]; }, out = (n, echo) => { n.connect(dry); if (echo) { const g = c.createGain(); g.gain.value = echo; n.connect(g); g.connect(wet); } };
    const each = LONG / chords.length, B = BEATS[chords.beat || 0];
    const steel = (at, v, p, f) => { for (const [m, k] of [[1, 1], [1.51, 0.8], [2.33, 0.6], [3.17, 0.5], [4.61, 0.3]]) out(wire(osc('sine', f * m, at, 1), hit(at, 0.8 / m ** 0.6, v * k), pan(p)), 0.5); out(wire(hiss(at, 0.06), filter('bandpass', 3400), hit(at, 0.04, v * 2), pan(p)), 0.4); };
    const quiet = (v) => { const g = c.createGain(); g.gain.value = v; return g; }; const guitar = chords.beat && battle ? [-0.75, 0.75].map((p) => { const g = c.createGain(), w = c.createWaveShaper(); g.gain.value = 7; w.curve = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * 5 + 0.2) - 0.2); w.oversample = '2x'; out(wire(g, w, filter('highpass', 85), filter('lowpass', 3600, 1), filter('lowpass', 4300), quiet(0.11), pan(p)), 0.12); return g; }) : null;
    chords.forEach(([bass, ...notes], i) => {
      const t = i * each;
      if (!battle) {
        if (chords.beat) for (let s = 0; s < 32; s++) { const at = t + s * BEAT / 4, a = B.loud[s % 4]; if (a > 0.3) out(wire(osc('square', hz(bass + (bass < 34 ? 12 : 0)), at, BEAT / 4), filter('lowpass', 170 + a * 160, 4), hit(at, BEAT * 0.2, 0.13 * a)), 0.15); if (s % 16 === 4 || s % 16 === 11) steel(at, 0.02, s % 16 === 4 ? -0.6 : 0.6, s % 16 === 4 ? 270 : 390); } // a machine running somewhere below
        for (const n of notes) for (const side of [-1, 1]) { const f = filter('lowpass', 260, 0.9), o = osc('sawtooth', hz(n) * (1 + side * 0.0035), t, each + 2.6); f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(520 + R() * 420, t + each * 0.55); f.frequency.linearRampToValueAtTime(260, t + each + 1); out(wire(o, f, amp(t, 1.7, each + 2, 0.045), pan(side * 0.7)), 0.7); } // slow chords, wide apart
        out(wire(osc('sine', hz(bass), t, each + 2), amp(t, 0.6, each + 1, 0.3))); out(wire(osc('sawtooth', hz(bass) * 1.002, t, each + 2), filter('lowpass', 130), amp(t, 1.2, each + 1, 0.2)), 0.3); // the drone
        out(wire(hiss(t, each + 2), filter('bandpass', 380 + R() * 300, 2), amp(t, each * 0.5, each + 1, 0.035), pan(R() - 0.5)), 0.8); // wind
        for (let b = 0; b < 8; b++) if (R() < (b === 0 ? 0.75 : 0.26)) { const at = t + b * BEAT + (R() < 0.3 ? BEAT / 2 : 0), n = notes[1 + Math.floor(R() * 3)] + 12, p = R() * 1.4 - 0.7; for (const [k, v] of [[0, 1], [1, 0.45], [2, 0.2]]) out(wire(osc('triangle', hz(n), at + k * BEAT * 0.75, 1.6), filter('lowpass', 1500), hit(at + k * BEAT * 0.75, 1.5, 0.07 * v), pan(k % 2 ? -p : p)), 0.9); } // a few notes, far off, with their echoes
        if (R() < 0.6) { const at = t + (2 + Math.floor(R() * 5)) * BEAT, f = 180 + R() * 160, p = R() * 1.6 - 0.8; for (const m of [1, 1.47, 2.09, 2.76]) out(wire(osc('sine', f * m, at, 3), hit(at, 2.6 / m, 0.03 / m), pan(p)), 1.4); } return; // metal struck somewhere in the distance
      }
      for (let bar = 0; bar < 2; bar++) { const T = t + bar * 4 * BEAT, last = bar === 1;
        for (let s = 0; s < 16; s++) { const at = T + s * BEAT / 4, loud = B.loud[s % 4] || 0.0001, n = bass + (s === 6 || s === 14 ? 12 : s === 11 ? 7 : 0), f = filter('lowpass', 240 + loud * 330, 3); out(wire(osc('sawtooth', hz(n), at, BEAT / 4), f, hit(at, BEAT * 0.24, 0.26 * loud))); if (s % 2) out(wire(hiss(at, 0.05), filter('highpass', 6500), hit(at, 0.035, 0.05 + 0.03 * R()), pan(0.35)), 0.1); } // the bass drives, and a tick keeps time
        const drum = (s, f, v, p = 0) => { const at = T + s * BEAT / 4, o = osc('sine', f, at, 0.5); o.frequency.setValueAtTime(f * 2, at); o.frequency.exponentialRampToValueAtTime(f, at + 0.04); out(wire(o, hit(at, 0.42, 0.75 * v), pan(p)), 0.25); out(wire(hiss(at, 0.1), filter('lowpass', 1100), hit(at, 0.07, 0.4 * v), pan(p)), 0.3); };
        for (const [s, f, v, p] of [...B.drums, ...(last ? [[13, 84, 0.5, -0.5], [15, 78, 0.65, 0.5]] : [])]) drum(s, f, v, p);
        if (guitar) { const root = bass + (bass < 34 ? 12 : 0), play = (s, dur, v, l) => { const at = T + s * BEAT / 4; guitar.forEach((g, k) => { for (const n of l) wire(osc('sawtooth', hz(root + n) * (1 + (k ? 0.004 : -0.003)), at, dur), filter('lowpass', l.length > 2 ? 2600 : 900), hit(at, dur, v), g); }); }; for (const s of B.chug) play(s, BEAT * 0.22, 0.3, [0, 7]); play(last ? 12 : 13, BEAT * (last ? 1 : 0.7), 0.3, last ? [1, 8, 13] : [0, 7, 12]); steel(T + (last ? 10 : 2) * BEAT / 4, 0.05, last ? 0.5 : -0.5, 330); } // palm-muted chugging, and one chord let go
        for (const s of B.press) { const at = T + s * BEAT / 4; out(wire(hiss(at, 0.3), filter('bandpass', 1500, 0.6), hit(at, 0.2, 0.4)), 0.5); out(wire(osc('triangle', 176, at, 0.15), hit(at, 0.1, 0.25)), 0.2); } // like a press coming down
        if (!guitar) for (const s of last ? [0, 6, 12] : [0, 6]) for (const n of notes.slice(0, 3)) for (const side of [-1, 1]) { const at = T + s * BEAT / 4; out(wire(osc('sawtooth', hz(n) * (1 + side * 0.004), at, 0.5), filter('lowpass', 1000, 1), hit(at, s ? 0.24 : 0.42, 0.075), pan(side * 0.6)), 0.5); } // short, hard chords
      }
    });
    const b = await c.startRendering(); let sum = 0, peak = 0; for (const ch of [0, 1]) for (const v of b.getChannelData(ch)) { sum += v * v; peak = Math.max(peak, Math.abs(v)); } const k = Math.min((battle ? 0.115 : 0.085) / Math.sqrt(sum / b.length / 2), 0.9 / peak); for (const ch of [0, 1]) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= k; } return b;
  }

  // ---------- playing ----------
  const tapes = []; let made = 0, on = false, ends = 0, last = -1, buses = null, live = [], warm = 0, fight = false, forced = null;
  const done = (async () => { await SFX.done; for (const p of PASSAGES) { tapes.push([await record(p, false), await record(p, true)]); made = performance.now(); } })();
  function step() {
    warm = Math.max(0, warm - 0.025); fight = forced ?? (warm > (fight ? 0.08 : 0.35)); /* starts when shots pile up, ends a while after the last */ const S = SFX.bus('music'); if (!S) return; const { ac, to } = S;
    if (!buses) { buses = [ac.createGain(), ac.createGain()]; for (const b of buses) { b.gain.value = 0; b.connect(to); } }
    const t = ac.currentTime; buses[0].gain.setTargetAtTime(on ? (fight ? 0.6 : 1) : 0, t, on ? 1.2 : 0.5); buses[1].gain.setTargetAtTime(on && fight ? 1 : 0, t, on && fight ? 0.7 : 2.2); live = live.filter((q) => q.until > t);
    if (!on || !tapes.length || ac.state !== 'running' || ends > t + 1.5) return; let i; do i = Math.floor(R() * tapes.length); while (i === last && tapes.length > 1); last = i; const at = Math.max(t + 0.1, ends); ends = at + LONG; // the next passage starts exactly as this one's last bar ends
    tapes[i].forEach((b, k) => { const s = ac.createBufferSource(); s.buffer = b; s.connect(buses[k]); s.start(at); live.push({ s, until: at + LONG + TAIL }); });
  }
  setInterval(step, 250);
  function stop() { if (!on) return; on = false; warm = 0; forced = null; const old = live; live = []; ends = 0; step(); setTimeout(() => { for (const q of old) try { q.s.stop(); } catch (e) {} }, 2500); }

  // ---------- volume ----------
  function sliders(box) { // a switch for everything and a slider for each kind
    const b = document.createElement('button'), label = () => { b.textContent = SFX.muted ? 'Sound is off' : 'Sound is on'; b.classList.toggle('on', !SFX.muted); }; b.type = 'button'; b.onclick = () => { SFX.toggle(); label(); }; label(); box.append(b);
    for (const [k, name, sample] of [['effects', 'Effects', 'rifle'], ['voices', 'Voices', null], ['music', 'Music', null]]) { const l = document.createElement('label'), r = document.createElement('input'), n = document.createElement('span'); r.type = 'range'; r.min = 0; r.max = 100; r.step = 5; r.value = Math.round(SFX.volume(k) * 100); n.textContent = r.value; r.dataset.kind = k; r.oninput = () => { SFX.volume(k, r.value / 100); n.textContent = r.value; }; r.onchange = () => { if (sample) SFX.play(sample); if (k === 'voices') SFX.voice('tank.select'); r.blur(); }; l.append(name, r, n); box.append(l); }
  }
  return { start() { on = true; warm = 0; step(); }, stop, sliders, done, record, PASSAGES, heat(n = 0.05) { warm = Math.min(1, warm + n); }, force(v) { forced = v; step(); }, get state() { return { on, fight, warm, ready: tapes.length, made, playing: live.length, levels: buses && buses.map((b) => b.gain.value) }; } };
})();
