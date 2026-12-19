"use strict";
/* ===== Livestock, plants, new-tank wizard. Loaded after app.js (uses its helpers). ===== */

/* ---- normalized species ---- */
const SP = {};
FW.forEach(a => { const [id, el, en, sci, tMin, tMax, pHMin, pHMax, ghMin, ghMax, size, minL, temper, group, flags, nel, nen] = a; SP[id] = { id, pool: 'fw', kind: flags.includes('i') ? 'invert' : 'fish', name: L(el, en), alt: L(en, el), sci, tMin, tMax, pHMin, pHMax, ghMin, ghMax, size, minL, temper, group, flags, note: L(nel, nen) }; });
PLANTS.forEach(a => { const [id, el, en, sci, light, co2, growth, pos, diff, tMin, tMax, rf, nel, nen] = a; SP['p_' + id] = { id: 'p_' + id, pool: 'plant', kind: 'plant', name: L(el, en), alt: L(en, el), sci, light, co2, growth, pos, diff, tMin, tMax, rf, note: L(nel, nen), flags: '' }; });
MF.forEach(a => { const [id, el, en, sci, tMin, tMax, size, minL, temper, reef, group, flags, nel, nen] = a; SP['m_' + id] = { id: 'm_' + id, pool: 'mf', kind: 'fish', name: L(el, en), alt: L(en, el), sci, tMin, tMax, size, minL, temper, reef, group, flags, note: L(nel, nen) }; });
MI.forEach(a => { const [id, el, en, sci, ck, light, flow, care, flags, nel, nen] = a; SP['i_' + id] = { id: 'i_' + id, pool: ['clean', 'shrimp'].includes(ck) ? 'mi' : 'coral', kind: ['clean', 'shrimp'].includes(ck) ? 'invert' : 'coral', ck, name: L(el, en), alt: L(en, el), sci, light, flow, care, flags, note: L(nel, nen), tMin: 24, tMax: 27 }; });
const CICHLIDS = ['angel', 'discus', 'gbr', 'bolram', 'apisto', 'krib', 'blueacara', 'parrot', 'oscar', 'firemouth', 'convict', 'severum', 'mbuna', 'yellowlab', 'peacock'];
const LIVEBEARERS = ['guppy', 'endler', 'platy', 'molly', 'sword'];

function spOf(t, id) { return SP[id] || (t.custom || []).find(c => c.id === id) || null; }
const stockOf = t => Object.entries(t.stock || {}).filter(([, n]) => n > 0).map(([id, n]) => ({ s: spOf(t, id), n })).filter(x => x.s);
const plantsOf = t => (t.plantIds || []).map(id => spOf(t, id)).filter(Boolean);
const TEMPER = { p: L('Ήσυχο', 'Peaceful'), s: L('Ημι-επιθετικό', 'Semi-aggressive'), a: L('Επιθετικό', 'Aggressive') };
const LIGHT = { 1: L('χαμηλό φως', 'low light'), 2: L('μέτριο φως', 'medium light'), 3: L('δυνατό φως', 'high light') };
const CO2N = { 0: L('χωρίς CO₂', 'no CO₂'), 1: L('CO₂ βοηθά', 'CO₂ helps'), 2: L('θέλει CO₂', 'needs CO₂') };
const POS = { fg: L('μπροστά', 'foreground'), mg: L('μέση', 'midground'), bg: L('πίσω', 'background'), ep: L('σε ξύλο/πέτρα', 'on wood/rock'), fl: L('επιπλέον', 'floating') };
const REEFSAFE = { y: ['ok', L('Reef safe', 'Reef safe')], c: ['warn', L('Με προσοχή', 'With caution')], n: ['bad', L('Όχι reef safe', 'Not reef safe')] };
const CK = { soft: L('Μαλακό', 'Soft'), lps: 'LPS', sps: 'SPS', anem: L('Ανεμώνη', 'Anemone'), clean: L('Καθαριστής', 'Clean-up'), shrimp: L('Γαρίδα', 'Shrimp') };
const r1 = v => Math.round(v * 2) / 2;
const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ');

/* ---- analysis ---- */
function reefLevel(t) {
  const lv = { none: 0, soft: 1, lps: 2, sps: 3 };
  let m = lv[(t.setup || {}).coral] || 0;
  for (const { s } of stockOf(t)) if (s.kind === 'coral') m = Math.max(m, { soft: 1, lps: 2, anem: 2, sps: 3 }[s.ck] || 1);
  return m;
}
function rangeOf(items, a, b) {
  let lo = -Infinity, hi = Infinity, any = false;
  for (const s of items) if (s[a] != null && s[b] != null) { lo = Math.max(lo, s[a]); hi = Math.min(hi, s[b]); any = true; }
  return any ? [lo, hi] : null;
}
function analyze(t) {
  const W = [], I = [], V = t.volume || 0, st = stockOf(t), pl = plantsOf(t), setup = t.setup || {};
  const fish = st.filter(x => x.s.kind === 'fish'), animals = st.filter(x => x.s.kind !== 'coral');
  const names = arr => arr.map(x => (x.s || x).name).join(', ');
  const bad = txt => W.push({ cls: 'bad', txt }), warn = txt => W.push({ cls: 'warn', txt }), info = txt => I.push(txt);
  // temperature / pH / GH
  const clash = (a, b) => { const hi = animals.filter(x => x.s[a] != null).sort((p, q) => q.s[a] - p.s[a])[0], lo = animals.filter(x => x.s[b] != null).sort((p, q) => p.s[b] - q.s[b])[0]; return [hi.s, lo.s]; };
  const tr = rangeOf(animals.map(x => x.s), 'tMin', 'tMax');
  if (tr && tr[0] > tr[1]) { const [h, l] = clash('tMin', 'tMax'); bad(L(`Θερμοκρασία: ${h.name} θέλει τουλάχιστον ${h.tMin} °C, ενώ ${l.name} το πολύ ${l.tMax} °C. Δεν μπορούν να ζήσουν μαζί σωστά.`, `Temperature: ${h.name} needs at least ${h.tMin} °C, while ${l.name} needs at most ${l.tMax} °C. They can’t live together properly.`)); }
  const pr = rangeOf(animals.map(x => x.s), 'pHMin', 'pHMax');
  if (pr && pr[0] > pr[1]) { const [h, l] = clash('pHMin', 'pHMax'); bad(L(`pH: ${h.name} θέλει τουλάχιστον ${fx(h.pHMin, 1)}, ενώ ${l.name} το πολύ ${fx(l.pHMax, 1)}. Μαλακό-όξινο και σκληρό-αλκαλικό νερό δεν συνδυάζονται.`, `pH: ${h.name} needs at least ${fx(h.pHMin, 1)}, while ${l.name} needs at most ${fx(l.pHMax, 1)}. Soft-acid and hard-alkaline species don’t mix.`)); }
  const gr = rangeOf(animals.map(x => x.s), 'ghMin', 'ghMax');
  if (gr && gr[0] > gr[1]) warn(L(`Διαφορετικές ανάγκες σκληρότητας (GH ${gr[0]}–${gr[1]}).`, `Different hardness needs (GH ${gr[0]}–${gr[1]}).`));
  if (tr && tr[0] <= tr[1] && pl.length) { const ptr = rangeOf(pl, 'tMin', 'tMax'); if (ptr && (ptr[1] < tr[0] || ptr[0] > tr[1])) warn(L('Κάποια φυτά θέλουν άλλη θερμοκρασία από τα ζώα.', 'Some plants need a different temperature than the animals.')); }
  // tap water
  const tap = setup.tap || {};
  if (t.type === 'fresh' && animals.length) {
    const off = [];
    for (const { s } of animals) { if (tap.ph != null && s.pHMin != null && (tap.ph < s.pHMin - 0.3 || tap.ph > s.pHMax + 0.3)) off.push(s.name); else if (tap.gh != null && s.ghMin != null && (tap.gh < s.ghMin - 2 || tap.gh > s.ghMax + 3)) off.push(s.name); }
    if (off.length) warn(L(`Το νερό της βρύσης σου (pH ${tap.ph ?? '—'}, GH ${tap.gh ?? '—'}) δεν ταιριάζει σε: ${[...new Set(off)].join(', ')}. Χρειάζεται RO/μίξη ή άλλα είδη.`, `Your tap water (pH ${tap.ph ?? '—'}, GH ${tap.gh ?? '—'}) doesn’t suit: ${[...new Set(off)].join(', ')}. You’d need RO/mixing or other species.`));
  }
  // tank size & groups
  for (const { s, n } of st) {
    if (s.minL && V && s.minL > V) (s.minL > V * 1.5 ? bad : warn)(L(`${s.name}: θέλει τουλάχιστον ${s.minL} L (έχεις ${fx(V, 0)} L).`, `${s.name}: needs at least ${s.minL} L (you have ${fx(V, 0)} L).`));
    if (s.group > 1 && n < s.group) warn(L(`${s.name}: ζει σε ομάδα — τουλάχιστον ${s.group} (έχεις ${n}).`, `${s.name}: lives in a group — at least ${s.group} (you have ${n}).`));
  }
  const cnt = id => (t.stock || {})[id] || 0;
  if (cnt('betta') > 1) bad(L('Μπέτα: μόνο ένα αρσενικό ανά ενυδρείο — τα αρσενικά παλεύουν μέχρι θανάτου.', 'Betta: only one male per tank — males fight to the death.'));
  if (cnt('dwarfgourami') > 1) warn(L('Νάνα γκουράμι: τα αρσενικά τσακώνονται — ένα αρσενικό.', 'Dwarf gourami: males fight — keep one male.'));
  // predation
  const smallFish = fish.filter(x => x.s.size <= 4), inverts = st.filter(x => x.s.kind === 'invert');
  const preds = fish.filter(x => x.s.temper === 'a' || x.s.flags.includes('e') || x.s.size >= 15);
  const eaters = preds.filter(p => smallFish.some(f => p.s.size >= f.s.size * 3));
  if (eaters.length && smallFish.length) bad(L(`${names(eaters)} μπορεί να φάνε μικρά ψάρια: ${names(smallFish)}.`, `${names(eaters)} may eat small fish: ${names(smallFish)}.`));
  const invEaters = fish.filter(x => x.s.flags.includes('e') || x.s.size >= 12);
  if (invEaters.length && inverts.length) warn(L(`${names(invEaters)} μπορεί να τρώνε γαρίδες/σαλιγκάρια (${names(inverts)}).`, `${names(invEaters)} may eat shrimp/snails (${names(inverts)}).`));
  const nippers = fish.filter(x => x.s.flags.includes('n')), longfin = fish.filter(x => x.s.flags.includes('f'));
  if (nippers.length && longfin.length) warn(L(`${names(nippers)} τσιμπάνε πτερύγια — θα ενοχλούν ${names(longfin)}.`, `${names(nippers)} nip fins — they’ll harass ${names(longfin)}.`));
  const aggr = fish.filter(x => x.s.temper === 'a'), peace = fish.filter(x => x.s.temper === 'p' && !aggr.includes(x));
  if (aggr.length && peace.length && !eaters.length) warn(L(`${names(aggr)} είναι επιθετικά — δύσκολος συνδυασμός με ήσυχα ψάρια.`, `${names(aggr)} are aggressive — a hard mix with peaceful fish.`));
  if (t.type === 'fresh' && t.planted !== false) { const pe = fish.filter(x => x.s.flags.includes('p')); if (pe.length) warn(L(`${names(pe)} τρώνε ή ξεριζώνουν φυτά. Αντέχουν anubias, java fern και βρύα δεμένα σε ξύλο.`, `${names(pe)} eat or uproot plants. Anubias, java fern and mosses tied to wood survive.`)); }
  // reef specifics
  if (t.type === 'reef') {
    const lv = reefLevel(t), corals = st.filter(x => x.s.kind === 'coral');
    if (lv > 0) for (const { s } of fish) { if (s.reef === 'n') bad(L(`${s.name}: δεν είναι reef safe — θα φάει κοράλλια ή ασπόνδυλα.`, `${s.name}: not reef safe — will eat corals or inverts.`)); else if (s.reef === 'c') warn(`${s.name}: ${s.note || L('με προσοχή σε reef.', 'use caution in a reef.')}`); }
    const lpsNip = fish.filter(x => x.s.flags.includes('l')); if (lpsNip.length && corals.some(c => c.s.ck === 'lps')) warn(L(`${names(lpsNip)} μπορεί να τσιμπάνε LPS.`, `${names(lpsNip)} may nip LPS.`));
    const shrimp = st.filter(x => x.s.ck === 'shrimp'), shrimpEaters = fish.filter(x => x.s.flags.includes('e'));
    if (shrimp.length && shrimpEaters.length) warn(L(`${names(shrimpEaters)} μπορεί να φάνε μικρές γαρίδες.`, `${names(shrimpEaters)} may eat small shrimp.`));
    const clowns = fish.filter(x => x.s.flags.includes('k')).reduce((a, x) => a + x.n, 0);
    if (clowns > 2) warn(L('Περισσότερα από 2 κλόουν: συνήθως μένει ένα ζευγάρι και τα άλλα καταδιώκονται.', 'More than 2 clownfish: usually one pair forms and the rest get chased.'));
    if (fish.filter(x => x.s.flags.includes('k')).length > 1) warn(L('Διαφορετικά είδη κλόουν μαζί συνήθως τσακώνονται.', 'Different clownfish species together usually fight.'));
    const tangs = fish.filter(x => x.s.flags.includes('t')).reduce((a, x) => a + x.n, 0);
    if (tangs > 1 && V < 600) warn(L('Περισσότερα από ένα tang σε ενυδρείο κάτω από 600 L συνήθως τσακώνονται.', 'More than one tang in under 600 L usually fight.'));
    if (st.some(x => x.s.ck === 'anem') && corals.some(c => ['lps', 'sps'].includes(c.s.ck))) warn(L('Η ανεμώνη μετακινείται και τσιμπάει κοράλλια — θέλει δικό της χώρο.', 'The anemone wanders and stings corals — give it its own area.'));
    if (st.some(x => x.s.flags.includes('h')) && st.some(x => x.s.ck === 'clean' && !x.s.flags.includes('h'))) info(L('Οι ερημίτες κλέβουν κελύφη από σαλιγκάρια — βάλε άδεια κελύφη.', 'Hermits steal snail shells — add spare shells.'));
    if (fish.some(x => x.s.flags.includes('d'))) info(L('Μανδαρίνος: μόνο όταν το ενυδρείο είναι 6+ μηνών με πολλά copepods.', 'Mandarin: only once the tank is 6+ months old with plenty of copepods.'));
    if (fish.some(x => x.s.flags.includes('j'))) info(L('Έχεις ψάρια που πηδάνε — βάλε καπάκι ή δίχτυ.', 'You have jumpers — use a lid or net.'));
    if (st.some(x => x.s.flags.includes('x'))) info(L('Euphyllia/chalice έχουν μακριά πλοκάμια (sweepers) — άφησε 10+ cm από τα άλλα κοράλλια.', 'Euphyllia/chalice have long sweepers — leave 10+ cm from other corals.'));
    if (st.some(x => x.s.flags.includes('g'))) info(L('GSP/xenia/kenya απλώνονται γρήγορα — βάλε τα σε ξεχωριστή πέτρα.', 'GSP/xenia/kenya spread fast — keep them on their own rock.'));
    if (st.some(x => x.s.flags.includes('z'))) info(L('Zoanthids/Palythoa: γάντια και γυαλιά όταν τα πιάνεις (palytoxin).', 'Zoanthids/Palythoa: gloves and glasses when handling (palytoxin).'));
    const salt = SALTS.find(s => s[0] === setup.saltId); const tgA = deriveTargets(t).alk;
    if (salt && Math.abs(salt[2] - tgA.target) >= 2) info(L(`Το αλάτι σου δίνει Alk ${fx(salt[2], 1)} dKH ενώ ο στόχος είναι ${fx(tgA.target, 1)}: κάθε αλλαγή νερού θα μετακινεί την Alk. Κάνε μικρές αλλαγές ή διάλεξε στόχο κοντά στο αλάτι.`, `Your salt gives Alk ${fx(salt[2], 1)} dKH while the target is ${fx(tgA.target, 1)}: every water change will shift Alk. Do small changes or choose a target near the salt.`));
  }
  // plants vs setup
  if (pl.length) {
    const co2 = !!setup.co2, light = { low: 1, med: 2, high: 3 }[setup.light || 'med'];
    const needCo2 = pl.filter(p => p.co2 === 2 && !co2); if (needCo2.length) warn(L(`Θέλουν CO₂ που δεν έχεις: ${names(needCo2)}.`, `Need CO₂ you don’t have: ${names(needCo2)}.`));
    const needLight = pl.filter(p => p.light > light); if (needLight.length) warn(L(`Θέλουν περισσότερο φως: ${names(needLight)}.`, `Need more light: ${names(needLight)}.`));
    const rf = pl.filter(p => p.rf); if (rf.length) info(L(`Τρέφονται από τη ρίζα (βάλε root tabs): ${names(rf)}.`, `Root feeders (add root tabs): ${names(rf)}.`));
    const ep = pl.filter(p => p.pos === 'ep'); if (ep.length) info(L(`Δένονται σε ξύλο/πέτρα, όχι στο υπόστρωμα: ${names(ep)}.`, `Tie to wood/rock, not into the substrate: ${names(ep)}.`));
    const fl = pl.filter(p => p.pos === 'fl'); if (fl.length) info(L('Τα επιπλέοντα σκιάζουν τα φυτά από κάτω — αφαίρεσε μέρος τους συχνά.', 'Floaters shade plants below — thin them out often.'));
  }
  // bioload
  const cm = fish.reduce((a, x) => a + x.s.size * x.n, 0), ratio = V ? cm / V : 0;
  const [okL, warnL] = t.type === 'reef' ? [0.25, 0.45] : [0.7, 1.1];
  const bio = { cm, ratio, cls: ratio <= okL ? 'ok' : ratio <= warnL ? 'warn' : 'bad', pct: Math.min(100, ratio / warnL * 100) };
  if (bio.cls === 'bad') bad(L(`Πολλά ψάρια για τον όγκο (${fx(cm, 0)} cm ενήλικα ψάρια σε ${fx(V, 0)} L).`, `Too many fish for the volume (${fx(cm, 0)} cm of adult fish in ${fx(V, 0)} L).`));
  return { W, I, tr: tr && tr[0] <= tr[1] ? tr : null, pr: pr && pr[0] <= pr[1] ? pr : null, gr: gr && gr[0] <= gr[1] ? gr : null, bio };
}

/* ---- targets derived from species ---- */
function deriveTargets(t) {
  const tg = toTargets(t.type);
  const animals = stockOf(t).filter(x => x.s.kind !== 'coral').map(x => x.s);
  const tr = rangeOf(animals, 'tMin', 'tMax'), pr = rangeOf(animals, 'pHMin', 'pHMax'), gr = rangeOf(animals, 'ghMin', 'ghMax');
  if (t.type === 'fresh') {
    if (tr && tr[0] <= tr[1]) { const lo = Math.max(tr[0], 18), hi = Math.min(tr[1], 31); tg.temp = { min: lo, max: hi, target: r1((lo + hi) / 2) }; }
    if (pr && pr[0] <= pr[1]) tg.ph = { min: pr[0], max: pr[1], target: Math.round((pr[0] + pr[1]) / 2 * 10) / 10 };
    if (gr && gr[0] <= gr[1]) tg.gh = { min: gr[0], max: gr[1], target: Math.round((gr[0] + gr[1]) / 2) };
    if (t.planted === false) { tg.no3 = { min: 0, max: 25, target: 10 }; tg.po4 = { min: 0, max: 1, target: 0.3 }; }
  } else {
    const lv = reefLevel(t);
    const R = [
      { alk: [7, 11, 8.5], ca: [380, 450, 420], mg: [1250, 1400, 1300], no3: [0, 20, 10], po4: [0, 0.2, 0.1] },
      { alk: [7, 10, 8.5], ca: [380, 450, 420], mg: [1250, 1400, 1300], no3: [2, 20, 8], po4: [0.02, 0.15, 0.06] },
      { alk: [7, 9.5, 8.3], ca: [400, 450, 420], mg: [1280, 1400, 1330], no3: [2, 15, 6], po4: [0.02, 0.1, 0.05] },
      { alk: [7, 9, 8], ca: [400, 450, 430], mg: [1300, 1400, 1350], no3: [1, 10, 5], po4: [0.02, 0.08, 0.04] }
    ][lv];
    for (const k in R) tg[k] = { min: R[k][0], max: R[k][1], target: R[k][2] };
    if (tr && tr[0] <= tr[1]) { const lo = Math.max(tr[0], 24), hi = Math.min(tr[1], 27); if (lo <= hi) tg.temp = { min: lo, max: hi, target: r1((lo + hi) / 2) }; }
  }
  return tg;
}
const TG_KEYS = t => t.type === 'reef' ? ['temp', 'alk', 'ca', 'mg', 'no3', 'po4'] : ['temp', 'ph', 'gh', 'no3', 'po4'];
function targetDiff(t) {
  const d = deriveTargets(t), out = [];
  for (const k of TG_KEYS(t)) { const a = t.targets[k], b = d[k]; if (!a || !b) continue; if (a.min !== b.min || a.max !== b.max || a.target !== b.target) out.push({ k, a, b }); }
  return out;
}

/* ---- species line/card ---- */
function metaOf(s) {
  const m = [];
  if (s.kind === 'plant') { m.push(LIGHT[s.light], CO2N[s.co2], POS[s.pos]); if (s.diff) m.push([, L('εύκολο', 'easy'), L('μέτριο', 'medium'), L('δύσκολο', 'hard')][s.diff]); if (s.rf) m.push('root tabs'); return m.filter(Boolean).join(' · '); }
  if (s.kind === 'coral') { m.push(CK[s.ck], LIGHT[s.light], [, L('ήπια ροή', 'low flow'), L('μέτρια ροή', 'medium flow'), L('δυνατή ροή', 'strong flow')][s.flow], [, L('εύκολο', 'easy'), L('μέτριο', 'medium'), L('δύσκολο', 'hard')][s.care]); return m.filter(Boolean).join(' · '); }
  if (s.tMin != null) m.push(`${s.tMin}–${s.tMax} °C`);
  if (s.pHMin != null) m.push(`pH ${fx(s.pHMin, 1)}–${fx(s.pHMax, 1)}`);
  if (s.size) m.push(`${fx(s.size, s.size < 10 && s.size % 1 ? 1 : 0)} cm`);
  if (s.minL) m.push(`≥${s.minL} L`);
  if (s.group > 1) m.push(L(`ομάδα ${s.group}+`, `group ${s.group}+`));
  return m.join(' · ');
}
function badgesOf(s) {
  const b = [];
  if (s.temper) b.push(`<span class="pill ${s.temper === 'p' ? 'ok' : s.temper === 's' ? 'warn' : 'bad'}">${TEMPER[s.temper]}</span>`);
  if (s.reef) { const [c, n] = REEFSAFE[s.reef]; b.push(`<span class="pill ${c}">${n}</span>`); }
  if (s.ck && s.kind === 'invert') b.push(`<span class="pill none">${CK[s.ck]}</span>`);
  if (s.custom) b.push(`<span class="pill none">${L('δικό μου', 'custom')}</span>`);
  return b.join(' ');
}
function spRow(t, s, mode) {
  const n = (t.stock || {})[s.id] || 0, on = mode === 'plant' ? (t.plantIds || []).includes(s.id) : n > 0;
  const ctl = mode === 'plant'
    ? `<button class="btn sm ${on ? '' : 'primary'}" data-act="pk-plant" data-id="${s.id}">${on ? ic('check') + ' ' + L('Έχω', 'Added') : ic('plus') + ' ' + L('Προσθήκη', 'Add')}</button>`
    : n ? `<span class="stepper"><button class="btn sm" data-act="pk-n" data-id="${s.id}" data-d="-1" aria-label="−">−</button><b class="num">${n}</b><button class="btn sm" data-act="pk-n" data-id="${s.id}" data-d="1" aria-label="+">+</button></span>`
      : `<button class="btn sm primary" data-act="pk-n" data-id="${s.id}" data-d="${Math.max(1, s.group || 1)}">${ic('plus')} ${L('Προσθήκη', 'Add')}</button>`;
  return `<div class="sp${on ? ' on' : ''}"><div class="sp-main"><div class="sp-name"><b>${esc(s.name)}</b> ${badgesOf(s)}</div>${s.sci ? `<div class="sp-sci">${esc(s.sci)}</div>` : ''}<div class="sp-meta">${esc(metaOf(s))}</div>${s.note ? `<div class="sp-note">${esc(s.note)}</div>` : ''}</div><div class="sp-ctl">${ctl}</div></div>`;
}

/* ---- picker ---- */
const PK = { pool: 'fw', q: '', cat: 'all' };
const POOLS = {
  fw: { title: L('Ψάρια & ασπόνδυλα', 'Fish & inverts'), mode: 'stock', cats: [['all', L('Όλα', 'All')], ['shoal', L('Κοπάδι', 'Shoaling')], ['cich', L('Κιχλίδες', 'Cichlids')], ['live', L('Ζωοτόκα', 'Livebearers')], ['bottom', L('Βυθού', 'Bottom')], ['inv', L('Γαρίδες & σαλιγκάρια', 'Shrimp & snails')]] },
  plant: { title: L('Φυτά', 'Plants'), mode: 'plant', cats: [['all', L('Όλα', 'All')], ['easy', L('Εύκολα', 'Easy')], ['fg', L('Μπροστά', 'Foreground')], ['mg', L('Μέση', 'Mid')], ['bg', L('Πίσω', 'Back')], ['ep', L('Σε ξύλο/πέτρα', 'On wood/rock')], ['fl', L('Επιπλέοντα', 'Floating')]] },
  mf: { title: L('Ψάρια & καθαριστές', 'Fish & clean-up crew'), mode: 'stock', cats: [['all', L('Όλα', 'All')], ['fish', L('Ψάρια', 'Fish')], ['clean', L('Καθαριστές', 'Clean-up')], ['shrimp', L('Γαρίδες', 'Shrimp')]] },
  coral: { title: L('Κοράλλια', 'Corals'), mode: 'stock', cats: [['all', L('Όλα', 'All')], ['soft', L('Μαλακά', 'Soft')], ['lps', 'LPS'], ['sps', 'SPS'], ['anem', L('Ανεμώνες', 'Anemones')]] }
};
function poolItems(t, pool) {
  const all = Object.values(SP).filter(s => pool === 'mf' ? (s.pool === 'mf' || s.pool === 'mi') : s.pool === pool).concat((t.custom || []).filter(c => c.pool === pool || (pool === 'mf' && c.pool === 'mi')));
  const q = norm(PK.q.trim()), c = PK.cat;
  return all.filter(s => {
    if (q && !norm(`${s.name} ${s.alt || ''} ${s.sci || ''}`).includes(q)) return false;
    if (c === 'all') return true;
    if (pool === 'fw') { const id = s.id; return c === 'inv' ? s.kind === 'invert' : c === 'cich' ? CICHLIDS.includes(id) : c === 'live' ? LIVEBEARERS.includes(id) : c === 'bottom' ? (s.flags || '').includes('b') : c === 'shoal' ? s.kind === 'fish' && s.group >= 5 : true; }
    if (pool === 'plant') return c === 'easy' ? s.diff === 1 && !s.co2 : s.pos === c;
    if (pool === 'mf') return c === 'fish' ? s.kind === 'fish' : s.ck === c;
    if (pool === 'coral') return s.ck === c;
    return true;
  });
}
function pkTank() { return UI.view === 'new' && UI.wiz ? UI.wiz.t : tank(); }
function pickerBody(t, pool) {
  const P0 = POOLS[pool];
  return `<div class="pk"><label class="pk-q">${ic('list')}<input id="pk_q" type="search" placeholder="${L('Αναζήτηση…', 'Search…')}" value="${esc(PK.q)}" autocomplete="off"></label>
    <div class="chips pk-cats">${P0.cats.map(([k, n]) => `<button class="chip" data-act="pk-cat" data-k="${k}" aria-pressed="${PK.cat === k}">${n}</button>`).join('')}</div>
    <div id="pk_list" class="pk-list">${pkList(t, pool)}</div>
    <p class="small muted" style="margin:0">${AI_SHORT()}</p>
    <details class="pk-custom"><summary>${ic('plus')} ${L('Δεν το βρίσκεις; Πρόσθεσε δικό σου', 'Not listed? Add your own')}</summary>${customForm(pool)}</details></div>`;
}
function pkList(t, pool) {
  const items = poolItems(t, pool);
  return items.length ? items.map(s => spRow(t, s, POOLS[pool].mode)).join('') : `<p class="muted small">${L('Δεν βρέθηκε. Πρόσθεσέ το ως δικό σου παρακάτω.', 'Nothing found. Add it as your own below.')}</p>`;
}
function customForm(pool) {
  const plant = pool === 'plant', coral = pool === 'coral';
  return `<div class="fields" style="margin-top:10px">
    <label class="f">${L('Όνομα', 'Name')}<input id="cu_name"></label>
    ${plant ? `<label class="f">${L('Φως', 'Light')}<select id="cu_light"><option value="1">${LIGHT[1]}</option><option value="2" selected>${LIGHT[2]}</option><option value="3">${LIGHT[3]}</option></select></label><label class="f">CO₂<select id="cu_co2"><option value="0">${CO2N[0]}</option><option value="1">${CO2N[1]}</option><option value="2">${CO2N[2]}</option></select></label>`
      : coral ? `<label class="f">${L('Τύπος', 'Type')}<select id="cu_ck"><option value="soft">${CK.soft}</option><option value="lps">LPS</option><option value="sps">SPS</option><option value="anem">${CK.anem}</option></select></label>`
        : `<label class="f">${L('Θερμ. από', 'Temp from')}<span class="unit-in"><input id="cu_t1" type="number" step="0.5"><em>°C</em></span></label><label class="f">${L('έως', 'to')}<span class="unit-in"><input id="cu_t2" type="number" step="0.5"><em>°C</em></span></label>
      ${pool === 'fw' ? `<label class="f">pH ${L('από', 'from')}<input id="cu_p1" type="number" step="0.1"></label><label class="f">pH ${L('έως', 'to')}<input id="cu_p2" type="number" step="0.1"></label>` : ''}
      <label class="f">${L('Μέγεθος ενήλικου', 'Adult size')}<span class="unit-in"><input id="cu_size" type="number" step="0.5"><em>cm</em></span></label>
      <label class="f">${L('Ελάχιστος όγκος', 'Minimum volume')}<span class="unit-in"><input id="cu_minL" type="number"><em>L</em></span></label>
      <label class="f">${L('Χαρακτήρας', 'Temperament')}<select id="cu_temper"><option value="p">${TEMPER.p}</option><option value="s">${TEMPER.s}</option><option value="a">${TEMPER.a}</option></select></label>`}
    </div><label class="f" style="margin-top:8px">${L('Σημειώσεις φροντίδας', 'Care notes')}<input id="cu_note"></label>
    <button class="btn primary" data-act="cu-add" data-pool="${pool}" style="margin-top:10px">${ic('plus')} ${L('Προσθήκη', 'Add')}</button>`;
}
function openPicker(pool) {
  PK.pool = pool; PK.q = ''; PK.cat = 'all';
  openSheet(POOLS[pool].title, pickerBody(pkTank(), pool));
}
function refreshPicker() {
  const t = pkTank(), el = $('#pk_list'); if (el && t) el.innerHTML = pkList(t, PK.pool);
  document.querySelectorAll('.pk-cats .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.k === PK.cat));
}
async function mutateTank(fn) {
  if (UI.view === 'new' && UI.wiz) { fn(UI.wiz.t); refreshPicker(); renderWizardOnly(); return; }
  const nt = clone(tank()); fn(nt); await put('tanks', nt); refreshPicker();
}

/* ---- "Animals & plants" view ---- */
function bioBar(A) { return `<div class="bio"><div class="small muted">${L('Φόρτος ψαριών (πρόχειρος οδηγός)', 'Fish load (rough guide)')}: <b>${fx(A.bio.cm, 0)} cm</b> ${L('ενήλικα ψάρια', 'of adult fish')}</div><div class="meter bio-${A.bio.cls}"><i style="width:${A.bio.pct}%"></i></div></div>`; }
function warnList(A, max) {
  const w = A.W.slice(0, max ?? 99).map(x => `<div class="li"><span class="li-ic ${x.cls}">${ic('alert')}</span><div class="grow small">${esc(x.txt)}</div></div>`).join('');
  const i = (max ? [] : A.I).map(x => `<div class="li"><span class="li-ic">${ic('info')}</span><div class="grow small">${esc(x)}</div></div>`).join('');
  return w + i;
}
function rangesLine(t, A) {
  const p = [];
  if (A.tr) p.push(L(`Θερμοκρασία που ταιριάζει σε όλα: ${A.tr[0]}–${A.tr[1]} °C`, `Temperature for all: ${A.tr[0]}–${A.tr[1]} °C`));
  if (A.pr) p.push(`pH ${fx(A.pr[0], 1)}–${fx(A.pr[1], 1)}`);
  if (A.gr) p.push(`GH ${A.gr[0]}–${A.gr[1]}`);
  return p.length ? `<p class="small" style="margin:8px 0 0">${p.join(' · ')}</p>` : '';
}
VIEWS.life = t => {
  const A = analyze(t), st = stockOf(t), pl = plantsOf(t);
  const fishInv = st.filter(x => x.s.kind !== 'coral'), corals = st.filter(x => x.s.kind === 'coral');
  const pools = t.type === 'reef' ? [['mf', 'fish'], ['coral', 'flask']] : t.planted === false ? [['fw', 'fish']] : [['fw', 'fish'], ['plant', 'leaf']];
  const td = targetDiff(t);
  const setupBits = t.type === 'fresh' && t.planted !== false ? `<div class="row" style="gap:14px;margin-top:12px">
      <div><div class="small muted" style="margin-bottom:4px">${L('Φως', 'Light')}</div><div class="seg">${[['low', L('Χαμηλό', 'Low')], ['med', L('Μέτριο', 'Medium')], ['high', L('Δυνατό', 'High')]].map(([k, n]) => `<button data-act="setup" data-k="light" data-v="${k}" aria-pressed="${((t.setup || {}).light || 'med') === k}">${n}</button>`).join('')}</div></div>
      <div><div class="small muted" style="margin-bottom:4px">CO₂</div><div class="seg">${[['1', L('Ναι', 'Yes')], ['0', L('Όχι', 'No')]].map(([k, n]) => `<button data-act="setup" data-k="co2" data-v="${k}" aria-pressed="${(!!(t.setup || {}).co2) === (k === '1')}">${n}</button>`).join('')}</div></div></div>`
    : t.type === 'reef' ? `<div style="margin-top:12px"><div class="small muted" style="margin-bottom:4px">${L('Τι κοράλλια θα έχει (αν δεν τα έχεις προσθέσει)', 'Planned corals (if not added below)')}</div><div class="seg">${[['none', L('Μόνο ψάρια', 'Fish only')], ['soft', L('Μαλακά', 'Soft')], ['lps', 'LPS'], ['sps', 'SPS']].map(([k, n]) => `<button data-act="setup" data-k="coral" data-v="${k}" aria-pressed="${((t.setup || {}).coral || 'none') === k}">${n}</button>`).join('')}</div></div>` : '';
  const list = (arr, mode) => arr.map(x => spRow(t, x.s || x, mode)).join('');
  return `<section class="panel" data-ic="fish"><h2>${L('Ζώα & φυτά', 'Animals & plants')} <small>${esc(t.name)}</small></h2>
      <div class="row">${pools.map(([p, i]) => `<button class="btn primary" data-act="pk-open" data-pool="${p}">${ic(i)} ${POOLS[p].title}</button>`).join('')}</div>
      ${setupBits}${t.type !== 'reef' || fishInv.length ? bioBar(A) : ''}${rangesLine(t, A)}</section>
    ${aiNote()}
    ${A.W.length || A.I.length ? `<section class="panel" data-ic="alert"><h2>${L('Συμβατότητα & φροντίδα', 'Compatibility & care')}</h2><div class="list">${warnList(A)}</div></section>` : (st.length || pl.length) ? `<div class="note info">${ic('check')} ${L('Δεν βρέθηκαν ασυμβατότητες.', 'No compatibility issues found.')}</div>` : ''}
    ${td.length ? `<section class="panel" data-ic="target"><h2>${L('Στόχοι από τα είδη σου', 'Targets from your species')}</h2><div class="tbl-wrap"><table><thead><tr><th>${L('Παράμετρος', 'Parameter')}</th><th class="n">${L('Τώρα', 'Now')}</th><th class="n">${L('Προτείνεται', 'Suggested')}</th></tr></thead><tbody>${td.map(d => `<tr><td>${P[d.k].short}</td><td class="n">${fx(d.a.min, P[d.k].dec)}–${fx(d.a.max, P[d.k].dec)}</td><td class="n">${fx(d.b.min, P[d.k].dec)}–${fx(d.b.max, P[d.k].dec)}</td></tr>`).join('')}</tbody></table></div><button class="btn primary" data-act="apply-derived" style="margin-top:10px">${ic('check')} ${L('Εφαρμογή στόχων', 'Apply targets')}</button></section>` : ''}
    ${fishInv.length ? `<section class="panel" data-ic="fish"><h2>${t.type === 'reef' ? L('Ψάρια & ασπόνδυλα', 'Fish & inverts') : L('Ψάρια & ασπόνδυλα', 'Fish & inverts')}</h2>${list(fishInv, 'stock')}</section>` : ''}
    ${corals.length ? `<section class="panel" data-ic="flask"><h2>${L('Κοράλλια', 'Corals')}</h2>${list(corals, 'stock')}</section>` : ''}
    ${pl.length ? `<section class="panel" data-ic="leaf"><h2>${L('Φυτά', 'Plants')}</h2>${list(pl, 'plant')}</section>` : ''}
    ${!st.length && !pl.length ? `<section class="panel empty">${L('Πρόσθεσε τα είδη σου για να δεις τι φροντίδα θέλουν και αν ταιριάζουν μεταξύ τους.', 'Add your species to see what care they need and whether they get along.')}</section>` : ''}`;
};
function lifeDash(t) {
  const st = stockOf(t), pl = plantsOf(t);
  if (!st.length && !pl.length) return `<section class="panel" data-ic="fish"><h2>${L('Ζώα & φυτά', 'Animals & plants')}</h2><p class="small muted">${L('Δεν έχεις βάλει ακόμα είδη. Με τα είδη σου η εφαρμογή βρίσκει θερμοκρασία, pH και ασυμβατότητες.', 'No species yet. With your species the app works out temperature, pH and incompatibilities.')}</p><button class="btn sm" data-act="nav" data-v="life">${ic('plus')} ${L('Προσθήκη ειδών', 'Add species')}</button></section>`;
  const A = analyze(t), n = st.reduce((a, x) => a + (x.s.kind === 'coral' ? 0 : x.n), 0), c = st.filter(x => x.s.kind === 'coral').length;
  const parts = [n ? L(`${n} ζώα`, `${n} animals`) : '', c ? L(`${c} κοράλλια`, `${c} corals`) : '', pl.length ? L(`${pl.length} φυτά`, `${pl.length} plants`) : ''].filter(Boolean).join(' · ');
  return `<section class="panel" data-ic="fish"><h2>${L('Ζώα & φυτά', 'Animals & plants')} <small>${parts}</small></h2>${A.W.length ? `<div class="list">${warnList(A, 3)}</div>` : `<p class="small muted">${L('Δεν βρέθηκαν ασυμβατότητες.', 'No compatibility issues found.')}</p>`}<button class="btn sm" data-act="nav" data-v="life" style="margin-top:8px">${L('Άνοιγμα', 'Open')}</button></section>`;
}

/* ---- new-tank wizard ---- */
function initWiz(kind) {
  const t = newTank('reef', '', 70); t.name = '';
  UI.wiz = { step: 0, kind: kind || null, t, volMode: 'liters', dims: { l: '', w: '', h: '', g: 0.6, d: 10 } };
  if (kind) wizSetKind(kind);
}
function startWizard(kind) { initWiz(kind); UI.view = 'new'; closeSheet(); render(); window.scrollTo(0, 0); }
function wizSetKind(kind) {
  const w = UI.wiz, old = w.t, type = kind === 'reef' ? 'reef' : 'fresh';
  const t = newTank(type, old.name, type === 'reef' ? (old.type === 'reef' ? old.volume : 70) : (old.type === 'fresh' ? old.volume : 120));
  t.id = old.id; t.setup = { light: 'med', co2: false, coral: 'none', tap: {} }; t.stock = {}; t.plantIds = []; t.custom = [];
  if (type === 'fresh') t.planted = kind !== 'fresh-np';
  if (type === 'reef') { t.setup.saltId = 'rs_blue'; applySalt(t, 'rs_blue'); }
  t.wcEvery = 7; if (type === 'reef') t.wcPct = 10; w.kind = kind; w.t = t;
}
function applySalt(t, id) { const s = SALTS.find(x => x[0] === id); if (!s || !t.reef) return; t.setup.saltId = id; t.reef.salt = { ...t.reef.salt, alk: s[2], ca: s[3], mg: s[4] }; t.reef.saltGL = s[5]; }
function wizSteps(w) { return w.kind === 'reef' ? ['type', 'volume', 'water', 'corals', 'fish', 'summary'] : w.kind === 'fresh' ? ['type', 'volume', 'water', 'plants', 'fish', 'summary'] : ['type', 'volume', 'water', 'fish', 'summary']; }
const STEP_NAME = { type: L('Τύπος', 'Type'), volume: L('Όγκος', 'Volume'), water: L('Νερό', 'Water'), corals: L('Κοράλλια', 'Corals'), plants: L('Φυτά', 'Plants'), fish: L('Ζώα', 'Animals'), summary: L('Σύνοψη', 'Summary') };
function numIn(id, path, val, unit, step = 'any', ph = '') { return `<span class="unit-in"><input type="number" inputmode="decimal" step="${step}" id="${id}" data-wz="${path}" value="${val ?? ''}" placeholder="${ph}"><em>${unit}</em></span>`; }
function wizVolNet(w) { const d = w.dims, l = num(d.l), wi = num(d.w), h = num(d.h), g = num(d.g) || 0, dis = num(d.d) || 0; if (!l || !wi || !h) return null; return Math.max(0, (l - 2 * g) * (wi - 2 * g) * h / 1000 * (1 - dis / 100)); }
function wizStepHtml(w) {
  const t = w.t, step = wizSteps(w)[w.step];
  if (step === 'type') return `<h2 class="hic">${ic('tank')}<span>${L('Τι ενυδρείο είναι;', 'What kind of aquarium?')}</span></h2>
    <div class="new-tank">${[['reef', 'clown', L('Θαλασσινό', 'Reef'), L('reef, κοράλλια, θαλασσινά ψάρια', 'reef, corals, marine fish')], ['fresh', 'plant', L('Φυτεμένο', 'Planted'), L('γλυκό νερό με φυτά', 'freshwater with plants')], ['fresh-np', 'cichlid', L('Γλυκού νερού', 'Freshwater'), L('χωρίς φυτά, π.χ. κιχλίδες', 'no plants, e.g. cichlids')]].map(([k, a, n, d]) => `<button data-act="wiz-kind" data-k="${k}" aria-pressed="${w.kind === k}">${avatar(a)}<span>${n}<small>${d}</small></span></button>`).join('')}</div>
    <label class="f" style="margin-top:14px">${L('Όνομα', 'Name')}<input id="wz_name" data-wz="name" value="${esc(t.name)}" placeholder="${w.kind === 'reef' ? 'Nano reef' : L('π.χ. Σαλόνι', 'e.g. Living room')}"></label>`;
  if (step === 'volume') {
    const net = wizVolNet(w);
    return `<h2 class="hic">${ic('tank')}<span>${L('Πόσο νερό χωράει;', 'How much water?')}</span></h2>
    <p class="small muted">${L('Όλοι οι υπολογισμοί (dosing, λίπανση, αλλαγές νερού) γίνονται με τον καθαρό όγκο νερού: χωρίς γυαλί, βράχια, άμμο και τον χώρο πάνω από το νερό.', 'All calculations (dosing, fertilizer, water changes) use the net water volume: without glass, rock, sand and the space above the water.')}</p>
    <div class="seg" style="margin:6px 0 12px">${[['liters', L('Ξέρω τα λίτρα', 'I know the litres')], ['dims', L('Από διαστάσεις', 'From dimensions')]].map(([k, n]) => `<button data-act="wiz-volmode" data-k="${k}" aria-pressed="${w.volMode === k}">${n}</button>`).join('')}</div>
    ${w.volMode === 'liters' ? `<label class="f" style="max-width:240px">${L('Καθαρός όγκος νερού', 'Net water volume')}${numIn('wz_vol', 'volume', t.volume, 'L', '1')}</label>`
      : `<div class="fields"><label class="f">${L('Μήκος', 'Length')}<span class="unit-in"><input type="number" inputmode="decimal" id="wd_l" data-wd="l" value="${w.dims.l}"><em>cm</em></span></label><label class="f">${L('Πλάτος', 'Width')}<span class="unit-in"><input type="number" inputmode="decimal" id="wd_w" data-wd="w" value="${w.dims.w}"><em>cm</em></span></label><label class="f">${L('Ύψος νερού', 'Water height')}<span class="unit-in"><input type="number" inputmode="decimal" id="wd_h" data-wd="h" value="${w.dims.h}"><em>cm</em></span></label><label class="f">${L('Πάχος γυαλιού', 'Glass thickness')}<span class="unit-in"><input type="number" inputmode="decimal" step="0.1" id="wd_g" data-wd="g" value="${w.dims.g}"><em>cm</em></span></label><label class="f">${L('Βράχια, άμμος, φίλτρο', 'Rock, sand, filter')}<span class="unit-in"><input type="number" inputmode="decimal" id="wd_d" data-wd="d" value="${w.dims.d}"><em>%</em></span></label></div>
      <p id="wd_out" class="big" style="font-size:22px;margin:12px 0 0">${net ? `≈ ${fx(net, 0)} L` : '—'}</p><p class="small muted">${L('Βράχια/άμμος: ~10% σε γλυκό, 15–25% σε reef με live rock.', 'Rock/sand: ~10% freshwater, 15–25% reef with live rock.')}</p>`}`;
  }
  if (step === 'water' && t.type === 'reef') {
    const s = t.reef.salt;
    return `<h2 class="hic">${ic('salt')}<span>${L('Αλάτι & νερό', 'Salt & water')}</span></h2>
    <label class="f">${L('Ποιο αλάτι χρησιμοποιείς;', 'Which salt do you use?')}<select id="wz_salt" data-act="wiz-salt">${SALTS.map(x => `<option value="${x[0]}" ${t.setup.saltId === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}<option value="custom" ${t.setup.saltId === 'custom' ? 'selected' : ''}>${L('Άλλο — θα βάλω τις τιμές', 'Other — I’ll enter the values')}</option></select></label>
    ${(() => { const x = SALTS.find(y => y[0] === t.setup.saltId); return x && L(x[6], x[7]) ? `<p class="small muted" style="margin:6px 0 0">${esc(L(x[6], x[7]))}</p>` : ''; })()}
    <div class="fields" style="margin-top:10px"><label class="f">Alk${numIn('wz_sa', 'reef.salt.alk', s.alk, 'dKH', '0.1')}</label><label class="f">Ca${numIn('wz_sc', 'reef.salt.ca', s.ca, 'ppm', '1')}</label><label class="f">Mg${numIn('wz_sm', 'reef.salt.mg', s.mg, 'ppm', '1')}</label><label class="f">${L('Αλάτι για 35 ppt', 'Salt for 35 ppt')}${numIn('wz_sg', 'reef.saltGL', t.reef.saltGL, 'g/L', '0.1')}</label></div>
    <p class="small muted">${L('Τιμές κατασκευαστή στα 35 ppt. Αν μετρήσεις φρέσκο μείγμα, γράψε τις δικές σου — είναι πιο ακριβείς.', 'Manufacturer values at 35 ppt. If you test a fresh mix, enter your own — they’re more accurate.')}</p>
    <div class="fields" style="margin-top:10px"><label class="f">${L('Αλλαγή νερού', 'Water change')}${numIn('wz_wcp', 'wcPct', t.wcPct ?? 10, '%', '1')}</label><label class="f">${L('κάθε', 'every')}${numIn('wz_wce', 'wcEvery', t.wcEvery, L('μέρες', 'days'), '1')}</label><label class="f">${L('Εξάτμιση (αν ξέρεις)', 'Evaporation (if known)')}${numIn('wz_ev', 'reef.evapL', t.reef.evapL, 'L/' + L('μέρα', 'day'), '0.1')}</label></div>
    <div style="margin-top:12px"><div class="small muted" style="margin-bottom:4px">${L('Μέθοδος dosing', 'Dosing method')}</div><div class="seg">${[['undecided', L('Αργότερα', 'Later')], ['twopart', 'Two-part'], ['balling', 'Balling'], ['kalk', 'Kalkwasser']].map(([k, n]) => `<button data-act="wiz-set" data-path="reef.method" data-v="${k}" aria-pressed="${t.reef.method === k}">${n}</button>`).join('')}</div></div>`;
  }
  if (step === 'water') {
    const tap = t.setup.tap || {};
    return `<h2 class="hic">${ic('droplet')}<span>${L('Νερό & εξοπλισμός', 'Water & equipment')}</span></h2>
    <p class="small muted">${L('Οι τιμές του νερού της βρύσης σου (ή του νερού που χρησιμοποιείς) δείχνουν ποια ψάρια ταιριάζουν χωρίς διόρθωση. Άφησέ τες κενές αν δεν τις ξέρεις.', 'Your tap water values (or the water you use) show which fish suit it without adjusting. Leave empty if unknown.')}</p>
    <div class="fields"><label class="f">KH${numIn('wz_tkh', 'setup.tap.kh', tap.kh, 'dKH', '0.5')}</label><label class="f">GH${numIn('wz_tgh', 'setup.tap.gh', tap.gh, '°dGH', '0.5')}</label><label class="f">pH<input type="number" inputmode="decimal" step="0.1" id="wz_tph" data-wz="setup.tap.ph" value="${tap.ph ?? ''}"></label></div>
    <div class="fields" style="margin-top:10px"><label class="f">${L('Αλλαγή νερού', 'Water change')}${numIn('wz_wcp', 'fresh.wcPct', t.fresh.wcPct, '%', '1')}</label><label class="f">${L('κάθε', 'every')}${numIn('wz_wce', 'wcEvery', t.wcEvery, L('μέρες', 'days'), '1')}</label></div>
    ${t.planted !== false ? `<div class="row" style="gap:14px;margin-top:12px">
      <div><div class="small muted" style="margin-bottom:4px">${L('Φωτισμός', 'Lighting')}</div><div class="seg">${[['low', L('Χαμηλός', 'Low')], ['med', L('Μέτριος', 'Medium')], ['high', L('Δυνατός', 'High')]].map(([k, n]) => `<button data-act="wiz-set" data-path="setup.light" data-v="${k}" aria-pressed="${t.setup.light === k}">${n}</button>`).join('')}</div></div>
      <div><div class="small muted" style="margin-bottom:4px">${L('Φιάλη CO₂', 'CO₂ injection')}</div><div class="seg">${[['1', L('Ναι', 'Yes')], ['0', L('Όχι', 'No')]].map(([k, n]) => `<button data-act="wiz-set" data-path="setup.co2" data-v="${k}" aria-pressed="${(!!t.setup.co2) === (k === '1')}">${n}</button>`).join('')}</div></div></div>
      <p class="small muted">${L('Με CO₂ και μέτριο/δυνατό φως η λίπανση ορίζεται σε EI, αλλιώς σε Lean (μικρές καθημερινές δόσεις).', 'With CO₂ and medium/high light fertilizing is set to EI, otherwise Lean (small daily doses).')}</p>` : ''}`;
  }
  if (step === 'corals') return `<h2 class="hic">${ic('flask')}<span>${L('Κοράλλια', 'Corals')}</span></h2>
    <p class="small muted">${L('Από τα κοράλλια βγαίνουν οι στόχοι για Alk, NO₃ και PO₄. Αν δεν ξέρεις ακόμα ποια, διάλεξε τι σκοπεύεις.', 'Corals set the targets for Alk, NO₃ and PO₄. If you don’t know which yet, pick what you plan.')}</p>
    <div class="seg" style="margin-bottom:12px">${[['none', L('Μόνο ψάρια', 'Fish only')], ['soft', L('Μαλακά', 'Soft')], ['lps', 'LPS'], ['sps', 'SPS / μικτό']].map(([k, n]) => `<button data-act="wiz-set" data-path="setup.coral" data-v="${k}" aria-pressed="${t.setup.coral === k}">${n}</button>`).join('')}</div>
    ${wizChosen(t, 'coral')}<button class="btn primary" data-act="pk-open" data-pool="coral">${ic('plus')} ${L('Διάλεξε κοράλλια', 'Choose corals')}</button>`;
  if (step === 'plants') return `<h2 class="hic">${ic('leaf')}<span>${L('Φυτά', 'Plants')}</span></h2>
    <p class="small muted">${L('Η εφαρμογή θα σου πει ποια θέλουν CO₂, περισσότερο φως ή root tabs.', 'The app will tell you which need CO₂, more light or root tabs.')}</p>
    ${wizChosen(t, 'plant')}<button class="btn primary" data-act="pk-open" data-pool="plant">${ic('plus')} ${L('Διάλεξε φυτά', 'Choose plants')}</button>`;
  if (step === 'fish') { const pool = t.type === 'reef' ? 'mf' : 'fw'; return `<h2 class="hic">${ic('fish')}<span>${t.type === 'reef' ? L('Ψάρια & καθαριστές', 'Fish & clean-up crew') : L('Ψάρια & ασπόνδυλα', 'Fish & inverts')}</span></h2>
    <p class="small muted">${L('Από τα είδη βγαίνει η θερμοκρασία και το pH που ταιριάζει σε όλα, και οι ασυμβατότητες.', 'Species give the temperature and pH that suit all, and any incompatibilities.')}</p>
    ${wizChosen(t, pool)}<button class="btn primary" data-act="pk-open" data-pool="${pool}">${ic('plus')} ${L('Διάλεξε είδη', 'Choose species')}</button>`; }
  // summary
  const A = analyze(t), tg = deriveTargets(t);
  const rows = TG_KEYS(t).map(k => `<tr><td>${P[k].label}</td><td class="n">${fx(tg[k].min, P[k].dec)}–${fx(tg[k].max, P[k].dec)}</td><td class="n">${fx(tg[k].target, P[k].dec)} ${P[k].unit}</td></tr>`).join('');
  const salt = t.type === 'reef' ? (SALTS.find(x => x[0] === t.setup.saltId) || [0, L('δικές μου τιμές', 'custom values')])[1] : '';
  return `<h2 class="hic">${ic('check')}<span>${L('Σύνοψη', 'Summary')}</span></h2>
    <div class="row" style="gap:12px;align-items:center">${avatar(tankKind(t))}<div><b style="font-size:18px">${esc(t.name || L('Χωρίς όνομα', 'Unnamed'))}</b><div class="small muted">${kindLabel(t)} · ${fx(t.volume, 0)} L${salt ? ' · ' + esc(salt) : ''}${t.type === 'fresh' && t.planted !== false ? ' · ' + (t.setup.co2 ? 'CO₂' : L('χωρίς CO₂', 'no CO₂')) + ' · ' + REGIME_LABEL[wizRegime(t)] : ''}</div></div></div>
    <div class="small" style="margin-top:8px">${[stockOf(t).length ? L(`${stockOf(t).length} είδη ζώων/κοραλλιών`, `${stockOf(t).length} animal/coral species`) : '', plantsOf(t).length ? L(`${plantsOf(t).length} φυτά`, `${plantsOf(t).length} plants`) : ''].filter(Boolean).join(' · ') || `<span class="muted">${L('Χωρίς είδη ακόμα — μπορείς να τα βάλεις μετά.', 'No species yet — you can add them later.')}</span>`}</div>
    <div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>${L('Στόχος', 'Target')}</th><th class="n">${L('Εύρος', 'Range')}</th><th class="n">${L('Ιδανικό', 'Ideal')}</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${A.W.length || A.I.length ? `<div class="list" style="margin-top:10px">${warnList(A)}</div>` : ''}${aiNote()}`;
}
function wizChosen(t, pool) {
  const items = pool === 'plant' ? plantsOf(t) : stockOf(t).filter(x => pool === 'coral' ? x.s.kind === 'coral' : x.s.kind !== 'coral');
  if (!items.length) return `<p class="small muted" style="margin:0 0 10px">${L('Τίποτα ακόμα. Μπορείς να το αφήσεις για αργότερα.', 'Nothing yet. You can leave this for later.')}</p>`;
  return `<div class="chips" style="margin-bottom:12px">${items.map(x => { const s = x.s || x; return `<span class="chip">${esc(s.name)}${x.n ? ` ×${x.n}` : ''}</span>`; }).join('')}</div>`;
}
const wizRegime = t => t.setup.co2 && t.setup.light !== 'low' ? 'EI' : 'lean';
function wizHtml() {
  const w = UI.wiz, steps = wizSteps(w), last = w.step === steps.length - 1;
  const canNext = w.step > 0 || (w.kind && (w.t.name || '').trim());
  return `<section class="panel wiz"><div class="wiz-steps">${steps.map((s, i) => `<span class="${i === w.step ? 'on' : i < w.step ? 'done' : ''}">${i < w.step ? ic('check') : `<b>${i + 1}</b>`}<em>${STEP_NAME[s]}</em></span>`).join('')}</div>
    <div id="wizBody">${wizStepHtml(w)}</div>
    <div class="row wiz-nav"><button class="btn" data-act="${w.step ? 'wiz-back' : 'wiz-cancel'}">${w.step ? L('Πίσω', 'Back') : L('Άκυρο', 'Cancel')}</button>${last ? `<button class="btn primary" data-act="wiz-finish">${ic('check')} ${L('Δημιουργία ενυδρείου', 'Create aquarium')}</button>` : `<button class="btn primary" data-act="wiz-next" ${canNext ? '' : 'disabled'}>${L('Επόμενο', 'Next')}</button>`}</div>
    ${!canNext && !w.step ? `<p class="small muted" style="margin:8px 0 0">${L('Διάλεξε τύπο και γράψε όνομα για να συνεχίσεις.', 'Pick a type and enter a name to continue.')}</p>` : ''}</section>`;
}
VIEWS.new = () => { if (!UI.wiz) initWiz(); return wizHtml(); };
function renderWizardOnly() { if (UI.view === 'new' && UI.wiz) { const b = $('#wizBody'); if (b) b.innerHTML = wizStepHtml(UI.wiz); } }
async function wizFinish() {
  const w = UI.wiz, t = w.t;
  if (!t.name.trim()) t.name = t.type === 'reef' ? 'Reef' : L('Ενυδρείο', 'Aquarium');
  if (!(t.volume > 0)) { toast(L('Βάλε τον όγκο', 'Enter the volume')); return; }
  t.targets = deriveTargets(t);
  if (t.type === 'fresh') { t.fresh.regime = wizRegime(t); if (t.planted === false) t.tasks = t.tasks.filter(k => !/λιπασμ|fertil|CO₂|Κλάδεμα|Trim/i.test(k.name)); else if (!t.setup.co2) t.tasks = t.tasks.filter(k => !/CO₂/.test(k.name)); }
  if (w.volMode === 'dims') { t.dims = { l: num(w.dims.l), w: num(w.dims.w), h: num(w.dims.h) }; }
  const wc = t.tasks.find(k => WC_TASK.test(k.name)); if (wc && t.wcEvery > 0) { wc.every = t.wcEvery; const pct = t.type === 'reef' ? t.wcPct : t.fresh.wcPct; if (pct) wc.name = L(`Αλλαγή νερού ~${pct}%`, `Water change ~${pct}%`); }
  delete t.wcEvery; delete t.wcPct;
  t.created = Date.now(); t.order = Date.now();
  UI.wiz = null; UI.tankId = t.id; UI.view = 'dash'; saveUI();
  await put('tanks', t); toast(L('Το ενυδρείο δημιουργήθηκε', 'Aquarium created')); window.scrollTo(0, 0);
}

/* ---- events ---- */
async function lifeClick(a, b, t) {
  const w = UI.wiz;
  switch (a) {
    case 'wiz-kind': { const name = w.t.name; wizSetKind(b.dataset.k); w.t.name = name; render(); return true; }
    case 'wiz-volmode': w.volMode = b.dataset.k; render(); return true;
    case 'wiz-set': { const v = b.dataset.v; setPath(w.t, b.dataset.path, v === '1' ? true : v === '0' ? false : v); render(); return true; }
    case 'wiz-next': { if (wizSteps(w)[w.step] === 'volume' && w.volMode === 'dims') { const n = wizVolNet(w); if (n) w.t.volume = Math.round(n); } if (wizSteps(w)[w.step] === 'volume' && !(w.t.volume > 0)) { toast(L('Βάλε τον όγκο', 'Enter the volume')); return true; } w.step++; render(); window.scrollTo(0, 0); return true; }
    case 'wiz-back': w.step--; render(); window.scrollTo(0, 0); return true;
    case 'wiz-cancel': UI.wiz = null; UI.view = tank() ? 'dash' : 'dash'; saveUI(); render(); return true;
    case 'wiz-finish': await wizFinish(); return true;
    case 'pk-open': openPicker(b.dataset.pool); return true;
    case 'pk-cat': PK.cat = b.dataset.k; refreshPicker(); return true;
    case 'pk-n': { const id = b.dataset.id, d = +b.dataset.d; await mutateTank(x => { x.stock = x.stock || {}; x.stock[id] = Math.max(0, (x.stock[id] || 0) + d); if (!x.stock[id]) delete x.stock[id]; }); return true; }
    case 'pk-plant': { const id = b.dataset.id; await mutateTank(x => { x.plantIds = x.plantIds || []; const i = x.plantIds.indexOf(id); if (i >= 0) x.plantIds.splice(i, 1); else x.plantIds.push(id); }); return true; }
    case 'cu-add': {
      const pool = b.dataset.pool, g = id => ($('#' + id) || {}).value, name = (g('cu_name') || '').trim();
      if (!name) { toast(L('Γράψε όνομα', 'Enter a name')); return true; }
      const c = { id: uid('c_'), custom: true, pool, name, note: (g('cu_note') || '').trim(), flags: '' };
      if (pool === 'plant') Object.assign(c, { kind: 'plant', light: +g('cu_light'), co2: +g('cu_co2'), pos: 'mg' });
      else if (pool === 'coral') Object.assign(c, { kind: 'coral', ck: g('cu_ck'), light: 2, flow: 2, care: 2 });
      else Object.assign(c, { kind: 'fish', tMin: num(g('cu_t1')), tMax: num(g('cu_t2')), pHMin: num(g('cu_p1')), pHMax: num(g('cu_p2')), size: num(g('cu_size')) || 0, minL: num(g('cu_minL')), temper: g('cu_temper') || 'p', group: 1, reef: pool === 'mf' ? 'y' : undefined });
      if (c.tMin == null || c.tMax == null) { c.tMin = null; c.tMax = null; }
      if (c.pHMin == null || c.pHMax == null) { c.pHMin = null; c.pHMax = null; }
      await mutateTank(x => { x.custom = (x.custom || []).concat([c]); if (pool === 'plant') x.plantIds = (x.plantIds || []).concat([c.id]); else { x.stock = x.stock || {}; x.stock[c.id] = 1; } });
      PK.q = name; const q = $('#pk_q'); if (q) q.value = name; refreshPicker(); const d = $('.pk-custom'); if (d) d.open = false;
      toast(L('Προστέθηκε', 'Added')); return true;
    }
    case 'setup': { const v = b.dataset.v; await mutateTank(x => { x.setup = x.setup || {}; x.setup[b.dataset.k] = b.dataset.k === 'co2' ? v === '1' : v; if (x.type === 'fresh' && x.planted !== false) x.fresh.regime = wizRegime({ setup: { light: 'med', ...x.setup } }); }); return true; }
    case 'apply-derived': { await mutateTank(x => { const d = deriveTargets(x); for (const k of TG_KEYS(x)) if (d[k]) x.targets[k] = d[k]; }); toast(L('Οι στόχοι ενημερώθηκαν', 'Targets updated')); return true; }
    case 'salt-brand': return true;
  }
  return false;
}
function lifeInput(e) {
  const el = e.target;
  if (el.id === 'pk_q') { PK.q = el.value; refreshPicker(); return true; }
  if (UI.view === 'new' && UI.wiz) {
    if (el.dataset.wz) { const p = el.dataset.wz, v = el.type === 'number' ? num(el.value) : el.value; setPath(UI.wiz.t, p, v); if (p === 'name') { const nb = $('[data-act=wiz-next]'); if (nb) nb.disabled = !(UI.wiz.kind && v.trim()); } return true; }
    if (el.dataset.wd) { UI.wiz.dims[el.dataset.wd] = el.value; const n = wizVolNet(UI.wiz), o = $('#wd_out'); if (o) o.textContent = n ? `≈ ${fx(n, 0)} L` : '—'; if (n) UI.wiz.t.volume = Math.round(n); return true; }
  }
  return false;
}
function lifeChange(e) {
  const el = e.target;
  if (el.id === 'wz_salt') { if (el.value !== 'custom') applySalt(UI.wiz.t, el.value); else UI.wiz.t.setup.saltId = 'custom'; render(); return true; }
  if (el.dataset.act === 'salt-brand') { const v = el.value; if (!v) return true; mutateTank(x => { x.setup = x.setup || {}; if (v === 'custom') x.setup.saltId = 'custom'; else applySalt(x, v); }); toast(L('Οι τιμές του αλατιού ενημερώθηκαν', 'Salt values updated')); return true; }
  return false;
}
document.addEventListener('input', e => { lifeInput(e); }, true);
document.addEventListener('change', e => { lifeChange(e); }, true);

render();
