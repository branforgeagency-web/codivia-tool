import { useState } from 'react';
import { ListLoading } from '../../components/ui/ListLoading.jsx';
import { useSearchParams } from 'react-router-dom';
import { StudentCard } from '../../components/admin/StudentCard.jsx';
import { AdminAuditors } from './Auditors.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { StatTile, StatTiles } from '../../components/ui/StatTile.jsx';
import { useAdmin } from '../../context/AdminContext.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { ADMIN_STUDENTS } from '../../services/endpoints.js';

// ---- Admin: Students. Cards: StudentCard. Styles: .ad-* / .dc-* / .sc-* in refinements.css ----
// Data: GET /admin/students — 10 cards per page; search, status tabs and statistics from the server.

const ICON = {
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  pulse: 'M22 12h-4l-3 9L9 3l-3 9H2',
  check: 'M20 6 9 17l-5-5',
  share: 'M16 3h5v5M21 3l-7 7M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
  refresh: 'M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6',
  layers: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  userPlus: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6',
};

const Svg = ({ d, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden={true}>
    <path d={d} />
  </svg>
);

export function AdminStudents({ reloadKey, onAllocate, onRefresh, onPerf, onBulk, onAdd, onEdit, onToggleStatus, tabs = null }) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());
  const list = useApiList(ADMIN_STUDENTS, { params: { status: filter, search }, reloadKey });
  const stats = (list.data && list.data.statistics) || { students: 0, active: 0, worked: 0, allocated: 0, unallocated: 0 };
  const filters = (list.data && list.data.filters) || [{ key: 'all', label: 'All students', count: 0 }];
  const loading = list.loading;

  return (
    <div className="ad">
      <div className="page-head sc-head">
        <div>
          <h1>Users</h1>
          <p>Students who registered or were added by an admin. Allocate department charts and follow their progress.</p>
          {tabs}
        </div>
        <div className="sc-head-acts">
          <button type="button" className="sc-ghost" onClick={onBulk}>
            <Svg d={ICON.layers} size={16} /> Bulk allocate
          </button>
          <button type="button" className="sc-ghost" onClick={onRefresh} disabled={loading}>
            <Svg d={ICON.refresh} size={16} /> {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className="dc-action" onClick={onAdd}>
            <Svg d={ICON.userPlus} size={16} /> Add user
          </button>
        </div>
      </div>

      <StatTiles>
        <StatTile lead icon={ICON.users} label="Students" value={stats.students} caption="registered" />
        <StatTile icon={ICON.pulse} label="Active" value={stats.active} caption="have worked charts" />
        <StatTile icon={ICON.check} label="Charts Completed" value={stats.worked.toLocaleString()} caption="across all students" />
        <StatTile
          icon={ICON.share}
          label="Allocated"
          value={stats.allocated.toLocaleString()}
          caption={stats.unallocated + ' student' + (stats.unallocated === 1 ? '' : 's') + ' with no department'}
        />
      </StatTiles>

      <div className="ad-toolbar">
        <div className="pg-filters" role="tablist" aria-label="Student status">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={filter === f.key ? 'on' : ''} onClick={() => setFilter(f.key)}>
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <label className="ad-search">
          <Svg d={ICON.search} size={16} />
          <span className="sr-only">Search students</span>
          <input type="search" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Search name, ID, email or college…" />
        </label>
      </div>

      <ListLoading list={list} label="Loading students…">
        {list.error ? (
          <div className="cvx-msg err" role="alert">
            {list.error}
          </div>
        ) : !list.data ? (
          <PageLoader variant="inline" label="Loading students" />
        ) : list.results.length ? (
          <>
            <div className="ad-grid">
              {list.results.map((s) => (
                <StudentCard key={s.uid} student={s} onPerf={onPerf} onAllocate={onAllocate} onEdit={onEdit} onToggleStatus={onToggleStatus} />
              ))}
            </div>
            <Pagination {...list.pagerProps} itemLabel="students" />
          </>
        ) : (
          <div className="pg-empty">
            <span>
              <Svg d={ICON.inbox} size={24} />
            </span>
            {stats.students === 0 ? (
              <>
                <h3>No students yet</h3>
                <p>Add a student with “Add student”, or ask students to sign up — then they appear here.</p>
                <button type="button" className="dc-action" onClick={onAdd} style={{ marginTop: 12 }}>
                  <Svg d={ICON.userPlus} size={16} /> Add user
                </button>
              </>
            ) : (
              <>
                <h3>No students found</h3>
                <p>Try another search or switch the filter.</p>
              </>
            )}
          </div>
        )}
      </ListLoading>
    </div>
  );
}

// Students | Auditors switch under the page title. The tab is kept in the address (?tab=auditors).
function UserTabs({ tab, onTab }) {
  return (
    <div className="pg-filters us-tabs" role="tablist" aria-label="User type">
      {[
        ['students', 'Students', 'bi-mortarboard'],
        ['auditors', 'Auditors', 'bi-clipboard-check'],
      ].map(([key, label, icon]) => (
        <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => onTab(key)}>
          <i className={'bi ' + icon} aria-hidden="true" /> {label}
        </button>
      ))}
    </div>
  );
}

// route: /admin/students — the Users page (Students and Auditors tabs)
export default function StudentsPage() {
  const { version, refreshAll, setModal, setPerfStudent } = useAdmin();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'auditors' ? 'auditors' : 'students';
  const tabs = <UserTabs tab={tab} onTab={(t) => setParams(t === 'auditors' ? { tab: t } : {}, { replace: true })} />;

  if (tab === 'auditors') {
    return (
      <AdminAuditors
        tabs={tabs}
        reloadKey={version}
        onRefresh={refreshAll}
        onAdd={() => setModal({ type: 'addStudent', role: 'auditor' })}
        onAssign={(auditor) => setModal({ type: 'assignAuditor', auditor })}
        onEdit={(auditor) => setModal({ type: 'editStudent', role: 'auditor', student: auditor })}
        onToggleStatus={(auditor) => setModal({ type: 'studentStatus', role: 'auditor', student: auditor })}
      />
    );
  }
  return (
    <AdminStudents
      tabs={tabs}
      reloadKey={version}
      onAllocate={(student) => setModal({ type: 'allocate', student })}
      onRefresh={refreshAll}
      onPerf={setPerfStudent}
      onBulk={() => setModal({ type: 'bulkAllocate' })}
      onAdd={() => setModal({ type: 'addStudent', role: 'student' })}
      onEdit={(student) => setModal({ type: 'editStudent', student })}
      onToggleStatus={(student) => setModal({ type: 'studentStatus', student })}
    />
  );
}
