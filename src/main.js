import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PHASES, TOTAL, T, BRIEFING, phaseAt, clockAt, fmtClock, ENGINE_ARRIVAL_CLOCK } from './scenario.js';
import { createSite, loadSiteModel, sampleMeshes, sampleInterior, look } from './site.js';
import { buildCloud } from './cloud.js';
import { createActors } from './actors.js';

const $ = (id) => document.getElementById(id);
const canvas = $('gl');
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#131517');
scene.fog = new THREE.Fog('#131517', 140, 420);
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 1200);
camera.position.set(...PHASES[0].cam.p);
const controls = new OrbitControls(camera, canvas);
controls.target.set(...PHASES[0].cam.t);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 6; controls.maxDistance = 320;
scene.add(new THREE.HemisphereLight('#dfe6ee', '#2a2c2f', 1.5));
const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(40, 70, 50); scene.add(sun);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.6, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- world ----------
const site = createSite(scene);
const actors = createActors(scene, $('labels'), renderer);
let cloud = null;
function rebuildCloud() {
  if (cloud) { scene.remove(cloud.points); cloud.dispose(); }
  cloud = buildCloud(sampleMeshes(site.shell, 80000), sampleInterior(64000));
  cloud.points.visible = layers.map;
  scene.add(cloud.points);
}

// ---------- state ----------
const layers = { map: true, hazards: true, tracks: true, links: true, labels: true, autocam: true };
const state = { t: 0, playing: false, speed: 1, phase: -1, selected: 'F3', localMaps: false, drift: 0, xray: 0, xrayGoal: 0, cut: 2 };
actors.selected = state.selected;
rebuildCloud();

// ---------- camera direction ----------
const cam = { tween: null, follow: null, selFollow: false, last: new THREE.Vector3() };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function goPhaseCam(i) {
  const c = PHASES[i].cam;
  cam.selFollow = false;
  controls.autoRotate = false;
  if (c.follow) { cam.follow = c; cam.tween = null; return; }
  cam.follow = null;
  cam.tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...c.p), t1: new THREE.Vector3(...c.t), k: 0, orbit: c.orbit };
}
function updateCamera(dt) {
  if (cam.tween) {
    const tw = cam.tween; tw.k = Math.min(1, tw.k + dt / 1.7);
    const e = smooth(0, 1, tw.k);
    camera.position.lerpVectors(tw.p0, tw.p1, e); controls.target.lerpVectors(tw.t0, tw.t1, e);
    if (tw.k >= 1) { if (tw.orbit) { controls.autoRotate = true; controls.autoRotateSpeed = tw.orbit; } cam.tween = null; }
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
controls.addEventListener('start', () => { cam.tween = null; cam.follow = null; controls.autoRotate = false; });

// ---------- UI: static builds ----------
const segs = $('segs');
PHASES.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.id = p.id; b.style.flex = `${p.t1 - p.t0} 1 0`;
  b.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b>${p.short || p.title}`;
  b.title = p.title;
  b.addEventListener('click', () => seek(p.t0 + 0.01));
  segs.appendChild(b);
});
// The scrub input sits on top of the phase buttons' top rule only.
const unitList = $('unit-list');
const rows = {};
actors.units.forEach((u, i) => {
  if (i === 6 || i === 9) { const s = document.createElement('li'); s.className = 'sep'; s.setAttribute('aria-hidden', 'true'); unitList.appendChild(s); }
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'unit'; b.dataset.kind = u.kind;
  b.innerHTML = `<span class="id">${u.id}</span><span class="st"></span><span class="m"></span>`;
  b.addEventListener('click', () => select(u.id));
  li.appendChild(b); unitList.appendChild(li);
  rows[u.id] = { b, st: b.children[1], m: b.children[2] };
});
const BAR_KEYS = [['gnss', 'GNSS'], ['uwb', 'UWB ranging'], ['imu', 'Inertial'], ['baro', 'Barometer'], ['vis', 'Vision']];
const bars = {};
for (const [k, name] of BAR_KEYS) {
  const s = document.createElement('span'); s.textContent = name;
  const bar = document.createElement('div'); bar.className = 'bar'; bar.dataset.k = k; bar.innerHTML = '<i></i>';
  $('fix-bars').append(s, bar); bars[k] = { fill: bar.firstChild, s, bar };
}
const briefEls = BRIEFING.map((b) => {
  const li = document.createElement('li'); li.dataset.tone = b.tone; li.hidden = true;
  li.innerHTML = `<i></i><span>${b.text}</span><small>${b.src}</small>`;
  $('brief-list').appendChild(li); return li;
});

function select(id) {
  state.selected = id; actors.selected = id;
  cam.selFollow = true; cam.tween = null; cam.follow = null; controls.autoRotate = false;
  refreshUI(true);
}
actors.onSelect = select;

let toastTimer = 0;
function toast(msg, ms = 3200) { const el = $('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms); }

// ---------- transport ----------
function setPlaying(p) {
  if (p && state.t >= TOTAL - 0.05) state.t = 0;
  state.playing = p;
  $('play-ico').innerHTML = p ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l14 8-14 8z"/>';
}
function seek(t) { state.t = Math.min(TOTAL, Math.max(0, t)); }
$('play').addEventListener('click', () => setPlaying(!state.playing));
$('scrub').addEventListener('input', (e) => { seek(+e.target.value); });
document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => {
  state.speed = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('is-on', x === b));
}));
document.querySelectorAll('[data-layer]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.layer; layers[k] = !layers[k];
  b.classList.toggle('is-on', layers[k]); b.setAttribute('aria-pressed', layers[k]);
  applyLayers();
}));
function applyLayers() {
  if (cloud) cloud.points.visible = layers.map;
  actors.groups.hazards.visible = layers.hazards;
  actors.groups.tracks.visible = layers.tracks;
  actors.groups.links.visible = layers.links;
  actors.showLabels = layers.labels;
  if (!layers.autocam) { cam.tween = null; cam.follow = null; controls.autoRotate = false; }
}
function setCut(c) {
  state.cut = c; actors.cut = c;
  document.querySelectorAll('[data-cut]').forEach((b) => { const on = +b.dataset.cut === c; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
}
document.querySelectorAll('[data-cut]').forEach((b) => b.addEventListener('click', () => setCut(+b.dataset.cut)));
function setMode(local) {
  state.localMaps = local;
  $('mode-shared').classList.toggle('is-on', !local); $('mode-local').classList.toggle('is-on', local);
  $('mode-shared').setAttribute('aria-pressed', !local); $('mode-local').setAttribute('aria-pressed', local);
}
$('mode-shared').addEventListener('click', () => setMode(false));
$('mode-local').addEventListener('click', () => setMode(true));
$('sat').addEventListener('input', (e) => { look.uSaturation.value = e.target.value / 100; look.uGain.value = 0.8 + 0.2 * (e.target.value / 100); });
$('xray').addEventListener('input', (e) => { state.xray = state.xrayGoal = e.target.value / 100; });
$('open-assume').addEventListener('click', () => { $('assume').hidden = false; $('close-assume').focus(); });
$('close-assume').addEventListener('click', () => { $('assume').hidden = true; });
$('assume').addEventListener('click', (e) => { if (e.target === $('assume')) $('assume').hidden = true; });

const watchId = () => (actors.byId[state.selected]?.kind === 'crew' ? state.selected : 'F3');
$('mayday').addEventListener('click', () => {
  const id = watchId();
  if (id === 'F3' && state.t >= T.mayday && state.t < T.f3Out) { toast('F3 pressed Mayday themselves. The way out is already on their watch.'); return; }
  if (actors.manualMayday.has(id)) actors.manualMayday.delete(id); else actors.manualMayday.add(id);
  refreshUI(true);
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.key === 'Escape') $('assume').hidden = true;
  else if (e.key === ' ') { e.preventDefault(); setPlaying(!state.playing); }
  else if (e.key === 'ArrowRight' && e.target.type !== 'range') seek(PHASES[Math.min(PHASES.length - 1, phaseAt(state.t) + 1)].t0 + 0.01);
  else if (e.key === 'ArrowLeft' && e.target.type !== 'range') seek(PHASES[Math.max(0, phaseAt(state.t - 1) - (state.t - PHASES[phaseAt(state.t)].t0 < 1.5 ? 1 : 0))].t0 + 0.01);
  else if (e.key >= '1' && e.key <= '9') seek(PHASES[+e.key - 1].t0 + 0.01);
  else if (e.key.toLowerCase() === 'm' && !$('mayday').disabled) $('mayday').click();
});

// ---------- loading a real site model ----------
async function useModel(url, name, opts) {
  toast(`Loading ${name}…`, 60000);
  try {
    const obj = await loadSiteModel(url, name, opts);
    site.setShell(obj, false);
    rebuildCloud();
    const s = obj.userData.size;
    toast(`${name} loaded: ${s.x.toFixed(0)} × ${s.z.toFixed(0)} m footprint, ${s.y.toFixed(0)} m high. Colours desaturated.`, 6000);
  } catch (err) {
    console.error(err);
    toast(`Could not load ${name}. ${err.message || 'Check the file format (.glb, .gltf, .obj, .ply).'}`, 8000);
  }
}
$('load-btn').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) useModel(URL.createObjectURL(f), f.name); });
window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('drop'); });
window.addEventListener('dragleave', () => document.body.classList.remove('drop'));
window.addEventListener('drop', (e) => {
  e.preventDefault(); document.body.classList.remove('drop');
  const f = e.dataTransfer.files[0]; if (f) useModel(URL.createObjectURL(f), f.name);
});
// Optional: public/site/site.json = { "file": "site.glb", "scale": 1, "zUp": false, "rotateY": 0, "offset": [0,0,0] }
fetch('./site/site.json').then((r) => (r.ok ? r.json() : null)).then((cfg) => { if (cfg?.file) useModel(`./site/${cfg.file}`, cfg.file, cfg); }).catch(() => {});

// ---------- per-frame UI ----------
let uiClock = 0;
function refreshUI(force) {
  const t = state.t, pi = phaseAt(t), ph = PHASES[pi];
  if (pi !== state.phase) {
    state.phase = pi;
    $('ph-num').textContent = String(pi + 1).padStart(2, '0');
    $('ph-count').textContent = `Step ${pi + 1} of ${PHASES.length}`;
    $('ph-title').textContent = ph.title; $('ph-body').textContent = ph.body; $('ph-pos').textContent = ph.pos;
    [...segs.children].forEach((b, i) => { b.classList.toggle('is-done', i < pi); b.classList.toggle('is-now', i === pi); });
    state.xrayGoal = ph.xray; setCut(ph.cut ?? 2);
    if (layers.autocam) goPhaseCam(pi);
    document.querySelector('.brief').classList.toggle('is-live', ph.id === 'briefing');
  }
  const pct = t / TOTAL * 100;
  $('fill').style.width = `${pct}%`; $('head').style.left = `calc(${pct}% - 1px)`;
  if (document.activeElement !== $('scrub')) $('scrub').value = t;
  $('clock').textContent = `T+${fmtClock(clockAt(t))}`;

  uiClock++;
  if (!force && uiClock % 6) return;

  const seen = cloud.countAt(t);
  $('stat-cov').textContent = `${Math.round(seen / cloud.total * 100)} % of surfaces`;
  $('stat-pts').textContent = seen.toLocaleString('en-US').replace(/,/g, ' ');
  $('stat-merge').textContent = state.localMaps ? '15 map pairs' : '0';

  let shown = 0;
  BRIEFING.forEach((b, i) => { const on = t >= b.t; briefEls[i].hidden = !on; if (on) shown++; });
  $('brief-empty').hidden = shown > 0;
  const eta = ENGINE_ARRIVAL_CLOCK - clockAt(t);
  $('brief-eta').textContent = eta > 0 ? `arrives in ${fmtClock(eta)}` : 'on scene';

  for (const u of actors.units) {
    const r = rows[u.id], s = u.state;
    r.st.textContent = s.status || '';
    r.b.classList.toggle('is-on', u.id === state.selected);
    r.b.classList.toggle('is-anchor', !!s.anchored);
    r.b.classList.toggle('is-mayday', !!s.mayday);
    r.b.setAttribute('aria-pressed', u.id === state.selected);
    const live = t >= u.keys[0][0];
    r.m.textContent = u.kind === 'crew' ? (s.onEngine ? '' : `${Math.round(s.air)} bar`) : live && s.fix ? `±${s.fix.sigma.toFixed(2)} m` : '';
  }

  const su = actors.byId[state.selected] || actors.byId.F3, f = su.state.fix;
  $('fix-title').textContent = `Position of ${su.id}`;
  const live = t >= su.keys[0][0];
  if (f && live) {
    $('fix-sigma').textContent = `± ${f.sigma < 0.1 ? f.sigma.toFixed(2) : f.sigma.toFixed(1)} m`;
    $('fix-mode').textContent = f.mode;
    for (const [k] of BAR_KEYS) {
      bars[k].fill.style.width = `${Math.round(f.w[k] * 100)}%`;
      const hide = k === 'vis' && su.kind !== 'drone';
      bars[k].s.hidden = hide; bars[k].bar.hidden = hide;
    }
    $('fix-foot').textContent = f.inside
      ? `Level ${f.level} from barometer. ${f.anchors.length} anchor${f.anchors.length === 1 ? '' : 's'} in view${f.anchors.length ? ': ' + f.anchors.map((a) => a.id).join(', ') : ', error grows until one is in range'}.`
      : 'Open sky. Same coordinate frame as every other unit.';
  } else {
    $('fix-sigma').textContent = '';
    $('fix-mode').textContent = su.kind === 'drone' ? 'At the station' : 'On the engine';
    for (const [k] of BAR_KEYS) bars[k].fill.style.width = '0%';
    $('fix-foot').textContent = su.kind === 'drone' ? 'Launches with the alarm.' : 'Position follows the engine: RTK GNSS.';
  }

  // watch
  const wu = actors.byId[watchId()], ws = wu.state, w = $('watch');
  const brief = !ws.fix?.inside || ws.onEngine;
  w.classList.toggle('is-brief', brief);
  w.classList.toggle('is-gas', !!ws.gas && !ws.mayday);
  w.classList.toggle('is-mayday', !!ws.mayday);
  $('w-top').textContent = ws.mayday ? `${wu.id} MAYDAY` : ws.onEngine ? `${wu.id} en route` : wu.id;
  if (brief) {
    const known = BRIEFING.filter((b) => t >= b.t);
    $('w-brief').textContent = ws.out ? 'Out. Safe.' : t >= T.stairClear ? 'Entrance B. Gas level 2. North stairs clear.' : known.length ? known[known.length - 1].text : 'Alarm. No site data yet.';
    $('w-main').textContent = ''; $('w-sub').textContent = ws.onEngine ? `arrives in ${fmtClock(Math.max(0, eta))}` : '';
  } else {
    const r = wu.route;
    if (r && r.points.length > 1) {
      const a = r.points[0], b = r.points[1];
      const dx = b[0] - a[0], dz = b[2] - a[2], flat = Math.hypot(dx, dz);
      const stairs = flat < 0.6 && Math.abs(b[1] - a[1]) > 0.3;
      const ang = stairs ? 0 : Math.atan2(dx, -dz) - wu.heading;
      $('w-arrow').style.transform = `rotate(${(ang * 180 / Math.PI).toFixed(0)}deg)`;
      $('w-main').textContent = stairs ? (b[1] < a[1] ? 'Stairs down' : 'Stairs up') : `Exit ${r.exit}  ${Math.round(r.length)} m`;
    }
    $('w-airbar').style.width = `${Math.round(ws.air / 3)}%`;
    $('w-sub').textContent = ws.gas ? 'GAS. Keep moving.' : `${Math.round(ws.air)} bar air`;
  }
  const mb = $('mayday'), inside = !!ws.fix?.inside && !ws.onEngine;
  mb.disabled = !inside;
  mb.classList.toggle('is-active', !!ws.mayday);
  $('mayday-sub').textContent = !inside ? (ws.out ? `${wu.id} is out` : 'Available once crews are inside') : ws.mayday ? `Way out shown to ${wu.id}` : `Show ${wu.id} the safest way out`;

  // banner
  const bn = $('banner');
  const f3 = actors.byId.F3;
  if (state.localMaps) {
    bn.hidden = false; bn.classList.remove('is-mayday');
    bn.textContent = 'Without a shared frame, each drone keeps its own map. They sit up to two metres apart and must be merged before a crew can trust them.';
  } else if (t >= T.mayday && t < T.f3Out && f3.route) {
    bn.hidden = false; bn.classList.add('is-mayday');
    bn.textContent = `Mayday from F3. The corridor behind them changed ${Math.max(1, Math.round((clockAt(t) - clockAt(T.rescan))))} s ago. Way out: north rooms, north stairs, entrance ${f3.route.exit}, ${Math.round(f3.route.length)} m.`;
  } else if (t >= T.collapse && t < T.rescan) {
    bn.hidden = false; bn.classList.remove('is-mayday');
    bn.textContent = 'Ceiling failure on level 1. The map does not know yet: nobody has looked.';
  } else bn.hidden = true;
}

// ---------- loop ----------
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  actors.resize(w, h);
  if (cloud) cloud.mat.uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
}
window.addEventListener('resize', resize);

let lastNow = performance.now(), wall = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now; wall += dt;
  if (state.playing) {
    state.t += dt * state.speed;
    if (state.t >= TOTAL) { state.t = TOTAL; setPlaying(false); }
  }
  const t = state.t;
  state.drift += ((state.localMaps ? 1 : 0) - state.drift) * (1 - Math.exp(-dt * 4));
  state.xray += (state.xrayGoal - state.xray) * (1 - Math.exp(-dt * 2.5));
  if (document.activeElement !== $('xray')) $('xray').value = Math.round(state.xray * 100);
  site.setShellOpacity(1 - 0.9 * state.xray);
  site.interior.userData.setReveal(smooth(41, 58, t) * Math.min(1, state.xray * 1.6 + 0.25), state.cut);
  const u = cloud.mat.uniforms;
  u.uTime.value = t; u.uDrift.value = state.drift; u.uShellFade.value = state.xray; u.uCutY.value = state.cut >= 2 ? 99 : (state.cut + 1) * 4 - 0.4;
  u.uScale.value = canvas.clientHeight * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  actors.update(t, dt, wall);
  if (phaseAt(t) === PHASES.length - 1) actors.showAllTracks();
  refreshUI(false);
  updateCamera(dt);
  actors.layout(camera, canvas.clientWidth, canvas.clientHeight);
  composer.render();
  requestAnimationFrame(frame);
}

function start(saved) {
  if (typeof saved?.t === 'number') state.t = saved.t;
  resize(); applyLayers();
  actors.update(state.t, 0.2, 0);
  refreshUI(true);
  cam.tween = null; // first frame sits on the opening view
  requestAnimationFrame(frame);
  // Debug handle for screenshots and tuning.
  window.lotse = { state, seek, setPlaying, select, setMode, camera, controls };
}
window.claude?.hot?.snapshot?.(() => ({ t: state.t }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
