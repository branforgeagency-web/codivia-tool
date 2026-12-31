import { useCallback, useEffect, useState } from 'react';
import { ListLoading } from '../../../components/ui/ListLoading.jsx';
import { PurchaseState, formatDate, formatMoney } from '../../../components/purchases/PurchaseTable.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { DataTable } from '../../../components/ui/DataTable.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { Pagination } from '../../../components/ui/Pagination.jsx';
import { StatTile, StatTiles } from '../../../components/ui/StatTile.jsx';
import { useApiList } from '../../../hooks/useApiList.js';
import { useDebounced } from '../../../hooks/useDebounced.js';
import { del, get, patch } from '../../../services/apiHelper.js';
import { ADMIN_COUPON, ADMIN_COUPON_STATUS, ADMIN_COUPONS, ADMIN_COUPONS_META } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { CouponForm } from './CouponForm.jsx';
import './coupons.css';

// ---- Admin: Coupons page (route /admin/coupons). Discount codes for packages and charts.
// Data: GET /admin/coupons (state tabs, search, paged); types, limits and wording from GET /admin/coupons/meta. ----

const ICON = {
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  check: 'M20 6 9 17l-5-5',
  cart: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  rupee: 'M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10',
};

const datesOf = (c) => {
  if (!c.startsAt && !c.endsAt) return 'No expiry';
  if (!c.endsAt) return `From ${formatDate(c.startsAt)}, no expiry`;
  return c.startsAt ? `${formatDate(c.startsAt)} – ${formatDate(c.endsAt)}` : `Until ${formatDate(c.endsAt)}`;
};

export default function CouponsPage() {
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [state, setState] = useState('all');
  const [query, setQuery] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { type: 'form' | 'status' | 'delete', coupon }
  const search = useDebounced(query.trim());

  const loadMeta = useCallback(() => {
    setMetaError('');
    get(ADMIN_COUPONS_META)
      .then(setMeta)
      .catch((e) => setMetaError(errorText(e, 'Could not load the coupons.')));
  }, []);
  useEffect(loadMeta, [loadMeta]);

  const list = useApiList(ADMIN_COUPONS, { params: { state, search }, limit: meta ? meta.limits.defaultLimit : 20, reloadKey: version, enabled: Boolean(meta) });

  if (metaError) return <ErrorState title="Couldn't load coupons" message={metaError} onRetry={loadMeta} />;
  if (!meta) return <PageLoader variant="inline" label="Loading coupons" />;

  const reload = () => setVersion((v) => v + 1);
  const close = () => setModal(null);
  const open = (type, coupon = null) => setModal({ type, coupon });
  const money = (n) => formatMoney(n, meta.currency);
  const stats = (list.data && list.data.statistics) || { all: 0, active: 0, uses: 0, discountGiven: 0 };
  const filters = (list.data && list.data.filters) || meta.filters.map((f) => ({ ...f, count: 0 }));
  const current = modal && modal.coupon;

  const columns = [
    {
      key: 'code',
      header: 'Code',
      render: (c) => (
        <div className="pu-user">
          <b className="co-code">{c.code}</b>
          {c.note && <span>{c.note}</span>}
        </div>
      ),
    },
    {
      key: 'value',
      header: 'Discount',
      render: (c) => (
        <div className="pu-user">
          <b>{c.type === 'percent' ? `${c.value}%` : money(c.value)}</b>
          {c.minAmount && <span>on orders from {money(c.minAmount)}</span>}
        </div>
      ),
    },
    { key: 'dates', header: 'Dates', render: datesOf },
    {
      key: 'uses',
      header: 'Used',
      render: (c) => (
        <div className="pu-user">
          <b>{c.maxUses ? `${c.uses} of ${c.maxUses}` : c.uses}</b>
          {c.maxUses && c.uses >= c.maxUses && <span>Fully used</span>}
          <span>{c.maxUsesPerStudent ? `${c.maxUsesPerStudent} per student` : 'no limit per student'}</span>
        </div>
      ),
    },
    { key: 'given', header: 'Discount given', align: 'right', render: (c) => money(c.discountGiven) },
    { key: 'state', header: 'Status', render: (c) => <PurchaseState state={c.state} states={meta.states} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (c) => (
        <div className="co-acts">
          <button type="button" onClick={() => open('form', c)} title="Edit" aria-label={`Edit ${c.code}`}>
            <i className="bi bi-pencil" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => open('status', c)} title={c.isActive ? 'Disable' : 'Enable'} aria-label={`${c.isActive ? 'Disable' : 'Enable'} ${c.code}`}>
            <i className={'bi ' + (c.isActive ? 'bi-toggle-on' : 'bi-toggle-off')} aria-hidden="true" />
          </button>
          <button type="button" className="danger" onClick={() => open('delete', c)} title="Delete" aria-label={`Delete ${c.code}`}>
            <i className="bi bi-trash" aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="ad co-page">
      <div className="page-head sc-head">
        <div>
          <h1>{meta.text.title}</h1>
          <p>{meta.text.subtitle}</p>
        </div>
        <div className="sc-head-acts">
          <button type="button" className="sc-ghost" onClick={reload} disabled={list.loading}>
            <i className="bi bi-arrow-clockwise" aria-hidden="true" /> {list.loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="dc-action" onClick={() => open('form')}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> New coupon
          </button>
        </div>
      </div>

      <StatTiles>
        <StatTile lead icon={ICON.tag} label="Coupons" value={stats.all} caption="not deleted" />
        <StatTile icon={ICON.check} label="Active" value={stats.active} caption="can be used now" />
        <StatTile icon={ICON.cart} label="Times used" value={stats.uses} caption="paid orders" />
        <StatTile icon={ICON.rupee} label="Discount given" value={money(stats.discountGiven)} caption="on paid orders" />
      </StatTiles>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Coupon status">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={state === f.key} className={state === f.key ? 'on' : ''} onClick={() => setState(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <label className="ad-search">
          <i className="bi bi-search" aria-hidden="true" />
          <span className="sr-only">Search coupons</span>
          <input type="search" value={query} maxLength={meta.limits.search} onChange={(e) => setQuery(e.target.value)} placeholder="Search code or note" />
        </label>
      </div>

      <ListLoading list={list} label="Loading coupons…">
        {list.error && !list.data ? (
          <ErrorState variant="inline" title="Couldn't load the coupons" message={list.error} onRetry={list.reload} />
        ) : !list.data ? (
          <PageLoader variant="inline" label="Loading coupons" />
        ) : (
          <>
            <DataTable
              className={'pu-table' + (list.pagerProps.loading ? ' fading' : '')}
              columns={columns}
              data={list.results}
              pagination={false}
              emptyMessage={stats.all ? 'No coupons found. Try another search or filter.' : meta.text.empty}
            />
            {list.results.length > 0 && <Pagination {...list.pagerProps} itemLabel="coupons" />}
          </>
        )}
      </ListLoading>

      {modal && modal.type === 'form' && <CouponForm coupon={current} meta={meta} onClose={close} onSaved={reload} />}
      {modal && modal.type === 'status' && (
        <ConfirmDialog
          title={current.isActive ? 'Disable coupon' : 'Enable coupon'}
          subtitle={current.code}
          tone={current.isActive ? 'warn' : 'ok'}
          warning={
            <>
              Students {current.isActive ? 'can no longer' : 'can again'} use <b>{current.code}</b>. Orders already paid do not change.
            </>
          }
          confirmLabel={current.isActive ? 'Disable' : 'Enable'}
          busyLabel="Saving…"
          onConfirm={() => patch(ADMIN_COUPON_STATUS(current.id), { isActive: !current.isActive })}
          onDone={reload}
          onClose={close}
        />
      )}
      {modal && modal.type === 'delete' && (
        <ConfirmDialog
          title="Delete coupon"
          subtitle={current.code}
          tone="danger"
          warning={
            <>
              <b>{current.code}</b> will be removed from this list and stop working. Orders already paid do not change.
            </>
          }
          confirmLabel="Delete coupon"
          busyLabel="Deleting…"
          onConfirm={() => del(ADMIN_COUPON(current.id))}
          onDone={reload}
          onClose={close}
        />
      )}
    </div>
  );
}
