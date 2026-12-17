import { useEffect, useState } from 'react';
import { get } from '../../../services/apiHelper.js';
import { BILLING_META } from '../../../services/endpoints.js';

// Tabs, columns, wording and colours of the billing screens (GET /billing/meta).
// Fetched fresh by every screen that opens (it is small), never kept between screens: a kept
// copy from before a config change lacked new keys and crashed the page. Calls made at the
// same moment share one request.
let pending = null;

const fetchMeta = () => {
  pending =
    pending ||
    get(BILLING_META).finally(() => {
      pending = null;
    });
  return pending;
};

export function useBillingMeta() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    fetchMeta()
      .then((m) => live && setMeta(m))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, []);
  return { meta, error };
}
