// Every model is normalised by tools/convert.mjs so its largest dimension is 1
// and its base sits on y = 0. `size` is the world-space size of that dimension.
export const STABLE = { id: 'Establo', size: 5.6 };

export const CATALOG = [
  { id: 'maria', es: 'María', en: 'Mary', size: 1.05, unique: true },
  { id: 'Jose', es: 'José', en: 'Joseph', size: 1.15, unique: true },
  { id: 'babyjesus', es: 'Niño Jesús', en: 'Baby Jesus', size: 0.78, unique: true },
  { id: 'ReyMago1', es: 'Rey Mago 1', en: 'Wise Man 1', size: 1.15, unique: true },
  { id: 'ReyMago2', es: 'Rey Mago 2', en: 'Wise Man 2', size: 1.15, unique: true },
  { id: 'ReyMago3', es: 'Rey Mago 3', en: 'Wise Man 3', size: 1.15, unique: true },
  { id: 'angel', es: 'Ángel', en: 'Angel', size: 1, unique: true, roof: true, procedural: true },
  { id: 'pastorcito', es: 'Pastorcito', en: 'Shepherd', size: 1.0 },
  { id: 'camello1', es: 'Camello 1', en: 'Camel 1', size: 1.5 },
  { id: 'camello2', es: 'Camello 2', en: 'Camel 2', size: 1.5 },
  { id: 'camello3', es: 'Camello 3', en: 'Camel 3', size: 1.5 },
  { id: 'burrito', es: 'Burrito', en: 'Donkey', size: 0.9 },
  { id: 'vaquita', es: 'Vaquita', en: 'Cow', size: 1.0 },
  { id: 'Labubu', es: 'Labubu', en: 'Labubu', size: 1.0 },
  // a real light source; `max` caps how many fit in a scene
  { id: 'torch', es: 'Antorcha', en: 'Torch', size: 1.3, torch: true, max: 6 },
  // hay block, measured in cells (see HAY_CELL in hay.js)
  { id: 'hay1', es: 'Paja', en: 'Hay', size: 1, hay: [1, 1] }, // starts 1×1; each block stores its own size
];

// Fixed-size blocks from older saved scenes: loaded as a `hay1` of that size, not shown in the palette.
const LEGACY = [
  { id: 'hay2', alias: 'hay1', hay: [2, 2] },
  { id: 'hay4', alias: 'hay1', hay: [2, 4] },
];

export const byId = Object.fromEntries([...CATALOG, ...LEGACY].map((c) => [c.id, c]));
