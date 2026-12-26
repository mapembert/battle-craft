// Synthesised sound (Web Audio, no files). Every sound is worked out once when the page opens, a few versions of each, and then played like a recording.
// Add a sound by adding a function to SOUNDS (built from the layers below, each starting `at` seconds in) and its loudness to LOUD.
// Battle sounds are made like real ones: a sharp crack of noise, a short low punch and an echo. No gliding notes in them: those sound like a cartoon.
// SFX.play(name, { pan, vol }): pan -1 (left) to 1 (right), vol 0 to 1. SFX.measure(name) gives a sound's loudness, for the checks.
'use strict';
window.SFX = (() => {
  const LEVEL = 0.7, RATE = 44100, R = Math.random; let ac = null, out = null, muted = localStorage.getItem('bc_mute') === '1';
  const VOL = { effects: 0.8, voices: 0.8, music: 0.5 }, bus = {}; try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('bc_vol')) || {})) if (k in VOL && v >= 0 && v <= 1) VOL[k] = v; } catch (e) {} // the sliders; loudness goes with the square, which sounds even
  function init() { // browsers only allow audio after a click or key press
    if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = muted ? 0 : LEVEL / 0.64; out.connect(ac.destination); const c = ac.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 6; c.attack.value = 0.004; c.release.value = 0.18; c.connect(out); for (const k in VOL) { bus[k] = ac.createGain(); bus[k].gain.value = VOL[k] ** 2; bus[k].connect(k === 'music' ? out : c); } } // the compressor keeps a big battle from distorting
    if (ac.state === 'suspended') ac.resume();
  }
  for (const ev of ['keydown', 'pointerdown']) addEventListener(ev, init, { capture: true });

  // ---------- layers. cx: the sound being worked out, to: where its layers go, tune: this version's pitch ----------
  let cx = null, to = null, tune = 1;
  const HISS = new Float32Array(RATE * 3).map(() => R() * 2 - 1), buffer = (d) => { const b = new AudioBuffer({ length: d.length, sampleRate: RATE }); b.copyToChannel(d, 0); return b; };
  function fade(g, at, up, dur, vol) { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + up); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); }
  function hiss(type, hz, dur, vol, at = 0, { q = 0.7, up = 0.0006, rough = 0 } = {}) { // noise through one steady filter. rough: flutters this many times a second
    const s = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(); s.buffer = HISSES; s.loop = true; f.type = type; f.frequency.value = hz * tune; f.Q.value = q; fade(g, at, up, dur, vol); s.connect(f); f.connect(g); let end = g;
    if (rough) { const m = cx.createGain(), o = cx.createOscillator(), d = cx.createGain(); m.gain.value = 0.55; d.gain.value = 0.45; o.type = 'sawtooth'; o.frequency.value = rough; o.connect(d); d.connect(m.gain); o.start(at); o.stop(at + dur); g.connect(m); end = m; }
    end.connect(to); s.start(at, R() * 2); s.stop(at + dur);
  }
  const HISSES = buffer(HISS);
  function thump(hz, dur, vol, at = 0) { const o = cx.createOscillator(), g = cx.createGain(); o.frequency.setValueAtTime(hz * 1.9 * tune, at); o.frequency.exponentialRampToValueAtTime(hz * tune, at + 0.025); fade(g, at, 0.001, dur, vol); o.connect(g); g.connect(to); o.start(at); o.stop(at + dur); } // the punch in the chest: too low and quick to hear as a note
  function ring(l, dur, vol, at = 0) { l.forEach((hz, i) => { const o = cx.createOscillator(), g = cx.createGain(); o.frequency.value = hz * tune; fade(g, at, 0.001, dur / (1 + i * 0.35), vol / (1 + i * 0.5)); o.connect(g); g.connect(to); o.start(at); o.stop(at + dur); }); } // struck metal: steady notes that don't belong together
  function gun(p, at = 0) { // p: { crack, body, hz, long, low, punch, tail }. crack: the snap; body: the bang, below hz, lasting `long`; punch: how hard, at `low` Hz; tail: the roar after it
    hiss('highpass', 2600, 0.018, p.crack, at, { up: 0.0003 }); hiss('bandpass', 1900, 0.045, p.crack * 0.9, at, { q: 0.5, up: 0.0003 }); hiss('lowpass', p.hz, p.long, p.body, at); if (p.punch) thump(p.low, p.long * 0.9, p.punch, at); if (p.tail) hiss('lowpass', p.hz * 0.32, p.long * 3.4, p.tail, at + 0.012, { up: 0.02 });
  }
  function blast(p, at = 0) { hiss('highpass', 1800, 0.03, p.crack || 0.6, at, { up: 0.0004 }); hiss('lowpass', p.hz, p.long * 0.4, 2.2, at); hiss('lowpass', p.hz * 0.35, p.long, 1.9, at, { up: 0.006, rough: 17 }); hiss('lowpass', 110, p.long * 1.5, 1.6, at, { up: 0.03 }); thump(p.low, p.long * 0.5, 1.5, at); if (p.bits) scraps(p.bits, at + p.long * 0.25, p.long); }
  const scraps = (n, from, long) => { for (let i = 0; i < n; i++) { const at = from + R() ** 1.5 * long, v = 0.1 + R() * 0.22; hiss('bandpass', 900 + R() * 3200, 0.02 + R() * 0.05, v * 2, at, { q: 2.5 }); if (R() < 0.3) ring([700 + R() * 1500, 1900 + R() * 1700], 0.07, v * 0.2, at); } }; // bits of metal and stone coming down
  const clack = (at, v = 0.3) => { hiss('bandpass', 2900, 0.012, v, at, { q: 2 }); hiss('bandpass', 1300, 0.02, v, at + 0.018, { q: 2 }); }; // a gun's own moving parts
  function tone(f0, f1, dur, vol = 0.2, type = 'square', at = 0) { const o = cx.createOscillator(), g = cx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur); fade(g, at, 0.004, dur, vol); o.connect(g); g.connect(to); o.start(at); o.stop(at + dur); } // beeps, only for orders and messages
  const notes = (l, gap, dur, vol, bend = 1) => l.forEach((f, i) => tone(f, f * bend, dur, vol, 'square', i * gap)), burst = (n, gap, p) => { for (let i = 0; i < n; i++) gun({ ...p, tail: i === n - 1 ? p.tail : 0 }, i * gap * (0.94 + R() * 0.12)); };

  const SOUNDS = {
    // ---------- weapons, light to heavy ----------
    spider: () => gun({ crack: 0.7, body: 0.7, hz: 2400, long: 0.05 }),
    rifle: () => { gun({ crack: 1.5, body: 1.8, hz: 1500, long: 0.11, low: 95, punch: 0.9, tail: 0.5 }); clack(0.06, 0.12); },
    buggy: () => burst(3, 0.075, { crack: 1.2, body: 1.5, hz: 1700, long: 0.07, low: 110, punch: 0.6, tail: 0.4 }),
    gunship: () => burst(4, 0.052, { crack: 1.1, body: 1.8, hz: 1150, long: 0.075, low: 85, punch: 0.9, tail: 0.6 }),
    turret: () => { burst(2, 0.085, { crack: 1.4, body: 2.1, hz: 1000, long: 0.14, low: 72, punch: 1.3, tail: 0.7 }); clack(0.2, 0.15); },
    flak: () => { gun({ crack: 1.2, body: 2, hz: 850, long: 0.13, low: 80, punch: 1.2, tail: 0.6 }); gun({ crack: 0.9, body: 1.6, hz: 850, long: 0.12, low: 80, punch: 1 }, 0.11); },
    cannon: () => { gun({ crack: 1.8, body: 2.8, hz: 720, long: 0.3, low: 52, punch: 2, tail: 1.3 }); clack(0.42, 0.16); },
    titan: () => { gun({ crack: 2, body: 3.2, hz: 560, long: 0.4, low: 42, punch: 2.6, tail: 1.7 }); hiss('bandpass', 2400, 0.25, 0.12, 0.12, { q: 1, up: 0.05 }); },
    artillery: () => { gun({ crack: 1, body: 3, hz: 430, long: 0.42, low: 46, punch: 2.6, tail: 1.7 }); clack(0.55, 0.14); },
    siege: () => { gun({ crack: 1.8, body: 3.6, hz: 420, long: 0.62, low: 34, punch: 3, tail: 2.3 }); hiss('lowpass', 90, 1.6, 1.6, 0.02, { up: 0.05 }); clack(0.95, 0.2); },
    rocket: () => { gun({ crack: 0.7, body: 1.2, hz: 900, long: 0.09, low: 75, punch: 0.7 }); hiss('lowpass', 1900, 0.62, 0.8, 0.01, { up: 0.05, rough: 43 }); hiss('highpass', 3500, 0.4, 0.16, 0.01, { up: 0.03 }); },
    missile: () => { gun({ crack: 0.8, body: 0.9, hz: 1200, long: 0.07 }); hiss('lowpass', 2700, 0.5, 0.75, 0.01, { up: 0.03, rough: 57 }); hiss('highpass', 4200, 0.35, 0.2, 0.01, { up: 0.02 }); },
    beam: () => { gun({ crack: 2.4, body: 1.6, hz: 1300, long: 0.16, low: 66, punch: 1.3, tail: 0.8 }); hiss('bandpass', 3300, 0.22, 0.6, 0.004, { q: 1.2, rough: 100 }); }, // a long-range rifle with an electric crackle
    punch: () => { hiss('bandpass', 420, 0.12, 0.8, 0, { q: 1, up: 0.05, rough: 60 }); clack(0.1, 0.3); },
    drill: () => { hiss('lowpass', 520, 0.7, 1.6, 0, { up: 0.08, rough: 24 }); hiss('bandpass', 1500, 0.6, 0.35, 0.05, { q: 1.5, up: 0.08, rough: 31 }); hiss('lowpass', 100, 0.8, 1.3, 0, { up: 0.1 }); },
    release: () => { clack(0, 0.5); hiss('lowpass', 500, 0.07, 0.7, 0.02); }, // a Bomber letting go
    wasp: () => burst(3, 0.045, { crack: 0.6, body: 0.8, hz: 2300, long: 0.045 }),
    hack: () => { for (let i = 0; i < 14; i++) hiss('bandpass', [900, 2600, 1500, 3800][i % 4], 0.03 + R() * 0.03, 0.6, i * 0.048 + R() * 0.02, { q: 5, rough: 140 }); }, // bursts of static
    heal: () => { hiss('bandpass', 2300, 0.3, 0.35, 0, { q: 3, up: 0.05, rough: 50 }); clack(0.05, 0.25); clack(0.17, 0.25); }, // a power tool
    weld: () => { for (let i = 0; i < 6; i++) hiss('highpass', 4500, 0.015 + R() * 0.03, 0.4, R() * 0.24, { rough: 110 }); },
    // a building going up
    arc: () => { const n = 0.45 + R() * 0.35; hiss('bandpass', 2600, n, 0.9, 0.02, { q: 0.6, up: 0.01, rough: 100 }); hiss('lowpass', 380, n, 0.9, 0.02, { up: 0.01, rough: 50 }); hiss('highpass', 5200, 0.03, 0.8); for (let i = 0; i < 12; i++) hiss('highpass', 3500 + R() * 2500, 0.008 + R() * 0.02, 0.5 + R() * 0.6, R() * n); }, // an electric arc: it strikes, buzzes at mains frequency and spits
    servo: () => { let at = 0; for (const hz of [[190, 250], [250, 165], [170, 230, 200]][Math.floor(R() * 3)]) { const n = 0.16 + R() * 0.2; motor(at, hz, n, 0.8); hiss('bandpass', hz * 9, n, 0.22, at, { q: 4, up: 0.03, rough: hz / 4 }); hiss('bandpass', 1700, 0.012, 0.5, at + n, { q: 2 }); at += n + 0.05; } }, // an arm swings, stops with a click and swings again
    laser: () => { const n = 0.45 + R() * 0.3, hum = (f, v, type) => { const o = cx.createOscillator(), g = cx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(v, 0.02); g.gain.setValueAtTime(v, n - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, n); o.connect(g); g.connect(to); o.start(0); o.stop(n); }; hum(118, 0.5, 'sawtooth'); hum(119.4, 0.5, 'sawtooth'); hum(944, 0.07, 'square'); hum(949, 0.07, 'square'); hiss('highpass', 4200, n, 0.3, 0, { up: 0.02, rough: 118 }); clack(0, 0.35); }, // a cutter: a steady hum and the hiss of hot metal
    // ---------- hits ----------
    ping: () => { hiss('bandpass', 3600, 0.02, 0.8, 0, { q: 1.5 }); hiss('lowpass', 900, 0.03, 0.6); ring([1870, 2930, 4410], 0.05, 0.07); }, // a bullet on armour plate
    clang: () => { hiss('lowpass', 1400, 0.07, 1.6); thump(85, 0.12, 1.1); ring([283, 467, 811, 1370, 2210], 0.32, 0.22); },
    sizzle: () => { gun({ crack: 0.8, body: 0.9, hz: 1200, long: 0.07 }); hiss('highpass', 3800, 0.4, 0.3, 0.01, { rough: 75 }); },
    pop: () => blast({ hz: 1500, long: 0.24, low: 82, crack: 0.8 }), burst: () => blast({ hz: 1300, long: 0.42, low: 62, crack: 1, bits: 5 }), blast: () => blast({ hz: 950, long: 0.85, low: 46, crack: 1, bits: 12 }), bigblast: () => blast({ hz: 800, long: 1.35, low: 34, crack: 1.3, bits: 22 }),
    quake: () => { hiss('lowpass', 300, 0.45, 2, 0, { up: 0.02, rough: 19 }); thump(48, 0.3, 1.6); scraps(9, 0.08, 0.45); },
    // ---------- things being destroyed ----------
    boom1: () => blast({ hz: 1500, long: 0.5, low: 70, crack: 1.1, bits: 8 }), boom2: () => { blast({ hz: 1100, long: 0.85, low: 50, crack: 1.2, bits: 15 }); hiss('lowpass', 700, 0.4, 1.2, 0.13, { rough: 21 }); },
    boom3: () => { blast({ hz: 850, long: 1.5, low: 34, crack: 1.5, bits: 26 }); blast({ hz: 1000, long: 0.6, low: 48, crack: 0.7 }, 0.2); blast({ hz: 800, long: 0.7, low: 42, crack: 0.7 }, 0.41); },
    falling: () => { hiss('lowpass', 800, 0.7, 1.4, 0, { up: 0.1, rough: 27 }); hiss('bandpass', 1900, 0.4, 0.3, 0, { rough: 34 }); }, // an engine on fire
    crash: () => { blast({ hz: 950, long: 1.2, low: 40, crack: 1.1, bits: 24 }); for (const t of [0.17, 0.36, 0.5]) blast({ hz: 900, long: 0.5, low: 52, crack: 0.5 }, t); hiss('lowpass', 420, 1.3, 1.5, 0.5, { up: 0.12, rough: 13 }); },
    crash2: () => { blast({ hz: 800, long: 1.8, low: 32, crack: 1.4, bits: 40 }); for (let i = 1; i < 6; i++) blast({ hz: 950 - i * 60, long: 0.6, low: 46, crack: 0.5 }, i * 0.17 + R() * 0.03); hiss('lowpass', 340, 2, 1.8, 0.7, { up: 0.2, rough: 11 }); scraps(20, 0.9, 1.3); },
    // ---------- the Doomsday missile ----------
    launch: () => { hiss('lowpass', 700, 2.2, 2, 0, { up: 0.25, rough: 23 }); hiss('bandpass', 1800, 2, 0.5, 0.05, { up: 0.3, rough: 31 }); hiss('lowpass', 100, 2.4, 1.8, 0, { up: 0.2 }); clack(0, 0.6); },
    doom: () => { hiss('highpass', 1500, 0.06, 1.6); blast({ hz: 700, long: 2.6, low: 26, crack: 1.8, bits: 40 }); for (const t of [0.12, 0.3, 0.55]) blast({ hz: 520, long: 1.3, low: 32, crack: 0.4 }, t); hiss('lowpass', 160, 3, 2.4, 0.15, { up: 0.3, rough: 9 }); },
    // ---------- moving and working ----------
    stomp: () => { hiss('lowpass', 260, 0.2, 2); thump(40, 0.2, 1.8); hiss('bandpass', 1700, 0.05, 0.16, 0.05, { q: 3 }); ring([390, 655], 0.09, 0.05, 0.05); }, step: () => { hiss('lowpass', 420, 0.09, 1.4); thump(62, 0.08, 0.7); clack(0.03, 0.1); },
    dig: () => { hiss('bandpass', 2300, 0.03, 0.8, 0, { q: 1.5 }); hiss('lowpass', 700, 0.05, 0.8); scraps(4, 0.03, 0.12); },
    place: () => { hiss('lowpass', 500, 0.14, 0.7); thump(70, 0.12, 0.4); clack(0.07, 0.2); },
    coin: () => { notes([660, 880, 1320, 1760], 0.055, 0.07, 0.09); tone(2640, 2640, 0.45, 0.06, 'square', 0.22); tone(1320, 1320, 0.45, 0.06, 'triangle', 0.22); }, // the front page's any key
    look: () => { tone(990, 990, 0.09, 0.08); tone(1480, 1480, 0.2, 0.07, 'square', 0.1); },
    built: () => { tone(520, 780, 0.08, 0.08); tone(780, 1040, 0.1, 0.08, 'square', 0.09); }, ready: () => { notes([390, 520], 0.1, 0.09, 0.08); tone(780, 780, 0.16, 0.08, 'square', 0.2); }, tech: () => notes([440, 660, 880], 0.09, 0.12, 0.08), upgrade: () => notes([330, 440, 550, 660], 0.07, 0.1, 0.07),
    // ---------- orders ----------
    click: () => tone(520, 780, 0.06, 0.12), select: () => tone(700, 760, 0.05, 0.06), order: () => { tone(420, 640, 0.07, 0.09); tone(640, 900, 0.06, 0.07, 'square', 0.06); }, patrol: () => { tone(420, 640, 0.07, 0.09); tone(640, 420, 0.09, 0.07, 'square', 0.07); }, stop: () => tone(420, 210, 0.1, 0.09), no: () => tone(190, 130, 0.16, 0.1),
    // ---------- the match ----------
    siren: () => { for (const t of [0, 0.7]) { tone(392, 392, 0.34, 0.1, 'sawtooth', t); tone(294, 294, 0.34, 0.1, 'sawtooth', t + 0.35); } }, // two steady notes, like a works alarm
    alarm: () => { for (const t of [0, 0.26, 0.52]) tone(700, 480, 0.18, 0.09, 'square', t); }, win: () => notes([390, 520, 650, 780], 0.15, 0.25, 0.1), lost: () => notes([390, 330, 260, 190], 0.22, 0.35, 0.1, 0.95),
  };
  // ---------- voices: machine syllables over a radio, never words, with the robot's own mechanics underneath ----------
  // hz: how deep. pace: how quick. body: what moves when it answers. grit: how rough, in flutters a second. big: 0 to 1, larger ones have a deeper throat
  const VOICES = {
    worker: { hz: 135, pace: 1, body: 'servo', grit: 38, big: 0.35 }, rifle: { hz: 118, pace: 1.1, body: 'bolt', grit: 45, big: 0.4 }, shield: { hz: 84, pace: 0.85, body: 'plate', grit: 32, big: 0.65 }, spider: { hz: 210, pace: 1.6, body: 'legs', grit: 70, big: 0.1 },
    repair: { hz: 165, pace: 1.15, body: 'servo', grit: 28, big: 0.25 }, rocket: { hz: 104, pace: 0.95, body: 'bolt', grit: 40, big: 0.5 }, hacker: { hz: 150, pace: 1.35, body: 'static', grit: 95, big: 0.2 }, cipher: { whisper: true, big: 0.2 },
    buggy: { hz: 142, pace: 1.45, body: 'engine', grit: 55, big: 0.3 }, tank: { hz: 72, pace: 0.8, body: 'tracks', grit: 26, big: 0.8 }, artillery: { hz: 80, pace: 0.75, body: 'hydraulic', grit: 30, big: 0.75 }, flakwalker: { hz: 92, pace: 1, body: 'hydraulic', grit: 48, big: 0.6 }, burrower: { hz: 66, pace: 0.8, body: 'grind', grit: 22, big: 0.8 }, titan: { hz: 44, pace: 0.55, body: 'giant', grit: 16, big: 1 },
    scout: { hz: 235, pace: 1.7, body: 'rotor', grit: 80, big: 0 }, gunship: { hz: 112, pace: 1.2, body: 'jet', grit: 50, big: 0.45 }, lifter: { hz: 88, pace: 0.85, body: 'rotor', grit: 34, big: 0.7 }, bomber: { hz: 78, pace: 0.8, body: 'jet', grit: 30, big: 0.75 }, hive: { hz: 58, pace: 0.7, body: 'swarm', grit: 64, big: 0.95 },
  };
  function syllable(at, hz, dur, vol, [f1, f2], grit) { // a buzz through two resonances, as a throat does it
    const o = cx.createOscillator(), g = cx.createGain(), m = cx.createGain(), l = cx.createOscillator(), d = cx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz; m.gain.value = 0.65; d.gain.value = 0.35; l.type = 'square'; l.frequency.value = grit; l.connect(d); d.connect(m.gain);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.014); g.gain.setValueAtTime(vol, at + dur * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(m); m.connect(g);
    for (const [f, q, v] of [[f1, 5, 1], [f2, 7, 0.7], [2900, 4, 0.18]]) { const b = cx.createBiquadFilter(), k = cx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = v * 4; g.connect(b); b.connect(k); k.connect(to); } o.start(at); o.stop(at + dur); l.start(at); l.stop(at + dur); hiss('bandpass', 2300, dur, vol * 0.14, at, { up: 0.01 }); // with a little radio hiss
  }
  function motor(at, hz, dur, vol) { const o = cx.createOscillator(), f = cx.createBiquadFilter(), g = cx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.75, at); o.frequency.linearRampToValueAtTime(hz, at + dur * 0.3); f.type = 'bandpass'; f.frequency.value = hz * 4; f.Q.value = 1.2; fade(g, at, 0.03, dur, vol); o.connect(f); f.connect(g); g.connect(to); o.start(at); o.stop(at + dur); hiss('bandpass', hz * 7, dur, vol * 0.5, at, { q: 2, up: 0.03 }); }
  const BODY = { // long: how long the answer takes
    servo: (n) => { motor(0, 260, 0.16, 0.5); motor(0.2, 330, n * 0.5, 0.35); }, bolt: () => { clack(0, 0.7); clack(0.09, 0.5); }, plate: () => { thump(70, 0.12, 1); ring([310, 530, 880], 0.16, 0.14); }, legs: (n) => { for (let i = 0; i < 7; i++) hiss('bandpass', 2600 + R() * 1200, 0.014, 0.8, i * n / 8, { q: 3 }); },
    static: (n) => { for (let i = 0; i < 8; i++) hiss('bandpass', 900 + R() * 3000, 0.03, 0.6, i * n / 8, { q: 6, rough: 130 }); }, hush: (n) => { hiss('highpass', 2500, n, 0.16, 0, { up: n * 0.4 }); clack(0, 0.12); }, engine: (n) => { hiss('lowpass', 420, n, 1.1, 0, { up: 0.08, rough: 62 }); hiss('bandpass', 1300, n, 0.25, 0, { up: 0.08, rough: 62 }); },
    tracks: (n) => { hiss('lowpass', 240, n + 0.1, 1.6, 0, { up: 0.1, rough: 28 }); clack(0.05, 0.4); clack(n * 0.8, 0.3); }, hydraulic: (n) => { hiss('bandpass', 1500, n * 0.6, 0.5, 0, { q: 0.8, up: 0.09 }); thump(60, 0.12, 0.9, n * 0.55); }, grind: (n) => { hiss('lowpass', 500, n + 0.1, 1.6, 0, { up: 0.1, rough: 21 }); hiss('bandpass', 1700, n, 0.3, 0, { q: 2, up: 0.1, rough: 33 }); },
    giant: (n) => { thump(38, 0.35, 1.8); hiss('lowpass', 200, n + 0.3, 1.8, 0, { up: 0.15, rough: 13 }); hiss('bandpass', 1100, n * 0.5, 0.45, n * 0.6, { q: 0.8, up: 0.08 }); ring([140, 233, 391], 0.7, 0.16, 0.04); }, rotor: (n) => { hiss('lowpass', 900, n + 0.1, 0.9, 0, { up: 0.08, rough: 36 }); }, jet: (n) => { hiss('lowpass', 1600, n + 0.15, 0.55, 0, { up: 0.12 }); hiss('bandpass', 3100, n, 0.14, 0, { q: 3, up: 0.12 }); }, swarm: (n) => { for (const h of [148, 157, 171]) motor(R() * 0.05, h, n + 0.1, 0.25); },
  }, THROATS = [[480, 1500], [340, 2050], [690, 1150], [420, 880], [590, 1750], [520, 1250]];
  function whisper(mood) { // the Cipher: one long breath without a buzz. The throat never stops sliding, and it runs through drawn-out s and sh sounds, like a snake
    const n = { select: 0.95, order: 1.1, attack: 0.85 }[mood], hard = mood === 'attack', steps = hard ? 7 : 6, at = (i) => 0.03 + n * i / steps, src = cx.createBufferSource(), breath = cx.createGain(), m = cx.createGain(), l = cx.createOscillator(), d = cx.createGain(); src.buffer = HISSES; src.loop = true;
    l.type = 'triangle'; l.frequency.setValueAtTime(hard ? 34 : 24, 0); l.frequency.linearRampToValueAtTime(hard ? 22 : 31, n); m.gain.value = 0.72; d.gain.value = 0.28; l.connect(d); d.connect(m.gain); // a dry rattle at the back of the throat
    breath.gain.setValueAtTime(0.0001, 0); for (let i = 0; i <= steps; i++) breath.gain.linearRampToValueAtTime(i === steps ? 0.0001 : i % 2 ? 1.1 : 0.4, at(i) + 0.04); src.connect(breath); breath.connect(m);
    const slide = [0, 1, 2, 3, 4, 5, 6, 7].map(() => THROATS[Math.floor(R() * THROATS.length)]); for (const [k, q, v] of [[0, 6, 2.4], [1, 9, 2.6]]) { const b = cx.createBiquadFilter(), g = cx.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(slide[0][k] * 1.15, 0); for (let i = 1; i <= steps; i++) b.frequency.exponentialRampToValueAtTime(slide[i][k] * 1.15, at(i)); g.gain.value = v; m.connect(b); b.connect(g); g.connect(to); }
    for (let i = 0; i < steps; i += 2) { // the s and sh sounds between the vowels, each sliding into the next
      const s = cx.createBufferSource(), b = cx.createBiquadFilter(), g = cx.createGain(), t = i ? at(i) - 0.07 : 0, long = n / steps * (i + 2 >= steps ? 2 : 1.5), hiss1 = 4200 + R() * 2600; s.buffer = HISSES; s.loop = true; b.type = 'bandpass'; b.Q.value = 2.2; b.frequency.setValueAtTime(hiss1, t); b.frequency.exponentialRampToValueAtTime(hiss1 * (R() < 0.5 ? 0.6 : 1.35), t + long); fade(g, t, long * 0.45, long, hard ? 1 : 0.75); s.connect(b); b.connect(g); g.connect(to); s.start(t, R() * 2); s.stop(t + long);
    }
    if (hard) for (const t of [at(2), at(5)]) hiss('bandpass', 2600, 0.03, 1.1, t, { q: 1.5 }); // two spat consonants
    src.start(0, R() * 2); src.stop(n + 0.15); l.start(0); l.stop(n + 0.15);
  }
  function speak(id, mood) { // select: two syllables, the last higher, as if asking. order: two level ones. attack: three, quick, hard and lower
    if (VOICES[id].whisper) return whisper(mood); const v = VOICES[id], S = { select: [1, 1.16], order: [1.04, 0.98], attack: [0.98, 0.98, 0.84] }[mood], hard = mood === 'attack', one = (hard ? 0.095 : 0.135) / v.pace, long = S.length * one * 1.15, throat = 1.18 - v.big * 0.5; let last = -1, at = 0.05;
    BODY[v.body](long + 0.06); S.forEach((n, i) => { let k; do k = Math.floor(R() * THROATS.length); while (k === last); last = k; const d = one * (0.8 + R() * 0.4) * (i === S.length - 1 ? 1.25 : 1); syllable(at, v.hz * n * (0.98 + R() * 0.04), d, hard ? 1.1 : 0.8, THROATS[k].map((f) => f * throat), v.grit); at += d * 1.08; }); if (hard) { clack(at, 0.6); thump(75, 0.09, 0.7, at); }
  }
  const MOODS = ['select', 'order', 'attack'], spoken = (n) => n.includes('.'); for (const id in VOICES) for (const m of MOODS) SOUNDS[`${id}.${m}`] = () => speak(id, m);
  // How loud each battle sound is (its loudest 50 ms). The ones not listed are beeps, played as they are.
  const LOUD = { spider: 0.018, wasp: 0.018, rifle: 0.04, buggy: 0.045, gunship: 0.05, turret: 0.075, flak: 0.065, rocket: 0.06, missile: 0.055, cannon: 0.13, titan: 0.17, artillery: 0.15, siege: 0.22, beam: 0.075, punch: 0.03, drill: 0.07, release: 0.02, hack: 0.02, heal: 0.014, weld: 0.009, arc: 0.03, servo: 0.034, laser: 0.03, ping: 0.012, clang: 0.045, sizzle: 0.03, pop: 0.055, burst: 0.085, blast: 0.15, bigblast: 0.22, quake: 0.1, boom1: 0.1, boom2: 0.15, boom3: 0.22, falling: 0.045, crash: 0.18, crash2: 0.24, launch: 0.13, doom: 0.32, stomp: 0.06, step: 0.014, dig: 0.012, place: 0.04 };
  for (const id in VOICES) for (const m of MOODS) LOUD[`${id}.${m}`] = 0.045 + VOICES[id].big * 0.035 + (m === 'attack' ? 0.01 : 0);
  const ECHO = { 'cipher.select': 0.45, 'cipher.order': 0.45, 'cipher.attack': 0.45, doom: 0.8, launch: 0.3, spider: 0.25, wasp: 0.2, rifle: 0.5, buggy: 0.45, gunship: 0.45, turret: 0.55, flak: 0.5, cannon: 0.7, titan: 0.75, artillery: 0.85, siege: 0.95, beam: 0.9, blast: 0.6, bigblast: 0.75, boom1: 0.4, boom2: 0.55, boom3: 0.7, crash: 0.6, crash2: 0.7, burst: 0.4, pop: 0.45 }; // how much open country each one rings across
  const GAP = { rifle: 60, spider: 70, buggy: 120, gunship: 130, wasp: 130, turret: 110, flak: 110, ping: 70, clang: 90, cannon: 80, titan: 110, artillery: 120, siege: 200, rocket: 100, missile: 120, burst: 70, pop: 80, blast: 90, bigblast: 160, beam: 80, sizzle: 120, punch: 90, drill: 250, quake: 150, release: 180, hack: 300, heal: 400, weld: 420, arc: 240, servo: 240, laser: 500, dig: 260, boom1: 70, boom2: 90, boom3: 150, falling: 150, crash: 150, crash2: 200, stomp: 160, step: 160 }, played = {}; // ms between two of the same, so a battle doesn't roar

  // ---------- working them out ----------
  const CURVE = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * 4)); // squashes the peaks, as a real bang does to a microphone
  const FIELD = (() => { const d = new Float32Array(RATE * 1.1); let low = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; low += ((R() * 2 - 1) - low) * (0.32 * Math.exp(-t * 3) + 0.03); d[i] = t < 0.03 ? 0 : low * Math.exp(-t * 5.5) * 0.6; } for (const [t, v] of [[0.043, 0.5], [0.071, 0.4], [0.118, 0.3], [0.19, 0.2]]) for (let k = 0; k < 60; k++) d[Math.floor(t * RATE) + k] += v * Math.exp(-k / 14) * (R() * 2 - 1); return buffer(d); })(); // the echo of a wide open place
  function loudest(d) { let top = 0; for (let i = 0; i + 2205 <= d.length; i += 551) { let s = 0; for (let j = 0; j < 2205; j++) s += d[i + j] ** 2; top = Math.max(top, s); } return Math.sqrt(top / 2205); }
  async function render(name) {
    const real = !!LOUD[name], c = new OfflineAudioContext(1, RATE * (spoken(name) ? (ECHO[name] ? 2.1 : 1.6) : 4), RATE); cx = c; tune = real && !spoken(name) ? 0.93 + R() * 0.14 : 1; to = c.createGain();
    if (real) { const w = c.createWaveShaper(), e = c.createConvolver(), g = c.createGain(); to.gain.value = 0.25; w.curve = CURVE; w.oversample = '2x'; to.connect(w); w.connect(c.destination); if (ECHO[name]) { e.buffer = FIELD; g.gain.value = ECHO[name]; w.connect(e); e.connect(g); g.connect(c.destination); } } else to.connect(c.destination);
    SOUNDS[name](); const d = (await c.startRendering()).getChannelData(0); let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); const k = real ? Math.min(LOUD[name] / loudest(d), 0.95 / peak) : 1; let end = 0; for (let i = 0; i < d.length; i++) { d[i] *= k; if (Math.abs(d[i]) > 0.0008) end = i; }
    const l = d.slice(0, Math.max(2205, end + 1)); for (let i = 1; i <= 400; i++) l[l.length - i] *= i / 400; return buffer(l);
  }
  let took = 0; const ready = {}, done = (async () => { for (let v = 0; v < 3; v++) for (const n of [...Object.keys(SOUNDS).filter((q) => !spoken(q)).reverse(), ...Object.keys(SOUNDS).filter(spoken)]) if (!v || LOUD[n]) (ready[n] = ready[n] || []).push(await render(n)); took = performance.now(); })(); // orders first, voices last; battle sounds get three versions, so fast guns don't repeat exactly
  let talking = null, busy = []; // when each sound now playing is mostly over
  return {
    names: Object.keys(SOUNDS), voices: Object.keys(VOICES), done, get took() { return took; },
    play(name, { pan = 0, vol = 1 } = {}) {
      const t = performance.now(), l = ready[name]; if (!ac || muted || ac.state !== 'running' || !l || t - (played[name] || -1e9) < (GAP[name] || 0) || vol < 0.03) return false; busy = busy.filter((e) => e > t); if (busy.length > 26 && LOUD[name]) return false; // enough going on already
      played[name] = t; busy.push(t + 350); const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = l[Math.floor(R() * l.length)]; if (LOUD[name]) s.playbackRate.value = 0.96 + R() * 0.08; g.gain.value = vol; p.pan.value = pan; s.connect(g); g.connect(p); p.connect(bus.effects); s.start(); return true;
    },
    voice(name) { // one robot speaks at a time: a new answer cuts the last one short. False if it can't be played
      const l = ready[name]; if (!ac || muted || ac.state !== 'running' || !l) return false; const t = ac.currentTime; if (talking) { talking.gain.setValueAtTime(1, t); talking.gain.linearRampToValueAtTime(0, t + 0.03); }
      const s = ac.createBufferSource(), g = talking = ac.createGain(); s.buffer = l[Math.floor(R() * l.length)]; s.connect(g); g.connect(bus.voices); s.start(); return true;
    },
    async measure(name) { await done; const d = ready[name][0].getChannelData(0); let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v)); return { peak, loud: loudest(d), secs: d.length / RATE, data: d }; }, // data: the sound itself
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('bc_mute', muted ? '1' : '0'); if (out) out.gain.value = muted ? 0 : LEVEL / 0.64; },
    volume(k, v) { if (v != null) { VOL[k] = v; if (bus[k]) bus[k].gain.setTargetAtTime(v * v, ac.currentTime, 0.02); localStorage.setItem('bc_vol', JSON.stringify(VOL)); } return VOL[k]; }, // effects, voices or music, 0 to 1
    wake: init, // tries before any click: some browsers allow it on pages you use a lot
    bus(k) { return ac ? { ac, to: bus[k] } : null; },
  };
})();
