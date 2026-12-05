// Scenarios: everything that happens, as data. All times are demo seconds and the
// mission is deterministic, so the timeline can be scrubbed freely.
// Two scenes share the same engine:
//   #hall     the scanned hall (photogrammetry), one level
//   #concept  a schematic three-level building
// The page picks one from the URL hash when it loads.

export const PRODUCT = 'LOTSE';
export const DRONE_COLORS = ['#58d5e8', '#f0a44b', '#b48cf2', '#7fd97a', '#f27a9b', '#e6dc6a'];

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
        cam: { p: [34, 30, 46], t: [-5, 4, 4] } },
      { id: 'interior', t0: 18, t1: 44, clock: [150, 260], title: 'One map', panel: 'map',
        body: 'The swarm flies in through both doors. Camera, thermal and radar from every drone are written straight into one shared map.',
        pos: 'GNSS drops at the door. Inertial, barometer, vision and UWB carry the same frame inside. No drift, nothing to merge.',
        cam: { p: [22, 36, 30], t: [0, 0.5, -1], orbit: 0.35 } },
      { id: 'briefing', t0: 44, t1: 54, clock: [260, 330], title: 'Briefing en route', short: 'Briefing', panel: 'brief',
        body: 'Still on the road, the crew already knows the room: where the fire is, where the casualty is, which door to take.',
        pos: 'The engine is in the same frame as the map.',
        cam: { p: [-30, 24, 34], t: [-3, 1, 1] } },
      { id: 'anchors', t0: 54, t1: 62, clock: [330, 380], title: 'Drones become anchors', short: 'Anchors', panel: 'fix',
        body: 'Scan done. The drones park at both doors and across the hall. They are now the positioning infrastructure.',
        pos: 'Nothing was installed in the building. Each parked drone is a UWB anchor at a known position.',
        cam: { p: [24, 27, 28], t: [1, 1, -1] } },
      { id: 'entry', t0: 62, t1: 84, clock: [380, 560], title: 'Crews go in', short: 'Entry', panel: 'fix',
        body: 'Firefighters walk through the door without losing their position. Their own sensors keep writing to the map.',
        pos: 'Handover at the door: GNSS fades out, UWB ranging to the anchors and inertial tracking take over.',
        cam: { p: [-22, 26, 32], t: [-2, 1, 0] } },
      { id: 'mayday', t0: 84, t1: 112, clock: [560, 720], title: 'Mayday', panel: 'mayday',
        body: 'The ceiling comes down in front of the nearest exit. A patrol drone sees it, the map changes, and the watch turns the firefighter around.',
        pos: 'The route can be trusted because the firefighter and the damage are located in the same frame.',
        cam: { p: [6, 40, 25], t: [1, 0, -1] } },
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
        cam: { p: [56, 46, 92], t: [-34, 9, 6] }, xray: 0 },
      { id: 'exterior', t0: 20, t1: 40, clock: [160, 240], title: 'One map', short: 'Exterior', panel: 'map',
        body: 'The swarm circles the building. Camera, thermal and radar from every drone are written straight into one shared map.',
        pos: 'Every measurement carries a trusted position. No drift, nothing to merge.',
        cam: { p: [50, 30, 60], t: [0, 5, 0], orbit: 0.5 }, xray: 0 },
      { id: 'interior', t0: 40, t1: 64, clock: [240, 330], title: 'Through the door', short: 'Interior', panel: 'map',
        body: 'Drones enter on three levels. They find gas on level 2, a person on level 2 and a clear north stairwell.',
        pos: 'GNSS drops at the door. Inertial, barometer, vision and UWB carry the same frame inside.',
        cam: { p: [42, 44, 50], t: [0, 5, 0] }, xray: 1 },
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
        cam: { p: [46, 36, 68], t: [5, 4, 1] }, xray: 1 },
      { id: 'mayday', t0: 108, t1: 138, clock: [630, 780], title: 'Mayday', panel: 'mayday',
        body: 'A ceiling fails behind firefighter 3. A patrol drone sees it, the map changes, and the watch shows the safest way out.',
        pos: 'The route can be trusted because the firefighter and the damage are located in the same frame.',
        cam: { p: [8, 58, -60], t: [1, 2, 1] }, xray: 1, cut: 1 },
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

// ---------- selection ----------
const hash = typeof location !== 'undefined' ? location.hash : '';
export const SCENE = hash.includes('concept') ? concept() : hall();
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
