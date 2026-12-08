import * as THREE from 'three';

// Keyframes over a 24 h day. top/horizon = sky gradient, light = sun or moon light.
const K = [
  { h: 0, top: '#040816', hor: '#0d1733', light: '#93a9ff', li: 0.55, hemi: 0.3, stars: 1 },
  { h: 4.8, top: '#050a1c', hor: '#12204a', light: '#93a9ff', li: 0.55, hemi: 0.3, stars: 1 },
  { h: 6.3, top: '#34508f', hor: '#ffab78', light: '#ffb98a', li: 1.3, hemi: 0.55, stars: 0.12 },
  { h: 8.5, top: '#3c8be0', hor: '#c4e2ff', light: '#fff1dc', li: 2.6, hemi: 0.95, stars: 0 },
  { h: 13, top: '#2c7be0', hor: '#d2eaff', light: '#ffffff', li: 3.0, hemi: 1.05, stars: 0 },
  { h: 16.5, top: '#3c84d8', hor: '#d9e4f2', light: '#ffeccc', li: 2.6, hemi: 0.95, stars: 0 },
  { h: 18.4, top: '#3d4a8c', hor: '#ff8748', light: '#ff9450', li: 1.6, hemi: 0.55, stars: 0.06 },
  { h: 19.6, top: '#141a44', hor: '#6a3d6e', light: '#a9a2ff', li: 0.5, hemi: 0.34, stars: 0.7 },
  { h: 21, top: '#040816', hor: '#0d1733', light: '#93a9ff', li: 0.55, hemi: 0.3, stars: 1 },
  { h: 24, top: '#040816', hor: '#0d1733', light: '#93a9ff', li: 0.55, hemi: 0.3, stars: 1 },
].map((k) => ({ ...k, top: new THREE.Color(k.top), hor: new THREE.Color(k.hor), light: new THREE.Color(k.light) }));

const vert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w; // always at the far plane
}`;

const frag = /* glsl */ `
uniform vec3 uTop, uHor, uSunDir, uMoonDir, uSunCol;
uniform float uStars, uTime, uDay;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHor, uTop, pow(h, 0.55));
  // sun disc and glow
  float sd = max(dot(d, uSunDir), 0.0);
  float sunUp = smoothstep(-0.12, 0.05, uSunDir.y);
  col += uSunCol * (smoothstep(0.9992, 0.9996, sd) * 4.0 + pow(sd, 48.0) * 0.45 + pow(sd, 6.0) * 0.18) * sunUp;
  // moon
  float md = max(dot(d, uMoonDir), 0.0);
  float moonUp = smoothstep(-0.05, 0.1, uMoonDir.y) * (1.0 - uDay);
  col += vec3(0.95, 0.97, 1.0) * (smoothstep(0.9989, 0.9992, md) * 1.6 + pow(md, 60.0) * 0.18) * moonUp;
  // stars
  if (uStars > 0.01) {
    vec3 p = d * 85.0; vec3 ip = floor(p); vec3 fp = fract(p) - 0.5;
    float r = hash(ip);
    vec3 o = (vec3(hash(ip + 1.3), hash(ip + 2.7), hash(ip + 4.1)) - 0.5) * 0.6;
    float s = smoothstep(0.11, 0.0, length(fp - o)) * step(0.86, r);
    float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 3.0) + r * 90.0);
    col += vec3(1.0, 0.96, 0.88) * s * tw * uStars * smoothstep(0.0, 0.2, d.y) * (0.5 + r);
  }
  if (d.y < 0.0) col = mix(col, uHor, smoothstep(0.0, -0.04, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createSky(scene) {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3() },
    uSunCol: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: { value: 0 }, uDay: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  mesh.scale.setScalar(150);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  scene.add(mesh);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x3a4a2a, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -13; sc.right = 13; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 80;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0x000000, 22, 75);

  const state = { night: 0, mesh, uniforms };
  const tmp = new THREE.Color();

  state.setTime = (hour) => {
    const h = ((hour % 24) + 24) % 24;
    let i = 0;
    while (i < K.length - 2 && h >= K[i + 1].h) i++;
    const a = K[i], b = K[i + 1];
    const t = (h - a.h) / (b.h - a.h);
    uniforms.uTop.value.lerpColors(a.top, b.top, t);
    uniforms.uHor.value.lerpColors(a.hor, b.hor, t);
    const stars = a.stars + (b.stars - a.stars) * t;
    uniforms.uStars.value = stars;

    const ang = ((h - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.45).normalize();
    const moonDir = new THREE.Vector3(-Math.cos(ang) * 0.8, -Math.sin(ang), 0.55).normalize();
    uniforms.uSunDir.value.copy(sunDir);
    uniforms.uMoonDir.value.copy(moonDir);
    const day = sunDir.y > 0;
    uniforms.uDay.value = THREE.MathUtils.smoothstep(sunDir.y, -0.05, 0.1);
    tmp.lerpColors(a.light, b.light, t);
    uniforms.uSunCol.value.copy(day ? tmp : new THREE.Color('#ffb070'));

    const dir = day ? sunDir : moonDir;
    // keep the light from grazing the ground, shadows get endless otherwise
    const ld = dir.clone(); ld.y = Math.max(ld.y, 0.22); ld.normalize();
    sun.position.copy(ld).multiplyScalar(40);
    sun.color.copy(tmp);
    const fade = THREE.MathUtils.smoothstep(Math.abs(Math.sin(ang)), 0.0, 0.16);
    sun.intensity = (a.li + (b.li - a.li) * t) * (0.35 + 0.65 * fade);
    hemi.intensity = a.hemi + (b.hemi - a.hemi) * t;
    hemi.color.copy(uniforms.uTop.value).lerp(new THREE.Color(0xffffff), 0.55);
    hemi.groundColor.copy(uniforms.uHor.value).multiplyScalar(0.35).add(new THREE.Color(0x1c2a12));
    scene.fog.color.copy(uniforms.uHor.value);
    state.night = THREE.MathUtils.clamp(stars * 1.2, 0, 1);
  };
  state.update = (time, camera) => { uniforms.uTime.value = time; mesh.position.copy(camera.position); };
  return state;
}
