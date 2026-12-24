// CODIVIA Grouper: assigns an MS-DRG from the public CMS MS-DRG definitions (data built by
// scripts/buildMsDrg.js). An educational grouper, not a certified one. It follows the CMS logic:
//   1. Pre-MDC transplants (config preMdcClasses)
//   2. MDC from the principal diagnosis (Appendix B)
//   3. Surgical class: the highest class in the MDC's surgical hierarchy (Appendix D) that one of the
//      procedures maps to (Appendix E), procedure clusters complete, PDX-specific classes only for
//      their principal diagnoses; an O.R. procedure unrelated to the MDC → 981-983 / 987-989
//   4. Otherwise the medical DRGs of the principal diagnosis
//   5. Severity from the secondary diagnoses (Appendix C): CC / MCC unless excluded by the PDX,
//      alive-only codes when the patient expired, HAC codes not present on admission, or the
//      DRG's own exclusion list; then the DRG in the family whose title fits.
// Not modelled: MDC 24 (multiple significant trauma), MDC 15 newborn logic beyond age 0, tracheostomy /
// ECMO pre-MDC logic, and title conditions other than severity, MV >96 hours, expired / alive and age.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { MSDRG_VERSIONS, MSDRG_RULES: R, SEVERITY_LABELS } = require('../config/msdrg');

const norm = (c) => String(c || '').toUpperCase().replace(/[\s.]/g, '');
const cache = new Map();

const fileOf = (v) => path.join(__dirname, '..', 'data', 'msdrg', `${v}.json.gz`);
const available = () => MSDRG_VERSIONS.filter((v) => fs.existsSync(fileOf(v.version)));

// The version for a discharge date (YYYY-MM-DD or MM/DD/YYYY); the latest available otherwise.
const versionFor = (discharge) => {
  const list = available();
  if (!list.length) return null;
  const d = new Date(discharge);
  const iso = Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  return (iso && list.find((v) => iso >= v.from && iso <= v.to)) || list[list.length - 1];
};

const range = (r) => {
  const [a, b] = r.split('-');
  const out = [];
  for (let n = Number(a); n <= Number(b || a); n++) out.push(String(n).padStart(3, '0'));
  return out;
};
const pairs = (s) => (s ? s.split('|').map((p) => p.split(':')) : []); // [[mdc, range]]

const load = (version) => {
  if (cache.has(version)) return cache.get(version);
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(version))));
  // Classes a principal diagnosis defines (PDX-specific surgical classes, e.g. 521-522 hip fracture).
  d.dxDefined = new Set();
  Object.values(d.dx).forEach((s) => pairs(s).forEach(([m, r]) => d.dxDefined.add(`${m}:${r}`)));
  d.clusterOf = new Map(); // code → [{ codes, targets }]
  d.clusters.forEach((c) => {
    const [codes, targets] = c.split('=');
    const cl = { codes: codes.split(','), targets: targets.split('|') };
    cl.codes.forEach((x) => d.clusterOf.set(x, [...(d.clusterOf.get(x) || []), cl]));
  });
  d.nonExt = new Set(d.nonExtensive.split(','));
  d.alive = new Set(d.aliveOnly);
  d.collSet = new Map();
  cache.set(version, d);
  return d;
};
const collection = (d, id) => {
  if (!d.collSet.has(id)) d.collSet.set(id, new Set((d.pdxColl[id] || '').split(',')));
  return d.collSet.get(id);
};

// Does a DRG's title fit the case? Severity 2 = MCC, 1 = CC, 0 = none.
const fits = (title, c) => {
  const t = title;
  let ok = true;
  if (/without CC\/MCC/i.test(t)) ok = true;
  else if (/with CC\/MCC/i.test(t)) ok = c.sev >= 1;
  else if (/without MCC/i.test(t)) ok = c.sev < 2;
  else if (/with MCC/i.test(t)) ok = c.sev === 2;
  else if (/without CC/i.test(t)) ok = c.sev < 1;
  else if (/with CC/i.test(t)) ok = c.sev >= 1;
  if (/with MV >96 Hours/i.test(t)) ok = ok && c.mv;
  if (/without MV >96 Hours/i.test(t)) ok = ok && !c.mv;
  if (/expired/i.test(t)) ok = ok && c.expired;
  if (/discharged alive/i.test(t)) ok = ok && !c.expired;
  if (/age 0-17/i.test(t)) ok = ok && c.age != null && c.age < 18;
  if (/age >17/i.test(t)) ok = ok && (c.age == null || c.age >= 18);
  return ok;
};
// Non-severity conditions only: can any DRG of this range fit the case?
const rangeFits = (d, r, c) => range(r).some((n) => d.drgs[n] && [0, 1, 2].some((sev) => fits(d.drgs[n].title, { ...c, sev })));

// Severity of the secondary diagnoses for a DRG family: every code with its level and why it did
// (not) count.
const severity = (d, pdx, sdx, fam, c) => {
  const excl = Object.entries(d.drgExcl).find(([k]) => k.split(',').some((r) => r === fam || range(r).some((n) => range(fam).includes(n))));
  const famExcl = excl ? new Set(excl[1].split(',')) : null;
  let sev = 0;
  const codes = sdx.map((x) => {
    const code = norm(x.code);
    const entry = d.cc[code];
    if (!entry) return { code, level: 0 };
    const [lev, hac, coll] = entry.split('|');
    const level = lev === 'MCC' ? 2 : 1;
    let reason = '';
    if (collection(d, coll).has(pdx)) reason = 'Excluded by the principal diagnosis';
    else if (c.expired && d.alive.has(code)) reason = 'Counts only when the patient is discharged alive';
    else if (hac && R.hacPoa.includes(String(x.poa || '').toUpperCase())) reason = `Hospital-acquired condition (HAC ${hac}) not present on admission`;
    else if (famExcl && famExcl.has(code)) reason = `Excluded from severity in DRGs ${fam}`;
    if (!reason) sev = Math.max(sev, level);
    return { code, level, hac: hac || '', counted: !reason, reason };
  });
  return { sev, codes };
};

const pickDrg = (d, fam, c) => {
  const list = range(fam).filter((n) => d.drgs[n]);
  return list.find((n) => fits(d.drgs[n].title, c)) || list[list.length - 1];
};

// One grouping. input: { pdx, sdx: [{ code, poa }], pcs: [code], disp, age, discharge, version }
const groupOnce = (d, input) => {
  const pdx = norm(input.pdx);
  const sdx = (input.sdx || []).filter((x) => x && x.code && norm(x.code) !== pdx);
  const pcs = [...new Set((input.pcs || []).map(norm).filter(Boolean))];
  const disp = String(input.disp || '').match(/^\s*(\d{1,2})/);
  const c = {
    age: input.age == null || input.age === '' ? null : Number(input.age),
    expired: !!disp && disp[1].padStart(2, '0') === R.expiredDisposition,
    mv: pcs.includes(R.mvProcedure),
  };
  if (!pdx) return { drg: '999', reason: 'No principal diagnosis' };
  const entries = pairs(d.dx[pdx]);
  if (!entries.length) return { drg: '999', reason: `${input.pdx} is not valid as a principal diagnosis (no MS-DRG assignment)` };
  const hiv = [pdx, ...sdx.map((x) => norm(x.code))].some((x) => x === 'B20');
  const usable = entries.filter(([m]) => (m === '15' ? c.age === 0 : m === '25' ? hiv : m !== '24'));
  const mdc = (usable[0] || entries[0])[0];

  // Procedures: every surgical class they reach in an MDC (clusters must be complete).
  const have = new Set(pcs);
  const classesIn = (m) => {
    const found = new Set();
    pcs.forEach((p) => {
      const [flag, targets] = (d.proc[p] || '#').split('#');
      pairs(targets).forEach(([pm, r]) => {
        if (pm !== m) return;
        const key = `${pm}:${r}`;
        if (flag.includes('+')) {
          const inCluster = (d.clusterOf.get(p) || []).filter((cl) => cl.targets.includes(key));
          if (inCluster.length && !inCluster.some((cl) => cl.codes.every((x) => have.has(x)))) return;
        }
        if (m !== '00' && d.dxDefined.has(key) && !pairs(d.dx[pdx]).some(([dm, dr]) => `${dm}:${dr}` === key)) return;
        found.add(r);
      });
    });
    return found;
  };
  const highest = (m, found) => (d.hierarchy[m] || []).find((r) => found.has(r) && rangeFits(d, r, c)) || [...found][0];

  let fam = null;
  let kind = 'medical';
  const pre = [...classesIn('00')].filter((r) => R.preMdcClasses.includes(r));
  if (pre.length) {
    fam = highest('00', new Set(pre));
    kind = 'surgical';
  }
  if (!fam) {
    const found = classesIn(mdc);
    if (found.size) {
      fam = highest(mdc, found);
      kind = 'surgical';
    }
  }
  const orCodes = pcs.filter((p) => (d.proc[p] || '').startsWith('O'));
  if (!fam && orCodes.length) {
    // An O.R. procedure unrelated to the principal diagnosis's MDC.
    fam = orCodes.every((p) => d.nonExt.has(p)) ? '987-989' : '981-983';
    kind = 'unrelated';
  }
  if (!fam) {
    const med = usable.filter(([m, r]) => m === mdc && d.drgs[range(r)[0]] && d.drgs[range(r)[0]].type === 'M');
    const ok = med.find(([, r]) => rangeFits(d, r, c)) || med[0] || usable[0] || entries[0];
    fam = ok[1];
  }
  const sv = severity(d, pdx, sdx, fam, c);
  const drg = pickDrg(d, fam, { ...c, sev: sv.sev });
  return { drg, fam, mdc: d.drgs[drg] && d.drgs[drg].mdc !== '00' ? d.drgs[drg].mdc : mdc, kind, sev: sv.sev, codes: sv.codes, orCodes };
};

const describe = (d, r) => {
  const info = d.drgs[r.drg] || {};
  return { drg: r.drg, title: info.title || '', weight: info.weight ?? null, gmlos: info.gmlos ?? null, amlos: info.amlos ?? null };
};

// The full result for the workspace: DRG, MDC, type, weights, the codes that set the severity, the
// DRG family (impact meter), the DRG without each driver, what-if principal diagnoses, warnings.
const group = (input) => {
  const v = input.version ? MSDRG_VERSIONS.find((x) => x.version === input.version) : versionFor(input.discharge);
  if (!v || !fs.existsSync(fileOf(v.version))) return { available: false };
  const d = load(v.version);
  const r = groupOnce(d, input);
  const info = d.drgs[r.drg] || {};
  const out = {
    available: true,
    version: v.version,
    fy: v.fy,
    ...describe(d, r),
    mdc: r.mdc || '',
    mdcTitle: (r.mdc && d.mdcNames[r.mdc]) || (r.mdc === '00' ? 'Pre-MDC' : ''),
    type: !info.type ? '' : info.type === 'M' ? 'Medical' : r.kind === 'unrelated' ? 'Surgical (unrelated O.R. procedure)' : 'Surgical',
    postAcute: !!info.postAcute,
    severity: SEVERITY_LABELS[r.sev || 0],
    reason: r.reason || '',
    codes: (r.codes || []).map((x) => ({ ...x, label: SEVERITY_LABELS[x.level] })),
    family: r.fam ? range(r.fam).filter((n) => d.drgs[n]).map((n) => ({ ...describe(d, { drg: n }), current: n === r.drg })) : [],
    impact: [],
    whatIf: [],
    warnings: [],
  };
  if (!r.fam) return out;
  // Each counted CC / MCC: the DRG without it (impact meter "remove → drops to …").
  out.impact = out.codes
    .filter((x) => x.counted)
    .map((x) => {
      const w = groupOnce(d, { ...input, sdx: input.sdx.filter((s) => norm(s.code) !== x.code) });
      return { code: x.code, label: x.label, without: w.drg, changes: w.drg !== r.drg };
    });
  // Secondary codes that could also be principal: the DRG each would give (learning aid only).
  out.whatIf = (input.sdx || [])
    .filter((x) => d.dx[norm(x.code)] && !/^[V-Z]/.test(norm(x.code))) // not external causes / status codes
    .slice(0, R.maxWhatIf)
    .map((x) => {
      const w = groupOnce(d, { ...input, pdx: x.code, sdx: [{ code: input.pdx, poa: input.pdxPoa }, ...input.sdx.filter((s) => s !== x)] });
      return { pdx: norm(x.code), ...describe(d, w) };
    })
    .filter((w) => w.drg !== '999');
  const disp = (String(input.disp || '').match(/^\s*(\d{1,2})/) || [])[1];
  if (info.postAcute && disp && R.postAcuteDispositions.includes(disp.padStart(2, '0')))
    out.warnings.push(`Post-acute transfer DRG with disposition ${disp.padStart(2, '0')}: payment may be reduced when the stay is shorter than the GMLOS.`);
  if (input.los != null && info.gmlos && input.los > info.gmlos * R.longStayFactor)
    out.warnings.push(`Length of stay ${input.los} days is far above the GMLOS (${info.gmlos}). Check the documentation for complications or comorbidities.`);
  return out;
};

// A chart's coded work as grouper input. work: { dx: [{ code, poa }] (first = principal),
// pcs: [code | { code }], disp, admitDx }. Age, discharge date (→ version) and LOS come from the chart.
const DAY = 24 * 60 * 60 * 1000;
const chartInput = (chart, work = {}) => {
  const e = chart.encounter || {};
  const dx = (work.dx || []).filter((x) => x && x.code);
  const a = Date.parse(e.admit);
  const b = Date.parse(e.discharge);
  return {
    pdx: dx.length ? dx[0].code : '',
    pdxPoa: dx.length ? dx[0].poa || '' : '',
    sdx: dx.slice(1).map((x) => ({ code: x.code, poa: x.poa || '' })),
    pcs: (work.pcs || []).map((p) => (typeof p === 'string' ? p : p && p.code)).filter(Boolean),
    disp: work.disp || '',
    admitDx: work.admitDx || '',
    age: chart.patient && chart.patient.age,
    discharge: e.discharge || e.dos || '',
    los: !Number.isNaN(a) && !Number.isNaN(b) && b >= a ? Math.round((b - a) / DAY) : e.los ?? null,
  };
};
const groupChart = (chart, work = {}) => {
  const input = chartInput(chart, work);
  return input.pdx ? group(input) : { available: true, empty: true };
};

// Title and weights of one MS-DRG number in the version for a discharge date (null without data).
const drgInfo = (drg, discharge) => {
  const v = versionFor(discharge);
  const n = String(drg || '').trim().padStart(3, '0');
  if (!v || !/^\d{3}$/.test(n)) return null;
  const d = load(v.version);
  return d.drgs[n] ? { ...describe(d, { drg: n }), version: v.version } : null;
};

module.exports = { group, groupChart, chartInput, drgInfo, versionFor, norm, loadGrouper: load, grouperFile: fileOf };
