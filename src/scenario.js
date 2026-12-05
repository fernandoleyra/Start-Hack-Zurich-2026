// Scenarios: everything that happens, as data. All times are demo seconds and the
// mission is deterministic, so the timeline can be scrubbed freely.
// Two scenes share the same engine:
//   #concept  1: a schematic three-level building
//   #hall     2: the scanned hall (photogrammetry), one level
//   #mall     3: night rescue in a burning shopping mall, four colour-coded drones
//   #rescue   4: the same rescue story inside the scanned hall
//   (default) 5: the swarm film, after the storyboard video
// The page picks one from the URL hash when it loads.

export const PRODUCT = 'u-save';
const DEFAULT_COLORS = ['#58d5e8', '#f0a44b', '#b48cf2', '#7fd97a', '#f27a9b', '#e6dc6a'];
const BEAM_COLORS = ['#3fd9f5', '#ff4fd0', '#f7e04a', '#5fe98a', '#3fd9f5', '#ff4fd0'];

// ---------- path helpers ----------
const lerp = (a, b, k) => a + (b - a) * k;
const PI = Math.PI;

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
  for (let i = 0; i <= n; i++) { const k = i / n, a = lerp(a0, a1, k); keys.push([lerp(t0, t1, k), rx * Math.cos(a), y, rz * Math.sin(a)]); }
  return keys;
}
// Sequence of [x, z] points at one height, evenly spaced in time.
const run = (t0, dt, y, pts) => pts.map((p, i) => [t0 + dt * i, p[0], y, p[1]]);
// [t, x, z] triples at one height.
const at = (y, pts) => pts.map(([t, x, z]) => [t, x, y, z]);

// =====================================================================================
// Scene 1: the scanned hall
// =====================================================================================
function hall() {
  const TOTAL = 124;
  const T = {
    launch: 7, personSeen: 23.5, heatSeen: 27, gasSeen: 30, doorAnchor: 20, stairClear: 41,
    anchors: 55, engineArrives: 60, collapse: 87, rescan: 90, mayday: 91, f3Out: 109.5,
  };
  // Floor outline of the scan (x east, z south), and its two doors.
  const OUTLINE = [[-12, -11.7], [11.8, -11.7], [11.8, -3.7], [8.9, -3.7], [8.2, 8.9], [3.6, 8.9], [3.6, 4.4], [-3.9, 4.4], [-3.9, 8.9], [-8.2, 8.9], [-9, -3.8], [-12, -3.8]];
  const DOOR_A = [11.9, -5], DOOR_B = [-6.3, 9];
  const inPoly = (x, z) => {
    let c = false;
    for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
      const [xi, zi] = OUTLINE[i], [xj, zj] = OUTLINE[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const station = (i) => [T.launch, -150 + i * 4, 34 + i * 2, 70 - i * 6];
  const FLY = 2.7;

  const DRONES = [
    { id: 'D1', role: 'Scout', anchorAt: T.anchors, anchorName: 'Hall west',
      keys: [station(0), [18, -6.3, FLY, 12], ...at(FLY, [[20, -6.3, 8], [22.5, -6, 3.5], [25, -6.5, -1], [27, -8.5, -4.5], [29.5, -10, -7.5], [32, -6, -8.8], [34.5, -1.5, -8], [37, -2, -3.5]]), [40, -3, 3.3, 1]],
      scans: [[19, 40, 6.6, 'int']] },
    { id: 'D2', role: 'Scout', anchorAt: T.anchors, anchorName: 'Hall centre',
      keys: [station(1), [19, -6.3, FLY, 13], ...at(FLY, [[21.5, -6.3, 8], [24, -4.5, 2], [26, 0.5, 1.5], [28, 4.5, 2], [30, 6, 6.6], [32, 6.2, 1.5], [34, 4.5, -3.5], [36.5, 2, -8.5], [38.5, 5.5, -8.5]]), [41, 3.2, 3.3, -2.5]],
      scans: [[20.5, 41, 6.6, 'int']] },
    { id: 'D3', role: 'Scout', anchorAt: T.anchors, anchorName: 'Hall east',
      keys: [station(2), [18, 15, FLY, -5], ...at(FLY, [[20, 11.4, -5], [23, 9, -8.6], [25.5, 9.5, -4.8], [28, 6.5, -1], [30.5, 7, 3], [33, 6.5, -5.5], [36, 10, -9]]), [39, 9, 3.3, -7]],
      scans: [[19.5, 39, 6.6, 'int']] },
    { id: 'D4', role: 'Door anchor', anchorAt: T.doorAnchor, anchorName: 'Entrance B',
      keys: [station(3), [18, -8, 6, 13], [20, -7.6, 2.7, 10.4]], scans: [] },
    { id: 'D5', role: 'Door anchor', anchorAt: T.doorAnchor, anchorName: 'Entrance A',
      keys: [station(4), [18, 15, 6, -3], [20, 13.2, 2.7, -3.6]], scans: [] },
    { id: 'D6', role: 'Patrol', anchorAt: null, patrolFrom: 46, rescan: [T.rescan, 102],
      keys: [station(5), [18, -4.5, 5, 14], [44, -4.5, 5, 14], ...at(FLY, [[46, -6.3, 8], [50, -5, 1.5], [54, 0, 0.5], [58, 5, -1.5], [62, 8, -4], [66, 5, -6.5], [70, 0, -5.5], [74, -4, -1.5], [78, 0, 0.5], [82, 5, -1.5], [86, 7, -2.6], [88.5, 7.6, -3.6], [102, 7.6, -3.6], [106, 3, -1.5]])],
      scans: [[46, TOTAL, 6, 'int']] },
  ];

  const f3 = at(0, [[64, -12, 13.5], [67.5, -6.3, 11], [68.5, -6.3, 9], [70.5, -6, 5], [73, -5, 1.5], [76, 0, 0.5], [79, 5, -1.5], [82, 8.3, -4.4], [85, 8.8, -8], [T.mayday + 1, 8.8, -8],
    [95, 4, -7], [98.5, 3, -1.5], [101.5, -2, 0.5], [104, -6, 2], [107, -6.3, 7.5], [T.f3Out, -6.3, 11.5]]);
  const f1 = at(0, [[63, -12.5, 14], [66, -6.9, 11], [67, -6.9, 9], [69, -6.8, 6], [72, -6.8, 1], [75, -7.6, -3.2], [104, -7.6, -3.2], [107, -6.8, 1], [110, -6.9, 9], [112.5, -9, 12.5]]);
  const f2 = f1.map(([t, x, y, z]) => [t + 1.2, x + 0.9, y, z + 0.5]);
  const CREW = [
    { id: 'F1', role: 'Attack team', keys: f1, air0: 300, airRate: 2.4 },
    { id: 'F2', role: 'Attack team', keys: f2, air0: 300, airRate: 2.6 },
    { id: 'F3', role: 'Search', keys: f3, air0: 300, airRate: 2.9 },
  ];

  const nodes = [
    ['XB', -6.3, 11.5, 'B'], ['Bin', -6.3, 7.5], ['SW', -6, 2], ['W', -7, -2], ['FIRE', -8, -6], ['C1', -2, 0.5], ['C2', 3, -1.5],
    ['N1', -2, -7], ['N2', 4, -7], ['E1', 8.8, -8], ['E2', 9.6, -5], ['XA', 13.6, -5, 'A'], ['SE', 6, 2], ['SEr', 6, 6.5],
  ].map(([id, x, z, exit]) => ({ id, p: [x, 0, z], exit }));
  const edges = [['XB', 'Bin'], ['Bin', 'SW'], ['SW', 'W'], ['W', 'FIRE'], ['SW', 'C1'], ['C1', 'C2'], ['C2', 'SE'], ['SE', 'SEr'], ['C2', 'E2'], ['SE', 'E2'],
    ['C1', 'N1'], ['W', 'N1'], ['N1', 'N2'], ['N2', 'E1'], ['N2', 'C2'], ['E1', 'E2'], ['E2', 'XA'], ['FIRE', 'N1']];

  return {
    key: 'hall', label: 'This hall', site: { kind: 'scan', file: 'hall.glb' },
    B: { hx: 14.3, hz: 11.9, floorH: 8, floors: 1 },
    TOTAL, T, DRONES, CREW,
    ENGINE: { id: 'E1', role: 'Engine 1', keys: [[52, -90, 0, 26], [T.engineArrives, -15, 0, 15.5]] },
    ENGINE_ARRIVAL_CLOCK: 372,
    PHASES: [
      { id: 'alarm', t0: 0, t1: 7, clock: [0, 20], title: 'Alarm',
        body: 'Fire alarm in this hall. The crew has an address. Nobody knows what is inside.',
        pos: 'No position, no map. This is every alarm today.',
        cam: { p: [27, 30, 35], t: [0, 1.5, 0], orbit: 0.3 } },
      { id: 'launch', t0: 7, t1: 18, clock: [20, 150], title: 'Swarm launch', short: 'Launch',
        body: 'Six drones leave the station with the alarm. They arrive four minutes before the engine.',
        pos: 'RTK GNSS: every drone and the engine share one coordinate frame from the first second.',
        cam: { pov: 'D1', back: 12, up: 5, ahead: 22, tilt: -3 } },
      { id: 'interior', t0: 18, t1: 44, clock: [150, 260], title: 'One map', panel: 'map',
        body: 'The swarm flies in through both doors. Camera, thermal and radar from every drone are written straight into one shared map.',
        pos: 'GNSS drops at the door. Inertial, barometer, vision and UWB carry the same frame inside. No drift, nothing to merge.',
        cam: { pov: 'D2', back: 6, up: 2.4, ahead: 11, tilt: -1.6 } },
      { id: 'briefing', t0: 44, t1: 54, clock: [260, 330], title: 'Briefing en route', short: 'Briefing', panel: 'brief',
        body: 'Still on the road, the crew already knows the room: where the fire is, where the casualty is, which door to take.',
        pos: 'The engine is in the same frame as the map.',
        cam: { pov: 'E1', back: 18, up: 6, ahead: 85, tilt: -3 } },
      { id: 'anchors', t0: 54, t1: 62, clock: [330, 380], title: 'Drones become anchors', short: 'Anchors', panel: 'fix',
        body: 'Scan done. The drones park at both doors and across the hall. They are now the positioning infrastructure.',
        pos: 'Nothing was installed in the building. Each parked drone is a UWB anchor at a known position.',
        cam: { p: [24, 27, 28], t: [1, 1, -1] } },
      { id: 'entry', t0: 62, t1: 84, clock: [380, 560], title: 'Crews go in', short: 'Entry', panel: 'fix',
        body: 'Firefighters walk through the door without losing their position. Their own sensors keep writing to the map.',
        pos: 'Handover at the door: GNSS fades out, UWB ranging to the anchors and inertial tracking take over.',
        cam: { pov: 'F1', back: 3.6, up: 2.7, ahead: 11, tilt: -0.6 } },
      { id: 'mayday', t0: 84, t1: 112, clock: [560, 720], title: 'Mayday', panel: 'mayday',
        body: 'The ceiling comes down in front of the nearest exit. A patrol drone sees it, the map changes, and the watch turns the firefighter around.',
        pos: 'The route can be trusted because the firefighter and the damage are located in the same frame.',
        cam: { pov: 'F3', back: 3.8, up: 2.8, ahead: 12, tilt: -0.8 } },
      { id: 'replay', t0: 112, t1: TOTAL, clock: [720, 720], title: 'Replay', panel: 'replay',
        body: 'Every position and every map change sits on one timeline. Drag it to replay any moment.',
        pos: 'A complete position record for debrief, training and insurers.',
        cam: { p: [28, 30, 35], t: [0, 1, 0], orbit: 0.5 } },
    ],
    HAZARDS: [
      { id: 'fire', kind: 'heat', level: 0, box: [-12, -6.6, -11.7, -6], t: T.heatSeen, label: 'Fire' },
      { id: 'gas', kind: 'gas', level: 0, box: [3.8, 8.1, 4.6, 8.8], t: T.gasSeen, label: 'Gas cylinders' },
      { id: 'collapse', kind: 'collapse', level: 0, box: [9.3, 11.9, -6.6, -3.5], t: T.rescan, label: 'Exit A blocked' },
    ],
    FIRE_POS: [-9.5, 2, -9], COLLAPSE_BOX: [9.3, 11.9, -6.6, -3.5, 0, 8],
    PERSON: { p: [9.4, 0, -9], t: T.personSeen, rescued: T.mayday + 1 },
    ENTRANCES: [
      { id: 'A', p: [11.9, 0, -5], axis: 'x', note: 'Nearest to casualty', ok: true, t: 20.5, lab: [14.5, 0.3, -5] },
      { id: 'B', p: [-6.3, 0, 9], axis: 'z', note: 'Recommended', ok: true, t: 20.5, lab: [-6.3, 0.3, 12.5] },
    ],
    BRIEFING: [
      { t: T.personSeen, text: 'One person down, east side', src: 'D3 thermal', tone: 'fix' },
      { t: T.heatSeen, text: 'Fire in the north-west corner', src: 'D1 thermal', tone: 'heat' },
      { t: T.gasSeen, text: 'Gas cylinders in the south-east bay', src: 'D2 camera', tone: 'gas' },
      { t: 40, text: 'Entrance B: 18 m to the fire', src: 'D4', tone: 'safe' },
      { t: T.stairClear, text: 'Entrance A: 6 m to the casualty', src: 'D5', tone: 'safe' },
    ],
    WATCH_BRIEF: 'Entrance B. Fire north-west. Casualty east.',
    EVENTS: [
      { t0: T.collapse, t1: T.rescan, tone: 'heat', text: 'Ceiling failure at exit A. The map does not know yet: nobody has looked.' },
      { t0: T.rescan, t1: T.mayday, tone: 'mayday', text: 'D6 re-scans. Exit A is gone from every route.' },
      { t0: T.mayday, t1: T.f3Out, tone: 'mayday', text: 'Mayday from F3. Nearest exit blocked. The watch routes them out through entrance B.' },
    ],
    GRAPH: {
      nodes, edges,
      penalty: (id, t) => (t >= T.heatSeen && id === 'FIRE' ? 200 : 0) + (t >= T.heatSeen && (id === 'N1' || id === 'W') ? 14 : 0) + (t >= T.gasSeen && id === 'SEr' ? 80 : 0),
      blocked: (e, t) => t >= T.rescan && (e.a === 'E2' || e.b === 'E2'),
    },
    INT_BAND: 99,
    inside: (p) => p[1] < 7.6 && inPoly(p[0], p[2]),
    doorDepth: (p) => Math.min(Math.hypot(p[0] - DOOR_A[0], p[2] - DOOR_A[1]), Math.hypot(p[0] - DOOR_B[0], p[2] - DOOR_B[1])),
    levelOf: () => 0,
    INTRO_CAM: { p: [23, 21, 29], t: [0, 1, 0] },
  };
}

// =====================================================================================
// Scene 2: schematic three-level building
// =====================================================================================
function concept() {
  const B = { hx: 20, hz: 12, floorH: 4, floors: 3 };
  const TOTAL = 152;
  const T = {
    launch: 8, heatSeen: 24, stairSmoke: 47, gasSeen: 50.8, personSeen: 55.2, stairClear: 64, doorAnchor: 40,
    anchors: 76, engineArrives: 80, collapse: 110, rescan: 113, mayday: 114, f3Out: 136.5,
  };
  const station = (i) => [T.launch, -196 + i * 4, 30 + i * 2, 52 - i * 7];
  const d1 = [station(0), ...orbit(20, 40, 2.6, PI, 3 * PI, 28, 20), [42, -20, 2.2, 0],
    ...run(44.2, 2.2, 2.2, [[-16, 0], [-12, -7], [-8, 0], [-4, 7], [0, 0], [4, -7], [8, 0], [12, 7], [16, 0]]), [64, 16.6, 2.7, -6.4]];
  const d2 = [station(1), ...orbit(20, 40, 6.2, PI / 2, 2 * PI, 28, 20), [42, 20, 6, 0],
    ...run(44, 2, 6, [[16, 0], [12, 7], [8, 0], [4, -7], [0, 0], [-4, -7], [-6, 0]]),
    [58, -6, 6, 0], [59.5, 0, 6, 0], [61, 8, 6, 0], [62.5, 16, 6, 0], [64, 16.6, 6.7, -6.4]];
  const d3 = [station(2), ...orbit(20, 40, 10.2, 1.5 * PI, 3 * PI, 28, 20), [42, -20, 10, 0],
    ...run(44.2, 2.2, 10, [[-16, 0], [-12, 7], [-8, 0], [-4, -7], [0, 0], [2, 7], [8, 0], [12, -7], [16, 0]]), [64, 16.6, 10.7, -6.4]];
  const d4 = [station(3), [20, -18, 15, -9], ...run(22, 2, 15, [[18, -9], [18, -3], [-18, -3], [-18, 3], [18, 3], [18, 9], [-18, 9]]), [37, 8, 14, 15], [40, 8, 2.7, 13.4]];
  const d5 = [station(4), ...orbit(20, TOTAL, 25, -0.4 * PI, 2.4 * PI, 38, 31, 120)];
  const d6 = [station(5), ...orbit(20, 40, 8.6, 0, -2 * PI, 30, 22),
    [42, 27, 6, 0], [64, 27, 6, 0], [66, 20, 6, 0], [68, 16, 6, 0], [76, -2, 6, 0], [84, 16, 6, 0], [92, -2, 6, 0], [100, 16, 6, 0],
    [106, -2, 6, 0], [110.4, 12, 6, 0], [113, 9, 6, 0], [122, 9, 6, 0], [126, 16, 6, 0]];
  const DRONES = [
    { id: 'D1', role: 'Level 0 scout', keys: d1, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 0' },
    { id: 'D2', role: 'Level 1 scout', keys: d2, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 1' },
    { id: 'D3', role: 'Level 2 scout', keys: d3, scans: [[20, 40, 15, 'ext'], [42, 64, 8, 'int']], anchorAt: T.anchors, anchorName: 'Stair N, level 2' },
    { id: 'D4', role: 'Roof, then door', keys: d4, scans: [[20, 37, 9.5, 'ext']], anchorAt: T.doorAnchor, anchorName: 'Entrance B' },
    { id: 'D5', role: 'Thermal overwatch', keys: d5, scans: [], anchorAt: null, idle: 'Thermal overwatch' },
    { id: 'D6', role: 'Patrol', keys: d6, scans: [[20, 40, 15, 'ext'], [66, TOTAL, 6.5, 'int']], anchorAt: null, patrolFrom: 66, rescan: [T.rescan, 122] },
  ];
  const f1 = [[84, 13, 0, 23], [88, 8, 0, 14], [89.5, 8, 0, 11.5], [91, 8, 0, 7], [93, 8, 0, 0], [95, 16, 0, 0], [97, 16, 0, -7],
    [103, 16, 8, -7], [105, 16, 8, 0], [107, 8, 8, 0], [109, 0.5, 8, 0], [112, 0, 8, 7], [117, 0, 8, 7],
    [120, 0, 8, 0], [122, 8, 8, 0], [124, 16, 8, 0], [125.5, 16, 8, -7], [130, 16, 0, -7], [131.5, 16, 0, 0], [133, 8, 0, 0], [134.5, 8, 0, 7], [137, 8, 0, 16]];
  const f2 = f1.map(([t, x, y, z]) => [t + 1.3, x + 0.7, y, z + 0.7]);
  const f3 = [[85, 14, 0, 23.5], [89, 8.6, 0, 14], [90.5, 8.6, 0, 11.5], [92, 8.6, 0, 7], [94, 8.6, 0, 0.6], [96, 16, 0, 0.6], [98, 16, 0, -7],
    [101, 16, 4, -7], [103, 16, 4, 0], [105, 8, 4, 0], [107, 0, 4, 0], [109, -7, 4, 0.5], [T.mayday + 0.8, -7, 4, 0.5],
    [116.8, -8, 4, -7], [119.6, 0, 4, -7], [122.4, 8, 4, -7], [125, 16, 4, -7], [128.5, 16, 0, -7], [130, 16, 0, 0], [132, 8, 0, 0], [134, 8, 0, 7], [T.f3Out, 8, 0, 16]];

  // Building graph for routing.
  const nodes = [], edges = [];
  const key = (l, n) => `${l}:${n}`;
  const CX = [-16, -8, 0, 8, 16];
  for (let l = 0; l < B.floors; l++) {
    const add = (n, x, z) => nodes.push({ id: key(l, n), p: [x, l * B.floorH, z] });
    for (const x of CX) add(`C${x}`, x, 0);
    for (const x of [-16, -8, 0, 8]) add(`N${x}`, x, -7);
    for (const x of [-8, 0, 8, 16]) add(`S${x}`, x, 7);
    add('SN', 16, -7); add('SS', -16, 7);
    for (let i = 0; i < CX.length - 1; i++) edges.push([key(l, `C${CX[i]}`), key(l, `C${CX[i + 1]}`)]);
    for (const x of [-16, -8, 0, 8]) edges.push([key(l, `N${x}`), key(l, `C${x}`)]);
    for (const x of [-8, 0, 8, 16]) edges.push([key(l, `S${x}`), key(l, `C${x}`)]);
    edges.push([key(l, 'SN'), key(l, 'C16')], [key(l, 'SS'), key(l, 'C-16')], [key(l, 'N-8'), key(l, 'N0')], [key(l, 'N0'), key(l, 'N8')], [key(l, 'N8'), key(l, 'SN')]);
    if (l) edges.push([key(l - 1, 'SN'), key(l, 'SN'), 2], [key(l - 1, 'SS'), key(l, 'SS'), 2]);
  }
  nodes.push({ id: 'XA', p: [-25, 0, 0], exit: 'A' }, { id: 'XB', p: [8, 0, 16], exit: 'B' });
  edges.push(['XA', '0:C-16'], ['XB', '0:S8']);
  const penalty = (id, t) => {
    let c = 0;
    if (t >= T.heatSeen) { if (id === '1:S-8' || id === '1:SS') c += 200; if (id === '1:C-16') c += 15; if (id === 'XA' || id === '0:C-16') c += 25; }
    if (t >= T.stairSmoke && id.endsWith(':SS')) c += 60;
    if (t >= T.gasSeen) { if (id === '2:N0') c += 80; if (id === '2:C0') c += 6; }
    return c;
  };
  const levelOf = (y) => Math.max(0, Math.min(B.floors - 1, Math.round((y - 0.4) / B.floorH)));

  return {
    key: 'concept', label: 'Concept building', site: { kind: 'concept' },
    B, TOTAL, T, DRONES,
    CREW: [
      { id: 'F1', role: 'Search team', keys: f1, air0: 300, airRate: 1.55 },
      { id: 'F2', role: 'Search team', keys: f2, air0: 300, airRate: 1.7 },
      { id: 'F3', role: 'Attack team', keys: f3, air0: 300, airRate: 2.9 },
    ],
    ENGINE: { id: 'E1', role: 'Engine 1', keys: [[62, -200, 0, 27], [T.engineArrives, 15, 0, 27]] },
    ENGINE_ARRIVAL_CLOCK: 400,
    PHASES: [
      { id: 'alarm', t0: 0, t1: 8, clock: [0, 20], title: 'Alarm',
        body: 'Automatic alarm at a chemical storage building. Fire on level 1. The crew has an address and nothing else.',
        pos: 'No position, no map. This is every alarm today.',
        cam: { p: [58, 34, 62], t: [0, 5, 0] }, xray: 0 },
      { id: 'launch', t0: 8, t1: 20, clock: [20, 160], title: 'Swarm launch', short: 'Launch',
        body: 'Six drones leave the station with the alarm. They arrive four minutes before the engine.',
        pos: 'RTK GNSS: every drone and the engine share one coordinate frame from the first second.',
        cam: { pov: 'D1', back: 8, up: 3, ahead: 30, tilt: -4 }, xray: 0 },
      { id: 'exterior', t0: 20, t1: 40, clock: [160, 240], title: 'One map', short: 'Exterior', panel: 'map',
        body: 'The swarm circles the building. Camera, thermal and radar from every drone are written straight into one shared map.',
        pos: 'Every measurement carries a trusted position. No drift, nothing to merge.',
        cam: { p: [50, 30, 60], t: [0, 5, 0], orbit: 0.5 }, xray: 0 },
      { id: 'interior', t0: 40, t1: 64, clock: [240, 330], title: 'Through the door', short: 'Interior', panel: 'map',
        body: 'Drones enter on three levels. They find gas on level 2, a person on level 2 and a clear north stairwell.',
        pos: 'GNSS drops at the door. Inertial, barometer, vision and UWB carry the same frame inside.',
        cam: { pov: 'D2', back: 4, up: 1.6, ahead: 11, tilt: -1.2 }, xray: 1 },
      { id: 'briefing', t0: 64, t1: 74, clock: [330, 370], title: 'Briefing en route', short: 'Briefing', panel: 'brief',
        body: 'Still on the road, the crew reads the building: entrance B, gas on level 2, north stairwell clear.',
        pos: 'The engine is in the same frame as the map.',
        cam: { follow: 'E1', off: [-40, 19, 32], look: [34, 2, -14] }, xray: 1 },
      { id: 'anchors', t0: 74, t1: 84, clock: [370, 410], title: 'Drones become anchors', short: 'Anchors', panel: 'fix',
        body: 'Scan done. Drones park at the door and on each stair landing. They are now the positioning infrastructure.',
        pos: 'Nothing was installed in the building. Each parked drone is a UWB anchor at a known position.',
        cam: { p: [50, 27, -38], t: [11, 5, -3] }, xray: 1 },
      { id: 'entry', t0: 84, t1: 108, clock: [410, 630], title: 'Crews go in', short: 'Entry', panel: 'fix',
        body: 'Firefighters walk through the door without losing their position. Their own sensors keep writing to the map.',
        pos: 'Handover at the door: GNSS fades out, UWB ranging to the anchors and inertial tracking take over.',
        cam: { pov: 'F1', back: 4.2, up: 3, ahead: 12, tilt: -0.8 }, xray: 1 },
      { id: 'mayday', t0: 108, t1: 138, clock: [630, 780], title: 'Mayday', panel: 'mayday',
        body: 'A ceiling fails behind firefighter 3. A patrol drone sees it, the map changes, and the watch shows the safest way out.',
        pos: 'The route can be trusted because the firefighter and the damage are located in the same frame.',
        cam: { pov: 'F3', back: 4.2, up: 3.1, ahead: 11, tilt: -1 }, xray: 1, cut: 1 },
      { id: 'replay', t0: 138, t1: TOTAL, clock: [780, 780], title: 'Replay', panel: 'replay',
        body: 'Every position and every map change sits on one timeline. Drag it to replay any moment.',
        pos: 'A complete position record for debrief, training and insurers.',
        cam: { p: [58, 40, 64], t: [0, 5, 0], orbit: 0.6 }, xray: 1 },
    ],
    HAZARDS: [
      { id: 'fire', kind: 'heat', level: 1, box: [-20, -4, 2.5, 12], t: T.heatSeen, label: 'Fire, level 1' },
      { id: 'gas', kind: 'gas', level: 2, box: [-4, 4, -12, -2.5], t: T.gasSeen, label: 'Gas, level 2' },
      { id: 'collapse', kind: 'collapse', level: 1, box: [1, 7, -2.5, 2.5], t: T.rescan, label: 'Corridor changed' },
    ],
    FIRE_POS: [-13, 6, 8], COLLAPSE_BOX: [1, 7, -2.6, 2.6, 4, 8.2],
    PERSON: { p: [0, 8, 8.4], t: T.personSeen, rescued: 117 },
    ENTRANCES: [
      { id: 'A', p: [-20, 0, 0], axis: 'x', note: 'Fire above', ok: false, t: T.heatSeen, lab: [-22.4, 0.4, 0] },
      { id: 'B', p: [8, 0, 12], axis: 'z', note: 'Recommended', ok: true, t: 36, lab: [9, 0.4, 13.4] },
    ],
    BRIEFING: [
      { t: T.heatSeen, text: 'Fire on level 1, south-west', src: 'D5 thermal', tone: 'heat' },
      { t: 36, text: 'Use entrance B, south side', src: 'D4', tone: 'safe' },
      { t: T.stairSmoke, text: 'South stairwell: smoke, avoid', src: 'D1', tone: 'heat' },
      { t: T.gasSeen, text: 'Gas on level 2, north side', src: 'D3 sensor', tone: 'gas' },
      { t: T.personSeen, text: 'One person on level 2, south side', src: 'D3 thermal', tone: 'fix' },
      { t: T.stairClear, text: 'North stairwell clear on all levels', src: 'D1 D2 D3', tone: 'safe' },
    ],
    WATCH_BRIEF: 'Entrance B. Gas level 2. North stairs clear.',
    EVENTS: [
      { t0: T.collapse, t1: T.rescan, tone: 'heat', text: 'Ceiling failure on level 1. The map does not know yet: nobody has looked.' },
      { t0: T.rescan, t1: T.mayday, tone: 'mayday', text: 'D6 re-scans. The corridor is gone from every route.' },
      { t0: T.mayday, t1: T.f3Out, tone: 'mayday', text: 'Mayday from F3. Way back blocked. The watch routes them out through the north stairs.' },
    ],
    GRAPH: { nodes, edges, penalty, blocked: (e, t) => t >= T.rescan && ((e.a === '1:C0' && e.b === '1:C8') || (e.a === '1:C8' && e.b === '1:C0')) },
    INT_BAND: 2.7,
    inside: (p) => Math.abs(p[0]) < B.hx && Math.abs(p[2]) < B.hz && p[1] < B.floors * B.floorH + 0.3,
    doorDepth: (p) => Math.min(B.hx - Math.abs(p[0]), B.hz - Math.abs(p[2])),
    levelOf,
    INTRO_CAM: { p: [62, 36, 70], t: [0, 5, 0] },
  };
}


// =====================================================================================
// Scenes 3 and 4: the rescue story. Four drones, one colour each, one shared map;
// a person is found, a route is planned, a re-scan flags a corridor before it falls.
// =====================================================================================
const RESCUE_TEXT = (place) => ({
  call: ['The call', null, place.call, 'No position, no map. This is every alarm today.'],
  launch: ['Faster than the trucks', 'Launch', 'Four caged drones leave the rooftop hub with the alarm and overtake the engines on the way.',
    'RTK GNSS: drones and trucks share one coordinate frame from the first second.'],
  enter: ['Four ways in', 'Entry', place.enter, 'GNSS drops at the opening. Inertial, barometer, vision and UWB carry the same frame inside.'],
  map: ['One shared brain', 'One map', 'Four scans stream into one map at the same time. No stitching, no seams: every point already knows where it belongs.',
    'No drift, so nothing has to be merged.'],
  found: ['Someone is alive', 'Found', 'Thermal sees a body, radar sees breathing. The marker lands on the map at a position a crew can walk to.',
    'Several drones confirm a detection: a person, or a hot pipe. A detection is only useful with coordinates.'],
  tablet: ['The way in, before arrival', 'Tablet', 'In the moving truck the crew studies the live 3D map: people with status, hazard zones, and the fastest line in and out.',
    'The truck is in the same frame as the map.'],
  rescan: ['The map changes its mind', 'Re-scan', 'A drone passes a corridor it scanned minutes ago. The ceiling has moved. The corridor turns red and the route is recalculated.',
    'Change detection: sagging ceilings, spreading fire, people moving. Two scans can only be compared because both carry the same trusted position.'],
  in: ['Follow the line', 'Rescue', 'The crew follows the new route on their visor: an arrow to the target, remaining air, a vibration on new danger.',
    'Handover at the door: GNSS fades out, UWB anchors and inertial tracking take over.'],
  collapse: ['It falls behind them', 'Collapse', 'The flagged corridor comes down. Nobody is in it.', 'The map knew first.'],
  out: ['Out', null, 'The survivor is carried out the way the map chose. Every step is on the record.', 'A complete position record for debrief, training and insurers.'],
});
const RESCUE_PANELS = { map: 'map', found: 'brief', tablet: 'brief', rescan: 'brief', in: 'mayday', collapse: 'mayday', out: 'replay' };
// rows: [id, t0, t1, clock0, clock1, cam, extra]
function rescuePhases(place, rows) {
  const text = RESCUE_TEXT(place);
  return rows.map(([id, t0, t1, c0, c1, cam, extra]) => {
    const [title, short, body, pos] = text[id];
    return { id, t0, t1, clock: [c0, c1], title, short: short || undefined, body, pos, panel: RESCUE_PANELS[id], cam, ...extra };
  });
}
const rescueEvents = (T, lead, where) => [
  { t0: T.personSeen, t1: T.personSeen + 5, tone: 'fix', text: 'Thermal and radar agree: one person, alive.' },
  { t0: T.rescan, t1: T.rescan + 6, tone: 'mayday', text: `Re-scan: the ceiling over ${where} has shifted. Route recalculated.` },
  { t0: T.collapse, t1: T.collapse + 6, tone: 'heat', text: `${where[0].toUpperCase()}${where.slice(1)} has collapsed. Flagged ${Math.round(T.collapseClock - T.rescanClock)} s ago. Nobody was in it.` },
  { t0: T.out, t1: T.out + 8, tone: 'safe', text: `Survivor out with ${lead}.` },
];

function mall() {
  const B = { hx: 26, hz: 16, floorH: 4.5, floors: 3 };
  const TOTAL = 146;
  const T = {
    launch: 8, heatSeen: 30, doorAnchor: 36, personSeen: 57, gasSeen: 1e9, stairClear: 62, route: 64,
    anchors: 68, rescan: 79, engineArrives: 86, reach: 109, collapse: 114, out: 131,
    mayday: 1e9, f3Out: 1e9, rescanClock: 478, collapseClock: 742,
  };
  const Y = (l) => l * B.floorH, FLY = 2.7;
  const hub = (i) => [T.launch, -226 + i * 3, 15, -7 + i * 2];
  const cruise = (i) => [[14, -150, 13 + i, 31 - i * 2], [20, -60, 14 + i, 28 - i * 3]];
  const DRONES = [
    { id: 'D1', role: 'Garage', anchorAt: T.anchors, anchorName: 'West stairs, garage',
      keys: [hub(0), ...cruise(0), [24, -34, 4, 0], [27, -26, FLY, 0], ...at(FLY, [[30, -20, 0], [34, -12, 6], [38, -4, -6], [42, 4, 5], [46, 12, -5], [50, 16, 0], [56, 4, 0], [62, -12, 0]]), [66, -23, 3.3, 4]],
      scans: [[22, 27, 12, 'ext'], [27, 64, 8.5, 'int']] },
    { id: 'D2', role: 'Window, level 1', anchorAt: T.anchors, anchorName: 'West stairs, level 1',
      keys: [hub(1), ...cruise(1), [24, -12, 10, 24], [28, -12, Y(1) + FLY, 16], ...at(Y(1) + FLY, [[31, -12, 9], [34, -12, 0], [38, -4, -8], [42, 4, 0], [46, 12, 8], [50, 4, 8], [54, -4, 0], [60, -18, 0]]), [66, -23, Y(1) + 3.3, 4]],
      scans: [[22, 28, 12, 'ext'], [28, 62, 8.5, 'int']] },
    { id: 'D3', role: 'Roof', anchorAt: T.anchors, anchorName: 'Level 2, west',
      keys: [hub(2), ...cruise(2), [24, 4, 22, 0], [27, 4, 16, 0], [31, 4, Y(2) + FLY, 0], ...at(Y(2) + FLY, [[35, -1, 0], [39, -4, 0], [43, -12, -7], [47, -18, 0], [51, -12, 8], [T.personSeen - 1.5, -5, 8], [T.personSeen + 4, -4, 7], [64, -12, 0]]), [67, -14, Y(2) + 3.3, 0]],
      scans: [[22, 27, 12, 'ext'], [30, 63, 8.5, 'int']] },
    { id: 'D4', role: 'Window, level 2', anchorAt: null, patrolFrom: 70, rescan: [T.rescan, T.rescan + 8],
      keys: [hub(3), ...cruise(3), [24, 12, 14, -24], [29, 12, Y(2) + FLY, -16], ...at(Y(2) + FLY, [[32, 12, -9], [36, 12, 0], [40, 16, 7], [44, 10, 8], [48, 4, 8], [52, 10, -8], [58, 12, 0], [70, 10, 0], [75, 6, 0], [T.rescan - 1, 1.5, 0], [T.rescan + 9, 1.5, 0], [92, -6, -4], [100, -9, 3], [T.collapse + 2, -9, 3], [124, -18, 0], [TOTAL, -18, 0]])],
      scans: [[22, 29, 12, 'ext'], [29, TOTAL, 8, 'int']] },
  ];
  const f1 = [[88, -37, 0, 22], [92, -29, 0, 0], [94, -20, 0, 0], [95.5, -23, 0, 4], [100, -23, Y(2), 4], [101.5, -20, Y(2), 0], [104, -12, Y(2), 0], [106.5, -4, Y(2), 0],
    [108.5, -4, Y(2), 8.4], [T.reach + 2, -4, Y(2), 8.4], [113, -4, Y(2), 0], [115.5, -12, Y(2), 0], [118, -20, Y(2), 0], [119.5, -23, Y(2), 4], [124, -23, 0, 4],
    [125.5, -20, 0, 0], [128, -29, 0, 0], [T.out + 1, -37, 0, 8]];
  const f2 = f1.map(([t, x, y, z]) => [t + 1.1, x - 0.2, y, z + 0.9]);
  const f3 = [[89, -38, 0, 23], [93.5, -29, 0, 0.8], [95.5, -20, 0, 0.8], [97, -23, 0, 4.6], [100, -23, Y(1), 4.6], [102, -20, Y(1), 0], [105, -12, Y(1), 0], [108, -6, Y(1), -1],
    [120, -6, Y(1), -1], [123, -12, Y(1), 0], [125.5, -20, Y(1), 0], [127, -23, Y(1), 4.6], [129.5, -23, 0, 4.6], [131, -20, 0, 0.8], [133.5, -29, 0, 0.8], [136, -38, 0, 10]];

  const nodes = [], edges = [];
  const key = (l, n) => `${l}:${n}`;
  const CX = [-20, -12, -4, 4, 12];
  for (let l = 0; l < 3; l++) {
    const add = (n, x, z) => nodes.push({ id: key(l, n), p: [x, Y(l), z] });
    for (const x of CX) add(`C${x}`, x, 0);
    add('W', -23, 4); edges.push([key(l, 'W'), key(l, 'C-20')]);
    for (let i = 0; i < CX.length - 1; i++) edges.push([key(l, `C${CX[i]}`), key(l, `C${CX[i + 1]}`)]);
    if (l) for (const x of [-12, -4, 4, 12]) { add(`S${x}`, x, 8.4); add(`N${x}`, x, -8.4); edges.push([key(l, `S${x}`), key(l, `C${x}`)], [key(l, `N${x}`), key(l, `C${x}`)]); }
    if (l) edges.push([key(l - 1, 'W'), key(l, 'W'), 2], [key(l - 1, 'C4'), key(l, 'C4'), 1.6]);
  }
  nodes.push({ id: '0:G4', p: [4, 0, 10] }, { id: 'XA', p: [-29, 0, 0], exit: 'A' }, { id: 'XB', p: [4, 0, 19], exit: 'B' });
  edges.push(['0:G4', '0:C4'], ['XB', '0:G4'], ['XA', '0:C-20']);

  return {
    key: 'mall', label: 'Mall rescue', site: { kind: 'mall', hub: [-222, 14, -5] }, colors: BEAM_COLORS, beams: true, lead: 'F1',
    B, TOTAL, T, DRONES,
    CREW: [
      { id: 'F1', role: 'Rescue team', keys: f1, air0: 300, airRate: 2.2 },
      { id: 'F2', role: 'Rescue team', keys: f2, air0: 300, airRate: 2.4 },
      { id: 'F3', role: 'Attack team', keys: f3, air0: 300, airRate: 2.8 },
    ],
    ENGINE: { id: 'E1', role: 'Engine 1', keys: [[T.launch, -212, 0, 27], [T.engineArrives, -42, 0, 27]] },
    ENGINE_ARRIVAL_CLOCK: 560,
    PHASES: rescuePhases({
      call: 'Night. A shopping mall is burning and its east wing has already come down. One call, one address.',
      enter: 'The garage, two windows, the roof. Each drone takes a different way in and scans in its own colour.',
    }, [
      ['call', 0, 8, 0, 20, { p: [-70, 7, 52], t: [4, 7, -2], orbit: 0.2 }, { xray: 0 }],
      ['launch', 8, 24, 20, 170, { pov: 'D1', back: 11, up: 2.5, ahead: 30, tilt: -5 }, { xray: 0 }],
      ['enter', 24, 36, 170, 230, { pov: 'D2', back: 5, up: 1.6, ahead: 14, tilt: -1 }, { xray: 0.55 }],
      ['map', 36, 56, 230, 330, { p: [30, 64, 42], t: [0, 4, 0], orbit: 0.3 }, { xray: 1 }],
      ['found', 56, 64, 330, 380, { pov: 'D3', back: 3.5, up: 5, ahead: 7, tilt: -3.5 }, { xray: 1 }],
      ['tablet', 64, 76, 380, 460, { p: [0.5, 92, 22], t: [0, 0, 2] }, { xray: 1 }],
      ['rescan', 76, 88, 460, 570, { pov: 'D4', back: 4, up: 0.5, ahead: 12, tilt: -0.4 }, { xray: 1 }],
      ['in', 88, 112, 570, 730, { pov: 'F1', back: 3.8, up: 2.8, ahead: 13, tilt: -0.7 }, { xray: 1, select: 'F1' }],
      ['collapse', 112, 122, 730, 790, { pov: 'F1', rev: true, back: 7, up: 2.4, ahead: 12, tilt: 0 }, { xray: 1 }],
      ['out', 122, TOTAL, 790, 860, { p: [-62, 5, 24], t: [-30, 2, 5], orbit: 0.25 }, { xray: 1 }],
    ]),
    HAZARDS: [
      { id: 'fire', kind: 'heat', level: 1, box: [4, 17, -16, -3], t: T.heatSeen, label: 'Fire, level 1' },
      { id: 'wing', kind: 'collapse', level: 0, box: [18, 26, -16, 16], t: 34, label: 'East wing down' },
      { id: 'collapse', kind: 'collapse', level: 2, box: [-2, 4, -3, 3], t: T.rescan, label: 'Ceiling shifted', t2: T.collapse, label2: 'Collapsed' },
    ],
    FIRE_POS: [11, 7, -9], COLLAPSE_BOX: [-2, 4, -3.2, 3.2, 9, 13.6],
    PERSON: { p: [-4, 9, 9.4], t: T.personSeen, rescued: T.reach, carriedBy: 'F1', label: 'Person, alive' },
    ENTRANCES: [
      { id: 'A', p: [-26, 0, 0], axis: 'x', note: 'Garage ramp', ok: true, t: 27, lab: [-29, 0.4, 0] },
      { id: 'B', p: [4, 0, 16], axis: 'z', note: 'Garage south', ok: true, t: 30, lab: [4, 0.4, 18.4] },
    ],
    BRIEFING: [
      { t: T.heatSeen, text: 'Fire on level 1, north-east', src: 'D2 thermal', tone: 'heat' },
      { t: 34, text: 'East wing collapsed, no entry', src: 'D4 camera', tone: 'heat' },
      { t: T.personSeen, text: 'One person alive, level 2 south', src: 'D3 thermal + radar', tone: 'fix' },
      { t: T.rescan, text: 'Level 2 corridor: ceiling shifted, avoid', src: 'D4 re-scan', tone: 'heat' },
    ],
    PLAN: { from: T.route, until: T.reach },
    GUIDE: { ids: ['F1'], from: T.reach },
    WATCH_BRIEF: 'Follow the line.',
    EVENTS: rescueEvents(T, 'F1 and F2', 'the level 2 corridor'),
    STATS: (clock) => [
      [fmtClock(560 - clock(T.route)), 'minutes of map before the engine arrived'],
      ['0', 'maps merged'],
      [`${Math.round(T.collapseClock - T.rescanClock)} s`, 'of warning before the corridor fell'],
    ],
    GRAPH: {
      nodes, edges,
      penalty: (id, t) => (t >= T.heatSeen && (id === '1:N4' || id === '1:N12') ? 200 : 0) + (t >= T.heatSeen && id === '1:C12' ? 15 : 0),
      blocked: (e, t) => t >= T.rescan && ((e.a === '2:C-4' && e.b === '2:C4') || (e.a === '2:C4' && e.b === '2:C-4')),
    },
    INT_BAND: 3,
    inside: (p) => Math.abs(p[0]) < B.hx && Math.abs(p[2]) < B.hz && p[1] < B.floors * B.floorH + 0.3,
    doorDepth: (p) => Math.min(B.hx - Math.abs(p[0]), B.hz - Math.abs(p[2])),
    levelOf: (y) => Math.max(0, Math.min(B.floors - 1, Math.round((y - 0.4) / B.floorH))),
    INTRO_CAM: { p: [74, 42, 84], t: [0, 6, 0] },
  };
}

function rescue() {
  const base = hall();
  const TOTAL = 124;
  const T = {
    launch: 7, heatSeen: 27, doorAnchor: 20, personSeen: 43.5, gasSeen: 36, stairClear: 48, route: 50,
    anchors: 54, rescan: 63, engineArrives: 68, reach: 89, collapse: 95, out: 108,
    mayday: 1e9, f3Out: 1e9, rescanClock: 420, collapseClock: 664,
  };
  const FLY = 2.7;
  const station = (i) => [T.launch, -150 + i * 4, 34 + i * 2, 70 - i * 6];
  const DRONES = [
    { id: 'D1', role: 'Door B', anchorAt: T.anchors, anchorName: 'Hall west',
      keys: [station(0), [18, -6.3, FLY, 12.5], ...at(FLY, [[20.5, -6.3, 8], [23, -6, 3.5], [25, -6.5, -1], [27, -8.5, -4.5], [30, -10, -7.5], [33, -8, -3], [37, -5, 3], [42, -6.3, 6]]), [46, -6, 3.3, 2]],
      scans: [[19, 44, 6.6, 'int']] },
    { id: 'D2', role: 'Door A', anchorAt: T.anchors, anchorName: 'Hall south-east',
      keys: [station(1), [18, 15, FLY, -5], ...at(FLY, [[20.5, 11.4, -5], [23, 8.5, -2.5], [26, 7, 2.5], [29, 6, 6.6], [33, 6.5, 2], [37, 5, -2], [40.5, 6.5, -5.5], [43, 8.6, -8.2], [47, 8.2, -8]]), [51, 6, 3.3, 1.5]],
      scans: [[19.5, 48, 6.6, 'int']] },
    { id: 'D3', role: 'Roof light', anchorAt: T.anchors, anchorName: 'Hall centre',
      keys: [station(2), [18, 1, 14, -1], [22, 1, FLY, -1], ...at(FLY, [[25, -2, -6], [28, 2, -9], [31, 4, -5], [34, 0, 0], [38, -2, 2.5], [42, 1, -2]]), [46, 0, 3.3, 0]],
      scans: [[21, 44, 6.6, 'int']] },
    { id: 'D4', role: 'North window', anchorAt: null, patrolFrom: 52, rescan: [T.rescan, T.rescan + 7],
      keys: [station(3), [18, 0, FLY + 1, -16], ...at(FLY, [[21, 0, -10.6], [24, -5, -9.8], [27, 0, -10.2], [31, 5, -10], [35, 9.5, -10.4], [39, 10.4, -7], [44, 7, -6], [52, 4, -3], [58, 7, -3], [T.rescan - 1, 9.8, -5], [T.rescan + 8, 9.8, -5], [78, 6.5, -8.5], [T.collapse + 3, 6.5, -8.5], [104, 0, -4], [TOTAL, 0, -4]])],
      scans: [[20, TOTAL, 6.2, 'int']] },
  ];
  const f1 = at(0, [[70, -12, 13.5], [73, -6.3, 11], [74, -6.3, 9], [76, -6, 5], [78, -6, 2], [80.5, -2, 0.5], [83, 3, -1.5], [85.5, 4, -7], [88, 8.6, -8.3], [T.reach + 2, 8.6, -8.3],
    [94, 4, -7], [96.5, 3, -1.5], [99, -2, 0.5], [101.5, -6, 2], [104.5, -6.3, 7.5], [107, -6.3, 11.5], [T.out + 2, -10.5, 14]]);
  const f2 = f1.map(([t, x, y, z]) => [t + 1.1, x + 0.4, y, z + 0.9]);
  const f3 = at(0, [[71, -12.6, 14], [74.5, -6.9, 11], [75.5, -6.9, 9], [77.5, -6.8, 6], [80, -6.8, 1], [83, -7.6, -3.2], [102, -7.6, -3.2], [105, -6.8, 1], [108, -6.9, 9], [110.5, -9, 12.5]]);
  return {
    ...base,
    key: 'rescue', label: 'Hall rescue', colors: BEAM_COLORS, beams: true, lead: 'F1',
    TOTAL, T, DRONES,
    CREW: [
      { id: 'F1', role: 'Rescue team', keys: f1, air0: 300, airRate: 2.4 },
      { id: 'F2', role: 'Rescue team', keys: f2, air0: 300, airRate: 2.6 },
      { id: 'F3', role: 'Attack team', keys: f3, air0: 300, airRate: 2.9 },
    ],
    ENGINE: { id: 'E1', role: 'Engine 1', keys: [[58, -90, 0, 26], [T.engineArrives, -15, 0, 15.5]] },
    ENGINE_ARRIVAL_CLOCK: 470,
    PHASES: rescuePhases({
      call: 'Night. This hall is burning. One call, one address, and nobody knows what is inside.',
      enter: 'Both doors, a window, the roof light. Each drone takes a different way in and scans in its own colour.',
    }, [
      ['call', 0, 7, 0, 20, { p: [27, 30, 35], t: [0, 1.5, 0], orbit: 0.3 }],
      ['launch', 7, 18, 20, 150, { pov: 'D1', back: 12, up: 5, ahead: 22, tilt: -3 }],
      ['enter', 18, 24, 150, 190, { pov: 'D2', back: 4, up: 1.4, ahead: 9, tilt: -1 }],
      ['map', 24, 42, 190, 290, { p: [22, 36, 30], t: [0, 0.5, -1], orbit: 0.35 }],
      ['found', 42, 50, 290, 340, { pov: 'D2', back: 3, up: 4.5, ahead: 5, tilt: -4 }],
      ['tablet', 50, 60, 340, 400, { p: [0.5, 58, 4], t: [0, 0, 0] }],
      ['rescan', 60, 70, 400, 480, { pov: 'D4', back: 4, up: 0.5, ahead: 9, tilt: -0.4 }],
      ['in', 70, 92, 480, 640, { pov: 'F1', back: 3.6, up: 2.7, ahead: 11, tilt: -0.7 }, { select: 'F1' }],
      ['collapse', 92, 100, 640, 700, { pov: 'F1', rev: true, back: 6, up: 2.2, ahead: 10, tilt: 0 }],
      ['out', 100, TOTAL, 700, 780, { p: [-24, 4, 34], t: [-8, 1.5, 8], orbit: 0.25 }],
    ]),
    HAZARDS: [
      { id: 'fire', kind: 'heat', level: 0, box: [-12, -6.6, -11.7, -6], t: T.heatSeen, label: 'Fire' },
      { id: 'gas', kind: 'gas', level: 0, box: [3.8, 8.1, 4.6, 8.8], t: T.gasSeen, label: 'Gas cylinders' },
      { id: 'collapse', kind: 'collapse', level: 0, box: [9.3, 11.9, -6.6, -3.5], t: T.rescan, label: 'Ceiling shifted', t2: T.collapse, label2: 'Collapsed' },
    ],
    PERSON: { p: [9.4, 0, -9], t: T.personSeen, rescued: T.reach, carriedBy: 'F1', label: 'Person, alive' },
    ENTRANCES: base.ENTRANCES.map((e) => ({ ...e, t: 20.5 })),
    BRIEFING: [
      { t: T.heatSeen, text: 'Fire in the north-west corner', src: 'D1 thermal', tone: 'heat' },
      { t: T.gasSeen, text: 'Gas cylinders in the south-east bay', src: 'D2 camera', tone: 'gas' },
      { t: T.personSeen, text: 'One person alive, east side', src: 'D2 thermal + radar', tone: 'fix' },
      { t: T.rescan, text: 'Exit A: ceiling shifted, avoid', src: 'D4 re-scan', tone: 'heat' },
    ],
    PLAN: { from: T.route, until: T.reach },
    GUIDE: { ids: ['F1'], from: T.reach },
    WATCH_BRIEF: 'Follow the line.',
    EVENTS: rescueEvents(T, 'F1 and F2', 'the passage to exit A'),
    STATS: (clock) => [
      [fmtClock(470 - clock(T.route)), 'minutes of map before the engine arrived'],
      ['0', 'maps merged'],
      [`${Math.round(T.collapseClock - T.rescanClock)} s`, 'of warning before the passage fell'],
    ],
    GRAPH: {
      ...base.GRAPH,
      penalty: (id, t) => (t >= T.heatSeen && id === 'FIRE' ? 200 : 0) + (t >= T.heatSeen && (id === 'N1' || id === 'W') ? 14 : 0) + (t >= T.gasSeen && id === 'SEr' ? 80 : 0),
      blocked: (e, t) => t >= T.rescan && (e.a === 'E2' || e.b === 'E2'),
    },
  };
}


// =====================================================================================
// Scene 5: the swarm film. Ten chapters, shot for shot after the storyboard video:
// incident, alarm, entry, the drone, shared map, detection, briefing, change, rescue, summary.
// One level, seen mostly from above, so the map can be read like a plan.
// =====================================================================================
function swarm() {
  // Three levels like the mall: garage (level 0), shops on levels 1 and 2.
  const B = { hx: 28, hz: 12, floorH: 4.5, floors: 3 };
  const Y = (l) => l * B.floorH;
  const TOTAL = 92;
  const T = {
    launch: 10.2, onSite: 17.2, door: 21.5, mapStart: 33, mapDone: 46.5, heatSeen: 34, personSeen: 52, gasSeen: 1e9,
    stairClear: 1e9, doorAnchor: 18, route: 56, anchors: 74, rescan: 69, engineArrives: 72,
    collapse: 81.5, reach: 82.5, out: 85.6, mayday: 1e9, f3Out: 1e9, rescanClock: 440, collapseClock: 515,
  };
  const FLY = 2.6;
  const STATION_FIRE = [-130, 0, 140], HUB = [-130, 8, 140], EXT = [-36, 0, 10]; // drones live on the station roof
  const hp = (i) => [HUB[0] + (i - 1.5) * 3, HUB[1] + 0.8, HUB[2] + ((i % 2) - 0.5) * 3];
  // on the pad, then straight up, then over the city
  const hub = (i) => [[0, ...hp(i)], [T.launch, ...hp(i)], [11.8, hp(i)[0], HUB[1] + 14, hp(i)[2]]];
  const lv = (l, pts) => at(Y(l) + FLY, pts);
  const DRONES = [
    { id: 'D1', role: 'Drone A · garage', anchorAt: T.anchors, anchorName: 'Garage, west stairs',
      keys: [...hub(0), [T.onSite, -36, 4, 1], [19.5, -35, FLY, 0.5], [T.door, -28, FLY, 0], [23, -24, FLY, 0], [33, -24, FLY, 0],
        ...lv(0, [[35, -24, -5], [37.5, -12, -5], [40, 0, -5], [42, 12, -5], [44, 24, -5], [45.5, 24, 5], [47, 12, 5], [48.5, 0, 5], [50.5, 4, 7], [56, 4, 7], [74, -20, 2]])],
      scans: [[T.mapStart, TOTAL, 6.5, 'int']] },
    { id: 'D2', role: 'Drone B · level 1', anchorAt: T.anchors, anchorName: 'Level 1, west',
      keys: [...hub(1), [T.onSite, -6, Y(1) + 5, -16], [19.5, -6, Y(1) + 3, -14], [22, -6, Y(1) + FLY, -9.5], [33, -6, Y(1) + FLY, -9.5],
        ...lv(1, [[35, -16, -9], [37, -24, -5], [39, -24, 6], [41, -12, 6], [43, 0, 8], [44.5, 12, 6], [46, 22, 6], [47.5, 22, -6], [49.5, -2, -9], [56, -2, -9], [74, -20, 0]])],
      scans: [[T.mapStart, TOTAL, 6.5, 'int']] },
    { id: 'D3', role: 'Drone C · level 2', anchorAt: T.anchors, anchorName: 'Level 2, south',
      keys: [...hub(2), [T.onSite, -12, Y(2) + 5, 16], [19.5, -12, Y(2) + 3, 14], [22, -12, Y(2) + FLY, 9], [33, -12, Y(2) + FLY, 9],
        ...lv(2, [[35, -22, 9], [37, -24, 0], [39, -22, -9], [41, -12, -9], [43, -12, 5], [45, 0, 5], [47, 12, 5], [49.5, 15, 3], [56, 15, 3], [74, 8, 5]])],
      scans: [[T.mapStart, TOTAL, 6.5, 'int']] },
    { id: 'D4', role: 'Drone D · level 2', anchorAt: null, patrolFrom: 64, rescan: [T.rescan - 2, T.rescan + 3],
      keys: [...hub(3), [T.onSite, 34, Y(2) + 4, -5], [19.5, 33, Y(2) + FLY, -5], [22, 26, Y(2) + FLY, -5], [33, 26, Y(2) + FLY, -5],
        ...lv(2, [[35, 22, -9], [37, 10, -9], [39, 0, -9], [41, 2, -5], [43, 12, -5], [45, 22, 1], [47, 25, 8], [49.5, 22, -8], [56, 22, -8],
          [64, 0, -5], [67, 9, -5], [72, 12, -5], [75, 6, -5], [TOTAL, 2, -5]])],
      scans: [[T.mapStart, TOTAL, 6.5, 'int']] },
  ];
  // the crew: in at the west door, up the west stairs, along level 2 to the person, down the east stairs, out
  const f1 = [[72.6, -40, 0, 4], [74, -33, 0, 0.6], [75, -28, 0, 0], [76, -23, 0, 0], [77.6, -23, Y(2), 0.6], [78.2, -23, Y(2), 5], [79.2, -12, Y(2), 5],
    [80, -2, Y(2), 5], [80.8, 8, Y(2), 5], [81.5, 16, Y(2), 5], [82.1, 21, Y(2), 3], [T.reach, 21, Y(2), 0.4], [T.reach + 0.6, 21, Y(2), 0.4],
    [83.8, 24, Y(2), -5], [85, 24, 0, -5.4], [85.6, 31, 0, -5], [86.8, 36, 0, -5.5]];
  const f2 = f1.map(([t, x, y, z]) => [t + 0.45, x - 0.4, y, z + 1]);
  const f3 = f1.map(([t, x, y, z]) => [t + 0.9, x + 0.4, y, z - 1]);

  // routing graph: the same corridors on every level, stairs west (lobby) and east (end of the north corridor)
  const nodes = [], edges = [];
  const k = (l, n) => `${l}:${n}`;
  const PLAN = [['LW', -23, 0], ['TW', -23, -5], ['T1', -12, -5], ['T2', -2, -5], ['T3', 8, -5], ['T4', 16, -5], ['T5', 24, -5],
    ['BW', -23, 5], ['B1', -12, 5], ['B2', -2, 5], ['B3', 8, 5], ['B4', 16, 5], ['B5', 21, 3]];
  const bottom = 1.12; // slightly longer, so the north corridor is the first choice
  for (let l = 0; l < B.floors; l++) {
    for (const [n, x, z] of PLAN) nodes.push({ id: k(l, n), p: [x, Y(l), z] });
    for (const [a2, b2, m] of [['LW', 'TW'], ['TW', 'T1'], ['T1', 'T2'], ['T2', 'T3'], ['T3', 'T4'], ['T4', 'T5'],
      ['LW', 'BW', bottom], ['BW', 'B1', bottom], ['B1', 'B2', bottom], ['B2', 'B3', bottom], ['B3', 'B4', bottom], ['B4', 'B5', bottom]]) edges.push([k(l, a2), k(l, b2), m]);
    if (l) edges.push([k(l - 1, 'LW'), k(l, 'LW'), 2], [k(l - 1, 'T5'), k(l, 'T5'), 2]);
  }
  nodes.push({ id: 'P', p: [21, Y(2), 0] }, { id: 'XA', p: [-32, 0, 0], exit: 'A' }, { id: 'XB', p: [32, 0, -5], exit: 'B' });
  edges.push(['2:T5', 'P'], ['2:B5', 'P'], ['XA', '0:LW'], ['XB', '0:T5']);
  const cut = (e, a2, b2) => (e.a === a2 && e.b === b2) || (e.a === b2 && e.b === a2);

  const CANDIDATES = [
    { id: 'c2', p: [14, Y(2), -9], t: 48.9, check: [49.6, 52.2], by: ['D4', 'D3'], verdict: 'reject', label: 'Hot pipe' },
    { id: 'c3', p: [21, Y(2), 0], t: 49.2, check: [50, 52.6], by: ['D3', 'D4'], verdict: 'person', label: 'Person · 94%', target: true },
  ];
  const MALL = [0, 0, 0];
  const TOP = Y(2) + 3;
  const MARKS = [
    ...[[-20, Y(2), -8], [12, Y(1), -8], [-6, 0, 8], [20, Y(2), 6]].map(([x, y, z]) => ({ t0: 0, t1: T.mapStart + 2, p: [x, y + 1, z], text: '?', cls: 'mark-q' })),
    { t0: 6, t1: 10.2, p: [14, 9, 12], text: '112', cls: 'mark-phone', html: '<span class="ip-island"></span><span class="ip-status"><b>9:41</b><em></em></span><span class="ip-top"><small>Emergency call</small><b>112</b><em class="ip-calling">calling…</em></span><span class="ip-grid"><span class="ip-b"><i><svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></i><small>mute</small></span><span class="ip-b"><i><svg viewBox="0 0 24 24"><circle cx="7" cy="5" r="1.7"/><circle cx="12" cy="5" r="1.7"/><circle cx="17" cy="5" r="1.7"/><circle cx="7" cy="10" r="1.7"/><circle cx="12" cy="10" r="1.7"/><circle cx="17" cy="10" r="1.7"/><circle cx="7" cy="15" r="1.7"/><circle cx="12" cy="15" r="1.7"/><circle cx="17" cy="15" r="1.7"/><circle cx="12" cy="20" r="1.7"/></svg></i><small>keypad</small></span><span class="ip-b"><i><svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></i><small>audio</small></span><span class="ip-b"><i><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></i><small>add</small></span><span class="ip-b"><i><svg viewBox="0 0 24 24"><rect x="3" y="7" width="12" height="10" rx="2.5"/><path d="M15 11l6-3.5v9L15 13z"/></svg></i><small>FaceTime</small></span><span class="ip-b"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0z"/></svg></i><small>contacts</small></span></span><span class="ip-end"><svg viewBox="0 0 24 24"><path d="M3.5 13.5c4.6-4.4 12.4-4.4 17 0l-2.2 2.6-3.6-1.4V12a11 11 0 0 0-5.4 0v2.7l-3.6 1.4z"/></svg></span>' },
    { t0: 9.8, t1: 13, p: [STATION_FIRE[0] + 4, 2, STATION_FIRE[2] + 16], text: 'Fire brigade', cls: 'mark-alert' },
    { t0: 9.8, t1: 13, p: [HUB[0], HUB[1] + 18, HUB[2]], text: 'Drone swarm', cls: 'mark-fix' },
    { t0: 12.6, t1: 19, follow: 'D1', dy: 8, text: 'Swarm · straight line', cls: 'mark-fix' },
    { t0: 12.6, t1: 19, follow: 'E1', dy: 10, text: 'Truck · through traffic', cls: 'mark-alert' },
    { t0: T.onSite, t1: 19, p: [MALL[0], 4, MALL[2] - 20], text: 'Drones on site', cls: 'mark-fix' },
    { t0: 9.2, t1: 19, p: [STATION_FIRE[0], 0, STATION_FIRE[2] - 18], text: 'Fire station', cls: 'mark-place' },
    { t0: 12.6, t1: 19, p: [MALL[0], 0, MALL[2] + 22], text: 'Mall', cls: 'mark-place' },
    { t0: 19.5, t1: 26, p: [-28, 0.2, 4.5], text: 'Concrete · no GPS', cls: 'mark-info' },
    { t0: T.door, t1: 26, follow: 'D1', dy: 1.6, text: 'Position kept ✓', cls: 'mark-fix' },
    { t0: 36, t1: 48, p: [-27, Y(0) + 1.2, -12.6], text: 'Garage · A', cls: 'mark-place' },
    { t0: 36, t1: 48, p: [-27, Y(1) + 1.2, -12.6], text: 'Level 1 · B', cls: 'mark-place' },
    { t0: 36, t1: 48, p: [-27, Y(2) + 1.2, -12.6], text: 'Level 2 · C + D', cls: 'mark-place' },
    { t0: T.mapDone, t1: 48, p: [0, TOP + 2, -13.5], text: 'Map complete', cls: 'mark-fix' },
    { t0: 58.5, t1: T.rescan, p: [-6, TOP, -6], text: 'Route in', cls: 'mark-safe' },
    { t0: 60, t1: T.reach, p: [28, Y(1) + 2, -3], text: 'Way out', cls: 'mark-safe' },
    { t0: 66.5, t1: T.rescan + 2, p: [12, TOP + 1, -8], text: 'Moved since last scan', cls: 'mark-info' },
    { t0: T.rescan + 0.6, t1: 77, p: [0, TOP, 7.6], text: '→ New route', cls: 'mark-safe mark-big mark-solid' },
    { t0: T.rescan, t1: T.collapse + 1.5, p: [3, TOP, -5], text: '✕ Old route blocked', cls: 'mark-alert mark-big mark-solid-red' },
    { t0: T.reach - 0.4, t1: T.reach + 2.5, p: [21, TOP, 2.5], text: 'Reached', cls: 'mark-safe' },
    { t0: T.out - 0.4, t1: TOTAL, p: [33, 2, -8], text: 'Out · safe', cls: 'mark-safe' },
  ];
  return {
    key: 'swarm', label: 'Swarm', site: { kind: 'swarm' }, colors: BEAM_COLORS, beams: true, keepColors: true, lead: 'F1',
    film2: true, fog: [500, 1500], pointSize: 0.105, noSchematic: true,
    B, TOTAL, T, DRONES, HUB, STATION_FIRE, EXT, CANDIDATES, MARKS,
    HERO: { t: [26, 33], chip: 26.6 },
    TRACK: { accuracy: '±2 cm', door: T.door },
    DRONE_SPEC: [
      { t: 27.2, part: 'chip', h: 'Exact position', s: '±2 cm, indoors and out' },
      { t: 28.4, part: 'sensors', h: 'Sensors', s: 'Camera · thermal · radar' },
      { t: 29.5, part: 'link', h: 'Data link', s: 'Mesh to the swarm, syncs to the truck' },
      { t: 30.5, part: 'cage', h: 'Heat-proof', s: 'Shielded, caged' },
    ],
    CREW: [
      { id: 'F1', role: 'Rescue team', keys: f1, air0: 300, airRate: 2.2 },
      { id: 'F2', role: 'Rescue team', keys: f2, air0: 300, airRate: 2.4 },
      { id: 'F3', role: 'Rescue team', keys: f3, air0: 300, airRate: 2.6 },
    ],
    ENGINE: { id: 'E1', role: 'Truck 2', keys: [[6, STATION_FIRE[0], 0, 150], [T.launch, STATION_FIRE[0], 0, 150], [11, STATION_FIRE[0] + 3, 0, 160], [21, -40, 0, 160], [52, -40, 0, 34], [T.engineArrives, -40, 0, 4]] },
    ENGINE_ARRIVAL_CLOCK: 447,
    PHASES: [
      { id: 'incident', t0: 0, t1: 6, clock: [0, 15], title: 'Mall collapse. Fire.', short: 'Incident', xray: 0.3, rate: 1.7,
        caps: [[0, 'Fires on three levels. Nobody knows what is inside.']],
        cam: { p: [10, 44, 64], t: [0, 5, 0], p2: [8, 40, 58], t2: [0, 5, 0] } },
      { id: 'alarm', t0: 6, t1: 19, clock: [15, 150], title: 'The call', short: 'Call', xray: 0.45, rate: 1.45,
        caps: [[6, '112: the mall is on fire.'], [9.8, 'Truck and drones leave together.'], [13.4, 'Drones fly straight. Trucks drive.'], [T.onSite, 'Drones arrive first.']],
        cam: { seq: [
          [6, [22, 74, 60], [0, 4, 2]], [9, [18, 66, 54], [0, 4, 2]],
          [9.8, [-92, 34, 198], [-128, 8, 150]], [12.6, [-96, 46, 200], [-126, 12, 146]],
          [14, [-92, 350, 51], [-92, 0, 50]], [19, [-88, 370, 51], [-88, 0, 50]],
        ] } },
      { id: 'entry', t0: 19, t1: 26, clock: [150, 190], title: 'Through the door', short: 'Entry', panel: 'track', xray: 0.7, rate: 1.4,
        caps: [[19, 'In through doors and windows.'], [21.6, 'GPS lost. Position kept.']],
        cam: { p: [-42, 12, 14], t: [-27, 2, 1], p2: [-36, 9, 10.5], t2: [-25, 2, 0.5] } },
      { id: 'drone', t0: 26, t1: 33, clock: [190, 200], title: 'Inside every drone', short: 'The drone', panel: 'drone', xray: 0.7, rate: 0.85,
        caps: [[26, 'Small. Many. Cheap.'], [26.6, 'The chip: exact position, everywhere.'], [30.6, 'That is what lets them share one map.']],
        cam: { seq: [
          [26, [-16, 7.5, 9], [-24, 2.6, 0]], [28.2, [-19.8, 5.2, 4.6], [-24, 2.7, 0]],
          [30.4, [-21.4, 4.8, 3.2], [-24.05, 2.8, 0.1]], [33, [-21.6, 4.7, 3], [-24.05, 2.8, 0.1]],
        ] } },
      { id: 'map', t0: 33, t1: 48, clock: [200, 300], title: 'One shared map', short: 'Map', panel: 'map', xray: 1, rate: 2.8,
        caps: [[33, 'Four drones. One map.'], [40, 'No merging. No drift.'], [T.mapDone, 'One model. Colour = what changed.']],
        cam: { p: [-14, 50, 56], t: [-2, 5, 0], p2: [-8, 46, 52], t2: [-1, 5, 0] } },
      { id: 'detect', t0: 48, t1: 56, clock: [300, 340], title: 'Found', short: 'Found', panel: 'detect', xray: 1, rate: 1.6,
        caps: [[48, 'Two drones confirm each hit.'], [51.2, 'Hot pipe: rejected.'], [52.8, 'Thermal + radar: alive.']],
        cam: { seq: [[48, [14, 46, 50], [6, 5, 0]], [50.6, [16, 30, 32], [14, 7, 0]], [53.2, [25, 14.5, 8.5], [21, 9.3, 0]], [56, [24.4, 13.8, 7.6], [21, 9.3, 0]]] } },
      { id: 'brief', t0: 56, t1: 64, clock: [340, 400], title: 'Map before arrival', short: 'Briefing', panel: 'brief', tablet: true, xray: 1, rate: 1.9,
        caps: [[56, 'Briefing reaches the truck on the way.'], [60, 'Route in. Way out.']],
        cam: { p: [0, 54, 58], t: [0, 5, 1], p2: [0, 52, 56], t2: [0, 5, 1] } },
      { id: 'change', t0: 64, t1: 76, clock: [400, 470], title: 'The building moves', short: 'Change', panel: 'brief', xray: 1, rate: 2.3,
        caps: [[64, 'Re-scan of a known corridor.'], [T.rescan, 'Ceiling shifted. Corridor closed. New route.']],
        cam: { seq: [[64, [16, 38, 36], [8, 8, -2]], [69.5, [8, 46, 46], [3, 7, 0]], [71.6, [-18, 50, 60], [-14, 3, 2]], [76, [-14, 48, 58], [-12, 3, 2]]] } },
      { id: 'rescue', t0: 76, t1: 86, clock: [470, 560], title: 'Rescue', short: 'Rescue', panel: 'mayday', select: 'F1', xray: 1, rate: 1.5,
        caps: [[76, 'Follow the line.'], [T.collapse, 'It falls. Nobody inside.'], [T.reach + 0.8, 'Out.']],
        cam: { seq: [[76, [-6, 50, 54], [0, 5, 0]], [78.4, [-26, 15, 13], [-12, 9.6, 5]], [79.8, [-16, 15, 14], [-2, 9.6, 5]], [81.2, [12, 15, 17], [16, 9.5, 3]], [83, [27, 15, 12], [21, 9.5, 0.5]], [86, [8, 46, 52], [4, 5, 0]]] } },
      { id: 'summary', t0: 86, t1: TOTAL, clock: [560, 560], title: 'u-save', short: 'u-save', panel: 'end', xray: 1,
        caps: [[86, '']],
        cam: { p: [0, 58, 64], t: [0, 5, 0], p2: [0, 55, 61], t2: [0, 5, 0] } },
    ],
    HAZARDS: [
      // small fires spread over the building: rooms burn, corridors stay passable
      { id: 'fire', kind: 'heat', level: 2, box: [-16, -11, -3, 3], t: 0, label: 'Fire' },
      { id: 'fire2', kind: 'heat', level: 2, box: [-8, -4, -11.5, -8], t: 0, label: 'Fire', nolabel: true },
      { id: 'fire3', kind: 'heat', level: 2, box: [2, 6, 8, 11.5], t: 0, label: 'Fire', nolabel: true },
      { id: 'fire4', kind: 'heat', level: 1, box: [-13, -7, -2.6, 2.6], t: 0, label: 'Fire', nolabel: true },
      { id: 'fire5', kind: 'heat', level: 1, box: [14, 18, -11.5, -8], t: 0, label: 'Fire', nolabel: true },
      { id: 'fire6', kind: 'heat', level: 0, box: [12, 16, 7.5, 11], t: 0, label: 'Fire', nolabel: true },
      { id: 'rubble1', kind: 'collapse', level: 1, box: [1, 7, -6.5, 6.5], t: 4, label: 'Collapse' },
      { id: 'collapse', kind: 'collapse', level: 2, box: [9, 15, -6.4, -3.6], t: T.rescan, label: 'Danger · moving', t2: T.collapse, label2: 'Collapsed' },
    ],
    FIRE_POS: [-13.5, Y(2) + 1.5, 0], COLLAPSE_BOX: [9, 15, -6.5, -3.5, Y(2), Y(2) + 4],
    fireSize: 7, fireGlow: 0.7, noDroneTrails: true,
    PERSON: { p: [21, Y(2), 0], t: T.personSeen + 0.6, rescued: T.reach, carriedBy: 'F1', label: 'Person · alive' },
    ENTRANCES: [
      { id: 'A', name: 'Safe zone', p: [-28, 0, 0], axis: 'x', ok: true, t: 56, lab: [-33, 0.4, 3.2] },
      { id: 'B', name: 'Safe zone', p: [28, 0, -5], axis: 'x', ok: true, t: 56, lab: [33, 0.4, -1.8] },
    ],
    BRIEFING: [
      { t: 36, text: 'Fire · 6 spots on 3 levels', src: 'thermal', tone: 'heat' },
      { t: 38, text: 'Collapse · level 1', src: 'D2 camera', tone: 'heat' },
      { t: T.personSeen, text: '1 person alive · level 2', src: 'thermal + radar', tone: 'fix' },
      { t: T.personSeen, text: 'Hot pipe · rejected', src: 'D3 + D4', tone: 'gas' },
      { t: T.rescan, text: 'L2 corridor moving · avoid', src: 'D4 re-scan', tone: 'heat' },
    ],
    PLAN: { from: T.route, until: T.out, untilIn: T.reach, inExit: 'A', outExit: 'B' },
    WATCH_BRIEF: 'Follow the line.',
    EVENTS: [],
    GRAPH: {
      nodes, edges,
      penalty: () => 0,
      // the collapse cuts the garage and level 1 in two; later the level 2 north corridor moves
      blocked: (e, t) => (t >= 4 && [1].some((l) => cut(e, k(l, 'T2'), k(l, 'T3')) || cut(e, k(l, 'B2'), k(l, 'B3'))))
        || (t >= T.rescan && cut(e, '2:T3', '2:T4')),
    },
    INT_BAND: 2.2,
    inside: (p) => Math.abs(p[0]) < B.hx && Math.abs(p[2]) < B.hz && p[1] < B.floors * B.floorH + 0.3,
    doorDepth: (p) => Math.min(Math.hypot(p[0] + 28, p[2]), Math.hypot(p[0] - 28, p[2] + 5), B.hz - Math.abs(p[2]), B.hx - Math.abs(p[0])),
    levelOf: (y) => Math.max(0, Math.min(B.floors - 1, Math.round((y - 0.4) / B.floorH))),
    INTRO_CAM: { p: [36, 40, 58], t: [0, 5, 0] },
  };
}

// ---------- selection ----------
const hash = typeof location !== 'undefined' ? location.hash : '';
// Only the swarm film is offered. Earlier versions open only with an explicit
// #old-concept, #old-hall, #old-mall or #old-rescue (old links land on the film).
export const SCENES = [['swarm', 'Swarm']];
const pick = { concept, hall, mall, rescue, swarm };
const key = Object.keys(pick).find((k) => hash.replace('#', '') === `old-${k}`) || 'swarm';
export const SCENE = pick[key]();
export const DRONE_COLORS = SCENE.colors || DEFAULT_COLORS;
export const {
  B, TOTAL, T, PHASES, DRONES, CREW, ENGINE, HAZARDS, PERSON, ENTRANCES, BRIEFING, GRAPH, EVENTS,
  ENGINE_ARRIVAL_CLOCK, FIRE_POS, COLLAPSE_BOX, INT_BAND, WATCH_BRIEF, INTRO_CAM,
} = SCENE;
export const isInside = SCENE.inside;
export const levelOf = SCENE.levelOf;

// How far each drone's own map wanders without a shared frame (metres, illustrative).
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

// Anchors that exist at time t: parked drones, plus the patrol drone as a moving anchor.
const _a = [0, 0, 0];
export function anchorsAt(t) {
  const list = [];
  for (const d of DRONES) {
    const parked = d.anchorAt != null && t >= d.anchorAt;
    const moving = d.patrolFrom != null && t >= d.patrolFrom;
    if (!parked && !moving) continue;
    posAt(d.keys, t, _a);
    list.push({ id: d.id, p: [_a[0], _a[1], _a[2]], moving });
  }
  return list;
}

// Positioning model (simulated): which sources carry the fix, and the expected
// error (1 sigma, metres) for a unit at position p.
export function fixAt(kind, p, t, enteredAt) {
  const inside = isInside(p);
  const k = inside ? Math.min(1, SCENE.doorDepth(p) / 3) : 0; // 0 at the door, 1 fully inside
  const lvl = levelOf(p[1]);
  const inView = [];
  if (inside) {
    for (const a of anchorsAt(t)) {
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
  const mode = !inside ? 'Outdoor: RTK GNSS' : k < 1 ? 'Handover at the door' : n ? 'Indoor: anchored' : 'Indoor: dead reckoning';
  return { inside, k, sigma, w, anchors: inView, level: lvl, mode };
}
