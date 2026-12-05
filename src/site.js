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

// ---------- mall shell: glazed front, open garage, skylight, east wing down ----------
function mallTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#8f8a80'; g.fillRect(0, 0, 1024, 512);
  const r = rng(9);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(40,40,44,${0.04 + r() * 0.07})`; g.fillRect(r() * 1024, r() * 512, 6 + r() * 70, 2 + r() * 12); }
  g.fillStyle = '#5f5a52'; g.fillRect(0, 0, 1024, 22);
  for (let col = 0; col < 13; col++) {
    const x = 10 + col * 78;
    g.fillStyle = col > 7 && col < 11 ? '#d9772e' : '#35566b'; g.fillRect(x, 40, 62, 120);   // level 2 glazing
    g.fillStyle = col > 6 && col < 12 ? '#f08a34' : '#3d647c'; g.fillRect(x, 200, 62, 124);  // level 1 glazing, fire behind
    g.fillStyle = '#15171a'; g.fillRect(x - 4, 366, 70, 120);                               // open garage bays
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function mallShell() {
  const g = new THREE.Group();
  const H = B.floors * B.floorH, X1 = 18; // the building stands from -hx to X1; beyond that it has fallen
  const tex = mallTexture();
  const wall = desaturate(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  const roof = desaturate(new THREE.MeshStandardMaterial({ color: '#77726a', roughness: 1, side: THREE.DoubleSide }));
  const plane = (w, h, x, y, z, ry, mat = wall, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); g.add(m); return m; };
  const W = X1 + B.hx, cx = (X1 - B.hx) / 2;
  plane(W, H, cx, H / 2, B.hz, 0); plane(W, H, cx, H / 2, -B.hz, Math.PI);
  plane(B.hz * 2, H, -B.hx, H / 2, 0, -Math.PI / 2);
  // roof in four strips around the skylight over the atrium (x 0..8, z -3..3)
  const top = (x0, x1, z0, z1) => plane(x1 - x0, z1 - z0, (x0 + x1) / 2, H, (z0 + z1) / 2, 0, roof, -Math.PI / 2);
  top(-B.hx, 0, -B.hz, B.hz); top(8, X1, -B.hz, B.hz); top(0, 8, -B.hz, -3); top(0, 8, 3, B.hz);
  // the fallen east wing: slabs and rubble
  const r = rng(21);
  for (let i = 0; i < 46; i++) {
    const w = 1.5 + r() * 6, d = 1.5 + r() * 5, h = 0.3 + r() * 1.2;
    const x = X1 + r() * 9, z = -B.hz + r() * B.hz * 2, y = r() * r() * (H * 0.75) * Math.max(0, 1 - (x - X1) / 9);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), roof);
    box.position.set(x, h / 2 + y, z); box.rotation.set((r() - 0.5) * 1.1, r() * 3, (r() - 0.5) * 1.1); g.add(box);
  }
  return g;
}

// ---------- schematic interior ----------
export function interiorRects() {
  const walls = [], floors = [];
  if (SCENE.site.kind === 'swarm') {
    // Three levels. Garage on level 0 (columns, two stair cores); on levels 1 and 2 rooms north
    // and south, a corridor along each, and the middle band: lobby, atrium, collapsed bay, east rooms.
    const X = B.hx, Z = B.hz;
    for (let l = 0; l < B.floors; l++) {
      const y0 = l * B.floorH, y1 = y0 + 3.4;
      // a wall from (x0,z0) to (x1,z1), axis aligned, with openings [centre, width]
      const seg = (x0, z0, x1, z1, gaps = []) => {
        const alongX = z0 === z1, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1;
        let cur = a0;
        for (const [c, w] of [...gaps].sort((p, q) => p[0] - q[0])) {
          if (c - w / 2 > cur) walls.push(alongX ? { x0: cur, z0, x1: c - w / 2, z1, y0, y1, l } : { x0, z0: cur, x1, z1: c - w / 2, y0, y1, l });
          cur = c + w / 2;
        }
        if (a1 > cur) walls.push(alongX ? { x0: cur, z0, x1: a1, z1, y0, y1, l } : { x0, z0: cur, x1, z1: a1, y0, y1, l });
      };
      // outer walls with the openings the drones use
      seg(-X, -Z, X, -Z, l === 1 ? [[-6, 3]] : []);
      seg(-X, Z, X, Z, l === 2 ? [[-12, 3]] : []);
      seg(-X, -Z, -X, Z, l === 0 ? [[0, 3.2]] : []);
      seg(X, -Z, X, Z, l === 0 || l === 2 ? [[-5, 3.2]] : []);
      // stair cores: west by the lobby, east at the end of the north corridor
      seg(-26, 1.6, -20, 1.6); seg(-26, -1.6, -20, -1.6, [[-23, 1.6]]);
      seg(21, -8, 27, -8); seg(21, -8, 21, -3.6, [[-5, 1.6]]);
      if (l === 0) {
        for (const x of [-16, -8, 0, 8, 16]) for (const z of [-6, 6]) { seg(x - 0.5, z, x + 0.5, z); seg(x, z - 0.5, x, z + 0.5); }
      } else {
        seg(-X, -6.5, X, -6.5, [[-23, 1.8], [-13, 1.8], [-3, 1.8], [7, 1.8], [16, 1.8], [24, 1.8]]);
        for (const x of [-18, -8, 2, 12, 20]) seg(x, -Z, x, -6.5);
        seg(-X, 6.5, X, 6.5, [[-24, 1.8], [-16, 1.8], [-8, 1.8], [0, 1.8], [8, 1.8], [16, 1.8], [24, 1.8]]);
        for (const x of [-20, -12, -4, 4, 12, 20]) seg(x, 6.5, x, Z);
        seg(-18, -3.5, X, -3.5, [[-10, 2], [24, 2]]);
        seg(-18, 3.5, X, 3.5, [[-10, 2], [21, 2]]);
        for (const x of [-18, 0, 8, 17]) seg(x, -3.5, x, 3.5, x === -18 ? [[0, 2]] : []);
      }
      floors.push({ y: y0 + 0.03, x0: -X, x1: X, z0: -Z, z1: Z, l });
    }
    return { walls, floors };
  }
  if (SCENE.site.kind === 'mall') {
    // Level 0 is the parking garage; levels 1 and 2 are shops along a central concourse.
    for (let l = 0; l < B.floors; l++) {
      const y0 = l * B.floorH, y1 = y0 + 3.4;
      floors.push({ y: y0 + 0.03, x0: -B.hx, x1: 18, z0: -B.hz, z1: B.hz, l });
      if (l === 0) {
        for (const x of [-16, -8, 0, 8, 16]) for (const z of [-8, 8]) walls.push({ x0: x - 0.4, z0: z, x1: x + 0.4, z1: z, y0, y1, l });
      } else {
        for (const z of [-3, 3]) { walls.push({ x0: -B.hx + 8, z0: z, x1: 0, z1: z, y0, y1, l }); walls.push({ x0: 8, z0: z, x1: 18, z1: z, y0, y1, l }); }
        for (const x of [-16, -8, 0, 8, 16]) { walls.push({ x0: x, z0: -B.hz, x1: x, z1: -3, y0, y1, l }); walls.push({ x0: x, z0: 3, x1: x, z1: B.hz, y0, y1, l }); }
      }
      walls.push({ x0: -B.hx, z0: 7, x1: -20, z1: 7, y0, y1: y0 + B.floorH, l }); // west stair core
      walls.push({ x0: -20, z0: 2, x1: -20, z1: 7, y0, y1: y0 + B.floorH, l });
    }
    return { walls, floors };
  }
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
  if (SCENE.site.kind === 'scan' || SCENE.site.kind === 'swarm') return g;
  if (SCENE.site.hub) {
    // the drone hub on a rooftop down the road
    const [hx, hh, hz] = SCENE.site.hub;
    const m = desaturate(new THREE.MeshStandardMaterial({ color: '#6d665c', roughness: 1 }));
    const blk = new THREE.Mesh(new THREE.BoxGeometry(22, hh, 18), m); blk.position.set(hx, hh / 2, hz); g.add(blk);
    const pad = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.6, 48), new THREE.MeshBasicMaterial({ color: '#62d6ea', side: THREE.DoubleSide }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(hx, hh + 0.05, hz); g.add(pad);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#62d6ea', side: THREE.DoubleSide }));
    dot.rotation.x = -Math.PI / 2; dot.position.set(hx, hh + 0.05, hz); g.add(dot);
  }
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
    if (x > (SCENE.site.hub ? -270 : -175) && x < 80) continue; // keep the view from the road to the site clear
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
  else if (SCENE.site.kind === 'mall') site.setShell(mallShell(), true);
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
