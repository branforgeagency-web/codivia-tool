import { useEffect, useRef, useState } from 'react';
import { ListLoading } from '../../components/ui/ListLoading.jsx';
import { DiseaseSelect } from '../../components/diseases/DiseaseSelect.jsx';
import { SystemSelect } from '../../components/diseases/SystemSelect.jsx';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { ELEMENT_LABELS } from '../../config/constants.js';
import { useSession } from '../../context/SessionContext.jsx';
import { useStudent } from '../../context/StudentContext.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { PATHS, coderPath, studentReportPath } from '../../routes/paths.js';
import { post } from '../../services/apiHelper.js';
import { MY_CHART_REDO, MY_DEPT_CHARTS, MY_PICKS, MY_PICK_UNLOCK } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { useReference, workTypeInfo } from '../../hooks/useReference.js';
import './choose-charts.css';

// ---- Student: one department's chart queue ----
// Data: GET /my-charts/:dept/charts — the signed-in student's allocated charts, 10 per page.
// Tabs follow the student's own work (To do / Deferred / Completed); Locked = charts whose package has
// ended (Unlock spends the balance; score and audit report stay readable). Chips filter by work type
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
  if (c.submitted)
    return (
      <>
        {c.accuracy === null ? (
          <span style={pill(TYPE_TONE.navy)}>Not scored yet</span>
        ) : (
          <span className={'acc ' + (c.accuracy >= 90 ? 'hi' : c.accuracy >= 75 ? 'mid' : 'lo')}>{c.accuracy + '%'}</span>
        )}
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

const actionLabel = (c, info) => (c.submitted ? 'Redo' : c.deferReason || c.transferredTo ? 'Resume' : c.inProgress ? 'Continue' : info.act);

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

// Locked chart: the audit report stays readable, Unlock spends 1 chart (or leads to Buy charts).
function LockedActions({ c, unlock, onUnlock, reportText, onReport }) {
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {unlock.left > 0 ? (
        <button className="btn btn-teal" style={{ whiteSpace: 'nowrap' }} title={c.access.hint} onClick={() => onUnlock(c)}>
          <i className="bi bi-unlock" aria-hidden="true" /> {unlock.text.one}
        </button>
      ) : (
        <Link className="btn btn-teal" style={{ whiteSpace: 'nowrap', textDecoration: 'none' }} title={c.access.hint} to={PATHS.buyCharts}>
          {unlock.text.buy}
        </Link>
      )}
      {c.reportSentAt && reportText && (
        <button className="btn btn-ghost" style={{ whiteSpace: 'nowrap' }} title={reportText.hint} onClick={() => onReport(c)}>
          <i className="bi bi-envelope-paper" aria-hidden="true" /> {reportText.label}
        </button>
      )}
    </div>
  );
}

function Cell({ col, c, t, onOpen, buttons, onRedo, reportText, onReport, unlock, onUnlock }) {
  switch (col) {
    case 'mrn':
      return (
        <>
          <div style={{ fontWeight: 600, fontFamily: "'SF Mono',monospace", fontSize: 12.5 }}>{c.mrn || '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            {c.id}
            {c.disease ? ' · ' + c.disease : ''}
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
      if (c.access) return unlock ? <LockedActions c={c} unlock={unlock} onUnlock={onUnlock} reportText={reportText} onReport={onReport} /> : null;
      if (c.auditActions && buttons) return <AuditActions c={c} buttons={buttons} onOpen={onOpen} onRedo={onRedo} reportText={reportText} onReport={onReport} />;
      return (
        <button className={'btn ' + (c.submitted ? 'btn-ghost' : 'btn-teal')} style={{ whiteSpace: 'nowrap' }} onClick={() => onOpen(c)}>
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
  const [ask, setAsk] = useState(null); // what is being unlocked: { chart } or { all: true }
  const { refreshAllocations } = useSession();
  const navigate = useNavigate();
  const openReport = (c) => navigate(studentReportPath(dept, c.id)); // audit report page
  const [status, setStatus] = useState('todo');
  const [type, setType] = useState('all');
  const [disease, setDisease] = useState(''); // '' = the server's "all"
  const [sort, setSort] = useState('position');
  const search = useDebounced(q.trim());
  const { ref } = useReference(); // work-type labels from the database
  // Reload when a chart is submitted (results change), so scores and counts stay current.
  const list = useApiList(MY_DEPT_CHARTS(dept), { params: { status, type, disease, search, sort }, reloadKey: Object.keys(results).length });

  // Nothing open here, only locked charts: start on that tab. Back to To do once none are locked.
  const sums = list.data && list.data.summary;
  const landed = useRef(false);
  useEffect(() => {
    if (!sums) return;
    if (!landed.current && !sums.assigned && sums.locked) setStatus('locked');
    landed.current = true;
    if (!sums.locked) setStatus((s) => (s === 'locked' ? 'todo' : s));
  }, [sums]);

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
  const unlock = list.data.unlock; // { count, left, text }, null when nothing is locked
  const asking = unlock && ask;
  const askCount = asking ? (ask.all ? unlock.count : 1) : 0;
  const picked = !!disease && disease !== ((list.data.diseases || [])[0] || {}).key; // one disease, not all

  return (
    <div className="chart-queue">
      <button className="backbtn" onClick={onBack}>
        ← All departments
      </button>
      <div className="page-head">
        <h1>{d.name}</h1>
        <p>{(sum.allAssigned ?? sum.assigned) + ' charts in your list · ' + (d.elements || []).map((x) => ELEMENT_LABELS[x] || x).join(' · ')}</p>
      </div>
      <div className="stat-row">
        {/* Tiles per coding setting come from the backend (config/codingSettings.js). */}
        {(sum.tiles || []).map((t, i) => (
          <StatCard key={t.key} k={t.label} v={t.value} s={t.sub} teal={i === 1} />
        ))}
      </div>
      <div className="card">
        <div className="card-h queue-head">
          <h3>Your Chart Queue</h3>
          <div className="queue-controls">
            <input
              type="search"
              aria-label="Search chart ID, MRN, provider, payer or facility"
              value={q}
              placeholder="Search MRN, chart ID, payer…"
              onChange={(ev) => setQ(ev.target.value)}
            />
            <SystemSelect aria-label="Filter charts by system" diseases={list.data.diseases} value={disease} onChange={setDisease} />
            <DiseaseSelect aria-label="Filter charts by disease" diseases={list.data.diseases} value={disease} onChange={setDisease} />
            {(list.data.sorts || []).length > 1 && (
              <select aria-label="Sort charts" value={sort} onChange={(ev) => setSort(ev.target.value)}>
                {list.data.sorts.map((o) => (
                  <option key={o.key} value={o.key}>
                    Sort: {o.label}
                  </option>
                ))}
              </select>
            )}
          </div>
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
        {status === 'locked' && unlock && (
          <div className="cc-banner queue-unlock" role="status">
            <span>
              {unlock.text.note}
              {unlock.left > 0 && unlock.left < unlock.count && ' ' + unlock.text.short.replace('{left}', unlock.left).replace('{n}', unlock.count)}
            </span>
            {unlock.left >= unlock.count ? (
              <button type="button" className="btn btn-teal" onClick={() => setAsk({ all: true })}>
                {unlock.text.all} ({unlock.count})
              </button>
            ) : (
              <Link className="btn btn-teal" to={PATHS.buyCharts}>
                {unlock.text.buy}
              </Link>
            )}
          </div>
        )}
        {/* Filter / search / sort switch: old rows fade under a spinner until the new list arrives. */}
        <ListLoading list={list} label="Loading charts…">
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
                          <Cell col={h.key} c={c} t={t} onOpen={onOpen} buttons={list.data.auditButtons} onRedo={setRedo} reportText={list.data.reportText} onReport={openReport} unlock={unlock} onUnlock={(chart) => setAsk({ chart })} />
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
              <strong>{!sum.assigned && status !== 'locked' ? 'No open charts here' : picked ? 'No charts of this system or disease in this tab' : status === 'deferred' ? 'Nothing deferred' : status === 'done' ? 'No completed charts yet' : 'No matching charts'}</strong>
              <p>{!sum.assigned && status !== 'locked' ? 'Choose charts for this department on the Choose Charts page, or ask your trainer.' : picked ? 'Try another tab, system or disease.' : search || type !== 'all' ? 'Try a different search.' : status === 'todo' ? 'Everything in this list is worked. Nice!' : ''}</p>
              {(sum.assigned > 0 || status === 'locked') && (search || type !== 'all' || picked) && (
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    setQ('');
                    setType('all');
                    setDisease('');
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
        </ListLoading>
      </div>
      {asking && (
        <ConfirmDialog
          title={ask.all ? `Unlock ${askCount} chart${askCount === 1 ? '' : 's'}?` : `Unlock ${ask.chart.id}?`}
          subtitle={d.name}
          tone="warn"
          warning={unlock.text.confirmNote}
          confirmLabel={ask.all ? unlock.text.all : unlock.text.one}
          busyLabel="Unlocking…"
          onConfirm={async () => {
            try {
              await (ask.all ? post(MY_PICK_UNLOCK, { dept, left: unlock.left }) : post(MY_PICKS, { charts: [ask.chart.id], left: unlock.left }));
            } catch (e) {
              list.reload();
              throw new Error(errorText(e, 'Could not unlock. Please try again.'));
            }
          }}
          onDone={() => {
            list.reload();
            refreshAllocations();
          }}
          onClose={() => setAsk(null)}
        >
          <p className="cc-ask">
            You will have <b>{unlock.left - askCount}</b> left to choose.
          </p>
        </ConfirmDialog>
      )}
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

// route: /charts/:dept — only departments the student has charts in
export default function DeptQueuePage() {
  const { dept } = useParams();
  const { stu, results, forgetResult } = useStudent();
  const navigate = useNavigate();
  if (!(stu.depts && stu.depts[dept] != null)) return <Navigate to={PATHS.charts} replace />;
  return <DeptQueue dept={dept} results={results} onRedone={forgetResult} onBack={() => navigate(PATHS.charts)} onOpen={(chart) => navigate(coderPath(dept, chart.id))} />;
}
