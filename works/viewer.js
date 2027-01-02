import * as THREE from '../assets/vendor/three-0.188.0/three.module.js';
import { OrbitControls } from './addons/controls/OrbitControls.js';
import { GLTFLoader } from './addons/loaders/GLTFLoader.js';
import { paintSky } from './sky.js';

// Each shot specifies a target, yaw, pitch, vertical span and minimum horizontal span.
const views = {
  windrest: [
    [[0, 1.26, 0], .258, .237, 14.45, 12.48],
    [[-.47, 3.67, .34], -.491, .082, 9.01, 9.3],
    [[0, 1.12, 0], .71, .972, 12.66, 12.2],
  ],
  blossom: [
    [[0, .64, 0], .31, .35, 15.15, 16.68],
    [[-1.18, 3.25, .19], .074, .157, 9.08, 8.4],
    [[0, .5, 0], -.67, 1.054, 13.28, 14.23],
  ],
  strada: [
    [[.33, 3.78, 0], .22, .085, 11.45, 14.9],
    [[-2.34, 2.14, .4], -.32, .13, 4.3, 6.1],
    [[3.33, 6.04, -.06], 1.29, .58, 4.1, 5.3],
  ],
};

async function download(path, signal, onProgress) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('GLB ' + response.status);
  // Fetch streams decoded bytes. A compressed Content-Length cannot be used as the total.
  const total = response.headers.has('Content-Encoding') ? 0 : Number(response.headers.get('Content-Length'));
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    signal.throwIfAborted();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded, total);
  }
  return new Blob(chunks);
}

function disposeModel(root) {
  // Meshes in one GLB can share geometry, materials and texture maps.
  const resources = new Set();
  root.traverse(node => {
    if (node.geometry) resources.add(node.geometry);
    if (!node.material) return;
    for (const material of [node.material].flat()) {
      if (resources.has(material)) continue;
      resources.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) resources.add(value);
      }
    }
  });
  for (const resource of resources) {
    resource.dispose();
    if (resource.isTexture) resource.image?.close?.();
  }
}

export function createViewer(canvas) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL 2 unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 180);
  const controls = new OrbitControls(camera, canvas);
  // DOLLY_PAN with pan disabled keeps the target fixed during a pinch.
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.enablePan = false;
  controls.minPolarAngle = .08;
  controls.maxPolarAngle = 2.55;
  controls.minDistance = 6;
  controls.zoomSpeed = .85;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffefd1, 2.24);
  sun.position.set(-7, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -.0003;
  sun.shadow.normalBias = .022;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: .5, far: 33 });
  sun.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xfff3d9, 1.5);
  rim.position.set(4, 5, -6);
  const crystal = new THREE.PointLight(0x44fbe8, 3.4, 3.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 32),
    new THREE.ShadowMaterial({ color: 0x234e45, opacity: .18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sun, rim, crystal, floor, new THREE.HemisphereLight(0xfff9ec, 0xbedaff, 1.82));

  const loader = new GLTFLoader();
  // Keep only the three self-contained source files for history navigation.
  const sources = new Map();
  const presets = [...document.querySelectorAll('[data-view]')];
  const reset = document.querySelector('#reset');
  const readout = document.querySelector('#scale');
  let model, shots, preset;
  function release() {
    if (!model) return;
    scene.remove(model);
    disposeModel(model);
    model = null;
    renderer.renderLists.dispose();
  }
  async function show(path, name, signal, onProgress, onParse) {
    release();
    const file = sources.get(path) ?? await download(path, signal, onProgress);
    if (signal.aborted) return;
    onParse();
    const data = await file.arrayBuffer();
    if (signal.aborted) return;
    const { scene: root } = await loader.parseAsync(data, '');
    // Parsing cannot be aborted. A late result must never replace the current work.
    if (signal.aborted) return disposeModel(root);
    sources.set(path, file);
    root.traverse(node => {
      if (node.isMesh) node.castShadow = node.receiveShadow = true;
    });
    canvas.hidden = false;
    try {
      present(root, name);
    } catch (error) {
      release();
      throw error;
    }
  }
  function distance(index) {
    const [, , , h, w] = shots[index];
    const margin = camera.aspect < 1 ? 1.14 : 1.06;
    return margin * Math.max(h, w / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  }
  function render() {
    if (!model || canvas.hidden) return;
    readout.textContent = Math.round(100 * distance(0) / controls.getDistance()) + '%';
    renderer.render(scene, camera);
  }
  function highlight(index) {
    presets.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  }
  function frame(index) {
    preset = index;
    const [target, yaw, pitch] = shots[index];
    controls.target.set(...target);
    camera.position.setFromSphericalCoords(distance(index), Math.PI / 2 - pitch, yaw).add(controls.target);
    if (!controls.update()) render();
    highlight(index);
  }
  function resize(initial = false) {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!model || !w || !h) return;
    const before = distance(preset);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (!floor.visible) paintSky(document.querySelector('#sky'), w, h, dpr);
    controls.maxDistance = Math.max(57, distance(0) * 1.8);
    if (initial) return frame(0);
    camera.position.sub(controls.target).multiplyScalar(distance(preset) / before).add(controls.target);
    if (!controls.update()) render();
  }
  function present(root, name) {
    model = root;
    scene.add(model);
    shots = views[name];
    preset = 0;
    const bike = name === 'strada';
    // Bring the metre-scale bike into the same camera and shadow range as the islands.
    if (bike) model.scale.setScalar(8);
    floor.visible = bike;
    crystal.visible = !bike;
    presets[1].textContent = bike ? '传动' : '风车';
    presets[2].textContent = bike ? '车把' : '俯瞰';
    if (name === 'blossom') crystal.position.set(2.15, 2.08, .22);
    else crystal.position.set(0, -4.78, 0);
    renderer.shadowMap.needsUpdate = true;
    resize(true);
  }
  // No animation loop. Only draw on interaction or a change in layout.
  new ResizeObserver(() => resize()).observe(canvas);
  controls.addEventListener('change', render);
  controls.addEventListener('start', () => highlight(-1));
  presets.forEach((button, index) => { button.onclick = () => frame(index); });
  reset.onclick = () => frame(0);
  function zoom(scale) {
    highlight(-1);
    controls.dollyIn(scale);
  }
  document.querySelector('#in').onclick = () => zoom(.8);
  document.querySelector('#out').onclick = () => zoom(1.25);
  canvas.onkeydown = event => {
    const actions = {
      ArrowLeft: () => controls.rotateLeft(.15),
      ArrowRight: () => controls.rotateLeft(-.15),
      ArrowUp: () => controls.rotateUp(.15),
      ArrowDown: () => controls.rotateUp(-.15),
      '+': () => zoom(.8), '-': () => zoom(1.25),
      r: () => frame(0), R: () => frame(0),
    };
    if (event.altKey || event.ctrlKey || event.metaKey || !Object.hasOwn(actions, event.key)) return;
    event.preventDefault();
    highlight(-1);
    actions[event.key]();
  };
  return { show };
}
