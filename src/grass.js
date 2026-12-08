import * as THREE from 'three';

export const GRASS_RADIUS = 16;

// Instanced blades on a Lambert material, so they pick up scene lights, shadows and fog.
export function createGrass(scene, count) {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x3f7a22 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  const w = 0.03;
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, 0.5, 0, w * 0.6, 0.5, 0, 0, 1, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const off = new Float32Array(count * 3), sc = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const r = GRASS_RADIUS * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    off[i * 3] = Math.cos(a) * r; off[i * 3 + 1] = Math.sin(a) * r; off[i * 3 + 2] = Math.random() * Math.PI;
    sc[i * 2] = (0.16 + Math.random() * 0.2) * (1 - 0.5 * Math.pow(r / GRASS_RADIUS, 6)); sc[i * 2 + 1] = Math.random();
  }
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(sc, 2));
  geo.instanceCount = count;

  const uniforms = {
    uTime: { value: 0 }, uWind: { value: 0.22 },
    uStable: { value: new THREE.Vector3() }, uStableHalf: { value: new THREE.Vector2() },
    uBase: { value: new THREE.Color(0x24521a) }, uTip: { value: new THREE.Color(0x8fcf4a) },
  };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aOffset; attribute vec2 aScale;
        uniform float uTime, uWind; uniform vec3 uStable; uniform vec2 uStableHalf;
        varying vec2 vGrass;`)
      .replace('#include <begin_vertex>', `
        float gc = cos(aOffset.z), gs = sin(aOffset.z);
        vec3 gp = position; gp.y *= aScale.x;
        vec2 wp = aOffset.xy;
        vec2 q = wp - uStable.xy; float sc_ = cos(uStable.z), ss_ = sin(uStable.z);
        vec2 l = vec2(sc_ * q.x - ss_ * q.y, ss_ * q.x + sc_ * q.y);
        gp *= 1.0 - step(abs(l.x), uStableHalf.x) * step(abs(l.y), uStableHalf.y);
        float t = position.y;
        float w1 = sin(uTime * 1.5 + wp.x * 0.55 + wp.y * 0.35);
        float w2 = sin(uTime * 2.9 + wp.x * 1.7 - wp.y * 1.3 + aScale.y * 6.0);
        float gust = 0.6 + 0.4 * sin(uTime * 0.35 + wp.x * 0.12);
        float bend = (w1 * 0.6 + w2 * 0.25 + 0.4) * gust * uWind * t * t;
        vec3 transformed = vec3(gc * gp.x, gp.y, gs * gp.x) + vec3(wp.x, 0.0, wp.y) + vec3(bend, -abs(bend) * 0.35, bend * 0.45);
        vGrass = vec2(t, aScale.y);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uBase, uTip; varying vec2 vGrass;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = mix(uBase, uTip, vGrass.x * vGrass.x) * (0.75 + 0.45 * vGrass.y);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize(vNormal);`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return { mesh, ground, uniforms };
}
