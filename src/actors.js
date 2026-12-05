// Everything that moves or marks something in the scene: drones, crew, engine,
// hazards, anchors, UWB links, tracks, the way out. All driven by update(t).
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import {
  B, T, SCENE, DRONES, CREW, ENGINE, HAZARDS, PERSON, ENTRANCES, DRONE_COLORS, FIRE_POS,
  posAt, fixAt, isInside, anchorsAt, clockAt, ENGINE_ARRIVAL_CLOCK, fmtClock,
} from './scenario.js';
import { routeOut } from './egress.js';
import { makeDrone, animateDrone, makeFirefighter, makeTruck, animateTruck, makeVictim } from './figures.js';
const FIG = !!SCENE.film2; // recognisable figures instead of abstract markers
export const DRONE_SCALE = 1.7, CREW_SCALE = 1.25;

const C = { fix: '#62d6ea', heat: '#ff6a3d', gas: '#f0c63a', safe: '#6fe08a', mayday: '#ff3347', bone: '#e9e6df' };
const TRAIL_DT = 0.25;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createActors(scene, labelRoot, renderer) {
  const glow = glowTexture();
  const lineMats = [];
  const fat = (color, width, opts = {}) => {
    const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity: opts.opacity ?? 0.8, depthWrite: false, dashed: !!opts.dashed, dashSize: 0.9, gapSize: 0.6 });
    lineMats.push(m); return m;
  };
  const groups = { tracks: new THREE.Group(), hazards: new THREE.Group(), links: new THREE.Group(), units: new THREE.Group() };
  for (const g of Object.values(groups)) scene.add(g);

  // ----- labels (DOM, projected each frame) -----
  const labels = [];
  function label(cls, text) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = `tag ${cls}`; el.textContent = text; el.hidden = true;
    labelRoot.appendChild(el);
    const l = { el, p: new THREE.Vector3(), show: false, dy: 0 };
    labels.push(l); return l;
  }

  // ----- units -----
  const units = [];
  const sprite = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
    s.scale.setScalar(size); return s;
  };
  function trail(keys, color, width, from, opacity = 0.6) {
    const t0 = Math.max(from, keys[0][0]), t1 = keys[keys.length - 1][0];
    const n = Math.max(2, Math.ceil((t1 - t0) / TRAIL_DT) + 1), arr = new Float32Array(n * 3), p = [0, 0, 0];
    for (let i = 0; i < n; i++) { posAt(keys, t0 + i * TRAIL_DT, p); arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1] + 0.15; arr[i * 3 + 2] = p[2]; }
    const geo = new LineGeometry(); geo.setPositions(arr);
    const line = new Line2(geo, fat(color, width, { opacity }));
    line.renderOrder = 5; line.frustumCulled = false; groups.tracks.add(line);
    return { line, t0, n };
  }

  DRONES.forEach((d, i) => {
    const g = new THREE.Group();
    const tint = SCENE.beams ? DRONE_COLORS[i] : C.fix;
    const body = FIG ? makeDrone(tint) : new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: '#f4f6f7' }));
    if (FIG) body.scale.setScalar(DRONE_SCALE);
    const arms = FIG ? new THREE.Object3D() : new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 6, 20), new THREE.MeshBasicMaterial({ color: '#cfd6da' }));
    arms.rotation.x = Math.PI / 2;
    const halo = sprite(tint, 2.6);
    if (FIG) halo.material.opacity = 0.35;
    const plumb = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 0)]),
      new THREE.LineBasicMaterial({ color: '#b9c2c8', transparent: true, opacity: 0.28, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.42, 40), new THREE.MeshBasicMaterial({ color: C.fix, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false;
    const sweep = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: SCENE.beams ? 0.09 : 0.045, depthWrite: false, wireframe: true }));
    // scan beam: a soft cone under the drone in its own colour
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.geometry.translate(0, -0.5, 0); beam.visible = false;
    g.add(body, arms, halo, plumb, ring, sweep, beam); g.renderOrder = 6; groups.units.add(g);
    units.push({ ...d, kind: 'drone', index: i, color: DRONE_COLORS[i], tint, g, body, arms, halo, plumb, ring, sweep, beam, p: [0, 0, 0],
      lab: label('tag-drone', d.id), trail: trail(d.keys, tint, SCENE.beams ? 1.6 : 1, d.keys[1][0] - 0.5, SCENE.noDroneTrails ? 0 : 0.3), enteredAt: null, state: {} });
  });

  CREW.forEach((c) => {
    const g = new THREE.Group();
    let bodyMat = new THREE.MeshBasicMaterial({ color: C.bone });
    let body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.95, 4, 10), bodyMat); body.position.y = 0.85;
    if (FIG) { body = makeFirefighter(); body.scale.setScalar(CREW_SCALE); bodyMat = body.userData.gear; }
    const halo = sprite(C.bone, 2.2); halo.position.y = 0.9;
    if (FIG) halo.material.opacity = 0.25;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: C.bone, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.1;
    const edge = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 40), new THREE.MeshBasicMaterial({ color: C.bone, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.11;
    g.add(body, halo, disc, edge); groups.units.add(g);
    const enteredAt = c.keys.find((k) => isInside([k[1], k[2], k[3]]))?.[0] ?? null;
    units.push({ ...c, kind: 'crew', g, body, bodyMat, halo, disc, edge, p: [0, 0, 0], heading: 0,
      lab: label('tag-crew', c.id), trail: trail(c.keys, C.bone, 2.4, 0), enteredAt, state: {} });
  });

  {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#7d2a26' });
    const box = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.5, 2.5), mat); box.position.set(-1.3, 1.85, 0);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 2.5), new THREE.MeshBasicMaterial({ color: '#96332d' })); cab.position.set(2.6, 1.6, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 2.2), new THREE.MeshBasicMaterial({ color: '#1c2226' })); glass.position.set(3.76, 2.0, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 1.1), new THREE.MeshBasicMaterial({ color: '#b9bdc0' })); top.position.set(-1.3, 3.25, 0);
    const beacon = sprite('#6fa8ff', 3.2); beacon.position.set(2.6, 2.9, 0);
    if (FIG) { const truck = makeTruck(); g.add(truck); g.userData.truck = truck; } else g.add(box, cab, glass, top, beacon);
    groups.units.add(g);
    units.push({ ...ENGINE, kind: 'engine', g, beacon, p: [0, 0, 0], lab: label('tag-engine', 'E1'), state: {} });
  }
  const byId = Object.fromEntries(units.map((u) => [u.id, u]));
  for (const u of units) u.lab.el.addEventListener('click', () => api.onSelect?.(u.id));

  // ----- hazards -----
  const gasBox = HAZARDS.find((h) => h.kind === 'gas');
  const hz = HAZARDS.map((h) => {
    const [x0, x1, z0, z1] = h.box, y0 = h.level * B.floorH;
    const col = h.kind === 'heat' ? C.heat : h.kind === 'gas' ? C.gas : C.mayday;
    const geo = new THREE.BoxGeometry(x1 - x0, 3.3, z1 - z0);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false }));
    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false }));
    const g = new THREE.Group(); g.add(fill, wire); g.position.set((x0 + x1) / 2, y0 + 1.68, (z0 + z1) / 2); g.renderOrder = 4;
    groups.hazards.add(g);
    const lab = label(`tag-haz tag-${h.kind}`, h.label); lab.p.set((x0 + x1) / 2, y0 + 3.6, (z0 + z1) / 2);
    return { ...h, g, fill, wire, lab };
  });
  const fireGlow = sprite(C.heat, SCENE.fireSize || 14); fireGlow.position.set(...FIRE_POS); groups.hazards.add(fireGlow);
  const fireLight = new THREE.PointLight(C.heat, 0, 60, 1.6); fireLight.position.set(FIRE_POS[0], FIRE_POS[1], FIRE_POS[2] + (B.floors > 1 ? 5.5 : 0)); scene.add(fireLight);

  const person = new THREE.Group();
  {
    const m = FIG ? makeVictim() : new THREE.Mesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    if (FIG) m.scale.setScalar(1.3); else m.position.y = 1;
    const s = sprite('#ffffff', FIG ? 2.6 : 4); s.position.y = FIG ? 0.4 : 1; if (FIG) s.material.opacity = 0.45;
    const r = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.22, 36), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.12;
    person.add(m, s, r); person.userData.ring = r; person.position.set(...PERSON.p); groups.hazards.add(person);
  }
  const personLab = label('tag-haz tag-person', PERSON.label || 'Casualty'); personLab.p.set(PERSON.p[0], PERSON.p[1] + 2.6, PERSON.p[2]);

  const doors = ENTRANCES.map((e) => {
    const col = e.ok ? C.safe : C.heat;
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(e.axis === 'x' ? 0.4 : 2.6, 2.6, e.axis === 'x' ? 2.6 : 0.4)), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthWrite: false }));
    frame.position.set(e.p[0], 1.3, e.p[2]); frame.renderOrder = 5; groups.hazards.add(frame);
    const lab = label(`tag-door ${e.ok ? 'tag-safe' : 'tag-heat'}`, `Entrance ${e.id}`); lab.p.set(...e.lab);
    return { ...e, frame, lab };
  });

  // ----- UWB links -----
  const MAX_LINKS = 48;
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_LINKS * 6), 3));
  const linkLines = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: C.fix, transparent: true, opacity: 0.5, depthWrite: false }));
  linkLines.frustumCulled = false; linkLines.renderOrder = 5; groups.links.add(linkLines);

  // ----- way out -----
  const routes = new Map(); // id -> { line, sig }
  const routeMat = fat(C.safe, 5, { opacity: 0.95, dashed: true });
  const routeSolid = fat(C.safe, 5, { opacity: 0.95 });
  const routeOld = fat(C.mayday, 7, { opacity: 0.95, dashed: true }); // the route that was just blocked
  let oldRoute = null;
  function setRoute(id, r, mat = routeMat) {
    let slot = routes.get(id);
    if (!r) { if (slot) { scene.remove(slot.line); slot.line.geometry.dispose(); routes.delete(id); } return; }
    const flat = []; for (const p of r.points) flat.push(p[0], p[1] + 0.35, p[2]);
    if (!slot) { slot = { line: new Line2(new LineGeometry(), mat) }; slot.line.renderOrder = 7; slot.line.frustumCulled = false; scene.add(slot.line); routes.set(id, slot); }
    slot.line.geometry.dispose(); slot.line.geometry = new LineGeometry(); slot.line.geometry.setPositions(flat);
    slot.line.computeLineDistances();
  }

  // ----- per-frame -----
  const manualMayday = new Set();
  const v = new THREE.Vector3(), prev = [0, 0, 0];
  let routeClock = 0;
  const api = {
    units, byId, groups, labels, manualMayday, focus: null, onSelect: null, selected: null, showLabels: true, showRoutes: true, showHazards: true, intro: false, cut: 2,
    maydayActive(id, t) {
      if (id === 'F3' && t >= T.mayday && t < T.f3Out) return true;
      return manualMayday.has(id);
    },
    // a crew that is being led along the planned route (no emergency)
    guided(id, t) { const g = SCENE.GUIDE; return !!g && g.ids.includes(id) && t >= g.from; },
    update(t, realDt, wall) {
      const show = !api.intro;
      groups.units.visible = show; groups.hazards.visible = show && api.showHazards; groups.links.visible = show; groups.tracks.visible = show;
      fireLight.visible = show;
      const anchors = anchorsAt(t);
      let nLinks = 0; const lp = linkGeo.attributes.position.array;
      const link = (a, b) => { if (nLinks >= MAX_LINKS) return; lp.set([a[0], a[1], a[2], b[0], b[1], b[2]], nLinks * 6); nLinks++; };

      for (const u of units) {
        const first = u.keys[0][0];
        const live = t >= first;
        posAt(u.keys, t, u.p);
        u.g.visible = live;
        u.g.position.set(u.p[0], u.p[1], u.p[2]);
        u.lab.show = live;
        const sel = api.selected === u.id;
        u.lab.el.classList.toggle('is-selected', sel);

        if (u.kind === 'drone') {
          if (u.enteredAt == null) u.enteredAt = u.keys.find((k) => isInside([k[1], k[2], k[3]]))?.[0] ?? Infinity;
          const fix = fixAt('drone', u.p, t, u.enteredAt);
          const anchored = u.anchorAt != null && t >= u.anchorAt;
          const scan = u.scans.find((s) => t >= s[0] && t <= s[1]);
          const inside = fix.inside;
          let status = 'At station';
          if (t >= T.launch) status = 'En route';
          if (t >= u.keys[1][0]) status = u.idle || 'Holding';
          if (scan) status = scan[3] === 'ext' ? 'Scanning exterior' : u.patrolFrom != null ? 'Patrol' : 'Scanning interior';
          if (anchored) status = `Anchor: ${u.anchorName}`;
          if (u.rescan && t >= u.rescan[0] && t < u.rescan[1]) status = 'Re-scan';
          u.state = { fix, status, anchored, scanning: !!scan };
          u.arms.rotation.z = wall * 9;
          if (FIG) {
            animateDrone(u.body, wall, api.focus === u.id ? 1 : 0);
            u.halo.visible = api.focus !== u.id;
            posAt(u.keys, t + 0.25, prev); const dx = prev[0] - u.p[0], dz = prev[2] - u.p[2];
            if (dx * dx + dz * dz > 0.002) u.body.rotation.y = Math.atan2(dx, dz);
          }
          u.ring.visible = anchored; u.ring.position.y = -0.5;
          const pulse = 1 + 0.18 * Math.sin(wall * 3 + u.index);
          u.ring.scale.setScalar(anchored ? pulse : 1);
          const merged = T.mapDone != null && t > T.mapDone + 1; // after the merge only change gets colour
          u.sweep.visible = !!scan && !anchored && !merged;
          if (scan) u.sweep.scale.setScalar(scan[2] * (0.25 + 0.06 * Math.sin(wall * 5 + u.index)));
          u.halo.material.color.set(sel && !anchored ? '#ffffff' : u.tint);
          u.beam.visible = !!SCENE.beams && !!scan && !anchored && !merged;
          if (u.beam.visible) { const hgt = Math.max(1.5, u.p[1] - (inside ? fix.level * B.floorH : 0)); u.beam.scale.set(hgt * 0.85 + 1.2, hgt, hgt * 0.85 + 1.2); u.beam.material.opacity = 0.13 + 0.05 * Math.sin(wall * 6 + u.index); }
          u.halo.scale.setScalar(sel ? 4.2 : anchored ? 3.4 : 2.6);
          const floorY = inside ? fix.level * B.floorH : 0;
          u.plumb.scale.y = Math.max(0.01, u.p[1] - floorY);
          u.plumb.visible = !anchored && t >= u.keys[1][0] - 1;
          u.lab.dy = -16;
          u.lab.el.textContent = anchored ? `${u.id} anchor` : u.id;
          u.lab.el.classList.toggle('is-anchor', anchored);
          if (SCENE.beams) { const st = u.lab.el.style; st.borderColor = u.tint; st.color = anchored ? '' : u.tint; st.background = anchored ? u.tint : ''; u.ring.material.color.set(u.tint); }
          u.trail.line.geometry.instanceCount = Math.max(0, Math.min(u.trail.n - 1, Math.floor((t - u.trail.t0) / TRAIL_DT)));
        } else if (u.kind === 'crew') {
          const onEngine = t < first;
          if (onEngine) { u.g.visible = false; u.lab.show = false; }
          const fix = fixAt('crew', u.p, t, u.enteredAt);
          const last = u.keys[u.keys.length - 1][0];
          const out = t >= last && !fix.inside;
          const mayday = api.maydayActive(u.id, t) && fix.inside;
          posAt(u.keys, Math.max(first, t - 0.4), prev);
          const dx = u.p[0] - prev[0], dz = u.p[2] - prev[2];
          if (dx * dx + dz * dz > 0.003) u.heading = Math.atan2(dx, -dz);
          const airT = Math.max(0, Math.min(t, last) - (u.enteredAt ?? first));
          const air = Math.max(20, u.air0 - airT * u.airRate); // bar
          const gb = gasBox?.box;
          const gas = !!gb && fix.inside && fix.level === gasBox.level && t >= gasBox.t && u.p[0] > gb[0] - 2 && u.p[0] < gb[1] + 2 && u.p[2] > gb[2] - 2 && u.p[2] < gb[3] + 4;
          let status = onEngine ? `On engine, arrives in ${fmtClock(Math.max(0, ENGINE_ARRIVAL_CLOCK - clockAt(t)))}` : fix.inside ? `Level ${fix.level}` : out ? 'Out, safe' : 'On scene';
          if (fix.inside && gas) status = `Level ${fix.level}, gas warning`;
          if (mayday) status = 'MAYDAY';
          u.state = { fix, status, air, gas, mayday, onEngine, out };
          const col = mayday ? C.mayday : gas ? C.gas : C.bone;
          u.bodyMat.color.set(FIG && !mayday && !gas ? '#c4ad7e' : col);
          if (FIG && dx * dx + dz * dz > 0.003) u.body.rotation.y = Math.atan2(dx, dz); u.halo.material.color.set(col); u.disc.material.color.set(col); u.edge.material.color.set(col);
          const r = Math.max(0.5, fix.sigma * 2); // 2 sigma, true scale, with a visible minimum
          u.disc.scale.setScalar(r); u.edge.scale.setScalar(r);
          u.halo.scale.setScalar(mayday ? 3.4 + Math.sin(wall * 8) * 0.9 : sel ? 3.2 : 2.2);
          u.lab.dy = -22;
          u.lab.el.textContent = mayday ? `${u.id} MAYDAY` : u.id;
          u.lab.el.classList.toggle('is-mayday', mayday);
          u.trail.line.geometry.instanceCount = Math.max(0, Math.min(u.trail.n - 1, Math.floor((t - u.trail.t0) / TRAIL_DT)));
          if (fix.inside && live) for (const a of fix.anchors) link([u.p[0], u.p[1] + 1.2, u.p[2]], a.p);
        } else {
          u.beacon.material.opacity = 0.5 + 0.5 * Math.sin(wall * 14);
          if (FIG) {
            animateTruck(u.g.userData.truck, wall);
            posAt(u.keys, t + 0.3, prev); const p0 = posAt(u.keys, t - 0.3, [0, 0, 0]);
            const dx = prev[0] - p0[0], dz = prev[2] - p0[2];
            if (dx * dx + dz * dz > 0.01) u.g.userData.truck.rotation.y = Math.atan2(-dz, dx);
          }
          u.state = { fix: fixAt('engine', u.p, t), status: t >= T.engineArrives ? 'On scene' : live ? 'Approaching' : `Arrives in ${fmtClock(Math.max(0, ENGINE_ARRIVAL_CLOCK - clockAt(t)))}` };
          u.lab.dy = -26;
        }
        u.lab.p.set(u.p[0], u.p[1] + (u.kind === 'drone' ? 0.6 : u.kind === 'crew' ? 2 : 4), u.p[2]);
      }
      // anchor mesh: parked drones range each other through the stairwell
      const parked = anchors.filter((a) => !a.moving);
      for (let i = 0; i < parked.length; i++) for (let j = i + 1; j < parked.length; j++) {
        const a = parked[i].p, b = parked[j].p;
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 4 && Math.abs(a[1] - b[1]) < 6) link(a, b);
        else if (Math.abs(a[1] - b[1]) < 1 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 30) link(a, b);
      }
      linkGeo.setDrawRange(0, nLinks * 2); linkGeo.attributes.position.needsUpdate = true;
      linkLines.material.opacity = 0.35 + 0.15 * Math.sin(wall * 6);

      // hazards
      for (const h of hz) {
        const on = t >= h.t && h.level <= api.cut;
        h.g.visible = on && !(FIG && h.kind === 'heat'); h.lab.show = on && !h.nolabel; // film: flames only, no orange box
        if (!on) continue;
        const fresh = Math.exp(-(t - h.t) * 0.6);
        const breathe = h.kind === 'heat' ? 0.05 * Math.sin(wall * 4) : 0;
        h.fill.material.opacity = (h.kind === 'collapse' ? 0.22 : 0.14) + breathe + fresh * 0.3;
        if (h.label2) h.lab.el.textContent = t >= h.t2 ? h.label2 : h.label;
      }
      const fireK = Math.min(1, 0.55 + t / 160);
      fireGlow.material.opacity = (0.13 + 0.04 * Math.sin(wall * 7) + 0.03 * Math.sin(wall * 13)) * fireK * (SCENE.fireGlow || 1);
      fireLight.intensity = 180 * fireK * (0.8 + 0.2 * Math.sin(wall * 9)) * Math.min(1, SCENE.fireGlow || 1);
const carrier = PERSON.carriedBy && t >= PERSON.rescued ? byId[PERSON.carriedBy] : null;
      const pOn = t >= PERSON.t && (t < PERSON.rescued || !!carrier) && api.cut >= 2;
      person.visible = pOn && !carrier; personLab.show = pOn;
      if (carrier) { personLab.p.set(carrier.p[0], carrier.p[1] + 3.4, carrier.p[2]); personLab.el.textContent = carrier.state.out ? 'Survivor out' : 'Survivor'; }
      else { personLab.p.set(PERSON.p[0], PERSON.p[1] + 2.6, PERSON.p[2]); personLab.el.textContent = PERSON.label || 'Casualty'; }
      const beat = (wall * 0.9) % 1; // pulsing marker
      person.userData.ring.scale.setScalar(SCENE.beams ? 0.6 + beat * 2.4 : 1 + 0.25 * Math.sin(wall * 4));
      person.userData.ring.material.opacity = SCENE.beams ? 0.9 * (1 - beat) : 0.8;
      for (const d of doors) { const on = t >= d.t; d.frame.visible = on; d.lab.show = on; d.lab.el.textContent = d.name || `Entrance ${d.id}`; }

      // ways out (recomputed a few times per second: cheap, and it follows the map)
      routeClock += realDt;
      if (routeClock > 0.15) {
        routeClock = 0;
        for (const u of units) {
          if (u.kind !== 'crew') continue;
          const want = api.showRoutes && (u.state.mayday || api.guided(u.id, t)) && !api.intro;
          const r = u.g.visible && u.state.fix.inside ? routeOut(u.p, t) : null;
          u.route = r;
          setRoute(u.id, want ? r : null);
        }
      }
      // the planned way in and out, from the person to the best exit the map knows
      const plan = SCENE.PLAN;
      if (routeClock === 0) {
        const on = !!plan && t >= plan.from && t < plan.until && !api.intro;
        api.plan = plan && t >= plan.from ? routeOut(PERSON.p, t, plan.outExit) : null;
        setRoute('plan', on ? api.plan : null);
        if (plan?.inExit) {
          // the way in: from the entrance to the person, drawn solid
          const inOn = t >= plan.from && t < plan.untilIn && !api.intro;
          api.planIn = t >= plan.from ? routeOut(PERSON.p, t, plan.inExit) : null;
          setRoute('planIn', inOn ? api.planIn : null, routeSolid);
          // reroute: the old way in stays on screen in red until the corridor falls
          if (!oldRoute && T.rescan) oldRoute = routeOut(PERSON.p, T.rescan - 0.05, plan.inExit);
          setRoute('planOld', !api.intro && t >= T.rescan && t < T.collapse + 1.5 ? oldRoute : null, routeOld);
        }
      }
      routeMat.dashOffset = -wall * 2.2;
      routeOld.dashOffset = -wall * 3;
      // the new route flashes bold for a few seconds after the reroute
      const fresh = T.rescan != null && t >= T.rescan && t < T.rescan + 6 && !api.intro;
      routeSolid.linewidth = fresh ? 9 + 4 * Math.sin(wall * 8) : 5;
      routeSolid.color.set(fresh && Math.sin(wall * 8) > 0 ? '#c8ffd6' : C.safe);
    },
    // Project labels to the screen.
    layout(camera, w, h) {
      for (const l of labels) {
        const on = l.show && api.showLabels && !api.intro;
        if (on) {
          v.copy(l.p).project(camera);
          if (v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05) {
            l.el.hidden = false;
            l.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h + (l.dy || -8)).toFixed(1)}px)`;
            continue;
          }
        }
        l.el.hidden = true;
      }
    },
    resize(w, h) { for (const m of lineMats) m.resolution.set(w, h); },
    showAllTracks() { for (const u of units) if (u.trail) u.trail.line.geometry.instanceCount = u.trail.n - 1; },
  };
  return api;
}
