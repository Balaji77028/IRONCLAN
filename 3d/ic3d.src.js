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
  const loaded = [];
  [-1, 1].forEach(side => {
    plates.forEach(([r, t, x], i) => {
      const pg = new THREE.Group(); pg.position.x = side * x;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 56), plateM); p.rotation.z = Math.PI / 2; pg.add(p);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 12, 64), i === 0 ? accent : steel); rim.rotation.y = Math.PI / 2; rim.position.x = side * (t / 2); pg.add(rim);
      g.add(pg); loaded.push({ pg, i, cur: 0 });
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 32), steel); collar.rotation.z = Math.PI / 2; collar.position.x = side * 1.9; g.add(collar);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 32), accent); cap.rotation.z = Math.PI / 2; cap.position.x = side * 2.05; g.add(cap);
  });
  g.rotation.x = 0.35;
  const api = { group: g, p: 0, camera: [34, 0, 0.6, 7.4, 0], update(t, dt, st) {
    g.rotation.y += dt * (0.55 + Math.min(Math.abs(input.scroll - (g.userData.ls || 0)) * 0.02, 3)); g.userData.ls = input.scroll;
    g.rotation.x = 0.35 + st.py * 0.25; g.rotation.z = Math.sin(t * 0.8) * 0.06 + st.px * 0.12;
    g.position.y = Math.sin(t * 1.2) * 0.08;
    accent.emissiveIntensity = 0.18 + api.p * 0.7;
    loaded.forEach(o => { // plate i loads onto the bar over the i-th third of today's sets
      const want = Math.max(0, Math.min(1, api.p * 3 - o.i)); o.cur += (want - o.cur) * Math.min(1, dt * 5);
      o.pg.scale.setScalar(Math.max(0.001, o.cur)); o.pg.visible = o.cur > 0.01;
    });
  } };
  return api;
}

function buildMoon() {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 256);
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 90; i++) { const cx = rnd() * 512, cy = rnd() * 256, r = 4 + rnd() * 26; const gr = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r); gr.addColorStop(0, 'rgba(40,40,40,0.9)'); gr.addColorStop(0.75, 'rgba(60,60,60,0.5)'); gr.addColorStop(0.9, 'rgba(220,220,220,0.8)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  const bump = new THREE.CanvasTexture(c);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.35, 64, 48), new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: 0.96, metalness: 0, bumpMap: bump, bumpScale: 3.2, envMapIntensity: 0.0, emissive: 0x0b1419, emissiveIntensity: 0.8 }));
  g.add(moon);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 24), new THREE.MeshBasicMaterial({ color: brandAlt(), transparent: true, opacity: 0.05, side: THREE.BackSide })); g.add(glow);
  const pts = []; for (let i = 0; i < 260; i++) { const r = 5 + rnd() * 5, a = rnd() * 6.28, b = (rnd() - 0.5) * 3; pts.push(Math.cos(a) * r, b * 1.4, -2 - Math.abs(Math.sin(a)) * r * 0.6); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.85 })); g.add(stars);
  const api = { group: g, p: 0, shown: 0, camera: [32, 0, 0, 7, 0], update(t, dt, st) {
    // sleep progress -> moon phase: 0h = new moon, goal reached = full moon
    api.shown += (api.p - api.shown) * Math.min(1, dt * 2.5); const ang = Math.acos(Math.max(-1, Math.min(1, 2 * api.shown - 1)));
    if (st.key) { st.key.position.set(Math.sin(ang) * 5, 0.6, Math.cos(ang) * 5); st.key.intensity = 2.6; st.rim.intensity = 0.0; }
    glow.material.opacity = 0.02 + 0.08 * api.shown;
    moon.rotation.y += dt * 0.12; stars.rotation.y = t * 0.01 + st.px * 0.08; g.rotation.x = st.py * 0.15; glow.scale.setScalar(1 + Math.sin(t * 1.4) * 0.025);
    moon.position.set(Math.sin(t * 0.3) * 0.1 + 0.9, Math.sin(t * 0.7) * 0.08, 0);
    glow.position.copy(moon.position);
  }, dispose() { bump.dispose(); } };
  return api;
}

function buildApple() {
  const g = new THREE.Group();
  const unripe = new THREE.Color(0x9fc46a), ripe = new THREE.Color(0xd8362f);
  const prof = [[0, -0.95], [0.45, -0.92], [0.85, -0.6], [1.0, 0.05], [0.9, 0.62], [0.52, 0.93], [0.16, 0.8], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y));
  const curve = new THREE.SplineCurve(prof).getPoints(40);
  const body = new THREE.Mesh(new THREE.LatheGeometry(curve, 64), new THREE.MeshPhysicalMaterial({ color: 0xd8362f, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18 }));
  g.add(body);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.9 })); stem.position.set(0.03, 0.98, 0); stem.rotation.z = -0.18; g.add(stem);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), new THREE.MeshStandardMaterial({ color: brandAlt(), roughness: 0.5 })); leaf.scale.set(1, 0.14, 0.52); leaf.position.set(0.34, 1.08, 0); leaf.rotation.z = 0.5; g.add(leaf);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: brandAlt(), transparent: true, opacity: 0.55 })); ring.rotation.x = Math.PI / 2.4; g.add(ring);
  const orbit = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: brandAlt() })); g.add(orbit);
  const api = { group: g, p: 0, shown: 0, camera: [32, 0, 0.3, 6.6, 0.05], update(t, dt, st) {
    api.shown += (api.p - api.shown) * Math.min(1, dt * 4); body.material.color.copy(unripe).lerp(ripe, Math.min(1, api.shown)); const gs = 0.55 + 0.45 * Math.min(1, api.shown); body.scale.setScalar(gs); body.position.y = (gs - 1) * 0.9; ring.material.opacity = 0.25 + 0.4 * api.shown;
    body.rotation.y += dt * 0.7; stem.rotation.y = body.rotation.y; leaf.rotation.y = body.rotation.y;
    g.position.y = Math.sin(t * 1.3) * 0.08; g.rotation.x = 0.18 + st.py * 0.25; g.rotation.z = st.px * 0.18;
    orbit.position.set(Math.cos(t * 1.1) * 1.55, Math.sin(t * 1.1) * 1.55 * Math.sin(Math.PI / 2.4) * 0.0 + Math.sin(t * 1.1) * 0.6, Math.sin(t * 1.1) * 1.55 * 0.74);
  } };
  return api;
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

// ------------------------------------------------------------------ one shared renderer, cached scenes
const shared = { renderer: null, canvas: null, env: null };
const sceneCache = {};
function getShared() {
  if (shared.renderer) return shared;
  const canvas = document.createElement('canvas'); canvas.className = 'ic3d-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = isDark() ? 1.05 : 1.15;
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(new RoomEnvironment(), 0.04); pm.dispose();
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  Object.assign(shared, { renderer, canvas, env }); return shared;
}
function getScene(name) {
  if (sceneCache[name]) return sceneCache[name];
  const S = getShared(); const scene = new THREE.Scene();
  scene.environment = S.env.texture; scene.environmentIntensity = name === 'vision' ? 0.35 : (name === 'sleep' ? 0.05 : (isDark() ? 0.55 : 0.8));
  const key = new THREE.DirectionalLight(0xffffff, name === 'vision' ? 1.1 : (isDark() ? 1.4 : 1.8)); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(brandAlt(), name === 'vision' ? 0.6 : 1.2); rim.position.set(-4, 2, -3); scene.add(rim);
  const built = BUILDERS[name](); scene.add(built.group);
  const c = built.camera; const camera = new THREE.PerspectiveCamera(c[0], 1, 0.1, 100); camera.position.set(c[1], c[2], c[3]); camera.lookAt(0, c[4], 0);
  return (sceneCache[name] = { scene, built, camera, key, rim, t: 0 });
}

class Stage {
  constructor(name, host) {
    const S = getShared(), sc = getScene(name);
    this.name = name; this.host = host; this.px = 0; this.py = 0; this.visible = true; this.dead = false;
    this.canvas = S.canvas; this.renderer = S.renderer; this.scene = sc.scene; this.built = sc.built; this.camera = sc.camera; this.key = sc.key; this.rim = sc.rim; this.sc = sc;
    this.t = sc.t;
    this.ro = new ResizeObserver(() => this.resize()); this.attach(host);
    this.io = new IntersectionObserver(es => { this.visible = es.some(e => e.isIntersecting); }, { threshold: 0.01 }); this.io.observe(this.canvas);
    this.last = performance.now(); this.tick = this.tick.bind(this); this.raf = requestAnimationFrame(this.tick);
    this.onVis = () => { this.last = performance.now(); }; document.addEventListener('visibilitychange', this.onVis);
  }
  attach(host) {
    this.host = host; host.insertBefore(this.canvas, host.firstChild); this.ro.disconnect(); this.ro.observe(host); this.resize();
  }
  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight), pr = this.renderer.getPixelRatio();
    if (this.canvas.width !== Math.round(w * pr) || this.canvas.height !== Math.round(h * pr)) this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.camera.aspect = w / h; this.camera.fov = this.built.camera[0] * (w / h < 1.6 ? 1.35 : 1); this.camera.updateProjectionMatrix();
    this.renderOnce(); // never leave a blank canvas
  }
  renderOnce() { this.built.update(this.t, 0.016, this); this.renderer.render(this.scene, this.camera); }
  tick(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden || !this.visible) { this.last = now; return; }
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now;
    if (reduceMotion()) { this.built.update(this.t, dt, this); this.renderer.render(this.scene, this.camera); return; }
    this.t += dt; this.sc.t = this.t;
    this.px += (input.x - this.px) * Math.min(1, dt * 4); this.py += (input.y - this.py) * Math.min(1, dt * 4);
    this.built.update(this.t, dt, this); this.renderer.render(this.scene, this.camera);
  }
  dispose() { // release the view only; renderer + scene stay cached so the next tab is instant
    if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.onVis);
    this.sc.t = this.t; if (this.canvas.parentNode === this.host) this.canvas.remove();
  }
}

// build + compile every scene during idle time so tab switches never hitch
function prewarm() {
  const names = ['workout', 'sleep', 'diet', 'vision']; let i = 0;
  const idle = window.requestIdleCallback || (f => setTimeout(f, 250));
  (function next() { if (i >= names.length) return; idle(() => { try { const sc = getScene(names[i]); getShared().renderer.compile(sc.scene, sc.camera); } catch (e) {} i++; next(); }, { timeout: 3000 }); })();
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
  if (SLOT_TABS[tab]) { name = SLOT_TABS[tab]; host = ensureSlot(); host.classList.remove('hidden'); host.setAttribute('aria-label', '3D model: ' + CAPTIONS[name]); host.setAttribute('data-caption', CAPTIONS[name]); setTimeout(syncData, 0); }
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
  setInterval(syncData, 300);
  const vc = document.getElementById('visionViewContainer');
  new MutationObserver(() => { if (document.body.getAttribute('data-active-tab') === 'vision') syncStage(); }).observe(vc, { childList: true });
  if (typeof window.visionBurst === 'function') {
    const orig = window.visionBurst;
    window.visionBurst = function (x, y, big) { try { if (stage && stage.name === 'vision') stage.built.api.splash(!!big); } catch (e) {} return orig.apply(this, arguments); };
  }
}

// ------------------------------------------------------------------ live data -> models (read from the app's own state / DOM)
const fmtH = h => Math.floor(h) + 'h ' + String(Math.round((h % 1) * 60)).padStart(2, '0') + 'm';
function readProgress(name) {
  try {
    if (name === 'sleep') {
      const rec = appState.sleepLogs && appState.sleepLogs[getTodayDateStr()]; const h = rec ? Math.max(0, Number(rec.hours) || 0) : 0, goal = (rec && Number(rec.goal)) || 8;
      return { p: Math.min(1, h / goal), cap: h > 0 ? 'Rest · ' + fmtH(h) + ' of ' + goal + 'h' : 'Rest · not logged yet' };
    }
    if (name === 'workout') {
      const d = parseInt(document.getElementById('setsDoneCount').textContent, 10) || 0, t = parseInt(document.getElementById('setsTotalCount').textContent, 10) || 0;
      return { p: t ? Math.min(1, d / t) : 0, cap: 'Train · ' + d + ' of ' + t + ' sets' };
    }
    if (name === 'diet') {
      const m = /([\d,]+)\s*\/\s*([\d,]+)\s*kcal/.exec(document.getElementById('dietLoggedSummary').textContent || '');
      const e = m ? parseInt(m[1].replace(/,/g, ''), 10) : 0, g = m ? parseInt(m[2].replace(/,/g, ''), 10) : 0;
      return { p: g ? Math.min(1, e / g) : 0, cap: 'Fuel · ' + e.toLocaleString() + ' of ' + g.toLocaleString() + ' kcal' };
    }
  } catch (e) {}
  return null;
}
function syncData() {
  if (!stage) return;
  if (stage.name === 'vision') { stage.built.api.target = -1.15 + visionLevel() * 1.55; return; }
  const r = readProgress(stage.name); if (!r) return;
  stage.built.p = r.p;
  if (heroSlot && heroSlot.getAttribute('data-caption') !== r.cap) { heroSlot.setAttribute('data-caption', r.cap); heroSlot.setAttribute('aria-label', '3D model: ' + r.cap); }
  if (reduceMotion()) stage.renderOnce();
}

function boot() {
  if (!webglOk()) { document.body.classList.add('ic3d-nogl'); return; }
  startVisionSync();
  new MutationObserver(syncStage).observe(document.body, { attributes: true, attributeFilter: ['data-active-tab'] });
  new MutationObserver(() => { if (stage) { stage.renderer.toneMappingExposure = isDark() ? 1.05 : 1.15; } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  syncStage(); syncData(); prewarm();
  window.IC3D = { get stage() { return stage; }, input };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
