const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'ironclan97'), 'utf8');
const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert(scriptMatches.length >= 2, 'Expected inline scripts in ironclan97');

// Validate JS syntax of both script blocks
scriptMatches.forEach((m, i) => {
  new Function(m[1]);
  console.log(`SCRIPT ${i} SYNTAX OK`);
});

// Extract pure functions & constants by evaluating script 1 inside a minimal DOM/browser stub
const makeEl = () => ({
  classList: { toggle() {}, add() {}, remove() {}, contains: () => true },
  setAttribute() {},
  getAttribute() { return ''; },
  addEventListener() {},
  querySelectorAll() { return []; },
  querySelector() { return null; },
  style: {},
  value: '',
  textContent: '',
  innerHTML: '',
  dataset: {},
  options: [],
  disabled: false,
  checked: false,
  offsetParent: null,
  focus() {},
  appendChild() {},
  getContext: () => ({
    setTransform() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, ellipse() {},
    createRadialGradient: () => ({ addColorStop() {} })
  }),
  getBoundingClientRect: () => ({ top: 0, left: 0, width: 100, height: 40, bottom: 40 })
});

const memStore = {};
const sandbox = {
  document: {
    documentElement: makeEl(),
    body: Object.assign(makeEl(), { setAttribute() {} }),
    getElementById: () => makeEl(),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    addEventListener() {},
    hidden: false,
    activeElement: null,
    createElement: () => makeEl()
  },
  window: {
    addEventListener() {},
    matchMedia: () => ({ matches: false }),
    devicePixelRatio: 1,
    innerWidth: 1024,
    innerHeight: 768
  },
  navigator: {},
  localStorage: {
    getItem: k => (k in memStore ? memStore[k] : null),
    setItem: (k, v) => { memStore[k] = String(v); },
    removeItem: k => { delete memStore[k]; }
  },
  requestAnimationFrame: () => 1,
  setTimeout: () => 1,
  clearTimeout() {},
  setInterval: () => 1,
  clearInterval() {},
  location: { protocol: 'http:' }
};
sandbox.window.IRONCLAN_CORE = {};
const vm = require('vm');
vm.createContext(sandbox);
vm.runInContext(scriptMatches[1][1], sandbox);

const core = sandbox.window.IRONCLAN_CORE;
assert(core && typeof core.calculateNutritionTargets === 'function', 'IRONCLAN_CORE must be exported');

// 1. Unified calorie & protein calculation consistency
const t1 = core.calculateNutritionTargets({ weight: 70, height: 175, goal: 'muscle_gain', proteinPerKg: 1.8 });
const t2 = core.calculateNutritionTargets({ weight: 70, height: 175, goal: 'muscle_gain', proteinPerKg: 1.8 });
assert.deepStrictEqual(t1, t2);
assert.strictEqual(t1.safeProteinG, 126);
assert(t1.proteinPerKg >= 1.6 && t1.proteinPerKg <= 2.0, 'Protein per kg should clamp to safe range');
const clampedLow = core.calculateNutritionTargets({ weight: 70, height: 175, goal: 'get_fit', proteinPerKg: 0.8 });
assert.strictEqual(clampedLow.proteinPerKg, 1.6);
const clampedHigh = core.calculateNutritionTargets({ weight: 70, height: 175, goal: 'fat_loss', proteinPerKg: 3.5 });
assert.strictEqual(clampedHigh.proteinPerKg, 2.0);
console.log('TEST 1 (Nutrition math & safe g/kg clamping) PASSED');

// 2. Cross-midnight sleep math edge cases
const plain = x => JSON.parse(JSON.stringify(x));
assert.deepStrictEqual(plain(core.computeSleepDurationFromTimes('10:30 PM', '06:30 AM')), { diffMins: 480, hours: 8, label: '8h 00m' });
assert.deepStrictEqual(plain(core.computeSleepDurationFromTimes('12:00 AM', '07:30 AM')), { diffMins: 450, hours: 7.5, label: '7h 30m' });
assert.deepStrictEqual(plain(core.computeSleepDurationFromTimes('11:45 PM', '12:15 AM')), { diffMins: 30, hours: 0.5, label: '0h 30m' });
console.log('TEST 2 (Cross-midnight sleep duration) PASSED');

// 3. Strict allergy hard filtering (including Indian ingredients)
const paneerMeal = { name: 'Low-Fat Paneer Bhurji (120g) + Poha', tags: ['dairy', 'milk'], prefs: ['vegetarian', 'omnivore'] };
const rotiChickenMeal = { name: 'Home-Style Chicken Curry, 2 Phulka Rotis', tags: ['gluten'], prefs: ['omnivore'], ingredients: ['Whole Wheat Atta'] };
const chanaMeal = { name: 'Roasted Chana + Makhana', tags: [], prefs: ['vegan', 'vegetarian', 'omnivore'] };

assert.strictEqual(core.isMealSafeForUser(paneerMeal, 'vegetarian', ['dairy']), false);
assert.strictEqual(core.isMealSafeForUser(paneerMeal, 'vegetarian', ['lactose']), false);
assert.strictEqual(core.isMealSafeForUser(paneerMeal, 'vegan', []), false);
assert.strictEqual(core.isMealSafeForUser(rotiChickenMeal, 'omnivore', ['wheat']), false);
assert.strictEqual(core.isMealSafeForUser(chanaMeal, 'vegan', ['dairy', 'gluten', 'soy', 'peanuts']), true);
console.log('TEST 3 (Strict allergy & Indian food filtering) PASSED');

// 4. Schema validation & v1->v3 migration
assert.strictEqual(core.validateBackupPayload(null).valid, false);
assert.strictEqual(core.validateBackupPayload({ days: [] }).valid, false);
assert.strictEqual(core.validateBackupPayload({ days: [{ shortLabel: 'MON', title: 'Push', exercises: [] }] }).valid, true);
const migrated = core.migrateAppState({
  days: [{ id: 'day-mon', shortLabel: 'MON', title: 'Upper', exercises: [{ name: 'Bench', muscle: 'Chest', sets: [{ weight: 50, reps: 8, done: true }] }] }],
  dietPlan: { preference: 'vegetarian', weight: 72 },
  attendance: { '2026-12-09': { status: 'attended', setsCompleted: 999, checkOutTime: '08:00 AM' } }
});
assert.strictEqual(migrated.schemaVersion, 3);
assert.strictEqual(migrated.dietPlan.dayPreferences.MON, 'vegetarian');
assert(Array.isArray(migrated.weightLogs), 'Migrated state includes weightLogs array');
console.log('TEST 4 (Backup validation & v3 migration) PASSED');

// 5. Anti-cheat XP sanity cap & streak rules
vm.runInContext(`appState.attendance = {
  '2026-12-08': { status: 'attended', setsCompleted: 999, checkOutTime: '08:00 AM' },
  '2026-12-09': { status: 'rest' }
};`, sandbox);
const xp = core.computePointsProgress();
// 1 attended (100) + 1 checkout (50) + capped 30 sets (150) + 1 rest (25) + 1 bestStreak (15) = 340 XP
assert.strictEqual(xp.loggedSets, 30, 'Sets per day capped at 30 to prevent XP farming');
assert.strictEqual(xp.totalXp, 340);
console.log('TEST 5 (XP anti-cheat cap & streak rules) PASSED');

// 6. Accessibility flags check in HTML
assert(!/user-scalable\s*=\s*no/i.test(html), 'Viewport must NOT disable user pinch-zoom');
assert(!/maximum-scale\s*=\s*1(\.0)?/i.test(html), 'Viewport must NOT lock maximum-scale=1.0');
assert(/prefers-reduced-motion:\s*reduce/.test(html), 'CSS must support prefers-reduced-motion');
assert(/role="dialog"\s+aria-modal="true"/.test(html), 'Modals must set role=dialog aria-modal=true');
console.log('TEST 6 (Accessibility & viewport assertions) PASSED');

// 7. Security: imported backups must not be able to inject script via IDs or numeric fields
const evil = core.migrateAppState({
  schemaVersion: 3,
  days: [{ id: "day-mon", shortLabel: 'MON', title: 'Push', exercises: [
    { id: "x');alert(1);('", name: 'Bench', sets: [{ weight: 20, reps: 10 }] },
    { id: '"><img src=x onerror=alert(1)>', name: 'Row', sets: [{ weight: 20, reps: 10 }] }
  ] }],
  customPlans: [{ id: "p');alert(2);('", name: 'Plan', days: [{ id: 'day-mon', shortLabel: 'MON', title: 'A', exercises: [] }] }],
  weeklyRepeat: { enabled: true, activePlanId: "p');alert(2);('" },
  dietPlan: { extraFoodsByDay: { '2026-01-01_MON': [{ id: "a');alert(3);('", name: 'Rice', qty: '<img src=x onerror=alert(4)>', kcal: '1<script>', protein: {} }] } }
});
const SAFE_ID = /^[A-Za-z0-9_-]+$/;
evil.days.forEach(d => {
  assert(SAFE_ID.test(d.id), 'day id must be safe: ' + d.id);
  d.exercises.forEach(ex => assert(SAFE_ID.test(ex.id), 'exercise id must be safe: ' + ex.id));
});
evil.customPlans.forEach(pl => assert(SAFE_ID.test(pl.id), 'plan id must be safe: ' + pl.id));
assert(evil.weeklyRepeat.activePlanId === '' || SAFE_ID.test(evil.weeklyRepeat.activePlanId), 'activePlanId must be safe');
const evilFood = evil.dietPlan.extraFoodsByDay['2026-01-01_MON'][0];
assert(SAFE_ID.test(evilFood.id), 'food id must be safe');
['qty', 'kcal', 'protein'].forEach(k => assert(typeof evilFood[k] === 'number' && Number.isFinite(evilFood[k]), `food.${k} must be a finite number`));
// Legit ids must survive unchanged
const legit = core.migrateAppState({ schemaVersion: 3, days: [{ id: 'day-mon', shortLabel: 'MON', title: 'Push', exercises: [{ id: 'ex-mon-1', name: 'Bench', sets: [{ weight: 20, reps: 10 }] }] }] });
assert.strictEqual(legit.days[0].exercises[0].id, 'ex-mon-1');
// No handler interpolates escapeHtml() output into a JS string (it does not protect that context)
assert(!/on(click|change|input)="[^"]*\('\$\{escapeHtml\(/.test(html), 'Do not rely on escapeHtml inside inline JS handlers; use safeId()');
// Hosting headers
const vercelCfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
const hdrs = Object.fromEntries(((vercelCfg.headers || [])[0] || { headers: [] }).headers.map(h => [h.key, h.value]));
assert(/frame-ancestors 'none'/.test(hdrs['Content-Security-Policy'] || ''), 'CSP with frame-ancestors required');
assert(/connect-src 'self'/.test(hdrs['Content-Security-Policy'] || ''), 'CSP must restrict connect-src');
assert(hdrs['X-Content-Type-Options'] === 'nosniff' && hdrs['Referrer-Policy'], 'Security headers required');
console.log('TEST 7 (Import sanitization & security headers) PASSED');

// 8. Indian food database integrity & Custom Plan sanitization
const FDB = core.FOOD_DATABASE_LIST;
assert(FDB.length >= 200, 'Food database should hold 200+ dishes, has ' + FDB.length);
assert.strictEqual(new Set(FDB.map(f => f.id)).size, FDB.length, 'Food ids must be unique');
const VALID_PREFS = ['omnivore', 'eggetarian', 'vegetarian', 'vegan'];
FDB.forEach(f => {
  assert(SAFE_ID.test(f.id), 'food id must be safe: ' + f.id);
  assert(f.name && Number.isFinite(f.kcal) && f.kcal >= 0 && Number.isFinite(f.protein) && f.protein >= 0, 'bad macros: ' + f.name);
  assert(Array.isArray(f.prefs) && f.prefs.length > 0 && f.prefs.every(p => VALID_PREFS.includes(p)), 'bad prefs: ' + f.name);
  assert(f.prefs.includes('omnivore'), 'omnivores can eat everything: ' + f.name);
});
['Biryani', 'Gulab Jamun', 'Jalebi', 'Masala Chai', 'Samosa', 'Mutton Biryani'].forEach(n =>
  assert(FDB.some(f => f.name.includes(n)), 'missing dish: ' + n));
assert(FDB.some(f => f.cat === 'Beverages') && FDB.some(f => f.cat === 'Sweets') && FDB.some(f => f.junk), 'categories & treat flags present');
const biryaniChicken = FDB.find(f => f.name.startsWith('Chicken Biryani'));
assert.strictEqual(core.isMealSafeForUser(biryaniChicken, 'vegetarian', []), false, 'chicken biryani is not vegetarian');
assert.strictEqual(core.isMealSafeForUser(FDB.find(f => f.name.startsWith('Veg Biryani')), 'vegan', ['dairy']), false, 'veg biryani has dairy');
assert.strictEqual(core.isMealSafeForUser(FDB.find(f => f.name.startsWith('Gulab Jamun')), 'omnivore', ['dairy']), false, 'gulab jamun has dairy');
assert.strictEqual(core.isMealSafeForUser(FDB.find(f => f.name.startsWith('Jalebi')), 'vegan', []), true, 'jalebi is vegan');

const evilPlan = core.sanitizeCustomDietPlan({
  MON: { breakfast: [{ uid: "a');alert(1);('", id: '"><img src=x onerror=alert(2)>', name: '<script>x</script>', kcal: '9e99', protein: -5, carbs: {}, fats: null, qty: 'zz' },
                     { uid: "a');alert(1);('", id: 'db-x', name: 'Dup uid', kcal: 100, protein: 5, qty: 1 }],
         lunch: new Array(40).fill({ uid: 'q', id: 'db-y', name: 'Many', kcal: 10, protein: 1, qty: 1 }), junk: [{ name: 'x' }] },
  FUNDAY: { breakfast: [{ name: 'bad day' }] },
  __proto__: { TUE: {} }
});
assert(!evilPlan.FUNDAY, 'unknown days are dropped');
const eb = evilPlan.MON.breakfast;
eb.forEach(i => {
  assert(SAFE_ID.test(i.uid) && SAFE_ID.test(i.id), 'custom item ids must be safe');
  ['kcal', 'protein', 'carbs', 'fats', 'qty'].forEach(k => assert(typeof i[k] === 'number' && Number.isFinite(i[k]) && i[k] >= 0, 'custom ' + k + ' finite'));
  assert(i.kcal <= 5000 && i.qty <= 10 && i.qty >= 0.25, 'custom values clamped');
});
assert.strictEqual(new Set(eb.map(i => i.uid)).size, eb.length, 'custom uids unique per slot');
assert.strictEqual(evilPlan.MON.lunch.length, 12, 'max 12 dishes per meal');
assert(!('junk' in evilPlan.MON), 'unknown slots are dropped');
assert.strictEqual(JSON.stringify(core.sanitizeCustomDietPlan(null)), '{}');
assert.strictEqual(JSON.stringify(core.sanitizeCustomDietPlan([1, 2])), '{}');
console.log('TEST 8 (Indian food database & Custom Plan sanitization) PASSED');

// 9. Warm-up catalog, routines and sanitization
const WUC = core.WARMUP_CATALOG;
assert(WUC.length >= 30, 'warm-up catalog should be sizable');
assert.strictEqual(new Set(WUC.map(c => c.id)).size, WUC.length, 'warm-up catalog ids unique');
['cardio', 'dynamic', 'mobility', 'activation'].forEach(t => assert(WUC.some(c => c.type === t), 'missing warm-up type ' + t));
core.WARMUP_ROUTINES.forEach(r => {
  const items = core.buildWarmupRoutine(r.key);
  assert.strictEqual(items.length, r.items.length, 'routine resolves fully: ' + r.key);
  assert.strictEqual(new Set(items.map(i => i.id)).size, items.length, 'routine items get unique ids');
  items.forEach(i => assert(SAFE_ID.test(i.id) && i.done === false));
});
const longId = 'x'.repeat(80);
const evilWu = core.sanitizeWarmupList([
  { id: longId, name: '<img src=x onerror=alert(1)>'.repeat(10), type: 'bogus', mode: 'weird', amount: 'NaN', done: 1 },
  { id: longId, name: 'dup', type: 'cardio', mode: 'time', amount: 99999 },
  { id: longId, name: 'dup2', type: 'mobility', mode: 'reps', amount: -4 },
  null, 'str', 5
]);
assert.strictEqual(evilWu.length, 3, 'non-objects dropped');
assert.strictEqual(new Set(evilWu.map(w => w.id)).size, 3, 'duplicate long ids made unique without hanging');
evilWu.forEach(w => { assert(SAFE_ID.test(w.id)); assert(w.name.length <= 80); assert(w.amount >= 1 && w.amount <= 1800); });
assert.strictEqual(evilWu[0].type, 'dynamic'); assert.strictEqual(evilWu[0].mode, 'time'); assert.strictEqual(evilWu[0].done, true);
assert.strictEqual(core.sanitizeWarmupList('nope').length, 0);
assert.strictEqual(core.sanitizeWarmupList(new Array(60).fill({ name: 'a' })).length, 20, 'max 20 warm-ups per day');
const dayFixture = [{ id: 'day-mon', shortLabel: 'MON', title: 'Push', exercises: [], warmup: [{ id: 'w1', name: 'Cat-Cow', type: 'mobility', mode: 'reps', amount: 10, done: true }] }];
const keptDays = core.sanitizeDaysArray(dayFixture);
assert.strictEqual(keptDays.find(d => d.shortLabel === 'MON').warmup[0].name, 'Cat-Cow', 'warm-up survives day sanitization');
assert.strictEqual(keptDays.find(d => d.shortLabel === 'TUE').warmup.length, 0, 'other days default to no warm-up');
console.log('TEST 9 (Warm-up catalog & sanitization) PASSED');

// 10. Vision board: points maths, bonus, levels, sanitizer
const mk = (bonus, steps) => ({ id: 'g1', title: 'T', why: '', art: 'drop', bonus, order: 0, steps: steps.map((x, i) => ({ id: 's' + i, text: 'S' + i, pts: x[0], times: x[1], done: x[2] })) });
let vg = mk(500, [[10, 60, 0], [25, 10, 0], [40, 6, 0]]);
let vs = core.visionGoalStats(vg);
assert.strictEqual(vs.possible, 10 * 60 + 25 * 10 + 40 * 6, 'possible points');
assert.strictEqual(vs.points, 0); assert.strictEqual(vs.pct, 0); assert(!vs.complete);
vg.steps[0].done = 3; vg.steps[1].done = 2;
vs = core.visionGoalStats(vg);
assert.strictEqual(vs.points, 3 * 10 + 2 * 25, 'goal points = sum(done x pts)');
assert.strictEqual(vs.bonusEarned, 0, 'no bonus before completion');
vg.steps[0].done = 60; vg.steps[1].done = 10; vg.steps[2].done = 5;
vs = core.visionGoalStats(vg);
assert(!vs.complete && vs.pct <= 99, 'never 100% while a step is open, got ' + vs.pct);
assert.strictEqual(vs.points, 600 + 250 + 200);
vg.steps[2].done = 6;
vs = core.visionGoalStats(vg);
assert(vs.complete && vs.pct === 100, '100% only when complete');
assert.strictEqual(vs.points, 600 + 250 + 240 + 500, 'bonus added on completion');
vg.steps[2].done = 5;
vs = core.visionGoalStats(vg);
assert.strictEqual(vs.points, 600 + 250 + 200, 'undo removes the bonus');
// A goal with a nearly-complete ratio never rounds up to 100
const near = mk(0, [[1, 1000, 999]]);
assert.strictEqual(core.visionGoalStats(near).pct, 99);
// Totals + levels
assert.strictEqual(core.visionTotalPoints({ goals: [mk(100, [[10, 1, 1]]), mk(0, [[5, 2, 2]])] }), 10 + 100 + 10);
assert.strictEqual(core.visionTotalPoints(null), 0);
const lv = t => core.visionLevelInfo(t).current.name;
assert.deepStrictEqual(JSON.parse(JSON.stringify(core.VISION_LEVELS.map(l => [l.name, l.min]))), [['Drop', 0], ['Ripple', 300], ['Current', 1000], ['Wave', 2200], ['Tide', 4000], ['Tsunami', 6000]]);
assert.strictEqual(lv(0), 'Drop'); assert.strictEqual(lv(299), 'Drop'); assert.strictEqual(lv(300), 'Ripple');
assert.strictEqual(lv(999), 'Ripple'); assert.strictEqual(lv(1000), 'Current'); assert.strictEqual(lv(2200), 'Wave');
assert.strictEqual(lv(4000), 'Tide'); assert.strictEqual(lv(5999), 'Tide'); assert.strictEqual(lv(6000), 'Tsunami'); assert.strictEqual(lv(99999), 'Tsunami');
assert.strictEqual(core.visionLevelInfo(150).toNext, 150); assert.strictEqual(core.visionLevelInfo(6000).next, null);
// Sanitizer: junk in, safe out
const evilV = core.sanitizeVision({ goals: [
  { id: 'a'.repeat(90) + "');alert(1);//", title: '<img src=x onerror=alert(1)>', why: 'w'.repeat(999), art: '__proto__', bonus: -5,
    steps: [{ id: 'x', text: 'ok', pts: 'NaN', times: 1e9, done: 1e9 }, { id: 'x', text: 'dup', pts: 5.9, times: 3, done: -4 }, { text: '   ' }, null] },
  { id: 'a'.repeat(90) + "');alert(1);//", title: 'second', steps: [] },
  { title: '' }, 'junk', null
] });
assert.strictEqual(evilV.goals.length, 2, 'blank/invalid goals dropped');
evilV.goals.forEach(g => {
  assert(SAFE_ID.test(g.id), 'goal id safe: ' + g.id);
  assert(g.title.length <= 80 && g.why.length <= 240, 'text capped');
  assert.strictEqual(g.art, 'drop', 'unknown art falls back'); assert(g.bonus >= 0, 'bonus clamped');
  g.steps.forEach(st => assert(SAFE_ID.test(st.id) && st.pts >= 1 && st.pts <= 10000 && st.times >= 1 && st.times <= 1000 && st.done >= 0 && st.done <= st.times, 'step clamped'));
});
assert.notStrictEqual(evilV.goals[0].id, evilV.goals[1].id, 'goal ids de-duplicated');
assert.strictEqual(evilV.goals[0].steps.length, 2);
assert.notStrictEqual(evilV.goals[0].steps[0].id, evilV.goals[0].steps[1].id, 'step ids de-duplicated');
assert.strictEqual(evilV.goals[0].steps[1].pts, 5); assert.strictEqual(evilV.goals[0].steps[1].done, 0);
assert.strictEqual(JSON.stringify(core.sanitizeVision(undefined)), '{"v":1,"goals":[]}', 'missing board -> empty board (nothing seeded)');
assert.strictEqual(JSON.stringify(core.sanitizeVision({ goals: 'x' })), '{"v":1,"goals":[]}');
assert.strictEqual(core.sanitizeVision({ goals: Array.from({ length: 80 }, (_, i) => ({ title: 'g' + i })) }).goals.length, 40, 'goal count capped');
// The state migration keeps the board and never invents one
assert.strictEqual(core.migrateAppState({}).vision.goals.length, 0);
assert.strictEqual(core.migrateAppState({ vision: { goals: [{ id: 'k', title: 'Kept', steps: [{ text: 'a', pts: 1, times: 2, done: 1 }] }] } }).vision.goals[0].steps[0].done, 1);
assert.strictEqual(core.migrateAppState({ activeView: 'vision' }).activeView, 'vision');
console.log('TEST 10 (Vision board points, levels & sanitization) PASSED');

// 11. Vision deadlines + JSON import
assert.strictEqual(core.visionCleanDate('2027-03-31'), '2027-03-31');
['2027-02-30', '2027-13-01', '27-03-31', '', null, '1999-01-01', '2101-01-01', '2027-3-1', '<b>'].forEach(v => assert.strictEqual(core.visionCleanDate(v), '', 'bad date rejected: ' + v));
assert.strictEqual(core.sanitizeVision({ goals: [{ title: 'a', due: '2027-06-30' }, { title: 'b', deadline: '2027-07-01' }, { title: 'c', due: 'tomorrow' }] }).goals.map(g => g.due).join('|'), '2027-06-30|2027-07-01|');
assert.strictEqual(core.visionDaysUntil('2027-01-10', '2027-01-01'), 9);
assert.strictEqual(core.visionDaysUntil('2026-12-31', '2027-01-01'), -1);
const dg = { title: 't', bonus: 0, due: '2027-01-10', steps: [{ pts: 1, times: 2, done: 0 }] };
assert.strictEqual(core.visionDueInfo(dg, '2027-01-01').text, '9 days left');
assert(core.visionDueInfo(dg, '2027-01-01').soon && !core.visionDueInfo(dg, '2027-01-01').overdue);
assert.strictEqual(core.visionDueInfo(dg, '2027-01-10').text, 'Due today');
assert(core.visionDueInfo(dg, '2027-01-12').overdue && core.visionDueInfo(dg, '2027-01-12').text === 'Overdue by 2 days');
dg.steps[0].done = 2;
assert.strictEqual(core.visionDueInfo(dg, '2027-03-01').text, 'Complete'); assert(!core.visionDueInfo(dg, '2027-03-01').overdue, 'complete goals are never overdue');
assert.strictEqual(core.visionDueInfo({ due: '', steps: [] }), null);
const existing = core.sanitizeVision({ goals: [{ id: 'g1', title: 'Keep me', steps: [{ text: 'x', pts: 1, times: 1, done: 1 }] }] });
const incoming = { goals: [
  { id: 'g1', title: 'New one', due: '2027-05-05', bonus: 50, steps: [{ text: 's', pts: 5, times: 2 }] },
  { title: 'keep ME', steps: [{ text: 'dupe', pts: 1, times: 1 }] },
  { title: '', steps: [] }, 7, { title: 'Evil <img onerror=1>', id: "x');alert(1)//", steps: [{ text: 'ok', pts: 1, times: 1 }] }] };
const addPlan = core.visionPlanImport(incoming, existing, 'add');
assert.strictEqual(addPlan.added, 2); assert.strictEqual(addPlan.dupes, 1); assert.strictEqual(addPlan.skippedInvalid, 2);
assert.strictEqual(addPlan.goals.length, 3); assert.strictEqual(addPlan.goals[0].title, 'Keep me', 'existing goals untouched');
assert.strictEqual(addPlan.goals[0].steps[0].done, 1, 'existing progress untouched');
assert.strictEqual(new Set(addPlan.goals.map(g => g.id)).size, 3, 'imported ids never collide with existing');
addPlan.goals.forEach(g => assert(SAFE_ID.test(g.id)));
assert.strictEqual(addPlan.goals[1].due, '2027-05-05');
assert.strictEqual(existing.goals.length, 1, 'planning does not mutate the board');
const repPlan = core.visionPlanImport(incoming, existing, 'replace');
assert.strictEqual(repPlan.goals.length, 3); assert(!repPlan.goals.some(g => g.title === 'Keep me'));
assert.strictEqual(core.visionPlanImport([{ title: 'Bare list', steps: [{ text: 'a' }] }], existing, 'add').added, 1, 'bare array accepted');
assert.strictEqual(core.visionPlanImport({ vision: { goals: [{ title: 'From backup', steps: [] }] } }, existing, 'add').added, 1, 'full backup object accepted');
assert(core.visionPlanImport({ nope: 1 }, existing, 'add').error, 'no goals -> error');
assert(core.visionPlanImport([{ title: 'Keep me' }], existing, 'add').error, 'all duplicates -> nothing new');
assert.strictEqual(core.visionPlanImport(Array.from({ length: 60 }, (_, i) => ({ title: 'n' + i })), existing, 'add').goals.length, 40, 'capped at 40 goals');
console.log('TEST 11 (Vision deadlines & JSON import) PASSED');

// 12. Calendar events + mini markdown
const evs = core.sanitizeCalendarEvents({
  '2027-03-31': [{ id: 'a', title: 'Late', time: '18:00' }, { id: 'a', title: 'Early <b>', time: '09:30', note: 'x'.repeat(900) }, { title: '', time: '10:00' }, { title: 'Bad time', time: '25:99' }, null],
  '2027-02-30': [{ title: 'impossible date' }], 'junk': [{ title: 'x' }], '2027-04-01': 'nope' });
assert.deepStrictEqual(Object.keys(evs), ['2027-03-31'], 'only valid dates kept');
const day = evs['2027-03-31'];
assert.strictEqual(day.length, 3); assert.strictEqual(day[0].title, 'Early <b>', 'sorted by time');
assert.strictEqual(day[0].note.length, 500, 'note capped'); assert.strictEqual(day[2].time, '', 'invalid time cleared');
assert.strictEqual(new Set(day.map(e => e.id)).size, 3, 'event ids unique'); day.forEach(e => assert(SAFE_ID.test(e.id)));
assert.strictEqual(JSON.stringify(core.sanitizeCalendarEvents(null)), '{}');
assert.strictEqual(JSON.stringify(core.sanitizeCalendarEvents([1])), '{}');
assert.strictEqual(Object.keys(core.migrateAppState({}).calendarEvents).length, 0);
assert.strictEqual(core.migrateAppState({ calendarEvents: { '2027-01-01': [{ title: 'NY' }] } }).calendarEvents['2027-01-01'][0].title, 'NY');
assert.strictEqual(core.renderMiniMarkdown('**b** and *i* and `c`'), '<p><strong>b</strong> and <em>i</em> and <code>c</code></p>');
assert.strictEqual(core.renderMiniMarkdown('- one\n- two'), '<ul><li>one</li><li>two</li></ul>');
const xss = core.renderMiniMarkdown('<img src=x onerror=alert(1)> **<script>alert(1)</script>** [a](javascript:alert(1))');
assert(!/<img|<script/i.test(xss), 'markdown output never contains raw tags: ' + xss);
console.log('TEST 12 (Calendar events & mini markdown) PASSED');

console.log('\nALL UNIT TESTS PASSED.');
