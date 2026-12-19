"use strict";
/* ===== Language ===== */
const APP_VERSION = '1.3.1';
const LANG = (() => { try { const s = localStorage.getItem('hydrolog_lang'); if (s === 'el' || s === 'en') return s; } catch (e) { } return 'el'; })();
const L = (el, en) => LANG === 'en' ? en : el;
const LOC = LANG === 'en' ? 'en-GB' : 'el-GR';
document.documentElement.lang = LANG;
const APP_NAME = L('Υδρολόγιο', 'Hydrolog');
document.title = APP_NAME;
const GEAR = buildGear(LANG);

/* ===== Chemistry core (pure functions) ===== */
const CHEM = (() => {
  const MW = {
    Ca: 40.078, Mg: 24.305, K: 39.098,
    CaCl2_2H2O: 147.01, CaCl2: 110.98,
    NaHCO3: 84.007, Na2CO3: 105.99,
    MgCl2_6H2O: 203.30, MgSO4_7H2O: 246.47,
    KNO3: 101.10, KH2PO4: 136.09, K2SO4: 174.26,
    CaOH2: 74.09, NO3: 62.00, PO4: 94.97
  };
  const MEQ_PER_DKH = 0.3566;
  const CA_PER_DKH = 20.04 * MEQ_PER_DKH;
  function caPerMl(sol) { const mw = sol.caForm === 'anhydrous' ? MW.CaCl2 : MW.CaCl2_2H2O; return (sol.ca_gL || 0) * MW.Ca / mw; }
  function alkPerMl(sol) { const eqMass = sol.alkSalt === 'carbonate' ? MW.Na2CO3 / 2 : MW.NaHCO3; return ((sol.alk_gL || 0) / eqMass) / MEQ_PER_DKH; }
  function mgPerMl(sol) { return (sol.mgcl_gL || 0) * MW.Mg / MW.MgCl2_6H2O + (sol.mgso4_gL || 0) * MW.Mg / MW.MgSO4_7H2O; }
  function kalkPerL(g_L) { const mol = (g_L || 1.5) / MW.CaOH2; return { ca: mol * MW.Ca * 1000, alk: mol * 2 * 1000 / MEQ_PER_DKH }; }
  function estimateRate({ tests, doses = [], wcs = [], V, saltVal = null, continuous = 0, windowDays = 21, now = Date.now() }) {
    const DAY = 86400000;
    const t = tests.filter(x => x.ts >= now - windowDays * DAY && Number.isFinite(x.v)).sort((a, b) => a.ts - b.ts);
    if (t.length < 2) return null;
    let used = 0, days = 0;
    for (let i = 1; i < t.length; i++) {
      const a = t[i - 1], b = t[i];
      const d = (b.ts - a.ts) / DAY;
      if (d < 0.5) continue;
      let added = 0;
      for (const x of doses) if (x.ts > a.ts && x.ts <= b.ts) added += x.amount / V;
      if (saltVal != null) for (const w of wcs) if (w.ts > a.ts && w.ts <= b.ts) added += (w.L / V) * (saltVal - a.v);
      added += continuous * d;
      used += a.v + added - b.v;
      days += d;
    }
    if (days < 2) return null;
    return { rate: used / days, days, n: t.length };
  }
  function planParam({ rate, current, target, perMl, V, maxStep, covered = 0 }) {
    const out = { maintMl: null, extraMl: 0, extraDays: 0, note: null };
    if (rate != null) { const need = Math.max(0, rate - covered); out.maintMl = perMl > 0 ? need * V / perMl : null; }
    if (current != null && target != null && perMl > 0) {
      const diff = target - current;
      if (diff > maxStep * 0.15) { out.extraDays = Math.max(1, Math.ceil(diff / maxStep)); out.extraMl = (diff / out.extraDays) * V / perMl; }
      else if (diff < -maxStep * 0.5) out.note = rate && rate > 0 ? { high: true, daysToTarget: -diff / rate } : { high: true };
    }
    return out;
  }
  const REGIMES = {
    EI: { week: { no3: 20, po4: 3, k: 20, fe: 0.5 }, macroPerWeek: 3, microPerWeek: 3 },
    lean: { week: { no3: 7, po4: 1, k: 10, fe: 0.15 }, macroPerWeek: 7, microPerWeek: 7 }
  };
  const SOLUBILITY = { KNO3: 316, KH2PO4: 226, K2SO4: 111, CSM: 120, MgSO4_7H2O: 710, NaHCO3: 96, Na2CO3: 215, CaCl2_2H2O: 700, CaCl2: 740, MgCl2_6H2O: 1600 };
  function scaleFor(measured, lo, hi) {
    if (measured == null || !Number.isFinite(measured)) return 1;
    if (measured >= hi) return 0;
    if (measured <= lo) return 1.25;
    return Math.max(0, Math.min(1.25, (hi - measured) / (hi - lo)));
  }
  function fertPlan({ V, regime = 'EI', measured = {}, targets = {}, macroBottle = 500, macroDose = 10, microBottle = 500, microDose = 10, customWeek = null, feFrac = 0.0653 }) {
    const R = REGIMES[regime] || REGIMES.EI;
    const base = customWeek || R.week;
    const tN = targets.no3 || { min: 10, max: 30 }, tP = targets.po4 || { min: 0.5, max: 2 }, tK = targets.k || { min: 10, max: 30 }, tF = targets.fe || { min: 0.1, max: 0.5 };
    const wk = {
      no3: base.no3 * scaleFor(measured.no3, tN.min, tN.max),
      po4: base.po4 * scaleFor(measured.po4, tP.min, tP.max),
      k: base.k * scaleFor(measured.k, tK.min, tK.max),
      fe: base.fe * scaleFor(measured.fe, tF.min, tF.max)
    };
    const g = {};
    g.KNO3 = wk.no3 * V / 1000 / (MW.NO3 / MW.KNO3);
    g.KH2PO4 = wk.po4 * V / 1000 / (MW.PO4 / MW.KH2PO4);
    const kFrom = (g.KNO3 * MW.K / MW.KNO3 + g.KH2PO4 * MW.K / MW.KH2PO4) * 1000 / V;
    g.K2SO4 = Math.max(0, wk.k - kFrom) * V / 1000 / (2 * MW.K / MW.K2SO4);
    g.CSM = wk.fe * V / 1000 / feFrac;
    const kTotal = Math.max(wk.k, kFrom);
    const macroDosesPerBottle = macroBottle / macroDose, microDosesPerBottle = microBottle / microDose;
    const macro = ['KNO3', 'KH2PO4', 'K2SO4'].map(s => { const grams = g[s] / R.macroPerWeek * macroDosesPerBottle; return { salt: s, grams, conc: grams / (macroBottle / 1000) }; });
    const micro = [{ salt: 'CSM', grams: g.CSM / R.microPerWeek * microDosesPerBottle }].map(x => ({ ...x, conc: x.grams / (microBottle / 1000) }));
    const macroLoad = macro.reduce((s, x) => s + x.conc / SOLUBILITY[x.salt], 0);
    const microLoad = micro[0].conc / SOLUBILITY.CSM;
    const macroDoseOk = macroLoad > 0.75 ? Math.ceil(macroDose * macroLoad / 0.7) : null;
    const microDoseOk = microLoad > 0.75 ? Math.ceil(microDose * microLoad / 0.7) : null;
    return {
      macroDoseOk, microDoseOk, regime: R, week: { ...wk, k: kTotal }, gramsWeek: g, macro, micro, macroLoad, microLoad,
      perDose: { no3: wk.no3 / R.macroPerWeek, po4: wk.po4 / R.macroPerWeek, k: kTotal / R.macroPerWeek, fe: wk.fe / R.microPerWeek },
      macroWeeks: macroDosesPerBottle / R.macroPerWeek, microWeeks: microDosesPerBottle / R.microPerWeek
    };
  }
  const co2 = (kh, ph) => 3 * kh * Math.pow(10, 7 - ph);
  const sgToPpt = sg => (sg - 1) * 1326;
  const pptToSg = ppt => 1 + ppt / 1326;
  const dkhToMeq = d => d * MEQ_PER_DKH;
  const dkhToPpm = d => d * 17.848;
  const wcResult = (cur, newVal, frac) => cur + (newVal - cur) * frac;
  return { MW, MEQ_PER_DKH, CA_PER_DKH, caPerMl, alkPerMl, mgPerMl, kalkPerL, estimateRate, planParam, REGIMES, SOLUBILITY, fertPlan, co2, sgToPpt, pptToSg, dkhToMeq, dkhToPpm, wcResult };
})();
const REGIME_LABEL = { EI: 'EI (Estimative Index)', lean: L('Lean (τύπου PPS)', 'Lean (PPS-style)') };

/* ===== Helpers ===== */
const DAY = 86400000;
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fx = (v, d = 1) => v == null || !Number.isFinite(v) ? '—' : Number(v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtDate = ts => new Date(ts).toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
const fmtDT = ts => new Date(ts).toLocaleString(LOC, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ago = ts => { const d = Math.floor((Date.now() - ts) / DAY); return d <= 0 ? L('σήμερα', 'today') : d === 1 ? L('χθες', 'yesterday') : L(`πριν ${d} μέρες`, `${d} days ago`); };
const daysWord = n => n === 1 ? L('μέρα', 'day') : L('μέρες', 'days');
const localInput = ts => { const d = new Date(ts); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); }
const clone = o => JSON.parse(JSON.stringify(o));

/* ===== Parameters & defaults ===== */
const P = {
  alk: { label: L('Αλκαλικότητα (KH)', 'Alkalinity (KH)'), short: 'Alk', unit: 'dKH', step: 0.1, dec: 1 },
  ca: { label: L('Ασβέστιο', 'Calcium'), short: 'Ca', unit: 'ppm', step: 5, dec: 0 },
  mg: { label: L('Μαγνήσιο', 'Magnesium'), short: 'Mg', unit: 'ppm', step: 10, dec: 0 },
  no3: { label: L('Νιτρικά', 'Nitrate'), short: 'NO₃', unit: 'ppm', step: 0.5, dec: 1 },
  po4: { label: L('Φωσφορικά', 'Phosphate'), short: 'PO₄', unit: 'ppm', step: 0.01, dec: 2 },
  sal: { label: L('Αλατότητα (SG)', 'Salinity (SG)'), short: 'SG', unit: '', step: 0.5, dec: 1 },
  temp: { label: L('Θερμοκρασία', 'Temperature'), short: 'Temp', unit: '°C', step: 0.1, dec: 1 },
  ph: { label: 'pH', short: 'pH', unit: '', step: 0.01, dec: 2 },
  nh3: { label: L('Αμμωνία', 'Ammonia'), short: 'NH₃', unit: 'ppm', step: 0.05, dec: 2 },
  no2: { label: L('Νιτρώδη', 'Nitrite'), short: 'NO₂', unit: 'ppm', step: 0.05, dec: 2 },
  k: { label: L('Κάλιο', 'Potassium'), short: 'K', unit: 'ppm', step: 1, dec: 0 },
  fe: { label: L('Σίδηρος', 'Iron'), short: 'Fe', unit: 'ppm', step: 0.05, dec: 2 },
  gh: { label: L('Γενική σκληρότητα', 'General hardness'), short: 'GH', unit: '°dGH', step: 1, dec: 0 },
  kh: { label: L('Ανθρακική σκληρότητα', 'Carbonate hardness'), short: 'KH', unit: 'dKH', step: 0.5, dec: 1 },
  co2: { label: L('CO₂ (από KH/pH)', 'CO₂ (from KH/pH)'), short: 'CO₂', unit: 'ppm', dec: 0, derived: true },
  tds: { label: 'TDS', short: 'TDS', unit: 'ppm', step: 1, dec: 0 }
};
const paramsOf = t => t.type === 'fresh' && t.planted === false ? PARAMS.fresh.filter(k => !['k', 'fe', 'co2'].includes(k)) : PARAMS[t.type];
const PARAMS = { reef: ['alk', 'ca', 'mg', 'no3', 'po4', 'sal', 'temp', 'ph', 'nh3', 'no2'], fresh: ['no3', 'po4', 'k', 'fe', 'gh', 'kh', 'ph', 'temp', 'co2', 'nh3', 'no2', 'tds'] };
const TARGETS = {
  reef: { alk: [7, 9, 8], ca: [380, 450, 420], mg: [1250, 1400, 1330], no3: [2, 15, 5], po4: [0.02, 0.1, 0.05], sal: [1025, 1026, 1025.5], temp: [24.5, 26.5, 25.5], ph: [7.9, 8.4, 8.15], nh3: [0, 0.05, 0], no2: [0, 0.1, 0] },
  fresh: { no3: [10, 30, 20], po4: [0.5, 2, 1], k: [10, 30, 20], fe: [0.05, 0.5, 0.2], gh: [4, 12, 8], kh: [3, 8, 5], ph: [6.4, 7.4, 6.8], temp: [25, 28, 26.5], co2: [20, 35, 28], nh3: [0, 0.05, 0], no2: [0, 0.1, 0], tds: [150, 400, 250] }
};
const toTargets = type => Object.fromEntries(Object.entries(TARGETS[type]).map(([k, [min, max, target]]) => [k, { min, max, target }]));
const TASK_DEFS = {
  reef: [[['Αλλαγή νερού ~10%', 'Water change ~10%'], 7], [['Τεστ αλκαλικότητας', 'Alkalinity test'], 3, ['alk']], [['Τεστ Ca & Mg', 'Ca & Mg test'], 7, ['ca', 'mg']], [['Τεστ NO₃ & PO₄', 'NO₃ & PO₄ test'], 7, ['no3', 'po4']], [['Αλλαγή floss', 'Replace filter floss'], 7], [['Βαθμονόμηση διαθλασίμετρου', 'Calibrate refractometer'], 30], [['Έλεγχος TDS RO/DI', 'Check RO/DI TDS'], 30]],
  fresh: [[['Αλλαγή νερού 30–40%', 'Water change 30–40%'], 7], [['Τεστ NO₃ & PO₄', 'NO₃ & PO₄ test'], 7, ['no3', 'po4']], [['Τεστ KH/GH/pH', 'KH/GH/pH test'], 14, ['kh', 'gh', 'ph']], [['Καθαρισμός φίλτρου', 'Clean filter'], 30], [['Κλάδεμα φυτών', 'Trim plants'], 14], [['Έλεγχος φιάλης CO₂', 'Check CO₂ cylinder'], 7], [['Νέο μπουκάλι λιπασμάτων', 'Mix new fertilizer bottle'], 28]]
};
const DEFAULT_TASKS = Object.fromEntries(Object.entries(TASK_DEFS).map(([k, a]) => [k, a.map(([n, ...r]) => [L(...n), ...r])]));
const TASK_PAIRS = [...TASK_DEFS.reef, ...TASK_DEFS.fresh].map(x => x[0]).concat([['Νέα εργασία', 'New task']]);
const tn = name => { const p = TASK_PAIRS.find(x => x[0] === name || x[1] === name); if (p) return L(p[0], p[1]); const m = /^(?:Αλλαγή νερού|Water change) ~(\d+)%$/.exec(name); return m ? L(`Αλλαγή νερού ~${m[1]}%`, `Water change ~${m[1]}%`) : name; };
const WC_TASK = /αλλαγή νερού|water change/i;
function newTank(type, name, volume) {
  return {
    id: uid('t_'), name, type, volume, dims: { l: null, w: null, h: null }, livestock: '', notes: '', created: Date.now(), order: Date.now(),
    targets: toTargets(type),
    tasks: DEFAULT_TASKS[type].map(([n, every, params]) => ({ id: uid('k_'), name: n, every, last: null, params: params || null })),
    reef: type === 'reef' ? { method: 'undecided', sol: { caForm: 'dihydrate', ca_gL: 71, alkSalt: 'bicarb', alk_gL: 84, mgcl_gL: 120, mgso4_gL: 30 }, bottleMl: 500, kalk_gL: 1.5, evapL: 0.8, salt: { alk: 7.5, ca: 430, mg: 1300, sal: 35 }, saltGL: 37, manual: {}, schedule: [] } : null,
    fresh: type === 'fresh' ? { regime: 'EI', macroBottle: 500, macroDose: 30, microBottle: 150, microDose: 10, wcPct: 35 } : null
  };
}

/* ===== Storage: on this device (localStorage) ===== */
const S = { tanks: {}, logs: {}, gotTanks: false, persisted: null };
const LKEY = 'hydrolog_v1';
function saveLocal() {
  try { localStorage.setItem(LKEY, JSON.stringify({ tanks: S.tanks, logs: S.logs, savedAt: Date.now() })); return true; }
  catch (e) { toast(L('Ο χώρος αποθήκευσης γέμισε — κάνε εξαγωγή αντιγράφου', 'Storage is full — export a backup')); return false; }
}
function loadLocal() { try { const d = JSON.parse(localStorage.getItem(LKEY) || 'null'); if (d) { S.tanks = d.tanks || {}; S.logs = d.logs || {}; } } catch (e) { } }
async function put(col, obj) { S[col][obj.id] = obj; saveLocal(); refresh(); }
async function del(col, id) { delete S[col][id]; saveLocal(); refresh(); }
function putMany(tanks, logs) { for (const x of tanks) if (x && x.id) S.tanks[x.id] = x; for (const x of logs) if (x && x.id) S.logs[x.id] = x; saveLocal(); refresh(); }
// Optional starter data (used by preview copies): window.HYDROLOG_SEED from a seed.js loaded before app.js.
// Merged once per device; a tank you added yourself is kept.
async function loadSeed() {
  let d = window.HYDROLOG_SEED || null;
  if (!d || !Array.isArray(d.tanks) || !d.tanks.length) return;
  const key = 'hydrolog_seed_' + (d.seedId || d.tanks.length + '_' + (d.logs || []).length);
  let done = null; try { done = localStorage.getItem(key); } catch (e) { }
  if (done && d.tanks.some(t => S.tanks[t.id])) return;
  putMany(d.tanks, d.logs || []); UI.tankId = d.tanks[0].id; saveUI();
  try { localStorage.setItem(key, '1'); } catch (e) { }
  toast(L('Φορτώθηκαν τα δεδομένα σου', 'Your data was loaded')); refresh();
}
async function initStore() {
  loadLocal(); S.gotTanks = true;
  await loadSeed();
  try { if (navigator.storage && navigator.storage.persist) { S.persisted = await navigator.storage.persisted(); if (!S.persisted) S.persisted = await navigator.storage.persist(); } } catch (e) { }
  refresh();
}
window.addEventListener('storage', e => { if (e.key === LKEY) { loadLocal(); refresh(); } });

/* ===== App state ===== */
const UI = { view: 'dash', tankId: null, logKind: 'test', chartParam: null, chartRange: 90, pending: false, confirm: null };
try { const u = JSON.parse(localStorage.getItem('hydrolog_ui') || '{}'); Object.assign(UI, { view: u.view || 'dash', tankId: u.tankId || null, chartRange: u.chartRange ?? 90 }); } catch (e) { }
if (/^#(dash|log|charts|dose|gear|tools|settings)$/.test(location.hash)) UI.view = location.hash.slice(1);
const saveUI = () => { try { localStorage.setItem('hydrolog_ui', JSON.stringify({ view: UI.view, tankId: UI.tankId, chartRange: UI.chartRange })); } catch (e) { } };
const tanksSorted = () => Object.values(S.tanks).sort((a, b) => (a.order || 0) - (b.order || 0));
const tank = () => S.tanks[UI.tankId] || tanksSorted()[0] || null;
const logsOf = id => Object.values(S.logs).filter(l => l.tankId === id).sort((a, b) => b.ts - a.ts);

function testsFor(t, key) {
  const out = [];
  for (const l of logsOf(t.id)) {
    if (l.kind !== 'test' || !l.values) continue;
    let v = l.values[key];
    if (key === 'sal' && v == null && l.values.sg != null) v = l.values.sg * 1000;
    if (key === 'co2' && v == null && l.values.kh != null && l.values.ph != null) v = CHEM.co2(l.values.kh, l.values.ph);
    if (key === 'sal' && v != null && v < 100) v = (1 + v / 1326) * 1000;
    if (v != null && Number.isFinite(v)) out.push({ ts: l.ts, v });
  }
  return out.sort((a, b) => a.ts - b.ts);
}
const latest = (t, key) => { const a = testsFor(t, key); return a.length ? a[a.length - 1] : null; };
function status(t, key, v) {
  const tg = t.targets && t.targets[key]; if (v == null || !tg) return { cls: 'none', txt: '—' };
  if (v < tg.min) { const far = tg.min - v > (tg.max - tg.min) * 0.5 && tg.max > tg.min; return { cls: far ? 'bad' : 'warn', txt: L('Χαμηλό', 'Low'), low: true }; }
  if (v > tg.max) { const far = v - tg.max > Math.max((tg.max - tg.min) * 0.5, 0.0001); return { cls: far ? 'bad' : 'warn', txt: L('Υψηλό', 'High') }; }
  return { cls: 'ok', txt: L('Εντός', 'In range') };
}
function taskDue(t, task) {
  let last = task.last || 0;
  if (task.params) for (const p of task.params) { const lt = latest(t, p); if (lt && lt.ts > last) last = lt.ts; }
  if (WC_TASK.test(task.name)) { const wc = logsOf(t.id).find(l => l.kind === 'wc'); if (wc && wc.ts > last) last = wc.ts; }
  const due = last ? last + task.every * DAY : null;
  const days = due ? Math.ceil((due - Date.now()) / DAY) : null;
  return { last, due, days };
}

/* ===== Rendering shell ===== */
function initShell() {
  $('#brand').innerHTML = LANG === 'en' ? 'Hydro<span>log</span>' : 'Υδρο<span>λόγιο</span>';
  $('#bottomNav').setAttribute('aria-label', L('Κύριο μενού', 'Main menu'));
  $('#bottomNav').innerHTML = NAV.map(([v, i, n]) => `<button data-act="${v === 'more' ? 'more-menu' : 'nav'}" data-v="${v}">${ic(i)}<span>${n}</span></button>`).join('');
}
function applyTankTheme(t) { document.documentElement.dataset.tt = t && t.type === 'fresh' ? 'fresh' : 'reef'; updateThemeColor(); }
function updateThemeColor() { const m = $('meta[name=theme-color]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--hdr1').trim() || '#0D47A1'; }
const navOf = v => ['gear', 'tools', 'settings', 'life'].includes(v) ? 'more' : v;
function renderShell() {
  const cur = tank();
  if (cur) UI.tankId = cur.id;
  $('#tankBtn').innerHTML = cur ? `${avatar(tankKind(cur))}<span class="tname">${esc(cur.name)}</span><span class="muted num small">${fx(cur.volume, 0)} L</span>${ic('chevron', 'ic chev')}` : `${ic('plus')}<span>${L('Νέο ενυδρείο', 'New aquarium')}</span>`;
  $('#tankBtn').dataset.act = cur ? 'tank-menu' : 'add-tank';
  $('#tankBtn').setAttribute('aria-label', L('Επιλογή ενυδρείου', 'Choose aquarium'));
  document.querySelectorAll('#bottomNav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === navOf(UI.view) ? 'page' : 'false'));
  applyTankTheme(UI.view === 'new' && UI.wiz ? UI.wiz.t : cur);
}
function tankMenu() {
  const items = tanksSorted().map(t => `<button class="sheet-item${t.id === UI.tankId ? ' on' : ''}" data-tank="${t.id}"><span class="si-ic av-wrap">${avatar(tankKind(t))}</span><span class="si-t"><b>${esc(t.name)}</b><small>${kindLabel(t)} · ${fx(t.volume, 0)} L</small></span>${t.id === UI.tankId ? ic('check') : ''}</button>`).join('');
  openSheet(L('Ενυδρεία', 'Aquariums'), `<div class="sheet-list">${items}</div><div class="sheet-sub">${L('Νέο ενυδρείο', 'New aquarium')}</div>${newTankButtons()}`);
}
const kindLabel = t => t.type === 'reef' ? L('Θαλασσινό', 'Reef') : t.planted === false ? L('Γλυκού νερού', 'Freshwater') : L('Γλυκού νερού, φυτεμένο', 'Freshwater, planted');
function newTankButtons() {
  return `<div class="new-tank">${[['reef', 'clown', L('Θαλασσινό', 'Reef'), L('reef, κοράλλια', 'reef, corals')], ['fresh', 'plant', L('Φυτεμένο', 'Planted'), L('γλυκό νερό με φυτά', 'freshwater with plants')], ['fresh-np', 'cichlid', L('Γλυκού νερού', 'Freshwater'), L('χωρίς φυτά, π.χ. κιχλίδες', 'no plants, e.g. cichlids')]].map(([k, a, n, d]) => `<button data-act="quick-tank" data-type="${k}">${avatar(a)}<span>${n}<small>${d}</small></span></button>`).join('')}</div>`;
}
function moreMenu() {
  openSheet(L('Περισσότερα', 'More'), `<div class="sheet-list">${MORE.map(([v, i, n, d]) => `<button class="sheet-item${UI.view === v ? ' on' : ''}" data-act="nav" data-v="${v}"><span class="si-ic">${ic(i)}</span><span class="si-t"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>`);
}
const VIEWS = {};
const ACC = {
  't-conv': ['sliders', L('dKH ↔ meq/L ↔ ppm, SG ↔ ppt', 'dKH ↔ meq/L ↔ ppm, SG ↔ ppt')],
  't-wc': ['waves', L('τιμή μετά την αλλαγή, πόσο αλάτι', 'value after the change, how much salt')],
  't-co2': ['bubbles', L('εκτίμηση ppm για φυτεμένα', 'ppm estimate for planted tanks')],
  't-vol': ['tank', L('καθαρός όγκος από τις διαστάσεις', 'net volume from dimensions')],
  't-fix': ['pipette', L('πόσο διάλυμα ή σκόνη για να ανέβει μια τιμή', 'how much solution or powder to raise a value')],
  't-guide': ['info', L('ποια τεστ και πόσο συχνά', 'which tests and how often')],
  's-tank': ['tank', L('όνομα, όγκος, πληθυσμός', 'name, volume, livestock')],
  's-salt': ['salt', L('τιμές αλατιού, εξάτμιση', 'salt values, evaporation')],
  's-wc': ['waves', L('συνήθης αλλαγή νερού', 'usual water change')],
  's-targets': ['target', L('εύρος για κάθε παράμετρο', 'range for each parameter')],
  's-tasks': ['check', L('τι γίνεται και κάθε πότε', 'what and how often')],
  's-app': ['globe', L('γλώσσα, εμφάνιση', 'language, appearance')],
  's-backup': ['download', L('αποθήκευση και εισαγωγή δεδομένων', 'save and import your data')],
  's-del': ['trash', ''],
  's-about': ['info', L('έκδοση', 'version')]
};
const KIND_IC = { test: 'droplet', wc: 'waves', dose: 'pipette', maint: 'wrench', note: 'note' };
const NAV = [['dash', 'home', L('Πίνακας', 'Home')], ['log', 'pluscircle', L('Καταγραφή', 'Log')], ['charts', 'chart', L('Γραφήματα', 'Charts')], ['dose', 'flask', 'Dosing'], ['more', 'grid', L('Μενού', 'More')]];
const MORE = [['life', 'fish', L('Ζώα & φυτά', 'Animals & plants'), L('είδη, φροντίδα, συμβατότητα', 'species, care, compatibility')], ['gear', 'box', L('Εξοπλισμός', 'Equipment'), L('τι έχεις, τι λείπει, λίστα αγορών', 'what you have, what’s missing, shopping list')], ['tools', 'calc', L('Εργαλεία', 'Tools'), L('μετατροπές και υπολογιστές', 'converters and calculators')], ['settings', 'sliders', L('Ρυθμίσεις', 'Settings'), L('ενυδρείο, στόχοι, γλώσσα, αντίγραφο', 'tank, targets, language, backup')]];
function render() {
  UI.pending = false;
  renderShell();
  const t = tank(), m = $('#main');
  if (!S.gotTanks) { m.innerHTML = `<div class="panel empty">${L('Φόρτωση δεδομένων…', 'Loading data…')}</div>`; return; }
  if (!t && !['settings', 'new'].includes(UI.view)) m.innerHTML = emptyState() + installPanel(true);
  else if (!t && UI.view === 'settings') m.innerHTML = decorate(VIEWS.settings(t), ACC);
  else m.innerHTML = decorate((VIEWS[UI.view] || VIEWS.dash)(t), ACC);
  if (UI.view === 'charts' && t) drawCharts(t);
  if (UI.view === 'tools') runCalcs();
  if (UI.view === 'dose') doseCalc();
}
function refresh() {
  const m = $('#main');
  if (m.contains(document.activeElement) && ['log', 'settings', 'dose', 'tools'].includes(UI.view) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { UI.pending = true; renderShell(); return; }
  render();
}
document.addEventListener('focusout', () => setTimeout(() => { if (UI.pending && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) render(); }, 60));

function emptyState() {
  return `<section class="panel empty"><h2 class="h2">${L('Δεν υπάρχει ακόμα ενυδρείο', 'No aquarium yet')}</h2>
  <p>${L('Ξεκίνα με ένα θαλασσινό ή ένα γλυκού νερού. Όλα αλλάζουν μετά από τις Ρυθμίσεις.', 'Start with a reef or a freshwater tank. Everything can be changed later in Settings.')}</p>${aiNote()}
  ${newTankButtons()}
  <p class="small muted" style="margin-top:14px">${L('Έχεις δεδομένα από άλλη συσκευή ή από την παλιά έκδοση;', 'Have data from another device or an older version?')} <button class="btn sm" data-act="open-backup">${ic('upload')} ${L('Εισαγωγή αντιγράφου', 'Import a backup')}</button></p></section>`;
}

/* ===== Dashboard ===== */
function spark(arr, tg) {
  if (arr.length < 2) return '';
  const W = 64, H = 20, xs = arr.map(a => a.ts), ys = arr.map(a => a.v);
  let lo = Math.min(...ys, tg ? tg.min : Infinity), hi = Math.max(...ys, tg ? tg.max : -Infinity); if (hi === lo) { hi += 1; lo -= 1; }
  const x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
  const X = x => 2 + (W - 4) * (x - x0) / (x1 - x0 || 1), Y = y => H - 2 - (H - 4) * (y - lo) / (hi - lo);
  const d = arr.map((a, i) => (i ? 'L' : 'M') + X(a.ts).toFixed(1) + ' ' + Y(a.v).toFixed(1)).join(' ');
  const band = tg ? `<rect x="0" width="${W}" y="${Y(tg.max).toFixed(1)}" height="${Math.max(0, Y(tg.min) - Y(tg.max)).toFixed(1)}" fill="var(--band)"/>` : '';
  const l = arr[arr.length - 1];
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${band}<path d="${d}" fill="none" stroke="var(--tank)" stroke-width="1.5"/><circle cx="${X(l.ts)}" cy="${Y(l.v)}" r="2.2" fill="var(--tank)"/></svg>`;
}
VIEWS.dash = t => {
  const logs = logsOf(t.id);
  const lastWc = logs.find(l => l.kind === 'wc');
  const lastTest = logs.find(l => l.kind === 'test');
  const tiles = paramsOf(t).map(k => {
    const all = testsFor(t, k); const l = all[all.length - 1];
    const st = status(t, k, l && l.v); const stale = l && Date.now() - l.ts > 14 * DAY;
    return `<button class="tile ${stale ? 'stale' : ''}" data-act="chart" data-p="${k}">
      <span class="lab"><span>${P[k].short}</span><span class="pill ${st.cls}">${st.txt}</span></span>
      <span class="val">${l ? fx(l.v, P[k].dec) : '—'}<small>${P[k].unit}</small></span>
      <span class="foot"><span>${l ? ago(l.ts) : L('καμία μέτρηση', 'no tests')}</span>${spark(all.slice(-10), t.targets[k])}</span></button>`;
  }).join('');
  const tasks = (t.tasks || []).map(k => ({ k, d: taskDue(t, k) })).sort((a, b) => (a.d.days ?? -999) - (b.d.days ?? -999));
  const taskHtml = tasks.slice(0, 8).map(({ k, d }) => {
    const cls = d.days == null ? 'warn' : d.days < 0 ? 'bad' : d.days <= 1 ? 'warn' : 'ok';
    const when = d.days == null ? L('δεν έχει γίνει ακόμα', 'not done yet') : d.days < 0 ? L(`καθυστέρηση ${-d.days} μ.`, `${-d.days} d overdue`) : d.days === 0 ? L('σήμερα', 'today') : d.days === 1 ? L('αύριο', 'tomorrow') : L(`σε ${d.days} μέρες`, `in ${d.days} days`);
    return `<div class="li"><span class="dot ${cls}"></span><div class="grow"><div class="t">${esc(tn(k.name))}</div><div class="small muted">${L(`κάθε ${k.every} μέρες`, `every ${k.every} days`)} · ${when}</div></div><button class="btn sm" data-act="task-done" data-id="${k.id}">${L('Έγινε', 'Done')}</button></div>`;
  }).join('');
  const today = todayDosing(t);
  const recent = logs.slice(0, 5).map(logLine).join('') || `<div class="muted small">${L('Δεν υπάρχουν καταγραφές.', 'No entries yet.')}</div>`;
  const alerts = [];
  for (const k of ['nh3', 'no2']) { const l = latest(t, k); if (l && l.v > (t.targets[k]?.max ?? 0.05) && Date.now() - l.ts < 7 * DAY) alerts.push(L(`${P[k].short} ${fx(l.v, 2)} ppm — έλεγξε το φίλτρο, μείωσε το τάισμα και κάνε αλλαγή νερού. (Στην κύκλωση είναι φυσιολογικό.)`, `${P[k].short} ${fx(l.v, 2)} ppm — check the filter, feed less and do a water change. (Normal while cycling.)`)); }
  if (t.type === 'reef') { const prev = testsFor(t, 'alk').slice(-2); if (prev.length === 2 && Math.abs(prev[1].v - prev[0].v) > 1.2 && (prev[1].ts - prev[0].ts) < 2.5 * DAY) alerts.push(L(`Η αλκαλικότητα άλλαξε ${fx(prev[1].v - prev[0].v, 1)} dKH σε λίγο χρόνο. Τα κοράλλια θέλουν σταθερότητα (≤1 dKH/μέρα).`, `Alkalinity changed ${fx(prev[1].v - prev[0].v, 1)} dKH in a short time. Corals need stability (≤1 dKH/day).`)); }
  return `
  <section class="panel"><div class="hero">${avatar(tankKind(t))}<div><div class="eyebrow">${kindLabel(t)}</div><div class="name">${esc(t.name)}</div></div>
    <div class="meta"><div><span class="small muted">${L('Καθαρός όγκος', 'Net volume')}</span><b>${fx(t.volume, 0)} L</b></div>
    <div><span class="small muted">${L('Τελευταία αλλαγή νερού', 'Last water change')}</span><b>${lastWc ? ago(lastWc.ts) : '—'}</b></div>
    <div><span class="small muted">${L('Τελευταίο τεστ', 'Last test')}</span><b>${lastTest ? ago(lastTest.ts) : '—'}</b></div></div></div></section>
  ${aiFirstRun()}<div class="quick">${[['test', L('Μέτρηση', 'Test')], ['wc', L('Αλλαγή νερού', 'Water change')], ['dose', 'Dosing'], ['maint', L('Συντήρηση', 'Maintenance')]].map(([k, n]) => `<button class="qa" data-act="quick-log" data-k="${k}">${ic(KIND_IC[k])}<span>${n}</span></button>`).join('')}</div>
  ${alerts.map(a => `<div class="note bad">${ic('alert')} ${esc(a)}</div>`).join('')}
  <section class="panel" data-ic="droplet"><h2>${L('Παράμετροι', 'Parameters')} <small>${L('πάτα για γράφημα', 'tap for chart')}</small></h2><div class="tiles">${tiles}</div>
</section>
  ${balancePanel(t)}
  ${typeof lifeDash === 'function' ? lifeDash(t) : ''}
  <div class="grid2">
    <section class="panel" data-ic="check"><h2>${L('Εργασίες', 'Tasks')}</h2><div class="list">${taskHtml || `<div class="muted small">${L('Καμία εργασία. Πρόσθεσε από τις Ρυθμίσεις.', 'No tasks. Add some in Settings.')}</div>`}</div></section>
    <section class="panel" data-ic="calendar"><h2>${L('Σήμερα', 'Today')}</h2>${today}</section>
  </div>
  <section class="panel" data-ic="clock"><h2>${L('Πρόσφατα', 'Recent')}</h2><div class="list">${recent}</div></section>
  ${installPanel(false)}`;
};

/* ===== Balance between parameters (reef) ===== */
function balanceRows(t) {
  const FRESH = 14 * DAY, now = Date.now();
  const Lt = k => { const l = latest(t, k); return l && now - l.ts <= FRESH ? l : null; };
  const rows = [];
  const n = Lt('no3'), p = Lt('po4');
  if (!n || !p) rows.push({ cls: 'none', t: 'NO₃ : PO₄', v: '—', d: L('Χρειάζεται μέτρηση νιτρικών και φωσφορικών των τελευταίων 14 ημερών.', 'Needs nitrate and phosphate tests from the last 14 days.') });
  else {
    const r = p.v > 0 ? n.v / p.v : Infinity;
    let cls = 'ok', d = L('Σε ισορροπία. Στόχος περίπου 50:1 έως 150:1.', 'Balanced. Aim for roughly 50:1 to 150:1.');
    if (p.v <= 0.02 && n.v >= 2) { cls = 'bad'; d = L('Τα φωσφορικά είναι σχεδόν μηδέν ενώ υπάρχουν νιτρικά: κίνδυνος για κυανοβακτήρια και δινομαστιγωτά. Λιγότερη απορρόφηση PO₄ ή λίγο περισσότερο φαγητό.', 'Phosphate is near zero while nitrate is present: risk of cyano and dinoflagellates. Remove less PO₄ or feed a bit more.'); }
    else if (n.v < 1 && p.v >= 0.03) { cls = 'bad'; d = L('Τα νιτρικά είναι σχεδόν μηδέν ενώ υπάρχουν φωσφορικά: κίνδυνος για κυανοβακτήρια και δινομαστιγωτά. Μην τα κατεβάζεις άλλο.', 'Nitrate is near zero while phosphate is present: risk of cyano and dinoflagellates. Don’t lower it further.'); }
    else if (r < 50) { cls = 'warn'; d = L('Λίγα νιτρικά για τόσα φωσφορικά. Αν δεις φύκια, δες πρώτα τα φωσφορικά.', 'Low nitrate for this much phosphate. If you see algae, look at phosphate first.'); }
    else if (r > 150) { cls = 'warn'; d = L('Λίγα φωσφορικά για τόσα νιτρικά. Μην τα αφήσεις να πέσουν στο μηδέν.', 'Low phosphate for this much nitrate. Don’t let it hit zero.'); }
    rows.push({ cls, t: 'NO₃ : PO₄', v: Number.isFinite(r) ? `${fx(r, 0)}:1` : '∞', d, ts: Math.min(n.ts, p.ts) });
  }
  const a = Lt('alk'), c = Lt('ca');
  if (!a || !c) rows.push({ cls: 'none', t: 'Ca ↔ Alk', v: '—', d: L('Χρειάζεται μέτρηση ασβεστίου και αλκαλικότητας των τελευταίων 14 ημερών.', 'Needs calcium and alkalinity tests from the last 14 days.') });
  else {
    const ta = t.targets.alk?.target ?? 8, tc = t.targets.ca?.target ?? 420;
    const gap = (c.v - tc) - (a.v - ta) * CHEM.CA_PER_DKH;
    let cls = 'ok', d = L('Σε ισορροπία: ασβέστιο και αλκαλικότητα απέχουν το ίδιο από τους στόχους τους.', 'Balanced: calcium and alkalinity are the same distance from their targets.');
    if (Math.abs(gap) > 25) {
      cls = Math.abs(gap) > 50 ? 'bad' : 'warn';
      d = gap > 0
        ? L(`Το ασβέστιο είναι ~${fx(gap, 0)} ppm ψηλότερα από όσο αντιστοιχεί στην αλκαλικότητα. Ανέβασε πρώτα την αλκαλικότητα ή μείωσε το ασβέστιο στο dosing.`, `Calcium is ~${fx(gap, 0)} ppm higher than alkalinity calls for. Raise alkalinity first or dose less calcium.`)
        : L(`Η αλκαλικότητα είναι ~${fx(-gap / CHEM.CA_PER_DKH, 1)} dKH ψηλότερα από όσο αντιστοιχεί στο ασβέστιο. Ανέβασε πρώτα το ασβέστιο ή μείωσε την αλκαλικότητα στο dosing.`, `Alkalinity is ~${fx(-gap / CHEM.CA_PER_DKH, 1)} dKH higher than calcium calls for. Raise calcium first or dose less alkalinity.`);
    }
    if (status(t, 'alk', a.v).low && status(t, 'ca', c.v).low) d += L(' Είναι και τα δύο χαμηλά: χρειάζονται και τα δύο αναπλήρωση.', ' Both are low: both need topping up.');
    rows.push({ cls, t: 'Ca ↔ Alk', v: `${fx(c.v, 0)} / ${fx(a.v, 1)}`, d, ts: Math.min(a.ts, c.ts) });
  }
  const m = Lt('mg');
  if (!m || !c) rows.push({ cls: 'none', t: 'Mg : Ca', v: '—', d: L('Χρειάζεται μέτρηση μαγνησίου και ασβεστίου των τελευταίων 14 ημερών.', 'Needs magnesium and calcium tests from the last 14 days.') });
  else {
    const r = m.v / c.v;
    let cls = 'ok', d = L('Αρκετό μαγνήσιο: κρατάει ασβέστιο και αλκαλικότητα διαλυμένα.', 'Enough magnesium: it keeps calcium and alkalinity in solution.');
    if (m.v < 1150 || r < 2.7) { cls = 'bad'; d = L('Πολύ λίγο μαγνήσιο για το ασβέστιο: το KH και το ασβέστιο δεν θα σταθεροποιούνται. Ανέβασε πρώτα το μαγνήσιο.', 'Far too little magnesium for the calcium: KH and calcium won’t hold steady. Raise magnesium first.'); }
    else if (m.v < 1250 || r < 2.9) { cls = 'warn'; d = L('Λίγο χαμηλό μαγνήσιο για το ασβέστιο. Στόχος περίπου 3:1 (1250–1400 ppm).', 'Magnesium a little low for the calcium. Aim for about 3:1 (1250–1400 ppm).'); }
    rows.push({ cls, t: 'Mg : Ca', v: `${fx(r, 1)}:1`, d, ts: Math.min(m.ts, c.ts) });
  }
  return rows;
}
function balancePanel(t) {
  if (t.type !== 'reef') return '';
  const lab = { ok: L('Εντάξει', 'OK'), warn: L('Προσοχή', 'Watch'), bad: L('Εκτός', 'Off'), none: L('Χωρίς μετρήσεις', 'No tests') };
  const rows = balanceRows(t).map(r => `<div class="li"><span class="dot ${r.cls === 'none' ? '' : r.cls}"></span><div class="grow"><div class="t">${r.t} <span class="num" style="font-weight:600;margin-left:6px">${r.v}</span></div><div class="small muted">${esc(r.d)}${r.ts ? ` · ${L('από μετρήσεις', 'from tests')} ${ago(r.ts)}` : ''}</div></div><span class="pill ${r.cls}">${lab[r.cls]}</span></div>`).join('');
  return `<section class="panel" data-ic="scale"><h2>${L('Ισορροπία', 'Balance')} <small>${L('αναλογίες μεταξύ των παραμέτρων', 'ratios between parameters')}</small></h2><div class="list">${rows}</div></section>`;
}
const SOLNAME = { alk: L('Διάλυμα Alk', 'Alk solution'), ca: L('Διάλυμα Ca', 'Ca solution'), mg: L('Διάλυμα Mg', 'Mg solution') };
function todayDosing(t) {
  if (t.type === 'reef') {
    const s = activeSchedule(t, Date.now());
    if (!s) return `<p class="muted small">${L('Δεν έχει οριστεί πάγιο ημερήσιο dosing. Δες την καρτέλα Dosing όταν έχεις 2+ μετρήσεις αλκαλικότητας.', 'No fixed daily dosing set. Open the Dosing tab once you have 2+ alkalinity tests.')}</p><button class="btn sm" data-act="go" data-v="dose">${L('Άνοιγμα Dosing', 'Open Dosing')}</button>`;
    return `<div class="kv">${['alk', 'ca', 'mg'].filter(k => s[k]).map(k => `<dt>${SOLNAME[k]}</dt><dd>${fx(s[k], 1)} ml</dd>`).join('')}</div><p class="small muted">${L(`Πάγιο από ${fmtDate(s.from)}. Δόσε Ca και Alk σε διαφορετικά σημεία ή ώρες.`, `Fixed since ${fmtDate(s.from)}. Dose Ca and Alk in different spots or at different times.`)}</p>`;
  }
  const f = t.fresh || {};
  const d = new Date().getDay();
  let what;
  if (f.regime === 'lean') what = L(`Macro ${fx(f.macroDose, 0)} ml + Micro ${fx(f.microDose, 0)} ml (σε διαφορετικές ώρες)`, `Macro ${fx(f.macroDose, 0)} ml + Micro ${fx(f.microDose, 0)} ml (at different times)`);
  else what = [1, 3, 5].includes(d) ? `Macro ${fx(f.macroDose, 0)} ml` : [2, 4, 6].includes(d) ? `Micro ${fx(f.microDose, 0)} ml` : L(`Αλλαγή νερού ~${fx(f.wcPct, 0)}%, χωρίς λίπανση`, `Water change ~${fx(f.wcPct, 0)}%, no fertilizer`);
  return `<p class="big" style="font-size:20px">${what}</p><p class="small muted">${REGIME_LABEL[f.regime] || REGIME_LABEL.EI}. ${L('Το πρόγραμμα και τη συνταγή τα βρίσκεις στο Dosing.', 'The schedule and recipe are in Dosing.')}</p>`;
}
function logLine(l) {
  const t = S.tanks[l.tankId]; let txt = '', kind = '';
  if (l.kind === 'test') { kind = L('Μέτρηση', 'Test'); txt = Object.entries(l.values || {}).filter(([k, v]) => v != null && P[k]).map(([k, v]) => `${P[k].short} ${fx(v, P[k].dec)}`).join(' · '); }
  else if (l.kind === 'wc') { kind = L('Αλλαγή νερού', 'Water change'); txt = `${fx(l.L, 1)} L${t ? ` (${fx(100 * l.L / t.volume, 0)}%)` : ''}`; }
  else if (l.kind === 'dose') { kind = 'Dosing'; txt = Object.entries(l.doses || {}).filter(([, v]) => v).map(([k, v]) => `${({ alk: 'Alk', ca: 'Ca', mg: 'Mg', macro: 'Macro', micro: 'Micro' })[k] || k} ${fx(v, 1)} ml`).join(' · '); }
  else if (l.kind === 'maint') kind = L('Συντήρηση', 'Maintenance');
  else kind = L('Σημείωση', 'Note');
  if (l.text) txt += (txt ? ' — ' : '') + esc(l.text);
  const confirming = UI.confirm === l.id;
  return `<div class="li"><span class="li-ic">${ic(KIND_IC[l.kind] || 'note')}</span><div class="grow"><div class="small muted">${fmtDT(l.ts)} · ${kind}</div><div style="overflow-wrap:anywhere">${txt || '<span class="muted">—</span>'}</div></div>
  ${confirming ? `<button class="btn sm danger" data-act="del-log" data-id="${l.id}">${L('Διαγραφή', 'Delete')}</button><button class="btn sm ghost" data-act="cancel">${L('Άκυρο', 'Cancel')}</button>` : `<button class="btn sm ghost" data-act="ask-del" data-id="${l.id}" aria-label="${L('Διαγραφή καταγραφής', 'Delete entry')}">✕</button>`}</div>`;
}

/* ===== Log form ===== */
VIEWS.log = t => {
  const kinds = [['test', L('Μέτρηση', 'Test')], ['wc', L('Αλλαγή νερού', 'Water change')], ['dose', 'Dosing'], ['maint', L('Συντήρηση', 'Maintenance')], ['note', L('Σημείωση', 'Note')]];
  let body = '';
  if (UI.logKind === 'test') body = `<div class="fields">${paramsOf(t).filter(k => !P[k].derived).map(k => `<label class="f">${P[k].short} <span class="unit-in"><input type="number" inputmode="decimal" step="any" id="v_${k}" name="${k}" placeholder="${t.targets[k] ? fx(t.targets[k].target, P[k].dec) : ''}"><em>${P[k].unit}</em></span></label>`).join('')}</div>
    ${t.type === 'reef' ? `<div class="fields"><label class="f">${L('Hanna HI736 (φώσφορος)', 'Hanna HI736 (phosphorus)')} <span class="unit-in"><input type="number" inputmode="decimal" step="any" id="v_pppb" placeholder="${L('π.χ. 20', 'e.g. 20')}"><em>ppb P</em></span></label></div>
    <p class="small muted">${L('Γράψε εδώ την ένδειξη του Hanna όπως τη δείχνει. Μετατρέπεται μόνη της σε PO₄ (ppb × 3,066 ÷ 1000), αν δεν συμπληρώσεις το PO₄.', 'Enter the Hanna reading as shown. It is converted to PO₄ (ppb × 3.066 ÷ 1000) if you leave PO₄ empty.')}</p>` : ''}
    ${t.type === 'fresh' ? `<p class="small muted">${L('Το CO₂ υπολογίζεται αυτόματα όταν δώσεις KH και pH στην ίδια μέτρηση. 1 ppm = 1 mg/L, είναι το ίδιο.', 'CO₂ is calculated automatically when you enter KH and pH in the same test. 1 ppm = 1 mg/L.')}</p>` : `<p class="small muted">${L('Συμπλήρωσε μόνο ό,τι μέτρησες. 1 ppm = 1 mg/L, είναι το ίδιο. Η αλατότητα γράφεται σε SG × 1000 (π.χ. 1025,5) ή σε ppt (π.χ. 35).', 'Fill in only what you tested. 1 ppm = 1 mg/L. Salinity as SG × 1000 (e.g. 1025.5) or in ppt (e.g. 35).')}</p>`}`;
  else if (UI.logKind === 'wc') body = `<div class="fields"><label class="f">${L('Λίτρα που άλλαξες', 'Litres changed')} <span class="unit-in"><input type="number" inputmode="decimal" step="0.5" id="wcL" placeholder="${fx(t.volume * (t.type === 'reef' ? 0.1 : (t.fresh?.wcPct || 35) / 100), 0)}"><em>L</em></span></label>
    ${t.type === 'reef' ? `<label class="f">${L('Αλατότητα νέου νερού', 'New water salinity')} <span class="unit-in"><input type="number" step="0.1" id="wcSal" placeholder="1025.5"><em></em></span></label>` : ''}</div>`;
  else if (UI.logKind === 'dose') body = t.type === 'reef'
    ? `<div class="fields">${['alk', 'ca', 'mg'].map(k => `<label class="f">${SOLNAME[k]}<span class="unit-in"><input type="number" inputmode="decimal" step="0.5" id="d_${k}"><em>ml</em></span></label>`).join('')}</div>
       <p class="small muted">${L('Καταγράφεις μόνο έκτακτες δόσεις. Το πάγιο ημερήσιο dosing ορίζεται στην καρτέλα Dosing και υπολογίζεται αυτόματα.', 'Log only extra doses. The fixed daily dosing is set in the Dosing tab and counted automatically.')}</p>`
    : `<div class="fields">${[['macro', 'Macro'], ['micro', 'Micro']].map(([k, n]) => `<label class="f">${n}<span class="unit-in"><input type="number" inputmode="decimal" step="0.5" id="d_${k}" placeholder="${fx(t.fresh?.[k + 'Dose'], 0)}"><em>ml</em></span></label>`).join('')}</div>`;
  else if (UI.logKind === 'maint') body = `<div class="chips" id="maintChips">${(t.tasks || []).map(k => `<button class="chip" type="button" data-act="maint-chip" data-id="${k.id}" aria-pressed="false">${esc(tn(k.name))}</button>`).join('')}</div><p class="small muted">${L('Διάλεξε τι έκανες. Οι εργασίες στον Πίνακα θα μετρήσουν από την αρχή.', 'Pick what you did. Those tasks on the Dashboard will restart their count.')}</p>`;
  const hist = logsOf(t.id).slice(0, 40).map(logLine).join('') || `<div class="muted small">${L('Καμία καταγραφή ακόμα.', 'No entries yet.')}</div>`;
  return `<section class="panel" data-ic="pluscircle"><h2>${L('Νέα καταγραφή', 'New entry')} <small>${esc(t.name)}</small></h2>
    <form id="logForm" novalidate style="display:grid;gap:14px">
      <div class="kinds" role="group">${kinds.map(([k, n]) => `<button type="button" data-act="log-kind" data-k="${k}" aria-pressed="${UI.logKind === k}">${ic(KIND_IC[k])}<span>${n}</span></button>`).join('')}</div>
      <label class="f" style="max-width:240px">${L('Ημερομηνία & ώρα', 'Date & time')}<input type="datetime-local" id="logTs" value="${localInput(Date.now())}"></label>
      ${body}
      <label class="f">${L('Σημειώσεις', 'Notes')}<input type="text" id="logText" placeholder="${UI.logKind === 'note' ? L('π.χ. νέο κοράλλι, αλλαγή φωτισμού…', 'e.g. new coral, lighting change…') : L('προαιρετικό', 'optional')}"></label>
      <div class="row"><button class="btn primary" type="submit">${L('Αποθήκευση', 'Save')}</button></div>
    </form></section>
  <section class="panel" data-ic="clock"><h2>${L('Ιστορικό', 'History')}</h2><div class="list">${hist}</div></section>`;
};
async function submitLog(t) {
  const ts = new Date($('#logTs').value).getTime() || Date.now();
  const text = $('#logText').value.trim();
  const e = { id: uid('l_'), tankId: t.id, ts, kind: UI.logKind, text: text || null };
  if (UI.logKind === 'test') {
    const values = {}; let any = false;
    for (const k of paramsOf(t)) { const el = $('#v_' + k); if (!el) continue; const v = num(el.value); if (v != null) { values[k] = v; any = true; } }
    const pEl = $('#v_pppb'); const pppb = pEl ? num(pEl.value) : null;
    if (pppb != null) { if (values.po4 == null) values.po4 = Math.round(pppb * 3.066) / 1000; any = true; e.text = [`Hanna HI736: ${fx(pppb, 0)} ppb P`, e.text].filter(Boolean).join(' — '); }
    if (!any) return toast(L('Συμπλήρωσε τουλάχιστον μία τιμή', 'Enter at least one value'));
    e.values = values;
  } else if (UI.logKind === 'wc') {
    const Lt = num($('#wcL').value); if (!Lt) return toast(L('Βάλε πόσα λίτρα άλλαξες', 'Enter how many litres you changed'));
    e.L = Lt; const s = $('#wcSal'); if (s && num(s.value)) e.sal = num(s.value);
  } else if (UI.logKind === 'dose') {
    const doses = {}; let any = false;
    for (const k of ['alk', 'ca', 'mg', 'macro', 'micro']) { const el = $('#d_' + k); if (el && num(el.value)) { doses[k] = num(el.value); any = true; } }
    if (!any) return toast(L('Βάλε τουλάχιστον μία δόση', 'Enter at least one dose'));
    e.doses = doses;
  } else if (UI.logKind === 'maint') {
    const ids = [...document.querySelectorAll('#maintChips .chip[aria-pressed=true]')].map(b => b.dataset.id);
    if (!ids.length && !text) return toast(L('Διάλεξε μια εργασία ή γράψε σημείωση', 'Pick a task or write a note'));
    const names = ids.map(id => (t.tasks.find(k => k.id === id) || {}).name).filter(Boolean).map(tn);
    e.text = [names.join(', '), text].filter(Boolean).join(' — ');
    if (ids.length) { const nt = clone(t); nt.tasks.forEach(k => { if (ids.includes(k.id)) k.last = ts; }); S.tanks[nt.id] = nt; }
  } else if (!text) return toast(L('Γράψε τη σημείωση', 'Write the note'));
  await put('logs', e);
  toast(L('Αποθηκεύτηκε', 'Saved'));
}

/* ===== Charts ===== */
VIEWS.charts = t => {
  const avail = paramsOf(t).filter(k => testsFor(t, k).length);
  if (!UI.chartParam || !paramsOf(t).includes(UI.chartParam)) UI.chartParam = avail[0] || paramsOf(t)[0];
  const ranges = [[30, L('30 μέρες', '30 days')], [90, L('3 μήνες', '3 months')], [365, L('1 έτος', '1 year')], [0, L('Όλα', 'All')]];
  return `<section class="panel" data-ic="chart"><h2>${L('Γραφήματα', 'Charts')}</h2>
    <div class="chips" style="margin-bottom:10px">${paramsOf(t).map(k => `<button class="chip" data-act="cp" data-p="${k}" aria-pressed="${UI.chartParam === k}" ${avail.includes(k) ? '' : 'style="opacity:.5"'}>${P[k].short}</button>`).join('')}</div>
    <div class="seg" style="margin-bottom:12px">${ranges.map(([d, n]) => `<button data-act="cr" data-d="${d}" aria-pressed="${UI.chartRange === d}">${n}</button>`).join('')}</div>
    <div class="chart" id="chartMain"></div>
    <p class="small muted" id="chartInfo"></p></section>
  <section class="panel" data-ic="chart"><h2>${L('Όλες οι παράμετροι', 'All parameters')}</h2><div class="grid2" id="chartAll"></div></section>`;
};
function niceTicks(lo, hi, n = 4) {
  const span = hi - lo || 1, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => span / s <= n) || 10 * mag;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return { ticks: out, step };
}
function lineChart(W, H, data, tg, p, wcs, compact) {
  if (!data.length) return `<div class="empty small">${L(`Δεν υπάρχουν μετρήσεις για ${P[p].short} σε αυτό το διάστημα.`, `No ${P[p].short} tests in this period.`)}</div>`;
  const padL = compact ? 46 : 50, padR = 12, padT = 12, padB = 24;
  const ys = data.map(d => d.v);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (tg) { lo = Math.min(lo, tg.min); hi = Math.max(hi, tg.max); }
  const pad = (hi - lo) * 0.1 || Math.abs(hi) * 0.05 || 1; lo -= pad; hi += pad;
  if (lo < 0 && Math.min(...ys) >= 0) lo = 0;
  let x0 = data[0].ts, x1 = data[data.length - 1].ts; if (x1 - x0 < DAY) { x0 -= DAY / 2; x1 += DAY / 2; }
  const X = x => padL + (W - padL - padR) * (x - x0) / (x1 - x0), Y = y => padT + (H - padT - padB) * (1 - (y - lo) / (hi - lo));
  const { ticks, step } = niceTicks(lo, hi, compact ? 3 : 4);
  const tdec = Math.max(0, Math.min(2, -Math.floor(Math.log10(step))));
  const dec = P[p].dec;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${P[p].label}">`;
  s += ticks.map(v => `<line x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${padL - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)" font-family="JetBrains Mono,monospace">${fx(v, tdec)}</text>`).join('');
  if (tg) s += `<rect x="${padL}" width="${W - padL - padR}" y="${Y(tg.max)}" height="${Math.max(0, Y(tg.min) - Y(tg.max))}" fill="var(--band)"/>` + (tg.target != null ? `<line x1="${padL}" x2="${W - padR}" y1="${Y(tg.target)}" y2="${Y(tg.target)}" stroke="var(--tank)" stroke-dasharray="4 4" stroke-width="1" opacity=".7"/>` : '');
  for (const w of wcs) if (w.ts >= x0 && w.ts <= x1) s += `<line x1="${X(w.ts)}" x2="${X(w.ts)}" y1="${padT}" y2="${H - padB}" stroke="var(--accent)" stroke-width="1" opacity=".35"/>`;
  const nx = compact ? 3 : 5; for (let i = 0; i < nx; i++) { const xt = x0 + (x1 - x0) * i / (nx - 1); s += `<text x="${X(xt)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nx - 1 ? 'end' : 'middle'}" font-size="11" fill="var(--muted)">${fmtDate(xt)}</text>`; }
  const path = data.map((d, i) => (i ? 'L' : 'M') + X(d.ts).toFixed(1) + ' ' + Y(d.v).toFixed(1)).join(' ');
  s += `<path d="${path}" fill="none" stroke="var(--tank)" stroke-width="2" stroke-linejoin="round"/>`;
  if (!compact) s += data.map(d => { const st = status(tank(), p, d.v).cls; return `<circle cx="${X(d.ts)}" cy="${Y(d.v)}" r="3.2" fill="var(--surface)" stroke="${st === 'ok' ? 'var(--tank)' : st === 'bad' ? 'var(--bad)' : 'var(--warn)'}" stroke-width="2"><title>${fmtDT(d.ts)}: ${fx(d.v, dec)} ${P[p].unit}</title></circle>`; }).join('');
  const l = data[data.length - 1];
  s += `<circle cx="${X(l.ts)}" cy="${Y(l.v)}" r="4.5" fill="var(--tank)"/>`;
  return s + `</svg>`;
}
function drawCharts(t) {
  const since = UI.chartRange ? Date.now() - UI.chartRange * DAY : 0;
  const wcs = logsOf(t.id).filter(l => l.kind === 'wc');
  const main = $('#chartMain'); if (!main) return;
  const W = Math.max(280, main.clientWidth), p = UI.chartParam;
  const data = testsFor(t, p).filter(d => d.ts >= since);
  main.innerHTML = lineChart(W, 260, data, t.targets[p], p, wcs, false);
  const tg = t.targets[p];
  let info = L(`${P[p].label}${P[p].unit ? ' (' + P[p].unit + ')' : ''}. Η σκιασμένη ζώνη είναι το εύρος-στόχος${tg ? ` ${fx(tg.min, P[p].dec)}–${fx(tg.max, P[p].dec)}` : ''}, οι κάθετες γραμμές οι αλλαγές νερού.`,
    `${P[p].label}${P[p].unit ? ' (' + P[p].unit + ')' : ''}. The shaded band is the target range${tg ? ` ${fx(tg.min, P[p].dec)}–${fx(tg.max, P[p].dec)}` : ''}; vertical lines are water changes.`);
  if (data.length >= 2) { const ch = (data[data.length - 1].v - data[0].v) / ((data[data.length - 1].ts - data[0].ts) / DAY || 1); info += L(` Μέση μεταβολή: ${fx(ch, P[p].dec + 1)} ${P[p].unit}/μέρα.`, ` Average change: ${fx(ch, P[p].dec + 1)} ${P[p].unit}/day.`); }
  $('#chartInfo').textContent = info;
  const all = $('#chartAll'); const cw = Math.max(260, (all.clientWidth - 16) / (all.clientWidth > 560 ? 2 : 1));
  all.innerHTML = paramsOf(t).filter(k => testsFor(t, k).length).map(k => `<div style="min-width:0"><div class="eyebrow">${P[k].short} ${P[k].unit}</div><div class="chart">${lineChart(cw, 140, testsFor(t, k).filter(d => d.ts >= since), t.targets[k], k, wcs, true)}</div></div>`).join('') || `<div class="muted small">${L('Καμία μέτρηση ακόμα.', 'No tests yet.')}</div>`;
}
let rT; window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => { if (UI.view === 'charts' && tank()) drawCharts(tank()); }, 150); });

/* ===== Reef dosing analysis ===== */
function activeSchedule(t, ts) { const s = (t.reef?.schedule || []).filter(x => x.from <= ts).sort((a, b) => b.from - a.from)[0]; return s && (s.alk || s.ca || s.mg) ? s : null; }
function scheduledDoses(t, key, perMl, from, to) {
  const out = []; const start = new Date(from); start.setHours(12, 0, 0, 0);
  for (let d = start.getTime(); d <= to; d += DAY) { const s = activeSchedule(t, d); if (s && s[key]) out.push({ ts: d, amount: s[key] * perMl }); }
  return out;
}
const MAXSTEP = { alk: 1.0, ca: 25, mg: 100 };
function doseLogs(logs, k) { return logs.filter(l => l.kind === 'dose' && l.doses && l.doses[k]).map(l => ({ ts: l.ts, ml: l.doses[k] })); }
function reefAnalysis(t) {
  const r = t.reef, V = t.volume, now = Date.now();
  const per = { alk: CHEM.alkPerMl(r.sol), ca: CHEM.caPerMl(r.sol), mg: CHEM.mgPerMl(r.sol) };
  const logs = logsOf(t.id);
  const wcs = logs.filter(l => l.kind === 'wc').map(l => ({ ts: l.ts, L: l.L }));
  const useKalk = r.method === 'kalk';
  const kalk = CHEM.kalkPerL(r.kalk_gL);
  const kalkDay = { alk: useKalk ? kalk.alk * r.evapL / V : 0, ca: useKalk ? kalk.ca * r.evapL / V : 0, mg: 0 };
  const res = {};
  for (const k of ['alk', 'ca', 'mg']) {
    const tests = testsFor(t, k);
    const manual = doseLogs(logs, k).map(d => ({ ts: d.ts, amount: d.ml * per[k] }));
    const sched = tests.length ? scheduledDoses(t, k, per[k], now - 21 * DAY, now) : [];
    const est = CHEM.estimateRate({ tests, doses: manual.concat(sched), wcs, V, saltVal: r.salt?.[k] ?? null, continuous: kalkDay[k], now });
    const rate = r.manual?.[k] != null ? r.manual[k] : est ? est.rate : null, src = r.manual?.[k] != null ? 'manual' : est ? 'est' : null;
    res[k] = { tests, est, rate, src, per: per[k], latest: tests[tests.length - 1] || null };
  }
  if (res.ca.rate == null && res.alk.rate != null) { res.ca.rate = res.alk.rate * CHEM.CA_PER_DKH; res.ca.src = 'ratio'; }
  for (const k of ['alk', 'ca', 'mg']) {
    const x = res[k], cur = x.latest && now - x.latest.ts < 10 * DAY ? x.latest.v : null;
    x.plan = CHEM.planParam({ rate: x.rate, current: cur, target: t.targets[k]?.target, perMl: x.per, V, maxStep: MAXSTEP[k], covered: kalkDay[k] });
    x.cur = cur;
  }
  return { res, kalkDay, kalk, V };
}

const AI_SHORT = () => L('Οι πληροφορίες και οι υπολογισμοί της εφαρμογής δημιουργήθηκαν με τη βοήθεια τεχνητής νοημοσύνης (AI) και μπορεί να έχουν λάθη.', 'The app’s information and calculations were created with the help of artificial intelligence (AI) and may contain errors.');
const AI_LONG = () => L('Το περιεχόμενο αυτής της εφαρμογής — οι τιμές των ειδών, τα στοιχεία των αλατιών, οι συνταγές διαλυμάτων και λιπασμάτων, οι υπολογισμοί dosing, οι έλεγχοι συμβατότητας και οι συμβουλές — δημιουργήθηκε με τη βοήθεια τεχνητής νοημοσύνης (AI). Η AI μπορεί να κάνει λάθη, να δώσει ανακριβείς ή ξεπερασμένες πληροφορίες, ή να μην λάβει υπόψη τις ιδιαιτερότητες του δικού σου ενυδρείου. Δεν αντικαθιστά τη γνώμη έμπειρου ενυδρειόφιλου, κτηνιάτρου ή τις οδηγίες των κατασκευαστών. Έλεγχε πάντα τις πληροφορίες σε αξιόπιστες πηγές και με τις δικές σου μετρήσεις πριν πάρεις αποφάσεις για τα ζώα σου. Η χρήση γίνεται με δική σου ευθύνη.',
  'The content of this app — species values, salt data, solution and fertilizer recipes, dosing calculations, compatibility checks and advice — was created with the help of artificial intelligence (AI). AI can make mistakes, give inaccurate or outdated information, or miss the specifics of your own aquarium. It does not replace the advice of an experienced aquarist, a vet or the manufacturers’ instructions. Always check information against reliable sources and your own test results before making decisions about your livestock. Use at your own risk.');
const aiNote = () => `<div class="note ai">${ic('info')} <span>${AI_SHORT()} ${L('Έλεγξέ τα σε αξιόπιστες πηγές.', 'Check them against reliable sources.')} <button class="linkbtn" data-act="ai-more">${L('Περισσότερα', 'More')}</button></span></div>`;
function aiFirstRun() {
  let seen = null; try { seen = localStorage.getItem('hydrolog_ai_ok'); } catch (e) { }
  if (seen) return '';
  return `<section class="panel ai-first"><h2 class="hic">${ic('info')}<span>${L('Πριν ξεκινήσεις', 'Before you start')}</span></h2><p class="small">${AI_LONG()}</p><button class="btn primary" data-act="ai-ok">${L('Κατάλαβα', 'I understand')}</button></section>`;
}
function disclaimer() {
  return `<div class="note">${L('Οι υπολογισμοί είναι ενδεικτικοί και βασίζονται στις μετρήσεις και τις ρυθμίσεις που δίνεις. Έλεγξε πάντα με τεστ πριν και μετά από αλλαγές στο dosing, και ξεκίνα με μικρότερες δόσεις.', 'Calculations are estimates based on the tests and settings you enter. Always confirm with tests before and after dosing changes, and start with smaller doses.')}</div>${aiNote()}`;
}
function subTabs(items, cur) { return `<div class="subtabs" role="tablist">${items.map(([k, i, n]) => `<button data-act="dose-sub" data-k="${k}" aria-selected="${cur === k}">${ic(i)}<span>${n}</span></button>`).join('')}</div>`; }
VIEWS.dose = t => t.type === 'reef' ? reefDose(t) : freshDose(t);
function reefDose(t) {
  const r = t.reef; const A = reefAnalysis(t);
  const methods = [['undecided', L('Δεν έχω αποφασίσει', 'Not decided')], ['twopart', L('Two-part (Ca + Alk)', 'Two-part (Ca + Alk)')], ['balling', 'Balling (Ca + Alk + Mg)'], ['kalk', L('Kalkwasser + συμπλήρωμα', 'Kalkwasser + top-up')]];
  const fmtRate = (x, k) => x.rate == null ? `<span class="muted">${L('χρειάζονται δεδομένα', 'needs data')}</span>` : `${fx(x.rate, k === 'alk' ? 2 : 1)} ${P[k].unit}/${L('μέρα', 'day')}${x.src === 'ratio' ? ` <span class="pill none">${L('από Alk × 7,15', 'from Alk × 7.15')}</span>` : x.src === 'manual' ? ` <span class="pill none">${L('χειροκίνητα', 'manual')}</span>` : ` <span class="pill none">${L(`${x.est.n} τεστ / ${fx(x.est.days, 0)} μ.`, `${x.est.n} tests / ${fx(x.est.days, 0)} d`)}</span>`}`;
  const keys = r.method === 'twopart' ? ['alk', 'ca'] : ['alk', 'ca', 'mg'];
  const alkRate = A.res.alk.rate;
  let advice;
  if (alkRate == null) advice = L('Κάνε τεστ αλκαλικότητας κάθε 2–3 μέρες για 2 εβδομάδες, χωρίς dosing. Από την πτώση θα βγει η κατανάλωση και η πρόταση μεθόδου.', 'Test alkalinity every 2–3 days for 2 weeks without dosing. The drop gives the consumption and a suggested method.');
  else if (alkRate < 0.12) advice = L(`Η κατανάλωση είναι μικρή (${fx(alkRate, 2)} dKH/μέρα). Μια αλλαγή νερού 10% την εβδομάδα με καλό αλάτι την καλύπτει. Δεν χρειάζεται dosing ακόμα.`, `Consumption is low (${fx(alkRate, 2)} dKH/day). A weekly 10% water change with good salt covers it. No dosing needed yet.`);
  else if (alkRate < 0.6) advice = L(`Κατανάλωση ${fx(alkRate, 2)} dKH/μέρα. Για ενυδρείο ${fx(t.volume, 0)} L με μαλακά και LPS, το απλό two-part (Ca + Alk) είναι η πιο εύκολη επιλογή. Kalkwasser μέσω ATO κάνει επίσης, αν η εξάτμιση φτάνει.`, `Consumption ${fx(alkRate, 2)} dKH/day. For a ${fx(t.volume, 0)} L tank with softies and LPS, simple two-part (Ca + Alk) is the easiest choice. Kalkwasser via ATO also works if evaporation is high enough.`);
  else advice = L(`Υψηλή κατανάλωση (${fx(alkRate, 2)} dKH/μέρα). Προτείνεται Balling με δοσομετρική αντλία, μοιρασμένο σε πολλές μικρές δόσεις.`, `High consumption (${fx(alkRate, 2)} dKH/day). Balling with a dosing pump is recommended, split into many small doses.`);
  const rows = ['alk', 'ca', 'mg'].map(k => { const x = A.res[k], tg = t.targets[k]; return `<tr><td><b>${P[k].short}</b></td><td class="n">${x.cur != null ? fx(x.cur, P[k].dec) : '—'}</td><td class="n">${fx(tg?.target, P[k].dec)}</td><td>${fmtRate(x, k)}</td></tr>`; }).join('');
  let plan = '';
  if (r.method !== 'undecided') {
    const sched = keys.map(k => {
      const x = A.res[k], pl = x.plan;
      let corr = '';
      if (pl.extraMl > 0.05) corr = `<div class="small">${L(`+ ${fx(pl.extraMl, 1)} ml/μέρα για ${pl.extraDays} ${daysWord(pl.extraDays)} για να φτάσει στον στόχο (≤ ${MAXSTEP[k]} ${P[k].unit}/μέρα)`, `+ ${fx(pl.extraMl, 1)} ml/day for ${pl.extraDays} ${daysWord(pl.extraDays)} to reach the target (≤ ${MAXSTEP[k]} ${P[k].unit}/day)`)}</div>`;
      else if (pl.note?.high) corr = `<div class="small" style="color:var(--warn)">${L('Πάνω από τον στόχο. Σταμάτα ή μείωσε', 'Above target. Stop or reduce')}${pl.note.daysToTarget ? L(` · με την τωρινή κατανάλωση πέφτει σε ~${fx(pl.note.daysToTarget, 0)} μέρες`, ` · at the current consumption it drops in ~${fx(pl.note.daysToTarget, 0)} days`) : ''}.</div>`;
      return `<div class="li"><div class="grow"><div class="t">${SOLNAME[k]}</div><div class="small muted">${L('1 ml ανεβάζει', '1 ml raises')} ${fx(x.per / t.volume, k === 'alk' ? 3 : 2)} ${P[k].unit}</div>${corr}</div>
        <div class="big" style="font-size:20px">${x.plan.maintMl != null ? fx(x.plan.maintMl, 1) : '—'}<span class="small muted"> ml/${L('μέρα', 'day')}</span></div></div>`;
    }).join('');
    const canApply = keys.some(k => A.res[k].plan.maintMl != null);
    const as = activeSchedule(t, Date.now());
    const kalkCard = r.method === 'kalk' ? `<div class="note info">${L(`Kalkwasser ${fx(r.kalk_gL, 1)} g/L μέσω ATO με εξάτμιση ${fx(r.evapL, 1)} L/μέρα: καλύπτει έως ${fx(A.kalkDay.alk, 2)} dKH και ${fx(A.kalkDay.ca, 1)} ppm Ca τη μέρα. Τα ml παραπάνω είναι μόνο το υπόλοιπο. Βάλε ~${fx(r.kalk_gL * 4, 0)} g Ca(OH)₂ σε 4 L RO/DI, ανακάτεψε, άφησε να κατακαθίσει και τράβα από τη μέση του δοχείου.`, `Kalkwasser ${fx(r.kalk_gL, 1)} g/L via ATO with ${fx(r.evapL, 1)} L/day evaporation covers up to ${fx(A.kalkDay.alk, 2)} dKH and ${fx(A.kalkDay.ca, 1)} ppm Ca per day. The ml shown are only the remainder. Put ~${fx(r.kalk_gL * 4, 0)} g Ca(OH)₂ in 4 L RO/DI, stir, let it settle and draw from the middle of the container.`)}</div>
      <div class="note bad">${L(`Ασφάλεια: αν κολλήσει το ATO και αδειάσει όλο το δοχείο kalk σε ${fx(t.volume, 0)} L, το pH μπορεί να ανέβει επικίνδυνα. Χρησιμοποίησε μικρό δοχείο ή αντλία με όριο χρόνου.`, `Safety: if the ATO sticks and empties the whole kalk container into ${fx(t.volume, 0)} L, pH can rise dangerously. Use a small reservoir or a pump with a time limit.`)}</div>` : '';
    plan = `<section class="panel" data-ic="pipette"><h2>${L('Πρόταση dosing', 'Suggested dosing')}</h2>${kalkCard}<div class="list">${sched}</div>
      <div class="row" style="margin-top:10px">${canApply ? `<button class="btn primary" data-act="apply-sched">${L('Ορισμός ως πάγιο ημερήσιο', 'Set as fixed daily dose')}</button>` : ''}<span class="small muted">${as ? L('Ισχύον πάγιο: ', 'Current fixed dose: ') + ['alk', 'ca', 'mg'].map(k => as[k] ? `${P[k].short} ${fx(as[k], 1)} ml` : '').filter(Boolean).join(' · ') : L('Δεν υπάρχει πάγιο dosing', 'No fixed dosing')}</span></div>
      ${as ? `<button class="btn sm ghost" data-act="stop-sched">${L('Διακοπή πάγιου dosing', 'Stop fixed dosing')}</button>` : ''}
      <p class="small muted">${L('Μοίρασε την ημερήσια ποσότητα σε όσες περισσότερες δόσεις μπορείς. Ca και Alk ποτέ στο ίδιο σημείο ταυτόχρονα — άφησε τουλάχιστον 30 λεπτά ή βάλε τα σε διαφορετικά σημεία ροής. Ξανακάνε τεστ Alk μετά από 3 μέρες και ο υπολογισμός διορθώνεται μόνος του.', 'Split the daily amount into as many doses as you can. Never dose Ca and Alk in the same spot at the same time — leave at least 30 minutes or use different flow spots. Retest Alk after 3 days and the calculation corrects itself.')}</p></section>`;
  }
  const s = r.sol, bott = r.bottleMl || 1000, sc = bott / 1000;
  const recipe = r.method === 'undecided' ? '' : `<section class="panel" data-ic="list"><h2>${L('Συνταγή διαλυμάτων', 'Solution recipe')} <small>${L(`για ${fx(bott, 0)} ml το καθένα`, `for ${fx(bott, 0)} ml each`)}</small></h2>
    <div class="fields wide" style="margin-bottom:12px">
      <label class="f">${L('Όγκος δοχείου', 'Container volume')}<span class="unit-in"><input type="number" step="100" data-act="tank-field" data-path="reef.bottleMl" id="bottleMl" value="${bott}"><em>ml</em></span></label>
      <label class="f">${L('Μορφή χλωριούχου ασβεστίου', 'Calcium chloride form')}<select data-act="tank-field" data-path="reef.sol.caForm" id="caForm"><option value="dihydrate" ${s.caForm !== 'anhydrous' ? 'selected' : ''}>${L('CaCl₂·2H₂O (διένυδρο)', 'CaCl₂·2H₂O (dihydrate)')}</option><option value="anhydrous" ${s.caForm === 'anhydrous' ? 'selected' : ''}>${L('CaCl₂ (άνυδρο)', 'CaCl₂ (anhydrous)')}</option></select></label>
      <label class="f">${L('Άλας αλκαλικότητας', 'Alkalinity salt')}<select data-act="tank-field" data-path="reef.sol.alkSalt" id="alkSalt"><option value="bicarb" ${s.alkSalt !== 'carbonate' ? 'selected' : ''}>${L('NaHCO₃ (μαγειρική σόδα)', 'NaHCO₃ (baking soda)')}</option><option value="carbonate" ${s.alkSalt === 'carbonate' ? 'selected' : ''}>${L('Na₂CO₃ (ψημένη σόδα)', 'Na₂CO₃ (baked soda / soda ash)')}</option></select></label>
    </div>
    <div class="grid2">
      ${keys.includes('ca') ? recipeBox('Ca', [[s.caForm === 'anhydrous' ? L('CaCl₂ άνυδρο', 'CaCl₂ anhydrous') : 'CaCl₂·2H₂O', s.ca_gL * sc, 'ca_gL', s.ca_gL, s.caForm === 'anhydrous' ? 'CaCl2' : 'CaCl2_2H2O']], bott, A.res.ca) : ''}
      ${keys.includes('alk') ? recipeBox('Alk', [[s.alkSalt === 'carbonate' ? 'Na₂CO₃' : 'NaHCO₃', s.alk_gL * sc, 'alk_gL', s.alk_gL, s.alkSalt === 'carbonate' ? 'Na2CO3' : 'NaHCO3']], bott, A.res.alk) : ''}
      ${keys.includes('mg') ? recipeBox('Mg', [['MgCl₂·6H₂O', s.mgcl_gL * sc, 'mgcl_gL', s.mgcl_gL, 'MgCl2_6H2O'], [L('MgSO₄·7H₂O (άλας Epsom)', 'MgSO₄·7H₂O (Epsom salt)'), s.mgso4_gL * sc, 'mgso4_gL', s.mgso4_gL, 'MgSO4_7H2O']], bott, A.res.mg) : ''}
    </div>
    <ul class="small" style="margin:12px 0 0;padding-left:18px;display:grid;gap:4px">
      <li>${L('Διάλυσε σε περίπου 80% του όγκου με RO/DI νερό και μετά συμπλήρωσε μέχρι τη γραμμή. Μόνο νερό RO/DI (TDS 0).', 'Dissolve in about 80% of the volume of RO/DI water, then top up to the line. RO/DI water only (TDS 0).')}</li>
      <li>${L('Το CaCl₂ ζεσταίνεται πολύ όταν διαλύεται, ειδικά το άνυδρο. Ρίχνε σιγά σιγά σε κρύο νερό.', 'CaCl₂ gets very hot as it dissolves, especially anhydrous. Add it slowly to cold water.')}</li>
      <li>${L('Η NaHCO₃ ρίχνει λίγο το pH. Αν θες να το ανεβάσεις, ψήσε μαγειρική σόδα στους 180 °C για 1 ώρα για να γίνει Na₂CO₃ και άλλαξε την επιλογή παραπάνω — η αναλογία αλλάζει, ο υπολογισμός προσαρμόζεται.', 'NaHCO₃ lowers pH slightly. To raise pH, bake baking soda at 180 °C for 1 hour to make Na₂CO₃ and change the option above — the ratio changes and the calculation adjusts.')}</li>
      <li>${L('Υλικά καθαρότητας τροφίμων ή αναλυτικά, χωρίς αντιπηκτικά (το CaCl₂ για αφύγρανση σπιτιού συχνά είναι ακάθαρτο).', 'Use food or analytical grade, no anti-caking agents (CaCl₂ sold as a home moisture absorber is often impure).')}</li>
      <li>${L('Με εβδομαδιαία αλλαγή νερού ~10% δεν χρειάζεται το τέταρτο συστατικό του Balling (άλας χωρίς NaCl): τα ιόντα ισορροπούν από τις αλλαγές.', 'With weekly ~10% water changes you don’t need the fourth Balling part (NaCl-free salt): the changes keep the ions balanced.')}</li>
    </ul></section>`;
  const sub = ['calc', 'plan', 'recipe'].includes(UI.doseSub) ? UI.doseSub : 'calc';
  const nav = subTabs([['calc', 'calc', L('Υπολογιστής', 'Calculator')], ['plan', 'chart', L('Πρόγραμμα', 'Plan')], ['recipe', 'list', L('Συνταγή', 'Recipe')]], sub);
  if (sub === 'calc') return nav + doseCalcPanel(t, A) + disclaimer();
  if (sub === 'recipe') return nav + (recipe || `<section class="panel empty">${L('Διάλεξε πρώτα μέθοδο στο «Πρόγραμμα».', 'Choose a method under “Plan” first.')}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn primary" data-act="dose-sub" data-k="plan">${L('Άνοιγμα Προγράμματος', 'Open Plan')}</button></div></section>`);
  return `${nav}${disclaimer()}<section class="panel" data-ic="flask"><h2>${L('Μέθοδος', 'Method')}</h2>
      <div class="seg" style="margin-bottom:10px">${methods.map(([k, n]) => `<button data-act="reef-method" data-k="${k}" aria-pressed="${r.method === k}">${n}</button>`).join('')}</div>
      <div class="note info">${advice}</div></section>
    <section class="panel" data-ic="chart"><h2>${L('Κατανάλωση', 'Consumption')} <small>${L('από τα τεστ των τελευταίων 21 ημερών', 'from tests in the last 21 days')}</small></h2>
      <div class="tbl-wrap"><table><thead><tr><th>${L('Παράμετρος', 'Parameter')}</th><th class="n">${L('Τώρα', 'Now')}</th><th class="n">${L('Στόχος', 'Target')}</th><th>${L('Κατανάλωση', 'Consumption')}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <details style="margin-top:10px"><summary class="small">${L('Ορισμός κατανάλωσης χειροκίνητα', 'Set consumption manually')}</summary><div class="fields" style="margin-top:8px">${['alk', 'ca', 'mg'].map(k => `<label class="f">${P[k].short}<span class="unit-in"><input type="number" step="${k === 'alk' ? 0.05 : 1}" data-act="manual-rate" data-k="${k}" id="mr_${k}" value="${r.manual?.[k] ?? ''}" placeholder="${L('αυτόματο', 'auto')}"><em>${P[k].unit}/${L('μ.', 'd')}</em></span></label>`).join('')}</div><p class="small muted">${L('Άδειο = υπολογισμός από τα τεστ.', 'Empty = calculated from tests.')}</p></details>
      <p class="small muted" style="margin-top:8px">${L(`Ο υπολογισμός αφαιρεί όσα πρόσθεσες με dosing και αλλαγές νερού (αλάτι: Alk ${fx(r.salt?.alk, 1)} dKH, Ca ${fx(r.salt?.ca, 0)}, Mg ${fx(r.salt?.mg, 0)} — αλλάζουν στις Ρυθμίσεις). Αν δεν έχεις τεστ Ca, εκτιμάται από την Alk με τη στοιχειομετρία του CaCO₃.`, `The calculation subtracts what you added by dosing and water changes (salt: Alk ${fx(r.salt?.alk, 1)} dKH, Ca ${fx(r.salt?.ca, 0)}, Mg ${fx(r.salt?.mg, 0)} — change these in Settings). Without Ca tests, it is estimated from Alk using CaCO₃ stoichiometry.`)}</p></section>
    ${plan}`;
}
/* ===== Dose calculator (reef) ===== */
const DC = { alk: { rise: 1.0, dec: 1, def: 0.5, lo: 0.1, hi: 2.5 }, ca: { rise: 20, dec: 0, def: 2.5, lo: 0.5, hi: 20 } };
function doseCalcPanel(t, A) {
  const p = UI.dcP === 'ca' ? 'ca' : 'alk', x = A.res[p], tg = t.targets[p], u = P[p].unit, c = DC[p];
  const est = x.rate != null && x.rate >= c.lo && x.rate <= c.hi;
  const rate = est ? +x.rate.toFixed(p === 'alk' ? 2 : 1) : c.def;
  const cur = x.latest ? x.latest.v : '';
  return `<section class="panel" data-ic="calc"><h2>${L('Υπολογιστής δόσης', 'Dose calculator')} <small>${L('πόσα ml τώρα, ως την επόμενη φορά', 'how many ml now, until next time')}</small></h2>
    <div class="seg" style="margin-bottom:10px">${[['alk', L('Αλκαλικότητα (KH)', 'Alkalinity (KH)')], ['ca', L('Ασβέστιο (Ca)', 'Calcium (Ca)')]].map(([k, n]) => `<button data-act="dc-p" data-k="${k}" aria-pressed="${p === k}">${n}</button>`).join('')}</div>
    <div class="fields">
      <label class="f">${L('Μέτρηση τώρα', 'Current reading')}<span class="unit-in"><input type="number" step="any" inputmode="decimal" id="dc_cur" data-calc="dose" value="${cur}"><em>${u}</em></span></label>
      <label class="f">${L('Στόχος', 'Target')}<span class="unit-in"><input type="number" step="any" inputmode="decimal" id="dc_tg" data-calc="dose" value="${tg.target}"><em>${u}</em></span></label>
      <label class="f">${L('Μέρες ως την επόμενη δόση', 'Days until next dose')}<span class="unit-in"><input type="number" step="0.5" min="0.5" inputmode="decimal" id="dc_days" data-calc="dose" value="1"><em>${L('μέρες', 'days')}</em></span></label>
      <label class="f">${L('Κατανάλωση', 'Consumption')}<span class="unit-in"><input type="number" step="any" inputmode="decimal" id="dc_rate" data-calc="dose" value="${rate}"><em>${u}/${L('μ.', 'd')}</em></span></label>
    </div>
    <div id="dc_out" style="margin-top:12px"></div>
    <p class="small muted" style="margin-top:10px">${x.latest ? L(`Η μέτρηση είναι η τελευταία της Καταγραφής (${fmtDT(x.latest.ts)}): γράψε τη σημερινή.`, `The reading is the latest from the Log (${fmtDT(x.latest.ts)}): enter today’s.`) : L('Γράψε τη σημερινή μέτρηση.', 'Enter today’s reading.')} ${est ? L('Η κατανάλωση βγαίνει από τα τεστ των τελευταίων 21 ημερών.', 'Consumption comes from tests in the last 21 days.') : L('Η κατανάλωση είναι εκτίμηση μέχρι να μαζευτούν τεστ.', 'Consumption is an estimate until enough tests are logged.')} ${L(`Στις «Μέρες» βάζεις πόσες μέρες θα λείψεις (1 αν θα έρθεις αύριο). Η δόση κρατάει την τιμή γύρω από τον στόχο ως την επόμενη φορά, χωρίς άνοδο πάνω από ${fx(c.rise, p === 'alk' ? 1 : 0)} ${u} μέσα στη μέρα και χωρίς να περάσει το ${fx(tg.max, c.dec)}.`, `In “Days”, enter how long until you dose again (1 if tomorrow). The dose keeps the value around the target until then, without rising more than ${fx(c.rise, p === 'alk' ? 1 : 0)} ${u} in a day and without passing ${fx(tg.max, c.dec)}.`)}</p></section>`;
}
function doseCalc() {
  const t = tank(), out = $('#dc_out'); if (!t || t.type !== 'reef' || !out) return;
  const p = UI.dcP === 'ca' ? 'ca' : 'alk', c = DC[p], tg = t.targets[p], V = t.volume, u = P[p].unit;
  const g = id => num(($('#' + id) || {}).value);
  const cur = g('dc_cur'), tgv = g('dc_tg'), days = g('dc_days'), rate = g('dc_rate');
  const per = p === 'alk' ? CHEM.alkPerMl(t.reef.sol) : CHEM.caPerMl(t.reef.sol);
  if (cur == null || tgv == null || !(days > 0) || rate == null || !(per > 0) || !(V > 0)) { out.innerHTML = `<p class="small muted">${L('Συμπλήρωσε μέτρηση, στόχο, μέρες και κατανάλωση.', 'Fill in reading, target, days and consumption.')}</p>`; return; }
  const want = tgv + rate * days / 2, capRise = cur + c.rise, capMax = tg.max;
  const after = Math.max(cur, Math.min(want, capRise, capMax));
  const ml = (after - cur) * V / per, next = after - rate * days;
  const mlR = ml < 10 ? Math.round(ml * 2) / 2 : Math.round(ml);
  const sol = p === 'alk' ? `${SOLNAME.alk} ${fx(t.reef.sol.alk_gL, 0)} g/L` : `${SOLNAME.ca} ${fx(t.reef.sol.ca_gL, 0)} g/L`;
  const info = [], warn = [];
  if (want <= cur) info.push(L('Είσαι ήδη εκεί που χρειάζεται για αυτό το διάστημα. Δεν χρειάζεται δόση.', 'You are already where you need to be for this period. No dose needed.'));
  else if (after < want - 1e-9) info.push(capRise <= capMax ? L(`Περιορίστηκε από το όριο +${fx(c.rise, p === 'alk' ? 1 : 0)} ${u} τη μέρα.`, `Capped by the +${fx(c.rise, p === 'alk' ? 1 : 0)} ${u} per day limit.`) : L(`Περιορίστηκε από το ανώτατο όριο ${fx(capMax, c.dec)} ${u}.`, `Capped by the upper limit of ${fx(capMax, c.dec)} ${u}.`));
  if (next < tg.min) warn.push(L(`Ως την επόμενη φορά θα πέσει γύρω στο ${fx(next, c.dec)}, κάτω από το ${fx(tg.min, c.dec)}. Μία δόση δεν φτάνει για τόσες μέρες: χρειάζονται πιο συχνές δόσεις ή doser.`, `By next time it will drop to about ${fx(next, c.dec)}, below ${fx(tg.min, c.dec)}. One dose isn’t enough for that many days: you need more frequent doses or a doser.`));
  if (p === 'alk' && mlR > 20) info.push(L('Μοίρασέ την σε 2 δόσεις με 10–15 λεπτά απόσταση, σε σημείο με ροή.', 'Split it into 2 doses 10–15 minutes apart, in a high-flow spot.'));
  if (mlR > 0) info.push(p === 'alk' ? L('Το διάλυμα Ca σε άλλο σημείο και τουλάχιστον 30 λεπτά μακριά από το διάλυμα Alk.', 'Dose the Ca solution in another spot and at least 30 minutes apart from the Alk solution.') : L('Το διάλυμα Alk σε άλλο σημείο και τουλάχιστον 30 λεπτά μακριά από το διάλυμα Ca.', 'Dose the Alk solution in another spot and at least 30 minutes apart from the Ca solution.'));
  out.innerHTML = `<div class="row" style="align-items:flex-end;gap:22px"><div><div class="small muted">${L('Βάλε τώρα', 'Dose now')} (${esc(sol)})</div><div class="big">${fx(mlR, mlR < 10 ? 1 : 0)} <span class="small muted">ml</span></div></div>
    <dl class="kv" style="margin:0"><dt>${L('Αμέσως μετά', 'Right after')}</dt><dd>${fx(after, c.dec)} ${u}</dd><dt>${L('Την επόμενη φορά', 'Next time')}</dt><dd>~${fx(next, c.dec)} ${u}</dd><dt>${L('1 ml ανεβάζει', '1 ml raises')}</dt><dd>${fx(per / V, p === 'alk' ? 3 : 2)} ${u}</dd></dl></div>
    ${warn.map(w => `<div class="note" style="margin-top:10px">${w}</div>`).join('')}
    ${info.map(n => `<p class="small muted" style="margin:8px 0 0">${n}</p>`).join('')}
    ${mlR > 0 ? `<button class="btn sm primary" data-act="dc-log" data-ml="${mlR}" style="margin-top:10px">${L('Καταγραφή δόσης', 'Log dose')} ${fx(mlR, mlR < 10 ? 1 : 0)} ml</button>` : ''}`;
}
function recipeBox(title, salts, bott, x) {
  const daily = (x.plan.maintMl || 0);
  const lasts = daily > 0.1 ? bott / daily : null;
  const warn = salts.map(([n, , , gL, key]) => gL / (CHEM.SOLUBILITY[key] || 1e9) > 0.9 ? `<div class="note">${L(`Το ${n} πλησιάζει το όριο διαλυτότητας (${fx(CHEM.SOLUBILITY[key], 0)} g/L στους 20 °C). Μείωσε τη συγκέντρωση.`, `${n} is close to its solubility limit (${fx(CHEM.SOLUBILITY[key], 0)} g/L at 20 °C). Lower the concentration.`)}</div>` : '').join('');
  return `<div class="recipe"><div class="eyebrow">${L('Διάλυμα', 'Solution')} ${title}</div>
    ${salts.map(([n, g, key, gL]) => `<div class="ing"><span>${n}</span><b>${fx(g, 1)} g</b></div><label class="f small">${L('Συγκέντρωση', 'Concentration')}<span class="unit-in"><input type="number" step="1" data-act="tank-field" data-path="reef.sol.${key}" id="sol_${key}" value="${gL}"><em>g/L</em></span></label>`).join('')}
    <div class="ing"><span>${L('RO/DI νερό έως', 'RO/DI water up to')}</span><b>${fx(bott, 0)} ml</b></div>
    <div class="small muted">${lasts ? L(`Κρατάει ~${fx(lasts, 0)} μέρες με ${fx(daily, 1)} ml/μέρα`, `Lasts ~${fx(lasts, 0)} days at ${fx(daily, 1)} ml/day`) : L('Η διάρκεια βγαίνει όταν υπολογιστεί η κατανάλωση', 'Duration appears once consumption is calculated')}</div>${warn}</div>`;
}

/* ===== Freshwater fertilizers ===== */
function freshDose(t) {
  if (t.planted === false) return `<section class="panel" data-ic="leaf"><h2>${L('Χωρίς φυτά', 'No plants')}</h2><p class="small">${L('Σε ενυδρείο χωρίς φυτά δεν χρειάζεται λίπανση: τα ψάρια δίνουν ήδη νιτρικά και φωσφορικά, και τα κρατάς χαμηλά με αλλαγές νερού.', 'A tank without plants needs no fertilizer: fish already supply nitrate and phosphate, and water changes keep them low.')}</p><p class="small muted">${L('Αν βάλεις φυτά, άλλαξε τον τύπο σε «Φυτεμένο» στις Ρυθμίσεις → Ενυδρείο.', 'If you add plants, change the type to “Planted” in Settings → Aquarium.')}</p></section>`;
  const f = t.fresh, V = t.volume;
  const meas = {}; const used = [];
  for (const k of ['no3', 'po4', 'k', 'fe']) { const l = latest(t, k); if (l && Date.now() - l.ts < 14 * DAY) { meas[k] = l.v; used.push(`${P[k].short} ${fx(l.v, P[k].dec)}`); } }
  const F = CHEM.fertPlan({ V, regime: f.regime, measured: meas, targets: t.targets, macroBottle: f.macroBottle, macroDose: f.macroDose, microBottle: f.microBottle, microDose: f.microDose });
  const R = F.regime;
  const sched = f.regime === 'lean' ? Array(7).fill('<span class="m">M</span>+<span class="u">μ</span>') : ['<span class="w">WC</span>', '<span class="m">Macro</span>', '<span class="u">Micro</span>', '<span class="m">Macro</span>', '<span class="u">Micro</span>', '<span class="m">Macro</span>', '<span class="u">Micro</span>'];
  const days = LANG === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];
  const order = [1, 2, 3, 4, 5, 6, 0];
  const co2l = latest(t, 'co2');
  const reduced = [];
  if (meas.no3 != null && F.week.no3 < R.week.no3 * 0.99) reduced.push(L(`NO₃ στα ${fx(meas.no3, 0)} ppm, άρα λιγότερο KNO₃${F.week.no3 === 0 ? ' (καθόλου)' : ''}`, `NO₃ at ${fx(meas.no3, 0)} ppm, so less KNO₃${F.week.no3 === 0 ? ' (none)' : ''}`));
  if (meas.po4 != null && F.week.po4 < R.week.po4 * 0.99) reduced.push(L(`PO₄ στα ${fx(meas.po4, 2)} ppm, άρα λιγότερο KH₂PO₄`, `PO₄ at ${fx(meas.po4, 2)} ppm, so less KH₂PO₄`));
  const saltName = { KNO3: L('KNO₃ (νιτρικό κάλιο)', 'KNO₃ (potassium nitrate)'), KH2PO4: L('KH₂PO₄ (μονοφωσφορικό κάλιο)', 'KH₂PO₄ (monopotassium phosphate)'), K2SO4: L('K₂SO₄ (θειικό κάλιο)', 'K₂SO₄ (potassium sulfate)') };
  const sub = ['plan', 'recipe', 'co2'].includes(UI.doseSub) ? UI.doseSub : 'plan';
  const parts = {};
  parts.plan = `<section class="panel" data-ic="leaf"><h2>${L('Λίπανση φυτών', 'Plant fertilizing')} <small>${L(`${fx(V, 0)} L καθαρός όγκος`, `${fx(V, 0)} L net volume`)}</small></h2>
    <div class="seg" style="margin-bottom:10px">${Object.keys(CHEM.REGIMES).map(k => `<button data-act="regime" data-k="${k}" aria-pressed="${f.regime === k}">${REGIME_LABEL[k]}</button>`).join('')}</div>
    <p class="small muted">${f.regime === 'EI' ? L('EI: πλούσια λίπανση 3 φορές την εβδομάδα macro, 3 micro, με μεγάλη αλλαγή νερού κάθε εβδομάδα. Ταιριάζει σε φως + CO₂.', 'EI: rich dosing, macro 3 times a week and micro 3 times, with a big weekly water change. Suits high light + CO₂.') : L('Lean: μικρές καθημερινές δόσεις, λιγότερο ρίσκο για άλγη, ταιριάζει σε μέτριο φως.', 'Lean: small daily doses, lower algae risk, suits medium light.')} ${L('Τα ψάρια παράγουν ήδη νιτρικά — η εφαρμογή μειώνει το KNO₃ όταν τα τεστ δείχνουν υψηλά NO₃.', 'Fish already produce nitrate — the app reduces KNO₃ when tests show high NO₃.')}</p>
    ${used.length ? `<div class="note info">${L('Χρησιμοποιούνται οι μετρήσεις:', 'Using tests:')} ${used.join(' · ')}${reduced.length ? '. ' + reduced.join('; ') + '.' : '.'}</div>` : `<div class="note info">${L('Χωρίς πρόσφατα τεστ NO₃/PO₄ η συνταγή είναι η τυπική. Κάνε ένα τεστ NO₃ για να προσαρμοστεί.', 'Without recent NO₃/PO₄ tests this is the standard recipe. Test NO₃ to adjust it.')}</div>`}
    <div class="tbl-wrap" style="margin-top:10px"><table><thead><tr><th>${L('Στοιχείο', 'Nutrient')}</th><th class="n">${L('ανά εβδομάδα', 'per week')}</th><th class="n">${L('ανά δόση', 'per dose')}</th></tr></thead><tbody>
      ${[['NO₃', F.week.no3, F.perDose.no3, 1], ['PO₄', F.week.po4, F.perDose.po4, 2], ['K', F.week.k, F.perDose.k, 1], ['Fe', F.week.fe, F.perDose.fe, 2]].map(([n, w, d, dc]) => `<tr><td>${n}</td><td class="n">${fx(w, dc)} ppm</td><td class="n">${fx(d, dc + 1)} ppm</td></tr>`).join('')}
    </tbody></table></div></section>`;
  parts.recipe = `<section class="panel" data-ic="list"><h2>${L('Συνταγή μπουκαλιών', 'Bottle recipe')}</h2>
    <div class="fields" style="margin-bottom:12px">
      <label class="f">${L('Macro μπουκάλι', 'Macro bottle')}<span class="unit-in"><input type="number" step="50" data-act="tank-field" data-path="fresh.macroBottle" id="fmb" value="${f.macroBottle}"><em>ml</em></span></label>
      <label class="f">${L('Macro δόση', 'Macro dose')}<span class="unit-in"><input type="number" step="1" data-act="tank-field" data-path="fresh.macroDose" id="fmd" value="${f.macroDose}"><em>ml</em></span></label>
      <label class="f">${L('Micro μπουκάλι', 'Micro bottle')}<span class="unit-in"><input type="number" step="50" data-act="tank-field" data-path="fresh.microBottle" id="fub" value="${f.microBottle}"><em>ml</em></span></label>
      <label class="f">${L('Micro δόση', 'Micro dose')}<span class="unit-in"><input type="number" step="1" data-act="tank-field" data-path="fresh.microDose" id="fud" value="${f.microDose}"><em>ml</em></span></label>
    </div>
    <div class="grid2">
      <div class="recipe"><div class="eyebrow">${L('Macro (μπουκάλι Α)', 'Macro (bottle A)')}</div>
        ${F.macro.map(x => `<div class="ing"><span>${saltName[x.salt]}</span><b>${fx(x.grams, 1)} g</b></div>`).join('')}
        <div class="ing"><span>${L('RO/αποσταγμένο νερό έως', 'RO/distilled water up to')}</span><b>${fx(f.macroBottle, 0)} ml</b></div>
        <div class="small muted">${L(`Κρατάει ~${fx(F.macroWeeks, 1)} εβδομάδες`, `Lasts ~${fx(F.macroWeeks, 1)} weeks`)}</div>
        ${F.macroDoseOk ? `<div class="note">${L(`Πολύ πυκνό για να διαλυθεί όλο. Αύξησε τη δόση σε ${F.macroDoseOk} ml ή μίκρυνε το μπουκάλι.`, `Too concentrated to fully dissolve. Raise the dose to ${F.macroDoseOk} ml or use a smaller bottle.`)}</div>` : ''}</div>
      <div class="recipe"><div class="eyebrow">${L('Micro (μπουκάλι Β)', 'Micro (bottle B)')}</div>
        <div class="ing"><span>CSM+B (Fe ~6,5%)</span><b>${fx(F.micro[0].grams, 1)} g</b></div>
        <div class="ing"><span>${L('Ασκορβικό ή κιτρικό οξύ (συντηρητικό)', 'Ascorbic or citric acid (preservative)')}</span><b>~${fx(f.microBottle / 500, 1)} g</b></div>
        <div class="ing"><span>${L('RO/αποσταγμένο νερό έως', 'RO/distilled water up to')}</span><b>${fx(f.microBottle, 0)} ml</b></div>
        <div class="small muted">${L(`Κρατάει ~${fx(F.microWeeks, 1)} εβδομάδες`, `Lasts ~${fx(F.microWeeks, 1)} weeks`)}${F.microWeeks > 6 ? L(' — καλύτερα μικρότερο μπουκάλι, τα ιχνοστοιχεία χαλάνε', ' — better a smaller bottle, traces degrade') : ''}</div>
        ${F.microDoseOk ? `<div class="note">${L(`Πολύ πυκνό. Αύξησε τη δόση σε ${F.microDoseOk} ml.`, `Too concentrated. Raise the dose to ${F.microDoseOk} ml.`)}</div>` : ''}</div>
    </div>
    <h2 class="h2" style="margin-top:16px">${L('Εβδομαδιαίο πρόγραμμα', 'Weekly schedule')}</h2>
    <div class="sched">${order.map(i => `<div><b>${days[i]}</b>${sched[i]}</div>`).join('')}</div>
    <ul class="small" style="margin:12px 0 0;padding-left:18px;display:grid;gap:4px">
      <li>${L('Macro και micro ποτέ στο ίδιο μπουκάλι: ο σίδηρος καθιζάνει με τα φωσφορικά.', 'Never put macro and micro in one bottle: iron precipitates with phosphate.')}</li>
      <li>${L('Το micro στο ψυγείο, σε σκούρο μπουκάλι. Ανακίνησε το macro πριν από κάθε δόση.', 'Keep micro in the fridge in a dark bottle. Shake macro before each dose.')}</li>
      <li>${L('Ρίξε τη δόση σε σημείο με καλή ροή, λίγο πριν ή αφού ανάψουν τα φώτα.', 'Dose into good flow, just before or after the lights come on.')}</li>
      <li>${L('Κάλιο από K₂SO₄ μόνο όσο λείπει μετά το KNO₃ και KH₂PO₄.', 'Potassium from K₂SO₄ only for what KNO₃ and KH₂PO₄ don’t cover.')}</li>
    </ul></section>`;
  parts.co2 = `<section class="panel" data-ic="bubbles"><h2>CO₂</h2>${co2l ? `<p><span class="big">${fx(co2l.v, 0)}</span> ppm <span class="small muted">${L('από την τελευταία μέτρηση KH/pH', 'from the latest KH/pH test')} (${ago(co2l.ts)})</span></p>` : `<p class="muted">${L('Δώσε KH και pH στην ίδια μέτρηση για εκτίμηση.', 'Enter KH and pH in the same test for an estimate.')}</p>`}
    <p class="small muted">${L('Ο τύπος CO₂ = 3 × KH × 10^(7 − pH) ισχύει μόνο όταν το KH προέρχεται από ανθρακικά. Φωσφορικά και τανίνες τον ξεγελάνε, οπότε επιβεβαίωσε με drop checker (πράσινο-κίτρινο). Στόχος 25–30 ppm, με προσοχή στα ψάρια — αν λαχανιάζουν στην επιφάνεια, μείωσε.', 'The formula CO₂ = 3 × KH × 10^(7 − pH) only holds when KH comes from carbonates. Phosphate and tannins skew it, so confirm with a drop checker (green-yellow). Target 25–30 ppm, watching the fish — if they gasp at the surface, reduce.')}</p></section>`;
  return subTabs([['plan', 'leaf', L('Λίπανση', 'Fertilizer')], ['recipe', 'list', L('Συνταγή', 'Recipe')], ['co2', 'bubbles', 'CO₂']], sub) + (sub === 'plan' ? disclaimer() : '') + parts[sub];
}

/* ===== Equipment view ===== */
const GEAR_IC = { lab: 'flask', r_water: 'droplet', r_tests: 'target', r_dose: 'pipette', r_sys: 'waves', r_maint: 'wrench', r_live: 'fish', f_water: 'droplet', f_tests: 'target', f_co2: 'bubbles', f_fert: 'leaf', f_plants: 'leaf', f_filter: 'wrench', f_fish: 'fish', safety: 'alert' };
const PRIO = { 1: ['bad', L('Απαραίτητο', 'Essential')], 2: ['warn', L('Συνιστάται', 'Recommended')], 3: ['none', L('Προαιρετικό', 'Optional')] };
function gearFor(t) { return GEAR.filter(g => g.types === 'both' || g.types === t.type); }
function gearMonthly(t) {
  const out = {};
  if (t.type === 'reef') {
    const r = t.reef, s = r.sol; if (r.method === 'undecided') return out;
    const A = reefAnalysis(t); const m = k => A.res[k].plan.maintMl;
    const g = (ml, gL) => ml == null ? null : ml * gL / 1000 * 30;
    out.ca = g(m('ca'), s.ca_gL); out.alk = g(m('alk'), s.alk_gL);
    if (r.method !== 'twopart') { out.mgcl = g(m('mg'), s.mgcl_gL); out.mgso4 = g(m('mg'), s.mgso4_gL); }
    if (r.method === 'kalk') out.kalk = r.evapL * r.kalk_gL * 30;
    for (const k in out) if (out[k] == null) out[k] = 'pending';
  } else {
    const meas = {}; for (const k of ['no3', 'po4', 'k', 'fe']) { const l = latest(t, k); if (l && Date.now() - l.ts < 14 * DAY) meas[k] = l.v; }
    const F = CHEM.fertPlan({ V: t.volume, regime: t.fresh.regime, measured: meas, targets: t.targets });
    for (const k of ['KNO3', 'KH2PO4', 'K2SO4', 'CSM']) out[k] = F.gramsWeek[k] * 30 / 7;
  }
  return out;
}
function gearStatus(t, id) { return (t.inv || {})[id] || null; }
VIEWS.gear = t => {
  const groups = gearFor(t), mon = gearMonthly(t), f = UI.gearFilter || 'all';
  let total = 0, have = 0, missEss = 0;
  groups.forEach(g => g.items.forEach(([id, , pr]) => { const st = gearStatus(t, id); if (st === 'skip') return; total++; if (st === 'have') have++; else if (pr === 1) missEss++; }));
  const show = (st, pr) => f === 'all' ? true : f === 'have' ? st === 'have' : (st === 'need' || (st == null && pr === 1));
  const body = groups.map(g => {
    const rows = g.items.filter(([id, , pr]) => show(gearStatus(t, id), pr)).map(([id, name, pr, why, calc]) => {
      const st = gearStatus(t, id); const [pc, pt] = PRIO[pr];
      let c = '';
      if (calc && mon[calc] != null) c = mon[calc] === 'pending' ? `<div class="calc muted">${L('Μηνιαία ποσότητα: βγαίνει μόλις υπολογιστεί η κατανάλωση', 'Monthly amount: appears once consumption is calculated')}</div>` : `<div class="calc">${L(`≈ ${fx(mon[calc], mon[calc] < 10 ? 1 : 0)} g τον μήνα με το τωρινό πλάνο`, `≈ ${fx(mon[calc], mon[calc] < 10 ? 1 : 0)} g per month with the current plan`)}</div>`;
      return `<div class="gear-item ${st === 'have' ? 'done' : ''} ${st === 'skip' ? 'skip' : ''}"><div><span class="t">${esc(name)}</span> <span class="pill ${pc}">${pt}</span></div>
        <div class="st3" role="group" aria-label="${L('Κατάσταση', 'Status')}">${[['have', L('Έχω', 'Have')], ['need', L('Χρειάζομαι', 'Need')], ['skip', L('Όχι', 'Skip')]].map(([k, n]) => `<button data-act="inv" data-id="${id}" data-s="${k}" aria-pressed="${st === k}">${n}</button>`).join('')}</div>
        ${why ? `<div class="why">${esc(why)}</div>` : ''}${c}</div>`;
    }).join('');
    if (!rows) return '';
    let gh = 0, gt = 0; g.items.forEach(([id]) => { const st = gearStatus(t, id); if (st === 'skip') return; gt++; if (st === 'have') gh++; });
    const id = 'g-' + g.k, open = f !== 'all' || OPEN.has(id);
    return `<details class="panel acc" data-acc="${id}"${open ? ' open' : ''}><summary><span class="acc-ic">${ic(GEAR_IC[g.k] || 'box')}</span><span class="acc-t"><b>${esc(g.g)}</b><small>${L(`έχεις ${gh} από ${gt}`, `${gh} of ${gt}`)}${g.types === 'both' ? ' · ' + L('κοινό για όλα τα ενυδρεία', 'shared by all tanks') : ''}</small></span>${ic('chevron', 'ic chev')}</summary><div class="acc-body">${rows}</div></details>`;
  }).join('');
  return `<section class="panel" data-ic="box"><h2>${L('Εξοπλισμός & υλικά', 'Equipment & supplies')} <small>${esc(t.name)}</small></h2>
    <div class="row" style="justify-content:space-between;margin-bottom:8px"><span>${L(`<b class="num">${have}</b> από <b class="num">${total}</b> τα έχεις`, `You have <b class="num">${have}</b> of <b class="num">${total}</b>`)}</span>${missEss ? `<span class="pill bad">${L(`${missEss} απαραίτητα λείπουν`, `${missEss} essentials missing`)}</span>` : `<span class="pill ok">${L('Όλα τα απαραίτητα υπάρχουν', 'All essentials covered')}</span>`}</div>
    <div class="meter" aria-hidden="true"><i style="width:${total ? 100 * have / total : 0}%"></i></div>
    <div class="row" style="margin-top:12px;justify-content:space-between">
      <div class="seg">${[['all', L('Όλα', 'All')], ['need', L('Λείπουν', 'Missing')], ['have', L('Έχω', 'Have')]].map(([k, n]) => `<button data-act="gear-filter" data-k="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}</div>
      <button class="btn" data-act="shop-list">${ic('cart')} ${L('Λίστα αγορών', 'Shopping list')}</button></div>
    <div id="shopBox"></div>
    <p class="small muted" style="margin-top:10px">${L('Τα «κοινά» τα σημειώνεις σε κάθε ενυδρείο χωριστά. Στα «Λείπουν» εμφανίζονται όσα σημείωσες «Χρειάζομαι» και τα απαραίτητα που δεν έχεις σημειώσει ακόμα.', '“Shared” items are marked per tank. “Missing” shows what you marked “Need” plus essentials you haven’t marked yet.')}</p></section>
  <div class="acc-list">${body}</div>${body ? '' : `<section class="panel empty">${L('Τίποτα σε αυτό το φίλτρο.', 'Nothing in this filter.')}</section>`}`;
};
function shopText(t) {
  const lines = [`${L('Λίστα αγορών', 'Shopping list')} — ${t.name}`];
  const mon = gearMonthly(t);
  gearFor(t).forEach(g => {
    const it = g.items.filter(([id, , pr]) => { const st = gearStatus(t, id); return st === 'need' || (st == null && pr === 1); });
    if (!it.length) return; lines.push('', g.g.toUpperCase());
    it.forEach(([, name, pr, , calc]) => lines.push(`• ${name}${pr === 1 ? L(' (απαραίτητο)', ' (essential)') : ''}${calc && typeof mon[calc] === 'number' ? L(` — ~${fx(mon[calc] * 3, 0)} g για 3 μήνες`, ` — ~${fx(mon[calc] * 3, 0)} g for 3 months`) : ''}`));
  });
  return lines.length > 1 ? lines.join('\n') : L('Δεν λείπει τίποτα.', 'Nothing missing.');
}

/* ===== Tools ===== */
VIEWS.tools = t => {
  const V = t ? t.volume : 100;
  return `<div class="acc-list">
  <section class="panel" data-acc="t-conv"><h2>${L('Μετατροπές', 'Conversions')}</h2>
    <div class="fields"><label class="f">dKH<input type="number" step="0.1" id="cv_dkh" data-calc="cv" value="8"></label><label class="f">meq/L<input type="number" step="0.01" id="cv_meq" data-calc="cv"></label><label class="f">ppm CaCO₃<input type="number" step="1" id="cv_ppm" data-calc="cv"></label></div>
    <div class="fields" style="margin-top:10px"><label class="f">${L('Ειδικό βάρος (SG)', 'Specific gravity (SG)')}<input type="number" step="0.001" id="cv_sg" data-calc="sal" value="1.026"></label><label class="f">${L('Αλατότητα ppt', 'Salinity ppt')}<input type="number" step="0.1" id="cv_ppt" data-calc="sal"></label></div>
    <p class="small muted">${L('SG αναφέρεται σε 25 °C. 1 °dGH = 17,85 ppm CaCO₃ = 7,15 ppm Ca.', 'SG referenced to 25 °C. 1 °dGH = 17.85 ppm CaCO₃ = 7.15 ppm Ca.')}</p></section>
  <section class="panel" data-acc="t-wc"><h2>${L('Αλλαγή νερού', 'Water change')}</h2>
    <div class="fields"><label class="f">${L('Όγκος ενυδρείου', 'Tank volume')}<span class="unit-in"><input type="number" id="wc_v" data-calc="wc" value="${V}"><em>L</em></span></label><label class="f">${L('Αλλαγή', 'Change')}<span class="unit-in"><input type="number" id="wc_l" data-calc="wc" value="${Math.round(V * (t?.type === 'fresh' ? 0.35 : 0.1))}"><em>L</em></span></label>
    <label class="f">${L('Τιμή τώρα', 'Value now')}<input type="number" step="any" id="wc_cur" data-calc="wc" value="${t?.type === 'fresh' ? 30 : 15}"></label><label class="f">${L('Τιμή νέου νερού', 'New water value')}<input type="number" step="any" id="wc_new" data-calc="wc" value="0"></label></div>
    <p id="wc_out" class="big" style="font-size:20px;margin:10px 0 4px"></p><p class="small muted">${L('Για οποιαδήποτε παράμετρο (π.χ. νιτρικά). Το αποτέλεσμα είναι μετά την ανάμειξη.', 'For any parameter (e.g. nitrate). The result is after mixing.')}</p>
    ${t?.type === 'fresh' ? '' : `<div class="fields" style="margin-top:10px"><label class="f">${L('Νερό για ανάμειξη', 'Water to mix')}<span class="unit-in"><input type="number" id="salt_l" data-calc="wc" value="${Math.round(V * 0.1)}"><em>L</em></span></label><label class="f">${L('Στόχος', 'Target')}<span class="unit-in"><input type="number" step="0.1" id="salt_ppt" data-calc="wc" value="35"><em>ppt</em></span></label><label class="f">${L('Αλάτι για 35 ppt', 'Salt for 35 ppt')}<span class="unit-in"><input type="number" step="0.5" id="salt_gl" data-calc="wc" value="${t?.reef?.saltGL || 37}"><em>g/L</em></span></label></div>
    <p id="salt_out" class="small" style="margin-top:8px"></p>`}</section>
  <section class="panel" data-acc="t-co2"><h2>${L('CO₂ από KH και pH', 'CO₂ from KH and pH')}</h2>
    <div class="fields"><label class="f">KH<span class="unit-in"><input type="number" step="0.5" id="co_kh" data-calc="co2" value="5"><em>dKH</em></span></label><label class="f">pH<input type="number" step="0.05" id="co_ph" data-calc="co2" value="6.8"></label></div>
    <p id="co_out" class="big" style="margin:10px 0 0"></p></section>
  <section class="panel" data-acc="t-vol"><h2>${L('Όγκος ενυδρείου', 'Tank volume')}</h2>
    <div class="fields"><label class="f">${L('Μήκος', 'Length')}<span class="unit-in"><input type="number" id="vo_l" data-calc="vol" value="${t?.dims?.l || 90}"><em>cm</em></span></label><label class="f">${L('Πλάτος', 'Width')}<span class="unit-in"><input type="number" id="vo_w" data-calc="vol" value="${t?.dims?.w || 30}"><em>cm</em></span></label><label class="f">${L('Ύψος νερού', 'Water height')}<span class="unit-in"><input type="number" id="vo_h" data-calc="vol" value="${t?.dims?.h ? t.dims.h - 2 : 28}"><em>cm</em></span></label><label class="f">${L('Γυαλί', 'Glass')}<span class="unit-in"><input type="number" step="0.1" id="vo_g" data-calc="vol" value="0.6"><em>cm</em></span></label><label class="f">${L('Βράχια/άμμος/φίλτρο', 'Rock/sand/filter')}<span class="unit-in"><input type="number" id="vo_d" data-calc="vol" value="15"><em>%</em></span></label></div>
    <p id="vo_out" style="margin:10px 0 0"></p></section>
  <section class="panel" data-acc="t-fix"><h2>${L('Γρήγορη διόρθωση', 'Quick correction')}</h2>
    <div class="fields"><label class="f">${L('Παράμετρος', 'Parameter')}<select id="fx_p" data-calc="fix"><option value="alk">Alk (dKH)</option><option value="ca">Ca (ppm)</option><option value="mg">Mg (ppm)</option></select></label><label class="f">${L('Από', 'From')}<input type="number" step="any" id="fx_a" data-calc="fix" value="7.2"></label><label class="f">${L('Σε', 'To')}<input type="number" step="any" id="fx_b" data-calc="fix" value="8"></label><label class="f">${L('Όγκος', 'Volume')}<span class="unit-in"><input type="number" id="fx_v" data-calc="fix" value="${V}"><em>L</em></span></label></div>
    <div id="fx_out" style="margin-top:10px"></div></section>
  <section class="panel" data-acc="t-guide"><h2>${L('Οδηγός τεστ', 'Test guide')}</h2>
    <p class="small"><b>${L('Reef — τι να αγοράσεις πρώτα:', 'Reef — what to buy first:')}</b> ${L('τεστ αλκαλικότητας ακριβείας (Salifert, Red Sea Pro ή Hanna Checker HI772) — είναι το σημαντικότερο. Μετά Ca και Mg (Salifert/Red Sea), NO₃ (Salifert) και PO₄ χαμηλής κλίμακας (Hanna HI736 ή HI774 ULR). Διαθλασίμετρο με υγρό βαθμονόμησης 35 ppt, όχι μόνο νερό RO.', 'a precision alkalinity test (Salifert, Red Sea Pro or Hanna Checker HI772) — the most important one. Then Ca and Mg (Salifert/Red Sea), NO₃ (Salifert) and low-range PO₄ (Hanna HI736 or HI774 ULR). A refractometer with 35 ppt calibration fluid, not just RO water.')}</p>
    <p class="small"><b>API/JBL/Sera:</b> ${L('αρκετά για γλυκό νερό (NO₃, KH, GH, pH, NH₃, NO₂). Για reef τα απλά χρωματικά κιτ PO₄ και NO₃ δεν διαβάζουν σωστά τις πολύ χαμηλές τιμές, και η Alk με σταγόνες ±1 dKH είναι χοντρή για dosing.', 'fine for freshwater (NO₃, KH, GH, pH, NH₃, NO₂). For reef, simple colour kits for PO₄ and NO₃ can’t read very low values, and a ±1 dKH drop test for Alk is too coarse for dosing.')}</p>
    <p class="small"><b>${L('Συχνότητα:', 'Frequency:')}</b> ${L('στο ξεκίνημα (κύκλος αζώτου) NH₃/NO₂ κάθε 2–3 μέρες. Σε σταθερό reef: Alk 2×/εβδ., Ca/Mg 1×/εβδ., NO₃/PO₄ 1×/εβδ. Στο γλυκό: NO₃ 1×/εβδ. πριν την αλλαγή νερού.', 'at start-up (nitrogen cycle) NH₃/NO₂ every 2–3 days. Stable reef: Alk 2×/week, Ca/Mg 1×/week, NO₃/PO₄ 1×/week. Freshwater: NO₃ 1×/week before the water change.')}</p>
    <p class="small"><b>${L('Σωστή μέτρηση:', 'Testing well:')}</b> ${L('ίδια ώρα κάθε φορά (π.χ. πριν ανάψουν τα φώτα), όχι αμέσως μετά από dosing, μετά από ξέπλυμα των φιαλιδίων με νερό ενυδρείου.', 'same time each day (e.g. before lights on), not right after dosing, and rinse the vials with tank water first.')}</p></section>
  </div>`;
};
function calcTools() {
  const g = id => num(($('#' + id) || {}).value);
  const set = (id, v) => { const e = $('#' + id); if (e && document.activeElement !== e) e.value = v; };
  return {
    cv(src) { let d = g('cv_dkh'); if (src === 'cv_meq') d = g('cv_meq') / CHEM.MEQ_PER_DKH; if (src === 'cv_ppm') d = g('cv_ppm') / 17.848; if (d == null) return; if (src !== 'cv_dkh') set('cv_dkh', +d.toFixed(2)); set('cv_meq', +CHEM.dkhToMeq(d).toFixed(2)); set('cv_ppm', +CHEM.dkhToPpm(d).toFixed(0)); },
    sal(src) { if (src === 'cv_ppt') { const p = g('cv_ppt'); if (p != null) set('cv_sg', +CHEM.pptToSg(p).toFixed(4)); } else { const s = g('cv_sg'); if (s != null) set('cv_ppt', +CHEM.sgToPpt(s).toFixed(1)); } },
    wc() {
      const v = g('wc_v'), l = g('wc_l'), c = g('wc_cur'), n = g('wc_new'); if (v && l != null && c != null && n != null) $('#wc_out').textContent = `→ ${fx(CHEM.wcResult(c, n, Math.min(1, l / v)), 2)} (${fx(100 * l / v, 0)}% ${L('αλλαγή', 'change')})`;
      const Lw = g('salt_l'), ppt = g('salt_ppt'), gl = g('salt_gl'); if (Lw && ppt && gl) $('#salt_out').innerHTML = L(`Περίπου <b class="num">${fx(Lw * gl * ppt / 35 / 1000, 2)} kg</b> αλάτι για ${fx(Lw, 0)} L RO/DI. Ρίξε το 90%, άφησε 1–2 ώρες με κυκλοφορία και θερμοστάτη, μέτρα και συμπλήρωσε.`, `About <b class="num">${fx(Lw * gl * ppt / 35 / 1000, 2)} kg</b> of salt for ${fx(Lw, 0)} L RO/DI. Add 90%, run with a pump and heater for 1–2 hours, measure, then top up.`);
    },
    co2() { const k = g('co_kh'), p = g('co_ph'); if (k != null && p != null) { const c = CHEM.co2(k, p); $('#co_out').innerHTML = `${fx(c, 0)} <span class="small muted">ppm ${c < 15 ? L('· χαμηλό για φυτά', '· low for plants') : c > 40 ? L('· επικίνδυνα υψηλό για ψάρια', '· dangerously high for fish') : c > 32 ? L('· ψηλά, πρόσεξε τα ψάρια', '· high, watch the fish') : L('· καλό εύρος', '· good range')}</span>`; } },
    vol() { const l = g('vo_l'), w = g('vo_w'), h = g('vo_h'), gl = g('vo_g') || 0, d = g('vo_d') || 0; if (l && w && h) { const gross = (l - 2 * gl) * (w - 2 * gl) * h / 1000; $('#vo_out').innerHTML = L(`Εσωτερικός όγκος νερού <b class="num">${fx(gross, 1)} L</b>, καθαρός ~<b class="num">${fx(gross * (1 - d / 100), 0)} L</b>. Βάλε τον καθαρό στις Ρυθμίσεις — με αυτόν γίνονται όλοι οι υπολογισμοί dosing.`, `Inner water volume <b class="num">${fx(gross, 1)} L</b>, net ~<b class="num">${fx(gross * (1 - d / 100), 0)} L</b>. Enter the net volume in Settings — all dosing is calculated from it.`); } },
    dose() { doseCalc(); },
    fix() {
      const p = $('#fx_p').value, a = g('fx_a'), b = g('fx_b'), V = g('fx_v'); if (a == null || b == null || !V) return; const d = b - a;
      if (d <= 0) { $('#fx_out').innerHTML = `<p class="small muted">${L('Ο στόχος πρέπει να είναι πάνω από την τωρινή τιμή.', 'The target must be above the current value.')}</p>`; return; }
      const sol = (tank() && tank().reef?.sol) || { ca_gL: 71, alk_gL: 84, alkSalt: 'bicarb', mgcl_gL: 120, mgso4_gL: 30 };
      const per = p === 'alk' ? CHEM.alkPerMl(sol) : p === 'ca' ? CHEM.caPerMl(sol) : CHEM.mgPerMl(sol);
      const ml = d * V / per, days = Math.max(1, Math.ceil(d / MAXSTEP[p]));
      let dry = '';
      if (p === 'alk') dry = `${fx(d * V * CHEM.MEQ_PER_DKH * CHEM.MW.NaHCO3 / 1000, 2)} g NaHCO₃`;
      if (p === 'ca') dry = `${fx(d * V * CHEM.MW.CaCl2_2H2O / CHEM.MW.Ca / 1000, 2)} g CaCl₂·2H₂O`;
      if (p === 'mg') dry = `${fx(d * V * CHEM.MW.MgCl2_6H2O / CHEM.MW.Mg / 1000 * 0.85, 2)} g MgCl₂·6H₂O + ${fx(d * V * CHEM.MW.MgSO4_7H2O / CHEM.MW.Mg / 1000 * 0.15, 2)} g MgSO₄·7H₂O`;
      $('#fx_out').innerHTML = `<div class="kv"><dt>${L('Από το διάλυμά σου', 'From your solution')}</dt><dd>${fx(ml, 1)} ml</dd><dt>${L('Ή σε σκόνη', 'Or as powder')}</dt><dd>${dry}</dd><dt>${L('Μοίρασε σε', 'Spread over')}</dt><dd>${days} ${daysWord(days)} (≤ ${MAXSTEP[p]} ${P[p].unit}/${L('μέρα', 'day')})</dd></div><p class="small muted">${L('Η σκόνη διαλύεται πρώτα σε λίγο νερό RO/DI και ρίχνεται αργά σε σημείο με ροή.', 'Dissolve the powder in a little RO/DI water first and add it slowly into flow.')}</p>`;
    }
  };
}
function runCalcs(src) { const C = calcTools(); const which = src ? [($('#' + src) || {}).dataset?.calc] : ['cv', 'sal', 'wc', 'co2', 'vol', 'fix']; which.forEach(w => w && C[w] && C[w](src)); }

/* ===== Settings ===== */
VIEWS.settings = t => {
  if (!t) return emptyState() + appPanel() + exportPanel() + aboutPanel();
  const cfg = paramsOf(t).filter(k => t.targets[k]);
  return `<section class="panel" data-acc="s-tank"><h2>${L('Ενυδρείο', 'Aquarium')}</h2>
    <div class="fields wide"><label class="f">${L('Όνομα', 'Name')}<input id="s_name" data-act="tank-field" data-path="name" value="${esc(t.name)}"></label>
    <label class="f">${L('Καθαρός όγκος νερού', 'Net water volume')}<span class="unit-in"><input type="number" id="s_vol" data-act="tank-field" data-path="volume" value="${t.volume}"><em>L</em></span></label>
    <label class="f">${L('Διαστάσεις Μ×Π×Υ (cm)', 'Dimensions L×W×H (cm)')}<span class="row" style="gap:6px;flex-wrap:nowrap"><input type="number" id="s_dl" data-act="tank-field" data-path="dims.l" value="${t.dims?.l ?? ''}" placeholder="${L('Μ', 'L')}"><input type="number" id="s_dw" data-act="tank-field" data-path="dims.w" value="${t.dims?.w ?? ''}" placeholder="${L('Π', 'W')}"><input type="number" id="s_dh" data-act="tank-field" data-path="dims.h" value="${t.dims?.h ?? ''}" placeholder="${L('Υ', 'H')}"></span></label></div>
    ${t.type === 'fresh' ? `<div style="margin-top:12px"><div class="small muted" style="font-weight:600;margin-bottom:6px">${L('Τύπος', 'Type')}</div><div class="new-tank">${[[true, 'plant', L('Φυτεμένο', 'Planted')], [false, 'cichlid', L('Χωρίς φυτά', 'No plants')]].map(([v, a, n]) => `<button data-act="planted" data-v="${v}" aria-pressed="${(t.planted !== false) === v}">${avatar(a)}<span>${n}</span></button>`).join('')}</div></div>` : ''}
    <label class="f" style="margin-top:10px">${L('Πληθυσμός', 'Livestock')}<textarea id="s_live" data-act="tank-field" data-path="livestock">${esc(t.livestock)}</textarea></label>
    <label class="f" style="margin-top:10px">${L('Εξοπλισμός & σημειώσεις', 'Equipment & notes')}<textarea id="s_notes" data-act="tank-field" data-path="notes">${esc(t.notes)}</textarea></label></section>
  ${t.type === 'reef' ? `<section class="panel" data-acc="s-salt"><h2>${L('Αλάτι & εξάτμιση', 'Salt & evaporation')}</h2>
    <label class="f" style="margin-bottom:10px">${L('Μάρκα αλατιού', 'Salt brand')}<select data-act="salt-brand" id="s_brand"><option value="">${L('— διάλεξε για να γεμίσουν οι τιμές —', '— choose to fill in the values —')}</option>${SALTS.map(x => `<option value="${x[0]}" ${(t.setup || {}).saltId === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}<option value="custom" ${(t.setup || {}).saltId === 'custom' ? 'selected' : ''}>${L('Άλλο / δικές μου τιμές', 'Other / my own values')}</option></select></label>
    <div class="fields">
    <label class="f">${L('Alk νέου νερού', 'New water Alk')}<span class="unit-in"><input type="number" step="0.1" id="s_sa" data-act="tank-field" data-path="reef.salt.alk" value="${t.reef.salt.alk}"><em>dKH</em></span></label>
    <label class="f">${L('Ca νέου νερού', 'New water Ca')}<span class="unit-in"><input type="number" id="s_sc" data-act="tank-field" data-path="reef.salt.ca" value="${t.reef.salt.ca}"><em>ppm</em></span></label>
    <label class="f">${L('Mg νέου νερού', 'New water Mg')}<span class="unit-in"><input type="number" id="s_sm" data-act="tank-field" data-path="reef.salt.mg" value="${t.reef.salt.mg}"><em>ppm</em></span></label>
    <label class="f">${L('Αλάτι για 35 ppt', 'Salt for 35 ppt')}<span class="unit-in"><input type="number" step="0.5" id="s_sg" data-act="tank-field" data-path="reef.saltGL" value="${t.reef.saltGL}"><em>g/L</em></span></label>
    <label class="f">${L('Εξάτμιση', 'Evaporation')}<span class="unit-in"><input type="number" step="0.1" id="s_ev" data-act="tank-field" data-path="reef.evapL" value="${t.reef.evapL}"><em>L/${L('μέρα', 'day')}</em></span></label></div>
    <p class="small muted">${L('Τις τιμές του αλατιού τις γράφει η συσκευασία (ή μέτρησέ τες σε φρέσκο μείγμα). Την εξάτμιση τη βλέπεις από το δοχείο του ATO.', 'Salt values are on the bag (or test a fresh mix). Read evaporation from the ATO reservoir.')}</p></section>` : `<section class="panel" data-acc="s-wc"><h2>${L('Αλλαγές νερού', 'Water changes')}</h2><div class="fields"><label class="f">${L('Συνήθης αλλαγή', 'Usual change')}<span class="unit-in"><input type="number" id="s_wcp" data-act="tank-field" data-path="fresh.wcPct" value="${t.fresh.wcPct}"><em>%</em></span></label></div></section>`}
  <section class="panel" data-acc="s-targets"><h2>${L('Στόχοι παραμέτρων', 'Parameter targets')}</h2><div class="tbl-wrap"><table><thead><tr><th>${L('Παράμετρος', 'Parameter')}</th><th class="n">${L('Ελάχ.', 'Min')}</th><th class="n">${L('Στόχος', 'Target')}</th><th class="n">${L('Μέγ.', 'Max')}</th></tr></thead><tbody>
    ${cfg.map(k => `<tr><td>${P[k].short} <span class="muted small">${P[k].unit}</span></td>${['min', 'target', 'max'].map(f => `<td class="n" style="min-width:72px"><input type="number" step="any" id="tg_${k}_${f}" data-act="tank-field" data-path="targets.${k}.${f}" value="${t.targets[k][f]}"></td>`).join('')}</tr>`).join('')}
  </tbody></table></div><button class="btn sm ghost" data-act="reset-targets" style="margin-top:8px">${L('Επαναφορά προεπιλογών', 'Reset to defaults')}</button></section>
  <section class="panel" data-acc="s-tasks"><h2>${L('Εργασίες συντήρησης', 'Maintenance tasks')}</h2><div class="list">
    ${(t.tasks || []).map((k, i) => `<div class="li"><input id="tk_n_${i}" data-act="tank-field" data-path="tasks.${i}.name" value="${esc(tn(k.name))}" style="flex:1"><span class="unit-in" style="width:110px;flex:none"><input type="number" id="tk_e_${i}" data-act="tank-field" data-path="tasks.${i}.every" value="${k.every}"><em>${L('μέρες', 'days')}</em></span><button class="btn sm ghost" data-act="del-task" data-i="${i}" aria-label="${L('Αφαίρεση', 'Remove')}">✕</button></div>`).join('')}
  </div><button class="btn sm" data-act="add-task" style="margin-top:8px">${L('+ Εργασία', '+ Task')}</button></section>
  ${appPanel()}
  ${exportPanel()}
  <section class="panel" data-acc="s-del"><h2>${L('Διαγραφή ενυδρείου', 'Delete aquarium')}</h2>${UI.confirm === 'tank' ? `<p>${L(`Θα σβηστεί το «${esc(t.name)}» μαζί με ${logsOf(t.id).length} καταγραφές. Δεν αναιρείται.`, `“${esc(t.name)}” will be deleted with ${logsOf(t.id).length} entries. This can’t be undone.`)}</p><div class="row"><button class="btn danger" data-act="del-tank">${L('Οριστική διαγραφή', 'Delete permanently')}</button><button class="btn ghost" data-act="cancel">${L('Άκυρο', 'Cancel')}</button></div>` : `<button class="btn danger" data-act="ask-del-tank">${L('Διαγραφή ενυδρείου', 'Delete aquarium')}</button>`}</section>
  ${aboutPanel()}`;
};
function appPanel() {
  const th = (() => { try { return localStorage.getItem('hydrolog_theme') || 'auto'; } catch (e) { return 'auto'; } })();
  return `<section class="panel" data-acc="s-app"><h2>${L('Εφαρμογή', 'App')}</h2>
    <div class="row" style="gap:16px;align-items:flex-start">
      <div><div class="small muted" style="margin-bottom:4px">${L('Γλώσσα', 'Language')}</div><div class="seg">${[['el', 'Ελληνικά'], ['en', 'English']].map(([k, n]) => `<button data-act="lang" data-k="${k}" aria-pressed="${LANG === k}">${n}</button>`).join('')}</div></div>
      <div><div class="small muted" style="margin-bottom:4px">${L('Εμφάνιση', 'Appearance')}</div><div class="seg">${[['auto', L('Αυτόματα', 'Auto')], ['light', L('Φωτεινό', 'Light')], ['dark', L('Σκοτεινό', 'Dark')]].map(([k, n]) => `<button data-act="theme" data-k="${k}" aria-pressed="${th === k}">${n}</button>`).join('')}</div></div>
    </div></section>`;
}
function exportPanel() {
  const n = Object.keys(S.tanks).length, m = Object.keys(S.logs).length;
  return `<section class="panel" data-acc="s-backup"><h2>${L('Αντίγραφο ασφαλείας', 'Backup')}</h2>
  <p class="small muted">${L(`Τα δεδομένα (${n} ενυδρεία, ${m} καταγραφές) αποθηκεύονται μόνο σε αυτή τη συσκευή, δεν στέλνονται πουθενά.`, `Your data (${n} tanks, ${m} entries) is stored only on this device and never sent anywhere.`)} ${S.persisted === false ? L('Ο browser μπορεί να τα σβήσει αν γεμίσει ο χώρος, οπότε κράτα αντίγραφο συχνά.', 'The browser may clear it if storage runs low, so back up often.') : L('Κράτα πάντως αντίγραφο κάθε λίγες εβδομάδες.', 'Still, keep a backup every few weeks.')}</p>
  <div class="row"><button class="btn primary" data-act="export-file">${ic('download')} ${L('Αποθήκευση αρχείου', 'Save backup file')}</button><button class="btn" data-act="export">${L('Αντιγραφή JSON', 'Copy JSON')}</button><button class="btn" data-act="pick-import">${ic('upload')} ${L('Εισαγωγή από αρχείο', 'Import from file')}</button><button class="btn" data-act="show-import">${L('Επικόλληση JSON', 'Paste JSON')}</button></div>
  <input type="file" id="importFile" accept=".json,application/json,text/plain" hidden>
  <div id="ioBox"></div>
  <p class="small muted" style="margin-top:8px">${L('Από την παλιά έκδοση στο claude.ai: Ρυθμίσεις → Αντίγραφο ασφαλείας → «Αντιγραφή JSON», και εδώ «Επικόλληση JSON».', 'From the old claude.ai version: Settings → Backup → “Copy JSON”, then “Paste JSON” here.')}</p></section>`;
}
function aboutPanel() {
  return `<section class="panel" data-acc="s-about"><h2>${L('Σχετικά', 'About')}</h2><p class="small muted">${APP_NAME} ${APP_VERSION}. ${L('Δουλεύει και χωρίς σύνδεση στο internet μετά το πρώτο άνοιγμα.', 'Works offline after the first visit.')} </p><div class="note ai" style="margin-top:8px"><span><b>${L('Σημείωση για το περιεχόμενο', 'About the content')}</b><br>${AI_LONG()}</span></div></section>`;
}

/* ===== Install (PWA) ===== */
let deferredPrompt = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; if (UI.view === 'dash' || !tank()) render(); });
window.addEventListener('appinstalled', () => { deferredPrompt = null; toast(L('Εγκαταστάθηκε', 'Installed')); render(); });
function installPanel(force) {
  if (isStandalone()) return '';
  try { if (!force && localStorage.getItem('hydrolog_install_hide')) return ''; } catch (e) { }
  let body;
  if (deferredPrompt) body = `<p class="small">${L('Εγκατέστησε την εφαρμογή για να ανοίγει από την οθόνη Αφετηρίας, σε πλήρη οθόνη και χωρίς σύνδεση.', 'Install the app to open it from your home screen, full-screen and offline.')}</p><button class="btn primary" data-act="install">${L('Εγκατάσταση', 'Install')}</button>`;
  else if (isIOS()) body = `<p class="small">${L('Στο iPhone/iPad: άνοιξε τη σελίδα στο <b>Safari</b>, πάτα το κουμπί <b>Κοινή χρήση</b> (τετράγωνο με βέλος) και διάλεξε <b>«Προσθήκη στην οθόνη Αφετηρίας»</b>.', 'On iPhone/iPad: open this page in <b>Safari</b>, tap <b>Share</b> (square with an arrow) and choose <b>“Add to Home Screen”</b>.')}</p>`;
  else body = `<p class="small">${L('Από το μενού του browser διάλεξε «Εγκατάσταση εφαρμογής» ή «Προσθήκη στην αρχική οθόνη».', 'From the browser menu choose “Install app” or “Add to Home screen”.')}</p>`;
  return `<section class="panel install"><h2 class="hic">${ic('phone')}<span>${L('Βάλ’ το στο κινητό', 'Put it on your phone')}</span></h2>${body}${force ? '' : `<button class="btn sm ghost" data-act="hide-install">${L('Απόκρυψη', 'Hide')}</button>`}</section>`;
}

/* ===== Mutations ===== */
function setPath(o, path, v) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null) x[ks[i]] = {}; x = x[ks[i]]; } x[ks[ks.length - 1]] = v; }
async function saveTankField(el) {
  const t = tank(); if (!t) return; const nt = clone(t);
  const path = el.dataset.path; const isNum = el.type === 'number';
  const v = isNum ? num(el.value) : el.value;
  if (isNum && v == null && !/^dims\./.test(path)) return toast(L('Βάλε αριθμό', 'Enter a number'));
  if (path === 'volume' && !(v > 0)) return toast(L('Ο όγκος πρέπει να είναι πάνω από 0', 'Volume must be above 0'));
  setPath(nt, path, v);
  await put('tanks', nt);
}
async function addTank(kind) {
  const n = Object.keys(S.tanks).length, type = kind === 'reef' ? 'reef' : 'fresh';
  const t = newTank(type, type === 'reef' ? 'Reef' : kind === 'fresh-np' ? L('Γλυκό νερό', 'Freshwater') : L('Φυτεμένο', 'Planted'), type === 'reef' ? 70 : 160); t.order = Date.now() + n;
  if (type === 'fresh') t.planted = kind !== 'fresh-np';
  UI.tankId = t.id; UI.view = 'settings'; saveUI();
  await put('tanks', t);
}
function exportData() { return JSON.stringify({ app: 'hydrolog', v: 1, exported: new Date().toISOString(), tanks: Object.values(S.tanks), logs: Object.values(S.logs) }); }
function importData(txt) {
  let d; try { d = JSON.parse(String(txt).trim()); } catch (e) { d = null; }
  if (!d || !Array.isArray(d.tanks)) { toast(L('Το κείμενο δεν είναι έγκυρο αντίγραφο', 'That is not a valid backup')); return; }
  const tanks = d.tanks.filter(x => x && x.id && (x.type === 'reef' || x.type === 'fresh'));
  const logs = (d.logs || []).filter(x => x && x.id && x.tankId);
  putMany(tanks, logs);
  if (!UI.tankId && tanks[0]) UI.tankId = tanks[0].id;
  toast(L(`Εισήχθησαν ${tanks.length} ενυδρεία, ${logs.length} καταγραφές`, `Imported ${tanks.length} tanks, ${logs.length} entries`));
}
function applyTheme() { let th = 'auto'; try { th = localStorage.getItem('hydrolog_theme') || 'auto'; } catch (e) { } if (th === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', th); const dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); updateThemeColor(); }

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act],[data-tank]'); if (!b) return;
  if (b.closest('#sheet') && (b.dataset.tank || ['nav', 'quick-tank'].includes(b.dataset.act))) closeSheet();
  if (b.dataset.tank) { UI.tankId = b.dataset.tank; UI.confirm = null; UI.chartParam = null; saveUI(); render(); return; }
  const a = b.dataset.act, t = tank();
  switch (a) {
    case 'add-tank': renderAddTank(); break;
    case 'nav': UI.view = b.dataset.v; UI.confirm = null; saveUI(); render(); window.scrollTo(0, 0); break;
    case 'more-menu': moreMenu(); break;
    case 'tank-menu': tankMenu(); break;
    case 'sheet-close': closeSheet(); break;
    case 'quick-log': UI.logKind = b.dataset.k; UI.view = 'log'; saveUI(); render(); window.scrollTo(0, 0); break;
    case 'dose-sub': UI.doseSub = b.dataset.k; render(); window.scrollTo(0, 0); break;
    case 'open-backup': OPEN.add('s-backup'); UI.view = 'settings'; saveUI(); render(); setTimeout(() => { const d = $('[data-acc=s-backup]'); d && d.scrollIntoView({ block: 'start' }); }, 30); break;
    case 'quick-tank': if (typeof startWizard === 'function') startWizard(b.dataset.type); else await addTank(b.dataset.type); break;
    case 'planted': { const nt = clone(t); nt.planted = b.dataset.v === 'true'; await put('tanks', nt); break; }
    case 'go': UI.view = b.dataset.v; saveUI(); render(); window.scrollTo(0, 0); break;
    case 'chart': UI.chartParam = b.dataset.p; UI.view = 'charts'; saveUI(); render(); window.scrollTo(0, 0); break;
    case 'cp': UI.chartParam = b.dataset.p; render(); break;
    case 'cr': UI.chartRange = +b.dataset.d; saveUI(); render(); break;
    case 'log-kind': UI.logKind = b.dataset.k; render(); break;
    case 'maint-chip': b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); break;
    case 'ask-del': UI.confirm = b.dataset.id; render(); break;
    case 'cancel': UI.confirm = null; render(); break;
    case 'del-log': UI.confirm = null; await del('logs', b.dataset.id); toast(L('Διαγράφηκε', 'Deleted')); break;
    case 'task-done': { const nt = clone(t); const k = nt.tasks.find(x => x.id === b.dataset.id); k.last = Date.now(); S.tanks[nt.id] = nt; await put('logs', { id: uid('l_'), tankId: t.id, ts: Date.now(), kind: 'maint', text: tn(k.name) }); toast(L('Καταγράφηκε', 'Logged')); break; }
    case 'inv': { const nt = clone(t); nt.inv = nt.inv || {}; if (nt.inv[b.dataset.id] === b.dataset.s) delete nt.inv[b.dataset.id]; else nt.inv[b.dataset.id] = b.dataset.s; await put('tanks', nt); break; }
    case 'gear-filter': UI.gearFilter = b.dataset.k; render(); break;
    case 'shop-list': { const txt = shopText(t); $('#shopBox').innerHTML = `<textarea id="shopTxt" readonly style="margin-top:10px;min-height:180px">${esc(txt)}</textarea>`; try { await navigator.clipboard.writeText(txt); toast(L('Η λίστα αντιγράφηκε', 'List copied')); } catch (er) { $('#shopTxt').select(); } break; }
    case 'reef-method': { const nt = clone(t); nt.reef.method = b.dataset.k; await put('tanks', nt); break; }
    case 'regime': { const nt = clone(t); nt.fresh.regime = b.dataset.k; await put('tanks', nt); break; }
    case 'apply-sched': { const A = reefAnalysis(t); const nt = clone(t); const keys = t.reef.method === 'twopart' ? ['alk', 'ca'] : ['alk', 'ca', 'mg'];
      const s = { from: Date.now(), alk: 0, ca: 0, mg: 0 }; keys.forEach(k => { const m = A.res[k].plan.maintMl; if (m != null) s[k] = Math.round(m * 10) / 10; });
      nt.reef.schedule = (nt.reef.schedule || []).concat([s]); await put('tanks', nt); toast(L('Ορίστηκε πάγιο dosing', 'Fixed dosing set')); break; }
    case 'stop-sched': { const nt = clone(t); nt.reef.schedule = (nt.reef.schedule || []).concat([{ from: Date.now(), alk: 0, ca: 0, mg: 0 }]); await put('tanks', nt); toast(L('Το πάγιο dosing σταμάτησε', 'Fixed dosing stopped')); break; }
    case 'dc-p': UI.dcP = b.dataset.k; render(); break;
    case 'dc-log': { const k = UI.dcP === 'ca' ? 'ca' : 'alk'; await put('logs', { id: uid('l_'), tankId: t.id, ts: Date.now(), kind: 'dose', doses: { [k]: +b.dataset.ml }, text: L('Από τον υπολογιστή δόσης', 'From the dose calculator') }); toast(L('Η δόση καταγράφηκε', 'Dose logged')); break; }
    case 'reset-targets': { const nt = clone(t); nt.targets = toTargets(t.type); await put('tanks', nt); toast(L('Επαναφέρθηκαν', 'Reset')); break; }
    case 'add-task': { const nt = clone(t); nt.tasks.push({ id: uid('k_'), name: L('Νέα εργασία', 'New task'), every: 7, last: null, params: null }); await put('tanks', nt); break; }
    case 'del-task': { const nt = clone(t); nt.tasks.splice(+b.dataset.i, 1); await put('tanks', nt); break; }
    case 'ask-del-tank': UI.confirm = 'tank'; render(); break;
    case 'del-tank': { const id = t.id; UI.confirm = null; for (const l of logsOf(id)) delete S.logs[l.id]; UI.tankId = null; saveUI(); await del('tanks', id); toast(L('Διαγράφηκε', 'Deleted')); break; }
    case 'export': { const txt = exportData();
      try { await navigator.clipboard.writeText(txt); toast(L('Αντιγράφηκε', 'Copied')); } catch (er) { $('#ioBox').innerHTML = `<textarea id="exportTxt" readonly style="margin-top:10px">${esc(txt)}</textarea>`; $('#exportTxt').select(); toast(L('Επίλεξε και αντίγραψε το κείμενο', 'Select and copy the text')); } break; }
    case 'export-file': {
      const name = `hydrolog-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new File([exportData()], name, { type: 'application/json' });
      if (isIOS() && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); } catch (er) { } break; }
      const url = URL.createObjectURL(file); const aEl = document.createElement('a'); aEl.href = url; aEl.download = name; document.body.appendChild(aEl); aEl.click(); aEl.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(L('Το αρχείο αποθηκεύτηκε', 'Backup file saved')); break; }
    case 'pick-import': $('#importFile').click(); break;
    case 'show-import': $('#ioBox').innerHTML = `<textarea id="importTxt" style="margin-top:10px" placeholder="${L('Επικόλλησε εδώ το JSON', 'Paste the JSON here')}"></textarea><button class="btn primary" data-act="do-import" style="margin-top:8px">${L('Εισαγωγή', 'Import')}</button>`; break;
    case 'do-import': importData($('#importTxt').value); break;
    case 'lang': if (b.dataset.k !== LANG) { try { localStorage.setItem('hydrolog_lang', b.dataset.k); } catch (er) { } location.reload(); } break;
    case 'theme': { try { localStorage.setItem('hydrolog_theme', b.dataset.k); } catch (er) { } applyTheme(); render(); break; }
    case 'install': if (deferredPrompt) { deferredPrompt.prompt(); try { await deferredPrompt.userChoice; } catch (er) { } deferredPrompt = null; render(); } break;
    case 'ai-ok': try { localStorage.setItem('hydrolog_ai_ok', '1'); } catch (er) { } render(); break;
    case 'ai-more': openSheet(L('Σημείωση για το περιεχόμενο', 'About the content'), `<p class="small" style="line-height:1.6">${AI_LONG()}</p>`); break;
    case 'hide-install': try { localStorage.setItem('hydrolog_install_hide', '1'); } catch (er) { } render(); break;
    default: if (typeof lifeClick === 'function') await lifeClick(a, b, t);
  }
});
function renderAddTank() {
  if (typeof startWizard === 'function') { startWizard(); return; }
  renderShell();
  $('#main').innerHTML = `<section class="panel"><h2>${L('Νέο ενυδρείο', 'New aquarium')}</h2>${newTankButtons()}<p class="small muted">${L('Μετά τη δημιουργία ανοίγουν οι ρυθμίσεις για όνομα, όγκο και στόχους.', 'After creating it, Settings open for name, volume and targets.')}</p></section>`;
}
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'importFile' && el.files && el.files[0]) { const r = new FileReader(); r.onload = () => importData(r.result); r.readAsText(el.files[0]); el.value = ''; return; }
  if (el.dataset.act === 'tank-field') saveTankField(el);
  if (el.dataset.act === 'manual-rate') { const t = tank(); const nt = clone(t); nt.reef.manual = nt.reef.manual || {}; const v = num(el.value); if (v == null) delete nt.reef.manual[el.dataset.k]; else nt.reef.manual[el.dataset.k] = v; put('tanks', nt); }
});
document.addEventListener('input', e => { if (e.target.dataset.calc) runCalcs(e.target.id); });
document.addEventListener('submit', e => { if (e.target.id === 'logForm') { e.preventDefault(); const t = tank(); if (t) submitLog(t); } });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

/* ===== Start ===== */
applyTheme();
initShell();
render();
initStore();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(reg => {
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast(L('Νέα έκδοση — άνοιξε ξανά την εφαρμογή', 'New version — reopen the app')); }); });
  }).catch(() => { });
}
