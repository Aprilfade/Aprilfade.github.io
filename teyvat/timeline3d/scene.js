import * as T from '../../assets/vendor/three-0.188.0/three.module.js';
import { miniature } from './miniatures.js';

const clamp = T.MathUtils.clamp;
const walk = [0, -.51, .13, .56, -.23, -.52, .15, .35];
const tilt = .32;

function makeTrail(nodes) {
  const track = new T.Group();
  const curve = new T.CatmullRomCurve3(nodes.map(node => node.position.clone().add(new T.Vector3(0, -.15, 0))));
  const line = new T.MeshBasicMaterial({ color: 0xffd37c });
  track.add(new T.Mesh(new T.TubeGeometry(curve, 240, .014, 4, false), line));
  const pearls = [];
  for (let i = 0; i < 28 * (nodes.length - 1); i++) {
    const p = curve.getPoint(i / (28 * (nodes.length - 1)));
    if (i % 28 === 14) {
      const bead = new T.Mesh(new T.OctahedronGeometry(.072), line);
      bead.scale.y = 1.8;
      bead.position.copy(p);
      track.add(bead);
    }
    pearls.push(p.x, p.y - .115, p.z);
  }
  const dots = new T.BufferGeometry();
  dots.setAttribute('position', new T.Float32BufferAttribute(pearls, 3));
  track.add(new T.Points(dots, new T.PointsMaterial({ color: line.color, size: 2 })));
  return track;
}

function compass() {
  const group = new T.Group();
  const brass = new T.MeshBasicMaterial({ color: 0xffd57f });
  for (const r of [1.28, 1.37]) {
    const orbit = new T.Mesh(new T.TorusGeometry(r, r === 1.28 ? .019 : .008, 5, 96), brass);
    orbit.rotation.x = Math.PI / 2;
    group.add(orbit);
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 6;
    const dot = new T.Mesh(new T.OctahedronGeometry(i % 3 ? .037 : .07), brass);
    dot.position.set(Math.cos(a) * 1.37, 0, Math.sin(a) * 1.37);
    group.add(dot);
  }
  return group;
}

export function createScene({ stage, canvas, chapters, labels, halos, preview, select, onZoom, onLoss }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  const key = new T.DirectionalLight(0xfff3dc, 1.92);
  const fill = new T.HemisphereLight(0xe5f7ff, 0x9784d4, 1.85);
  const rim = new T.DirectionalLight(0xbdefff, 1.6);
  key.position.set(-4, 7, 4);
  rim.position.set(3, 3, -5);
  scene.add(key, fill, rim);
  const nodes = chapters.map(({ id }, i) => {
    const node = miniature(id);
    node.position.set((i - (chapters.length - 1) / 2) * 3.06, -walk[i] * .44, walk[i] * 1.7);
    halos[i].style.setProperty('--aura', node.userData.color);
    scene.add(node);
    return node;
  });
  const rotor = nodes[0].getObjectByName('sails');
  const marker = compass();
  const trail = makeTrail(nodes);
  scene.add(marker, trail);
  const ray = new T.Raycaster(), cursor = new T.Vector2(), point = new T.Vector3();
  let width, height, unit, base, zoom = 1, spin = 0, pitch = tilt;
  let focus = 0, marked = 0, elapsed = 0, last = 0, frame = 0, playing = false, visible = true;
  let disposed = false;
  const pointers = new Map();
  let moved = false;

  function layout() {
    width = stage.clientWidth;
    if (!width || !stage.clientHeight) return;
    // At phone widths keep a few islands legible and follow the current chapter.
    const initialHeight = stage.clientHeight - (parseInt(stage.style.getPropertyValue('--grow'), 10) || 0);
    base = clamp(width / (nodes.length * 3.15), 47, (initialHeight - 79) / 5.18);
    const grow = Math.max(0, Math.ceil(base * zoom * 5.18 + 79 - initialHeight));
    stage.style.setProperty('--grow', grow + 'px');
    height = stage.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 3240 / width));
    renderer.setSize(width, height, false);
    frameCamera();
  }

  function frameCamera() {
    unit = base * zoom;
    const half = width / (unit * 2);
    const limit = Math.max(0, nodes.at(-1).position.x + 1.57 - half);
    const center = clamp(nodes[focus].position.x, -limit, limit);
    const y = .58 - 32 / unit;
    const slope = Math.sin(spin) * .065 * Math.min(1, tilt / pitch);
    const target = new T.Vector3(center, y, 0);
    camera.position.setFromSphericalCoords(40, Math.PI / 2 - pitch, slope).add(target);
    camera.lookAt(target);
    camera.left = -half;
    camera.right = half;
    camera.top = height / unit / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    nodes.forEach((_, i) => project(i));
    onZoom(zoom);
    invalidate();
  }

  function project(i) {
    const node = nodes[i];
    // Anchor labels to the path, independently of each island's vertical bob.
    point.set(node.position.x, -walk[i] * .44, node.position.z).project(camera);
    const x = (point.x + 1) * width * .5, y = (1 - point.y) * height * .5;
    const label = labels[i], halo = halos[i];
    const margin = Math.max(unit * .53, chapters[i].name.length > 2 ? 55 : 36);
    const offscreen = x < margin || x > width - margin;
    label.hidden = offscreen;
    if (!offscreen) {
      const top = Math.min(height - label.offsetHeight - 10, y + unit * 1.31 + 8);
      label.style.transform = 'translate(calc(' + x.toFixed(1) + 'px - 50%), ' + top.toFixed(1) + 'px)';
    }
    halo.style.left = x.toFixed(1) + 'px';
    halo.style.top = (y - .45 * unit).toFixed(1) + 'px';
    halo.style.width = (unit * 4.6).toFixed(1) + 'px';
  }

  function draw(now) {
    frame = 0;
    if (disposed || !visible || document.hidden || !width || !height) return;
    if (playing) elapsed += Math.min(60, now - last) * .001;
    last = now;
    rotor.rotation.z = -.6 - elapsed * .42;
    nodes.forEach((node, i) => {
      node.rotation.y = spin + (i === 1 ? .22 : -.22);
      node.position.y = -walk[i] * .44 + Math.sin(elapsed * 1.15 + i * 2) * .045;
    });
    marker.position.copy(nodes[marked].position);
    marker.position.y -= .24;
    marker.rotation.y = elapsed * .13;
    renderer.render(scene, camera);
    if (playing) invalidate();
  }
  function invalidate() {
    if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    cursor.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    ray.setFromCamera(cursor, camera);
    const hit = ray.intersectObjects(nodes)[0];
    if (!hit) return -1;
    let root = hit.object;
    while (root.parent !== scene) root = root.parent;
    return nodes.indexOf(root);
  }
  function setZoom(next) {
    zoom = clamp(next, .8, 2.2);
    layout();
  }
  function rotate(dx, dy) {
    spin += dx * .011;
    pitch = clamp(pitch + dy * .006, .11, .59);
    frameCamera();
  }
  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  const events = new AbortController();
  const listen = (type, callback) => canvas.addEventListener(type, callback, { signal: events.signal });
  listen('pointerdown', e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) moved = false;
    else moved = true;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
  });
  listen('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (pointers.size || e.pointerType === 'touch') return;
      const over = pick(e);
      canvas.style.cursor = over >= 0 ? 'pointer' : '';
      preview(over);
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    preview(-1);
    canvas.style.cursor = 'grabbing';
    const gap = pointers.size === 2 ? distance() : 0;
    p.x = e.clientX;
    p.y = e.clientY;
    if (gap > 0) setZoom(zoom * distance() / gap);
    else rotate(dx, dy);
  });
  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    canvas.style.cursor = '';
    if (e.type === 'pointerup' && !moved) {
      const i = pick(e);
      if (i >= 0) select(i);
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(type, release);
  listen('pointerleave', () => preview(-1));
  canvas.addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return;
    if (zoom === (e.deltaY > 0 ? .8 : 2.2)) return;
    e.preventDefault();
    preview(-1);
    const dy = e.deltaY * (e.deltaMode ? 16 : 1);
    setZoom(zoom * Math.exp(clamp(-dy * .00165, -.25, .25)));
  }, { passive: false, signal: events.signal });
  listen('webglcontextlost', onLoss);
  const resize = new ResizeObserver(layout);
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; invalidate(); });
  resize.observe(stage);
  seen.observe(stage);
  document.addEventListener('visibilitychange', invalidate, { signal: events.signal });
  layout();
  return {
    highlight(i, locked) {
      marked = i;
      halos.forEach((h, index) => h.classList.toggle('lit', index === i));
      if (locked) {
        focus = i;
        frameCamera();
      } else invalidate();
    },
    setNight(night) {
      key.intensity = night ? 2.04 : 2.32;
      fill.color.setHex(night ? 0xddeaff : 0xfff8df);
      fill.groundColor.setHex(night ? 0x8e8dc9 : 0xc7c4b9);
      rim.color.setHex(night ? 0xbadfff : 0xffefcc);
      trail.traverse(child => child.material?.color.setHex(night ? 0xffd988 : 0x97531c));
      marker.traverse(child => child.material?.color.setHex(night ? 0xffdb8c : 0xbc6506));
      invalidate();
    },
    setMotion(value) { playing = value; invalidate(); },
    zoomBy: factor => setZoom(zoom * factor),
    rotate,
    reset() { pitch = tilt; spin = 0; setZoom(1); },
    dispose() {
      disposed = true;
      events.abort();
      cancelAnimationFrame(frame);
      seen.disconnect();
      resize.disconnect();
      scene.traverse(child => { child.geometry?.dispose(); child.material?.dispose(); });
      renderer.dispose();
    }
  };
}
