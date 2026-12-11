// An endless playlist of public-domain Christmas carols in a warm Christmas arrangement: celesta,
// flute, Rhodes-style electric piano, soft brass, strings, plucked bass, glockenspiel and sleigh
// bells. Everything is synthesised with the Web Audio API: no samples, no dependencies.
//
// Every tune here is in the public domain (all were published before 1900):
//   Stille Nacht (Gruber, 1818) · Jingle Bells (Pierpont, 1857) · Deck the Halls (Welsh trad.)
//   We Wish You a Merry Christmas (English trad.) · Good King Wenceslas (Piae Cantiones, 1582)
//   Les anges dans nos campagnes (French trad.)
//
// To add a song, write it like the ones below: bars of [chords, melody], melody tokens are
// note:length-in-eighths (dotted values like 1.5 are fine, `r` is a rest), chords split the bar evenly.

const VOLUME = 0.8; // output gain with the volume slider at its maximum

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
const midi = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return NOTE[m[1]] + acc(m[2]) + 12 * (+m[3] + 1); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], add9: [0, 4, 7, 14] };
// close voicing around middle C, bass in the second octave
function chord(name, key) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  const root = (((NOTE[m[1]] + acc(m[2]) + key) % 12) + 12) % 12;
  const pad = QUAL[m[3]].map((i) => { let n = 48 + ((root + i) % 12); if (n < 53) n += 12; return n + (i > 11 ? 12 : 0); }).sort((a, b) => a - b);
  return { bass: root > 7 ? 24 + root : 36 + root, pad };
}

// ---------- the songs (written in C or A minor; `key` transposes) ----------
const SONGS = [
  {
    id: 'silent', title: { es: 'Noche de paz', en: 'Silent Night' },
    meter: 6, beat: 3, bpm: 48, key: 0, style: 'lullaby',
    intro: ['C', 'C', 'F', 'G7'],
    parts: {
      V: [
        ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
        ['G7', 'D5:4 D5:2'], ['G7', 'B4:6'], ['C', 'C5:4 C5:2'], ['C', 'G4:6'],
        ['F', 'A4:4 A4:2'], ['F', 'C5:3 B4:1 A4:2'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
        ['F', 'A4:4 A4:2'], ['F', 'C5:3 B4:1 A4:2'], ['C', 'G4:3 A4:1 G4:2'], ['C', 'E4:6'],
        ['G7', 'D5:4 D5:2'], ['G7', 'F5:3 D5:1 B4:2'], ['C', 'C5:6'], ['C', 'E5:6'],
        ['C', 'C5:2 G4:2 E4:2'], ['G7', 'G4:3 F4:1 D4:2'], ['C', 'C4:6'], ['C', ''],
      ],
      I: [['F', ''], ['G7', '']],
    },
    form: [['V', 'flute'], ['I'], ['V', 'celesta', 12]],
  },
  {
    id: 'jingle', title: { es: 'Navidad, Navidad (Jingle Bells)', en: 'Jingle Bells' },
    meter: 8, beat: 2, bpm: 120, key: 0, style: 'sleigh',
    intro: ['C', 'C', 'F G7', 'C G7'],
    parts: {
      V: [
        ['C', 'G4:2 E5:2 D5:2 C5:2'], ['C', 'G4:6 G4:1 G4:1'], ['C', 'G4:2 E5:2 D5:2 C5:2'], ['F', 'A4:8'],
        ['Dm', 'A4:2 F5:2 E5:2 D5:2'], ['G', 'B4:8'], ['G7', 'G5:2 G5:2 F5:2 D5:2'], ['C', 'E5:8'],
        ['C', 'G4:2 E5:2 D5:2 C5:2'], ['C', 'G4:8'], ['C', 'G4:2 E5:2 D5:2 C5:2'], ['F', 'A4:6 A4:2'],
        ['F', 'A4:2 F5:2 E5:2 D5:2'], ['G', 'G5:2 G5:2 G5:2 G5:1 G5:1'], ['G7', 'A5:2 G5:2 F5:2 D5:2'], ['C', 'C5:6 r:2'],
      ],
      C: [
        ['C', 'E5:2 E5:2 E5:4'], ['C', 'E5:2 E5:2 E5:4'], ['C', 'E5:2 G5:2 C5:3 D5:1'], ['C', 'E5:8'],
        ['F', 'F5:2 F5:2 F5:3 F5:1'], ['C', 'F5:2 E5:2 E5:2 E5:1 E5:1'], ['D7', 'E5:2 D5:2 D5:2 E5:2'], ['G7', 'D5:4 G5:4'],
        ['C', 'E5:2 E5:2 E5:4'], ['C', 'E5:2 E5:2 E5:4'], ['C', 'E5:2 G5:2 C5:3 D5:1'], ['C', 'E5:8'],
        ['F', 'F5:2 F5:2 F5:3 F5:1'], ['C', 'F5:2 E5:2 E5:2 E5:1 E5:1'], ['G7', 'G5:2 G5:2 F5:2 D5:2'], ['C', 'C5:6 r:2'],
      ],
    },
    form: [['V', 'epiano'], ['C', 'brass'], ['V', 'celesta'], ['C', 'brass+celesta']],
  },
  {
    id: 'deck', title: { es: 'Deck the Halls', en: 'Deck the Halls' },
    meter: 8, beat: 2, bpm: 126, key: 5, style: 'carol',
    intro: ['C', 'G7 C'],
    parts: {
      A: [
        ['C', 'G4:3 F4:1 E4:2 D4:2'], ['C', 'C4:2 D4:2 E4:2 C4:2'], ['G7', 'D4:1 E4:1 F4:1 D4:1 E4:3 D4:1'], ['G7 C', 'C4:2 B3:2 C4:4'],
        ['C', 'G4:3 F4:1 E4:2 D4:2'], ['C', 'C4:2 D4:2 E4:2 C4:2'], ['G7', 'D4:1 E4:1 F4:1 D4:1 E4:3 D4:1'], ['G7 C', 'C4:2 B3:2 C4:4'],
        ['G', 'D4:3 E4:1 F4:2 D4:2'], ['C', 'E4:3 F4:1 G4:2 D4:2'], ['D7', 'E4:1 F#4:1 G4:2 A4:1 B4:1 C5:2'], ['D7 G', 'B4:2 A4:2 G4:4'],
        ['C', 'G4:3 F4:1 E4:2 D4:2'], ['C', 'C4:2 D4:2 E4:2 C4:2'], ['F', 'A4:1 A4:1 A4:1 A4:1 G4:3 F4:1'], ['G7 C', 'E4:2 D4:2 C4:4'],
      ],
    },
    form: [['A', 'flute'], ['A', 'brass'], ['A', 'celesta+flute']],
  },
  {
    id: 'wish', title: { es: 'Les deseamos feliz Navidad', en: 'We Wish You a Merry Christmas' },
    meter: 6, beat: 2, bpm: 156, key: -5, style: 'waltz',
    intro: ['C', 'G7'], pickup: 'r:4 G4:2',
    parts: {
      A: [
        ['C', 'C5:2 C5:1 D5:1 C5:1 B4:1'], ['F', 'A4:2 A4:2 A4:2'], ['D7', 'D5:2 D5:1 E5:1 D5:1 C5:1'], ['G', 'B4:2 G4:2 G4:2'],
        ['E7', 'E5:2 E5:1 F5:1 E5:1 D5:1'], ['Am', 'C5:2 A4:2 G4:1 G4:1'], ['F G7', 'A4:2 D5:2 B4:2'], ['C', 'C5:4 G4:2'],
      ],
      B: [
        ['C', 'C5:2 C5:2 C5:2'], ['G', 'B4:4 B4:2'], ['Am', 'C5:2 B4:2 A4:2'], ['G', 'G4:4 D5:2'],
        ['C', 'E5:2 D5:2 C5:2'], ['C7', 'G5:2 G4:2 G4:1 G4:1'], ['F G7', 'A4:2 D5:2 B4:2'], ['C', 'C5:4 G4:2'],
      ],
    },
    form: [['A', 'epiano'], ['B', 'flute', 12], ['A', 'celesta'], ['B', 'brass'], ['A', 'brass+celesta']],
    end: 'C5:6',
  },
  {
    id: 'wenceslas', title: { es: 'Good King Wenceslas', en: 'Good King Wenceslas' },
    meter: 8, beat: 2, bpm: 108, key: 2, style: 'carol',
    intro: ['C', 'F G'],
    parts: {
      A: [
        ['C', 'C5:2 C5:2 C5:2 D5:2'], ['C', 'C5:2 C5:2 G4:4'], ['F G', 'A4:2 G4:2 A4:2 B4:2'], ['C', 'C5:4 C5:4'],
        ['C', 'C5:2 C5:2 C5:2 D5:2'], ['C', 'C5:2 C5:2 G4:4'], ['F G', 'A4:2 G4:2 A4:2 B4:2'], ['C', 'C5:4 C5:4'],
        ['C G', 'G5:2 F5:2 E5:2 D5:2'], ['C', 'E5:2 D5:2 C5:4'], ['F G', 'A4:2 G4:2 A4:2 B4:2'], ['C', 'C5:4 C5:4'],
        ['C G', 'G4:2 G4:2 A4:2 B4:2'], ['Am G', 'C5:2 C5:2 D5:4'], ['C G', 'G5:2 F5:2 E5:2 D5:2'], ['C F', 'C5:4 F5:4'], ['C', 'C5:8'],
      ],
    },
    form: [['A', 'celesta'], ['A', 'brass'], ['A', 'flute+celesta']],
  },
  {
    id: 'angels', title: { es: 'Ángeles cantando están', en: 'Angels We Have Heard on High' },
    meter: 8, beat: 2, bpm: 100, key: -2, style: 'carol',
    intro: ['C', 'F G'],
    parts: {
      V: [
        ['C', 'E5:2 E5:2 E5:2 G5:2'], ['C', 'G5:3 F5:1 E5:4'], ['C', 'E5:2 D5:2 E5:2 G5:2'], ['G C', 'E5:3 D5:1 C5:4'],
        ['C', 'E5:2 E5:2 E5:2 G5:2'], ['C', 'G5:3 F5:1 E5:4'], ['C', 'E5:2 D5:2 E5:2 G5:2'], ['G C', 'E5:3 D5:1 C5:4'],
      ],
      G: [
        ['C', 'G5:4 A5:1 G5:1 F5:1 E5:1'], ['F', 'F5:4 G5:1 F5:1 E5:1 D5:1'], ['Am', 'E5:4 F5:1 E5:1 D5:1 C5:1'], ['G', 'D5:4 G4:4'],
        ['C F', 'C5:2 D5:2 E5:2 F5:2'], ['C G', 'E5:4 D5:4'],
        ['C', 'G5:4 A5:1 G5:1 F5:1 E5:1'], ['F', 'F5:4 G5:1 F5:1 E5:1 D5:1'], ['Am', 'E5:4 F5:1 E5:1 D5:1 C5:1'], ['G', 'D5:4 G4:4'],
        ['C F', 'C5:2 D5:2 E5:2 F5:2'], ['C G', 'E5:4 D5:4'], ['C', 'C5:8'],
      ],
    },
    form: [['V', 'flute'], ['G', 'flute+celesta'], ['V', 'brass'], ['G', 'brass+celesta']],
  },
];

// Flattens a song into bars the scheduler plays: positions and lengths in sixteenths.
// `bpm` counts beats, and a beat is `beat` eighths long (3 for 6/8, 2 for 3/4 and 4/4).
function compile(song) {
  const E = 60 / song.bpm / song.beat; // seconds per eighth
  const steps = song.meter * 2;
  const make = (chords, melody, o = {}) => {
    const names = chords.split(' ').filter(Boolean);
    const len = steps / names.length;
    const notes = [];
    let at = 0;
    for (const tok of (melody || '').split(' ').filter(Boolean)) {
      const [n, d] = tok.split(':');
      if (n !== 'r') notes.push({ at: Math.round(at * 2), midi: midi(n) + song.key + (o.shift || 0), dur: +d * 2 });
      at += +d;
    }
    return {
      E, steps, beat: song.beat * 2, style: song.style, voice: o.voice, pass: o.pass ?? 0, src: chords,
      chords: names.map((c, i) => ({ at: i * len, len, ...chord(c, song.key) })), notes,
    };
  };
  const [, firstVoice, firstShift] = song.form[0];
  const bars = song.intro.map((c, i) => (i === song.intro.length - 1 && song.pickup
    ? { ...make(c, song.pickup, { voice: firstVoice, shift: firstShift }), voice: firstVoice, intro: true }
    : { ...make(c, ''), intro: true }));
  song.form.forEach(([part, voice, shift], pass) => {
    for (const [c, m] of song.parts[part]) bars.push(make(c, m, { voice, shift, pass }));
  });
  if (song.end) { const last = bars.at(-1); bars[bars.length - 1] = make(last.src, song.end, { voice: last.voice, shift: song.form.at(-1)[2], pass: last.pass }); }
  bars.push({ ...make('C', ''), chords: [], style: 'tail' }); // a silent bar while the last chord rings out
  return { id: song.id, title: song.title, bars };
}
const PLAYLIST = SONGS.map(compile);

// ---------- audio graph ----------
function buildGraph(ctx) {
  const g = { ctx };
  const gain = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
  const filter = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  g.gain = gain;

  // master: gentle saturation -> air shelf -> compressor
  g.out = gain(0.0001, ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  comp.connect(g.out);
  const tone = filter('lowpass', 11000);
  tone.connect(comp);
  const sat = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; curve[i] = Math.tanh(1.2 * x) / Math.tanh(1.2); }
  sat.curve = curve;
  sat.connect(tone);
  g.mix = gain(0.8, sat);
  g.duck = g.mix.gain;

  // a big, soft hall from a generated impulse, and a feedback delay a dotted eighth long
  const sr = ctx.sampleRate, len = Math.floor(sr * 3.4);
  const impulse = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6 * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
  }
  const conv = ctx.createConvolver();
  conv.buffer = impulse;
  const revTone = filter('lowpass', 6000);
  conv.connect(revTone); revTone.connect(gain(0.55, g.mix));
  g.rev = gain(1, conv);
  const dly = ctx.createDelay(2);
  dly.delayTime.value = 0.36;
  const fbTone = filter('lowpass', 2600);
  dly.connect(fbTone); fbTone.connect(gain(0.3, dly));
  dly.connect(gain(0.4, g.mix));
  g.dly = gain(1, dly);

  const bus = (level, rev, del) => { const b = gain(level, g.mix); if (rev) b.connect(gain(rev, g.rev)); if (del) b.connect(gain(del, g.dly)); return b; };
  g.leadBus = bus(0.55, 0.42, 0.16);
  g.bellBus = bus(0.5, 0.55, 0.3);
  g.padBus = bus(0.5, 0.45, 0);
  g.bassBus = bus(0.62, 0.05, 0);
  g.compBus = bus(0.32, 0.3, 0);
  g.glockBus = bus(0.26, 0.5, 0.35);
  g.percBus = bus(0.42, 0.18, 0);

  g.noise = ctx.createBuffer(1, sr * 2, sr);
  const nd = g.noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return g;
}

function osc(g, type, freq, t0, t1, detune = 0) {
  const o = g.ctx.createOscillator();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  o.start(t0); o.stop(t1);
  return o;
}
function amp(g, to, level = 1) { const a = g.ctx.createGain(); a.gain.value = level; a.connect(to); return a; }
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
// instant attack, exponential-ish decay
function strike(g, to, t, peak, decay) {
  const a = g.ctx.createGain();
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(peak, t + 0.004);
  a.gain.setTargetAtTime(0, t + 0.004, decay);
  a.connect(to);
  return a;
}
function lowpass(g, to, freq, q = 0.7) {
  const f = g.ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  f.connect(to);
  return f;
}
function noise(g, to, t, dur, type, freq, level, q = 0.8) {
  const { ctx } = g, src = ctx.createBufferSource();
  src.buffer = g.noise;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const a = ctx.createGain();
  a.gain.setValueAtTime(level, t);
  a.gain.setTargetAtTime(0, t, dur / 3);
  src.connect(f); f.connect(a); a.connect(to);
  src.start(t, Math.random()); src.stop(t + dur * 2.5);
}

// ---------- melody voices ----------
const VOICES = {
  flute(g, t, m, dur, lvl = 1) {
    const f = hz(m), end = t + dur + 0.5;
    const out = lowpass(g, env(g, g.leadBus, t, 0.08, 0.24 * lvl, dur * 0.94, 0.22), Math.min(9000, f * 5), 0.5);
    const vib = g.ctx.createOscillator(), depth = g.ctx.createGain();
    vib.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.6, dur * 0.7) + 0.05);
    vib.connect(depth); vib.start(t); vib.stop(end);
    for (const [type, level] of [['triangle', 0.8], ['sine', 0.6]]) {
      const o = osc(g, type, f, t, end);
      depth.connect(o.frequency);
      o.connect(amp(g, out, level));
    }
    noise(g, g.leadBus, t, 0.09, 'bandpass', Math.min(9000, f * 2), 0.07 * lvl, 1.2); // breath on the attack
  },
  celesta(g, t, m, dur, lvl = 1) {
    const ring = Math.min(2.6, Math.max(0.9, dur * 1.4)), end = t + ring * 2.2;
    for (const [mult, level, decay] of [[1, 0.26, 0.42], [2, 0.08, 0.2], [4.01, 0.05, 0.07], [6.97, 0.02, 0.03]]) {
      osc(g, 'sine', hz(m) * mult, t, end).connect(strike(g, g.bellBus, t, level * lvl, decay * ring));
    }
  },
  epiano(g, t, m, dur, lvl = 1) {
    const f = hz(m), end = t + Math.max(dur, 0.3) + 1.2;
    const a = g.ctx.createGain();
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(0.3 * lvl, t + 0.005);
    a.gain.setTargetAtTime(0.13 * lvl, t + 0.005, 0.35);
    a.gain.setTargetAtTime(0, t + Math.max(dur, 0.2), 0.25);
    a.connect(g.leadBus);
    const car = osc(g, 'sine', f, t, end);
    car.connect(a);
    // FM: a sine modulator a little sharp of the note for the bark, and a fast high tine
    for (const [ratio, index, decay] of [[1.0, 1.8, 0.5], [14, 0.9, 0.04]]) {
      const mod = osc(g, 'sine', f * ratio, t, end), mg = g.ctx.createGain();
      mg.gain.setValueAtTime(f * index, t);
      mg.gain.setTargetAtTime(f * index * 0.15, t, decay);
      mod.connect(mg); mg.connect(car.frequency);
    }
    osc(g, 'sine', f, t, end, 7).connect(amp(g, a, 0.4)); // chorus
  },
  brass(g, t, m, dur, lvl = 1) {
    const end = t + dur + 0.45;
    const f = lowpass(g, env(g, g.leadBus, t, 0.06, 0.17 * lvl, dur * 0.92, 0.22), 500, 1.6);
    f.frequency.setValueAtTime(450, t);
    f.frequency.linearRampToValueAtTime(2600, t + 0.09);
    f.frequency.setTargetAtTime(1500, t + 0.09, 0.4);
    for (const d of [-7, 0, 7]) osc(g, 'sawtooth', hz(m), t, end, d).connect(f);
  },
};
function playVoice(g, voice, t, m, dur) {
  const [main, second] = voice.split('+');
  VOICES[main](g, t, m, dur);
  if (second) VOICES[second](g, t, m + (second === 'celesta' ? 12 : 0), dur, 0.55);
}

// ---------- accompaniment ----------
function strings(g, t, notes, dur, bright = 1) {
  const end = t + dur + 1.6;
  const f = lowpass(g, env(g, g.padBus, t, Math.min(0.45, dur * 0.4), 0.05, dur, 1.2), 650, 0.9);
  f.frequency.setValueAtTime(600, t);
  f.frequency.linearRampToValueAtTime(900 + 700 * bright, t + dur * 0.6);
  f.frequency.linearRampToValueAtTime(700, t + dur + 1);
  for (const m of notes) for (const d of [-9, 2, 11]) osc(g, 'sawtooth', hz(m), t, end, d).connect(f);
}
function pluck(g, t, notes, level = 1) {
  const f = lowpass(g, strike(g, g.compBus, t, 0.12 * level, 0.09), 2200, 1);
  for (const m of notes) osc(g, 'triangle', hz(m + 12), t, t + 0.7).connect(f);
}
function bass(g, t, m, dur, level) {
  const end = t + dur + 0.4;
  const a = g.ctx.createGain();
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(level, t + 0.01);
  a.gain.setTargetAtTime(level * 0.55, t + 0.01, 0.12);
  a.gain.setTargetAtTime(0, t + dur, 0.08);
  a.connect(g.bassBus);
  const f = lowpass(g, a, 420);
  osc(g, 'sine', hz(m), t, end).connect(f);
  osc(g, 'triangle', hz(m), t, end).connect(amp(g, f, 0.35));
}
function glock(g, t, m, level) {
  for (const [mult, lv, decay] of [[1, 1, 0.35], [2.76, 0.25, 0.08], [5.4, 0.1, 0.03]]) {
    osc(g, 'sine', hz(m) * mult, t, t + 1.4).connect(strike(g, g.glockBus, t, lv * level, decay));
  }
}
// a ring of little bells: a bright noise burst plus three high inharmonic partials, a few times in quick succession
function jingle(g, t, level) {
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 0.011 + Math.random() * 0.006, lk = level * (1 - k * 0.25);
    noise(g, g.percBus, tk, 0.09, 'highpass', 7000, lk * 0.5, 0.7);
    for (const f of [5100, 6650, 8800]) {
      osc(g, 'square', f * (0.98 + Math.random() * 0.04), tk, tk + 0.25).connect(strike(g, g.percBus, tk, lk * 0.012, 0.05));
    }
  }
}
function kick(g, t, level = 1, low = 48) {
  const o = g.ctx.createOscillator(), a = g.ctx.createGain();
  o.frequency.setValueAtTime(low * 2.3, t);
  o.frequency.exponentialRampToValueAtTime(low, t + 0.12);
  a.gain.setValueAtTime(0.7 * level, t);
  a.gain.setTargetAtTime(0, t + 0.03, 0.11);
  o.connect(a); a.connect(g.percBus);
  o.start(t); o.stop(t + 0.7);
}
const brush = (g, t, level = 1) => noise(g, g.percBus, t, 0.16, 'bandpass', 2600, 0.32 * level, 0.6);

const BROKEN = [0, 1, 2, 3, 2, 1, 2, 3];
function playStep(g, b, s, t) {
  if (b.style === 'tail') return;
  const sd = b.E / 2, bs = b.beat, onBeat = s % bs === 0, beat = s / bs, beats = b.steps / bs;
  let ch = b.chords[0];
  for (const c of b.chords) if (c.at <= s) ch = c;
  const top = ch.pad;

  for (const c of b.chords) if (c.at === s) strings(g, t, c.pad, c.len * sd, b.style === 'sleigh' ? 1.2 : b.style === 'lullaby' ? 0.4 : 0.8);
  if (b.voice) for (const n of b.notes) if (n.at === s) playVoice(g, b.voice, t, n.midi, n.dur * sd);

  const full = b.pass > 0;
  switch (b.style) {
    case 'lullaby': // 6/8: root then fifth, music-box arpeggio over the second pass
      if (s === 0) bass(g, t, ch.bass, sd * 5.5, 0.42);
      if (s === 6) bass(g, t, ch.bass + 7, sd * 5.5, 0.3);
      if (s % 2 === 0 && full) glock(g, t, top[BROKEN[(s / 2) % 6] % top.length] + 12, s % 6 === 0 ? 0.14 : 0.08);
      break;
    case 'sleigh': // 4/4: walking bass on the beat, off-beat comping, sleigh bells on every eighth
      if (onBeat) bass(g, t, ch.bass + [0, 7, 12, 7][beat % 4], sd * 1.6, 0.5);
      if (s % 4 === 2) pluck(g, t, top, 0.9);
      if (s % 2 === 0) jingle(g, t, onBeat ? 0.32 : 0.18);
      if (!b.intro && onBeat) { if (beat % 2) brush(g, t, 0.9); else kick(g, t, 0.7); }
      break;
    case 'waltz': // 3/4: oom-pah-pah with bells on the beat
      if (s === 0) bass(g, t, ch.bass, sd * 3, 0.5);
      if (onBeat && s) pluck(g, t, top, 0.8);
      if (onBeat) jingle(g, t, s === 0 ? 0.26 : 0.14);
      if (s === 0 && full) kick(g, t, 0.5, 42);
      break;
    case 'carol': // 4/4: half-note bass, glockenspiel on the beat, bells and timpani once it gets going
      if (s === 0) bass(g, t, ch.bass, sd * 7, 0.45);
      if (s === b.steps / 2) bass(g, t, ch.bass + 7, sd * 7, 0.32);
      if (onBeat && b.pass) glock(g, t, top[BROKEN[beat % 8] % top.length] + 24, beat === 0 ? 0.1 : 0.06);
      if (b.pass >= 2 && onBeat && beat % 2) jingle(g, t, 0.18);
      if (b.pass >= 1 && s === 0) kick(g, t, 0.45, 55);
      if (b.pass >= 1 && onBeat && beat === beats - 1) brush(g, t, 0.5);
      break;
  }
}

// ---------- player ----------
function shuffled(prev) {
  const order = PLAYLIST.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  if (order[0] === prev && order.length > 1) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

export function createMusic() {
  let g = null, timer = 0, next = 0, level = 0.7;
  let order = shuffled(-1), pos = 0, barNo = 0, step = 0;
  const song = () => PLAYLIST[order[pos]];
  const announce = (at) => {
    const s = song();
    setTimeout(() => { if (api.playing && song() === s) api.onsong?.(s); }, Math.max(0, (at - (g?.ctx.currentTime ?? 0)) * 1000));
  };
  const advance = () => {
    pos++;
    if (pos >= order.length) { order = shuffled(order.at(-1)); pos = 0; }
    barNo = 0; step = 0;
  };
  const tick = () => {
    if (!g || g.ctx.state !== 'running') return;
    const now = g.ctx.currentTime;
    if (next < now) next = now + 0.05; // the timer was throttled: skip ahead instead of bunching notes
    while (next < now + 0.2) {
      const b = song().bars[barNo];
      if (barNo === 0 && step === 0) announce(next);
      playStep(g, b, step, next);
      next += b.E / 2;
      if (++step >= b.steps) { step = 0; if (++barNo >= song().bars.length) advance(); }
    }
  };
  const api = {
    playing: false,
    onsong: null,
    get current() { return song(); },
    start() {
      if (api.playing) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      g = buildGraph(ctx);
      ctx.resume();
      barNo = 0; step = 0; next = ctx.currentTime + 0.15;
      g.out.gain.setTargetAtTime(VOLUME * level, ctx.currentTime, 0.5);
      api.playing = true;
      timer = setInterval(tick, 25);
    },
    // Skips to the next song: a quick fade so ringing notes don't bleed into it.
    skip() {
      if (!api.playing) { advance(); return; }
      const now = g.ctx.currentTime;
      g.duck.cancelScheduledValues(now);
      g.duck.setTargetAtTime(0, now, 0.06);
      g.duck.setTargetAtTime(0.8, now + 0.45, 0.05);
      advance();
      next = now + 0.5;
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
      advance(); // the next start begins with a fresh song
    },
  };
  document.addEventListener('visibilitychange', () => { if (g) (document.hidden ? g.ctx.suspend() : g.ctx.resume()); });
  return api;
}

export const SONG_IDS = PLAYLIST.map((s) => s.id);

// Renders `seconds` of one song (by id or index, default the first) to an AudioBuffer, for checking levels.
export function renderOffline(seconds, sampleRate = 44100, which = 0) {
  const ctx = new OfflineAudioContext(2, Math.floor(seconds * sampleRate), sampleRate);
  const g = buildGraph(ctx);
  g.out.gain.value = VOLUME * 0.7;
  const s = PLAYLIST[typeof which === 'number' ? which : SONG_IDS.indexOf(which)];
  let barNo = 0, step = 0, next = 0.05;
  // Schedule a second at a time, as live playback does, so finished voices are released.
  const fill = (until) => {
    while (next < until && barNo < s.bars.length) {
      const b = s.bars[barNo];
      playStep(g, b, step, next);
      next += b.E / 2;
      if (++step >= b.steps) { step = 0; barNo++; }
    }
  };
  for (let at = 1; at < seconds; at++) ctx.suspend(at).then(() => { fill(at + 1.2); ctx.resume(); });
  fill(1.2);
  return ctx.startRendering();
}
