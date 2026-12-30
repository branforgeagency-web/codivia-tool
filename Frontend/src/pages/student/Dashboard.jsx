import React from 'react';
import { DeptIcon } from '../../components/ui/DeptIcon.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { ElementTiles } from '../../components/ui/ElementTiles.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { Link, useNavigate } from 'react-router-dom';
import { useStudent } from '../../context/StudentContext.jsx';
import { useApiList } from '../../hooks/useApiList.js';
import { PATHS, deptQueuePath } from '../../routes/paths.js';
import { MY_CHARTS } from '../../services/endpoints.js';

// ---- Dashboard (landing tile) ----
// Data: GET /my-charts — department cards (10 per page) and `statistics`:
//   totalWorked, overallAvg, departments, certificates { threshold, anyCertified } — all from the database.
export function Dashboard({ stu, reloadKey, onGoDept }) {
  const list = useApiList(MY_CHARTS, { reloadKey });
  const st = list.data && list.data.statistics;

  return (
    <div>
      <div className="page-head">
        <h1>{'Welcome back, ' + stu.name.split(' ')[0]}</h1>
        <p>Work your charts, track progress, and build your certificate and resume.</p>
      </div>
      {list.error && !list.data ? (
        <div className="cvx-msg err" role="alert">
          {list.error}
        </div>
      ) : !st ? (
        <PageLoader label="Loading your dashboard" />
      ) : (
        <>
          <div className="stat-row">
            <StatCard k="Charts Worked" v={st.totalWorked} s="across all depts" teal={true} />
            <StatCard k="Overall Accuracy" v={st.overallAvg + '%'} s="audited average" />
            <StatCard k="Departments" v={st.departments} s="with your charts" />
            <StatCard
              k="Certificate"
              v={st.certificates.anyCertified ? 'Ready' : 'Locked'}
              s={st.certificates.anyCertified ? 'download now' : 'reach ' + st.certificates.threshold + ' charts'}
            />
          </div>
          <DeptAccuracy rows={st.deptAccuracy || []} onGoDept={onGoDept} />
          <Card title="Your Departments">
            <div style={{ padding: 16 }}>
              {!list.total ? (
                <div style={{ padding: '26px 6px', textAlign: 'center' }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--navy)', marginBottom: 6 }}>No charts yet</div>
                  <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, maxWidth: 520, margin: '0 auto' }}>
                    {list.data.balance && list.data.balance.left > 0
                      ? `You have ${list.data.balance.left} ${list.data.balance.total === list.data.balance.free ? 'free ' : ''}charts to choose, from any department, system, disease and difficulty.`
                      : 'Buy a chart pack and choose your charts, or ask your trainer to give you access to a department.'}
                  </div>
                  <Link
                    className="btn btn-teal"
                    to={list.data.balance && list.data.balance.left > 0 ? PATHS.chooseCharts : PATHS.buyCharts}
                    style={{ display: 'inline-block', marginTop: 14, textDecoration: 'none' }}
                  >
                    {list.data.balance && list.data.balance.left > 0 ? 'Choose charts' : 'Buy charts'}
                  </Link>
                </div>
              ) : (
                <>
                  <div className="dept-grid">
                    {list.results.map((d) => (
                      <button type="button" key={d.key} className="dept-card" onClick={() => onGoDept(d.key)} aria-label={'Open ' + d.name + ' charts'}>
                        <div className="dept-card-head">
                          <div className="ico">
                            <DeptIcon dept={d.key} />
                          </div>
                          <h3>{d.name}</h3>
                        </div>
                        <ElementTiles dept={d} setting={d.group === 'setting'} />
                        <div className="alloc">
                          <span>Progress</span>
                          <b>{d.worked + ' / ' + d.assigned}</b>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
                          {d.certified ? 'Certified · ' : ''}
                          {d.worked > 0 ? d.avg + '% avg accuracy' : d.status === 'locked' ? 'Locked' : 'Not started'}
                          {d.locked > 0 && ` · ${d.locked} locked`}
                        </div>
                      </button>
                    ))}
                  </div>
                  <Pagination {...list.pagerProps} itemLabel="departments" />
                </>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

// Accuracy per allocated department (statistics.deptAccuracy), so the weak area shows at a glance.
// Tiles in a grid; with many departments only the first rows show until "Show all".
const DA_SORTS = [
  ['default', 'Default'],
  ['low', 'Lowest first'],
  ['high', 'Highest first'],
];
const DA_COLLAPSED = 8;

const Ring = ({ value, empty }) => {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <svg className="da-ring" viewBox="0 0 48 48" aria-hidden={true}>
      <circle cx="24" cy="24" r={r} className="da-ring-bg" />
      {!empty && <circle cx="24" cy="24" r={r} className="da-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />}
      <text x="24" y="28" textAnchor="middle">{empty ? '—' : value + '%'}</text>
    </svg>
  );
};

function DeptAccuracy({ rows, onGoDept }) {
  const [sort, setSort] = React.useState('default');
  const [open, setOpen] = React.useState(false);
  if (!rows.length) return null;

  const worked = rows.filter((d) => d.worked);
  const best = worked.length > 1 ? worked.reduce((a, b) => (b.avg > a.avg ? b : a)) : null;
  const weak = worked.length > 1 ? worked.reduce((a, b) => (b.avg < a.avg ? b : a)) : null;
  const avg = worked.length ? Math.round(worked.reduce((n, d) => n + d.avg, 0) / worked.length) : 0;
  // Not-started departments always go last when sorting by accuracy.
  const sorted =
    sort === 'default'
      ? rows
      : [...worked].sort((a, b) => (sort === 'low' ? a.avg - b.avg : b.avg - a.avg)).concat(rows.filter((d) => !d.worked));
  const shown = open ? sorted : sorted.slice(0, DA_COLLAPSED);

  return (
    <section className="card da-card">
      <div className="card-h da-head">
        <h3>Accuracy by Department</h3>
        <div className="da-sort" role="group" aria-label="Sort departments">
          {DA_SORTS.map(([k, label]) => (
            <button key={k} type="button" className={sort === k ? 'on' : ''} aria-pressed={sort === k} onClick={() => setSort(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="da-summary">
        <div>
          <span>Department average</span>
          <b>{worked.length ? avg + '%' : '—'}</b>
          <small>{worked.length + ' of ' + rows.length + ' started'}</small>
        </div>
        <div className="good">
          <span>
            <i className="bi bi-trophy" /> Strongest
          </span>
          <b>{best ? best.name : '—'}</b>
          <small>{best ? best.avg + '%' : 'Work 2+ departments'}</small>
        </div>
        <div className="weak">
          <span>
            <i className="bi bi-bullseye" /> Needs practice
          </span>
          <b>{weak && weak !== best ? weak.name : '—'}</b>
          <small>{weak && weak !== best ? weak.avg + '%' : 'Work 2+ departments'}</small>
        </div>
      </div>

      <div className="da-grid">
        {shown.map((d) => (
          <button
            key={d.key}
            type="button"
            className={'da-tile' + (d === weak && weak !== best ? ' weak' : '') + (d === best ? ' good' : '')}
            onClick={() => onGoDept(d.key)}
            aria-label={'Open ' + d.name + ' charts'}
          >
            <Ring value={d.avg} empty={!d.worked} />
            <span className="da-tx">
              <b title={d.name}>{d.name}</b>
              <small>{d.worked ? d.worked + ' / ' + d.assigned + ' charts' : 'Not started'}</small>
            </span>
          </button>
        ))}
      </div>

      {sorted.length > DA_COLLAPSED && (
        <button type="button" className="da-more" onClick={() => setOpen((o) => !o)}>
          {open ? 'Show less' : 'Show all ' + sorted.length + ' departments'}
          <i className={'bi bi-chevron-' + (open ? 'up' : 'down')} />
        </button>
      )}
    </section>
  );
}

// route: /dashboard
export default function DashboardPage() {
  const { stu, results } = useStudent();
  const navigate = useNavigate();
  // Reload after a chart is submitted, so the numbers stay current.
  return <Dashboard stu={stu} reloadKey={Object.keys(results).length} onGoDept={(dk) => navigate(deptQueuePath(dk))} />;
}
