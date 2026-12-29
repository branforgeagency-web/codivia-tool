import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { get } from '../services/apiHelper.js';

/**
 * A server-paged list from a GET endpoint that answers { results, page, limit, totalResults, ... }.
 *
 *   const list = useApiList(ADMIN_STUDENTS, { params: { status, search }, reloadKey: version });
 *   list.results / list.data (whole response: filters, statistics…) / list.loading / list.error
 *   <Pagination {...list.pagerProps} itemLabel="students" />
 *
 * - Sends ?page=&limit= with the params; 10 rows per page unless `limit` is given.
 * - The pager uses the API's own `limit`, `totalPages` and `totalResults`.
 * - Starts on `initialPage` (e.g. from the address bar), else page 1.
 * - Goes back to page 1 when `params` change; empty / undefined params are left out of the URL.
 * - list.switching: true while the rows of a new filter / page are on their way.
 * - Re-fetches when `reloadKey` changes, or on list.reload().
 */
export function useApiList(endpoint, { params = {}, limit = 10, initialPage = 1, reloadKey, enabled = true } = {}) {
  const [page, setPage] = useState(Math.max(1, Number(initialPage) || 1));
  const [data, setRows] = useState(null);
  const [shown, setShown] = useState(''); // the filters + page `data` belongs to
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  const clean = useMemo(
    () => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(params)],
  );
  const paramsKey = JSON.stringify(clean);
  const lastParams = useRef(paramsKey);
  // Pages already fetched, so going back is instant (then refreshed quietly). Emptied on reload.
  const cache = useRef(new Map());
  const generation = useRef(0); // bumped on reload, so a late background fetch can't refill old data
  const keyOf = (p) => JSON.stringify([endpoint, paramsKey, p, limit]);
  const current = keyOf(page);
  const setData = (key, r) => {
    setRows(r);
    setShown(key);
  };
  useEffect(() => {
    cache.current.clear();
    generation.current += 1;
  }, [reloadKey, tick]);

  // New filter / search: back to page 1 (not on mount, so `initialPage` is kept).
  useEffect(() => {
    if (lastParams.current === paramsKey) return;
    lastParams.current = paramsKey;
    setPage(1);
  }, [paramsKey]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const fetchPage = (p) => get(endpoint, { params: { ...clean, page: p, limit } });
    // Next / previous page in the background, so the pager's arrows answer at once.
    const gen = generation.current;
    const prefetch = (r) =>
      [page + 1, page - 1]
        .filter((p) => p >= 1 && p <= (r.totalPages || 1) && !cache.current.has(keyOf(p)))
        .forEach((p) =>
          fetchPage(p)
            .then((x) => gen === generation.current && cache.current.set(keyOf(p), x))
            .catch(() => {}),
        );
    const cached = cache.current.get(keyOf(page));
    if (cached) setData(current, cached);
    setLoading(!cached);
    setError('');
    fetchPage(page)
      .then((r) => {
        if (cancelled) return;
        // Past the last page (rows were removed): jump back to the last one.
        if (r.totalPages && page > r.totalPages) return setPage(r.totalPages);
        cache.current.set(keyOf(page), r);
        setData(current, r);
        prefetch(r);
      })
      .catch((e) => !cancelled && !cached && setError(e.message || 'Could not load data.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, paramsKey, page, limit, reloadKey, tick, enabled]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  const stale = !!data && shown !== current; // the rows are still the ones of the filter before

  return {
    data,
    stale,
    switching: stale && !error, // a new filter, search or page is loading (components/ui/ListLoading.jsx)
    results: (data && data.results) || [],
    total: (data && data.totalResults) || 0,
    loading,
    error,
    page,
    setPage,
    reload,
    totalPages: (data && data.totalPages) || 1,
    pagerProps: {
      page,
      pageSize: (data && data.limit) || limit,
      total: (data && data.totalResults) || 0,
      totalPages: data && data.totalPages,
      onPageChange: setPage,
      loading: loading && !!data, // a page change (the first load has the page's own loader)
    },
  };
}
