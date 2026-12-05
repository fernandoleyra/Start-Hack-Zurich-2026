// Safest-way-out routing: Dijkstra over the scene's graph, with costs raised by
// whatever hazards the shared map knows at time t.
import { GRAPH } from './scenario.js';

const nodes = new Map();
for (const n of GRAPH.nodes) nodes.set(n.id, { ...n, adj: [] });
for (const [a, b, mult = 1] of GRAPH.edges) {
  const A = nodes.get(a), C = nodes.get(b);
  const e = { a, b, len: Math.hypot(A.p[0] - C.p[0], A.p[1] - C.p[1], A.p[2] - C.p[2]) * mult };
  A.adj.push({ to: b, e }); C.adj.push({ to: a, e });
}

function nearestNode(p) {
  let best = null, bd = Infinity;
  for (const n of nodes.values()) {
    if (n.exit) continue;
    const d = Math.hypot(n.p[0] - p[0], (n.p[1] - p[1]) * 3, n.p[2] - p[2]);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// Returns { points: [[x,y,z]...], length, exit } from position p at time t.
// only: restrict to one exit id (e.g. 'A'); other exits are treated as walls.
export function routeOut(p, t, only) {
  const start = nearestNode(p);
  const dist = new Map([[start.id, 0]]), prev = new Map(), done = new Set();
  for (;;) {
    let cur = null, cd = Infinity;
    for (const [id, d] of dist) if (!done.has(id) && d < cd) { cd = d; cur = id; }
    if (cur == null) return null;
    const n = nodes.get(cur);
    if (n.exit && only && n.exit !== only) { done.add(cur); continue; }
    if (n.exit) {
      const ids = [];
      for (let id = cur; id; id = prev.get(id)) ids.unshift(id);
      const points = [[p[0], p[1], p[2]], ...ids.map((id) => nodes.get(id).p.slice())];
      // Skip the first node when walking to it would mean doubling back.
      if (points.length > 2) {
        const a = points[0], b = points[1], c = points[2];
        const viaB = Math.hypot(a[0] - b[0], a[2] - b[2]) + Math.hypot(b[0] - c[0], b[2] - c[2]);
        if (a[1] === c[1] && Math.abs(a[1] - b[1]) < 0.5 && Math.hypot(a[0] - c[0], a[2] - c[2]) < viaB * 0.72) points.splice(1, 1);
      }
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
      return { points, length, exit: n.exit };
    }
    done.add(cur);
    for (const { to, e } of n.adj) {
      if (done.has(to) || GRAPH.blocked(e, t)) continue;
      const nd = cd + e.len + GRAPH.penalty(to, t);
      if (nd < (dist.get(to) ?? Infinity)) { dist.set(to, nd); prev.set(to, cur); }
    }
  }
}
