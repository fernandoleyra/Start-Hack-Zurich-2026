import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SCENE, SCENES, PHASES, posAt, TOTAL, T, BRIEFING, EVENTS, WATCH_BRIEF, INTRO_CAM, ENGINE_ARRIVAL_CLOCK, phaseAt, clockAt, fmtClock } from './scenario.js';
import { createSite, loadSiteModel, sampleMeshes, sampleInterior, look } from './site.js';
import { buildCloud, stamp } from './cloud.js';
import { createActors } from './actors.js';
import { createSwarm } from './swarm.js';
import { routeOut } from './egress.js';
import { INTRO, OUTRO, BRAND, TEAM, ASSUMPTIONS, SOURCES, FAQ } from './deck.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const canvas = $('gl');
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const ease = (cur, goal, dt, rate) => cur + (goal - cur) * (1 - Math.exp(-dt * rate));
const isScan = SCENE.site.kind === 'scan';
const LEAD = SCENE.lead || 'F3';
const FILM = !!SCENE.beams;
const FILM2 = !!SCENE.film2;
const N = INTRO.length;
if (/^#(concept|hall|mall|rescue)$/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0f11');
scene.fog = new THREE.Fog('#0d0f11', ...(SCENE.fog || [140, 420]));
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 2400);
camera.position.set(...INTRO_CAM.p);
const controls = new OrbitControls(camera, canvas);
controls.target.set(...INTRO_CAM.t);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.499; controls.minDistance = 3; controls.maxDistance = 900;
scene.add(new THREE.HemisphereLight('#dfe6ee', '#2a2c2f', 1.5));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(40, 70, 50); scene.add(sun);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.6, 0.9));
composer.addPass(new OutputPass());

// ---------- world ----------
const site = createSite(scene);
const actors = createActors(scene, $('labels'), renderer);
const swarmFx = FILM2 ? createSwarm(scene, $('labels'), actors) : null;
let cloud = null;
function setCloud(shellPts, interiorPts) {
  cloud = buildCloud(shellPts, interiorPts);
  if (isScan) cloud.mat.uniforms.uSize.value = 0.05;
  if (SCENE.pointSize) cloud.mat.uniforms.uSize.value = SCENE.pointSize;
  scene.add(cloud.points);
}
if (isScan) {
  // The photogrammetry: seen from outside its near walls and ceiling are culled, so the
  // room reads like a model with the lid off. Every vertex lights up when a drone sees it.
  // VITE_SCAN_URL lets a host that cannot serve .glb files point at the scan elsewhere.
  loadSiteModel(import.meta.env.VITE_SCAN_URL || `./site/${SCENE.site.file}`, SCENE.site.file, { raw: true, dollhouse: true, reveal: true }).then((obj) => {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.geometry.attributes.position, n = src.count, pos = new Float32Array(n * 3), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
      o.geometry.setAttribute('aReveal', new THREE.BufferAttribute(stamp(pos, new Float32Array(n).fill(1)).reveal, 1));
    });
    site.setShell(obj, false);
    setCloud(new Float32Array(0), sampleMeshes(obj, 42000, 0.06, (nrm) => nrm.y > -0.35));
  }).catch((err) => { console.error(err); showBanner('The scan could not be loaded.', 'heat'); });
} else {
  setCloud(sampleMeshes(site.shell, 80000), sampleInterior(64000));
}

// ---------- state ----------
const state = { ch: 0, t: 0, playing: false, phase: -1, selected: LEAD, localMaps: false, drift: 0, xray: 0, xrayGoal: 0, cut: 2, gain: 0.3, reveal: 1, storyT0: null, ox: 0, oy: 0, speed: 1 };
const P = PHASES.length, E = OUTRO.length;
const inIntro = () => state.ch < N || state.ch >= N + P; // text chapters: intro and closing
const chapter = () => (state.ch < N ? INTRO[state.ch] : OUTRO[state.ch - N - P]);
actors.selected = state.selected;

// ---------- camera ----------
const cam = { tween: null, follow: null, selFollow: false, pov: null, shot: null, dir: new THREE.Vector2(1, 0) };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
// Direction a unit is travelling at time t. When it is standing still, look back, then ahead.
const _a = [0, 0, 0], _b = [0, 0, 0], _p = [0, 0, 0], _h = new THREE.Vector2();
function heading(u, t, out) {
  for (const off of [0, -2, -5, -10, -20, 4, 10]) {
    posAt(u.keys, t + off + 0.8, _a); posAt(u.keys, t + off - 0.8, _b);
    const dx = _a[0] - _b[0], dz = _a[2] - _b[2], l = Math.hypot(dx, dz);
    if (l > 0.25) { out.set(dx / l, dz / l); return true; }
  }
  return false;
}
function goCam(c) {
  cam.selFollow = false; controls.autoRotate = false; cam.pov = null; cam.shot = null;
  // a shot: the camera glides from (p, t) to (p2, t2) over the step, framed for any screen shape
  if (c.p2 || c.seq) { cam.shot = c; cam.follow = null; cam.tween = null; return; }
  if (c.pov) {
    cam.pov = c; cam.follow = null; cam.tween = null;
    const u = actors.byId[c.pov];
    if (u && heading(u, state.t, _h)) cam.dir.copy(_h);
    return;
  }
  if (c.follow) { cam.follow = c; cam.tween = null; return; }
  cam.follow = null;
  const p1 = new THREE.Vector3(...c.p), t1 = new THREE.Vector3(...c.t);
  if (isScan && !inIntro()) p1.sub(t1).multiplyScalar(1.14).add(t1); // room for the headline
  cam.tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1, t1, k: 0, orbit: c.orbit };
}
function updateCamera(dt) {
  if (cam.tween) {
    const tw = cam.tween; tw.k = Math.min(1, tw.k + dt / 1.7);
    const e = smooth(0, 1, tw.k);
    camera.position.lerpVectors(tw.p0, tw.p1, e); controls.target.lerpVectors(tw.t0, tw.t1, e);
    if (tw.k >= 1) { if (tw.orbit) { controls.autoRotate = true; controls.autoRotateSpeed = tw.orbit; } cam.tween = null; }
  } else if (cam.shot) {
    const c = cam.shot, ph = PHASES[phaseAt(state.t)];
    // a shot is either a glide (p -> p2) or a sequence of keyframes [t, position, target]
    const keys = c.seq || [[ph.t0, c.p, c.t], [ph.t1, c.p2, c.t2]];
    let i = 0; while (i < keys.length - 2 && state.t >= keys[i + 1][0]) i++;
    const [ka, kb] = [keys[i], keys[i + 1]], k = smooth(ka[0], kb[0], state.t);
    tmpB.set(ka[2][0] + (kb[2][0] - ka[2][0]) * k, ka[2][1] + (kb[2][1] - ka[2][1]) * k, ka[2][2] + (kb[2][2] - ka[2][2]) * k);
    tmpA.set(ka[1][0] + (kb[1][0] - ka[1][0]) * k, ka[1][1] + (kb[1][1] - ka[1][1]) * k, ka[1][2] + (kb[1][2] - ka[1][2]) * k);
    tmpA.sub(tmpB).multiplyScalar(Math.max(1, 1.5 / camera.aspect)).add(tmpB); // narrow screens step back
    const r = 1 - Math.exp(-dt * (c.seq ? 4 : 2.6));
    camera.position.lerp(tmpA, r); controls.target.lerp(tmpB, r);
  } else if (cam.pov) {
    // first-person style: ride behind a unit and look where it is heading
    const c = cam.pov, u = actors.byId[c.pov];
    posAt(u.keys, state.t, _p);
    if (heading(u, state.t, _h)) { cam.dir.lerp(_h, 1 - Math.exp(-dt * 2.2)); if (cam.dir.lengthSq() > 1e-4) cam.dir.normalize(); }
    const s = c.rev ? -1 : 1, d = cam.dir;
    tmpA.set(_p[0] - d.x * c.back * s, _p[1] + (c.up || 0), _p[2] - d.y * c.back * s);
    tmpB.set(_p[0] + d.x * c.ahead * s, _p[1] + (c.tilt || 0), _p[2] + d.y * c.ahead * s);
    const k = 1 - Math.exp(-dt * (c.rate || 2.4));
    camera.position.lerp(tmpA, k); controls.target.lerp(tmpB, k);
  } else if (cam.follow) {
    const u = actors.byId[cam.follow.follow];
    tmpA.set(u.p[0] + cam.follow.off[0], u.p[1] + cam.follow.off[1], u.p[2] + cam.follow.off[2]);
    tmpB.set(u.p[0] + cam.follow.look[0], u.p[1] + cam.follow.look[1], u.p[2] + cam.follow.look[2]);
    const k = 1 - Math.exp(-dt * 2.2);
    camera.position.lerp(tmpA, k); controls.target.lerp(tmpB, k);
  } else if (cam.selFollow) {
    const u = actors.byId[state.selected];
    if (u && u.g.visible) {
      tmpA.set(u.p[0], u.p[1] + 1, u.p[2]).sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 2.5));
      controls.target.add(tmpA); camera.position.add(tmpA);
    }
  }
  controls.update();
}
controls.addEventListener('start', () => { cam.tween = null; cam.follow = null; cam.pov = null; cam.shot = null; controls.autoRotate = false; });

// ---------- intro chapters ----------
const intro = $('intro');
function setLocal(local) {
  state.localMaps = local;
  document.querySelectorAll('[data-mode]').forEach((b) => { const on = (b.dataset.mode === 'local') === local; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
  const lede = intro.querySelector('[data-idea]');
  const c = chapter();
  if (lede && c?.kind === 'idea') lede.textContent = local ? c.off : c.on;
  refreshUI(true);
}
const stat = (s) => `<div class="stat"><b>${s.n}</b><p>${s.l}</p><small>${s.s}</small></div>`;
const switchHtml = '<div class="switch" role="group" aria-label="Positioning"><button type="button" data-mode="local">Today: drift</button><button type="button" data-mode="shared">Known position</button></div>';
// A photo slot that shows a placeholder until the image file exists.
function photoCard(ph) {
  const f = el('div', 'photo', `<span>${ph.alt}</span>`);
  const img = new Image(); img.alt = '';
  const cap = ph.name ? el('p', 'photo-name', ph.name) : null;
  img.addEventListener('load', () => f.replaceChildren(img, ...(cap ? [cap] : [])));
  img.src = ph.src;
  return f;
}
// TAM / SAM / SOM as nested circles, areas roughly to scale, bottom-aligned
function ringsSvg(rings) {
  const R = [100, 64, 30], cx = 110, base = 210;
  const lab = (r, i) => {
    const y = i === 2 ? base - R[2] : base - 2 * R[i] + (i ? 20 : 24);
    return `<text x="${cx}" y="${y - (i === 2 ? 9 : 0)}" class="k k${i}">${r.k}</text><text x="${cx}" y="${y + (i === 2 ? 6 : 16)}" class="n n${i}">${r.n}</text>${r.w ? `<text x="${cx}" y="${y + (i === 2 ? 15 : 27)}" class="w w${i}">${r.w}</text>` : ''}`;
  };
  return `<svg class="rings" viewBox="0 0 220 214" aria-hidden="true">${rings.map((r, i) => `<circle cx="${cx}" cy="${base - R[i]}" r="${R[i]}" class="r${i}"/>`).join('')}
    ${rings.map(lab).join('')}</svg>`;
}
// growth bars: one hue, the first and last value labelled, nothing else
function growthSvg(g) {
  const W = 300, H = 170, pad = 22, bw = 34, max = Math.max(...g.bars.map((b) => b[1]));
  const step = (W - bw) / (g.bars.length - 1);
  const bars = g.bars.map(([yr, v], i) => {
    const h = (v / max) * (H - pad * 2), x = i * step, y = H - pad - h, end = i === 0 || i === g.bars.length - 1;
    return `<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="2" class="${end ? 'hi' : ''}"/>
      ${end ? `<text x="${x + bw / 2}" y="${y - 7}" class="v">${g.unit === '$B' ? '$' : ''}${v.toFixed(1)}B</text>` : ''}
      <text x="${x + bw / 2}" y="${H - 6}" class="yr">${String(yr).slice(2)}</text>`;
  }).join('');
  return `<svg class="growth" viewBox="0 0 ${W} ${H}" aria-hidden="true">${bars}</svg>`;
}
// Edge slide pictures: four map pieces, each a different size and shape, one per drone colour.
// Today they drift apart and tilt. u-save: they tile one floor plan, and one room pulses red (it moved).
const EDGE_COLS = ['#3fd9f5', '#ff4fd0', '#f7e04a', '#5fe98a'];
// polygons in the 200 x 140 plan; together they cover it exactly
const EDGE_P = [
  { pts: [[0, 0], [120, 0], [120, 50], [70, 50], [70, 85], [0, 85]], c: [42, 38] },                       // L-shape
  { pts: [[120, 0], [200, 0], [200, 70], [120, 50]], c: [162, 28] },                                       // slanted quad
  { pts: [[0, 85], [70, 85], [70, 50], [120, 50], [120, 100], [150, 100], [150, 140], [0, 140]], c: [62, 112] }, // stepped
  { pts: [[120, 50], [200, 70], [200, 140], [150, 140], [150, 100], [120, 100]], c: [172, 98] },           // notched
];
function edgeSvg(on) {
  const W = 300, H = 200, x0 = 50, y0 = 30, w = 200, h = 140;
  const drift = [[-22, -14, -8], [28, -20, 9], [-18, 22, 6], [26, 16, -10]];
  const g = EDGE_P.map((p, i) => {
    const [dx, dy, rot] = on ? [0, 0, 0] : drift[i];
    const cx = x0 + p.c[0], cy = y0 + p.c[1];
    const pts = p.pts.map(([x, y]) => `${x0 + x},${y0 + y}`).join(' ');
    const drone = [[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([a2, b2]) => `<circle cx="${cx + a2}" cy="${cy + b2}" r="3.6"/>`).join('');
    return `<g class="pc" style="--c:${EDGE_COLS[i]}" transform="translate(${dx} ${dy}) rotate(${rot} ${cx} ${cy})"><polygon points="${pts}"/>
      <g class="dr">${drone}<rect x="${cx - 2.5}" y="${cy - 2.5}" width="5" height="5"/></g></g>`;
  }).join('');
  const alert = on ? `<rect class="moved" x="${x0 + 128}" y="${y0 + 7}" width="64" height="38"/><text class="mv" x="${x0 + 160}" y="${y0 - 8}">moved</text>` : '';
  const warn = on ? '' : `<text class="q" x="${W - 22}" y="${H - 4}">?</text><text class="q" x="18" y="24">?</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${on ? `<rect class="frame" x="${x0}" y="${y0}" width="${w}" height="${h}"/>` : ''}${g}${alert}${warn}</svg>`;
}
// small line drawings for the FAQ slide (24 x 24)
function faqIcon(k) {
  const d = {
    chip: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    gnss: '<path d="M4 20l6-6M10 14l3-8 5 5-8 3z"/><path d="M15 4a5 5 0 0 1 5 5M15 1a8 8 0 0 1 8 8" class="d"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z"/>',
    fire: '<path d="M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 2 4 2 4 0-4 2-8 2-11z"/>',
    plant: '<path d="M3 21V11l5 3V11l5 3V5h4v16z"/><path d="M15 2v3"/>',
    crowd: '<circle cx="7" cy="8" r="2.5"/><circle cx="17" cy="8" r="2.5"/><circle cx="12" cy="6" r="2.5" class="f"/><path d="M2 20c0-4 3-6 5-6s5 2 5 6M12 20c0-4 3-6 5-6s5 2 5 6"/>',
    defense: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
    problem: '<path d="M3 21V9l9-6 9 6v12z"/><path d="M12 11v4M12 18v.5" class="r"/>',
    swarm: [[6, 6], [18, 6], [6, 18], [18, 18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2"/>`).join('') + '<path d="M9 6h6M6 9v6M18 9v6M9 18h6" class="d"/>',
    anchor: '<path d="M10 22V11l6-4 6 4v11z"/><circle cx="4" cy="6" r="2.4" class="f"/><path d="M6 7.5l7 5M6 6.5l9 1" class="d"/>',
    relay: '<circle cx="4" cy="17" r="2.4"/><circle cx="12" cy="9" r="2.4"/><circle cx="20" cy="15" r="2.4"/><path d="M6 15.5l4-4.5M14 10.5l4 3" class="d"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    heat: '<path d="M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6 0 3 2 4 2 4 0-4 2-8 2-11z"/>',
    battery: '<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 10v4"/><rect x="4" y="9" width="9" height="6" class="f"/>',
    diff: '<rect x="3" y="3" width="8" height="8"/><rect x="13" y="3" width="8" height="8"/><rect x="3" y="13" width="8" height="8"/><rect x="13" y="13" width="8" height="8" class="f"/>',
  }[k] || '';
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
}
// bridge slide: the same floor plan, intact and after a collapse (walls shifted, a room gone, ?)
function planSvg(broken) {
  const W = 300, H = 200, x0 = 40, y0 = 30, w = 220, h = 140;
  const walls = [[x0, y0 + 60, x0 + 90, y0 + 60], [x0 + 90, y0, x0 + 90, y0 + 95], [x0 + 140, y0 + 45, x0 + w, y0 + 45], [x0 + 140, y0 + 45, x0 + 140, y0 + h], [x0 + 40, y0 + 95, x0 + 140, y0 + 95]];
  const shift = [[0, 0, 0], [8, 6, 10], [0, 0, 0], [-6, 10, -12], [5, 12, 6]];
  const ws = walls.map(([a1, b1, a2, b2], i) => {
    const [dx, dy, r] = broken ? shift[i] : [0, 0, 0], cx = (a1 + a2) / 2, cy = (b1 + b2) / 2;
    return `<line x1="${a1}" y1="${b1}" x2="${a2}" y2="${b2}" transform="translate(${dx} ${dy}) rotate(${r} ${cx} ${cy})"/>`;
  }).join('');
  const outer = broken ? `<path d="M${x0} ${y0}H${x0 + 150}l12 18 8-10 20 6H${x0 + w}V${y0 + h}H${x0 + 70}l-10-14-12 10H${x0}z"/>` : `<rect x="${x0}" y="${y0}" width="${w}" height="${h}"/>`;
  const rubble = broken ? [[150, 40], [165, 52], [176, 38], [110, 140], [122, 150], [96, 128]].map(([x, y], i) => `<rect class="rb" x="${x}" y="${y}" width="${8 + i % 3 * 4}" height="${6 + i % 2 * 5}" transform="rotate(${i * 23} ${x} ${y})"/>`).join('') : '';
  const marks = broken ? `<rect class="gone" x="${x0 + 140}" y="${y0 + 45}" width="80" height="95"/><text class="q" x="${x0 + 180}" y="${y0 + 103}">?</text><text class="q" x="${x0 + 45}" y="${y0 + 35}">?</text>` : '';
  return `<svg class="plan ${broken ? 'is-broken' : ''}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${marks}<g>${outer}${ws}</g>${rubble}</svg>`;
}
function renderIntro(c) {
  intro.className = `is-${c.kind}`;
  intro.replaceChildren();
  const add = (tag, cls, html) => intro.appendChild(el(tag, cls, html));
  state.storyT0 = null;
  if (c.kind === 'story') {
    intro.appendChild(photoCard(c.photo));
    add('p', 'timer', '<i></i>');
    return;
  }
  if (c.kind === 'idea') {
    add('h1', 'name', c.title);
    const row = add('div', 'row', '<button type="button" class="cta" id="start-demo">Demo <svg viewBox="0 0 24 24"><path d="M5 3l16 9-16 9z"/></svg></button>');
    row.querySelector('#start-demo').addEventListener('click', () => go(N));
    return;
  }
  if (c.kicker) add('p', 'kicker', c.kicker);
  add('h1', '', c.title);
  if (c.kind === 'team') {
    const grid = add('div', 'team');
    for (const m of TEAM.members) {
      const card = el('div', 'member');
      const ph = el('div', 'ph', `<span>${m.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)}</span>`);
      const img = new Image(); img.alt = '';
      img.addEventListener('load', () => ph.replaceChildren(img));
      img.src = m.photo;
      card.append(ph, el('b', '', m.name), el('small', '', m.title));
      grid.appendChild(card);
    }
  } else if (c.kind === 'problem') {
    add('div', 'stats', c.stats.map(stat).join(''));
    add('p', 'job', c.line);
    add('p', 'tags', c.tags.map((t) => `<span>${t}</span>`).join(''));
  } else if (c.kind === 'edge') {
    add('div', 'edge2', `<div class="ed off"><div class="ed-fig">${edgeSvg(false)}</div><h2>${c.off.h}</h2><p>${c.off.line}</p></div>
      <div class="ed-arrow" aria-hidden="true">→</div>
      <div class="ed on"><div class="ed-fig">${edgeSvg(true)}</div><h2>${c.on.h}</h2><p>${c.on.line}</p></div>`);
  } else if (c.kind === 'cols') {
    add('div', 'cols', c.cols.map((k) => `<div class="col ${k.tone}"><h2>${k.h}</h2>${k.lines.map((l) => `<p>${l}</p>`).join('')}</div>`).join(''));
  } else if (c.kind === 'market') {
    // three equal cells on one grid: label on top, graphic in the same-height box, source at the bottom
    add('div', 'mkt3', `
      <div class="cell"><p class="kicker">${c.growth.h}</p><div class="fig">${growthSvg(c.growth)}</div><small>${c.growth.s}</small></div>
      <div class="cell"><p class="kicker">Insurance</p><div class="fig fig-n"><b>${c.insurance.n}</b><p>${c.insurance.l}</p></div><small>${c.insurance.s}</small></div>
      <div class="cell"><p class="kicker">TAM · SAM · SOM</p><div class="fig">${ringsSvg(c.rings)}</div><small>Own estimates</small></div>`);
  } else if (c.kind === 'bridge') {
    add('div', 'edge2', `<div class="ed"><div class="ed-fig">${planSvg(false)}</div><h2>${c.before}</h2></div>
      <div class="ed-arrow" aria-hidden="true">→</div>
      <div class="ed on bad"><div class="ed-fig">${planSvg(true)}</div><h2>${c.after}</h2></div>`);
  } else if (c.kind === 'service') {
    add('div', 'svc', `<div class="svc-parts">${c.parts.map((x) => `<div class="sp"><span class="fq-i">${faqIcon(x.i)}</span><b>${x.h}</b><small>${x.s}</small></div>`).join('')}</div>
      <div class="svc-arrow" aria-hidden="true">→</div>
      <div class="svc-res"><b>${c.result.h}</b><p>${c.result.s}</p></div>`);
    add('p', 'svc-note', c.note);
  } else if (c.kind === 'usecases') {
    add('div', 'uc', c.items.map((x) => `<div class="ucc"><span class="fq-i">${faqIcon(x.i)}</span><b>${x.h}</b><small>${x.s}</small></div>`).join(''));
  } else if (c.kind === 'faq') {
    add('div', 'faq', c.items.map((it) => `<div class="fq"><span class="fq-i">${faqIcon(it.i)}</span><div><h2>${it.q}</h2><p>${it.a}</p></div></div>`).join(''));
  } else if (c.kind === 'close') {
    add('p', 'by', c.note);
    intro.appendChild(photoCard(c.photo));
  }
}

// ---------- navigation ----------
const dots = $('dots'), segs = $('segs');
INTRO.forEach((c, i) => {
  const b = el('button', '', c.nav); b.type = 'button';
  b.addEventListener('click', () => go(i));
  dots.appendChild(b);
});
PHASES.forEach((p, i) => {
  const b = el('button', '', FILM2 ? `<b>${String(i + 1).padStart(2, '0')}</b><span>${p.short}</span>` : p.short || p.title); b.type = 'button'; b.style.flex = FILM2 ? '' : `${p.t1 - p.t0} 1 0`; b.title = p.title;
  b.addEventListener('click', () => { if (!scrub.moved) go(N + i); });
  segs.appendChild(b);
});
OUTRO.forEach((c, i) => {
  const b = el('button', '', c.nav); b.type = 'button';
  b.addEventListener('click', () => go(N + P + i));
  $('dots-end').appendChild(b);
});
function go(i) {
  i = Math.max(0, Math.min(N + P + E - 1, i));
  const wasIntro = inIntro();
  state.ch = i;
  const text = inIntro();
  document.body.classList.toggle('is-intro', text);
  document.body.classList.toggle('is-demo', !text);
  if (text) document.body.classList.remove('is-tablet');
  actors.intro = text;
  if (text) {
    setPlaying(false);
    if (state.localMaps) setLocal(false);
    renderIntro(chapter());
    if (!wasIntro || !started) goCam({ ...INTRO_CAM, orbit: 0.25 });
    state.xrayGoal = 0; state.cut = actors.cut = 2;
    [...dots.children].forEach((b, k) => { b.classList.toggle('is-now', k === i); b.classList.toggle('is-done', k < i); });
    [...$('dots-end').children].forEach((b, k) => { b.classList.toggle('is-now', N + P + k === i); });
    [...segs.children].forEach((b) => b.classList.toggle('is-done', i >= N + P));
    [...segs.children].forEach((b) => b.classList.remove('is-now'));
  } else {
    if (wasIntro && state.localMaps) setLocal(false);
    [...dots.children].forEach((b) => { b.classList.remove('is-now'); b.classList.add('is-done'); });
    [...$('dots-end').children].forEach((b) => b.classList.remove('is-now'));
    state.phase = -1;
    seek(PHASES[i - N].t0 + 0.01);
    setPlaying(true);
  }
  try { sessionStorage.setItem('lotse-ch', String(i)); } catch { /* storage not available */ }
  refreshUI(true);
}
const step = (d) => go((inIntro() ? state.ch : N + phaseAt(state.t)) + d);

function setPlaying(p) {
  if (p && state.t >= TOTAL - 0.05) state.t = 0;
  state.playing = p;
  $('play-ico').innerHTML = p ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l14 8-14 8z"/>';
}
function seek(t) { state.t = Math.min(TOTAL, Math.max(0, t)); }
$('play').addEventListener('click', () => setPlaying(!state.playing));
// speed: 1x, 1.5x, 2x on top of each step's own pace
const SPEEDS = [1, 1.5, 2];
function setSpeed(v) { state.speed = v; $('speed').textContent = `${v}×`; }
$('speed').addEventListener('click', () => setSpeed(SPEEDS[(SPEEDS.indexOf(state.speed) + 1) % SPEEDS.length]));

// Drag along the timeline to scrub.
const scrub = { down: false, moved: false, x0: 0 };
const track = $('track');
function timeAtX(x) {
  const kids = [...segs.children];
  for (let i = 0; i < kids.length; i++) {
    const r = kids[i].getBoundingClientRect();
    if (x <= r.right || i === kids.length - 1) return PHASES[i].t0 + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (PHASES[i].t1 - PHASES[i].t0);
  }
  return 0;
}
track.addEventListener('pointerdown', (e) => { scrub.down = true; scrub.moved = false; scrub.x0 = e.clientX; });
window.addEventListener('pointermove', (e) => {
  if (!scrub.down) return;
  if (!scrub.moved && Math.abs(e.clientX - scrub.x0) < 5) return;
  scrub.moved = true;
  if (inIntro()) { go(N); setPlaying(false); }
  seek(timeAtX(e.clientX));
});
window.addEventListener('pointerup', () => { scrub.down = false; setTimeout(() => { scrub.moved = false; }, 0); });

function select(id) {
  state.selected = id; actors.selected = id;
  cam.selFollow = true; cam.tween = null; cam.follow = null; cam.pov = null; cam.shot = null; controls.autoRotate = false;
  refreshUI(true);
}
actors.onSelect = select;

// ---------- static UI ----------
$('mode-shared').dataset.mode = 'shared'; $('mode-local').dataset.mode = 'local';
$('mode-shared').addEventListener('click', () => setLocal(false));
$('mode-local').addEventListener('click', () => setLocal(true));
const BAR_KEYS = [['gnss', 'GNSS'], ['uwb', 'UWB'], ['imu', 'Inertial'], ['baro', 'Barometer'], ['vis', 'Vision']];
const bars = {};
for (const [k, name] of BAR_KEYS) {
  const s = el('span', '', name), bar = el('div', 'bar', '<i></i>'); bar.dataset.k = k;
  $('fix-bars').append(s, bar); bars[k] = { fill: bar.firstChild, s, bar };
}
const briefEls = BRIEFING.map((b) => {
  const li = el('li', '', `<i></i><span>${b.text}</span><small>${b.src}</small>`); li.dataset.tone = b.tone; li.hidden = true;
  $('brief-list').appendChild(li); return li;
});
const mapReady = clockAt((PHASES.find((p) => p.id === 'briefing') || PHASES[0]).t0);
$('replay-list').innerHTML = (SCENE.STATS ? SCENE.STATS(clockAt) : [
  [fmtClock(ENGINE_ARRIVAL_CLOCK - mapReady), 'minutes of map before the engine arrived'],
  ['0', 'maps merged'],
  [`${Math.round(clockAt(T.f3Out) - clockAt(T.mayday))} s`, 'from Mayday to outside'],
]).map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('');
$('assume-list').innerHTML = ASSUMPTIONS.map((g) => `<h3>${g.h}</h3><dl>${g.rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`).join('');
$('assume-list').insertAdjacentHTML('afterbegin', `<h3>Q&amp;A backup</h3><dl>${FAQ.map((f) => `<dt>${f.q}</dt><dd>${f.a}</dd>`).join('')}</dl>`);
$('source-list').innerHTML = SOURCES.map(([k, u]) => `<li>${u ? `<a href="${u}" target="_blank" rel="noopener">${k}</a>` : k}</li>`).join('');
$('open-assume').addEventListener('click', () => { $('assume').hidden = false; $('close-assume').focus(); });
$('close-assume').addEventListener('click', () => { $('assume').hidden = true; });
$('assume').addEventListener('click', (e) => { if (e.target === $('assume')) $('assume').hidden = true; });
SCENES.forEach(([key, name], i) => {
  const b = el('button', key === SCENE.key ? 'is-on' : '', `<b>${i + 1}</b><span>${name}</span>`); b.type = 'button'; b.title = name;
  b.setAttribute('aria-pressed', key === SCENE.key);
  b.addEventListener('click', () => {
    if (key === SCENE.key) return;
    try { sessionStorage.setItem('lotse-ch', String(Math.min(Math.max(state.ch, N), N + P - 1))); sessionStorage.setItem('lotse-ch-once', String(Math.min(Math.max(state.ch, N), N + P - 1))); } catch { /* storage not available */ }
    location.hash = key;
    location.reload();
  });
  $('scenes').appendChild(b);
});
document.body.classList.toggle('is-film', FILM);
document.body.classList.toggle('is-film2', FILM2);
$('scenes').hidden = SCENES.length < 2;
// swarm film panels
const LETTERS = 'ABCDEF';
if (FILM2) {
  $('cov-leg').innerHTML = SCENE.DRONES.map((d, i) => `<span><i style="background:${SCENE.colors[i]}"></i>Drone ${LETTERS[i]}</span>`).join('');
  $('cov-bar').innerHTML = SCENE.DRONES.map((d, i) => `<i style="background:${SCENE.colors[i]}"></i>`).join('');
  $('drone-list').innerHTML = (SCENE.DRONE_SPEC || []).map((d, i) => `<li><b><em>${i + 1}</em>${d.h}</b><span>${d.s}</span></li>`).join('');
  $('det-list').innerHTML = SCENE.CANDIDATES.map((c) => `<li data-v="${c.verdict}"><i></i><b>${c.label}</b><span></span></li>`).join('');
  // no accuracy figure on screen (Davide): say 'a few decimetres, to be validated' if asked
}

const watchId = () => (actors.byId[state.selected]?.kind === 'crew' ? state.selected : LEAD);
$('mayday').addEventListener('click', () => {
  const id = watchId();
  if (id === 'F3' && state.t >= T.mayday && state.t < T.f3Out) return;
  if (actors.manualMayday.has(id)) actors.manualMayday.delete(id); else actors.manualMayday.add(id);
  refreshUI(true);
});

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape') $('assume').hidden = true;
  else if (k === ' ') {
    e.preventDefault();
    if (!inIntro()) setPlaying(!state.playing);
    else if (chapter().kind === 'story' && state.storyT0 == null) state.storyT0 = performance.now();
    else step(1);
  } else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); step(1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); step(-1); }
  else if (k.toLowerCase() === 'd') setLocal(!state.localMaps);
  else if (k.toLowerCase() === 'f') $('speed').click();
  else if (k.toLowerCase() === 'p') { // present: full screen on / off
    if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  else if (k.toLowerCase() === 'm' && !FILM && !inIntro() && !$('mayday').disabled) $('mayday').click();
});

// full screen: hide the cursor when it has not moved for two seconds
let idle = 0;
window.addEventListener('mousemove', () => { document.body.classList.remove('no-cursor'); clearTimeout(idle); idle = setTimeout(() => { if (document.fullscreenElement) document.body.classList.add('no-cursor'); }, 2000); });

// ---------- per-frame UI ----------
function showBanner(text, tone) { const b = $('banner'); b.hidden = !text; if (text) { b.textContent = text; b.dataset.tone = tone; } }
const AUTO_SELECT = { anchors: 'D1', entry: LEAD, mayday: LEAD };
let uiClock = 0, segBox = null;
function refreshUI(force) {
  if (inIntro()) {
    const c = chapter();
    if (c.kind === 'story') {
      const k = state.storyT0 == null ? 0 : Math.min(1, (performance.now() - state.storyT0) / (c.seconds * 1000));
      intro.querySelector('.timer i')?.style.setProperty('--k', k);
      const txt = $('timer-txt');
    }
    showBanner('');
    return;
  }
  const t = state.t, pi = phaseAt(t), ph = PHASES[pi];
  if (pi !== state.phase) {
    state.phase = pi; state.ch = N + pi;
    $('ph-num').textContent = `${String(pi + 1).padStart(2, '0')} / ${String(PHASES.length).padStart(2, '0')}${FILM2 && ph.short ? ` · ${ph.short}` : ''}`;
    $('ph-title').textContent = ph.title; $('ph-body').textContent = ph.body || ''; $('ph-pos').textContent = ph.pos || '';
    $('ph-pos').hidden = !ph.pos; state.cap = null;
    document.body.classList.toggle('is-tablet', !!ph.tablet);
    const s = $('step'); s.classList.remove('swap'); void s.offsetWidth; s.classList.add('swap');
    [...segs.children].forEach((b, i) => b.classList.toggle('is-now', i === pi));
    document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== ph.panel; });
    state.xrayGoal = ph.xray ?? 0; state.cut = actors.cut = ph.cut ?? 2;
    const pick = ph.select || AUTO_SELECT[ph.id];
    if (pick) { state.selected = actors.selected = pick; }
    if (ph.panel !== 'map' && state.localMaps) setLocal(false);
    goCam(ph.cam);
    segBox = null;
  }
  if (!segBox) { const a = track.getBoundingClientRect(); segBox = [...segs.children].map((b) => { const r = b.getBoundingClientRect(); return [r.left - a.left, r.width]; }); }
  if (ph.caps) {
    // the caption under the headline changes within a step, like subtitles
    let cap = ph.caps[0][1];
    for (const [ct, tx] of ph.caps) if (t >= ct) cap = tx;
    if (cap !== state.cap) { state.cap = cap; const b = $('ph-body'); b.textContent = cap; b.classList.remove('swap'); void b.offsetWidth; b.classList.add('swap'); }
  }
  const [sx, sw] = segBox[pi];
  $('fill').style.width = `${sx + sw * Math.min(1, (t - ph.t0) / (ph.t1 - ph.t0))}px`;
  $('clock').textContent = `T+${fmtClock(clockAt(t))}`;

  uiClock++;
  if (!force && uiClock % 6) return;

  const ev = EVENTS.find((e) => t >= e.t0 && t < e.t1);
  showBanner(ev ? ev.text : '', ev?.tone);

  if (ph.panel === 'map') {
    const local = state.localMaps;
    $('panel').classList.toggle('is-drift', local);
    $('cov').textContent = local ? String(SCENE.DRONES.length) : cloud ? Math.round(cloud.countAt(t) / cloud.total * 100) : 0;
    $('cov').nextElementSibling.hidden = local;
    $('cov-cap').textContent = local ? 'maps that don’t line up' : FILM2 ? 'one shared map' : `of the ${isScan ? 'hall' : SCENE.key === 'mall' ? 'mall' : 'building'} in one shared map`;
    if (FILM2 && cloud) {
      const per = cloud.countByDrone(t);
      [...$('cov-bar').children].forEach((b, i) => { b.style.width = `${(per[i] / cloud.total * 100).toFixed(2)}%`; });
      $('cov-bar').classList.toggle('is-drift', local);
    }
    $('mode-note').textContent = local ? 'Drift. No shared map.' : 'Accurate position. One map.';
  } else $('panel').classList.remove('is-drift');

  if (ph.panel === 'brief') {
    BRIEFING.forEach((b, i) => { briefEls[i].hidden = t < b.t; });
    const eta = ENGINE_ARRIVAL_CLOCK - clockAt(t);
    $('brief-eta').textContent = eta > 0 ? `arrives in ${fmtClock(eta)}` : 'on scene';
    const plan = actors.plan, br = $('brief-route');
    br.hidden = !plan;
    if (plan && actors.planIn) {
      br.querySelector('b').textContent = `Route in · ${Math.round(actors.planIn.length)} m`;
      br.querySelector('span').textContent = `Way out · ${Math.round(plan.length)} m${t >= T.rescan ? ' · new' : ''}`;
      br.classList.toggle('is-new', t >= T.rescan && t < T.rescan + 6);
    } else if (plan) { br.querySelector('b').textContent = `Entrance ${plan.exit} · ${Math.round(plan.length)} m`; br.classList.toggle('is-new', t >= T.rescan && t < T.rescan + 8); br.querySelector('span').textContent = t >= T.rescan ? 'Route in and out, recalculated' : 'Route in and out'; }
  }

  if (ph.panel === 'fix') {
    const su = actors.byId[state.selected] || actors.byId[LEAD], f = su.state.fix;
    const live = t >= su.keys[0][0] && !su.state.onEngine;
    $('fix-title').textContent = `Position of ${su.id}${su.state.anchored ? ', parked as anchor' : ''}`;
    if (f && live) {
      $('fix-sigma').textContent = `±${f.sigma < 0.1 ? f.sigma.toFixed(2) : f.sigma.toFixed(1)} m`;
      $('fix-mode').textContent = f.mode;
      for (const [k] of BAR_KEYS) {
        bars[k].fill.style.width = `${Math.round(f.w[k] * 100)}%`;
        const hide = k === 'vis' && su.kind !== 'drone';
        bars[k].s.hidden = hide; bars[k].bar.hidden = hide;
      }
      $('fix-foot').textContent = f.inside
        ? `${f.anchors.length} anchor${f.anchors.length === 1 ? '' : 's'} in view. Same frame as the map.`
        : 'Open sky. Same frame as the map.';
    } else {
      $('fix-sigma').textContent = '±0.03 m';
      $('fix-mode').textContent = 'On the engine: RTK GNSS';
      for (const [k] of BAR_KEYS) bars[k].fill.style.width = k === 'gnss' ? '85%' : k === 'imu' ? '15%' : '0%';
      $('fix-foot').textContent = 'Click any drone or firefighter to see how its position is held.';
    }
  }

  if (ph.panel === 'track') {
    const after = t >= SCENE.TRACK.door;
    const gps = $('trk-gps'); gps.textContent = after ? '✕ lost' : '● fix'; gps.className = after ? 'bad' : 'ok';
    $('trk-note').textContent = '';
    // accuracy over the step: ours flat, GPS falls apart at the door
    const x = (tt) => ((tt - ph.t0) / (ph.t1 - ph.t0) * 300).toFixed(1);
    const ours = [], g = [];
    for (let tt = ph.t0; tt <= Math.min(t, ph.t1) + 1e-6; tt += 0.1) {
      ours.push(`${x(tt)},${(58 + Math.sin(tt * 9) * 0.6).toFixed(1)}`);
      const d = tt - SCENE.TRACK.door;
      g.push(`${x(tt)},${(d < 0 ? 50 + Math.sin(tt * 5) * 3 : Math.max(6, 50 - d * 22 + Math.sin(tt * 13) * 4)).toFixed(1)}`);
    }
    $('trk-our-line').setAttribute('points', ours.join(' '));
    $('trk-gps-line').setAttribute('points', g.join(' '));
    $('trk-door').setAttribute('x1', x(SCENE.TRACK.door)); $('trk-door').setAttribute('x2', x(SCENE.TRACK.door));
  }
  if (ph.panel === 'drone') {
    [...$('drone-list').children].forEach((li, i) => li.classList.toggle('is-on', t >= SCENE.DRONE_SPEC[i].t));
  }
  if (ph.panel === 'detect') {
    [...$('det-list').children].forEach((li, i) => {
      const c = SCENE.CANDIDATES[i];
      li.hidden = t < c.t;
      const done = t >= c.check[1];
      li.classList.toggle('is-done', done);
      li.querySelector('span').textContent = done ? c.by.join(' + ') : t >= c.check[0] ? `checking · ${c.by.join(' + ')}` : '';
      li.querySelector('b').textContent = done ? c.label : 'Heat';
    });
  }
  if (ph.panel === 'mayday') {
    const wu = actors.byId[watchId()], ws = wu.state, w = $('watch');
    const inside = !!ws.fix?.inside && !ws.onEngine;
    w.classList.toggle('is-brief', !inside);
    w.classList.toggle('is-gas', !!ws.gas && !ws.mayday);
    w.classList.toggle('is-mayday', !!ws.mayday);
    $('w-top').textContent = ws.mayday ? `${wu.id} MAYDAY` : `${wu.id} ${FILM ? 'VISOR' : 'WATCH'}`;
    if (!inside) {
      $('w-main').textContent = ws.out ? 'Out. Safe.' : WATCH_BRIEF; $('w-sub').textContent = '';
    } else {
      let r = wu.route;
      if (FILM2 && t < T.reach && actors.planIn) {
        // on the way in the visor leads to the person along the planned route
        const pts = actors.planIn.points.slice().reverse();
        let bi = 0, bd = Infinity;
        for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - wu.p[0], pts[i][2] - wu.p[2]); if (d < bd) { bd = d; bi = i; } }
        const next = pts[Math.min(pts.length - 1, bi + 1)];
        let len = Math.hypot(next[0] - wu.p[0], next[2] - wu.p[2]);
        for (let i = bi + 1; i < pts.length - 1; i++) len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
        r = { points: [[wu.p[0], 0, wu.p[2]], next], length: len, exit: 'person' };
      }
      if (r && r.points.length > 1) {
        const a = r.points[0], b = r.points[1];
        const dx = b[0] - a[0], dz = b[2] - a[2], stairs = Math.hypot(dx, dz) < 0.6 && Math.abs(b[1] - a[1]) > 0.3;
        $('w-arrow').style.transform = `rotate(${(stairs ? 0 : (Math.atan2(dx, -dz) - wu.heading) * 180 / Math.PI).toFixed(0)}deg)`;
        $('w-main').textContent = stairs ? (b[1] < a[1] ? 'Stairs down' : 'Stairs up') : r.exit === 'person' ? `Person · ${Math.round(r.length)} m` : FILM2 ? `Safe zone · ${Math.round(r.length)} m` : `Exit ${r.exit} · ${Math.round(r.length)} m`;
      }
      $('w-sub').textContent = ws.gas ? 'GAS' : `${Math.round(ws.air)} bar air`;
    }
    const mb = $('mayday');
    mb.disabled = !inside;
    mb.classList.toggle('is-active', !!ws.mayday);
    $('mayday-sub').textContent = !inside ? (ws.out ? `${wu.id} is out` : 'Crews not inside yet') : ws.mayday ? `Safest way out is on ${wu.id}'s watch` : `Show ${wu.id} the safest way out`;
  }
}

// ---------- loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  actors.resize(w, h); swarmFx?.resize(w, h);
  segBox = null;
}
window.addEventListener('resize', resize);

let lastNow = performance.now(), wall = 0, started = false;
function frame(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now; wall += dt;
  const introNow = inIntro(), c = introNow ? chapter() : null;
  if (!introNow && state.playing) {
    state.t += dt * state.speed * (PHASES[phaseAt(state.t)].rate || 1);
    if (state.t >= TOTAL) { state.t = TOTAL; setPlaying(false); }
  }
  const t = state.t;
  state.drift = ease(state.drift, state.localMaps ? 1 : 0, dt, 3);
  state.xray = ease(state.xray, state.xrayGoal, dt, 2.5);
  // The world: dark while nothing is known, grey once scanned, dimmed behind text.
  const base = isScan ? 0.82 : 0.8;
  const heroDim = FILM2 && !introNow && PHASES[phaseAt(t)].id === 'drone' ? 0.4 : 1; // the city fades behind the drone close-up
  state.gain = ease(state.gain, introNow ? (c.kind === 'story' || c.kind === 'close' ? 0.16 : c.kind === 'idea' ? 0.3 : 0.5) * base : base * (1 - 0.6 * state.drift) * heroDim, dt, 3);
  state.reveal = ease(state.reveal, introNow ? 1 : 0, dt, 4);
  look.uGain.value = state.gain; look.uRevealAll.value = state.reveal; look.uTime.value = t;
  site.setShellOpacity(1 - 0.9 * state.xray);
  site.interior.userData.setReveal(introNow || SCENE.noSchematic ? 0 : smooth(T.doorAnchor + 1, T.doorAnchor + 18, t) * Math.min(1, state.xray * 1.6 + 0.25), state.cut);
  if (cloud) {
    const u = cloud.mat.uniforms, showMap = !introNow || c.kind === 'idea';
    cloud.points.visible = showMap;
    u.uTime.value = introNow ? Math.min(T.collapse, T.rescan) - 0.5 : t; u.uDrift.value = state.drift;
    u.uMerge.value = FILM2 && !introNow ? smooth(T.mapDone - 0.5, T.mapDone + 2, t) : 0;
    u.uShellFade.value = introNow ? 0 : state.xray; u.uCutY.value = state.cut >= 2 ? 99 : (state.cut + 1) * SCENE.B.floorH - 0.4;
    u.uScale.value = canvas.clientHeight * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
  // Keep the building clear of the text: shifted right behind the intro, up during the demo.
  const cw = canvas.clientWidth, chh = canvas.clientHeight, wide = cw > 860;
  state.ox = ease(state.ox, introNow && wide ? -0.17 : 0, dt, 2.5); state.oy = ease(state.oy, introNow ? 0 : 0.13, dt, 2.5);
  camera.setViewOffset(cw, chh, state.ox * cw, state.oy * chh, cw, chh);
  actors.update(t, dt, wall);
  if (FILM2) for (const u of actors.units) {
    if (u.kind !== 'drone' && u.kind !== 'engine') continue;
    const s = Math.min(4, Math.max(1, camera.position.distanceTo(u.g.position) / 60));
    u.g.scale.setScalar(s);
  }
  swarmFx?.update(t, dt, wall, introNow, introNow ? 0.6 : state.xray);
  if (phaseAt(t) === PHASES.length - 1) actors.showAllTracks();
  refreshUI(false);
  updateCamera(dt);
  actors.layout(camera, canvas.clientWidth, canvas.clientHeight);
  swarmFx?.layout(camera, canvas.clientWidth, canvas.clientHeight, introNow);
  composer.render();
  requestAnimationFrame(frame);
}

function start(saved) {
  resize();
  let ch = 0;
  // always open on the first slide; only the scene switch hands a chapter over
  try { ch = +(sessionStorage.getItem('lotse-ch-once') || 0); sessionStorage.removeItem('lotse-ch-once'); } catch { /* storage not available */ }
  if (typeof saved?.ch === 'number') ch = saved.ch;
  actors.update(0, 0.2, 0);
  go(ch);
  if (ch >= N && typeof saved?.t === 'number') seek(saved.t);
  cam.tween = null; started = true;
  const first = ch >= N && ch < N + P ? PHASES[ch - N].cam : { ...INTRO_CAM, orbit: 0.25 };
  if (first.p2) cam.shot = first;
  if (first.p) { camera.position.set(...first.p); controls.target.set(...first.t); if (first.orbit) { controls.autoRotate = true; controls.autoRotateSpeed = first.orbit; } }
  requestAnimationFrame(frame);
  window.lotse = { state, go, seek, setPlaying, select, setLocal, camera, controls, actors, N, P, E };
}
window.claude?.hot?.snapshot?.(() => ({ t: state.t, ch: state.ch }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
