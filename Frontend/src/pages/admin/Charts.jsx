import { mrnLabel } from '../../utils/mrn.js';
import { ListLoading } from '../../components/ui/ListLoading.jsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { DiseaseSelect } from '../../components/diseases/DiseaseSelect.jsx';
import { SystemSelect } from '../../components/diseases/SystemSelect.jsx';
import { DiseasesForm } from './components/DiseasesForm.jsx';
import { DataTable } from '../../components/ui/DataTable.jsx';
import { DeptCard } from '../../components/ui/DeptCard.jsx';
import { DeptIcon } from '../../components/ui/DeptIcon.jsx';
import { ElementTiles } from '../../components/ui/ElementTiles.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { SearchBox } from '../../components/ui/SearchBox.jsx';
import { StatTile, StatTiles } from '../../components/ui/StatTile.jsx';
import { useAdmin } from '../../context/AdminContext.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { del, get } from '../../services/apiHelper.js';
import { ADMIN_CHART, ADMIN_CHARTS, ADMIN_CHART_DEPARTMENTS } from '../../services/endpoints.js';
import { adminChartsPath, PATHS } from '../../routes/paths.js';

// ---- Admin: Browse Charts. Department cards (DeptCard), then the department's charts (DataTable) with a disease filter.
// Data: GET /admin/charts/departments (cards + statistics), GET /admin/charts (one department's
// charts, paged / sorted / filtered by the server), GET /admin/charts/:id (full record for View).
// Styles: .ad-* / .dc-* / .bc-* ----

// Table column -> API sortBy.
const SORT_FIELD = { title: 'position', patient: 'patient', difficulty: 'difficulty' };

const MAX_KEY_CODES = 4;

const ICON = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  files: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
  pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  back: 'M19 12H5M12 19l-7-7 7-7',
};

const Svg = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
    <path d={d} />
  </svg>
);

function Empty({ title, text }) {
  return (
    <div className="pg-empty">
      <span>
        <Svg d={ICON.inbox} size={24} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

// Difficulty split as one stacked bar. levels: [{ key, label }] from the server.
function LevelBar({ levels = [], counts, total }) {
  return (
    <div className="bc-levels">
      <div className="bc-bar" aria-hidden="true">
        {levels.map(({ key }) => (counts[key] ? <span key={key} className={key} style={{ width: (counts[key] / total) * 100 + '%' }} /> : null))}
      </div>
      <div className="bc-legend">
        {levels.map(({ key, label }) => (
          <span key={key}>
            <i className={key} />
            {label + ' ' + counts[key]}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------- screen 1: departments ----------
// GET /admin/charts/departments — 10 cards per page; group tabs, search and statistics from the server.
function DepartmentList({ reloadKey, onOpen }) {
  const [group, setGroup] = useState('all');
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());
  const list = useApiList(ADMIN_CHART_DEPARTMENTS, { params: { group, search }, reloadKey });
  const stats = list.data && list.data.statistics;
  const filters = (list.data && list.data.filters) || [];

  if (list.error && !list.data) return <div className="cvx-msg err" role="alert">{list.error}</div>;
  if (!stats) return <PageLoader label="Loading charts" />;

  return (
    <div className="ad">
      <div className="page-head">
        <h1>Browse Charts</h1>
        <p>Open a department to review its charts: read the record and check the answer key.</p>
      </div>

      <StatTiles>
        <StatTile lead icon={ICON.grid} label="Departments" value={stats.departments} caption={stats.specialty + ' specialty · ' + stats.setting + ' setting'} />
        <StatTile icon={ICON.files} label="Charts" value={stats.charts.toLocaleString()} caption="across all departments" />
        <StatTile icon={ICON.pen} label="Handwritten" value={stats.handwritten.toLocaleString()} caption="scanned-style records" />
        <StatTile icon={ICON.upload} label="Uploaded" value={stats.uploaded.toLocaleString()} caption="published by admins" />
      </StatTiles>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Department group">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={group === f.key} className={group === f.key ? 'on' : ''} onClick={() => setGroup(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name or key…" label="Search departments" />
      </div>

      <ListLoading list={list} label="Loading departments…">
        {list.results.length ? (
          <>
            <div className="ad-grid">
              {/* Alternating cards like the Departments page: orange project theme, then plain white. */}
              {list.results.map((d, i) => (
                <DeptCard
                  key={d.key}
                  className={i % 2 === 0 ? 'dc-brand' : ''}
                  deptKey={d.key}
                  name={d.name}
                  meta={d.key + ' · ' + d.groupLabel}
                  badge={{ label: d.charts.toLocaleString() + ' charts', tone: 'brand' }}
                  footer={
                    <button type="button" className="dc-action" onClick={() => onOpen(d)}>
                      Browse charts <span aria-hidden="true">→</span>
                    </button>
                  }
                >
                  <ElementTiles dept={d} setting={d.group === 'setting'} />
                  <LevelBar levels={list.data.levels} counts={d.levels} total={d.charts} />
                </DeptCard>
              ))}
            </div>
            <Pagination {...list.pagerProps} itemLabel="departments" />
          </>
        ) : (
          <Empty title="No departments found" text="Try another search or switch the group." />
        )}
      </ListLoading>
    </div>
  );
}

// ---------- screen 2: one department's charts, all of them or one disease's ----------
const CHART_COLUMNS = (onView, onEdit, onDelete) => [
  {
    key: 'title',
    header: 'Chart',
    sortable: true,
    sortValue: (c) => c.id,
    render: (c) => (
      <div className="bc-chart">
        <b title={c.title}>{c.title}</b>
        <span>
          {c.id}
          {c.mrn ? ' · ' + mrnLabel(c.mrn) : ''}
          {c.diseaseName ? ' · ' + c.diseaseName : ''}
          {c.handwritten ? <em className="bc-tag hw">Handwritten</em> : null}
          {c.uploaded ? <em className="bc-tag up">Uploaded</em> : null}
        </span>
      </div>
    ),
  },
  {
    key: 'patient',
    header: 'Patient',
    sortable: true,
    sortValue: (c) => c.patient.name,
    render: (c) => (
      <div className="bc-patient">
        {c.patient.name}
        <span>{c.patient.sex + ' · ' + c.patient.age + 'y'}</span>
      </div>
    ),
  },
  {
    key: 'answerKey',
    header: 'Answer Key',
    render: (c) => {
      const codes = (c.answerKey || []).map((a) => a.code);
      if (!codes.length) return <span style={{ fontSize: 12, color: 'var(--muted)' }}>None (AI scored)</span>;
      return (
        <div className="bc-codes" title={codes.join(', ')}>
          {codes.slice(0, MAX_KEY_CODES).map((code, i) => (
            <code key={code + i}>{code}</code>
          ))}
          {codes.length > MAX_KEY_CODES ? <span>{'+' + (codes.length - MAX_KEY_CODES)}</span> : null}
        </div>
      );
    },
  },
  {
    key: 'difficulty',
    header: 'Level',
    sortable: true,
    sortValue: (c) => c.difficulty, // sorted by the server
    render: (c) => <span className={'badge ' + c.difficulty}>{c.difficulty}</span>,
  },
  {
    key: 'action',
    header: '',
    align: 'right',
    render: (c) => (
      <span className="bc-acts">
        <button
          type="button"
          className="sc-ghost bc-view"
          onClick={(ev) => {
            ev.stopPropagation();
            onView(c);
          }}
        >
          View
        </button>
        {onEdit && (
          <button
            type="button"
            className="sc-ghost bc-view"
            title={'Edit ' + c.id}
            onClick={(ev) => {
              ev.stopPropagation();
              onEdit(c);
            }}
          >
            <i className="bi bi-pencil" aria-hidden="true" /> Edit
          </button>
        )}
        {c.uploaded && (
          <button
            type="button"
            className="sc-ghost bc-view bc-del"
            title={'Delete ' + c.id}
            aria-label={'Delete ' + c.id}
            onClick={(ev) => {
              ev.stopPropagation();
              onDelete(c);
            }}
          >
            <i className="bi bi-trash" aria-hidden="true" />
          </button>
        )}
      </span>
    ),
  },
];

// dk = department key; disease: '' = all of them, the server's first choice. Both live in the page address.
function DepartmentCharts({ dk, disease, setDisease, onBack, onView, onEdit }) {
  const [manage, setManage] = useState(false);
  const [level, setLevel] = useState('all');
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState(null); // { key, dir } from the table
  const [data, setData] = useState(null); // GET /admin/charts response
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Delete (uploaded charts only) asks first; a refusal from the server shows inside the dialog.
  const { refreshAll } = useAdmin();
  const [toDelete, setToDelete] = useState(null);
  const [reload, setReload] = useState(0);
  const columns = useMemo(() => CHART_COLUMNS(onView, onEdit, setToDelete), [onView, onEdit]);

  // New filter or search: back to page 1.
  useEffect(() => setPage(1), [level, disease, search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    get(ADMIN_CHARTS, {
      params: {
        dept: dk,
        disease: disease || undefined,
        status: level,
        search: search || undefined,
        sortBy: sort ? SORT_FIELD[sort.key] : 'position',
        order: sort ? sort.dir : 'asc',
        page,
        limit: pageSize,
      },
    })
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e.message || 'Could not load charts.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [dk, disease, level, search, sort, page, pageSize, reload]);

  // The chosen disease was deleted: back to all.
  const diseases = data ? data.diseases : [];
  useEffect(() => {
    if (disease && data && !data.diseases.some((d) => d.key === disease)) setDisease('');
  }, [disease, data, setDisease]);

  // Tab counts cover the whole disease; hide empty level tabs (the first one is "All").
  const tabs = (data ? data.filters : []).filter((f, i) => i === 0 || f.count > 0);
  const total = tabs[0] ? tabs[0].count : 0;

  const back = (
    <button type="button" className="bc-back" onClick={onBack}>
      <Svg d={ICON.back} size={16} /> Browse Charts
    </button>
  );
  if (!data)
    return (
      <div className="ad">
        {back}
        {error ? (
          <div className="cvx-msg err" role="alert">
            {error}
          </div>
        ) : (
          <PageLoader label="Loading charts" />
        )}
      </div>
    );
  const dept = data.department;

  return (
    <div className="ad">
      {back}

      <div className="bc-head">
        <span className="bc-head-ico">
          <DeptIcon dept={dk} />
        </span>
        <div>
          <h1>{dept.name}</h1>
          <p>{dk + ' · ' + dept.groupLabel + ' · ' + total.toLocaleString() + (total === 1 ? ' chart' : ' charts')}</p>
          <ElementTiles dept={dept} setting={dept.group === 'setting'} />
        </div>
        <button type="button" className="sc-ghost" onClick={() => setManage(true)}>
          Systems & diseases
        </button>
      </div>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Chart level">
          {tabs.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={level === f.key} className={level === f.key ? 'on' : ''} onClick={() => setLevel(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <SystemSelect className="ma-level ma-disease" aria-label="Filter charts by system" diseases={diseases} value={disease} onChange={setDisease} />
        <DiseaseSelect className="ma-level ma-disease" aria-label="Filter charts by disease" diseases={diseases} value={disease} onChange={setDisease} />
        <SearchBox value={query} onChange={setQuery} placeholder="Search MRN, title, ID, code, patient…" label="Search charts" />
      </div>

      {error && <div className="cvx-msg err" role="alert">{error}</div>}
      <div className="bc-table">
        <DataTable
          columns={columns}
          data={data ? data.results : []}
          rowKey="id"
          itemLabel="charts"
          loading={loading}
          serverSide
          totalCount={data ? data.totalResults : 0}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          pageSizeOptions={[10]}
          onPageSizeChange={setPageSize}
          onSortChange={setSort}
          onRowClick={onView}
          emptyMessage={total ? 'No charts match your search.' : 'There are no charts here yet.'}
        />
      </div>
      {manage && (
        <DiseasesForm
          dept={dept}
          onClose={() => setManage(false)}
          onView={(key) => {
            setManage(false);
            setLevel('all');
            setQuery('');
            setDisease(key);
          }}
          onChanged={() => {
            setReload((n) => n + 1);
            refreshAll();
          }}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title="Delete this chart?"
          subtitle={toDelete.id}
          tone="danger"
          warning={
            <>
              <b>{toDelete.title || toDelete.id}</b> will be taken out of the {dept.name} chart pool and deleted, together with its upload and
              original file, so students stop getting it. A chart that a student has already submitted cannot be deleted. This cannot be undone.
            </>
          }
          confirmLabel="Delete chart"
          busyLabel="Deleting…"
          onConfirm={() => del(ADMIN_CHART(toDelete.id))}
          onDone={() => {
            setReload((n) => n + 1);
            refreshAll();
          }}
          onClose={() => setToDelete(null)}
        />
      )}
    </div>
  );
}

export function AdminCharts({ onView, onEdit, version }) {
  const [params] = useSearchParams(); // ?dept=&disease= (adminChartsPath)
  const navigate = useNavigate();
  const dept = params.get('dept');
  const setDisease = useCallback((disease) => navigate(adminChartsPath(dept, disease), { replace: true }), [navigate, dept]);
  return dept ? (
    <DepartmentCharts
      key={dept}
      dk={dept}
      disease={params.get('disease') || ''}
      setDisease={setDisease}
      onBack={() => navigate(PATHS.adminCharts)}
      onView={onView}
      onEdit={onEdit}
    />
  ) : (
    <DepartmentList reloadKey={version} onOpen={(d) => navigate(adminChartsPath(d.key))} />
  );
}

// route: /admin/charts
export default function ChartsPage() {
  const { setBrowseChart, setNotice, version } = useAdmin();
  // The list leaves out the long record; View loads the whole chart.
  const view = useCallback(
    (c) =>
      get(ADMIN_CHART(c.id))
        .then(setBrowseChart)
        .catch((e) => setNotice({ tone: 'err', text: 'Could not open ' + c.id + ': ' + e.message })),
    [setBrowseChart, setNotice],
  );
  // Edit opens the chart in the Upload form (edit mode): /admin/upload?chart=ID.
  const navigate = useNavigate();
  const edit = useCallback((c) => navigate(PATHS.adminUpload + '?chart=' + encodeURIComponent(c.id)), [navigate]);
  return <AdminCharts onView={view} onEdit={edit} version={version} />;
}
