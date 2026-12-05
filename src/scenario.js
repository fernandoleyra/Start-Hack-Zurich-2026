// Scenario: everything that happens, as data. All times are demo seconds.
// The whole mission is deterministic so the timeline can be scrubbed freely.
// Re-author the numbers in this file when the real site model replaces the placeholder.

export const PRODUCT = 'LOTSE';

// Building envelope used by the schematic interior and the positioning model.
// x = east, z = south, y = up. Metres.
export const B = { hx: 20, hz: 12, floorH: 4, floors: 3 };
export const TOTAL = 152;

export const PHASES = [
  {
    id: 'alarm', t0: 0, t1: 8, clock: [0, 20], title: 'Alarm',
    body: 'Automatic alarm at a chemical storage building. Fire on level 1. The crew has an address and nothing else.',
    pos: 'No position data yet. This is all a crew knows today, until they are standing in front of the building.',
    cam: { p: [58, 34, 62], t: [0, 5, 0] }, xray: 0,
  },
  {
    id: 'launch', t0: 8, t1: 20, clock: [20, 160], title: 'Swarm launch', short: 'Launch',
    body: 'Six drones leave the station with the alarm. They fly straight and arrive about four minutes before the engine.',
    pos: 'RTK GNSS puts every drone and the engine in one coordinate frame from the first second.',
    cam: { p: [56, 46, 92], t: [-34, 9, 6] }, xray: 0,
  },
  {
    id: 'exterior', t0: 20, t1: 40, clock: [160, 240], title: 'Exterior scan',
    body: 'The swarm circles the building. Each drone writes what it sees straight into one shared map: geometry, heat, openings.',
    pos: 'Every measurement carries a trusted position, so there are no local maps to merge afterwards.',
    cam: { p: [50, 30, 60], t: [0, 5, 0], orbit: 0.5 }, xray: 0,
  },
  {
    id: 'interior', t0: 40, t1: 64, clock: [240, 330], title: 'Interior scan',
    body: 'Drones enter on three levels. They find gas on level 2, a person on level 2 and a clear north stairwell.',
    pos: 'GNSS drops at the door. Inertial, barometer, vision and UWB ranging carry the same frame inside.',
    cam: { p: [42, 44, 50], t: [0, 5, 0] }, xray: 1,
  },
  {
    id: 'briefing', t0: 64, t1: 74, clock: [330, 370], title: 'Briefing en route', short: 'Briefing',
    body: 'Still on the road, the crew reads the building on tablet and watch: entrance B, gas on level 2, north stairwell clear.',
    pos: 'The engine is in the same frame as the map, so the briefing already knows which side it will arrive on.',
    cam: { follow: 'E1', off: [-40, 19, 32], look: [34, 2, -14] }, xray: 1,
  },
  {
    id: 'anchors', t0: 74, t1: 84, clock: [370, 410], title: 'Drones become anchors', short: 'Anchors',
    body: 'Scan done. Drones park at the door and on each stair landing. They are now the positioning infrastructure.',
    pos: 'Nothing was installed in the building. Each parked drone is a UWB anchor at a known position.',
    cam: { p: [50, 27, -38], t: [11, 5, -3] }, xray: 1,
  },
  {
    id: 'entry', t0: 84, t1: 108, clock: [410, 630], title: 'Crews go in', short: 'Entry',
    body: 'Firefighters cross the door without losing their position. Their gas and heat sensors keep writing to the map.',
    pos: 'Handover at the door: GNSS fades out, UWB ranging to the anchors and inertial tracking take over.',
    cam: { p: [46, 36, 68], t: [5, 4, 1] }, xray: 1,
  },
  {
    id: 'mayday', t0: 108, t1: 138, clock: [630, 780], title: 'Mayday',
    body: 'A ceiling fails behind firefighter 3. A patrol drone re-scans the corridor, the map marks it changed, and the watch shows the safest way out.',
    pos: 'The route is only trustworthy because both the firefighter and the damage are located in the same frame.',
    cam: { p: [8, 58, -60], t: [1, 2, 1] }, xray: 1, cut: 1,
  },
  {
    id: 'replay', t0: 138, t1: 152, clock: [780, 780], title: 'Replay',
    body: 'Every position and every map change sits on one timeline. Drag it to replay any moment for the debrief.',
    pos: 'A complete position record of the mission, for training, investigation and insurers.',
    cam: { p: [58, 40, 64], t: [0, 5, 0], orbit: 0.6 }, xray: 1,
  },
];

// Scripted moments. Hazards and briefing lines appear when the map learns them.
export const T = {
  launch: 8,
  heatSeen: 24,      // D5 thermal sees the fire through the facade
  stairSmoke: 47,    // D1 finds smoke in the south stairwell
  gasSeen: 50.8,     // D3 gas sensor, level 2
  personSeen: 55.2,  // D3 thermal, level 2
  stairClear: 64,    // north stairwell scanned on all levels
  doorAnchor: 40,
  anchors: 76,
  engineArrives: 80,
  crewInside: 89.5,
  gasConfirmed: 109, // F1 wearable confirms the gas reading
  collapse: 110,
  rescan: 113,       // D6 passes the corridor again and sees the change
  mayday: 114,
  f3Out: 136.5,
};
export const ENGINE_ARRIVAL_CLOCK = 400; // mission seconds

export const DRONE_COLORS = ['#58d5e8', '#f0a44b', '#b48cf2', '#7fd97a', '#f27a9b', '#e6dc6a'];

// ---------- path helpers ----------
const lerp = (a, b, k) => a + (b - a) * k;

export function posAt(keys, t, out = [0, 0, 0]) {
  if (t <= keys[0][0]) { out[0] = keys[0][1]; out[1] = keys[0][2]; out[2] = keys[0][3]; return out; }
  const last = keys[keys.length - 1];
  if (t >= last[0]) { out[0] = last[1]; out[1] = last[2]; out[2] = last[3]; return out; }
  let lo = 0, hi = keys.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (keys[m][0] <= t) lo = m; else hi = m; }
  const a = keys[lo], b = keys[hi];
  const k = (t - a[0]) / (b[0] - a[0] || 1);
  out[0] = lerp(a[1], b[1], k); out[1] = lerp(a[2], b[2], k); out[2] = lerp(a[3], b[3], k);
  return out;
}

function orbit(t0, t1, y, a0, a1, rx, rz, n = 48) {
  const keys = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, a = lerp(a0, a1, k);
    keys.push([lerp(t0, t1, k), rx * Math.cos(a), y, rz * Math.sin(a)]);
  }
  return keys;
}

// Sequence of [x, z] points on one level, evenly spaced in time.
function run(t0, dt, y, pts) {
  return pts.map((p, i) => [t0 + dt * i, p[0], y, p[1]]);
}

const PI = Math.PI;
const station = (i) => [T.launch, -196 + i * 4, 30 + i * 2, 52 - i * 7];

// ---------- drones ----------
const d1 = [
  station(0),
  ...orbit(20, 40, 2.6, PI, 3 * PI, 28, 20),
  [42, -20, 2.2, 0],
  ...run(44.2, 2.2, 2.2, [[-16, 0], [-12, -7], [-8, 0], [-4, 7], [0, 0], [4, -7], [8, 0], [12, 7], [16, 0]]),
  [64, 16.6, 2.7, -6.4],
];
const d2 = [
  station(1),
  ...orbit(20, 40, 6.2, PI / 2, 2 * PI, 28, 20),
  [42, 20, 6, 0],
  ...run(44, 2, 6, [[16, 0], [12, 7], [8, 0], [4, -7], [0, 0], [-4, -7], [-6, 0]]),
  [58, -6, 6, 0], [59.5, 0, 6, 0], [61, 8, 6, 0], [62.5, 16, 6, 0], [64, 16.6, 6.7, -6.4],
];
const d3 = [
  station(2),
  ...orbit(20, 40, 10.2, 1.5 * PI, 3 * PI, 28, 20),
  [42, -20, 10, 0],
  ...run(44.2, 2.2, 10, [[-16, 0], [-12, 7], [-8, 0], [-4, -7], [0, 0], [2, 7], [8, 0], [12, -7], [16, 0]]),
  [64, 16.6, 10.7, -6.4],
];
const d4 = [
  station(3),
  [20, -18, 15, -9],
  ...run(22, 2, 15, [[18, -9], [18, -3], [-18, -3], [-18, 3], [18, 3], [18, 9], [-18, 9]]),
  [37, 8, 14, 15], [40, 8, 2.7, 13.4],
];
const d5 = [station(4), ...orbit(20, TOTAL, 25, -0.4 * PI, 2.4 * PI, 38, 31, 120)];
const d6 = [
  station(5),
  ...orbit(20, 40, 8.6, 0, -2 * PI, 30, 22),
  [42, 27, 6, 0], [64, 27, 6, 0], [66, 20, 6, 0], [68, 16, 6, 0],
  [76, -2, 6, 0], [84, 16, 6, 0], [92, -2, 6, 0], [100, 16, 6, 0],
  [106, -2, 6, 0], [110.4, 12, 6, 0], [113, 9, 6, 0], [122, 9, 6, 0], [126, 16, 6, 0],
];

export const DRONES = [
  { id: 'D1', role: 'Level 0 scout', keys: d1, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 0' },
  { id: 'D2', role: 'Level 1 scout', keys: d2, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 1' },
  { id: 'D3', role: 'Level 2 scout', keys: d3, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 2' },
  { id: 'D4', role: 'Roof, then door', keys: d4, scans: [[20, 37, 9.5, 'ext']], anchorAt: T.doorAnchor, anchorName: 'Entrance B' },
  { id: 'D5', role: 'Thermal overwatch', keys: d5, scans: [], anchorAt: null },
  { id: 'D6', role: 'Patrol, re-scan', keys: d6, scans: [[20, 40, 15, 'ext'], [66, TOTAL, 6.5, 'int']], anchorAt: null },
];

// ---------- crew ----------
const f1 = [
  [84, 13, 0, 23], [88, 8, 0, 14], [89.5, 8, 0, 11.5], [91, 8, 0, 7], [93, 8, 0, 0], [95, 16, 0, 0], [97, 16, 0, -7],
  [103, 16, 8, -7], [105, 16, 8, 0], [107, 8, 8, 0], [109, 0.5, 8, 0], [112, 0, 8, 7], [117, 0, 8, 7],
  [120, 0, 8, 0], [122, 8, 8, 0], [124, 16, 8, 0], [125.5, 16, 8, -7], [130, 16, 0, -7], [131.5, 16, 0, 0],
  [133, 8, 0, 0], [134.5, 8, 0, 7], [137, 8, 0, 16],
];
const f2 = f1.map(([t, x, y, z]) => [t + 1.3, x + 0.7, y, z + 0.7]);
const f3 = [
  [85, 14, 0, 23.5], [89, 8.6, 0, 14], [90.5, 8.6, 0, 11.5], [92, 8.6, 0, 7], [94, 8.6, 0, 0.6], [96, 16, 0, 0.6], [98, 16, 0, -7],
  [101, 16, 4, -7], [103, 16, 4, 0], [105, 8, 4, 0], [107, 0, 4, 0], [109, -7, 4, 0.5], [T.mayday + 0.8, -7, 4, 0.5],
  [116.8, -8, 4, -7], [119.6, 0, 4, -7], [122.4, 8, 4, -7], [125, 16, 4, -7], [128.5, 16, 0, -7], [130, 16, 0, 0],
  [132, 8, 0, 0], [134, 8, 0, 7], [T.f3Out, 8, 0, 16],
];

export const CREW = [
  { id: 'F1', role: 'Search team', keys: f1, air0: 300, airRate: 1.55 },
  { id: 'F2', role: 'Search team', keys: f2, air0: 300, airRate: 1.7 },
  { id: 'F3', role: 'Attack team', keys: f3, air0: 300, airRate: 2.9 },
];

export const ENGINE = { id: 'E1', role: 'Engine 1', keys: [[62, -200, 0, 27], [T.engineArrives, 15, 0, 27]] };

// ---------- hazards and findings ----------
// box: [xmin, xmax, zmin, zmax], level index.
export const HAZARDS = [
  { id: 'fire', kind: 'heat', level: 1, box: [-20, -4, 2.5, 12], t: T.heatSeen, label: 'Fire, level 1', src: 'D5 thermal' },
  { id: 'smoke', kind: 'heat', level: 1, box: [-20, -12, 2.5, 12], t: T.stairSmoke, label: 'South stairwell: smoke', src: 'D1', quiet: true },
  { id: 'gas', kind: 'gas', level: 2, box: [-4, 4, -12, -2.5], t: T.gasSeen, label: 'Gas, level 2', src: 'D3 sensor' },
  { id: 'collapse', kind: 'collapse', level: 1, box: [1, 7, -2.5, 2.5], t: T.rescan, label: 'Corridor changed', src: 'D6 re-scan' },
];
export const PERSON = { p: [0, 8, 8.4], t: T.personSeen, rescued: 117 };
export const ENTRANCES = [
  { id: 'A', p: [-20, 0, 0], note: 'Fire above', ok: false },
  { id: 'B', p: [8, 0, 12], note: 'Recommended', ok: true },
];

export const BRIEFING = [
  { t: T.heatSeen, text: 'Fire on level 1, south-west', src: 'D5 thermal', tone: 'heat' },
  { t: 36, text: 'Use entrance B, south side', src: 'D4', tone: 'safe' },
  { t: T.stairSmoke, text: 'South stairwell: smoke, avoid', src: 'D1', tone: 'heat' },
  { t: T.gasSeen, text: 'Gas on level 2, north side', src: 'D3 sensor', tone: 'gas' },
  { t: T.personSeen, text: 'One person on level 2, south side', src: 'D3 thermal', tone: 'fix' },
  { t: T.stairClear, text: 'North stairwell clear on all levels', src: 'D1 D2 D3', tone: 'safe' },
];

// Offsets used by the "local maps" comparison: how far each drone's own map would sit
// from the truth without a shared frame (illustrative, up to about two metres).
export const LOCAL_MAP_OFFSETS = [
  [1.8, 0.5, -1.2], [-1.6, 0.7, 1.4], [1.0, -0.6, 2.0], [-2.0, 0.4, -0.8], [0.6, 0.8, 1.8], [-1.0, -0.7, -2.0],
];

// ---------- derived helpers ----------
export function phaseAt(t) {
  for (let i = PHASES.length - 1; i >= 0; i--) if (t >= PHASES[i].t0) return i;
  return 0;
}
export function clockAt(t) {
  const ph = PHASES[phaseAt(t)];
  const k = Math.min(1, Math.max(0, (t - ph.t0) / (ph.t1 - ph.t0)));
  return ph.clock[0] + (ph.clock[1] - ph.clock[0]) * k;
}
export function fmtClock(s) {
  s = Math.max(0, Math.round(s));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export const levelOf = (y) => Math.max(0, Math.min(B.floors - 1, Math.round((y - 0.4) / B.floorH)));
export function isInside(p) {
  return Math.abs(p[0]) < B.hx && Math.abs(p[2]) < B.hz && p[1] < B.floors * B.floorH + 0.3;
}

// Anchors that exist at time t: parked drones plus the patrol drone as a moving anchor.
const _a = [0, 0, 0];
export function anchorsAt(t) {
  const list = [];
  for (const d of DRONES) {
    const parked = d.anchorAt != null && t >= d.anchorAt;
    const moving = d.id === 'D6' && t >= 66;
    if (!parked && !moving) continue;
    posAt(d.keys, t, _a);
    list.push({ id: d.id, p: [_a[0], _a[1], _a[2]], moving });
  }
  return list;
}

// Positioning model. Simulated: returns which sources carry the fix and the
// expected error (1 sigma, metres) for an entity at position p.
export function fixAt(kind, p, t, enteredAt) {
  const inside = isInside(p);
  const depth = inside ? Math.min(B.hx - Math.abs(p[0]), B.hz - Math.abs(p[2])) : 0;
  const k = inside ? Math.min(1, depth / 3) : 0; // 0 outside, 1 fully inside
  const anchors = anchorsAt(t);
  const lvl = levelOf(p[1]);
  const inView = [];
  if (inside) {
    for (const a of anchors) {
      const dx = a.p[0] - p[0], dy = a.p[1] - p[1], dz = a.p[2] - p[2];
      const horiz = Math.hypot(dx, dz);
      const sameLevel = levelOf(a.p[1] - 1.5) === lvl;
      // Concrete floors block ranging: only anchors on this level count, or
      // anchors one level away when both sit in the same stairwell.
      if ((sameLevel && horiz < (a.moving ? 14 : 27)) || (Math.abs(dy) < 6 && horiz < 4)) inView.push(a);
    }
  }
  const n = inView.length;
  const sinceDoor = enteredAt != null ? Math.max(0, t - enteredAt) : 0;
  let sigma, w;
  if (kind === 'drone') {
    const indoor = n ? 0.12 : Math.min(0.45, 0.1 + 0.012 * sinceDoor);
    sigma = 0.02 + (indoor - 0.02) * k;
    w = { gnss: 0.8 * (1 - k), uwb: n ? 0.3 * k : 0.08 * k, imu: 0.12 + 0.13 * k, baro: 0.08 + 0.07 * k, vis: 0.4 * k };
  } else if (kind === 'engine') {
    sigma = 0.03; w = { gnss: 0.85, uwb: 0, imu: 0.15, baro: 0, vis: 0 };
  } else {
    const indoor = n >= 2 ? 0.3 : n === 1 ? 0.6 : Math.min(3, 0.9 + 0.04 * sinceDoor);
    sigma = 0.03 + (indoor - 0.03) * k;
    w = { gnss: 0.82 * (1 - k), uwb: (n >= 2 ? 0.55 : n === 1 ? 0.35 : 0) * k, imu: 0.12 + (n ? 0.18 : 0.6) * k, baro: 0.06 + 0.1 * k, vis: 0 };
  }
  const sum = w.gnss + w.uwb + w.imu + w.baro + w.vis;
  for (const key in w) w[key] /= sum;
  const mode = !inside ? 'Outdoor, RTK GNSS' : k < 1 ? 'Handover at the door' : n ? 'Indoor, anchored' : 'Indoor, dead reckoning';
  return { inside, k, sigma, w, anchors: inView, level: lvl, mode };
}
