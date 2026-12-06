// Recognisable shapes instead of abstract markers: a caged quadcopter (with the position
// chip and its blinking beacon), a fire truck, a firefighter, a person in need, flames
// and a hazard sign. Each returns a THREE.Group; animated parts sit in userData.
import * as THREE from 'three';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o });
const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const GLOW = glowTex();
export const glow = (color, size, opacity = 0.9) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity }));
  s.scale.setScalar(size); return s;
};

// ---------- drone: ~1.3 m span, guards in the drone's own colour ----------
export function makeDrone(tint) {
  const g = new THREE.Group();
  const shell = mat('#d9dcdf', { roughness: 0.5 }), dark = mat('#33373c');
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.34), shell); g.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.26), dark); lid.position.y = 0.09; g.add(lid);
  const rotors = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = sx * 0.42, z = sz * 0.42;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.06), dark); arm.position.set(x / 2, 0, z / 2); arm.rotation.y = -Math.atan2(z, x); g.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), dark); motor.position.set(x, 0.03, z); g.add(motor);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 6, 32), flat(tint)); guard.rotation.x = Math.PI / 2; guard.position.set(x, 0.05, z); g.add(guard);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), flat('#e9e6df', { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.set(x, 0.085, z); g.add(disc);
    const blades = new THREE.Group(); blades.position.set(x, 0.085, z);
    for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.008, 0.035), flat('#e9e6df')); b.rotation.y = a; blades.add(b); }
    g.add(blades); rotors.push(blades);
  }
  // protective cage: two rounded rails
  const rail = (y) => {
    const pts = [], R = 0.3, h = 0.72 - R;
    for (const [cx, cz, a0] of [[h, h, 0], [-h, h, Math.PI / 2], [-h, -h, Math.PI], [h, -h, Math.PI * 1.5]]) for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R)); }
    pts.push(pts[0].clone());
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#9da1a3', transparent: true, opacity: 0.75 }));
  };
  g.add(rail(-0.09), rail(0.16));
  // sensors on the nose: camera, thermal, radar
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mat('#15181b')); cam.position.set(0, -0.04, 0.2); g.add(cam);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), flat('#62d6ea')); lens.position.set(0, -0.04, 0.262); g.add(lens);
  const thermal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), flat('#ff6a3d')); thermal.position.set(-0.12, -0.08, 0.17); g.add(thermal);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), flat('#b48cf2')); radar.position.set(0.12, -0.08, 0.17); g.add(radar);
  // data-link antenna
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), flat('#e9e6df')); mast.position.set(0.14, 0.2, -0.1); g.add(mast);
  // the position chip: a small board on the lid with a blinking beacon
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.1), flat('#1d5b3d')); board.position.set(-0.07, 0.117, -0.03); g.add(board);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.05), flat('#0d0f11')); chip.position.set(-0.07, 0.128, -0.03); g.add(chip);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), flat('#ff3347')); led.position.set(-0.07, 0.145, -0.03); g.add(led);
  const beacon = glow('#ff3347', 0.4, 1); beacon.position.copy(led.position); g.add(beacon);
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.075, 32), flat('#ff3347', { transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  pulse.rotation.x = -Math.PI / 2; pulse.position.set(-0.07, 0.15, -0.03); g.add(pulse);
  g.userData = {
    rotors, led, beacon, pulse,
    parts: { chip: new THREE.Vector3(-0.07, 0.16, -0.03), sensors: new THREE.Vector3(0, -0.05, 0.27), link: new THREE.Vector3(0.14, 0.3, -0.1), cage: new THREE.Vector3(0.72, 0.03, 0.3) },
  };
  return g;
}
export function animateDrone(d, wall, focus = 0) {
  const u = d.userData;
  u.rotors.forEach((b, i) => { b.rotation.y = wall * (40 + i * 3); });
  const on = (wall * 2.2) % 1 < 0.5; // blinking beacon at the position chip
  u.led.material.color.set(on ? '#ff6b78' : '#4a0f15'); // the position chip blinks red
  u.beacon.material.opacity = on ? 1 : 0.15;
  const k = (wall * 1.1) % 1;
  u.pulse.scale.setScalar(1 + k * (3 + 1.5 * focus)); u.pulse.material.opacity = (1 - k) * (0.4 + 0.6 * focus);
}

// ---------- fire truck: 8 m, red, ladder, blue lights ----------
export function makeTruck() {
  const g = new THREE.Group();
  const red = mat('#b3261e', { roughness: 0.5 }), white = mat('#e9e6df'), dark = mat('#1a1c1f'), steel = mat('#9da1a3', { metalness: 0.4 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.3, 2.5), red); box.position.set(-1.2, 1.75, 0); g.add(box);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.62, 0.22, 2.52), white); stripe.position.set(-1.2, 1.3, 0); g.add(stripe);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 2.5), red); cab.position.set(2.7, 1.65, 0); g.add(cab);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 2.2), flat('#2a3a44')); glass.position.set(3.82, 2.15, 0); g.add(glass);
  for (const x of [-3, -0.6, 2.6]) for (const z of [-1.2, 1.2]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 16), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w);
  }
  // ladder on the roof
  for (const z of [-0.45, 0.45]) { const r = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.1, 0.1), steel); r.position.set(-0.9, 3.05, z); g.add(r); }
  for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.9), steel); r.position.set(-3.6 + i * 0.5, 3.05, 0); g.add(r); }
  const lights = [];
  for (const z of [-0.8, 0.8]) { const l = glow('#4f8dff', 2.2, 1); l.position.set(2.7, 2.85, z); g.add(l); lights.push(l); }
  g.userData = { lights };
  return g;
}
export function animateTruck(t, wall) {
  t.userData.lights.forEach((l, i) => { l.material.opacity = ((wall * 6 + i * 0.5) % 1) < 0.5 ? 1 : 0.1; });
}

// ---------- firefighter: sand turnout gear, yellow/silver stripes, white helmet, air tank ----------
export function makeFirefighter() {
  const g = new THREE.Group();
  const gear = mat('#c4ad7e', { roughness: 0.85 }), stripeY = flat('#d9f24a'), stripeS = mat('#cfd3d6', { metalness: 0.6, roughness: 0.3 });
  const boot = mat('#141518'), glove = mat('#1c1d20'), helmet = mat('#f4f2e8', { roughness: 0.3 }), steel = mat('#b9bec2', { metalness: 0.7, roughness: 0.3 }), skin = mat('#b8896b');
  const cap = (r, h, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 4, 12), m);
  for (const x of [-0.11, 0.11]) {
    const leg = cap(0.095, 0.55, gear); leg.position.set(x, 0.5, 0); g.add(leg);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), stripeY); band.position.set(x, 0.32, 0); g.add(band);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.26), boot); b.position.set(x, 0.07, 0.03); g.add(b);
  }
  const torso = cap(0.21, 0.42, gear); torso.scale.set(1.25, 1, 0.85); torso.position.y = 1.13; g.add(torso);
  for (const [y, m] of [[0.9, stripeY], [0.94, stripeS], [0.98, stripeY]]) { const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.035, 18), m); s2.scale.z = 0.72; s2.position.y = y; g.add(s2); }
  for (const x of [-0.07, 0.07]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.02), stripeY); v.position.set(x, 1.15, 0.19); g.add(v); }
  for (const sx of [-1, 1]) {
    const arm = cap(0.075, 0.46, gear); arm.position.set(sx * 0.33, 1.1, 0.02); arm.rotation.z = sx * 0.12; g.add(arm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), stripeY); cuff.position.set(sx * 0.36, 0.9, 0.02); g.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), glove); hand.position.set(sx * 0.37, 0.8, 0.03); g.add(hand);
  }
  const tank = cap(0.09, 0.36, steel); tank.position.set(0, 1.15, -0.25); g.add(tank);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skin); head.position.y = 1.6; g.add(head);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.4), mat('#25282c')); mask.position.set(0, 1.58, 0.05); g.add(mask);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), helmet); hat.scale.set(1, 1.1, 1.15); hat.position.y = 1.64; g.add(hat);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 10, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.42, Math.PI * 0.16), mat('#c98a2a', { metalness: 0.5, roughness: 0.2 })); visor.position.y = 1.6; g.add(visor);
  g.userData = { gear };
  return g;
}

// ---------- person in need: lying on the floor, everyday clothes ----------
export function makeVictim() {
  const g = new THREE.Group();
  const jacket = mat('#a8323a'), jeans = mat('#3c5378'), skin = mat('#c99a7a'), hair = mat('#2a211c'), shoe = mat('#e9e6df');
  const cap = (r, h, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 4, 12), m);
  const lay = (o, x, y, z, rz = Math.PI / 2) => { o.rotation.z = rz; o.position.set(x, y, z); g.add(o); return o; };
  lay(cap(0.19, 0.42, jacket), 0.2, 0.2, 0);                                   // torso
  for (const z of [-0.1, 0.1]) { lay(cap(0.085, 0.62, jeans), -0.42, 0.1, z); const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), shoe); s.position.set(-0.82, 0.1, z); g.add(s); }
  const armA = lay(cap(0.07, 0.42, jacket), 0.3, 0.1, 0.3); armA.rotation.y = 0.5;
  const armB = lay(cap(0.07, 0.42, jacket), 0.55, 0.12, -0.28); armB.rotation.y = -0.9;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), skin); head.position.set(0.65, 0.17, 0.02); g.add(head);
  const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); h2.rotation.z = -Math.PI / 2; h2.position.set(0.67, 0.17, 0.02); g.add(h2);
  return g;
}

// ---------- flames ----------
export function makeFlames(w, d, n = 14, seed = 3) {
  const g = new THREE.Group(); let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const cols = ['#ff6a3d', '#ff9a3d', '#ffd36a'];
  for (let i = 0; i < n; i++) {
    const h = 1 + r() * 2.2, m = new THREE.Mesh(new THREE.ConeGeometry(0.35 + r() * 0.45, h, 8, 1, true), flat(cols[i % 3], { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set((r() - 0.5) * w, h / 2, (r() - 0.5) * d); m.userData = { h, ph: r() * 6 };
    g.add(m);
  }
  return g;
}
export function animateFlames(f, wall) {
  for (const m of f.children) { const k = 0.75 + 0.35 * Math.sin(wall * 9 + m.userData.ph) + 0.1 * Math.sin(wall * 23 + m.userData.ph); m.scale.set(1, k, 1); m.position.y = (m.userData.h * k) / 2; }
}

// ---------- hazard sign: red triangle with "!" ----------
let SIGN = null;
export function hazardSign(size = 3) {
  if (!SIGN) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ff3347'; x.beginPath(); x.moveTo(64, 8); x.lineTo(122, 116); x.lineTo(6, 116); x.closePath(); x.fill();
    x.fillStyle = '#ffffff'; x.font = 'bold 74px sans-serif'; x.textAlign = 'center'; x.fillText('!', 64, 104);
    SIGN = new THREE.CanvasTexture(c); SIGN.colorSpace = THREE.SRGBColorSpace;
  }
  // constant size on screen, so it reads from far away and does not fill the view up close
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SIGN, transparent: true, depthTest: false, sizeAttenuation: false }));
  s.scale.setScalar(size ? 0.04 : 0); s.renderOrder = 9; return s;
}
