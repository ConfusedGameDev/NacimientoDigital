import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATALOG, STABLE, byId } from './catalog.js';
import { encodeScene, decodeScene } from './qrlink.js';
import { createSky } from './sky.js';
import { createGrass, GRASS_RADIUS } from './grass.js';
import { makeHay, HAY_CELL } from './hay.js';
import { makeTorch, TORCH_LIGHT, TORCH_FLAME } from './torch.js';
import { createDebugGrid, GRID_MIN, GRID_MAX } from './debug.js';
import { createMusic, renderOffline } from './music.js';
import { t, applyI18n, getLang, setLang } from './i18n.js';

const STORAGE_KEY = 'nacimiento-digital-v1';
const LIMIT = GRASS_RADIUS - 3; // how far from the centre a piece may go
const $ = (id) => document.getElementById(id);
const isMobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;

// ---------- renderer, camera, world ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
camera.position.set(5.5, 4.2, 11.5);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.3, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.49;
controls.enablePan = true; // right-drag, shift-drag or two fingers
controls.screenSpacePanning = false; // pan along the ground
controls.zoomToCursor = true;

const sky = createSky(scene);
const grass = createGrass(scene, isMobile ? 45000 : 120000);
const floorGrid = createDebugGrid(scene, GRASS_RADIUS);

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const modelCache = new Map();
function loadModel(id) {
  if (!modelCache.has(id)) {
    const def = byId[id];
    const p = def?.hay ? Promise.resolve(makeHay(...def.hay)) : def?.torch ? Promise.resolve(makeTorch()) : loader.loadAsync(`/models/${id}.glb`).then((g) => g.scene);
    modelCache.set(id, p.then((root) => {
      root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = !o.userData.noShadow; o.receiveShadow = !o.userData.noShadow;
        for (const k of ['map', 'normalMap', 'roughnessMap']) if (o.material[k]) o.material[k].anisotropy = Math.min(8, maxAniso);
      });
      return root;
    }));
  }
  return modelCache.get(id);
}

// ---------- scene state ----------
let uid = 1;
const pieces = []; // figures on the ground
let angel = null; // the single roof piece, child of the stable
let selected = null;
const stable = { type: STABLE.id, def: { ...STABLE, es: 'Establo', en: 'Stable' }, isStable: true, group: new THREE.Group(), rot: 0, scale: 1, height: 3.4, half: new THREE.Vector2(2.6, 1.1), meshes: [] };
stable.group.userData.piece = stable;
scene.add(stable.group);
const lantern = new THREE.PointLight(0xffb45e, 0, 10, 1.6);
lantern.position.set(-0.55, 1.7, 0.4); // over the middle of the open room
stable.group.add(lantern);

const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.9, depthTest: false, fog: false }),
);
ring.renderOrder = 10; ring.visible = false;
scene.add(ring);
// thin circles under each figure of a loose multi-selection (a group shows only its own circle)
const marks = new THREE.Group();
const markGeo = new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2);
const markMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.6, depthTest: false, fog: false });
scene.add(marks);

const HAY_MAX = 6; // cells per side
// [width, length, height] in cells; older data has no height
const clampHay = (h) => [0, 1, 2].map((i) => Math.min(HAY_MAX, Math.max(1, Math.round(+h[i]) || 1)));
function hayMesh(dims) {
  const m = makeHay(...dims);
  m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return m;
}
// Hay blocks are built to size, so changing the size swaps the mesh.
function setHaySize(p, w, d, h) {
  p.inst.removeFromParent();
  p.inst.traverse((o) => o.geometry?.dispose());
  p.hay = clampHay([w, d, h]);
  p.inst = hayMesh(p.hay);
  p.group.add(p.inst);
  applyTransform(p);
  changed();
}
function makePiece(type, model, hay) {
  const def = byId[type];
  const group = new THREE.Group();
  const inst = hay ? hayMesh(hay) : model.clone();
  inst.scale.setScalar(def.size);
  inst.rotation.y = def.yaw || 0;
  group.add(inst);
  const piece = { uid: uid++, type, def, group, inst, rot: 0, scale: 1 };
  if (hay) piece.hay = hay;
  const light = inst.getObjectByName(TORCH_LIGHT);
  if (light) piece.torch = { light, flame: inst.getObjectByName(TORCH_FLAME), seed: Math.random() * 100 };
  group.userData.piece = piece;
  return piece;
}
// ---------- groups and multi-selection ----------
// A group is a set of ground pieces sharing a `gid`. A cluster is the stand-in "piece" that the
// selection code works with when several pieces are selected (a whole group, or a loose
// multi-selection): moving, turning or resizing it carries its members around its centre.
let nextGid = 1;
let multiMode = false; // touch: after a long press, taps add or remove pieces
const groupable = (p) => !!p && !p.isStable && !p.isCluster && !p.def.roof;
const groupOf = (gid) => pieces.filter((p) => p.gid === gid);
const pieceRadius = (p) => (p.hay ? 0.62 * HAY_CELL * Math.hypot(p.hay[0], p.hay[1]) : 0.75 * p.def.size) * p.scale;
const selMembers = () => (selected?.isCluster ? selected.members : groupable(selected) ? [selected] : []);
function makeCluster(members) {
  const c = new THREE.Vector3();
  for (const m of members) c.add(m.group.position);
  c.divideScalar(members.length).setY(0);
  const pivot = new THREE.Object3D();
  pivot.position.copy(c);
  const g = members[0].gid;
  return {
    isCluster: true, members, group: pivot, rot: 0, scale: 1,
    gid: g && members.every((m) => m.gid === g) && groupOf(g).length === members.length ? g : null, // exactly one whole group
    radius: Math.max(...members.map((m) => Math.hypot(m.group.position.x - c.x, m.group.position.z - c.z) + pieceRadius(m))) / 0.8 + 0.15, // the circle clears every member
    def: { unique: members.some((m) => m.def.unique) },
    items: members.map((m) => ({ m, dx: m.group.position.x - c.x, dz: m.group.position.z - c.z, rot: m.rot, scale: m.scale })),
  };
}
// What a click on piece `p` selects: the current selection if it is part of it, else its whole group.
function resolve(p) {
  if (!groupable(p)) return p;
  if (selected?.isCluster && selected.members.includes(p)) return selected;
  return p.gid ? makeCluster(groupOf(p.gid)) : p;
}
function selectPieces(list) { select(list.length > 1 ? makeCluster(list) : list[0] || null); }
function toggleSel(p) {
  const unit = p.gid ? groupOf(p.gid) : [p], cur = selMembers();
  selectPieces(cur.includes(p) ? cur.filter((m) => !unit.includes(m)) : [...cur, ...unit]);
}
function cleanupGroups() { // a group of one is not a group
  for (const p of pieces) if (p.gid && groupOf(p.gid).length < 2) p.gid = null;
}
const canGroup = () => selMembers().length > 1 && !selected.gid;
const canUngroup = () => selMembers().some((m) => m.gid);
function groupSelection() {
  if (!canGroup()) return;
  const m = selMembers(), gid = nextGid++;
  for (const p of m) p.gid = gid;
  cleanupGroups();
  multiMode = false;
  select(makeCluster(m));
  changed();
  toast(t('grouped'));
}
function ungroupSelection() {
  if (!canUngroup()) return;
  const m = selMembers();
  for (const p of m) p.gid = null;
  cleanupGroups();
  selectPieces(m);
  changed();
  toast(t('ungrouped'));
}

function applyTransform(p) {
  if (p.isCluster) {
    const c = Math.cos(p.rot), s = Math.sin(p.rot), o = p.group.position;
    for (const it of p.items) {
      const g = it.m.group;
      g.position.set(o.x + (it.dx * c + it.dz * s) * p.scale, g.position.y, o.z + (-it.dx * s + it.dz * c) * p.scale);
      const r = Math.hypot(g.position.x, g.position.z);
      if (r > LIMIT) { g.position.x *= LIMIT / r; g.position.z *= LIMIT / r; }
      it.m.rot = it.rot + p.rot;
      it.m.scale = THREE.MathUtils.clamp(it.scale * p.scale, 0.5, 2);
      g.rotation.y = it.m.rot;
      g.scale.setScalar(it.m.scale);
    }
    settleAll();
    return;
  }
  p.group.rotation.y = p.rot;
  p.group.scale.setScalar(p.scale);
  if (p.isStable) {
    grass.uniforms.uStable.value.set(p.group.position.x, p.group.position.z, p.rot);
    grass.uniforms.uStableHalf.value.copy(p.half).multiplyScalar(p.scale);
    p.group.updateMatrixWorld(true);
    settleAll();
  } else settleAll(p);
}
// Pieces rest on the grass, on the stable's floor when inside it, or on hay blocks below them.
const settleRay = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);
function floorY(x, z) {
  const l = stable.group.worldToLocal(new THREE.Vector3(x, 0, z));
  if (Math.abs(l.x) > stable.half.x * 1.2 || Math.abs(l.z) > stable.half.y * 1.25) return 0;
  settleRay.set(new THREE.Vector3(x, 0.9 * stable.scale, z), DOWN);
  const h = settleRay.intersectObjects(stable.meshes, false)[0];
  return h && h.point.y < 0.6 * stable.scale ? h.point.y : 0;
}
function restY(p, hay) {
  const o = p.group.position;
  let y = floorY(o.x, o.z);
  if (!hay.length) return y;
  const pts = [[0, 0]];
  if (p.def.hay) { // a block also checks its corners, so it never sinks into a neighbour
    const hx = p.hay[0] * HAY_CELL * 0.5 * p.scale - 0.1, hz = p.hay[1] * HAY_CELL * 0.5 * p.scale - 0.1;
    const c = Math.cos(p.rot), s = Math.sin(p.rot);
    for (const [x, z] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) pts.push([x * c + z * s, -x * s + z * c]);
  }
  for (const [x, z] of pts) {
    settleRay.set(new THREE.Vector3(o.x + x, 30, o.z + z), DOWN);
    const h = settleRay.intersectObjects(hay, true)[0];
    if (h) y = Math.max(y, h.point.y);
  }
  return y;
}
// Hay settles bottom-up (the block being moved goes last, so it lands on top), then the figures.
function settleAll(top) {
  const done = [];
  const hay = pieces.filter((p) => p.def.hay).sort((a, b) => (a === top) - (b === top) || a.group.position.y - b.group.position.y);
  for (const p of hay) { p.group.position.y = restY(p, done); p.group.updateMatrixWorld(true); done.push(p.group); }
  for (const p of pieces) if (!p.def.hay) p.group.position.y = restY(p, done);
}
// Moving, turning or resizing the stable carries along the figures standing inside it.
function moveStable(change) {
  const g = stable.group, r0 = stable.rot;
  g.updateMatrixWorld(true);
  const inside = [];
  for (const p of pieces) {
    const l = g.worldToLocal(p.group.position.clone());
    if (Math.abs(l.x) < stable.half.x && Math.abs(l.z) < stable.half.y) inside.push([p, l]);
  }
  change();
  g.rotation.y = stable.rot; g.scale.setScalar(stable.scale);
  g.updateMatrixWorld(true);
  for (const [p, l] of inside) {
    p.group.position.copy(g.localToWorld(l)).setY(0);
    p.rot += stable.rot - r0;
    p.group.rotation.y = p.rot;
  }
  applyTransform(stable);
}
const countOf = (type) => (type === 'angel' ? (angel ? 1 : 0) : pieces.filter((p) => p.type === type).length);
// How many of a kind fit in the scene. Torches are capped because every one is a real light.
const capOf = (def) => (def.unique ? 1 : def.max ? (isMobile ? Math.min(def.max, 4) : def.max) : Infinity);

// Roof lookup: cast straight down on the stable and keep the highest, most frontal hit.
const ray = new THREE.Raycaster();
function roofDefault() {
  stable.group.updateMatrixWorld(true);
  let best = null;
  for (let z = 1.2; z >= -1.2; z -= 0.1) {
    const o = stable.group.localToWorld(new THREE.Vector3(0, 20, z));
    ray.set(o, new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(stable.meshes, false)[0];
    if (hit && (!best || hit.point.y > best.y + 0.04 * stable.scale)) best = hit.point.clone();
  }
  return stable.group.worldToLocal(best || new THREE.Vector3(0, stable.height, 0));
}
function freeSpot() {
  const f = new THREE.Vector2(Math.sin(stable.rot), Math.cos(stable.rot));
  const base = new THREE.Vector2(stable.group.position.x, stable.group.position.z).addScaledVector(f, stable.half.y * stable.scale + 1.6);
  for (let k = 0; k < 80; k++) {
    const a = k * 2.399963, r = 0.75 * Math.sqrt(k);
    const x = base.x + Math.cos(a) * r, z = base.y + Math.sin(a) * r * 0.7 + r * 0.3;
    if (Math.hypot(x, z) > LIMIT) continue;
    if (pieces.every((p) => Math.hypot(p.group.position.x - x, p.group.position.z - z) > 1.15)) return [x, z];
  }
  return [base.x, base.y];
}

async function addPiece(type, opts = {}) {
  const def = byId[type];
  if (!def) return null;
  if (countOf(type) >= capOf(def)) return null;
  const model = await loadModel(type);
  if (countOf(type) >= capOf(def)) return null; // raced with another add
  const p = makePiece(type, model, def.hay && clampHay(opts.hay || def.hay));
  if (def.roof) {
    const pos = opts.pos || roofDefault();
    p.group.position.set(pos.x, pos.y, pos.z);
    stable.group.add(p.group);
    angel = p;
  } else {
    const [x, z] = opts.pos ? [opts.pos.x, opts.pos.z] : freeSpot();
    p.group.position.set(x, 0, z);
    scene.add(p.group);
    pieces.push(p);
  }
  p.rot = opts.rot ?? (def.roof ? 0 : stable.rot);
  p.scale = opts.scale ?? 1;
  applyTransform(p);
  refreshPalette();
  return p;
}
function removePiece(p) {
  if (!p || p.isStable) return;
  if (p.isCluster) {
    for (const m of p.members) { m.group.removeFromParent(); pieces.splice(pieces.indexOf(m), 1); }
    select(null); cleanupGroups(); settleAll(); refreshPalette(); changed();
    return;
  }
  p.group.removeFromParent();
  if (p === angel) angel = null; else pieces.splice(pieces.indexOf(p), 1);
  if (selected === p) select(null);
  else if (selected?.isCluster && selected.members.includes(p)) selectPieces(selected.members.filter((m) => m !== p));
  cleanupGroups();
  settleAll();
  refreshPalette();
  changed();
}
function clearPieces() {
  select(null);
  for (const p of [...pieces]) p.group.removeFromParent();
  pieces.length = 0;
  if (angel) { angel.group.removeFromParent(); angel = null; }
}

// ---------- save / load ----------
const r3 = (n) => Math.round(n * 1000) / 1000;
function serialize() {
  const gids = [...new Set(pieces.map((p) => p.gid).filter(Boolean))]; // saved as 1, 2, 3…
  const tr = (p) => ({ x: r3(p.group.position.x), z: r3(p.group.position.z), r: r3(p.rot), s: r3(p.scale) });
  return {
    v: 1,
    time: +$('time').value,
    countdown: $('cd-toggle').checked,
    stable: tr(stable),
    angel: angel ? { ...tr(angel), y: r3(angel.group.position.y) } : null,
    pieces: pieces.map((p) => ({ t: p.type, ...tr(p), ...(p.hay ? { w: p.hay[0], d: p.hay[1], h: p.hay[2] } : {}), ...(p.gid ? { g: gids.indexOf(p.gid) + 1 } : {}) })),
  };
}
const num = (v, d, lo, hi) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
async function loadScene(data) {
  if (!data || data.v !== 1 || !data.stable || !Array.isArray(data.pieces)) throw new Error('bad scene');
  clearPieces();
  stable.group.position.set(num(data.stable.x, 0, -LIMIT, LIMIT), 0, num(data.stable.z, 0, -LIMIT, LIMIT));
  stable.rot = num(data.stable.r, 0, -10, 10);
  stable.scale = num(data.stable.s, 1, 0.5, 2);
  applyTransform(stable);
  setTime(num(data.time, 21, 0, 24));
  followZone(); // a matched time zone wins over the scene's saved hour
  $('cd-toggle').checked = data.countdown !== false;
  for (const d of data.pieces.slice(0, 200)) {
    if (!byId[d.t] || byId[d.t].roof) continue;
    const def = byId[d.t]; // older scenes stored fixed-size hay blocks under their own ids
    const made = await addPiece(def.alias || d.t, { hay: def.hay && [d.w ?? def.hay[0], d.d ?? def.hay[1], d.h], pos: { x: num(d.x, 0, -LIMIT, LIMIT), z: num(d.z, 0, -LIMIT, LIMIT) }, rot: num(d.r, 0, -10, 10), scale: num(d.s, 1, 0.5, 2) });
    if (made && d.g) made.gid = num(d.g, 0, 0, 999) | 0 || null;
  }
  cleanupGroups();
  nextGid = Math.max(0, ...pieces.map((p) => p.gid || 0)) + 1;
  if (data.angel) {
    const a = data.angel;
    await addPiece('angel', { pos: { x: num(a.x, 0, -5, 5), y: num(a.y, stable.height, 0, 6), z: num(a.z, 0, -5, 5) }, rot: num(a.r, 0, -10, 10), scale: num(a.s, 1, 0.5, 2) });
  }
  refreshPalette();
}
const DEFAULT_SCENE = {
  v: 1, time: 21, countdown: true, stable: { x: 0, z: -1, r: 0, s: 1 }, angel: null,
  pieces: [
    // centred on the stable's open room, which sits left of the model's middle (a post and the stall are on the right)
    { t: 'maria', x: -1.3, z: -0.75, r: 0.35, s: 1 },
    { t: 'Jose', x: 0.2, z: -0.75, r: -0.35, s: 1 },
    { t: 'babyjesus', x: -0.55, z: -0.45, r: 0, s: 1 },
  ],
};
let saveTimer = 0;
function saveNow() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize())); } catch { /* storage full or blocked */ } }
function changed() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
const encode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

// ---------- selection UI ----------
function select(p) {
  selected = p;
  if (!p || !(p.isCluster || groupable(p))) multiMode = false;
  ring.visible = !!p;
  $('selbar').hidden = !p;
  $('hint').classList.add('gone');
  if (!p) return;
  $('sel-name').textContent = p.isCluster ? `${t(p.gid ? 'groupName' : 'selection')} (${p.members.length})` : p.def[getLang()];
  let deg = THREE.MathUtils.radToDeg(p.rot) % 360;
  if (deg > 180) deg -= 360; else if (deg < -180) deg += 360;
  $('sel-rot').value = deg;
  $('sel-scale').value = p.scale;
  $('sel-hay').hidden = !p.hay;
  if (p.hay) ['w', 'd', 'h'].forEach((k, i) => { $(`sel-hay-${k}`).value = p.hay[i]; $(`sel-hay-${k}-out`).textContent = p.hay[i]; });
  $('sel-dup').hidden = !!(p.isStable || p.def.unique);
  $('sel-del').hidden = !!p.isStable;
  $('sel-group').hidden = !canGroup();
  $('sel-ungroup').hidden = !canUngroup();
}
function edit(p, change) { if (p.isStable) moveStable(change); else { change(); applyTransform(p); } changed(); }
$('sel-rot').addEventListener('input', (e) => { if (selected) edit(selected, () => { selected.rot = THREE.MathUtils.degToRad(+e.target.value); }); });
$('sel-scale').addEventListener('input', (e) => { if (selected) edit(selected, () => { selected.scale = +e.target.value; }); });
for (const id of ['sel-hay-w', 'sel-hay-d', 'sel-hay-h']) {
  $(id).max = HAY_MAX;
  $(id).addEventListener('input', () => {
    if (!selected?.hay) return;
    setHaySize(selected, +$('sel-hay-w').value, +$('sel-hay-d').value, +$('sel-hay-h').value);
    $(`${id}-out`).textContent = $(id).value;
  });
}
$('sel-del').addEventListener('click', () => removePiece(selected));
$('sel-close').addEventListener('click', () => select(null));
$('sel-dup').addEventListener('click', async () => {
  const s = selected;
  if (!s || s.isStable || s.def.unique) return;
  if (s.isCluster) { // copy every member next to the original, grouped if the original was
    const made = [];
    for (const m of s.members) {
      const p = await addPiece(m.type, { pos: { x: m.group.position.x + 0.6, z: m.group.position.z + 0.6 }, rot: m.rot, scale: m.scale, hay: m.hay });
      if (p) made.push(p);
    }
    if (s.gid && made.length > 1) { const gid = nextGid++; for (const p of made) p.gid = gid; }
    if (made.length) { selectPieces(made); changed(); } else toast(t('maxReached'));
    return;
  }
  const p = await addPiece(s.type, { rot: s.rot, scale: s.scale, hay: s.hay });
  if (p) { select(p); changed(); } else if (s.def.max) toast(t('maxReached'));
});
// WASD / arrow keys walk the camera across the scene.
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const held = new Set();
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
function moveCamera(dt) {
  const d = new THREE.Vector3();
  if (held.size) {
    let x = 0, z = 0;
    for (const k of held) { x += MOVE[k][0]; z += MOVE[k][1]; }
    const f = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    d.addScaledVector(f, z).addScaledVector(new THREE.Vector3(-f.z, 0, f.x), x).setLength(Math.min(dt, 0.05) * (3 + camera.position.distanceTo(controls.target) * 0.6));
  }
  // keep the point the camera looks at inside the meadow
  const t = controls.target.clone().add(d), r = Math.hypot(t.x, t.z);
  if (r > LIMIT) { d.x += t.x * (LIMIT / r - 1); d.z += t.z * (LIMIT / r - 1); }
  if (d.lengthSq()) { controls.target.add(d); camera.position.add(d); }
}
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (MOVE[e.code] && !e.ctrlKey && !e.metaKey) { held.add(e.code); e.preventDefault(); return; }
  if (e.code === 'KeyH' && !e.ctrlKey && !e.metaKey && !e.altKey) { setUiHidden(!document.body.classList.contains('ui-hidden')); return; }
  if (e.code === 'KeyG' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (e.shiftKey) ungroupSelection(); else groupSelection(); return; }
  if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey && !e.altKey) { floorGrid.setVisible(!floorGrid.visible); syncDebug(); return; }
  if (!selected) return;
  if (e.key === 'Delete' || e.key === 'Backspace') removePiece(selected);
  else if (e.key === 'Escape') select(null);
  else if (e.key === 'q' || e.key === 'e') { edit(selected, () => { selected.rot += (e.key === 'q' ? 1 : -1) * Math.PI / 12; }); select(selected); }
});

// ---------- palette ----------
const grid = $('palette-grid');
function buildPalette() {
  grid.innerHTML = '';
  for (const def of CATALOG) {
    const b = document.createElement('button');
    b.className = 'fig'; b.dataset.type = def.id;
    b.innerHTML = `<img src="/thumbs/${def.id}.webp" alt="" loading="lazy" /><span class="name"></span><span class="tag"></span><span class="badge" hidden></span>`;
    b.addEventListener('click', async () => {
      if (def.unique && countOf(def.id)) { select(def.roof ? angel : resolve(pieces.find((p) => p.type === def.id))); return; }
      const p = await addPiece(def.id);
      if (p) { select(p); changed(); if (def.roof) toast(t('roofOnly')); } else if (def.max) toast(t('maxReached'));
    });
    grid.append(b);
  }
  refreshPalette();
}
function refreshPalette() {
  for (const b of grid.children) {
    const def = byId[b.dataset.type], n = countOf(def.id);
    b.querySelector('.name').textContent = def[getLang()];
    b.querySelector('.tag').textContent = def.roof ? t('onRoof') : '';
    const badge = b.querySelector('.badge');
    badge.hidden = n === 0;
    badge.textContent = def.unique ? '✓' : `×${n}`;
    b.classList.toggle('placed', !!def.unique && n > 0);
    b.title = def.unique && n ? t('inScene') : def[getLang()];
  }
}

// ---------- pointer interaction ----------
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const tmpV = new THREE.Vector3();
let drag = null; // { piece, offset, moved }
let tap = null; // { x, y, piece } a press that may become a click
const pointers = new Map(); // pointer id -> last screen position

function setNdc(e, ox = 0, oy = 0) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1 + ox, -((e.clientY - r.top) / r.height) * 2 + 1 + oy);
  ray.setFromCamera(ndc, camera);
}
function pickRaw(e) {
  setNdc(e);
  const figs = pieces.map((p) => p.group);
  if (angel) figs.push(angel.group);
  let hit = ray.intersectObjects(figs, true)[0];
  if (!hit) hit = ray.intersectObjects(stable.meshes, false)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.piece) o = o.parent;
  return o?.userData.piece || null;
}
function roofHit() {
  for (const h of ray.intersectObjects(stable.meshes, false)) {
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    const local = stable.group.worldToLocal(h.point.clone());
    if (n.y > 0.25 && local.y > stable.height * 0.55) return local;
  }
  // Pointer is off the roof: slide at the angel's current height and drop straight down.
  const y = angel.group.getWorldPosition(new THREE.Vector3()).y;
  const at = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  if (!at) return null;
  settleRay.set(at.setY(30), DOWN);
  const h = settleRay.intersectObjects(stable.meshes, false)[0];
  if (!h) return null;
  const local = stable.group.worldToLocal(h.point.clone());
  return local.y > stable.height * 0.55 ? local : null;
}
const SCALE_MIN = 0.5, SCALE_MAX = 2;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function scaleTo(p, s) {
  edit(p, () => { p.scale = THREE.MathUtils.clamp(s, SCALE_MIN, SCALE_MAX); });
  if (p === selected) $('sel-scale').value = p.scale;
}
// The selection circle is a handle: dragging along it turns the piece.
const pick = (e) => resolve(pickRaw(e));
// ---------- group menu: right click, or a long press on touch ----------
const ctx = $('ctx');
function openCtx(x, y) {
  $('ctx-group').hidden = !canGroup();
  $('ctx-ungroup').hidden = !canUngroup();
  if (!canGroup() && !canUngroup()) { if (multiMode) toast(t('multiHint')); return; }
  ctx.hidden = false;
  ctx.style.left = `${Math.max(8, Math.min(x, innerWidth - ctx.offsetWidth - 8))}px`;
  ctx.style.top = `${Math.max(8, Math.min(y, innerHeight - ctx.offsetHeight - 8))}px`;
}
addEventListener('pointerdown', (e) => { if (!ctx.hidden && !ctx.contains(e.target)) ctx.hidden = true; }, true);
for (const [id, fn] of [['ctx-group', groupSelection], ['ctx-ungroup', ungroupSelection], ['sel-group', groupSelection], ['sel-ungroup', ungroupSelection]]) {
  $(id).addEventListener('click', () => { ctx.hidden = true; fn(); });
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let press = null; // a touch that may become a long press: { timer, x, y }
function cancelPress() { if (press) clearTimeout(press.timer); press = null; }
function armPress(e, raw) {
  cancelPress();
  if (e.pointerType === 'mouse' || !groupable(raw)) return;
  const x = e.clientX, y = e.clientY;
  press = { x, y, timer: setTimeout(() => longPress(raw, x, y), 550) };
}
// First long press starts picking several pieces; a long press on the picked ones, or on a group, offers the menu.
function longPress(raw, x, y) {
  press = null;
  endDrag(); tap = null;
  navigator.vibrate?.(15);
  const inSel = selMembers().includes(raw);
  if (multiMode && inSel) { openCtx(x, y); return; }
  if (!multiMode && raw.gid) { select(resolve(raw)); openCtx(x, y); return; }
  const first = !multiMode;
  multiMode = true;
  if (!inSel) { if (first) selectPieces([raw]); else toggleSel(raw); }
  select(selected); // refresh the bar's title
  toast(t('multiHint'));
}
let rightDown = null;

const ringPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function ringPoint() { ringPlane.constant = -ring.position.y; return ray.ray.intersectPlane(ringPlane, tmpV); }
function ringHit(tight) {
  if (!selected || !ringPoint()) return false;
  const d = Math.hypot(tmpV.x - ring.position.x, tmpV.z - ring.position.z) / ring.scale.x;
  // The circle floats above the grass and is drawn over the piece, so it wins where they overlap:
  // there only the visible band counts, elsewhere it is a little wider, for fingers.
  return tight ? d > 0.78 && d < 1.02 : d > 0.66 && d < 1.16;
}
const ringAngle = () => Math.atan2(tmpV.x - ring.position.x, tmpV.z - ring.position.z);
function pinchDist() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}
canvas.addEventListener('pointerdown', (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size > 1) {
    cancelPress();
    // Second finger: if the first one is on a piece, pinching resizes it; otherwise the camera pinches.
    const p = pointers.size === 2 ? drag?.piece || tap?.piece : null;
    endDrag(); tap = null;
    if (p) {
      select(p);
      controls.enabled = false;
      drag = { piece: p, pinch: { d: pinchDist(), s: p.scale } };
    }
    return;
  }
  if (e.button === 2) rightDown = { x: e.clientX, y: e.clientY };
  if (e.button !== 0) return;
  const raw = pickRaw(e), p = resolve(raw);
  armPress(e, raw);
  // Ctrl+click, or any tap while picking on touch, adds or removes a piece instead of selecting it.
  const picking = multiMode || ((e.ctrlKey || e.metaKey) && e.pointerType === 'mouse');
  if (picking && groupable(raw) && !(multiMode && p === selected && selected.isCluster)) {
    tap = { x: e.clientX, y: e.clientY, toggle: raw };
    return;
  }
  if (picking && !multiMode) return; // Ctrl on empty ground: leave the selection alone
  // Inside a group the figures win over the big circle, which would otherwise swallow presses on the outer ones.
  // With any figure under the pointer only the visible band of the circle counts, so a neighbour stays easy to pick.
  if (selected && !(selected.isCluster && p === selected) && ringHit(!!p)) {
    tap = { x: e.clientX, y: e.clientY, piece: selected };
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    drag = { piece: selected, rotate: { a: ringAngle(), r: selected.rot } };
    canvas.style.cursor = 'grabbing';
    return;
  }
  tap = { x: e.clientX, y: e.clientY, piece: p, toggle: multiMode && groupable(raw) ? raw : null };
  // The stable only drags once it is selected, so orbiting over it stays easy.
  if (!p || (p.isStable && selected !== p)) return;
  select(p);
  controls.enabled = false;
  canvas.setPointerCapture(e.pointerId);
  if (p.def.roof) {
    const s = p.group.getWorldPosition(tmpV).project(camera);
    drag = { piece: p, ox: s.x - ndc.x, oy: s.y - ndc.y };
  } else {
    ray.ray.intersectPlane(groundPlane, tmpV);
    drag = { piece: p, offset: p.group.position.clone().sub(tmpV).setY(0) };
  }
  canvas.style.cursor = 'grabbing';
}, true);
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) cancelPress();
  if (!drag) {
    if (e.pointerType === 'mouse' && selected) { setNdc(e); canvas.style.cursor = ringHit() ? 'grab' : ''; }
    return;
  }
  const p = drag.piece;
  if (drag.pinch) {
    if (pointers.size === 2) scaleTo(p, drag.pinch.s * pinchDist() / drag.pinch.d);
  } else if (drag.rotate) {
    setNdc(e);
    if (!ringPoint()) return;
    edit(p, () => { p.rot = wrapAngle(drag.rotate.r + ringAngle() - drag.rotate.a); });
    $('sel-rot').value = THREE.MathUtils.radToDeg(p.rot);
  } else if (p.def.roof) {
    setNdc(e, drag.ox, drag.oy);
    const local = roofHit();
    if (local) p.group.position.copy(local);
  } else {
    setNdc(e);
    if (!ray.ray.intersectPlane(groundPlane, tmpV)) return;
    tmpV.add(drag.offset).setY(0);
    if (tmpV.length() > LIMIT) tmpV.setLength(LIMIT);
    const to = tmpV.clone();
    if (p.def.hay) { const g = HAY_CELL / 2; to.x = Math.round(to.x / g) * g; to.z = Math.round(to.z / g) * g; } // blocks snap to a grid
    if (p.isStable) moveStable(() => p.group.position.copy(to)); else { p.group.position.copy(to); applyTransform(p); }
  }
  drag.moved = true;
});
function endDrag() {
  if (!drag) return;
  if (drag.moved) changed();
  drag = null;
  controls.enabled = true;
  canvas.style.cursor = '';
}
function pointerEnd(e) {
  pointers.delete(e.pointerId);
  cancelPress();
  if (e.button === 2 && rightDown && e.type === 'pointerup') { // a right click that did not pan the camera
    if (Math.hypot(e.clientX - rightDown.x, e.clientY - rightDown.y) < 6) {
      const raw = pickRaw(e);
      if (groupable(raw) && !selMembers().includes(raw)) select(resolve(raw));
      if (groupable(raw)) openCtx(e.clientX, e.clientY);
    }
    rightDown = null;
  }
  const dragged = drag?.moved;
  endDrag();
  if (tap && e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6) {
    if (tap.toggle) { if (!dragged) toggleSel(tap.toggle); } else select(tap.piece);
  }
  tap = null;
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
// The wheel resizes the selected piece while the pointer is on it (or it is being held); elsewhere it zooms.
canvas.addEventListener('wheel', (e) => {
  if (!selected || !(drag || pick(e) === selected || ringHit())) return;
  e.preventDefault(); e.stopImmediatePropagation();
  scaleTo(selected, selected.scale * Math.exp(-e.deltaY * 0.0012));
}, { capture: true, passive: false });

// ---------- sky, countdown, top bar ----------
let torchLevel = 1.5;
function setTime(h) {
  $('time').value = h;
  const hh = Math.floor(h) % 24, mm = Math.floor((h % 1) * 60);
  $('time-out').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  sky.setTime(h);
  lantern.intensity = sky.night * 9;
  torchLevel = 1.5 + 7.5 * sky.night; // a flame barely shows in daylight
  scene.environmentIntensity = 0.18 + 0.6 * (1 - sky.night);
}
$('time').addEventListener('input', (e) => { setTz(false); setTime(+e.target.value); changed(); });
document.querySelectorAll('.presets button').forEach((b) => b.addEventListener('click', () => { setTz(false); setTime(+b.dataset.time); changed(); }));

// ---------- match a real time zone: the sky follows the current time there ----------
// A device setting, kept out of the scene so links and QR codes stay as they are.
const LOCAL_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const tzFormats = new Map();
// The zone's offset from UTC in minutes, right now.
function zoneOffset(zone) {
  if (!tzFormats.has(zone)) tzFormats.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  const now = Math.floor(Date.now() / 60000) * 60000;
  const p = Object.fromEntries(tzFormats.get(zone).formatToParts(now).map((x) => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute) - now) / 60000);
}
const zoneHour = (zone) => ((((Date.now() / 60000 + zoneOffset(zone)) / 60) % 24) + 24) % 24;
const utcLabel = (off) => `UTC${off < 0 ? '−' : '+'}${Math.floor(Math.abs(off) / 60)}${Math.abs(off) % 60 ? ':' + String(Math.abs(off) % 60).padStart(2, '0') : ''}`;
// West to east. Offsets are worked out live, so daylight saving is always right.
const ZONES = [
  ['America/Los_Angeles', 'Costa oeste de EE. UU.', 'US West Coast'],
  ['America/Mexico_City', 'Ciudad de México', 'Mexico City'],
  ['America/New_York', 'Costa este de EE. UU.', 'US East Coast'],
  ['Europe/Madrid', 'Madrid', 'Madrid'],
  ['Europe/Moscow', 'Moscú', 'Moscow'],
  ['Asia/Shanghai', 'Shanghái', 'Shanghai'],
  ['Asia/Tokyo', 'Tokio', 'Tokyo'],
  ['Australia/Melbourne', 'Melbourne', 'Melbourne'],
];
function fillZones() {
  const sel = $('tz'), keep = sel.value || localStorage.getItem('nd-tz-zone') || LOCAL_TZ, en = getLang() === 'en';
  const label = (zone, name) => { try { return `${name} (${utcLabel(zoneOffset(zone))})`; } catch { return name; } };
  sel.replaceChildren(
    new Option(label(LOCAL_TZ, t('tzLocal')), LOCAL_TZ),
    ...ZONES.map(([zone, es, eng]) => new Option(label(zone, en ? eng : es), zone)),
  );
  sel.value = [...sel.options].some((o) => o.value === keep) ? keep : LOCAL_TZ;
}
let tzTimer = 0;
const tzOn = () => $('tz-toggle').checked;
function followZone() { if (tzOn()) setTime(zoneHour($('tz').value || LOCAL_TZ)); }
function setTz(on) {
  if (on && !$('tz').options.length) fillZones();
  $('tz-toggle').checked = on;
  $('tz').hidden = !on;
  clearInterval(tzTimer);
  if (on) { followZone(); tzTimer = setInterval(followZone, 20000); }
  try { localStorage.setItem('nd-tz-on', on ? '1' : '0'); } catch { /* storage blocked */ }
}
$('tz-toggle').addEventListener('change', (e) => { setTz(e.target.checked); changed(); });
$('tz').addEventListener('change', (e) => {
  try { localStorage.setItem('nd-tz-zone', e.target.value); } catch { /* storage blocked */ }
  followZone(); changed();
});
$('cd-toggle').addEventListener('change', changed);

function countdownText() {
  const now = new Date();
  if (now.getMonth() === 11 && now.getDate() === 25) return t('xmas');
  let target = new Date(now.getFullYear(), 11, 25);
  if (now > target) target = new Date(now.getFullYear() + 1, 11, 25);
  let s = Math.floor((target - now) / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d}${t('d')} ${pad(h)}:${pad(m)}:${pad(s)}`;
}
const cdEl = $('countdown');
let lastCd = '';
function updateCountdown() {
  const on = $('cd-toggle').checked;
  if (!on) { cdEl.hidden = true; return; }
  const top = stable.height * stable.scale + (angel ? 1.25 * angel.scale * stable.scale : 0.35);
  tmpV.copy(stable.group.position).setY(top).project(camera);
  if (tmpV.z > 1) { cdEl.hidden = true; return; }
  cdEl.hidden = false;
  const x = (tmpV.x * 0.5 + 0.5) * innerWidth, y = (-tmpV.y * 0.5 + 0.5) * innerHeight;
  cdEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  const txt = countdownText();
  if (txt !== lastCd) { $('cd-time').textContent = txt; lastCd = txt; }
}

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}
function download(name, url) { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }

$('btn-save').addEventListener('click', () => { saveNow(); toast(t('saved')); });
const menu = $('menu');
$('btn-menu').addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; $('btn-menu').setAttribute('aria-expanded', String(!menu.hidden)); });
addEventListener('click', () => { menu.hidden = true; });
// Renders one clean frame (no selection circle, no debug grid) and hands it over as a PNG.
function capture() {
  return new Promise((resolve) => {
    ring.visible = marks.visible = false;
    floorGrid.object.visible = false;
    renderer.render(scene, camera);
    canvas.toBlob(resolve);
    ring.visible = !!selected;
    marks.visible = true;
    floorGrid.object.visible = floorGrid.visible;
  });
}
function saveBlob(name, blob) { const u = URL.createObjectURL(blob); download(name, u); setTimeout(() => URL.revokeObjectURL(u), 5000); }
// Opens the system share sheet with the image; browsers without it get a download instead.
async function shareBlob(name, blob) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Nacimiento Digital' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  saveBlob(name, blob);
  toast(t('shareFallback'));
}
$('btn-photo').addEventListener('click', async () => saveBlob('nacimiento.png', await capture()));
$('btn-share-img').addEventListener('click', async () => shareBlob('nacimiento.png', await capture()));

// ---------- QR code ----------
const qrBlob = () => new Promise((resolve) => $('qr-canvas').toBlob(resolve));
$('btn-qr').addEventListener('click', async () => {
  const { drawQr } = await import('./qr.js');
  drawQr($('qr-canvas'), `${location.origin}${location.pathname}#q=`, encodeScene(serialize()));
  $('qr-modal').hidden = false;
});
$('qr-close').addEventListener('click', () => { $('qr-modal').hidden = true; });
$('qr-modal').addEventListener('click', (e) => { if (e.target === $('qr-modal')) $('qr-modal').hidden = true; });
$('qr-save').addEventListener('click', async () => saveBlob('nacimiento-qr.png', await qrBlob()));
$('qr-share').addEventListener('click', async () => shareBlob('nacimiento-qr.png', await qrBlob()));
$('btn-link').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}#s=${encode(serialize())}`;
  try { await navigator.clipboard.writeText(url); toast(t('linkCopied')); } catch { prompt(t('link'), url); }
});
$('btn-export').addEventListener('click', () => download('nacimiento.json', `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(serialize(), null, 1))}`));
$('btn-import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try { await loadScene(JSON.parse(await f.text())); saveNow(); } catch { toast(t('badFile')); }
});
$('btn-reset').addEventListener('click', async () => {
  if (!confirm(t('resetAsk'))) return;
  await loadScene({ ...DEFAULT_SCENE, pieces: [] });
  saveNow();
});
function langUi() { applyI18n(); songTitle(); if ($('tz').options.length) fillZones(); $('btn-lang').textContent = t('lang'); refreshPalette(); lastCd = ''; if (selected) select(selected); }
$('btn-lang').addEventListener('click', () => setLang(getLang() === 'es' ? 'en' : 'es') || langUi());

// ---------- debug tools ----------
function syncDebug() {
  $('grid-toggle').checked = floorGrid.visible;
  $('grid-size').value = floorGrid.size;
  floorGrid.save({ panel: !$('debugbar').hidden });
}
{
  const d = floorGrid.load();
  floorGrid.setSize(d.size ?? 1);
  floorGrid.setVisible(d.grid);
  $('debugbar').hidden = !d.panel;
  $('grid-size').min = GRID_MIN; $('grid-size').max = GRID_MAX;
  syncDebug();
}
$('btn-debug').addEventListener('click', () => { $('debugbar').hidden = !$('debugbar').hidden; syncDebug(); });
$('debug-close').addEventListener('click', () => { $('debugbar').hidden = true; syncDebug(); });
$('grid-toggle').addEventListener('change', (e) => { floorGrid.setVisible(e.target.checked); syncDebug(); });
// Follow the field while typing, but only rewrite it once the edit is committed.
$('grid-size').addEventListener('input', (e) => {
  const v = +e.target.value;
  if (v >= GRID_MIN && v <= GRID_MAX) { floorGrid.setSize(v); floorGrid.save({ panel: true }); }
});
$('grid-size').addEventListener('change', syncDebug);

// ---------- range sliders: the filled part of the track follows the value ----------
// Code also sets slider values (time of day, the selection), which fires no event, so the loop checks them.
const ranges = [...document.querySelectorAll('input[type=range]')];
function paintRanges() {
  for (const el of ranges) {
    if (el.dataset.painted === el.value + el.max) continue;
    el.dataset.painted = el.value + el.max;
    const min = +el.min || 0, max = el.max === '' ? 100 : +el.max;
    el.style.setProperty('--p', `${((+el.value - min) / (max - min || 1)) * 100}%`);
  }
}

// ---------- music ----------
const music = createMusic();
const songTitle = () => { $('np-title').textContent = music.current.title[getLang()]; };
music.onsong = () => { songTitle(); if (STREAM) showStreamSong(); };
function setMusic(on) {
  if (on) music.start(); else music.stop();
  $('btn-music').setAttribute('aria-pressed', String(on));
  $('np').hidden = !on;
  songTitle();
  try { localStorage.setItem('nd-music', on ? '1' : '0'); } catch { /* storage blocked */ }
}
$('btn-music').addEventListener('click', () => setMusic(!music.playing));
{
  const v = parseFloat(localStorage.getItem('nd-volume'));
  if (Number.isFinite(v)) $('volume').value = v;
  music.setVolume(+$('volume').value);
}
$('btn-skip').addEventListener('click', () => { music.skip(); songTitle(); });
$('volume').addEventListener('input', (e) => {
  music.setVolume(+e.target.value);
  try { localStorage.setItem('nd-volume', e.target.value); } catch { /* storage blocked */ }
});

// ---------- hide the interface ----------
function setUiHidden(on) { document.body.classList.toggle('ui-hidden', on); }
$('btn-hide').addEventListener('click', () => setUiHidden(true));
$('btn-show').addEventListener('click', () => setUiHidden(false));
// Browsers only allow sound after a gesture, so a remembered "on" waits for the first press.
if (localStorage.getItem('nd-music') === '1') {
  addEventListener('pointerdown', (e) => { if (!music.playing && e.target !== $('btn-music')) setMusic(true); }, { once: true, capture: true });
}

// ---------- stream mode: ?stream, for an OBS browser source ----------
// Hides the interface, starts the carols, follows a time zone and orbits the camera slowly.
// Options: tz=Europe/Madrid (default: the computer's zone), lang=es|en, orbit=0 to keep the
// camera still or a speed (default 0.25, one turn in about four minutes), vol=0..1.
// The scene comes from a share link: put ?stream before its # part.
const params = new URLSearchParams(location.search);
const STREAM = params.has('stream');
function showStreamSong() {
  const el = $('stream-song');
  el.querySelector('.ss-title').textContent = music.current.title[getLang()];
  el.hidden = false;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
}
function startStream() {
  document.body.classList.add('stream');
  if (params.get('lang') === 'en' || params.get('lang') === 'es') { setLang(params.get('lang')); langUi(); }
  const tz = params.get('tz');
  fillZones();
  if (tz) {
    try { new Intl.DateTimeFormat('en', { timeZone: tz }); if (![...$('tz').options].some((o) => o.value === tz)) $('tz').add(new Option(tz, tz)); $('tz').value = tz; } catch { /* unknown zone: keep the local one */ }
  }
  setTz(true);
  const orbit = params.has('orbit') ? +params.get('orbit') : 0.25;
  controls.autoRotate = orbit > 0;
  controls.autoRotateSpeed = orbit || 0;
  if (params.has('vol')) music.setVolume(+params.get('vol'));
  setMusic(true);
  // A normal browser blocks sound until a click; OBS allows it. Retry on the first press just in case.
  addEventListener('pointerdown', () => { if (!music.playing) setMusic(true); }, { once: true });
}

// ---------- loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 58 : 42;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
const clock = new THREE.Clock();
let lastTime = 0;
function frame() {
  const time = clock.getElapsedTime();
  const dt = time - lastTime;
  moveCamera(dt); lastTime = time;
  controls.update(Math.min(dt, 0.1));
  if (controls.target.y < 0.2) controls.target.y = 0.2;
  grass.uniforms.uTime.value = time;
  paintRanges();
  sky.update(time, camera);
  for (const p of pieces) {
    if (!p.torch) continue;
    const s = p.torch.seed, f = 0.86 + 0.09 * Math.sin(time * 11 + s) + 0.05 * Math.sin(time * 23.7 + s * 2.3);
    p.torch.light.intensity = torchLevel * f;
    p.torch.flame.scale.set(0.94 + 0.08 * Math.sin(time * 17 + s), 0.9 + 0.35 * (f - 0.72), 0.94 + 0.08 * Math.cos(time * 13 + s));
    p.torch.flame.rotation.z = 0.07 * Math.sin(time * 7 + s);
  }
  if (selected) {
    selected.group.getWorldPosition(ring.position);
    const base = selected.isStable ? 3.1 * selected.scale : selected.isCluster ? selected.radius * selected.scale : selected.def.roof ? 0.75 * selected.def.size * selected.scale * stable.scale : pieceRadius(selected);
    ring.scale.setScalar(base);
    ring.position.y += selected.def.roof ? 0.05 : 0.34;
    ring.material.opacity = 0.65 + 0.3 * Math.sin(time * 4);
  }
  const ms = selected?.isCluster && !selected.gid ? selected.members : []; // a group shows only its own circle
  while (marks.children.length < ms.length) { const m = new THREE.Mesh(markGeo, markMat); m.renderOrder = 10; marks.add(m); }
  marks.children.forEach((m, i) => {
    m.visible = i < ms.length;
    if (!m.visible) return;
    m.position.copy(ms[i].group.position).y += 0.3;
    m.scale.setScalar(pieceRadius(ms[i]));
  });
  renderer.render(scene, camera);
  updateCountdown();
  requestAnimationFrame(frame);
}

async function start() {
  langUi();
  buildPalette();
  resize();
  const model = await loadModel(STABLE.id);
  model.scale.setScalar(STABLE.size);
  stable.group.add(model);
  model.traverse((o) => { if (o.isMesh) stable.meshes.push(o); });
  const box = new THREE.Box3().setFromObject(model);
  stable.height = box.max.y;
  stable.half.set((box.max.x - box.min.x) * 0.5 * 0.9, (box.max.z - box.min.z) * 0.5 * 0.88);

  let data = null;
  try { if (location.hash.startsWith('#s=')) data = decode(location.hash.slice(3)); } catch { /* ignore a broken link */ }
  try { if (location.hash.startsWith('#q=')) data = decodeScene(location.hash.slice(3)); } catch { /* ignore a broken code */ }
  if (!data) { try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* ignore */ } }
  try { await loadScene(data || DEFAULT_SCENE); } catch { await loadScene(DEFAULT_SCENE); }
  if (/^#[sq]=/.test(location.hash)) history.replaceState(null, '', location.pathname);
  if (STREAM) startStream(); else if (localStorage.getItem('nd-tz-on') === '1') setTz(true);
  $('loading').classList.add('gone');
  setTimeout(() => $('hint').classList.add('gone'), 9000);
  frame();
}
start();

if (import.meta.env.DEV) window.__nd = { THREE, loadModel, scene, camera, controls, stable, pieces, addPiece, serialize, renderer, floorGrid, music, renderOffline, setTime, encodeScene, decodeScene, state: () => ({ drag: drag && Object.keys(drag).join(), tap: !!tap, press: !!press, multiMode, pointers: [...pointers.keys()], selected: selected && (selected.isCluster ? 'cluster' : selected.type) }) };
