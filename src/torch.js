import * as THREE from 'three';

export const TORCH_LIGHT = 'torchLight', TORCH_FLAME = 'torchFlame';

// A standing torch 1 unit tall with its base on y = 0. The flame is unlit so it glows at
// night; the point light casts no shadows (each one would cost six extra scene renders).
export function makeTorch() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const wrap = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.95 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3b3b40, roughness: 0.5, metalness: 0.7 });
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };

  add(new THREE.CylinderGeometry(0.085, 0.11, 0.035, 14), iron, 0.0175); // foot
  add(new THREE.CylinderGeometry(0.024, 0.032, 0.72, 10), wood, 0.36); // pole
  add(new THREE.CylinderGeometry(0.05, 0.03, 0.03, 12), iron, 0.715); // band
  add(new THREE.CylinderGeometry(0.06, 0.045, 0.11, 12), wrap, 0.78); // wrapped head

  const flame = new THREE.Group();
  flame.name = TORCH_FLAME;
  flame.position.y = 0.83;
  const layer = (color, r, h, opacity) => {
    // a teardrop: lathe profile that is round at the bottom and pointed at the top
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.62)) * r, t * h)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
    m.userData.noShadow = true;
    flame.add(m);
  };
  layer(0xffd060, 0.032, 0.11, 1); // bright core, seen through the outer flame
  layer(0xff6a1a, 0.055, 0.17, 0.7);
  g.add(flame);

  const light = new THREE.PointLight(0xff9440, 1, 7, 1.7);
  light.name = TORCH_LIGHT;
  light.position.y = 0.9;
  g.add(light);
  return g;
}
