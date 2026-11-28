import * as THREE from '/vendor/three.module.js';
import {
  HEIGHT_ESTIMATE, floorOutline, shellWalls,
  partitions, columns, normalizedToWorld, planToWorld, workDimensions
} from './model-geometry.js';

const session = { height: HEIGHT_ESTIMATE.slab, ceiling: false, view: 'axon' };
const palette = {
  floor: 0x777b73, shell: 0xe8e8dc, partition: 0xb8cdbd,
  dark: 0x26312b, concrete: 0x8b918b, art: 0x304d49,
  active: 0xe5ba64, inactive: 0xd8e4d2
};

function box(parent, w, h, d, x, y, z, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); parent.add(mesh); return mesh;
}

function wall(parent, a, b, height, material, thickness = 0.11) {
  const from = planToWorld(...a), to = planToWorld(...b);
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const mesh = box(parent, length, height, thickness,
    (from.x + to.x) / 2, height / 2, (from.z + to.z) / 2, material);
  mesh.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
  return mesh;
}

function floorPatch(parent, outline, color, y = 0.005) {
  const shape = new THREE.Shape();
  outline.forEach(([px, py], index) => {
    const point = planToWorld(px, py);
    if (index === 0) shape.moveTo(point.x, -point.z);
    else shape.lineTo(point.x, -point.z);
  });
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ color, roughness: 0.94, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; parent.add(mesh);
  return mesh;
}

function labelSprite(number, active = false) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = active ? '#f4cf82' : '#f2f2e9';
  context.beginPath(); context.roundRect(13, 14, 230, 100, 32); context.fill();
  context.strokeStyle = active ? '#73481c' : '#657665'; context.lineWidth = 6; context.stroke();
  context.fillStyle = '#17231b'; context.font = 'bold 68px Arial, sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(String(number), 128, 68);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(0.75, 0.38, 1); sprite.renderOrder = 10; return sprite;
}

function buildBlockout(group, sceneData, selectedWorkId, height, showCeiling) {
  const wallHeight = Math.max(2.15, height - 0.25);
  floorPatch(group, floorOutline, palette.floor, -0.045);
  // This darker zone corresponds to #7's shaded film bay on the supplied drawing.
  floorPatch(group, [[405, 417], [555, 417], [555, 568], [405, 568]], 0x46524c, -0.034);
  floorPatch(group, [[635, 88], [762, 88], [762, 215], [635, 215]], 0x44514a, -0.032);

  const shell = new THREE.MeshStandardMaterial({ color: palette.shell, transparent: true, opacity: 0.54, depthWrite: false, side: THREE.DoubleSide });
  const display = new THREE.MeshStandardMaterial({ color: palette.partition, roughness: 0.83, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: palette.dark, roughness: 0.9, side: THREE.DoubleSide });
  const concrete = new THREE.MeshStandardMaterial({ color: palette.concrete, roughness: 0.96 });
  shellWalls.forEach(([from, to]) => wall(group, from, to, wallHeight, shell, 0.10));
  partitions.forEach(part => wall(group, part.from, part.to, wallHeight,
    part.kind === 'dark' ? dark : display, 0.095));
  columns.forEach(([px, py]) => {
    const point = planToWorld(px, py);
    box(group, 0.42, height, 0.42, point.x, height / 2, point.z, concrete);
  });

  // The opening photograph supports an exposed concrete ceiling and service zone,
  // but does not establish where ducts run on this diagram. Keep them generic.
  for (const [from, to] of [
    [[285, 111], [820, 111]], [[285, 258], [820, 258]]
  ]) wall(group, from, to, 0.035,
    new THREE.MeshStandardMaterial({ color: 0xb3b9b1, metalness: 0.22, roughness: 0.65 }), 0.06)
    .position.y = height - 0.27;

  if (showCeiling) {
    floorPatch(group, floorOutline, 0xc9d0ca, height);
    const ceiling = group.children[group.children.length - 1];
    ceiling.material.transparent = true; ceiling.material.opacity = 0.18;
    ceiling.material.depthWrite = false;
  }

  const artBase = new THREE.MeshStandardMaterial({ color: palette.art, roughness: 0.76, metalness: 0.12 });
  const artActive = new THREE.MeshStandardMaterial({ color: palette.active, roughness: 0.68, metalness: 0.06 });
  for (const item of sceneData.works.filter(work => work.floorId === 'f3')) {
    const pos = normalizedToWorld(item.x, item.y);
    const active = item.id === selectedWorkId;
    let proxy;
    if (item.id === 'w4') {
      const size = workDimensions.w4;
      proxy = box(group, size.width, size.height, size.depth, pos.x, size.height / 2, pos.z, active ? artActive : artBase);
    } else if (item.id === 'w6') {
      // The 3 × 3 m dark enclosure is modelled above; this is only a work marker.
      proxy = box(group, 0.5, 0.15, 0.5, pos.x, 0.075, pos.z, active ? artActive : artBase);
    } else {
      const width = item.id === 'w7' ? 1.45 : 1.15;
      proxy = box(group, width, 1.3, 0.12, pos.x, 0.94, pos.z, active ? artActive : artBase);
    }
    proxy.userData.workId = item.id;
    const marker = labelSprite(item.number, active);
    marker.position.set(pos.x, Math.min(height - 0.16, item.id === 'w4' ? 2.35 : 1.9), pos.z);
    marker.userData.workId = item.id; group.add(marker);
  }

  const person = new THREE.Group();
  const human = new THREE.MeshStandardMaterial({ color: 0x365f60, roughness: 0.87 });
  box(person, 0.38, 0.78, 0.24, 0, 1.0, 0, human);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), human);
  head.position.y = 1.55; person.add(head);
  for (const sign of [-1, 1]) box(person, 0.12, 0.57, 0.14, sign * 0.11, 0.285, 0, human);
  const entry = normalizedToWorld(0.18, 0.76);
  person.position.set(entry.x, 0, entry.z); group.add(person);
}

function clearGroup(group) {
  for (const child of [...group.children]) {
    child.traverse(object => {
      object.geometry?.dispose();
      const materials = object.material ? Array.isArray(object.material) ? object.material : [object.material] : [];
      for (const material of materials) { material.map?.dispose(); material.dispose(); }
    });
    group.remove(child);
  }
}

export function mountThirdFloorModel(root, sceneData, selectedWorkId) {
  root.innerHTML = `<div class="model-toolbar"><div><strong>3/F spatial blockout</strong><span>Based on supplied layout · approximate, not surveyed</span></div><div class="model-controls"><button type="button" data-camera="axon" class="selected">Axonometric</button><button type="button" data-camera="eye">Visitor eye*</button><button type="button" data-camera="top">Top</button><label class="model-ceiling"><input type="checkbox" data-ceiling> Ceiling</label><a href="/curator/route-study/assets/3f-blockout.obj" download="hart-haus-3f-blockout.obj">Download baseline OBJ ↓</a></div></div><div class="model-viewport"><canvas aria-label="Interactive provisional 3D model of the third-floor exhibition"></canvas><div class="model-overlay">Drag to rotate · scroll to zoom<br>Numbers are work proxies, not reconstructed artworks</div></div><div class="model-scale"><label>Estimated ceiling <output data-height-output>2.7 m</output><input type="range" min="2.4" max="3.4" step="0.1" value="2.7" data-height></label><span>Estimated services clearance: <b data-clearance>2.4 m</b> · person: 1.7 m</span></div><div class="model-source">Scale inferred from the drawing's 3 × 3 m #6 enclosure. Height inferred from <a href="/curator/route-study/assets/3f-opening-photo.png" target="_blank" rel="noopener">your opening photo ↗</a>. Building plan and work layout are not registered. *Visitor-eye starting point and openings are assumptions. Baseline OBJ is geometry only and does not include later web edits.</div>`;
  const canvas = root.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x17221b);
  scene.add(new THREE.HemisphereLight(0xf6fff3, 0x455347, 2.2));
  const sun = new THREE.DirectionalLight(0xffefcf, 2.2); sun.position.set(-5, 12, 9); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd2e4e6, 0.7); fill.position.set(13, 8, 0); scene.add(fill);
  const model = new THREE.Group(); scene.add(model);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 130);
  const target = new THREE.Vector3(4.1, 0.6, 5.2);
  const orbit = { theta: 0.5, phi: 0.86, distance: 27 };
  let pointer = null, disposed = false;

  function draw() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width)), height = Math.max(1, Math.floor(rect.height));
    if (canvas.width !== Math.round(width * renderer.getPixelRatio()) || canvas.height !== Math.round(height * renderer.getPixelRatio())) renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    camera.lookAt(target); renderer.render(scene, camera);
  }
  function placeOrbit() {
    const { theta, phi, distance } = orbit;
    camera.up.set(0, 1, 0);
    camera.position.set(target.x + distance * Math.sin(phi) * Math.sin(theta),
      target.y + distance * Math.cos(phi),
      target.z + distance * Math.sin(phi) * Math.cos(theta));
    draw();
  }
  function setCamera(view) {
    session.view = view;
    root.querySelectorAll('[data-camera]').forEach(button => button.classList.toggle('selected', button.dataset.camera === view));
    if (view === 'eye') {
      const entry = normalizedToWorld(0.18, 0.76);
      const selected = sceneData.works.find(work => work.id === selectedWorkId && work.floorId === 'f3');
      const focus = selected ? normalizedToWorld(selected.x, selected.y) : planToWorld(520, 190);
      camera.up.set(0, 1, 0); camera.position.set(entry.x, 1.6, entry.z);
      target.set(focus.x, 1.35, focus.z); draw();
    } else if (view === 'top') {
      target.set(4.1, 0, 5.2); camera.up.set(0, 0, -1);
      camera.position.set(4.1, 27, 5.2); draw();
    } else {
      target.set(4.1, 0.6, 5.2); orbit.theta = 0.5; orbit.phi = 0.86; orbit.distance = 27; placeOrbit();
    }
  }
  function rebuild() {
    clearGroup(model);
    buildBlockout(model, sceneData, selectedWorkId, session.height, session.ceiling);
    root.querySelector('[data-height]').value = String(session.height);
    root.querySelector('[data-height-output]').textContent = `${session.height.toFixed(1)} m`;
    root.querySelector('[data-clearance]').textContent = `${Math.max(2.1, session.height - 0.3).toFixed(1)} m`;
    root.querySelector('[data-ceiling]').checked = session.ceiling;
    setCamera(session.view);
  }
  function pointerDown(event) { pointer = { x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId); }
  function pointerMove(event) {
    if (!pointer) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    pointer = { x: event.clientX, y: event.clientY };
    orbit.theta -= dx * 0.009; orbit.phi = THREE.MathUtils.clamp(orbit.phi + dy * 0.009, 0.18, Math.PI / 2.05);
    if (session.view !== 'axon') { session.view = 'axon'; root.querySelectorAll('[data-camera]').forEach(button => button.classList.toggle('selected', button.dataset.camera === 'axon')); }
    placeOrbit();
  }
  function pointerUp() { pointer = null; }
  function wheel(event) { event.preventDefault(); orbit.distance = THREE.MathUtils.clamp(orbit.distance * (event.deltaY > 0 ? 1.1 : 0.9), 8, 55); placeOrbit(); }
  function click(event) {
    const button = event.target.closest('[data-camera]');
    if (button) { setCamera(button.dataset.camera); return; }
    if (event.target.matches('[data-ceiling]')) { session.ceiling = event.target.checked; rebuild(); }
  }
  function input(event) {
    if (!event.target.matches('[data-height]')) return;
    session.height = Number(event.target.value); rebuild();
  }
  root.addEventListener('click', click); root.addEventListener('input', input);
  canvas.addEventListener('pointerdown', pointerDown); canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', pointerUp);
  canvas.addEventListener('wheel', wheel, { passive: false });
  const resize = new ResizeObserver(draw); resize.observe(canvas);
  rebuild();
  return {
    dispose() {
      disposed = true; resize.disconnect(); root.removeEventListener('click', click); root.removeEventListener('input', input);
      canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('wheel', wheel); clearGroup(model); renderer.dispose();
    }
  };
}
