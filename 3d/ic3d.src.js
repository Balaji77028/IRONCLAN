import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const cssVar = (n, fb) => (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || fb;
const isDark = () => document.documentElement.classList.contains('dark');
const brandColor = () => new THREE.Color(cssVar('--brand', '#0E8186'));
const brandAlt = () => new THREE.Color(cssVar('--brand-alt', '#4DB8BD'));

// ------------------------------------------------------------------ shared pointer / scroll input
const input = { x: 0, y: 0, sx: 0, sy: 0, scroll: 0 };
addEventListener('pointermove', e => { input.x = (e.clientX / innerWidth) * 2 - 1; input.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
addEventListener('scroll', () => { input.scroll = scrollY; }, { passive: true });

// ------------------------------------------------------------------ scene builders
// each returns { group, camera:[fov,x,y,z,lookY], update(t, dt, stage), dispose?() }
function metal(color, rough = 0.3, met = 1) { return new THREE.MeshStandardMaterial({ color, metalness: met, roughness: rough }); }

function buildDumbbell() {
  const g = new THREE.Group();
  const steel = metal(0xaab7bd, 0.25);
  const plateM = metal(0x1c262b, 0.38, 0.65);
  const accent = new THREE.MeshStandardMaterial({ color: brandAlt(), metalness: 0.45, roughness: 0.3, emissive: brandAlt(), emissiveIntensity: 0.18 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 4.1, 40), steel); bar.rotation.z = Math.PI / 2; g.add(bar);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 1.3, 40), metal(0x3a464c, 0.7, 0.4)); grip.rotation.z = Math.PI / 2; g.add(grip);
  const plates = [[1.0, 0.3, 1.0], [0.82, 0.24, 1.36], [0.64, 0.22, 1.66]];
  [-1, 1].forEach(side => {
    plates.forEach(([r, t, x], i) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 56), plateM); p.rotation.z = Math.PI / 2; p.position.x = side * x; g.add(p);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 12, 64), i === 0 ? accent : steel); rim.rotation.y = Math.PI / 2; rim.position.x = side * (x + t / 2); g.add(rim);
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 32), steel); collar.rotation.z = Math.PI / 2; collar.position.x = side * 1.9; g.add(collar);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 32), accent); cap.rotation.z = Math.PI / 2; cap.position.x = side * 2.05; g.add(cap);
  });
  g.rotation.x = 0.35;
  return { group: g, camera: [34, 0, 0.6, 7.4, 0], update(t, dt, st) {
    g.rotation.y += dt * (0.55 + Math.min(Math.abs(input.scroll - (g.userData.ls || 0)) * 0.02, 3)); g.userData.ls = input.scroll;
    g.rotation.x = 0.35 + st.py * 0.25; g.rotation.z = Math.sin(t * 0.8) * 0.06 + st.px * 0.12;
    g.position.y = Math.sin(t * 1.2) * 0.08;
  } };
}


function buildMoon() {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 256);
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 90; i++) { const cx = rnd() * 512, cy = rnd() * 256, r = 4 + rnd() * 26; const gr = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r); gr.addColorStop(0, 'rgba(40,40,40,0.9)'); gr.addColorStop(0.75, 'rgba(60,60,60,0.5)'); gr.addColorStop(0.9, 'rgba(220,220,220,0.8)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  const bump = new THREE.CanvasTexture(c);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.35, 64, 48), new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: 0.96, metalness: 0, bumpMap: bump, bumpScale: 3.2 }));
  g.add(moon);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 24), new THREE.MeshBasicMaterial({ color: brandAlt(), transparent: true, opacity: 0.05, side: THREE.BackSide })); g.add(glow);
  const pts = []; for (let i = 0; i < 260; i++) { const r = 5 + rnd() * 5, a = rnd() * 6.28, b = (rnd() - 0.5) * 3; pts.push(Math.cos(a) * r, b * 1.4, -2 - Math.abs(Math.sin(a)) * r * 0.6); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.85 })); g.add(stars);
  return { group: g, camera: [32, 0, 0, 7, 0], extraLight: true, update(t, dt, st) {
    moon.rotation.y += dt * 0.12; stars.rotation.y = t * 0.01 + st.px * 0.08; g.rotation.x = st.py * 0.15; glow.scale.setScalar(1 + Math.sin(t * 1.4) * 0.025);
    moon.position.set(Math.sin(t * 0.3) * 0.1 + 0.9, Math.sin(t * 0.7) * 0.08, 0);
    glow.position.copy(moon.position);
  }, dispose() { bump.dispose(); } };
}

function buildApple() {
  const g = new THREE.Group();
  const prof = [[0, -0.95], [0.45, -0.92], [0.85, -0.6], [1.0, 0.05], [0.9, 0.62], [0.52, 0.93], [0.16, 0.8], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(prof).getPoints(40);
  const body = new THREE.Mesh(new THREE.LatheGeometry(curve, 64), new THREE.MeshPhysicalMaterial({ color: 0xd8362f, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18 }));
  g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.9 })); stem.position.set(0.03, 0.98, 0); stem.rotation.z = -0.18; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), new THREE.MeshStandardMaterial({ color: brandAlt(), roughness: 0.5 })); leaf.scale.set(1, 0.14, 0.52); leaf.position.set(0.34, 1.08, 0); leaf.rotation.z = 0.5; g.add(leaf);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: brandAlt(), transparent: true, opacity: 0.55 })); ring.rotation.x = Math.PI / 2.4; g.add(ring);
  const orbit = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: brandAlt() })); g.add(orbit);
  return { group: g, camera: [32, 0, 0.3, 6.6, 0.05], update(t, dt, st) {
    body.rotation.y += dt * 0.7; stem.rotation.y = body.rotation.y; leaf.rotation.y = body.rotation.y;
    g.position.y = Math.sin(t * 1.3) * 0.08; g.rotation.x = 0.18 + st.py * 0.25; g.rotation.z = st.px * 0.18;
    orbit.position.set(Math.cos(t * 1.1) * 1.55, Math.sin(t * 1.1) * 1.55 * Math.sin(Math.PI / 2.4) * 0.0 + Math.sin(t * 1.1) * 0.6, Math.sin(t * 1.1) * 1.55 * 0.74);
  } };
}

function buildWater() {
  const g = new THREE.Group();
  const W = 16, D = 8, sx = 110, sz = 44;
  const geo = new THREE.PlaneGeometry(W, D, sx, sz); geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshStandardMaterial({ color: isDark() ? 0x1f9ba1 : 0x14a0a8, roughness: 0.32, metalness: 0.05, envMapIntensity: 0.35, transparent: true, opacity: 0.94, side: THREE.DoubleSide });
  const sea = new THREE.Mesh(geo, mat); sea.position.z = -1; g.add(sea);
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, 6, D), new THREE.MeshStandardMaterial({ color: isDark() ? 0x0b5a61 : 0x0e7a82, roughness: 0.6, envMapIntensity: 0.2, transparent: true, opacity: 0.95 })); body.position.set(0, -3.05, -1); g.add(body);
  // skyline behind the water
  const bm = new THREE.MeshStandardMaterial({ color: isDark() ? 0x0c2a30 : 0x8fcdd1, roughness: 0.8 });
  let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const city = new THREE.Group();
  for (let i = 0; i < 34; i++) { const w = 0.3 + rnd() * 0.45, h = 0.8 + rnd() * 2.6; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), bm); b.position.set(-7.6 + i * 0.46 + rnd() * 0.1, -1.5 + h / 2, -4.6 - rnd() * 0.6); city.add(b); }
  g.add(city);
  const drops = []; const dropGeo = new THREE.SphereGeometry(0.09, 14, 10), dropMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, emissive: brandAlt(), emissiveIntensity: 0.4 });
  function spawnDrop(x, y, z, vx, vy, vz, life) { const m = new THREE.Mesh(dropGeo, dropMat); m.position.set(x, y, z); m.userData = { vx, vy, vz, life, max: life }; g.add(m); drops.push(m); }
  const api = { level: 0, target: 0, splash(big) { const n = big ? 46 : 14; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = (big ? 2.4 : 1.4) * (0.4 + Math.random()); spawnDrop((Math.random() - 0.5) * 1.2, api.level, 0, Math.cos(a) * sp * 0.6, 2 + Math.random() * (big ? 3.8 : 2.2), Math.sin(a) * sp * 0.4, 1.4 + Math.random() * 0.8); } } };
  let idle = 0;
  return { group: g, camera: [38, 0, 1.5, 7.4, 0.2], api, update(t, dt, st) {
    api.level += (api.target - api.level) * Math.min(1, dt * 1.8);
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { const x = base[i], z = base[i + 2]; p[i + 1] = Math.sin(x * 0.9 + t * 1.5) * 0.09 + Math.sin(z * 1.4 + t * 1.1) * 0.07 + Math.sin((x + z) * 0.5 + t * 0.8) * 0.12; }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    sea.position.y = api.level; body.position.y = api.level - 3.05;
    city.position.x = st.px * 0.25; g.rotation.y = st.px * 0.06;
    idle += dt; if (idle > 2.4) { idle = 0; spawnDrop((Math.random() - 0.5) * 6, api.level, -0.5, 0, 1.8 + Math.random(), 0, 1.1); }
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i], u = d.userData; u.vy -= 6.5 * dt; d.position.x += u.vx * dt; d.position.y += u.vy * dt; d.position.z += u.vz * dt; u.life -= dt; d.scale.setScalar(Math.max(0.05, u.life / u.max)); if (u.life <= 0) { g.remove(d); drops.splice(i, 1); } }
  }, dispose() { dropGeo.dispose(); dropMat.dispose(); } };
}

const BUILDERS = { workout: buildDumbbell, sleep: buildMoon, diet: buildApple, vision: buildWater };

// ------------------------------------------------------------------ stage (renderer + loop for one canvas)
class Stage {
  constructor(name, host) {
    this.name = name; this.host = host; this.px = 0; this.py = 0; this.t = 0; this.visible = true; this.dead = false;
    this.canvas = document.createElement('canvas'); this.canvas.className = 'ic3d-canvas'; this.canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = isDark() ? 1.05 : 1.15;
    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(this.renderer); this.env = pm.fromScene(new RoomEnvironment(), 0.04); pm.dispose();
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = isDark() ? 0.55 : 0.8;
    const key = new THREE.DirectionalLight(0xffffff, isDark() ? 1.4 : 1.8); key.position.set(3, 4, 5); this.scene.add(key);
    const rim = new THREE.DirectionalLight(brandAlt(), 1.2); rim.position.set(-4, 2, -3); this.scene.add(rim);
    this.built = BUILDERS[name](); this.scene.add(this.built.group);
    if (name === 'vision') { this.scene.environmentIntensity = 0.35; key.intensity = 1.1; rim.intensity = 0.6; }
    const c = this.built.camera; this.camera = new THREE.PerspectiveCamera(c[0], 1, 0.1, 100); this.camera.position.set(c[1], c[2], c[3]); this.camera.lookAt(0, c[4], 0);
    this.ro = new ResizeObserver(() => this.resize()); this.attach(host);
    this.io = new IntersectionObserver(es => { this.visible = es.some(e => e.isIntersecting); }, { threshold: 0.01 }); this.io.observe(this.canvas);
    this.last = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
    this.onVis = () => { this.last = performance.now(); }; document.addEventListener('visibilitychange', this.onVis);
  }
  attach(host) {
    this.host = host; host.insertBefore(this.canvas, host.firstChild); this.ro.disconnect(); this.ro.observe(host); this.resize();
  }
  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false); this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h;
    // keep the model framed on narrow screens
    this.camera.fov = this.built.camera[0] * (w / h < 1.6 ? 1.35 : 1); this.camera.updateProjectionMatrix();
    if (reduceMotion()) this.renderOnce();
  }
  renderOnce() { this.built.update(this.t, 0.016, this); this.renderer.render(this.scene, this.camera); }
  tick(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden || !this.visible) { this.last = now; return; }
    if (reduceMotion()) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    this.px += (input.x - this.px) * Math.min(1, dt * 4); this.py += (input.y - this.py) * Math.min(1, dt * 4);
    this.built.update(this.t, dt, this); this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.onVis);
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ['map', 'bumpMap'].forEach(k => m[k] && m[k].dispose()); m.dispose(); }); });
    if (this.built.dispose) this.built.dispose(); this.env.dispose(); this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch (e) {} this.canvas.remove();
  }
}

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

// ------------------------------------------------------------------ tab wiring (no changes to the app's own logic)
let stage = null;
let heroSlot = null;
const SLOT_TABS = { workout: 'workout', sleep: 'sleep', diet: 'diet' };

function ensureSlot() {
  if (heroSlot) return heroSlot;
  heroSlot = document.createElement('div'); heroSlot.id = 'ic3dHero'; heroSlot.className = 'ic3d-hero hidden'; heroSlot.setAttribute('role', 'img');
  const first = document.getElementById('workoutViewContainer');
  first.parentNode.insertBefore(heroSlot, first);
  return heroSlot;
}
const CAPTIONS = { workout: 'Train', sleep: 'Rest', diet: 'Fuel' };

function syncStage() {
  const tab = document.body.getAttribute('data-active-tab') || 'workout';
  let name = null, host = null;
  if (SLOT_TABS[tab]) { name = SLOT_TABS[tab]; host = ensureSlot(); host.classList.remove('hidden'); host.setAttribute('aria-label', '3D model: ' + CAPTIONS[name]); host.setAttribute('data-caption', CAPTIONS[name]); }
  else if (heroSlot) heroSlot.classList.add('hidden');
  if (tab === 'vision') { host = document.querySelector('#visionViewContainer .v-hero'); name = host ? 'vision' : null; if (host) host.classList.add('ic3d-on'); }
  if (!name || !host) { if (stage && tab !== 'vision') { stage.dispose(); stage = null; } else if (stage && stage.name === 'vision' && tab === 'vision') { /* waiting for render */ } return; }
  if (stage && stage.name === name) { if (stage.host !== host) stage.attach(host); return; }
  if (stage) { stage.dispose(); stage = null; }
  try { stage = new Stage(name, host); } catch (e) { console.warn('3D disabled:', e && e.message); stage = null; if (host) host.classList.remove('ic3d-on'); return; }
  document.body.classList.add('ic3d-active');
}
function visionLevel() {
  try { return Math.min(1, visionTotalPoints(appState.vision) / 6000); } catch (e) { return 0; }
}
function startVisionSync() {
  setInterval(() => { if (stage && stage.name === 'vision') { const r = visionLevel(); stage.built.api.target = -1.15 + r * 1.55; } }, 400);
  const vc = document.getElementById('visionViewContainer');
  new MutationObserver(() => { if (document.body.getAttribute('data-active-tab') === 'vision') syncStage(); }).observe(vc, { childList: true });
  if (typeof window.visionBurst === 'function') {
    const orig = window.visionBurst;
    window.visionBurst = function (x, y, big) { try { if (stage && stage.name === 'vision') stage.built.api.splash(!!big); } catch (e) {} return orig.apply(this, arguments); };
  }
}

// ------------------------------------------------------------------ CSS 3D card tilt (fine pointers only)
function initTilt() {
  if (reduceMotion() || !matchMedia('(pointer: fine)').matches) return;
  let el = null;
  document.addEventListener('pointermove', e => {
    const t = e.target.closest && e.target.closest('.ios-card, .v-cut-card');
    if (el && el !== t) { el.style.transform = ''; el = null; }
    if (!t || t.closest('.modal-backdrop')) return;
    el = t; const r = t.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    t.style.transform = 'perspective(900px) rotateX(' + (-py * 3.2).toFixed(2) + 'deg) rotateY(' + (px * 4).toFixed(2) + 'deg) translateZ(0)';
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (el) { el.style.transform = ''; el = null; } }, true);
}

function boot() {
  if (!webglOk()) { document.body.classList.add('ic3d-nogl'); return; }
  startVisionSync();
  new MutationObserver(syncStage).observe(document.body, { attributes: true, attributeFilter: ['data-active-tab'] });
  new MutationObserver(() => { if (stage) { stage.renderer.toneMappingExposure = isDark() ? 1.05 : 1.15; } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  syncStage(); initTilt();
  window.IC3D = { get stage() { return stage; }, input };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
