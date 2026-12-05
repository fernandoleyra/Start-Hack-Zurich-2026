// The site: a desaturated shell (placeholder building, or the photogrammetry model
// once loaded), a schematic interior, and the ground around it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { B, SCENE } from './scenario.js';

// Shared uniforms: one saturation knob for everything that belongs to "the world".
export const look = { uSaturation: { value: 0.06 }, uGain: { value: 0.8 }, uTime: { value: 0 }, uRevealAll: { value: 1 }, uDim: { value: 1 } };

// reveal = true: the surface stays dark until a drone has observed it (per-vertex
// attribute aReveal, in demo seconds), then lights up behind a bright scan front.
export function desaturate(mat, reveal = false) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSaturation: look.uSaturation, uGain: look.uGain, uTime: look.uTime, uRevealAll: look.uRevealAll, uDim: look.uDim });
    if (reveal) {
      sh.vertexShader = sh.vertexShader
        .replace('void main() {', 'attribute float aReveal;\nvarying float vReveal;\nvoid main() {\n  vReveal = aReveal;');
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `uniform float uSaturation, uGain, uTime, uRevealAll, uDim;\n${reveal ? 'varying float vReveal;' : ''}\nvoid main() {`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float siteLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor.rgb = mix(vec3(siteLuma), gl_FragColor.rgb, uSaturation) * uGain;
        ${reveal ? `float age = uTime - vReveal;
        float known = max(smoothstep(0.0, 1.0, age), uRevealAll);
        float front = (1.0 - uRevealAll) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.12, 1.5, age));
        gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.1, gl_FragColor.rgb * uDim, known) + vec3(0.22, 0.72, 0.85) * front * 0.55;` : ''}`);
  };
  mat.customProgramCacheKey = () => `site-desat-${reveal}`;
  return mat;
}

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

// ---------- placeholder shell ----------
function facadeTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#b9a58c'; g.fillRect(0, 0, 1024, 512);
  const r = rng(7);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 50},${50 + r() * 40},${0.05 + r() * 0.07})`; g.fillRect(r() * 1024, r() * 512, 4 + r() * 60, 2 + r() * 14); }
  g.fillStyle = '#c4572f'; g.fillRect(0, 0, 1024, 26);        // roof band
  g.fillStyle = '#6f6253'; g.fillRect(0, 488, 1024, 24);      // plinth
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 20; col++) {
      const x = 16 + col * 50.4, y = 56 + row * 148;
      g.fillStyle = row === 1 && col < 6 ? '#e08a3a' : '#3f6f8f'; // lit windows near the fire
      g.fillRect(x, y, 34, 78);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, 34, 5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  return t;
}

function placeholderShell() {
  const g = new THREE.Group();
  const H = B.floors * B.floorH;
  const tex = facadeTexture();
  const wall = desaturate(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  const roof = desaturate(new THREE.MeshStandardMaterial({ color: '#8d8474', roughness: 1 }));
  const mk = (w, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wall);
    m.position.set(x, H / 2, z); m.rotation.y = ry; g.add(m);
  };
  mk(B.hx * 2, 0, B.hz, 0); mk(B.hx * 2, 0, -B.hz, Math.PI);
  mk(B.hz * 2, B.hx, 0, Math.PI / 2); mk(B.hz * 2, -B.hx, 0, -Math.PI / 2);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(B.hx * 2, B.hz * 2), roof);
  top.rotation.x = -Math.PI / 2; top.position.y = H; g.add(top);
  // roof plant, so the roof scan has something to find
  const r = rng(3);
  for (let i = 0; i < 6; i++) {
    const w = 2 + r() * 4, d = 2 + r() * 3, h = 0.8 + r() * 1.4;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), roof);
    box.position.set(-15 + r() * 30, H + h / 2, -8 + r() * 16); g.add(box);
  }
  return g;
}

// ---------- schematic interior ----------
export function interiorRects() {
  const walls = [], floors = [];
  if (SCENE.site.kind !== 'concept') return { walls, floors };
  for (let l = 0; l < B.floors; l++) {
    const y0 = l * B.floorH, y1 = y0 + 3.3;
    floors.push({ y: y0 + 0.03, x0: -B.hx, x1: B.hx, z0: -B.hz, z1: B.hz, l });
    for (const z of [-2.5, 2.5]) walls.push({ x0: -B.hx, z0: z, x1: B.hx, z1: z, y0, y1, l });
    for (const x of [-12, -4, 4, 12]) {
      walls.push({ x0: x, z0: -B.hz, x1: x, z1: -2.5, y0, y1, l });
      walls.push({ x0: x, z0: 2.5, x1: x, z1: B.hz, y0, y1, l });
    }
    // stair cores
    walls.push({ x0: 13, z0: -9.5, x1: 13, z1: -4.5, y0, y1: y0 + B.floorH, l });
    walls.push({ x0: -13, z0: 4.5, x1: -13, z1: 9.5, y0, y1: y0 + B.floorH, l });
  }
  return { walls, floors };
}

function buildInterior() {
  const { walls, floors } = interiorRects();
  const g = new THREE.Group();
  const geo = (arr) => { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); return bg; };
  const wallMat = new THREE.MeshBasicMaterial({ color: '#aeb6bd', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const floorMat = new THREE.MeshBasicMaterial({ color: '#8f979e', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const lineMat = new THREE.LineBasicMaterial({ color: '#c9d0d6', transparent: true, opacity: 0, depthWrite: false });
  const levels = [];
  for (let l = 0; l < B.floors; l++) {
    const wp = [], lp = [], fp = [];
    for (const w of walls.filter((x) => x.l === l)) {
      const a = [w.x0, w.y0, w.z0], b = [w.x1, w.y0, w.z1], c = [w.x1, w.y1, w.z1], d = [w.x0, w.y1, w.z0];
      wp.push(...a, ...b, ...c, ...a, ...c, ...d);
      lp.push(...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a);
    }
    for (const f of floors.filter((x) => x.l === l)) {
      const a = [f.x0, f.y, f.z0], b = [f.x1, f.y, f.z0], c = [f.x1, f.y, f.z1], d = [f.x0, f.y, f.z1];
      fp.push(...a, ...c, ...b, ...a, ...d, ...c);
      lp.push(...a, ...b, ...b, ...c, ...c, ...d, ...d, ...a);
    }
    const lg = new THREE.Group();
    const wm = new THREE.Mesh(geo(wp), wallMat), fm = new THREE.Mesh(geo(fp), floorMat), ln = new THREE.LineSegments(geo(lp), lineMat);
    wm.renderOrder = 2; fm.renderOrder = 2; ln.renderOrder = 3;
    lg.add(fm, wm, ln); g.add(lg); levels.push(lg);
  }
  // k: how much of the interior is known (0..1). cut: highest level shown.
  g.userData.setReveal = (k, cut = B.floors - 1) => {
    wallMat.opacity = 0.06 * k; floorMat.opacity = 0.1 * k; lineMat.opacity = 0.34 * k; g.visible = k > 0.01;
    levels.forEach((lg, l) => { lg.visible = l <= cut; });
  };
  return g;
}

// ---------- ground and context ----------
function buildGround() {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(420, 72), new THREE.MeshStandardMaterial({ color: '#202327', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; g.add(ground);
  const grid = new THREE.GridHelper(400, 100, 0x3a3f45, 0x2a2e33);
  grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.y = 0.01; g.add(grid);
  if (SCENE.site.kind !== 'concept') return g;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(520, 7.5), new THREE.MeshStandardMaterial({ color: '#2d3136', roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.position.set(-60, 0.02, 27); g.add(road);
  const dashGeo = new THREE.PlaneGeometry(2.4, 0.16), dashMat = new THREE.MeshBasicMaterial({ color: '#5b6067' });
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 80);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  for (let i = 0; i < 80; i++) { m.compose(new THREE.Vector3(-310 + i * 6.4, 0.03, 27), q, new THREE.Vector3(1, 1, 1)); dashes.setMatrixAt(i, m); }
  g.add(dashes);
  // neighbouring blocks, kept low-contrast: context only
  const r = rng(11);
  const mat = desaturate(new THREE.MeshStandardMaterial({ color: '#6d665c', roughness: 1 }));
  const blocks = [];
  for (let i = 0; i < 46; i++) {
    const w = 10 + r() * 22, d = 9 + r() * 16, h = 4 + r() * 13;
    const x = -300 + r() * 420, side = r() > 0.5 ? 1 : -1;
    const z = 27 + side * (11 + d / 2 + r() * 34);
    if (x > -175 && x < 80) continue; // keep the view from the road to the site clear
    blocks.push([x, z, w, d, h]);
  }
  for (const [x, z, w, d, h] of [[-62, -22, 26, 18, 9], [62, -6, 18, 28, 7], [-12, -52, 44, 16, 11], [58, -50, 22, 20, 14], ...blocks]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.position.set(x, h / 2, z); g.add(box);
  }
  return g;
}

// ---------- surface sampling (works for any mesh, placeholder or photogrammetry) ----------
export function sampleMeshes(root, count, lift = 0.07, keep = null) {
  root.updateMatrixWorld(true);
  const tris = []; let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index;
    const n = idx ? idx.count : pos.count;
    const step = Math.max(1, Math.floor(n / 3 / 400000)) * 3; // cap work on very dense scans
    for (let i = 0; i + 2 < n; i += step) {
      const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      const area = ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
      if (area < 1e-7) continue;
      total += area;
      tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, total);
    }
  });
  const out = new Float32Array(count * 3);
  if (!tris.length) return out.subarray(0, 0);
  const nT = tris.length / 10, r = rng(101);
  let tries = 0;
  for (let k = 0; k < count; k++) {
    const target = r() * total; let lo = 0, hi = nT - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (tris[m * 10 + 9] < target) lo = m + 1; else hi = m; }
    const o = lo * 10; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    a.set(tris[o], tris[o + 1], tris[o + 2]); b.set(tris[o + 3], tris[o + 4], tris[o + 5]); c.set(tris[o + 6], tris[o + 7], tris[o + 8]);
    ab.subVectors(b, a); ac.subVectors(c, a);
    const nrm = new THREE.Vector3().crossVectors(ab, ac).normalize();
    if (keep && !keep(nrm) && (k--, ++tries < count * 6)) continue;
    out[k * 3] = a.x + ab.x * u + ac.x * v + nrm.x * lift;
    out[k * 3 + 1] = a.y + ab.y * u + ac.y * v + nrm.y * lift;
    out[k * 3 + 2] = a.z + ab.z * u + ac.z * v + nrm.z * lift;
  }
  return out;
}

export function sampleInterior(count) {
  const { walls, floors } = interiorRects();
  const items = []; let total = 0;
  for (const w of walls) { const area = Math.hypot(w.x1 - w.x0, w.z1 - w.z0) * (w.y1 - w.y0); total += area; items.push({ w, total }); }
  for (const f of floors) { const area = (f.x1 - f.x0) * (f.z1 - f.z0) * 0.3; total += area; items.push({ f, total }); }
  if (!items.length) return new Float32Array(0);
  const out = new Float32Array(count * 3), r = rng(55);
  for (let k = 0; k < count; k++) {
    const target = r() * total; const it = items.find((i) => i.total >= target) || items[items.length - 1];
    if (it.w) { const u = r(), w = it.w; out[k * 3] = w.x0 + (w.x1 - w.x0) * u; out[k * 3 + 1] = w.y0 + (w.y1 - w.y0) * r(); out[k * 3 + 2] = w.z0 + (w.z1 - w.z0) * u; }
    else { const f = it.f; out[k * 3] = f.x0 + (f.x1 - f.x0) * r(); out[k * 3 + 1] = f.y + 0.03; out[k * 3 + 2] = f.z0 + (f.z1 - f.z0) * r(); }
  }
  return out;
}

// ---------- site object ----------
export function createSite(scene) {
  const site = { shell: null, shellMats: [], isPlaceholder: true, interior: buildInterior(), ground: buildGround() };
  scene.add(site.ground, site.interior);

  site.setShell = (obj, placeholder) => {
    if (site.shell) {
      scene.remove(site.shell);
      site.shell.traverse((o) => { o.geometry?.dispose(); });
    }
    site.shell = obj; site.isPlaceholder = placeholder; site.shellMats = [];
    obj.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!site.shellMats.includes(m)) { m.transparent = placeholder; site.shellMats.push(m); }
      }
      o.renderOrder = 1;
    });
    scene.add(obj);
  };
  // 1 = solid, lower = see-through so the interior reads.
  site.setShellOpacity = (op) => {
    if (!site.isPlaceholder) return;
    for (const m of site.shellMats) { m.opacity = op; m.depthWrite = op > 0.96; }
  };
  if (SCENE.site.kind === 'concept') site.setShell(placeholderShell(), true);
  else site.setShell(new THREE.Group(), false);
  return site;
}

// ---------- loading a real site model ----------
// Accepts .glb/.gltf, .obj or .ply. Photogrammetry textures already contain their own
// lighting, so every material becomes unlit and goes through the desaturation patch.
export async function loadSiteModel(url, name, opts = {}) {
  const ext = (name || url).split('?')[0].split('.').pop().toLowerCase();
  let obj;
  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(new DRACOLoader().setDecoderPath('./draco/'));
    loader.setMeshoptDecoder(MeshoptDecoder);
    obj = (await loader.loadAsync(url)).scene;
  } else if (ext === 'obj') {
    obj = await new OBJLoader().loadAsync(url);
  } else if (ext === 'ply') {
    const geo = await new PLYLoader().loadAsync(url);
    const hasColor = !!geo.attributes.color;
    if (geo.index) { geo.computeVertexNormals(); obj = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: hasColor })); }
    else obj = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, vertexColors: hasColor, sizeAttenuation: true }));
  } else throw new Error(`Unsupported file type .${ext}. Use .glb, .gltf, .obj or .ply.`);

  obj.traverse((o) => {
    if (!o.material) return;
    const conv = (m) => {
      if (m.isPointsMaterial) return desaturate(m);
      const nm = new THREE.MeshBasicMaterial({ map: m.map || null, color: m.map ? 0xffffff : (m.color || 0xbbbbbb), vertexColors: !!o.geometry.attributes.color, side: opts.dollhouse ? THREE.FrontSide : THREE.DoubleSide });
      if (nm.map) nm.map.anisotropy = 8;
      return desaturate(nm, !!opts.reveal);
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });

  const wrap = new THREE.Group(); wrap.add(obj);
  if (opts.raw) { wrap.updateMatrixWorld(true); wrap.userData.size = new THREE.Box3().setFromObject(wrap).getSize(new THREE.Vector3()); return wrap; }
  // Put the model on the ground, centred on the origin.
  if (opts.zUp) obj.rotation.x = -Math.PI / 2;
  if (opts.rotateY) obj.rotation.y = opts.rotateY;
  wrap.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  const scale = opts.scale ?? (opts.fit ? opts.fit / Math.max(size.x, size.z) : 1);
  obj.scale.multiplyScalar(scale);
  wrap.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(wrap);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= box.min.y;
  if (opts.offset) wrap.position.set(...opts.offset);
  wrap.userData.size = box.getSize(new THREE.Vector3());
  return wrap;
}
