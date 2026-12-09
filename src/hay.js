import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const HAY_CELL = 0.6; // world size of one block cell

let strawMat, twineMat;
function materials() {
  if (strawMat) return;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c99a35';
  g.fillRect(0, 0, 256, 256);
  const tones = ['#e8c45a', '#f0d476', '#b98628', '#d8ad42', '#a57420', '#f6e08e'];
  for (let i = 0; i < 2600; i++) {
    g.strokeStyle = tones[(Math.random() * tones.length) | 0];
    g.globalAlpha = 0.5 + Math.random() * 0.5;
    g.lineWidth = 1 + Math.random() * 1.6;
    const x = Math.random() * 256, y = Math.random() * 256, a = (Math.random() - 0.5) * 0.7, l = 14 + Math.random() * 34;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  strawMat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.95 });
  twineMat = new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.8 });
}

// A hay block of w x d cells and h cells tall, with its base on y = 0.
export function makeHay(w, d, h = 1) {
  materials();
  const U = HAY_CELL, sx = w * U, sy = h * U, sz = d * U, g = new THREE.Group();
  const bale = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 3, 0.06), strawMat);
  bale.position.y = sy / 2;
  g.add(bale);
  const n = d > 1 ? d : 2; // twine bands across the long side
  for (let i = 0; i < n; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.012, sy + 0.012, 0.035), twineMat);
    band.position.set(0, sy / 2, ((i + 0.5) / n - 0.5) * sz * (d > 1 ? 1 : 0.9));
    g.add(band);
  }
  return g;
}
