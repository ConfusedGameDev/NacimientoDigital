// Lo-fi synthwave arrangement of "Noche de paz" (Stille Nacht, Franz Xaver Gruber, 1818,
// public domain), synthesised with the Web Audio API. No samples, no dependencies.

const E = 60 / (48 * 3); // seconds per eighth note: 6/8 at 48 dotted quarters a minute
const BAR = 6; // eighths per bar
const VOLUME = 0.8; // output gain with the volume slider at its maximum

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => NOTE[s[0]] + 12 * (+s[1] + 1);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Voicings without sharp clashes against the tune: C6/9, Fmaj9, G9.
const CHORDS = {
  C: { bass: 36, pad: [48, 55, 57, 62, 64] },
  F: { bass: 41, pad: [53, 57, 60, 64, 67] },
  G: { bass: 43, pad: [55, 59, 62, 65, 69] },
};

// One verse: [chord, melody] per bar, melody as note:length-in-eighths.
const VERSE = [
  ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
  ['G', 'D5:4 D5:2'], ['G', 'B4:6'], ['C', 'C5:4 C5:2'], ['C', 'G4:6'],
  ['F', 'A4:4 A4:2'], ['F', 'C5:3 B4:1 A4:2'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
  ['F', 'A4:4 A4:2'], ['F', 'C5:3 B4:1 A4:2'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
  ['G', 'D5:4 D5:2'], ['G', 'F5:3 D5:1 B4:2'], ['C', 'C5:6'], ['C', 'E5:6'],
  ['C', 'C5:2 G4:2 E4:2'], ['G', 'G4:3 F4:1 D4:2'], ['C', 'C4:10'], ['C', ''],
];
function bar(chord, melody = '', o = {}) {
  const notes = [];
  let at = 0;
  for (const tok of melody.split(' ').filter(Boolean)) {
    const [n, d] = tok.split(':');
    notes.push({ at, midi: midi(n) + (o.shift || 0), dur: +d });
    at += +d;
  }
  return { chord: CHORDS[chord], notes, voice: o.voice, drums: o.drums ?? 2, arp: o.arp ?? true };
}
// intro, verse on the saw lead, short break, verse an octave up on bells, then it loops
const FORM = [
  bar('C', '', { drums: 0, arp: false }), bar('C', '', { drums: 0 }), bar('F', '', { drums: 1 }), bar('G', '', { drums: 1 }),
  ...VERSE.map(([c, m]) => bar(c, m, { voice: 'lead' })),
  bar('F', '', { drums: 1 }), bar('G', '', { drums: 1 }),
  ...VERSE.map(([c, m]) => bar(c, m, { voice: 'bell', shift: 12 })),
];
const TOTAL = FORM.length * BAR;

function buildGraph(ctx) {
  const g = { ctx };
  const gain = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const filter = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };

  // master: soft saturation -> dull tape low-pass -> compressor
  g.out = gain(0.0001, ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.012; comp.release.value = 0.3;
  comp.connect(g.out);
  const tone = filter('lowpass', 5200);
  tone.connect(comp);
  const sat = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(1.6 * x) / Math.tanh(1.6); }
  sat.curve = curve;
  sat.connect(tone);
  g.mix = gain(0.8, sat);

  // reverb from a generated impulse, and a feedback delay two eighths long
  const sr = ctx.sampleRate, len = Math.floor(sr * 2.8);
  const impulse = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  const conv = ctx.createConvolver();
  conv.buffer = impulse;
  conv.connect(gain(0.5, g.mix));
  g.rev = gain(1, conv);
  const dly = ctx.createDelay(2);
  dly.delayTime.value = E * 2;
  const fbTone = filter('lowpass', 1800);
  dly.connect(fbTone); fbTone.connect(gain(0.34, dly));
  dly.connect(gain(0.55, g.mix));
  g.dly = gain(1, dly);

  const bus = (level, rev, del) => { const b = gain(level, g.mix); if (rev) b.connect(gain(rev, g.rev)); if (del) b.connect(gain(del, g.dly)); return b; };
  g.leadBus = bus(0.5, 0.4, 0.28);
  g.bellBus = bus(0.42, 0.55, 0.35);
  g.padBus = bus(0.55, 0.35, 0);
  g.bassBus = bus(0.6, 0, 0);
  g.arpBus = bus(0.3, 0.3, 0.55);
  g.drumBus = bus(0.55, 0.12, 0);

  // tape wow: two slow LFOs summed and fed to every oscillator's detune (in cents)
  g.wob = gain(1);
  for (const [f, cents] of [[0.43, 5], [0.09, 8]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f; o.connect(gain(cents, g.wob)); o.start();
  }

  g.noise = ctx.createBuffer(1, sr * 2, sr);
  const nd = g.noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // vinyl: faint hiss with sparse clicks, looping
  const vinyl = ctx.createBuffer(1, sr * 5, sr), vd = vinyl.getChannelData(0);
  for (let i = 0; i < vd.length; i++) vd[i] = (Math.random() * 2 - 1) * 0.02 + (Math.random() < 0.0005 ? (Math.random() * 2 - 1) * 0.9 : 0);
  const crackle = ctx.createBufferSource();
  crackle.buffer = vinyl; crackle.loop = true;
  const hp = filter('highpass', 1200);
  crackle.connect(hp); hp.connect(gain(0.16, g.mix));
  crackle.start();
  return g;
}

function osc(g, type, freq, t0, t1, detune = 0) {
  const o = g.ctx.createOscillator();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.wob.connect(o.detune);
  o.onended = () => { try { g.wob.disconnect(o.detune); } catch { /* context already closed */ } };
  o.start(t0); o.stop(t1);
  return o;
}
// attack to `peak`, hold until `dur`, then release
function env(g, to, t, attack, peak, dur, release) {
  const a = g.ctx.createGain(), hold = Math.max(attack, dur);
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(peak, t + attack);
  a.gain.setValueAtTime(peak, t + hold);
  a.gain.linearRampToValueAtTime(0, t + hold + release);
  a.connect(to);
  return a;
}
function lowpass(g, to, freq, q = 0.7) {
  const f = g.ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  f.connect(to);
  return f;
}

function lead(g, t, m, dur) {
  const end = t + dur + 0.5;
  const f = lowpass(g, env(g, g.leadBus, t, 0.07, 0.3, dur * 0.92, 0.3), 700, 3);
  f.frequency.setValueAtTime(700, t);
  f.frequency.linearRampToValueAtTime(2400, t + 0.14);
  f.frequency.setTargetAtTime(1250, t + 0.14, 0.6);
  for (const d of [-8, 8]) osc(g, 'sawtooth', hz(m), t, end, d).connect(f);
  const sub = g.ctx.createGain();
  sub.gain.value = 0.6; sub.connect(f);
  osc(g, 'triangle', hz(m - 12), t, end).connect(sub);
}
function bell(g, t, m, dur) {
  const ring = Math.max(1.2, dur * 1.1), end = t + ring + 0.1;
  for (const [mult, level, decay] of [[1, 0.3, 0.5], [2.003, 0.1, 0.28], [3.01, 0.04, 0.12]]) {
    const a = g.ctx.createGain();
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(level, t + 0.006);
    a.gain.setTargetAtTime(0, t + 0.006, decay * ring * 0.5);
    a.connect(g.bellBus);
    osc(g, 'sine', hz(m) * mult, t, end).connect(a);
  }
}
function pad(g, t, chord, dur) {
  const end = t + dur + 1.2;
  const f = lowpass(g, env(g, g.padBus, t, 0.55, 0.075, dur, 1.0), 520, 1.2);
  f.frequency.setValueAtTime(520, t);
  f.frequency.linearRampToValueAtTime(1050, t + dur * 0.6);
  f.frequency.linearRampToValueAtTime(600, t + dur + 0.8);
  for (const m of chord) for (const d of [-6, 6]) osc(g, 'sawtooth', hz(m), t, end, d).connect(f);
}
function bass(g, t, m, dur, level) {
  const end = t + dur + 0.3;
  const f = lowpass(g, env(g, g.bassBus, t, 0.02, level, dur, 0.2), 380);
  osc(g, 'sine', hz(m), t, end).connect(f);
  const tri = g.ctx.createGain();
  tri.gain.value = 0.3; tri.connect(f);
  osc(g, 'triangle', hz(m), t, end).connect(tri);
}
function arp(g, t, m, level) {
  const a = g.ctx.createGain();
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(level, t + 0.008);
  a.gain.setTargetAtTime(0, t + 0.008, 0.09);
  a.connect(g.arpBus);
  const f = lowpass(g, a, 2200, 4);
  f.frequency.setValueAtTime(2200, t);
  f.frequency.setTargetAtTime(600, t, 0.12);
  osc(g, 'square', hz(m), t, t + 0.6).connect(f);
}
function noise(g, t, dur, type, freq, level, q = 0.8) {
  const { ctx } = g, src = ctx.createBufferSource();
  src.buffer = g.noise;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const a = ctx.createGain();
  a.gain.setValueAtTime(level, t);
  a.gain.setTargetAtTime(0, t, dur / 3);
  src.connect(f); f.connect(a); a.connect(g.drumBus);
  src.start(t, Math.random()); src.stop(t + dur * 2.5);
}
function kick(g, t) {
  const o = g.ctx.createOscillator(), a = g.ctx.createGain();
  o.frequency.setValueAtTime(115, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  a.gain.setValueAtTime(0.9, t);
  a.gain.setTargetAtTime(0, t + 0.04, 0.09);
  o.connect(a); a.connect(g.drumBus);
  o.start(t); o.stop(t + 0.6);
  // side-chain style pump on the pad
  g.padBus.gain.setValueAtTime(0.3, t);
  g.padBus.gain.linearRampToValueAtTime(0.55, t + 0.5);
}
function snare(g, t) {
  noise(g, t, 0.2, 'bandpass', 1700, 0.5);
  const o = g.ctx.createOscillator(), a = g.ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(210, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
  a.gain.setValueAtTime(0.25, t);
  a.gain.setTargetAtTime(0, t, 0.04);
  o.connect(a); a.connect(g.drumBus);
  o.start(t); o.stop(t + 0.3);
}

const ARP = [0, 2, 4, 3, 2, 1];
function playStep(g, step, t) {
  const b = FORM[Math.floor(step / BAR)], s = step % BAR, barNo = Math.floor(step / BAR);
  if (s === 0) {
    pad(g, t, b.chord.pad, BAR * E);
    bass(g, t, b.chord.bass, E * 2.6, 0.5);
  }
  if (s === 3) bass(g, t, b.chord.bass + 12, E * 1.6, 0.26);
  if (s === 5 && barNo % 2) bass(g, t, b.chord.bass + 7, E * 0.9, 0.3);
  for (const n of b.notes) if (n.at === s) (b.voice === 'bell' ? bell : lead)(g, t, n.midi, n.dur * E);
  if (b.arp) arp(g, t, b.chord.pad[ARP[s]] + 12, s % 3 === 0 ? 0.26 : 0.17);
  if (b.drums >= 1) noise(g, t, 0.05, 'highpass', 7000, s % 3 === 0 ? 0.17 : 0.08);
  if (b.drums >= 2) {
    if (s === 0) kick(g, t);
    if (s === 3) snare(g, t);
    if (s === 5 && barNo % 4 === 3) noise(g, t, 0.1, 'bandpass', 1700, 0.2); // ghost note into the next phrase
  }
}

export function createMusic() {
  let g = null, timer = 0, step = 0, next = 0, level = 0.7;
  const tick = () => {
    if (!g || g.ctx.state !== 'running') return;
    const now = g.ctx.currentTime;
    if (next < now) next = now + 0.05; // the timer was throttled: skip ahead instead of bunching notes
    while (next < now + 0.2) { playStep(g, step, next); next += E; step = (step + 1) % TOTAL; }
  };
  const api = {
    playing: false,
    start() {
      if (api.playing) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      g = buildGraph(ctx);
      ctx.resume();
      step = 0; next = ctx.currentTime + 0.15;
      g.out.gain.setTargetAtTime(VOLUME * level, ctx.currentTime, 0.5);
      timer = setInterval(tick, 25);
      api.playing = true;
    },
    setVolume(v) {
      level = Math.min(1, Math.max(0, +v || 0));
      if (g) g.out.gain.setTargetAtTime(VOLUME * level, g.ctx.currentTime, 0.04);
    },
    stop() {
      if (!api.playing) return;
      clearInterval(timer);
      const old = g;
      g = null;
      old.out.gain.setTargetAtTime(0, old.ctx.currentTime, 0.08);
      setTimeout(() => old.ctx.close(), 600);
      api.playing = false;
    },
  };
  document.addEventListener('visibilitychange', () => { if (g) (document.hidden ? g.ctx.suspend() : g.ctx.resume()); });
  return api;
}

// Renders the first `seconds` of the track to an AudioBuffer, for checking levels.
export function renderOffline(seconds, sampleRate = 44100) {
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * sampleRate), sampleRate);
  const g = buildGraph(ctx);
  g.out.gain.value = VOLUME * 0.7;
  // Schedule a second at a time, as live playback does, so finished voices are released.
  let step = 0, next = 0.05;
  const fill = (until) => { while (next < until) { playStep(g, step % TOTAL, next); next += E; step++; } };
  for (let at = 1; at < seconds; at++) ctx.suspend(at).then(() => { fill(at + 1.2); ctx.resume(); });
  fill(1.2);
  return ctx.startRendering();
}
