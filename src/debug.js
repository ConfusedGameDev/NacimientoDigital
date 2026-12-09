import * as THREE from 'three';

const KEY = 'nd-debug';
export const GRID_MIN = 0.1, GRID_MAX = 10;

// Floor grid for measuring the scene: one cell is `size` metres. Drawn without depth
// testing, because the grass blades would otherwise hide lines lying on the ground.
export function createDebugGrid(scene, extent) {
  const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), mat);
  lines.renderOrder = 9;
  lines.frustumCulled = false;
  lines.visible = false;
  lines.position.y = 0.01;
  scene.add(lines);

  const minor = new THREE.Color(0x9fb4c8), major = new THREE.Color(0xffffff), xAxis = new THREE.Color(0xff5a5a), zAxis = new THREE.Color(0x5a9bff);
  const state = { object: lines, size: 1, visible: false, cells: 0 };

  state.setSize = (size) => {
    const s = Math.min(GRID_MAX, Math.max(GRID_MIN, +size || 1));
    const n = Math.floor(extent / s + 1e-6); // whole cells on each side of the origin
    const e = n * s, pos = [], col = [];
    const push = (x1, z1, x2, z2, c) => { pos.push(x1, 0, z1, x2, 0, z2); col.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    for (let i = -n; i <= n; i++) {
      const c = i % 5 === 0 ? major : minor;
      push(i * s, -e, i * s, e, i === 0 ? zAxis : c); // runs along Z
      push(-e, i * s, e, i * s, i === 0 ? xAxis : c); // runs along X
    }
    lines.geometry.dispose();
    lines.geometry = new THREE.BufferGeometry();
    lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lines.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    state.size = s;
    state.cells = n * 2;
    return s;
  };
  state.setVisible = (on) => { state.visible = lines.visible = !!on; };
  state.save = (extra) => { try { localStorage.setItem(KEY, JSON.stringify({ grid: state.visible, size: state.size, ...extra })); } catch { /* storage blocked */ } };
  state.load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  state.setSize(1);
  return state;
}
