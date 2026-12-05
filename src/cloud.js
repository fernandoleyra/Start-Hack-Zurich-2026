// The shared map: one point cloud that every drone writes into.
// Each point stores when it was first observed and by which drone, so the
// whole map can be scrubbed on the timeline without re-simulating.
import * as THREE from 'three';
import { B, SCENE, DRONES, DRONE_COLORS, LOCAL_MAP_OFFSETS, TOTAL, T, HAZARDS, COLLAPSE_BOX, INT_BAND, posAt } from './scenario.js';

const VERT = /* glsl */`
  attribute float aReveal;
  attribute float aDrone;
  attribute float aKind;
  attribute float aZone;
  attribute float aHeat;
  uniform float uTime, uDrift, uSize, uScale, uCollapseT, uRescanT, uShellFade, uCutY, uHeatT, uT0, uBeam, uKeep, uFloorH, uMerge;
  uniform vec3 uOffsets[6];
  uniform vec3 uColors[6];
  uniform vec3 uShared;
  varying vec3 vColor;
  varying float vAlpha;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 p = position;
    int d = int(aDrone + 0.5);
    // without a shared frame every drone's error keeps growing while it flies
    p += uOffsets[d] * uDrift * clamp((aReveal - uT0) / 22.0, 0.25, 1.5);
    float age = uTime - aReveal;
    float seen = step(0.0, age);
    // with colour-coded drones a fresh point arrives in its drone's colour, then joins the shared map
    float flash = exp(-max(age, 0.0) * mix(1.1, 0.4, uBeam));
    vec3 base = mix(uShared, uColors[d], uDrift);
    // keepColors: every point stays in the colour of the drone that measured it
    base = mix(base, uColors[d], uKeep);
    base = mix(base, vec3(0.86, 0.9, 0.92), (1.0 - aKind) * 0.45 * (1.0 - uDrift));
    base = mix(base, vec3(1.0, 0.42, 0.2), aHeat * step(uHeatT, uTime) * (1.0 - uDrift));
    vColor = mix(base, mix(vec3(1.0), uColors[d], uBeam), flash * mix(0.75, 0.95, uBeam));
    vAlpha = seen * (0.3 + 0.6 * flash + 0.35 * aKind) * mix(1.0, 1.0 - 0.8 * uShellFade, 1.0 - aKind);
    vAlpha *= mix(1.0, 0.4, step(mod(position.y, uFloorH), 0.1) * uKeep); // floors quieter than walls
    if (aZone > 1.5) {
      // ghost: the corridor as it was first scanned, shown while the re-scan disagrees
      vColor = vec3(0.92, 0.96, 1.0);
      vAlpha = seen * 0.4 * step(uRescanT, uTime) * step(uTime, uCollapseT);
    } else if (aZone > 0.5 && uTime > uRescanT && uTime <= uCollapseT) {
      float k = clamp((uTime - uRescanT) / 1.5, 0.0, 1.0);
      p.y -= k * (0.3 + 0.55 * hash(position.xz));
      vColor = mix(vColor, vec3(1.0, 0.2, 0.28), k);
      vAlpha = seen * 0.95;
    }
    if (aZone > 0.5 && aZone < 1.5 && uTime > uCollapseT) {
      float k = clamp((uTime - uCollapseT) / 1.2, 0.0, 1.0);
      p.y -= k * k * (0.4 + 2.6 * hash(position.xz));
      p.xz += k * (vec2(hash(position.zy), hash(position.yx)) - 0.5) * 1.6;
      float known = step(uRescanT, uTime);
      vColor = mix(vColor, vec3(1.0, 0.2, 0.28), known);
      vAlpha = seen * mix(0.35, 0.95, known);
    }
    vAlpha *= mix(1.0, 0.0, step(uCutY, position.y) * uShellFade);
    // merged: the scans become the clay model; only what moved keeps its points
    vAlpha *= mix(1.0 - uMerge, 1.0, step(0.5, aZone));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // points right in front of a first-person camera fade out and stay small
    vAlpha *= smoothstep(1.5, 6.0, -mv.z);
    gl_PointSize = clamp(uSize * (0.75 + 0.25 * aKind) * (1.0 + flash * 1.8) * uScale / -mv.z, 1.3, 9.0);
  }`;
const FRAG = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = dot(c, c);
    if (r > 0.25 || vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.25, 0.1, r));
    #include <colorspace_fragment>
  }`;

// Replay every drone's flight and stamp each point with the time it is first
// observed and by which drone. kind: 0 = outside surface, 1 = interior.
export function stamp(pos, kind) {
  const n = pos.length / 3;
  const reveal = new Float32Array(n).fill(1e9), drone = new Float32Array(n);
  const CELL = 4, cells = new Map();
  for (let i = 0; i < n; i++) {
    const k = ((Math.floor(pos[i * 3] / CELL) + 512) * 1024 + (Math.floor(pos[i * 3 + 1] / CELL) + 512)) * 1024 + (Math.floor(pos[i * 3 + 2] / CELL) + 512);
    let arr = cells.get(k); if (!arr) cells.set(k, (arr = [])); arr.push(i);
  }
  const p = [0, 0, 0];
  for (let t = 10; t <= TOTAL; t += 0.2) {
    DRONES.forEach((d, di) => {
      for (const [t0, t1, R, mode] of d.scans) {
        if (t < t0 || t > t1) continue;
        posAt(d.keys, t, p);
        const want = mode === 'int' ? 1 : 0, R2 = R * R, span = Math.ceil(R / CELL);
        const cx = Math.floor(p[0] / CELL), cy = Math.floor(p[1] / CELL), cz = Math.floor(p[2] / CELL);
        for (let ix = -span; ix <= span; ix++) for (let iy = -span; iy <= span; iy++) for (let iz = -span; iz <= span; iz++) {
          const arr = cells.get(((cx + ix + 512) * 1024 + (cy + iy + 512)) * 1024 + (cz + iz + 512));
          if (!arr) continue;
          for (let j = arr.length - 1; j >= 0; j--) {
            const i = arr[j];
            if (kind[i] !== want) continue;
            const dx = pos[i * 3] - p[0], dy = pos[i * 3 + 1] - p[1], dz = pos[i * 3 + 2] - p[2];
            if (want && Math.abs(dy) > INT_BAND) continue;
            const d2 = dx * dx + (INT_BAND > 50 ? dy * dy * 0.3 : dy * dy) + dz * dz;
            if (d2 > R2) continue;
            // points further from the drone are stamped a moment later: reads as a sweep
            reveal[i] = t + Math.sqrt(d2) * 0.05; drone[i] = di;
            arr[j] = arr[arr.length - 1]; arr.pop();
          }
        }
      }
    });
  }
  return { reveal, drone };
}

// shellPts / interiorPts: Float32Array xyz.
export function buildCloud(shellPts, interiorPts) {
  const [gx0, gx1, gz0, gz1, gy0, gy1] = COLLAPSE_BOX;
  // When the re-scan comes before the collapse, keep a ghost copy of the first scan there.
  const ghosts = [];
  if (T.rescan < T.collapse) for (let i = 0; i < interiorPts.length; i += 3) {
    const x = interiorPts[i], y = interiorPts[i + 1], z = interiorPts[i + 2];
    if (x > gx0 && x < gx1 && z > gz0 && z < gz1 && y > gy0 && y < gy1) ghosts.push(x, y, z);
  }
  const nS = shellPts.length / 3, nI = interiorPts.length / 3, nG = ghosts.length / 3, n = nS + nI + nG;
  const pos = new Float32Array(n * 3); pos.set(shellPts); pos.set(interiorPts, nS * 3); pos.set(ghosts, (nS + nI) * 3);
  const kind = new Float32Array(n), zone = new Float32Array(n), heat = new Float32Array(n);
  const [cx0, cx1, cz0, cz1, cy0, cy1] = COLLAPSE_BOX;
  const fire = HAZARDS.find((h) => h.kind === 'heat');
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (i >= nS) { kind[i] = 1; if (i >= nS + nI) zone[i] = 2; else if (x > cx0 && x < cx1 && z > cz0 && z < cz1 && y > cy0 && y < cy1) zone[i] = 1; }
    if (fire) {
      const [x0, x1, z0, z1] = fire.box, y0 = fire.level * B.floorH;
      const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1), Math.max(y0 - y, 0, y - y0 - 3.5));
      heat[i] = Math.max(0, 1 - d / 3.5);
    }
  }
  const { reveal, drone } = stamp(pos, kind);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aReveal', new THREE.BufferAttribute(reveal, 1));
  geo.setAttribute('aDrone', new THREE.BufferAttribute(drone, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  geo.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
  geo.setAttribute('aHeat', new THREE.BufferAttribute(heat, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 500);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uDrift: { value: 0 }, uSize: { value: 0.105 }, uShellFade: { value: 0 }, uCutY: { value: 99 }, uHeatT: { value: T.heatSeen }, uBeam: { value: SCENE.beams ? 1 : 0 }, uMerge: { value: 0 }, uKeep: { value: SCENE.keepColors ? 1 : 0 }, uFloorH: { value: B.floorH }, uT0: { value: Math.min(...DRONES.flatMap((d) => d.scans.map((s) => s[0]))) }, uScale: { value: 800 },
      uCollapseT: { value: T.collapse }, uRescanT: { value: T.rescan },
      uOffsets: { value: LOCAL_MAP_OFFSETS.map((o) => new THREE.Vector3(...o)) },
      uColors: { value: DRONE_COLORS.map((c) => new THREE.Color(c)) },
      uShared: { value: new THREE.Color('#62d6ea') },
    },
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = 4; points.frustumCulled = false;

  const sorted = Float32Array.from(reveal).sort();
  let seenTotal = 0; for (let i = 0; i < n; i++) if (reveal[i] < 1e8) seenTotal++;
  const countAt = (t) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= t) lo = m + 1; else hi = m; } return lo; };
  // how much each drone has written into the map by time t
  const byDrone = DRONES.map((_, di) => { const a = []; for (let i = 0; i < n; i++) if (drone[i] === di && reveal[i] < 1e8) a.push(reveal[i]); return Float32Array.from(a).sort(); });
  const count = (arr, t) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= t) lo = m + 1; else hi = m; } return lo; };
  const countByDrone = (t) => byDrone.map((a) => count(a, t));
  return { points, mat, total: n, seenTotal, countAt, countByDrone, dispose: () => { geo.dispose(); mat.dispose(); } };
}
