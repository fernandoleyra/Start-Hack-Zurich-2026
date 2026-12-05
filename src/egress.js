// Safest-way-out routing: Dijkstra over a small graph of the building,
// with costs raised by whatever hazards the shared map knows at time t.
import { B, T } from './scenario.js';

const nodes = new Map();
const edges = [];
const key = (lvl, name) => `${lvl}:${name}`;

function add(lvl, name, x, z) { nodes.set(key(lvl, name), { id: key(lvl, name), lvl, name, p: [x, lvl * B.floorH, z], adj: [] }); }
function link(a, b, mult = 1) {
  const A = nodes.get(a), C = nodes.get(b);
  const len = Math.hypot(A.p[0] - C.p[0], A.p[1] - C.p[1], A.p[2] - C.p[2]) * mult;
  const e = { a, b, len };
  edges.push(e); A.adj.push({ to: b, e }); C.adj.push({ to: a, e });
}

const CX = [-16, -8, 0, 8, 16];
for (let l = 0; l < B.floors; l++) {
  for (const x of CX) add(l, `C${x}`, x, 0);
  for (const x of [-16, -8, 0, 8]) add(l, `N${x}`, x, -7);
  for (const x of [-8, 0, 8, 16]) add(l, `S${x}`, x, 7);
  add(l, 'SN', 16, -7); add(l, 'SS', -16, 7);
  for (let i = 0; i < CX.length - 1; i++) link(key(l, `C${CX[i]}`), key(l, `C${CX[i + 1]}`));
  for (const x of [-16, -8, 0, 8]) link(key(l, `N${x}`), key(l, `C${x}`));
  for (const x of [-8, 0, 8, 16]) link(key(l, `S${x}`), key(l, `C${x}`));
  link(key(l, 'SN'), key(l, 'C16')); link(key(l, 'SS'), key(l, 'C-16'));
  link(key(l, 'N-8'), key(l, 'N0')); link(key(l, 'N0'), key(l, 'N8')); link(key(l, 'N8'), key(l, 'SN'));
}
for (let l = 0; l < B.floors - 1; l++) {
  link(key(l, 'SN'), key(l + 1, 'SN'), 2); link(key(l, 'SS'), key(l + 1, 'SS'), 2);
}
nodes.set('XA', { id: 'XA', lvl: 0, name: 'Exit A', exit: 'A', p: [-25, 0, 0], adj: [] });
nodes.set('XB', { id: 'XB', lvl: 0, name: 'Exit B', exit: 'B', p: [8, 0, 16], adj: [] });
link('XA', '0:C-16'); link('XB', '0:S8');

function penalty(id, t) {
  let c = 0;
  if (t >= T.heatSeen) {
    if (id === '1:S-8' || id === '1:SS') c += 200;
    if (id === '1:C-16') c += 15;
    if (id === 'XA' || id === '0:C-16') c += 25;
  }
  if (t >= T.stairSmoke && id.endsWith(':SS')) c += 60;
  if (t >= T.gasSeen) { if (id === '2:N0') c += 80; if (id === '2:C0') c += 6; }
  return c;
}
function blocked(e, t) {
  if (t < T.rescan) return false; // the map only knows once someone has looked
  return (e.a === '1:C0' && e.b === '1:C8') || (e.a === '1:C8' && e.b === '1:C0');
}

export function nearestNode(p) {
  let best = null, bd = Infinity;
  for (const n of nodes.values()) {
    if (n.exit) continue;
    const d = Math.hypot(n.p[0] - p[0], (n.p[1] - p[1]) * 3, n.p[2] - p[2]);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// Returns { points: [[x,y,z]...], length, exit } from position p at time t.
export function routeOut(p, t) {
  const start = nearestNode(p);
  const dist = new Map(), prev = new Map(), done = new Set();
  dist.set(start.id, 0);
  for (;;) {
    let cur = null, cd = Infinity;
    for (const [id, d] of dist) if (!done.has(id) && d < cd) { cd = d; cur = id; }
    if (cur == null) return null;
    const n = nodes.get(cur);
    if (n.exit) {
      const ids = [];
      for (let id = cur; id; id = prev.get(id)) ids.unshift(id);
      const points = [[p[0], p[1], p[2]], ...ids.map((id) => nodes.get(id).p.slice())];
      // Drop the first node if walking to it means doubling back.
      if (points.length > 2) {
        const a = points[0], b = points[1], c = points[2];
        const viaB = Math.hypot(a[0] - b[0], a[2] - b[2]) + Math.hypot(b[0] - c[0], b[2] - c[2]);
        const direct = Math.hypot(a[0] - c[0], a[2] - c[2]);
        if (a[1] === c[1] && direct < viaB * 0.72 && Math.abs(a[1] - b[1]) < 0.5) points.splice(1, 1);
      }
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
      return { points, length, exit: n.exit };
    }
    done.add(cur);
    for (const { to, e } of n.adj) {
      if (done.has(to) || blocked(e, t)) continue;
      const nd = cd + e.len + penalty(to, t);
      if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, cur); }
    }
  }
}
