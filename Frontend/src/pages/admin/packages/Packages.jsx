import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { Pagination } from '../../../components/ui/Pagination.jsx';
import { StatTile, StatTiles } from '../../../components/ui/StatTile.jsx';
import { useDepartments } from '../../../context/SessionContext.jsx';
import { useApiList } from '../../../hooks/useApiList.js';
import { useDebounced } from '../../../hooks/useDebounced.js';
import { del, get, patch } from '../../../services/apiHelper.js';
import { ADMIN_PACKAGE, ADMIN_PACKAGES, ADMIN_PACKAGES_META, ADMIN_PACKAGE_STATUS } from '../../../services/endpoints.js';
import { Modal } from '../../../components/ui/Modal.jsx';
import { PackageAdminCard } from './PackageAdminCard.jsx';
import { PackageCard } from './PackageCard.jsx';
import { PackageForm } from './PackageForm.jsx';
import './packages.css';

// ---- Admin: Packages page (route /admin/packages). The pricing cards sold on the home page
// (separate project; it reads active ones from public GET /packages).
// Data: GET /admin/packages — status tabs, department, search, paged (cheapest first); options from GET /admin/packages/meta. ----

const ICON = {
  box: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.3 7 12 12l8.7-5M12 22V12',
  check: 'M20 6 9 17l-5-5',
  off: 'M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10',
  clip: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  plus: 'M12 5v14M5 12h14',
};

const Svg = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
    <path d={d} />
  </svg>
);

export default function PackagesPage() {
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [status, setStatus] = useState('all');
  const [dept, setDept] = useState('');
  const [query, setQuery] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null); // { type: 'form' | 'status' | 'delete', pkg }
  const search = useDebounced(query.trim());
  const departments = useDepartments();
  const deptList = useMemo(() => Object.values(departments).sort((a, b) => a.name.localeCompare(b.name)), [departments]);

  useEffect(() => {
    let live = true;
    get(ADMIN_PACKAGES_META)
      .then((m) => live && setMeta(m))
      .catch((e) => live && setMetaError(e.message || 'Could not load the package options.'));
    return () => {
      live = false;
    };
  }, []);

  const list = useApiList(ADMIN_PACKAGES, {
    params: { status, dept, search }, // server sorts by price, cheapest first
    limit: meta ? meta.limits.defaultLimit : 8,
    reloadKey: version,
    enabled: !!meta,
  });
  const reload = () => setVersion((v) => v + 1);
  const close = () => setModal(null);
  const stats = (list.data && list.data.statistics) || { packages: 0, active: 0, disabled: 0, activeCharts: 0 };
  const filters = (list.data && list.data.filters) || (meta ? meta.filters.map((f) => ({ ...f, count: 0 })) : []);

  if (metaError) {
    return (
      <div className="cvx-msg err" role="alert">
        {metaError}
      </div>
    );
  }
  if (!meta) return <PageLoader variant="inline" label="Loading packages" />;

  const add = () => setModal({ type: 'form', pkg: null });
  const disabling = modal && modal.type === 'status' && modal.pkg.status === 'active';

  return (
    <div className="ad pk-page">
      <div className="page-head sc-head">
        <div>
          <h1>Packages</h1>
          <p>Chart packs shown as pricing cards on the home page. Disabled packages stay here but are hidden from the home page.</p>
        </div>
        <div className="sc-head-acts">
          <button type="button" className="sc-ghost" onClick={reload} disabled={list.loading}>
            <Svg d={ICON.refresh} size={16} /> {list.loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="dc-action" onClick={add}>
            <Svg d={ICON.plus} size={16} /> New package
          </button>
        </div>
      </div>

      <StatTiles>
        <StatTile lead icon={ICON.box} label="Packages" value={stats.packages} caption="not deleted" />
        <StatTile icon={ICON.check} label="Active" value={stats.active} caption="on the home page" />
        <StatTile icon={ICON.off} label="Disabled" value={stats.disabled} caption="hidden" />
        <StatTile icon={ICON.clip} label="Charts on sale" value={stats.activeCharts.toLocaleString()} caption="across active packs" />
      </StatTiles>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Package status">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={status === f.key} className={status === f.key ? 'on' : ''} onClick={() => setStatus(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <div className="pk-tools">
          <select className="pk-select" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department">
            <option value="">All departments</option>
            {deptList.map((d) => (
              <option key={d.key} value={d.key}>
                {d.name}
              </option>
            ))}
          </select>
          <label className="ad-search">
            <Svg d={ICON.search} size={16} />
            <span className="sr-only">Search packages</span>
            <input type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Search name, badge…" />
          </label>
        </div>
      </div>

      {list.error ? (
        <div className="cvx-msg err" role="alert">
          {list.error}
        </div>
      ) : !list.data ? (
        <PageLoader variant="inline" label="Loading packages" />
      ) : list.results.length ? (
        <>
          <div className={'pa-grid' + (list.pagerProps.loading ? ' fading' : '')}>
            {list.results.map((p) => (
              <PackageAdminCard
                key={p.id}
                pkg={p}
                currency={meta.currency}
                onPreview={(pkg) => setModal({ type: 'preview', pkg })}
                onEdit={(pkg) => setModal({ type: 'form', pkg })}
                onToggleStatus={(pkg) => setModal({ type: 'status', pkg })}
                onDelete={(pkg) => setModal({ type: 'delete', pkg })}
              />
            ))}
          </div>
          <Pagination {...list.pagerProps} itemLabel="packages" />
        </>
      ) : (
        <div className="pg-empty">
          <span>
            <Svg d={ICON.inbox} size={24} />
          </span>
          {stats.packages === 0 ? (
            <>
              <h3>No packages yet</h3>
              <p>Create the first pricing card for the home page.</p>
              <button type="button" className="dc-action" onClick={add} style={{ marginTop: 12 }}>
                <Svg d={ICON.plus} size={16} /> New package
              </button>
            </>
          ) : (
            <>
              <h3>No packages found</h3>
              <p>Try another search or switch the filter.</p>
            </>
          )}
        </div>
      )}

      {modal && modal.type === 'preview' && (
        <Modal title="Home-page preview" subtitle={modal.pkg.name} onClose={close}>
          <div className="pa-preview">
            <PackageCard pkg={modal.pkg} currency={meta.currency} />
          </div>
        </Modal>
      )}
      {modal && modal.type === 'form' &&<PackageForm pkg={modal.pkg} meta={meta} onClose={close} onSaved={reload} />}
      {modal && modal.type === 'status' && (
        <ConfirmDialog
          title={disabling ? 'Disable package' : 'Enable package'}
          subtitle={modal.pkg.name}
          tone={disabling ? 'warn' : 'ok'}
          warning={
            disabling ? (
              <>
                <b>{modal.pkg.name}</b> will be hidden from the home page. You can enable it again any time.
              </>
            ) : (
              <>
                <b>{modal.pkg.name}</b> will show on the home page again.
              </>
            )
          }
          confirmLabel={disabling ? 'Disable' : 'Enable'}
          busyLabel="Saving…"
          onConfirm={() => patch(ADMIN_PACKAGE_STATUS(modal.pkg.id), { status: disabling ? 'disabled' : 'active' })}
          onDone={reload}
          onClose={close}
        />
      )}
      {modal && modal.type === 'delete' && (
        <ConfirmDialog
          title="Delete package"
          subtitle={modal.pkg.name}
          tone="danger"
          warning={
            <>
              <b>{modal.pkg.name}</b> will be removed from this list and the home page. To only hide it, disable it instead.
            </>
          }
          confirmLabel="Delete package"
          busyLabel="Deleting…"
          secondary={modal.pkg.status === 'active' ? { label: 'Disable instead', onClick: () => patch(ADMIN_PACKAGE_STATUS(modal.pkg.id), { status: 'disabled' }) } : undefined}
          onConfirm={() => del(ADMIN_PACKAGE(modal.pkg.id))}
          onDone={reload}
          onClose={close}
        />
      )}
    </div>
  );
}
