// Medicare Code Editor edits for an inpatient claim (config/mce.js; CMS lists built by scripts/buildMce.js).
// input: { pdx, sdx: [code], pcs: [code], admitDx, age, los, discharge }
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { MCE_AGES, MCE_EDITS } = require('../config/mce');
const { MSDRG_RULES } = require('../config/msdrg');
const { versionFor, norm } = require('./msdrgGrouper');

const cache = new Map();
const fileOf = (v) => path.join(__dirname, '..', 'data', 'msdrg', `mce-${v}.json.gz`);
const load = (version) => {
  if (!cache.has(version)) {
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(version))));
    cache.set(version, Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'string' && k !== 'version' && k !== 'built' ? new Set(v.split(',').filter(Boolean)) : v])));
  }
  return cache.get(version);
};

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

const mceEdits = (input) => {
  const v = versionFor(input.discharge);
  if (!v || !fs.existsSync(fileOf(v.version))) return [];
  const L = load(v.version);
  const out = [];
  // Codes are shown as the student typed them (with the dot).
  const shown = new Map([input.pdx, input.admitDx, ...(input.sdx || []), ...(input.pcs || [])].filter(Boolean).map((c) => [norm(c), String(c).toUpperCase().trim()]));
  const add = (key, raw, vars = {}) => {
    const e = MCE_EDITS[key];
    const code = shown.get(raw) || raw;
    out.push({ sev: e.sev, tab: e.tab, title: e.title, msg: fill(e.msg, { code, ...vars }), src: `MCE ${v.version} · edit ${e.n}`, code });
  };
  const pdx = norm(input.pdx);
  const sdx = (input.sdx || []).map(norm).filter(Boolean);
  const pcs = (input.pcs || []).map(norm).filter(Boolean);
  const admit = norm(input.admitDx);
  const age = input.age == null || input.age === '' ? null : Number(input.age);
  const allDx = [...new Set([pdx, ...sdx, admit].filter(Boolean))];

  if (age != null)
    allDx.forEach((c) =>
      Object.entries(MCE_AGES).forEach(([k, a]) => {
        if (L[k] && L[k].has(c) && (age < a.min || age > a.max)) add('age', c, { group: a.label, age: `${age} years old` });
      })
    );
  if (pdx) {
    if (L.manifestation.has(pdx)) add('manifestation', pdx);
    if (L.requiresSecondary.has(pdx)) {
      if (!sdx.length) add('requiresSecondary', pdx);
    } else if (L.unacceptable.has(pdx)) add('unacceptable', pdx);
    if (L.questionable.has(pdx)) add('questionable', pdx);
  }
  const delivery = pcs.filter((c) => (L.cesarean && L.cesarean.has(c)) || (L.vaginal && L.vaginal.has(c)));
  if (delivery.length && !sdx.some((c) => L.deliveryOutcome && L.deliveryOutcome.has(c))) add('obstetric', delivery[0]);
  allDx.filter((c) => L.wrongProcedure && L.wrongProcedure.has(c)).forEach((c) => add('wrongProcedure', c));
  allDx.filter((c) => L.unspecified && L.unspecified.has(c)).forEach((c) => add('unspecified', c));
  pcs.forEach((c) => {
    if (L.nonCovered && L.nonCovered.has(c)) add('nonCovered', c);
    if (L.limitedCoverage && L.limitedCoverage.has(c)) add('limitedCoverage', c);
  });
  if (pcs.includes(MSDRG_RULES.mvProcedure) && input.los != null && input.los < 4) add('losVent', MSDRG_RULES.mvProcedure, { los: input.los });
  return out;
};

module.exports = { mceEdits, loadMce: load, mceFile: fileOf };
