// Inpatient (IPDRG) score: the checks gradeWork made, weighted by rubric part (config/ipGrading.js).
// Secondary diagnoses split into CC / MCC capture and other secondaries by the CODIVIA Grouper: key
// codes by their level under the key's principal diagnosis, extra codes under the student's.
const { IP_RUBRIC } = require('../config/ipGrading');
const { groupChart, drgInfo, norm } = require('./msdrgGrouper');

// Parts that count as fully correct when there was nothing to code and nothing was coded.
const FULL_WHEN_EMPTY = new Set(['ccmcc', 'sdx', 'pcs']);
const round1 = (n) => Math.round(n * 10) / 10;

const drivers = (g) => new Set(((g && g.available && g.codes) || []).filter((c) => c.level > 0 && c.counted).map((c) => c.code));

const scoreInpatient = (chart, sub, { checks, pKey, expectedDx, pcsKey, drgKey, firstAt }) => {
  const dx = (sub.dx || []).filter((d) => d.code);
  const pdx = firstAt >= 0 ? dx[firstAt] : null;
  const keyG = pKey
    ? groupChart(chart, {
        dx: [pKey, ...expectedDx.filter((k) => k !== pKey)].map((k) => ({ code: k.code, poa: k.poa || '' })),
        pcs: pcsKey.map((k) => k.code),
        disp: (chart.keyMeta || {}).disp || '',
      })
    : null;
  const mineG = pdx ? groupChart(chart, { dx: [pdx, ...dx.filter((d) => d !== pdx)], pcs: sub.pcs || [], disp: sub.disp || '' }) : null;
  const keyCC = drivers(keyG);
  const mineCC = drivers(mineG);
  const keyCodes = new Set(expectedDx.map((k) => norm(k.code)));
  const partOf = (c) => {
    if (c.part !== 'sdx') return c.part;
    const isCC = keyCodes.has(c.code) ? keyCC.has(c.code) : mineCC.has(c.code);
    return isCC ? 'ccmcc' : 'sdx';
  };

  // MS-DRG: full marks for the audited DRG, partial for the same family at another severity.
  const mine = String(sub.drg || '').split(' — ')[0].trim();
  const family = (g) => ((g && g.available && g.family) || []).map((f) => f.drg);
  const fam = [family(keyG), family(mineG)].find((f) => drgKey && f.includes(drgKey.code)) || [];

  let got = 0;
  let max = 0;
  const parts = IP_RUBRIC.map((r) => {
    const own = checks.filter((c) => c.part && partOf(c) === r.key);
    let frac = null;
    if (r.key === 'drg') {
      if (drgKey) frac = mine === drgKey.code ? 1 : mine && fam.includes(mine) ? r.partial / r.weight : 0;
    } else if (own.length) frac = own.filter((c) => c.ok).length / own.length;
    else if (FULL_WHEN_EMPTY.has(r.key)) frac = 1;
    if (frac === null) return { key: r.key, label: r.label, weight: r.weight, earned: null };
    got += r.weight * frac;
    max += r.weight;
    return { key: r.key, label: r.label, weight: r.weight, earned: round1(r.weight * frac) };
  });

  const discharge = (chart.encounter || {}).discharge || (chart.encounter || {}).dos || '';
  const mineInfo = mine ? drgInfo(mine, discharge) : null;
  const keyInfo = drgKey ? drgInfo(drgKey.code, discharge) : null;
  return {
    accuracy: max ? Math.round((got / max) * 100) : 0,
    ip: {
      rubric: parts,
      drg: {
        mine,
        mineTitle: mineInfo ? mineInfo.title : '',
        mineWeight: mineInfo ? mineInfo.weight : null,
        key: drgKey ? drgKey.code : '',
        keyTitle: keyInfo ? keyInfo.title : (drgKey && drgKey.desc) || '',
        keyWeight: keyInfo ? keyInfo.weight : null,
        // What the student's codes group to (assessment charts: the DRG may have been picked by hand).
        grouped: mineG && mineG.available && mineG.drg ? mineG.drg : '',
        version: (mineInfo || keyInfo || {}).version || '',
        partial: !!(drgKey && mine && mine !== drgKey.code && fam.includes(mine)),
      },
    },
  };
};

module.exports = { scoreInpatient };
