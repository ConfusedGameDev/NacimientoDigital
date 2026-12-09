// Compact scene link for QR codes. The JSON link (#s=) is long and makes a dense code, so this
// packs a scene into the characters of QR "alphanumeric" mode (digits and capitals), which cost
// 5.5 bits each: positions in 2 cm steps, turns in 1/1296 of a circle, sizes in 5 % steps.
const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// Piece type -> one character. Append only: existing codes must keep meaning the same thing.
export const QR_TYPES = ['maria', 'Jose', 'babyjesus', 'ReyMago1', 'ReyMago2', 'ReyMago3', 'pastorcito', 'camello1', 'camello2', 'camello3', 'burrito', 'vaquita', 'Labubu', 'torch', 'hay1'];
const TAU = Math.PI * 2;
const int = (v, hi) => Math.min(hi, Math.max(0, Math.round(v) || 0));
const e1 = (v) => A[int(v, 35)];
const e2 = (v) => { const n = int(v, 1295); return A[(n / 36) | 0] + A[n % 36]; };
const pos = (v) => e2(v / 0.02 + 648);
const rot = (r) => e2(Math.round(((((r % TAU) + TAU) % TAU) / TAU) * 1296) % 1296);
const scl = (s) => e1((s - 0.5) / 0.05);

export function encodeScene(d) {
  // Version 2 adds one group character per piece; version 3 also adds a height to hay blocks.
  const tall = d.pieces.some((p) => p.h > 1), groups = tall || d.pieces.some((p) => p.g);
  let s = (tall ? '3' : groups ? '2' : '1') + e2(d.time / 0.05) + e1((d.countdown ? 1 : 0) + (d.angel ? 2 : 0));
  s += pos(d.stable.x) + pos(d.stable.z) + rot(d.stable.r) + scl(d.stable.s);
  const a = d.angel;
  if (a) s += e2((a.x + 5) * 129.5) + e2((a.y / 6) * 1295) + e2((a.z + 5) * 129.5) + rot(a.r) + scl(a.s);
  for (const p of d.pieces) {
    const i = QR_TYPES.indexOf(p.t);
    if (i < 0) continue;
    s += e1(i) + pos(p.x) + pos(p.z) + rot(p.r) + scl(p.s);
    if (p.t === 'hay1') s += e1(p.w) + e1(p.d) + (tall ? e1(p.h || 1) : '');
    if (groups) s += e1(p.g > 35 ? 0 : p.g || 0);
  }
  return s;
}

// Returns the same shape serialize() produces, so loadScene() takes it as is.
export function decodeScene(str) {
  const s = str.toUpperCase();
  let i = 0;
  const d1 = () => { const v = A.indexOf(s[i++]); if (v < 0) throw new Error('bad code'); return v; };
  const d2 = () => d1() * 36 + d1();
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const dpos = () => r3((d2() - 648) * 0.02);
  const drot = () => { const r = (d2() / 1296) * TAU; return r3(r > Math.PI ? r - TAU : r); };
  const dscl = () => r3(0.5 + d1() * 0.05);
  const ver = d1();
  if (ver < 1 || ver > 3) throw new Error('unknown version');
  const time = r3(d2() * 0.05), flags = d1();
  const data = { v: 1, time, countdown: !!(flags & 1), stable: { x: dpos(), z: dpos(), r: drot(), s: dscl() }, angel: null, pieces: [] };
  if (flags & 2) data.angel = { x: r3(d2() / 129.5 - 5), y: r3((d2() / 1295) * 6), z: r3(d2() / 129.5 - 5), r: drot(), s: dscl() };
  while (i < s.length) {
    const t = QR_TYPES[d1()];
    if (!t) throw new Error('unknown piece');
    const p = { t, x: dpos(), z: dpos(), r: drot(), s: dscl() };
    if (t === 'hay1') { p.w = d1(); p.d = d1(); p.h = ver === 3 ? d1() : 1; }
    if (ver >= 2) { const g = d1(); if (g) p.g = g; }
    data.pieces.push(p);
  }
  return data;
}
