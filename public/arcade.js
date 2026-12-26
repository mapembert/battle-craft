// The front page's music: arcade tunes, made by code (no files). Each is a loop worked out once in the background; HOME names the one the front page plays.
// A metal tune (riff): guitar riffs as text, bar by bar: half steps above the lowest string (root) and a length in sixteenths; x: muted with the palm. hook: a stuttering machine voice; lead: a guitar on top.
// Another tune: chords, and melodies as text, bar by bar, note.length with the length in sixteenths ('-' rests; every bar adds up to 16). form: the order of its sections.
'use strict';
window.ARCADE = (() => {
  const RATE = 32000, TAIL = 3, HOME = 'merica', R = Math.random, hz = (n) => 440 * 2 ** ((n - 69) / 12), STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const key = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); }, chord = (s) => { const m = /^([A-G][#b]?)(m?)$/.exec(s), r = key(m[1] + '3'); return [r, r + (m[2] ? 3 : 4), r + 7]; };
  const TUNES = {
    foundry: { name: 'Iron Foundry', bpm: 138, root: 38, form: ['I', 'A', 'A', 'A+', 'A+', 'B', 'B', 'C', 'A+', 'A+', 'B', 'B'], snare: { A: [4, 12], B: [8], C: [8] }, riff: {
      A: '0x.1 0x.1 -.1 0x.1 0x.1 -.1 3.2 0x.1 0x.1 -.1 0x.1 1.4 | 0x.1 0x.1 -.1 0x.1 0x.1 -.1 6.2 0x.1 0x.1 -.1 0x.1 5.2 3.2 | 0x.1 0x.1 -.1 0x.1 0x.1 -.1 3.2 0x.1 0x.1 -.1 0x.1 1.4 | 8.3 7.3 6.2 3.2 1.2 0.4',
      B: '0.6 1.2 0.4 -.2 1.2 | 0.6 1.2 3.4 1.4 | 0.6 1.2 0.4 -.2 6.2 | 5.4 3.4 1.4 0x.1 0x.1 0x.1 0x.1',
      C: '0x.1 -.2 0x.1 -.2 0x.1 0x.1 -.4 0x.1 -.1 0x.1 0x.1 | 0x.1 -.2 0x.1 -.2 0x.1 0x.1 -.4 1.4 | 0x.1 -.2 0x.1 -.2 0x.1 0x.1 -.4 0x.1 -.1 0x.1 0x.1 | 6.8 1.8' },
      hook: 'D5.1 D5.1 -.1 D5.1 -.2 Eb5.2 D5.1 D5.1 -.1 D5.1 G#5.4 | D5.1 D5.1 -.1 D5.1 -.2 A5.2 D5.1 D5.1 -.1 D5.1 Eb5.4 | D5.1 D5.1 -.1 D5.1 -.2 Eb5.2 D5.1 D5.1 -.1 D5.1 G#5.4 | -.8 A5.1 A5.1 G#5.1 G#5.1 Eb5.1 Eb5.1 D5.2',
      lead: 'A4.6 G#4.2 A4.8 | A4.6 C5.2 Eb5.8 | A4.6 G#4.2 D5.8 | C5.4 A4.4 G#4.8' },
    assault: { name: 'Steel Assault', bpm: 176, root: 40, form: ['I', 'A', 'A', 'A+', 'A+', 'B', 'B', 'C', 'C', 'A+', 'A+', 'B', 'B'], snare: { A: [4, 12], B: [4, 12], C: [2, 6, 10, 14] }, rolls: true, riff: {
      A: '0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 3.2 2.2 | 0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 6.2 5.2 | 0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 0x.2 0x.1 0x.1 3.2 2.2 | 8.2 7.2 8.2 7.2 6.4 1.4',
      B: '0.8 8.8 | 3.8 1.8 | 0.8 8.8 | 6.8 7.4 0x.1 0x.1 0x.1 0x.1',
      C: '0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 1.4 | 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 6.4 5.4 | 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 0x.1 1.4 | 3.2 2.2 1.2 0.2 6.4 1.4' },
      hook: 'E5.1 -.1 E5.1 E5.1 -.4 E5.1 -.1 E5.1 E5.1 G5.2 F#5.2 | E5.1 -.1 E5.1 E5.1 -.4 E5.1 -.1 E5.1 E5.1 Bb5.2 A5.2 | E5.1 -.1 E5.1 E5.1 -.4 E5.1 -.1 E5.1 E5.1 G5.2 F#5.2 | C6.2 B5.2 C6.2 B5.2 Bb5.4 F5.4',
      lead: 'B4.4 Bb4.4 G4.4 E4.4 | D5.4 B4.4 C5.4 F4.4 | B4.4 Bb4.4 G4.4 E4.4 | Bb4.8 B4.8' },
    merica: { name: "'Merica!", bpm: 132, root: 40, eagle: true, form: ['I', 'A', 'A', 'B', 'D+', 'D+', 'C', 'B', 'B', 'D+'], snare: { A: [4, 12], B: [4, 12], D: [4, 12], C: [0, 3, 4, 6, 8, 11, 12, 14, 15] }, riff: { // eagle: a hawk and explosions instead of the factory
      I: '0.16 | 0.12 -.4 | 10.8 5.8 | 7.8 7x.2 7x.2 7x.2 7x.2',
      A: '0.2 0x.1 0x.1 3.2 5.2 0x.2 0x.2 3.2 5.2 | 0.2 0x.1 0x.1 3.2 5.2 6.1 5.1 3.2 0.4 | 0.2 0x.1 0x.1 3.2 5.2 0x.2 0x.2 3.2 5.2 | 10.4 5.4 7.4 7x.2 7x.2',
      B: '0.4 0x.2 0x.2 0.4 0x.2 0x.2 | 5.4 5x.2 5x.2 5.4 5x.2 5x.2 | 0.4 0.4 2.4 7.4 | 7.6 7x.2 7.4 10.4',
      C: '0.12 -.4 | 10.12 -.4 | 5.12 -.4 | 7.8 7x.2 7x.2 7x.2 7x.2',
      D: '0x.1 0x.1 -.1 0x.1 0x.1 -.1 3.2 0x.1 0x.1 -.1 0x.1 1.4 | 0x.1 0x.1 -.1 0x.1 0x.1 -.1 6.2 0x.1 0x.1 -.1 0x.1 5.2 3.2 | 0x.1 0x.1 -.1 0x.1 0x.1 -.1 3.2 0x.1 0x.1 -.1 0x.1 1.4 | 10.3 8.3 7.2 5.2 3.2 0.4' }, // D: the Iron Foundry's machines join in
      hook: 'E5.1 E5.1 -.1 E5.1 -.2 F5.2 E5.1 E5.1 -.1 E5.1 A#5.4 | E5.1 E5.1 -.1 E5.1 -.2 B5.2 E5.1 E5.1 -.1 E5.1 F5.4 | E5.1 E5.1 -.1 E5.1 -.2 F5.2 E5.1 E5.1 -.1 E5.1 A#5.4 | -.8 B5.1 B5.1 A#5.1 A#5.1 F5.1 F5.1 E5.2',
      lead: 'B4.3 G#4.1 E4.4 G#4.4 B4.4 | E5.12 G#5.3 F#5.1 | E5.4 G#4.4 A#4.4 B4.4 | B4.12 -.4' }, // the first line of the anthem (public domain), on a guitar turned all the way up
    coin: { name: 'Insert Coin', bpm: 152, bass: 'run', chords: { I: 'Em Em C D', A: 'Em Em C D Em G C B', B: 'C D Em Em C D G B', C: 'C D Em Em' }, form: ['I', 'A', 'A+', 'B', 'C', 'A+'],
      A: 'E5.3 B4.3 E5.2 G5.4 F#5.2 E5.2 | B5.6 A5.2 G5.4 F#5.2 G5.2 | E5.3 G5.3 C6.2 B5.4 A5.2 G5.2 | A5.6 F#5.2 D5.4 E5.2 F#5.2 | G5.3 E5.3 G5.2 B5.4 A5.2 G5.2 | D6.6 B5.2 G5.4 A5.2 B5.2 | C6.3 B5.3 A5.2 G5.4 A5.2 G5.2 | F#5.4 D#5.4 F#5.4 B5.4',
      B: 'E6.6 D6.2 C6.4 G5.4 | D6.6 C6.2 A5.4 F#5.4 | B5.2 E5.2 G5.2 B5.2 E6.4 D6.4 | B5.12 -.4 | C6.2 B5.2 C6.2 G5.2 E5.4 G5.4 | D6.2 C6.2 D6.2 A5.2 F#5.4 A5.4 | B5.4 D6.4 G6.6 F#6.2 | D#6.4 B5.4 F#6.8' },
    metal: { name: 'Night Shift', bpm: 124, bass: 'pump', pad: true, chords: { I: 'Dm Bb F C', A: 'Dm Bb F C Dm Bb F C', B: 'Gm Dm Bb A Gm Dm Bb A', C: 'Bb C Dm Dm' }, form: ['I', 'A', 'A+', 'B', 'C', 'A+'],
      A: 'A5.6 F5.2 D5.8 | F5.4 G5.4 A5.4 Bb5.4 | C6.6 A5.2 F5.8 | G5.4 E5.4 G5.8 | A5.6 D6.2 D6.8 | D6.4 C6.4 Bb5.4 A5.4 | A5.6 G5.2 F5.4 C5.4 | E5.8 G5.8',
      B: 'Bb5.3 A5.3 G5.2 D5.4 G5.4 | A5.3 G5.3 F5.2 D5.8 | D6.3 C6.3 Bb5.2 F5.4 Bb5.4 | C#6.6 A5.2 E5.8 | G5.2 A5.2 Bb5.2 D6.2 G6.8 | F6.6 E6.2 D6.8 | D6.2 F6.2 D6.2 Bb5.2 F5.4 Bb5.4 | A5.4 C#6.4 E6.8' },
    score: { name: 'High Score', bpm: 168, bass: 'bounce', chords: { I: 'G Em C D', A: 'G Em C D G Em C D', B: 'Am D Bm Em C D G G', C: 'C D Bm Em' }, form: ['I', 'A', 'A+', 'B', 'C', 'A+'],
      A: 'G5.2 -.2 B5.2 D6.2 -.2 B5.2 D6.2 G6.2 | E6.4 B5.2 G5.2 -.2 G5.2 B5.4 | C6.2 -.2 E6.2 G6.2 -.2 E6.2 C6.4 | D6.2 A5.2 F#5.2 A5.2 D6.8 | G5.2 -.2 B5.2 D6.2 -.2 B5.2 D6.2 G6.2 | B6.4 G6.2 E6.2 -.2 E6.2 B5.4 | C6.2 D6.2 E6.2 G6.2 E6.2 D6.2 C6.2 A5.2 | D6.2 C6.2 A5.2 F#5.2 D6.8',
      B: 'E6.3 C6.3 A5.2 E5.4 A5.4 | F#6.3 D6.3 A5.2 F#5.4 A5.4 | D6.3 B5.3 F#5.2 B5.4 D6.4 | E6.6 B5.2 G5.8 | G6.2 E6.2 C6.2 E6.2 G6.4 E6.4 | A6.2 F#6.2 D6.2 F#6.2 A6.4 F#6.4 | G6.2 D6.2 B5.2 D6.2 G6.2 B6.2 G6.2 D6.2 | G6.8 -.8' },
  };
  const BASS = { run: [0, 0, 12, 0, 0, 12, 0, 7], pump: [null, 0, null, 0, null, 0, null, 12], bounce: [0, 12, 0, 12, 0, 12, 7, 12] }; // eighths, above the chord's lowest note
  const bars = (text) => text.split('|').map((b) => b.trim().split(/\s+/).map((q) => { const [n, l] = q.split('.'); return [n === '-' ? 0 : key(n), +l]; })), picks = (text) => text.split('|').map((b) => b.trim().split(/\s+/).map((q) => { const [n, l] = q.split('.'); return [n === '-' ? null : parseInt(n, 10), +l, n.endsWith('x')]; })), long = (T) => T.form.reduce((n, f) => n + (T.riff ? 4 : T.chords[f[0]].split(' ').length), 0) * 240 / T.bpm;
  const even = (T) => [...(T.riff ? [...Object.values(T.riff).map(picks), ...[T.hook, T.lead, T.solo].filter(Boolean).map(bars)] : [bars(T.A), bars(T.B)])].every((s) => s.length === (T.riff ? 4 : 8) && s.every((b) => b.reduce((n, q) => n + q[1], 0) === 16)); // does every bar add up?
  // Mixed sample by sample: far quicker than thousands of Web Audio nodes (about a second instead of a minute).
  const SIZE = 2048, waves = {}; function wave(kind, n) { // one turn of a chip's wave, with no overtones too high for the recording
    const f = hz(n), id = kind + Math.floor(n / 3), top = Math.min(60, Math.floor(RATE * 0.45 / (f * 1.2))); if (waves[id]) return waves[id]; const w = waves[id] = new Float32Array(SIZE + 1), duty = { thin: 0.125, lead: 0.25, wide: 0.5 }[kind];
    for (let i = 1; i <= top; i++) { const v = duty ? 2 / (i * Math.PI) * Math.sin(i * Math.PI * duty) : kind === 'saw' ? 0.64 / i : i % 2 ? 0.81 / (i * i) : 0; if (v) for (let j = 0; j <= SIZE; j++) w[j] += v * (kind === 'saw' ? Math.sin(j / SIZE * 2 * Math.PI * i) : Math.cos(j / SIZE * 2 * Math.PI * i)); } return w;
  }
  const NOISE = new Float32Array(RATE).map(() => R() * 2 - 1);
  async function record(T) {
    const S = 15 / T.bpm, LONG = long(T), size = Math.round(RATE * (LONG + TAIL)), buf = new AudioBuffer({ length: size, sampleRate: RATE, numberOfChannels: 2 }), L = buf.getChannelData(0), Q = buf.getChannelData(1), sent = new Float32Array(size), THIN = 'thin', LEAD = 'lead', WIDE = 'wide'; // S: a sixteenth; L, Q: left and right; sent: what the echo repeats
    const sides = (p) => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];
    const beep = (kind, n, at, dur, vol, { pan = 0, bend = 0, shake = 0, send = 0, low = 0 } = {}) => { // one note. bend and shake in hundredths of a half step, low: softer above this many Hz
      const w = wave(kind, n), from = Math.round(at * RATE), len = Math.round(dur * RATE), [l, r] = sides(pan), base = hz(n) * 2 ** (bend / 1200) / RATE * SIZE, up = 0.004 * RATE, fall = Math.min(0.09, dur * 0.5) * RATE, off = len * 0.8, k = low ? 1 - Math.exp(-2 * Math.PI * low / RATE) : 1; let ph = 0, y = 0, z = 0;
      for (let i = 0; i < len; i++) { const e = i < up ? i / up : i < fall ? 1 - 0.38 * (i - up) / (fall - up) : i < off ? 0.62 : 0.62 * (len - i) / (len - off); ph += shake ? base * (1 + shake * i / len * Math.sin(i / RATE * 35.2) * 0.000578) : base; if (ph >= SIZE) ph -= SIZE; const j = ph | 0, a = w[j]; let v = (a + (w[j + 1] - a) * (ph - j)) * e * vol; if (low) { y += (v - y) * k; z += (y - z) * k; v = z; } L[from + i] += v * l; Q[from + i] += v * r; if (send) sent[from + i] += v; }
    };
    const hiss = (type, f, at, dur, vol, pan = 0) => { // noise through a filter, dying away
      const from = Math.round(at * RATE), len = Math.round(dur * RATE), [l, r] = sides(pan), w = 2 * Math.PI * f / RATE, c = Math.cos(w), al = Math.sin(w) / 1.4, a0 = 1 + al, b0 = (type === 'highpass' ? (1 + c) / 2 : al) / a0, b1 = type === 'highpass' ? -2 * b0 : 0, b2 = type === 'highpass' ? b0 : -b0, a1 = -2 * c / a0, a2 = (1 - al) / a0, fade = (0.0005 / vol) ** (1 / len); let q = Math.floor(R() * RATE), g = vol, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < len; i++) { const x = NOISE[q]; if (++q === RATE) q = 0; const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; g *= fade; L[from + i] += y * g * l; Q[from + i] += y * g * r; }
    };
    const drop = (f0, f1, at, dur, vol, pan = 0) => { const from = Math.round(at * RATE), len = Math.round(dur * RATE), [l, r] = sides(pan), bend = (f1 / f0) ** (1 / (len * 0.35)), fade = (0.0005 / vol) ** (1 / len); let f = f0, g = vol, ph = 0; for (let i = 0; i < len; i++) { if (i < len * 0.35) f *= bend; g *= fade; ph += f / RATE * 2 * Math.PI; const v = Math.sin(ph) * g; L[from + i] += v * l; Q[from + i] += v * r; } };
    const kick = (at) => { drop(170, 48, at, 0.24, 0.62); hiss('highpass', 3000, at, 0.012, 0.16); }, snare = (at, v = 1) => { hiss('bandpass', 2100, at, 0.17, 0.5 * v); hiss('highpass', 5000, at, 0.1, 0.16 * v); drop(260, 175, at, 0.11, 0.26 * v); }, tom = (at, f, pan) => drop(f * 1.8, f, at, 0.22, 0.45, pan), crash = (at) => { hiss('highpass', 4200, at, 1.5, 0.2, -0.25); hiss('bandpass', 7500, at, 1, 0.14, 0.3); };
    if (T.riff) await metal(); else await chip();
    async function chip() { let at = 0; for (const [part, name] of T.form.entries()) {
      const k = name[0], full = name.endsWith('+'), list = T.chords[k].split(' ').map(chord), tune = T[k] ? bars(T[k]) : null, calm = k === 'I' || k === 'C'; if (part !== 4) crash(at);
      for (const [bar, ch] of list.entries()) { await new Promise((ok) => setTimeout(ok)); // a bar at a time, so the picture keeps moving
        const t = at + bar * 16 * S, last = bar === list.length - 1, root = ch[0] - 12, up = [...ch, ch[0] + 12, ch[1] + 12, ch[2] + 12];
        for (let i = 0; i < 16; i++) { const n = up[[0, 1, 2, 3, 4, 5, 4, 3][(i + (bar % 2) * 2) % 8]] + 12; beep(THIN, n, t + i * S, S * 0.85, calm ? 0.1 + 0.05 * bar / list.length : 0.055, { pan: i % 2 ? 0.55 : -0.55, send: calm }); } // broken chords, as fast as the chip can go
        if (k !== 'I' || bar > 1) BASS[T.bass].forEach((v, i) => { if (v == null) return; const n = root + v; beep('triangle', n, t + i * 2 * S, S * 1.8, 0.34); beep(WIDE, n, t + i * 2 * S, S * 1.7, 0.13, { low: 900 }); });
        if (T.pad) for (const n of ch) for (const s of [-1, 1]) beep('saw', n + 12, t, S * 15.8, 0.035, { bend: s * 9, pan: s * 0.7, low: 1500 });
        if (full || k === 'B') for (const i of [0, 3, 6, 10]) for (const n of ch) beep(WIDE, n + 12, t + i * S, S * 1.3, 0.035, { pan: n % 2 ? 0.4 : -0.4, low: 3000 }); // short chords off the beat
        for (let b = 0; b < 4; b++) { if (!calm || (k === 'I' ? bar > 1 : b % 4 === 0)) kick(t + b * 4 * S); if (!calm && b % 2 && !(last && b === 3)) snare(t + b * 4 * S); if (T.bass === 'run' && !calm && b === 2) kick(t + (b * 4 + 2) * S); }
        if (!calm || bar > 0) for (let i = 0; i < 16; i++) if (i % 2 === 0 || !calm) hiss('highpass', 7500, t + i * S, i % 4 === 2 ? 0.09 : 0.03, i % 4 === 2 ? 0.12 : 0.055, 0.2); // hi-hats
        if (last) { if (calm) for (let i = 0; i < 16; i++) snare(t + i * S, 0.15 + i / 16 * 0.75); /* a roll into the next section */ else [[12, 200, -0.4], [13, 170, -0.1], [14, 140, 0.2], [15, 110, 0.4]].forEach(([i, f, p]) => tom(t + i * S, f, p)); }
        if (tune) { let q = 0; for (const [n, l] of tune[bar]) { if (n) { const d = l * S * 0.94, w = t + q * S, shake = l >= 4 ? 22 : 0; for (const s of [-1, 1]) beep(LEAD, n, w, d, 0.15, { bend: s * 5, pan: s * 0.18, shake, send: 1 }); if (full || k === 'B') { const m = [...ch, ...up].map((v) => v + 24).concat(up.map((v) => v + 12)).filter((v) => v < n - 2).sort((a, b) => b - a)[0]; if (m) beep(THIN, m, w, d, 0.1, { pan: 0.4, shake }); } } q += l; } } // the melody; the second time round with a voice under it
      } at += list.length * 16 * S;
    }
    { const d = Math.round(S * 3 * RATE), [l, r] = sides(0.35); for (let i = d; i < size; i++) { const v = sent[i - d]; sent[i] += v * 0.34; L[i] += v * 0.3 * l; Q[i] += v * 0.3 * r; } } // the echo
    }
    async function metal() {
      const guitars = [new Float32Array(size), new Float32Array(size)], low = new Float32Array(size), solo = new Float32Array(size);
      const pluck = (to, n, at, dur, vol, mute) => { // a string: a burst of noise going round and round, duller each time; a palm on it kills it quickly
        const d = mute ? 0.42 : 0.8, keep = mute ? 0.972 : 0.9985, turn = RATE / hz(n) - (1 - d) / d, N = Math.floor(turn), fr = turn - N, ring = new Float32Array(N + 2), from = Math.round(at * RATE), len = Math.min(size - from, Math.round(dur * RATE)); let y = 0, p = 0, sum = 0; for (let i = 0; i < ring.length; i++) { y += (R() * 2 - 1 - y) * 0.6; ring[i] = y; sum += y * y; } const k = 0.5 / Math.sqrt(sum / ring.length); for (let i = 0; i < ring.length; i++) ring[i] *= k; y = 0;
        const M = ring.length; for (let i = 0; i < len; i++) { const a = ring[(p + 1) % M], b = ring[p]; y += ((a * (1 - fr) + b * fr) * keep - y) * d; ring[p] = y; p = (p + 1) % M; to[from + i] += y * vol * Math.min(1, (len - i) / 90); }
      };
      const pass = (type, f, q = 0.7) => { const w = 2 * Math.PI * f / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, hi = type === 'high', b0 = (hi ? 1 + c : 1 - c) / 2 / a0, b1 = (hi ? -2 : 2) * b0, a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
      const amp = async (d, gain, vol, l, r, top = 4300) => { // an amplifier turned right up, and its speaker
        const tight = pass('high', 110), deep = pass('high', 75), cone = pass('low', top, 1.1), cone2 = pass('low', top * 1.15), bite = pass('high', 1500); let was = 0; for (let i = 0; i < size; i++) { if (i % 200000 === 0) await new Promise((ok) => setTimeout(ok)); const x = tight(d[i]) * gain, mid = (x + was) / 2; was = x; const v = (Math.tanh(x + 0.25) + Math.tanh(mid + 0.25)) / 2 - 0.245, y = cone2(cone(deep(v + 0.5 * bite(v)))) * vol; L[i] += y * l; Q[i] += y * r; }
      };
      const clang = (at, vol, pan = 0, f = 310) => { for (const [m, k, t] of [[1, 1, 0.9], [1.51, 0.8, 0.7], [2.33, 0.7, 0.5], [3.17, 0.6, 0.4], [4.61, 0.5, 0.25], [6.3, 0.4, 0.15]]) drop(f * m * 1.002, f * m, at, t, vol * k * 0.3, pan); hiss('bandpass', 3600, at, 0.05, vol, pan); }, steam = (at, vol, pan) => hiss('highpass', 3800, at, 0.38, vol, pan); // steel on steel; a valve letting go
      const boot = (at, v = 1) => { drop(210, 52, at, 0.17, 0.85 * v); hiss('bandpass', 3800, at, 0.02, 0.6 * v); }, crack = (at, v = 1) => { drop(330, 190, at, 0.13, 0.5 * v); hiss('bandpass', 1900, at, 0.2, 0.85 * v); hiss('highpass', 4500, at, 0.12, 0.34 * v); clang(at, 0.16 * v, 0.1, 520); };
      buf.screams = []; const hawk = (at, vol, pan, long = 1.5) => { buf.screams.push(at); // one hoarse scream, falling as it runs out of breath
        const from = Math.round(at * RATE), len = Math.round(long * RATE), [l, r] = sides(pan), thin = pass('high', 1500); let ph = 0, rough = 0; for (let i = 0; i < len; i++) { const q = i / len, f = (q < 0.08 ? 2300 + q / 0.08 * 900 : 3200 - 1150 * ((q - 0.08) / 0.92) ** 0.8) * (1 + 0.012 * Math.sin(i / RATE * 420)); rough += (R() * 2 - 1 - rough) * 0.35; ph += (f + rough * 500) / RATE * 2 * Math.PI; const e = Math.min(1, q / 0.05) * (1 - q) ** 0.7, v = thin(Math.sin(ph) + 0.45 * Math.sin(ph * 2 + 1) + 0.2 * Math.sin(ph * 3) + rough * 0.9) * (0.72 + 0.28 * Math.sin(i / RATE * 2 * Math.PI * 68)) * e * vol; L[from + i] += v * l; Q[from + i] += v * r; sent[from + i] += v * 0.8; }
      };
      const boom = (at, vol, pan = 0, long = 2) => { // an explosion: a crack, a roar that closes down, and a punch below
        const from = Math.round(at * RATE), len = Math.min(size - from, Math.round(long * RATE)), [l, r] = sides(pan); let y = 0, z = 0; for (let i = 0; i < len; i++) { const q = i / RATE, k = 0.015 + 0.5 * Math.exp(-q * 7); y += (R() * 2 - 1 - y) * k; z += (y - z) * Math.min(1, k * 2); const v = Math.tanh(z * (5 + q * 9)) * Math.exp(-q * 2.3) * (1 - i / len) * vol * (0.85 + 0.15 * Math.sin(q * 90 + R())); L[from + i] += v * l; Q[from + i] += v * r; } drop(120, 34, at, 0.7, vol * 0.9, pan); hiss('highpass', 2500, at, 0.05, vol, pan);
      }, sparks = (at, n, pan) => { for (let i = 0; i < n; i++) hiss('bandpass', 3000 + R() * 5000, at + 0.25 + R() * 1.1, 0.03 + R() * 0.05, 0.12 + R() * 0.2, pan + R() * 0.6 - 0.3); }; // fireworks crackling
      let at = 0; for (const [part, name] of T.form.entries()) { const k = name[0], full = name.endsWith('+'), intro = k === 'I', riff = picks(T.riff[intro ? (T.eagle ? 'I' : 'A') : k]), hook = full && T.hook ? bars(T.hook) : null, solo_ = full && T.solo, lead = k === 'B' ? bars(T.lead) : solo_ ? bars(T.solo) : null, up = solo_ ? 0 : 12, fresh = T.form[part - 1] !== name, done = T.form[part + 1] !== name;
        if (fresh) { crash(at); if (!T.eagle) clang(at, 0.5, -0.2); else { boom(at, 0.9, R() - 0.5); sparks(at, 26, 0.3); } } if (T.eagle && fresh && k !== 'A' && k !== 'D') hawk(at + (intro ? 4 : k === 'C' ? 2 : 60) * S, 0.34, k === 'B' ? 0.5 : -0.35, intro ? 1.9 : 1.5); // it screams at the start, in the quiet part and after the anthem
        for (let bar = 0; bar < 4; bar++) { await new Promise((ok) => setTimeout(ok)); const t = at + bar * 16 * S, last = bar === 3 && done, kicks = new Set(); let q = 0;
          for (const [n, l, mute] of riff[bar]) { const w = t + q * S, d = l * S * (mute ? 0.86 : 0.97), r = T.root + (n || 0); if (n != null) { kicks.add(q); if (!intro || bar > 1 || T.eagle) { for (const g of guitars) { pluck(g, r, w, d, mute ? 1 : 0.8, mute); pluck(g, r + 7, w, d, mute ? 0.6 : 0.7, mute); if (!mute) pluck(g, r + 12, w, d, 0.5, false); } } pluck(low, r - 12, w, d, 1, false); beep('saw', r - 12, w, d, 0.16, { low: 700 }); } q += l; }
          if (k === 'B' && T.rolls) for (let i = 0; i < 16; i++) kicks.add(i); const snares = intro ? (T.eagle ? T.snare.C : bar === 3 ? [] : [12]) : T.snare[k], march = T.eagle && (intro || k === 'C');
          for (const i of kicks) if (!snares.includes(i) && !(last && i >= 12)) boot(t + i * S, i % 4 ? 0.72 : 1); for (const i of snares) if (!(last && i >= 12)) crack(t + i * S, march ? (i % 4 ? 0.32 : 0.55) : 1);
          if (last) for (const i of [12, 13, 14, 15]) { crack(t + i * S, 0.55 + (i - 12) * 0.15); boot(t + i * S, 0.6); } if (intro && bar === 3 && !T.eagle) for (let i = 4; i < 12; i++) crack(t + i * S, 0.12 + i * 0.035);
          for (let i = 0; i < 16; i += T.rolls && k !== 'B' ? 2 : 4) { hiss('highpass', 6500, t + i * S, k === 'B' ? 0.32 : 0.05, k === 'B' ? 0.2 : 0.17, 0.3); if (k === 'B') drop(3170, 3160, t + i * S, 0.12, 0.03, 0.3); } // a tight hat, or a cymbal ringing in the wide part
          if (T.eagle) { if (k === 'D') { clang(t + 4 * S, 0.45, -0.5, 270); clang(t + 10 * S, 0.32, 0.5, 390); if (bar % 2) steam(t + 14 * S, 0.2, 0.6); } if (k === 'C' && bar) boom(t, 0.75, bar % 2 ? -0.6 : 0.6); if (k === 'C' || k === 'B' && bar === 1) sparks(t, 22, bar % 2 ? -0.5 : 0.5); if (k === 'B' && bar === 3) { boom(t + 8 * S, 0.6, -0.4, 1.4); boom(t + 12 * S, 0.7, 0.4, 1.6); } } else if (intro || k === 'C') { clang(t + 4 * S, 0.5, -0.5, 270); clang(t + 10 * S, 0.36, 0.5, 390); steam(t + 14 * S, 0.22, 0.6); } else if (bar % 2) steam(t + 14 * S, 0.12, -0.6); // the factory
          if (hook) { let h = 0; for (const [n, l] of hook[bar]) { if (n) { beep(WIDE, n, t + h * S, l * S * 0.8, 0.2, { pan: -0.12, send: 1 }); beep(THIN, n - 12, t + h * S, l * S * 0.8, 0.2, { pan: 0.12 }); } h += l; } }
          if (lead) { let h = 0; for (const [n, l] of lead[bar]) { if (n) { if (T.rolls) for (let i = 0; i < l; i++) pluck(solo, n + up, t + (h + i) * S, S * 0.98, 1, false); else pluck(solo, n + up, t + h * S, l * S * 0.98, 1, false); } h += l; } } // fast picking, or long notes
        } at += 64 * S;
      }
      await amp(guitars[0], 9, 0.36, 1, 0.12); await amp(guitars[1], 9, 0.36, 0.12, 1); await amp(low, 3, 0.3, 0.7, 0.7, 1400); await amp(solo, 7, T.eagle ? 0.36 : 0.24, 0.8, 0.6, 5000); { const d = Math.round(S * 3 * RATE); for (let i = d; i < size; i++) { const v = sent[i - d]; sent[i] += v * 0.25; L[i] += v * 0.1; Q[i] += v * 0.22; } }
      for (const d of [L, Q]) for (let i = 0; i < size; i++) d[i] = Math.tanh(d[i] * 1.15); // everything pushed together, as loud records are
    }
    const b = buf; let sum = 0, peak = 0; for (const ch of [0, 1]) for (const v of b.getChannelData(ch)) { sum += v * v; peak = Math.max(peak, Math.abs(v)); } const k = Math.min((T.riff ? 0.17 : 0.15) / Math.sqrt(sum / b.length / 2), 0.92 / peak); for (const ch of [0, 1]) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= k; } return b;
  }

  // ---------- playing: one tune, round and round, until stop() ----------
  const tapes = {}; let now = '', on = false, ends = 0, gain = null, live = [];
  const get = (id) => tapes[id] || (tapes[id] = { buf: null, done: record(TUNES[id]).then((b) => { tapes[id].buf = b; step(); return b; }) });
  function hush() { const old = live, g = gain; live = []; gain = null; ends = 0; if (!g) return; const { ac } = SFX.bus('music'); g.gain.setTargetAtTime(0, ac.currentTime, 0.35); setTimeout(() => { for (const s of old) try { s.stop(); } catch (e) {} g.disconnect(); }, 2500); }
  function step() {
    const S = SFX.bus('music'); if (!on || !S || S.ac.state !== 'running') return; const { ac, to } = S, t = ac.currentTime, b = get(now).buf; if (!b) return;
    if (!gain) { gain = ac.createGain(); gain.connect(to); } gain.gain.setTargetAtTime(document.hidden ? 0 : 1, t, 0.3); if (ends > t + 1.5) return; // quiet while another tab is in front
    const s = ac.createBufferSource(), at = Math.max(t + 0.06, ends); s.buffer = b; s.connect(gain); s.start(at); s.at = at; s.screams = b.screams || []; live.push(s); live = live.slice(-3); ends = at + long(TUNES[now]);
  }
  let pick = HOME; try { const k = localStorage.getItem('bc_song'); if (Object.hasOwn(TUNES, k)) pick = k; } catch (e) {} // the player's own choice
  function chooser(box) { const l = document.createElement('label'), s = document.createElement('select'); s.append(...Object.entries(TUNES).map(([k, T]) => new Option(T.name, k, false, k === pick))); s.className = 'tune'; s.onchange = () => { pick = s.value; localStorage.setItem('bc_song', pick); if (on) start(); s.blur(); }; l.append('Menu', s); l.title = 'The music on the front page'; box.append(l); }
  function start(id = pick) { if (on && now === id) return; hush(); on = true; now = id; get(id); step(); }
  setInterval(step, 200); document.addEventListener('visibilitychange', step);
  function scream() { // seconds since the hawk last began to scream, for the eagle on the front page (eagle.js)
    const S = SFX.bus('music'); if (!on || !S) return 1e9; const t = S.ac.currentTime - (S.ac.outputLatency || 0); let least = 1e9; for (const s of live) for (const q of s.screams) { const d = t - s.at - q; if (d >= 0 && d < least) least = d; } return least;
  }
  return { TUNES, HOME, scream, even, long, record, start, chooser, get pick() { return pick; }, stop() { if (!on) return; on = false; hush(); }, get state() { return { on, now, ready: !!(tapes[now] && tapes[now].buf), playing: live.length }; } };
})();
