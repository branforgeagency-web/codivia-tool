import { useEffect, useState } from 'react';
import { ListLoading } from '../../components/ui/ListLoading.jsx';
import { PurchaseTable, formatMoney } from '../../components/purchases/PurchaseTable.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { StatTile, StatTiles } from '../../components/ui/StatTile.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { get } from '../../services/apiHelper.js';
import { errorText } from '../../utils/apiError.js';
import { ADMIN_PURCHASES, ADMIN_PURCHASES_META } from '../../services/endpoints.js';

// ---- Admin: Purchases page (route /admin/purchases). Packages bought on the home site (Razorpay).
// Read-only. Data: GET /admin/purchases (state tabs, package, search, paged); options + wording from GET /admin/purchases/meta. ----

const ICON = {
  cart: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  check: 'M20 6 9 17l-5-5',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  rupee: 'M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
};

const Svg = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
    <path d={d} />
  </svg>
);

export default function PurchasesPage() {
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [state, setState] = useState('all');
  const [packageId, setPackageId] = useState('');
  const [query, setQuery] = useState('');
  const [version, setVersion] = useState(0);
  const search = useDebounced(query.trim());

  useEffect(() => {
    let live = true;
    get(ADMIN_PURCHASES_META)
      .then((m) => live && setMeta(m))
      .catch((e) => live && setMetaError(errorText(e, 'Could not load purchases.')));
    return () => {
      live = false;
    };
  }, [version]);

  const list = useApiList(ADMIN_PURCHASES, {
    params: { state, packageId, search },
    limit: meta ? meta.limits.defaultLimit : 20,
    reloadKey: version,
    enabled: !!meta,
  });

  if (metaError) {
    return (
      <div className="cvx-msg err" role="alert">
        {metaError}
      </div>
    );
  }
  if (!meta) return <PageLoader variant="inline" label="Loading purchases" />;

  const stats = (list.data && list.data.statistics) || { all: 0, active: 0, expired: 0, refunded: 0, revenue: 0 };
  const filters = (list.data && list.data.filters) || meta.filters.map((f) => ({ ...f, count: 0 }));

  return (
    <div className="ad pu-page">
      <div className="page-head sc-head">
        <div>
          <h1>{meta.text.title}</h1>
          <p>{meta.text.subtitle}</p>
        </div>
        <div className="sc-head-acts">
          <button type="button" className="sc-ghost" onClick={() => setVersion((v) => v + 1)} disabled={list.loading}>
            <Svg d={ICON.refresh} size={16} /> {list.loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <StatTiles>
        <StatTile lead icon={ICON.cart} label="Purchases" value={stats.all} caption="paid + refunded" />
        <StatTile icon={ICON.check} label="Active" value={stats.active} caption="access open" />
        <StatTile icon={ICON.clock} label="Expired" value={stats.expired} caption={`${stats.refunded} refunded`} />
        <StatTile icon={ICON.rupee} label="Revenue" value={formatMoney(stats.revenue, meta.currency)} caption="refunds excluded" />
      </StatTiles>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Purchase status">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={state === f.key} className={state === f.key ? 'on' : ''} onClick={() => setState(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <div className="pu-tools">
          <select className="pu-select" value={packageId} onChange={(e) => setPackageId(e.target.value)} aria-label="Package">
            <option value="">All packages</option>
            {meta.packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.dept ? ` (${p.dept})` : ''}
              </option>
            ))}
          </select>
          <label className="ad-search">
            <Svg d={ICON.search} size={16} />
            <span className="sr-only">Search purchases</span>
            <input type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder={meta.text.searchPlaceholder} />
          </label>
        </div>
      </div>

      <ListLoading list={list} label="Loading purchases…">
        {list.error ? (
          <div className="cvx-msg err" role="alert">
            {list.error}
          </div>
        ) : !list.data ? (
          <PageLoader variant="inline" label="Loading purchases" />
        ) : (
          <>
            <PurchaseTable
              rows={list.results}
              withUser
              states={meta.states}
              currency={meta.currency}
              text={meta.text}
              pagination={false}
            />
            {list.results.length > 0 && <Pagination {...list.pagerProps} itemLabel="purchases" />}
          </>
        )}
      </ListLoading>
    </div>
  );
}
