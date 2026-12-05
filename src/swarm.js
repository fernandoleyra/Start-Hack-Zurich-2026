// Visuals that only the swarm film needs: the city for the alarm shot, the mall's outer
// walls, the swarm's data links (to each other, then to the truck), the hero drone with its callouts,
// cross-checked detections, safe zones and the captions pinned in the scene.
// Everything is a function of demo time t, like the rest of the mission.
import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { SCENE, B, T, DRONES, DRONE_COLORS, ENGINE, posAt } from './scenario.js';
import { desaturate, interiorRects } from './site.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeVictim, makeFlames, animateFlames, hazardSign } from './figures.js';

const C = { fix: '#62d6ea', heat: '#ff6a3d', gas: '#f0c63a', safe: '#6fe08a', mayday: '#ff3347', bone: '#e9e6df', ash: '#9da1a3' };
const rng = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
const inWin = (t, a, b) => t >= a && t < b;

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createSwarm(scene, labelRoot, actors) {
  const root = new THREE.Group(); scene.add(root);
  const fx = new THREE.Group(); scene.add(fx); // everything hidden behind the intro text
  const glow = glowTexture();
  const lineMats = [];
  const sprite = (color, size, opacity = 0.9) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
    s.scale.setScalar(size); return s;
  };
  const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });

  // ---------- labels pinned in the scene ----------
  const labels = [];
  function label(cls, text) {
    const el = document.createElement('span');
    el.className = `tag ${cls}`; el.textContent = text; el.hidden = true;
    labelRoot.appendChild(el);
    const l = { el, p: new THREE.Vector3(), show: false, dy: -8 };
    labels.push(l); return l;
  }

  // ---------- the city (alarm shot) ----------
  const city = new THREE.Group(); root.add(city);
  const blockMat = desaturate(new THREE.MeshStandardMaterial({ color: '#5d5952', roughness: 1 }));
  const roadMat = new THREE.MeshBasicMaterial({ color: '#16181b' });
  const ROADS_X = [-340, -220, -40, 50, 140], ROADS_Z = [-140, -80, 40, 160, 240];
  const W = 10;
  for (const x of ROADS_X) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 380), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, 50); city.add(m); }
  for (const z of ROADS_Z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(480, W), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(-100, 0.03, z); city.add(m); }
  const r = rng(17);
  for (let i = 0; i < ROADS_X.length - 1; i++) for (let j = 0; j < ROADS_Z.length - 1; j++) {
    const x0 = ROADS_X[i] + 9, x1 = ROADS_X[i + 1] - 9, z0 = ROADS_Z[j] + 9, z1 = ROADS_Z[j + 1] - 9;
    const isMall = x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0;
    const isHub = x0 < SCENE.HUB[0] && x1 > SCENE.HUB[0] && z0 < SCENE.HUB[2] && z1 > SCENE.HUB[2];
    const isStation = x0 < SCENE.STATION_FIRE[0] && x1 > SCENE.STATION_FIRE[0] && z0 < SCENE.STATION_FIRE[2] && z1 > SCENE.STATION_FIRE[2];
    if (isMall) continue;
    const nx = Math.max(1, Math.round((x1 - x0) / 34)), nz = Math.max(1, Math.round((z1 - z0) / 30));
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      const cx = x0 + (a + 0.5) * (x1 - x0) / nx, cz = z0 + (b + 0.5) * (z1 - z0) / nz;
      if ((isHub && Math.hypot(cx - SCENE.HUB[0], cz - SCENE.HUB[2]) < 26) || (isStation && Math.hypot(cx - SCENE.STATION_FIRE[0], cz - SCENE.STATION_FIRE[2]) < 26)) continue;
      const w = (x1 - x0) / nx - 6 - r() * 6, d = (z1 - z0) / nz - 6 - r() * 6, h = 5 + r() * 14;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blockMat); m.position.set(cx, h / 2, cz); city.add(m);
    }
  }
  // drone pad on the fire station roof: the swarm leaves with the brigade
  {
    const [hx, hh, hz] = SCENE.HUB;
    const pad = new THREE.Mesh(new THREE.RingGeometry(5, 5.8, 48), basic(C.fix)); pad.rotation.x = -Math.PI / 2; pad.position.set(hx, hh + 0.06, hz); city.add(pad);
  }
  // fire station
  {
    const [sx, , sz] = SCENE.STATION_FIRE;
    const blk = new THREE.Mesh(new THREE.BoxGeometry(28, 8, 20), blockMat); blk.position.set(sx, 4, sz); city.add(blk);
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(28, 8, 20)), new THREE.LineBasicMaterial({ color: C.heat, transparent: true, opacity: 0.8 }));
    box.position.copy(blk.position); city.add(box);
  }
  // the truck's progress along the road: a heat-coloured line behind it
  const truckKeys = ENGINE.keys, truckPts = [];
  for (let t = truckKeys[0][0]; t <= truckKeys[truckKeys.length - 1][0] + 0.01; t += 0.25) { const p = posAt(truckKeys, t, [0, 0, 0]); truckPts.push(p[0], 0.4, p[2]); }
  const truckMat = new LineMaterial({ color: C.heat, linewidth: 4, transparent: true, opacity: 0.9, depthWrite: false }); lineMats.push(truckMat);
  const truckGeo = new LineGeometry(); truckGeo.setPositions(truckPts);
  const truckLine = new Line2(truckGeo, truckMat); truckLine.frustumCulled = false; fx.add(truckLine);
  // each drone's flight from the station to the mall: a line in its colour, drawn as it flies
  const flights = DRONES.map((d, i) => {
    const t0 = d.keys[0][0], t1 = SCENE.T.onSite, pts = [];
    for (let t = t0; t <= t1 + 0.01; t += 0.1) { const p = posAt(d.keys, t, [0, 0, 0]); pts.push(p[0], p[1], p[2]); }
    const m = new LineMaterial({ color: DRONE_COLORS[i], linewidth: 3, transparent: true, opacity: 0.9, depthWrite: false }); lineMats.push(m);
    const g2 = new LineGeometry(); g2.setPositions(pts);
    const l = new Line2(g2, m); l.frustumCulled = false; fx.add(l);
    return { l, t0, n: pts.length / 3 };
  });
  // emergency call: a ring pulsing round the mall
  const callRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.06, 96), basic(C.heat, 0.8)); callRing.rotation.x = -Math.PI / 2; callRing.position.y = 0.5; fx.add(callRing);

  // ---------- the mall: floor slab and outer walls (known before any scan) ----------
  const mall = new THREE.Group(); root.add(mall);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(B.hx * 2, B.hz * 2), new THREE.MeshBasicMaterial({ color: '#16191c' }));
  slab.rotation.x = -Math.PI / 2; slab.position.y = 0.015; mall.add(slab);
  // the shell: solid from outside before anyone knows the inside, see-through once mapped
  const HT = B.floors * B.floorH;
  const wallMat = desaturate(new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 1, transparent: true }));
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), m = new THREE.Mesh(new THREE.BoxGeometry(len, HT, 0.45), wallMat);
    m.position.set((x0 + x1) / 2, HT / 2, (z0 + z1) / 2); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.renderOrder = 1; mall.add(m);
  };
  // storey lines and faint slabs, so the three levels read even before they are scanned
  const storeyMat = new THREE.LineBasicMaterial({ color: C.ash, transparent: true, opacity: 0.55 });
  const slabMat = new THREE.MeshBasicMaterial({ color: '#2a2e33', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  for (let l = 1; l <= B.floors; l++) {
    const y = l * B.floorH;
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-B.hx, -B.hz], [B.hx, -B.hz], [B.hx, B.hz], [-B.hx, B.hz]].map(([x, z]) => new THREE.Vector3(x, y, z))), storeyMat);
    mall.add(ring);
    if (l < B.floors) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(B.hx * 2, B.hz * 2), slabMat); s2.rotation.x = -Math.PI / 2; s2.position.y = y - 0.02; mall.add(s2); }
  }
  wall(-B.hx, -B.hz, B.hx, -B.hz); wall(-B.hx, B.hz, B.hx, B.hz);
  wall(-B.hx, -B.hz, -B.hx, -1.6); wall(-B.hx, 1.6, -B.hx, B.hz);
  wall(B.hx, -B.hz, B.hx, -6.6); wall(B.hx, -3.4, B.hx, B.hz);

  // ---------- data links: the swarm shares one map between drones; the truck carries the base
  // station and syncs the full map when it arrives (a short briefing reaches it on the way) ----------
  const station = new THREE.Group(); // kept for structure; the truck is the station now
  {
    const box = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 2.2), new THREE.MeshStandardMaterial({ color: '#c9ccce', roughness: 0.8 })); box.position.y = 0.8;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 8), basic(C.bone)); mast.position.y = 3;
    const tip = sprite(C.fix, 2.4); tip.position.y = 4.5;
    station.add(box, mast, tip);
  }
  const stationRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.12, 64), basic(C.fix, 0.8)); stationRing.rotation.x = -Math.PI / 2; fx.add(stationRing);
  const stationLab = label('mark mark-fix mark-big mark-sync', 'Truck 2 · map synced'); stationLab.dy = -14;
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DRONES.length * 6), 3));
  const linkCol = new Float32Array(DRONES.length * 6);
  DRONES.forEach((d, i) => { const c = new THREE.Color(DRONE_COLORS[i]); for (let k = 0; k < 2; k++) linkCol.set([c.r, c.g, c.b], i * 6 + k * 3); });
  linkGeo.setAttribute('color', new THREE.BufferAttribute(linkCol, 3));
  const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false }));
  links.frustumCulled = false; fx.add(links);

  // ---------- safe zones at both doors ----------
  const zones = SCENE.ENTRANCES.map((e) => {
    const g = new THREE.Group(); g.position.set(e.p[0] + Math.sign(e.p[0]) * 4.6, 0.06, e.p[2]);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), basic(C.safe, 0.14)); fill.rotation.x = -Math.PI / 2;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5, 0.01, 5)), new THREE.LineBasicMaterial({ color: C.safe }));
    g.add(fill, edge); fx.add(g); return g;
  });

  // ---------- detections: candidates seen by several drones ----------
  const dashMat = new THREE.LineDashedMaterial({ color: C.gas, dashSize: 0.6, gapSize: 0.45, transparent: true, opacity: 0.85, depthWrite: false });
  const cands = SCENE.CANDIDATES.map((c) => {
    const g = new THREE.Group(); g.position.set(c.p[0], c.p[1] + 0.3, c.p[2]); fx.add(g);
    const halo = sprite('#ffb347', 5, 0.8); halo.position.y = 0.6;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.55, 40), basic(C.gas, 0.8)); ring.rotation.x = -Math.PI / 2;
    const mark = new THREE.Group();
    if (c.verdict === 'person' && !c.target) {
      const v = makeVictim(); v.scale.setScalar(1.3); mark.add(v);
    } else if (c.verdict === 'reject') {
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.25), basic(C.ash)); bar.rotation.y = a; bar.position.y = 0.4; mark.add(bar); }
    }
    g.add(halo, ring, mark);
    const lines = c.by.map(() => { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]); const l = new THREE.Line(geo, dashMat); l.frustumCulled = false; fx.add(l); return l; });
    const lab = label(c.verdict === 'reject' ? 'tag-haz mark-reject' : 'tag-haz tag-person', c.label); lab.p.set(c.p[0], c.p[1] + 2.8, c.p[2]);
    return { ...c, g, halo, ring, mark, lines, lab };
  });

  // ---------- close-up of drone D1: numbered callouts on its parts ----------
  const callouts = (SCENE.DRONE_SPEC || []).map((sp, i) => { const l = label('mark-call', String(i + 1)); l.part = sp.part; l.t = sp.t; return l; });
  const chipLab = label('mark mark-chip', 'Position chip · tracked ±2 cm');

  // ---------- the merged map: every scan becomes one clay model ----------
  const clayMat = new THREE.MeshStandardMaterial({ color: '#b9a690', roughness: 0.95, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const clayFloor = new THREE.MeshStandardMaterial({ color: '#8f8270', roughness: 1, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const clayEdge = new THREE.LineBasicMaterial({ color: '#d8c8b2', transparent: true, opacity: 0, depthWrite: false });
  const clay = new THREE.Group(); root.add(clay);
  {
    const { walls, floors } = interiorRects();
    const wg = walls.map((w) => {
      const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), h = w.y1 - w.y0;
      const g2 = new THREE.BoxGeometry(len, h, 0.22);
      g2.rotateY(-Math.atan2(w.z1 - w.z0, w.x1 - w.x0)); g2.translate((w.x0 + w.x1) / 2, w.y0 + h / 2, (w.z0 + w.z1) / 2);
      return g2;
    });
    const wm = mergeGeometries(wg); clay.add(new THREE.Mesh(wm, clayMat));
    clay.add(new THREE.LineSegments(new THREE.EdgesGeometry(wm, 30), clayEdge));
    for (const f2 of floors) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(f2.x1 - f2.x0, f2.z1 - f2.z0), clayFloor);
      m.rotation.x = -Math.PI / 2; m.position.set((f2.x0 + f2.x1) / 2, f2.y, (f2.z0 + f2.z1) / 2); clay.add(m);
    }
  }

  // ---------- threats: flames in the fire, hazard signs over collapses ----------
  const threats = SCENE.HAZARDS.map((h) => {
    const [x0, x1, z0, z1] = h.box, y0 = h.level * B.floorH;
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2); root.add(g);
    if (h.kind === 'heat') {
      // small, scattered flames: readable, not a wall of colour
      const n = Math.max(4, Math.round((x1 - x0) * (z1 - z0) / 4));
      const f = makeFlames(x1 - x0 - 0.8, z1 - z0 - 0.8, n, 3 + h.id.length * 7); f.scale.set(0.55, 0.5, 0.55); g.add(f); g.userData.flames = f;
    }
    const sign = hazardSign(h.kind === 'heat' ? 0 : 2.6); sign.position.y = 4.3; if (h.kind !== 'heat') g.add(sign);
    return { ...h, g, sign };
  });

  // ---------- captions pinned in the scene ----------
  const marks = (SCENE.MARKS || []).map((m) => { const lab = label(`mark ${m.cls}`, m.text); if (m.html) lab.el.innerHTML = m.html; return { ...m, lab }; });

  const tmp = new THREE.Vector3(), dpos = [0, 0, 0], v = new THREE.Vector3();
  return {
    update(t, dt, wall, intro, xray = 0) {
      fx.visible = !intro;
      wallMat.opacity = 1 - 0.86 * xray; wallMat.depthWrite = xray < 0.05;
      // alarm: pulse and the truck's road so far
      const call = inWin(t, 6, 10.5);
      callRing.visible = call;
      if (call) { const k = ((t - 6) * 0.9) % 1; callRing.scale.setScalar(14 + k * 26); callRing.material.opacity = 0.8 * (1 - k); }
      const tk = Math.max(0, Math.min(truckPts.length / 3 - 1, Math.floor((t - truckKeys[0][0]) / 0.25)));
      truckLine.visible = t >= truckKeys[0][0] && t < 76; truckLine.geometry.instanceCount = tk;
      for (const f of flights) { f.l.visible = t > f.t0 && t < 19.5; f.l.geometry.instanceCount = Math.max(0, Math.min(f.n - 1, Math.floor((t - f.t0) / 0.1))); }
      // links: drone-to-drone mesh while mapping; drone-to-truck once the truck is on site
      const live = t >= T.mapStart, arrived = t >= T.engineArrives;
      const truck = actors.byId.E1.p, tx = truck[0], ty = truck[1] + 3.6, tz = truck[2];
      const syncK = arrived ? (t - T.engineArrives) : -1;
      stationRing.visible = false; // no sync moment on screen: it only adds noise
      if (stationRing.visible) { const k = (syncK * 0.9) % 1; stationRing.position.set(tx, 0.2, tz); stationRing.scale.setScalar(3 + k * 14); stationRing.material.opacity = 0.85 * (1 - k); }
      stationLab.show = false;
      stationLab.el.textContent = 'Truck 2 on site · map synced';
      stationLab.p.set(tx, ty + 2, tz);
      const lp = linkGeo.attributes.position.array; let n = 0;
      const P = DRONES.map((d) => posAt(d.keys, t, [0, 0, 0]));
      DRONES.forEach((d, i) => {
        if (!live || t >= 80) return;
        const a = P[i], b = arrived ? [tx, ty, tz] : P[(i + 1) % P.length];
        lp.set([a[0], a[1], a[2], b[0], b[1], b[2]], i * 6); n = i + 1;
      });
      linkGeo.setDrawRange(0, n * 2); linkGeo.attributes.position.needsUpdate = true;
      links.visible = false; // data links are not shown links.material.opacity = arrived && syncK < 3 ? 0.9 : 0.3 + 0.2 * Math.sin(wall * 5);
      // safe zones
      zones.forEach((z) => { z.visible = t >= 56; });
      // detections
      for (const c of cands) {
        const on = t >= c.t;
        c.g.visible = on; c.lab.show = on && t >= c.check[1] && t < (c.target ? c.check[1] : 64);
        if (!on) { c.lines.forEach((l) => { l.visible = false; }); continue; }
        const done = t >= c.check[1];
        const pulse = 0.5 + 0.5 * Math.sin(wall * 6 + c.p[0]);
        c.halo.material.opacity = done ? (c.verdict === 'reject' ? Math.max(0, 0.5 - (t - c.check[1]) * 0.15) : 0.35) : 0.55 + 0.35 * pulse;
        c.ring.visible = !done; c.ring.scale.setScalar(1 + pulse * 0.3);
        c.mark.visible = done && !(c.verdict === 'reject' && t > 60);
        c.lines.forEach((l, i) => {
          const vis = inWin(t, c.check[0], c.check[1] + 0.6);
          l.visible = vis; if (!vis) return;
          const d = actors.byId[c.by[i]]; const a = l.geometry.attributes.position.array;
          a[0] = d.p[0]; a[1] = d.p[1]; a[2] = d.p[2]; a[3] = c.p[0]; a[4] = c.p[1] + 0.8; a[5] = c.p[2];
          l.geometry.attributes.position.needsUpdate = true; l.computeLineDistances();
        });
      }
      dashMat.dashSize = 0.6; // keep the dashes fixed in size
      // close-up callouts on D1's parts
      const d1 = actors.byId.D1, body = d1.body; body.updateMatrixWorld(true);
      const [h0, h1] = SCENE.HERO.t, near = inWin(t, h0, h1);
      for (const l of callouts) { l.show = near && t >= l.t; if (l.show) { l.p.copy(body.userData.parts[l.part]).applyMatrix4(body.matrixWorld); l.dy = 0; } }
      chipLab.show = near && t >= SCENE.HERO.chip;
      if (chipLab.show) { chipLab.p.copy(body.userData.parts.chip).applyMatrix4(body.matrixWorld); chipLab.dy = -34; }
      actors.focus = near ? 'D1' : null;
      // merged clay map
      const mk = intro ? 0 : Math.min(1, Math.max(0, (t - (T.mapDone - 0.5)) / 2.5));
      clay.visible = mk > 0.01; clayMat.opacity = 0.42 * mk; clayFloor.opacity = 0.22 * mk; clayEdge.opacity = 0.7 * mk;
      // threats
      for (const h of threats) {
        h.g.visible = t >= h.t && !intro;
        if (h.g.userData.flames) animateFlames(h.g.userData.flames, wall);
        if (h.g.userData.roof) animateFlames(h.g.userData.roof, wall + 1.3);
        h.sign.material.opacity = 0.75 + 0.25 * Math.sin(wall * 5);
      }
      // captions
      for (const m of marks) {
        let on = inWin(t, m.t0, m.t1);
        if (m.until != null && t >= m.until) on = false;
        m.lab.show = on;
        if (!on) continue;
        if (m.follow) { const u = actors.byId[m.follow]; m.lab.p.set(u.p[0], u.p[1] + (m.dy || 0), u.p[2]); m.lab.dy = -14; }
        else { m.lab.p.set(...m.p); m.lab.dy = -6; }
      }
    },
    layout(camera, w, h, intro) {
      for (const l of labels) {
        if (l.show && !intro) {
          v.copy(l.p).project(camera);
          if (v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05) {
            l.el.hidden = false;
            l.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h + (l.dy || 0)).toFixed(1)}px)`;
            continue;
          }
        }
        l.el.hidden = true;
      }
    },
    resize(w, h) { for (const m of lineMats) m.resolution.set(w, h); },
  };
}
