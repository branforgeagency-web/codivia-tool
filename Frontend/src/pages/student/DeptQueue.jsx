import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { ELEMENT_LABELS } from '../../config/constants.js';
import { useStudent } from '../../context/StudentContext.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { PATHS, coderPath, studentReportPath } from '../../routes/paths.js';
import { post } from '../../services/apiHelper.js';
import { MY_CHART_REDO, MY_DEPT_CHARTS } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { useReference, workTypeInfo } from '../../hooks/useReference.js';
import { PackStrip } from '../../components/purchases/PackStrip.jsx';

// ---- Student: one department's chart queue ----
// Data: GET /my-charts/:dept/charts — the signed-in student's allocated charts, 10 per page.
// Tabs follow the student's own work (To do / Deferred / Completed), chips filter by work type
// (new chart, charge review, denial, DRG validation), search covers chart ID, patient and header.
const TYPE_TONE = {
  navy: { color: 'var(--navy)', background: 'var(--tone-eef1f4)', border: 'var(--tone-dfe4ea)' },
  brand: { color: 'var(--teal-d)', background: 'var(--teal-lt)', border: 'var(--tone-e3bd5c)' },
  err: { color: '#B42318', background: '#FDECEA', border: '#F4B9B2' },
};
const pill = (tone) => ({
  display: 'inline-block',
  fontSize: 11,
  fontWeight: 800,
  padding: '2px 8px',
  borderRadius: 999,
  whiteSpace: 'nowrap',
  color: tone.color,
  background: tone.background,
  border: '1px solid ' + tone.border,
});
const muted = { fontSize: 11.5, color: 'var(--muted)', marginTop: 3 };

function WorkNotes({ c, info }) {
  if (c.workType === 'review' || c.workType === 'drg')
    return c.rules.length ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={pill(TYPE_TONE.err)}>{c.rules.length} rule{c.rules.length > 1 ? 's' : ''} fired</span>
        <span style={muted}>{c.rules.slice(0, 2).join(' · ')}</span>
      </div>
    ) : (
      <span style={muted}>{info.hint}</span>
    );
  if (c.workType === 'denial')
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {c.remit && <span style={pill(TYPE_TONE.err)}>{c.remit}</span>}
        {c.daysToAppeal != null && <span style={pill(c.daysToAppeal <= 30 ? TYPE_TONE.brand : TYPE_TONE.navy)}>{c.daysToAppeal} days to appeal</span>}
      </div>
    );
  return <span style={{ fontSize: 12, color: 'var(--muted)' }}>{info.hint}</span>;
}

function Status({ c }) {
  if (c.accuracy !== null)
    return (
      <>
        <span className={'acc ' + (c.accuracy >= 90 ? 'hi' : c.accuracy >= 75 ? 'mid' : 'lo')}>{c.accuracy + '%'}</span>
        {/* Audit status (label / tone / hint from the server: config/auditors.js STUDENT_AUDIT_STATES). */}
        {c.auditState ? (
          <div style={{ marginTop: 4 }}>
            <span className={'dc-badge ' + c.auditState.tone} title={c.auditState.hint}>
              {c.auditState.label}
            </span>
          </div>
        ) : (
          c.audited && <div style={muted}>✓ Audited</div>
        )}
        {c.transferredTo && <div style={muted}>then transferred</div>}
      </>
    );
  if (c.transferredTo)
    return (
      <>
        <span style={pill(TYPE_TONE.navy)}>Transferred</span>
        <div style={muted}>{c.transferredTo}</div>
      </>
    );
  if (c.deferReason)
    return (
      <>
        <span style={pill(TYPE_TONE.navy)}>Deferred</span>
        <div style={muted}>{c.deferReason}</div>
      </>
    );
  if (c.queryPending)
    return (
      <>
        <span style={pill(TYPE_TONE.err)}>Query pending</span>
        <div style={muted}>waiting for the physician</div>
      </>
    );
  if (c.inProgress) return <span style={pill(TYPE_TONE.brand)}>In progress</span>;
  return <span style={{ color: 'var(--muted)', fontSize: 12 }}>Not started</span>;
}

const actionLabel = (c, info) => (c.accuracy !== null ? 'Redo' : c.deferReason || c.transferredTo ? 'Resume' : c.inProgress ? 'Continue' : info.act);

// The last coding setting picked per department (outpatient / inpatient), kept on this device.
const settingKey = (dept) => 'cv.setting.' + dept;
const savedSetting = (dept) => {
  try {
    return localStorage.getItem(settingKey(dept)) || undefined;
  } catch {
    return undefined;
  }
};
const saveSetting = (dept, k) => {
  try {
    localStorage.setItem(settingKey(dept), k);
  } catch {
    /* private mode: the URL still holds it */
  }
};

const withSetting = (k) => (p) => {
  const next = new URLSearchParams(p);
  next.set('setting', k);
  return next;
};

// Coding setting cards above the queue (?setting=OP|IP). A setting without charts is disabled.
function SettingPicker({ settings, value, onPick }) {
  return (
    <div className="setting-pick">
      <div className="setting-pick-h">
        <strong>Coding setting</strong> — choose before you open a chart
      </div>
      <div className="setting-pick-row" role="group" aria-label="Coding setting">
        {settings.map((s) => (
          <button
            type="button"
            key={s.key}
            aria-pressed={value === s.key}
            disabled={!s.count}
            title={s.count ? undefined : s.empty}
            onClick={() => onPick(s.key)}
          >
            <span className="setting-pick-t">{s.label}</span>
            <span className="setting-pick-s">{[...s.codeSets, s.count + ' chart' + (s.count === 1 ? '' : 's')].join(' · ')}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const cellText = { fontSize: 12.5 };

// One queue cell by column key (columns come from the server per coding setting).
// Submitted charts: "Continue on chart" (or "View chart" once completed) + Redo. Labels, hints and
// whether Redo is allowed come from the server (config/auditors.js STUDENT_AUDIT_ACTIONS, utils/auditState.js).
function AuditActions({ c, buttons, onOpen, onRedo, reportText, onReport }) {
  const a = c.auditActions;
  const open = a.state === 'completed' ? buttons.view : buttons.open;
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <button className="btn btn-teal" style={{ whiteSpace: 'nowrap' }} title={open.hint} onClick={() => onOpen(c)}>
        {open.label}
      </button>
      {/* Audit report: once the auditor has sent it (verified & completed charts). */}
      {c.reportSentAt && reportText && (
        <button className="btn btn-ghost" style={{ whiteSpace: 'nowrap' }} title={reportText.hint} onClick={() => onReport(c)}>
          <i className="bi bi-envelope-paper" aria-hidden="true" /> {reportText.label}
        </button>
      )}
      <button
        className="btn btn-ghost"
        style={{ whiteSpace: 'nowrap' }}
        disabled={!a.canRedo}
        title={a.canRedo ? buttons.redo.title : a.busyReason || ''}
        onClick={() => onRedo(c)}
      >
        <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> {buttons.redo.label}
      </button>
    </div>
  );
}

function Cell({ col, c, t, onOpen, buttons, onRedo, reportText, onReport }) {
  switch (col) {
    case 'mrn':
      return (
        <>
          <div style={{ fontWeight: 600, fontFamily: "'SF Mono',monospace", fontSize: 12.5 }}>{c.mrn || '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            {c.id}
            {c.handwritten ? <span style={{ ...pill(TYPE_TONE.brand), marginLeft: 6, fontSize: 9.5, padding: '1px 6px' }}>✎ HANDWRITTEN</span> : null}
          </div>
        </>
      );
    case 'payer':
      return (
        <>
          <div style={cellText}>{c.payer || '—'}</div>
          {c.facility && <div style={{ fontSize: 10.5, color: 'var(--muted)' }}>{c.facility}</div>}
        </>
      );
    case 'stay':
      return <div style={{ ...cellText, whiteSpace: 'nowrap' }}>{c.admit || c.discharge ? (c.admit || '—') + ' → ' + (c.discharge || '—') : '—'}</div>;
    case 'notes':
      return <WorkNotes c={c} info={t} />;
    case 'priority':
      return c.priority ? <span style={pill(TYPE_TONE.navy)}>{c.priority}</span> : <span style={cellText}>—</span>;
    case 'status':
      return (
        <>
          {/* Closed: the pack that gave this chart has ended (label / hint from the server). */}
          {c.access && (
            <div className="pu-lock">
              <span className={'dc-badge ' + (c.access.key === 'refunded' ? 'warn' : 'muted')} title={c.access.hint}>
                <i className="bi bi-lock" aria-hidden="true" /> {c.access.label}
              </span>
            </div>
          )}
          <Status c={c} />
        </>
      );
    case 'action':
      if (c.access)
        return (
          <button className="btn btn-ghost" style={{ whiteSpace: 'nowrap' }} disabled title={c.access.hint}>
            <i className="bi bi-lock" aria-hidden="true" /> {c.access.label}
          </button>
        );
      if (c.auditActions && buttons) return <AuditActions c={c} buttons={buttons} onOpen={onOpen} onRedo={onRedo} reportText={reportText} onReport={onReport} />;
      return (
        <button className={'btn ' + (c.accuracy !== null ? 'btn-ghost' : 'btn-teal')} style={{ whiteSpace: 'nowrap' }} onClick={() => onOpen(c)}>
          {actionLabel(c, t)}
        </button>
      );
    default: // provider, los, disposition …
      return <div style={cellText}>{c[col] || '—'}</div>;
  }
}

export function DeptQueue({ dept, results, onBack, onOpen, onRedone }) {
  const [q, setQ] = useState('');
  const [redo, setRedo] = useState(null); // the chart whose Redo is being confirmed
  const navigate = useNavigate();
  const openReport = (c) => navigate(studentReportPath(dept, c.id)); // audit report page
  const [status, setStatus] = useState('todo');
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('position');
  const [params, setParams] = useSearchParams();
  const asked = params.get('setting') || savedSetting(dept);
  const search = useDebounced(q.trim());
  const { ref } = useReference(); // work-type labels from the database
  // Reload when a chart is submitted (results change), so scores and counts stay current.
  const list = useApiList(MY_DEPT_CHARTS(dept), { params: { setting: asked, status, type, search, sort }, reloadKey: Object.keys(results).length });
  const shown = list.data && list.data.setting;
  // The server picks the setting when none is in the URL or the URL's one has no charts: show it there.
  // (Counts are per department, so they stay right while a newly picked setting is still loading.)
  const inUrl = params.get('setting');
  const settings = (list.data && list.data.settings) || [];
  const urlUsable = settings.some((s) => s.key === inUrl && s.count > 0);
  useEffect(() => {
    if (!shown || urlUsable) return;
    saveSetting(dept, shown);
    setParams(withSetting(shown), { replace: true });
  }, [shown, urlUsable, dept, setParams]);
  const pickSetting = (k) => {
    saveSetting(dept, k);
    setParams(withSetting(k));
  };

  if (list.error && !list.data) {
    return (
      <div className="chart-queue">
        <button className="backbtn" onClick={onBack}>
          ← All departments
        </button>
        <ErrorState title="Couldn't load your chart queue" message={list.error} onRetry={list.reload} />
      </div>
    );
  }
  if (!list.data) return <PageLoader label="Loading your charts" />;

  const d = list.data.department;
  const sum = list.data.summary;
  const charts = list.results;
  const columns = list.data.columns || [];

  return (
    <div className="chart-queue">
      <button className="backbtn" onClick={onBack}>
        ← All departments
      </button>
      <div className="page-head">
        <h1>{d.name}</h1>
        <p>{(sum.allAssigned ?? sum.assigned) + ' charts allocated to you · ' + (d.elements || []).map((x) => ELEMENT_LABELS[x] || x).join(' · ')}</p>
      </div>
      <PackStrip packs={sum.packs} />
      {settings.length > 0 && <SettingPicker settings={settings} value={shown} onPick={pickSetting} />}
      <div className="stat-row">
        {/* Tiles per coding setting come from the backend (config/codingSettings.js). */}
        {(sum.tiles || []).map((t, i) => (
          <StatCard key={t.key} k={t.label} v={t.value} s={t.sub} teal={i === 1} />
        ))}
      </div>
      <div className="card">
        <div className="card-h" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h3>Your Chart Queue</h3>
          <input
            type="search"
            aria-label="Search chart ID, MRN, provider, payer or facility"
            value={q}
            placeholder="Search MRN, chart ID, payer…"
            style={{ fontSize: 12, padding: '6px 10px', border: '1px solid var(--line)', borderRadius: 6, minWidth: 240 }}
            onChange={(ev) => setQ(ev.target.value)}
          />
          {(list.data.sorts || []).length > 1 && (
            <select
              aria-label="Sort charts"
              value={sort}
              style={{ fontSize: 12, padding: '6px 8px', border: '1px solid var(--line)', borderRadius: 6 }}
              onChange={(ev) => setSort(ev.target.value)}
            >
              {list.data.sorts.map((o) => (
                <option key={o.key} value={o.key}>
                  Sort: {o.label}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="queue-toolbar">
          <div className="charts-filters" role="group" aria-label="Filter charts by status">
            {list.data.filters.map((f) => (
              <button type="button" key={f.key} aria-pressed={status === f.key} onClick={() => setStatus(f.key)}>
                {f.label}
                <span>{f.count}</span>
              </button>
            ))}
          </div>
          <span className="charts-result-count" role="status">
            {list.loading ? (
              <>
                <span className="pager-spin" aria-hidden="true" />
                Loading…
              </>
            ) : (
              'Showing ' + charts.length + ' of ' + list.total + ' charts'
            )}
          </span>
        </div>
        {/* Filter / search / sort switch: old rows fade under a spinner until the new list arrives. */}
        <div className="queue-results" aria-busy={list.loading}>
        {list.loading && (
          <div className="queue-loading" role="status">
            <span className="pager-spin" aria-hidden="true" />
            Loading charts…
          </div>
        )}
        <div className="queue-table-scroll" role="region" aria-label="Chart queue" tabIndex={0}>
          <table>
            <caption className="sr-only">Allocated charts for {d.name}</caption>
            <thead>
              <tr>
                {columns.map((h) => (
                  <th key={h.key} scope="col">
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {charts.map((c) => {
                const t = workTypeInfo(ref, c.workType || 'code');
                return (
                  <tr key={c.id}>
                    {columns.map((h) => (
                      <td key={h.key}>
                        <Cell col={h.key} c={c} t={t} onOpen={onOpen} buttons={list.data.auditButtons} onRedo={setRedo} reportText={list.data.reportText} onReport={openReport} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {list.total === 0 ? (
          <div style={{ textAlign: 'center', padding: '14px', color: 'var(--muted)', fontSize: 13 }}>
            <strong>{!sum.assigned ? 'No charts allocated yet' : status === 'deferred' ? 'Nothing deferred' : status === 'done' ? 'No completed charts yet' : 'No matching charts'}</strong>
            <p>{!sum.assigned ? 'Your trainer can assign charts to this department.' : search || type !== 'all' ? 'Try a different search.' : status === 'todo' ? 'Everything in this allocation is worked. Nice!' : ''}</p>
            {sum.assigned > 0 && (search || type !== 'all') && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setQ('');
                  setType('all');
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div style={{ padding: '0 14px' }}>
            <Pagination {...list.pagerProps} itemLabel="charts" />
          </div>
        )}
        </div>
      </div>
      {redo && list.data.auditButtons && (
        <ConfirmDialog
          title={list.data.auditButtons.redo.title}
          subtitle={redo.id}
          tone="warn"
          warning={list.data.auditButtons.redo.confirm}
          confirmLabel={list.data.auditButtons.redo.label}
          busyLabel={list.data.auditButtons.redo.busy}
          onConfirm={async () => {
            try {
              await post(MY_CHART_REDO(dept, redo.id));
            } catch (e) {
              throw new Error(errorText(e, 'Could not start the chart again. Please try again.'));
            }
          }}
          onDone={() => {
            onRedone && onRedone(redo.id);
            list.reload();
          }}
          onClose={() => setRedo(null)}
        />
      )}
    </div>
  );
}

// route: /charts/:dept — only departments allocated to the student
export default function DeptQueuePage() {
  const { dept } = useParams();
  const { stu, results, forgetResult } = useStudent();
  const navigate = useNavigate();
  if (!(stu.depts && stu.depts[dept] != null)) return <Navigate to={PATHS.charts} replace />;
  return <DeptQueue dept={dept} results={results} onRedone={forgetResult} onBack={() => navigate(PATHS.charts)} onOpen={(chart) => navigate(coderPath(dept, chart.id))} />;
}
