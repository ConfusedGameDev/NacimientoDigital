// Renders palette thumbnails into public/thumbs. Needs `npm run dev` on :5173 and Playwright.
const { chromium } = require('playwright');
const sharp = require(process.env.SHARP || 'sharp');
const ids = ['maria','Jose','babyjesus','ReyMago1','ReyMago2','ReyMago3','angel','pastorcito','camello1','camello2','camello3','burrito','vaquita','Labubu','hay1','hay2','hay4','torch'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  await p.goto('http://localhost:5173/');
  await p.waitForFunction(() => window.__nd && document.getElementById('loading').classList.contains('gone'), null, { timeout: 120000 });
  for (const id of ids) {
    const url = await p.evaluate(async (id) => {
      const { THREE, loadModel, scene } = window.__nd;
      const r = (window.__tr ||= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
      r.setSize(384, 384); r.toneMapping = THREE.ACESFilmicToneMapping;
      const s = new THREE.Scene(); s.environment = scene.environment;
      const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 4, 5);
      s.add(d, new THREE.HemisphereLight(0xffffff, 0x998877, 1.2));
      const m = (await loadModel(id)).clone(); s.add(m);
      const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).length();
      const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
      cam.position.copy(c).add(new THREE.Vector3(0.45, 0.3, 1).normalize().multiplyScalar(sz * 1.75)); cam.lookAt(c);
      r.render(s, cam);
      return r.domElement.toDataURL('image/png');
    }, id);
    await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(192, 192).webp({ quality: 88 }).toFile(`${__dirname}/../public/thumbs/${id}.webp`);
  }
  await b.close();
})();
