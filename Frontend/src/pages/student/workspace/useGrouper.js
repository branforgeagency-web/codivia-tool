import { useEffect, useRef, useState } from 'react';
import { post } from '../../../services/apiHelper.js';
import { MY_CHART_GROUP } from '../../../services/endpoints.js';

// Live CODIVIA Grouper (inpatient facility charts): regroups shortly after the codes, POA or
// disposition change. `on` is false when the chart hides the grouper (assessment) or is not inpatient.
const WAIT = 300;

export function useGrouper(dept, chartId, draft, on, principal) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  let key = '';
  if (on && draft) {
    const pdx = draft.dx.find((x) => x.cls === principal);
    key = JSON.stringify({
      // Principal first, then the secondary diagnoses in sequence order.
      dx: pdx
        ? [pdx, ...draft.dx.filter((x) => x !== pdx)].map((x) => ({
            code: x.code,
            poa: x.poa || '',
          }))
        : [],
      pcs: draft.pcs.map((p) => p.code),
      disp: (draft.abs && draft.abs.disp) || '',
      admitDx: (draft.abs && draft.abs.admitDx) || '',
    });
  }
  useEffect(() => {
    const n = ++seq.current;
    if (!key) {
      setResult(null);
      setBusy(false);
      return undefined;
    }
    setBusy(true);
    const t = setTimeout(() => {
      post(MY_CHART_GROUP(dept, chartId), JSON.parse(key))
        .then((r) => n === seq.current && setResult(r))
        .catch(() => n === seq.current && setResult({ available: false, failed: true }))
        .finally(() => n === seq.current && setBusy(false));
    }, WAIT);
    return () => clearTimeout(t);
  }, [dept, chartId, key]);
  return { result, busy };
}

// Grouper result → { CODE: { label, counted, reason } } for the CC / MCC badges.
export const severityMap = (g) =>
  Object.fromEntries(((g && g.codes) || []).filter((c) => c.level > 0).map((c) => [c.code, c]));

export const drgText = (g) => (g && g.drg ? `${g.drg} — ${g.title}` : '');
