/* History of AI analyses on one chart (newest first) + the selected run's result. Shared by the
   student panel and the auditor's review page. Labels come from the server (`text`). */
import { AiResult, getPath } from './AiResult.jsx';

const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export function AiRuns({ runs, text, view, selectedId, onSelect, emptyText }) {
  const T = text || {};
  if (!runs.length) return <p className="aix-empty">{emptyText || T.empty}</p>;
  const selected = runs.find((r) => r.id === selectedId) || runs.find((r) => r.status === 'done') || runs[0];
  // Run numbers count up from the oldest run.
  const numberOf = (r) => runs.length - runs.indexOf(r);
  // Score of a finished run, when the answer has one (view.summary.score).
  const scoreOf = (r) => {
    const n = Number(getPath(r.data, view?.summary?.score));
    return r.status === 'done' && r.data && Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
  };
  return (
    <div className="aix-runs">
      <nav className="aix-hist" aria-label={T.historyTitle}>
        <h4>{T.historyTitle}</h4>
        <ul>
          {runs.map((r) => (
            <li key={r.id}>
              <button type="button" aria-current={r === selected ? 'true' : undefined} className={'st-' + r.status} onClick={() => onSelect(r.id)}>
                <span className="aix-hist-n">
                  {fill(T.run, { n: numberOf(r) })}
                  {scoreOf(r) != null && <span className="aix-hist-score">{scoreOf(r)}%</span>}
                </span>
                <span className="aix-hist-meta">
                  {when(r.createdAt)}
                  {r.attempt > 1 && ' · ' + fill(T.attempt, { n: r.attempt })}
                </span>
                {r.status !== 'done' && (
                  <span className={'aix-hist-tag ' + r.status}>{r.status === 'running' ? '…' : <i className="bi bi-exclamation-triangle" aria-label="failed" />}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="aix-view" aria-live="polite">
        <div className="aix-view-h">
          <strong>{fill(T.run, { n: numberOf(selected) })}</strong>
          <span>
            {when(selected.createdAt)}
            {selected.model && ' · ' + selected.model}
          </span>
        </div>
        {selected.status === 'done' ? (
          <AiResult run={selected} view={view} />
        ) : (
          <p className="aix-empty">{selected.status === 'running' ? (T.steps || [])[0] + '…' : T.failed}</p>
        )}
      </div>
    </div>
  );
}

export { fill as fillAiText };
