import * as THREE from 'three';

// Stand-in angel built from primitives, in the same glazed-ceramic style as the
// scanned figures. Replace with a real model by dropping angel.glb in public/models
// and removing `procedural` from its catalog entry.
export function makeAngel() {
  const g = new THREE.Group();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0, ...o });
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    g.add(mesh);
    return mesh;
  };
  const sphere = new THREE.SphereGeometry(1, 28, 20);

  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.25 : 0.56, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 });
  add(starGeo, mat(0xd8a93a, { metalness: 0.75, roughness: 0.32 }), 0, 0.62, -0.2);

  const skin = mat(0xf0b592), dress = mat(0xc9a2df), white = mat(0xf6f1ea), hair = mat(0x8a6a58);
  add(sphere, dress, 0, 0.27, 0, 0.3, 0.3, 0.26); // body
  add(sphere, dress, -0.12, 0.06, 0.16, 0.1, 0.09, 0.14); // knees
  add(sphere, dress, 0.12, 0.06, 0.16, 0.1, 0.09, 0.14);
  add(sphere, skin, 0, 0.36, 0.24, 0.07, 0.09, 0.06); // praying hands
  add(sphere, skin, 0, 0.72, 0.02, 0.25, 0.24, 0.24); // head
  const cap = add(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.73, 0, 0.265, 0.26, 0.26);
  cap.rotation.x = -0.45;
  for (const s of [-1, 1]) {
    const w = add(sphere, white, s * 0.33, 0.44, -0.1, 0.2, 0.3, 0.06);
    w.rotation.z = s * -0.5;
    add(sphere, mat(0x3a2a25), s * 0.095, 0.71, 0.245, 0.04, 0.012, 0.02); // closed eyes
    add(sphere, mat(0xf4a0a0), s * 0.15, 0.65, 0.2, 0.04, 0.03, 0.02); // cheeks
  }
  return g;
}
