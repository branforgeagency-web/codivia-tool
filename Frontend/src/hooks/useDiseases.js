import { useCallback, useEffect, useState } from 'react';
import { get } from '../services/apiHelper.js';
import { ADMIN_DISEASES } from '../services/endpoints.js';
import { errorText } from '../utils/apiError.js';

// Admin: the systems and diseases of one department (GET /admin/diseases?dept=).
// { data: { department, systems: [{ id, name, pools, isGeneral }], results: [{ id, name, system, pools, drafts }], general, limits } | null, error, reload }
// data is null until the list of this department is here, so another department's list is never shown.
export function useDiseases(dept, reloadKey) {
  const [state, setState] = useState({ dept: '', data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!dept) return undefined;
    let live = true;
    get(ADMIN_DISEASES, { params: { dept } })
      .then((data) => live && setState({ dept, data, error: '' }))
      .catch((e) => live && setState({ dept, data: null, error: errorText(e, 'Could not load the diseases.') }));
    return () => {
      live = false;
    };
  }, [dept, tick, reloadKey]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.dept === dept;
  return { data: current ? state.data : null, error: current ? state.error : '', reload };
}
