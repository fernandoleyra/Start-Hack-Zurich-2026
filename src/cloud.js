// The shared map: one point cloud that every drone writes into.
// Each point stores when it was first observed and by which drone, so the
// whole map can be scrubbed on the timeline without re-simulating.
import * as THREE from 'three';
import { DRONES, DRONE_COLORS, LOCAL_MAP_OFFSETS, TOTAL, T, posAt } from './scenario.js';

const VERT = /* glsl */`
  attribute float aReveal;
  attribute float aDrone;
  attribute float aKind;
  attribute float aZone;
  uniform float uTime, uDrift, uSize, uScale, uCollapseT, uRescanT, uShellFade, uCutY;
  uniform vec3 uOffsets[6];
  uniform vec3 uColors[6];
  uniform vec3 uShared;
  varying vec3 vColor;
  varying float vAlpha;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 p = position;
    int d = int(aDrone + 0.5);
    p += uOffsets[d] * uDrift;
    float age = uTime - aReveal;
    float seen = step(0.0, age);
    float flash = exp(-max(age, 0.0) * 1.1);
    vec3 base = mix(uShared, uColors[d], uDrift);
    base = mix(base, vec3(0.86, 0.9, 0.92), (1.0 - aKind) * 0.45 * (1.0 - uDrift));
    vColor = mix(base, vec3(1.0), flash * 0.75);
    vAlpha = seen * (0.3 + 0.6 * flash + 0.35 * aKind) * mix(1.0, 1.0 - 0.8 * uShellFade, 1.0 - aKind);
    if (aZone > 0.5 && uTime > uCollapseT) {
      float k = clamp((uTime - uCollapseT) / 1.2, 0.0, 1.0);
      p.y -= k * k * (0.4 + 2.6 * hash(position.xz));
      p.xz += k * (vec2(hash(position.zy), hash(position.yx)) - 0.5) * 1.6;
      float known = step(uRescanT, uTime);
      vColor = mix(vColor, vec3(1.0, 0.2, 0.28), known);
      vAlpha = seen * mix(0.35, 0.95, known);
    }
    vAlpha *= mix(1.0, 0.0, step(uCutY, position.y) * uShellFade);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.3, uSize * (0.75 + 0.25 * aKind) * (1.0 + flash * 1.8) * uScale / -mv.z);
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

// shellPts / interiorPts: Float32Array xyz.
export function buildCloud(shellPts, interiorPts) {
  const nS = shellPts.length / 3, nI = interiorPts.length / 3, n = nS + nI;
  const pos = new Float32Array(n * 3); pos.set(shellPts); pos.set(interiorPts, nS * 3);
  const reveal = new Float32Array(n).fill(1e9), drone = new Float32Array(n), kind = new Float32Array(n), zone = new Float32Array(n);
  for (let i = nS; i < n; i++) {
    kind[i] = 1;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (x > 1 && x < 7 && Math.abs(z) < 2.6 && y > 4 && y < 8.2) zone[i] = 1;
  }

  // Spatial hash, then replay every drone's flight and stamp the points it passes.
  const CELL = 4, cells = new Map();
  const ck = (x, y, z) => ((Math.floor(x / CELL) + 512) * 1024 + (Math.floor(y / CELL) + 512)) * 1024 + (Math.floor(z / CELL) + 512);
  for (let i = 0; i < n; i++) {
    const k = ck(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    let arr = cells.get(k); if (!arr) cells.set(k, (arr = [])); arr.push(i);
  }
  const p = [0, 0, 0];
  for (let t = 20; t <= TOTAL; t += 0.2) {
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
            if (want && Math.abs(dy) > 2.7) continue;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > R2) continue;
            // points further from the drone are stamped a moment later: reads as a sweep
            reveal[i] = t + Math.sqrt(d2) * 0.03; drone[i] = di;
            arr[j] = arr[arr.length - 1]; arr.pop();
          }
        }
      }
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aReveal', new THREE.BufferAttribute(reveal, 1));
  geo.setAttribute('aDrone', new THREE.BufferAttribute(drone, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  geo.setAttribute('aZone', new THREE.BufferAttribute(zone, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 500);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uDrift: { value: 0 }, uSize: { value: 0.105 }, uShellFade: { value: 0 }, uCutY: { value: 99 }, uScale: { value: 800 },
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
  return { points, mat, total: n, seenTotal, countAt, dispose: () => { geo.dispose(); mat.dispose(); } };
}
