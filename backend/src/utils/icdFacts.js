// Facts about one complete ICD-10-CM code for the builder's code report: CC/MCC, MDC + MS-DRGs as
// principal diagnosis (MS-DRG data) and Medicare Code Editor flags (MCE lists). Latest installed version.
const fs = require('fs');
const { ICD_BOOK_TEXT } = require('../config/icdBook');
const { SEVERITY_LABELS } = require('../config/msdrg');
const { versionFor, norm, loadGrouper, grouperFile } = require('./msdrgGrouper');
const { loadMce, mceFile } = require('./mce');

const codeFacts = (code) => {
  const v = versionFor('');
  if (!v || !fs.existsSync(grouperFile(v.version))) return null;
  const c = norm(code);
  const d = loadGrouper(v.version);
  const [lev, hac] = (d.cc[c] || '').split('|');
  const level = lev === 'MCC' ? 2 : lev ? 1 : 0;
  // "09:604-605|24:963-965" → the first pair is the MDC the code groups to
  const byMdc = new Map();
  (d.dx[c] || '')
    .split('|')
    .filter(Boolean)
    .forEach((p) => {
      const [mdc, r] = p.split(':');
      if (!byMdc.has(mdc)) byMdc.set(mdc, { mdc, title: d.mdcNames[mdc] || ICD_BOOK_TEXT.build.facts.mdcNames[mdc] || '', drgs: [] });
      rangeOf(r).forEach((n) => {
        const e = byMdc.get(mdc);
        if (d.drgs[n] && !e.drgs.some((x) => x.drg === n)) e.drgs.push({ drg: n, title: d.drgs[n].title });
      });
    });
  const principal = [...byMdc.values()];
  const flags = [];
  if (fs.existsSync(mceFile(v.version))) {
    const L = loadMce(v.version);
    Object.entries(ICD_BOOK_TEXT.codeFlags).forEach(([key, f]) => {
      if (L[key] && L[key].has && L[key].has(c)) flags.push({ key, ...f });
    });
  }
  return { version: v.version, severity: { level, label: SEVERITY_LABELS[level], hac: hac || '' }, principal, flags };
};

const rangeOf = (r) => {
  const [a, b] = r.split('-');
  const out = [];
  for (let n = Number(a); n <= Number(b || a); n++) out.push(String(n).padStart(3, '0'));
  return out;
};

module.exports = { codeFacts };
