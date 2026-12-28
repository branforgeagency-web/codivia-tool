import { mrnLabel } from '../../utils/mrn.js';
import { useEffect, useState } from 'react';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { ErrorState } from '../ui/ErrorState.jsx';
import { PageLoader } from '../ui/PageLoader.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import './chart-browser.css';

// ---- Browse charts by department, difficulty and MRN or chart ID (Choose Charts).
// endpoint: GET ?dept=&level=&state=&search=&page=&limit= → { results, filters, … }
// info:     { departments, levels, states, limits } from the page's own API
// version:  change it to load the list again · expiredNote: shown on the "access ended" filter
// tools({ dept, level }), header(rows), check(chart), action(chart), rowOn(chart): the page's own parts ----

export function ChartBrowser({ endpoint, info, version, busy = false, expiredNote, tools, header, check, action, rowOn }) {
  const { departments, levels, states, limits } = info;
  const [dept, setDept] = useState(departments[0] ? departments[0].key : '');
  const [level, setLevel] = useState('all');
  const [state, setState] = useState('all');
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());

  // The chosen department was closed while the page was open.
  useEffect(() => {
    if (departments.length && !departments.some((d) => d.key === dept)) setDept(departments[0].key);
  }, [departments, dept]);

  const list = useApiList(endpoint, { params: { dept, level, state, search }, limit: limits.defaultLimit, enabled: Boolean(dept), reloadKey: version });
  const stateOf = (key) => states.find((s) => s.key === key) || { label: key, tone: 'muted' };

  if (!departments.length) {
    return (
      <div className="charts-empty">
        <h2>No charts yet</h2>
        <p>Charts will show here when they are published.</p>
      </div>
    );
  }

  return (
    <>
      <div className="cc-tools">
        <label className="cc-field">
          Department
          <select value={dept} onChange={(e) => setDept(e.target.value)}>
            {departments.map((d) => (
              <option key={d.key} value={d.key}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="cc-field">
          Difficulty
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            {levels.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="cc-field">
          MRN or chart ID
          <input style={{ width: 170 }} type="search" maxLength={limits.search} value={query} placeholder="Search" onChange={(e) => setQuery(e.target.value)} />
        </label>
        {tools && tools({ dept, level })}
      </div>

      {list.error && !list.data ? (
        <ErrorState variant="inline" title="Couldn't load the charts" message={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <PageLoader variant="inline" label="Loading charts" />
      ) : (
        <>
          <div className="charts-filters" role="group" aria-label="Filter charts">
            {list.data.filters.map((f) => (
              <button key={f.key} type="button" aria-pressed={state === f.key} onClick={() => setState(f.key)}>
                {f.label}
                <span>{f.count}</span>
              </button>
            ))}
          </div>
          {state === 'expired' && expiredNote && <p className="cc-note">{expiredNote}</p>}
          {list.total === 0 ? (
            <div className="charts-empty">
              <h3>No charts found</h3>
              <p>Try another department, difficulty or filter.</p>
            </div>
          ) : (
            <ul className={'cc-list' + (list.loading || busy ? ' fading' : '')} aria-busy={list.loading || busy}>
              {header && header(list.results)}
              {list.results.map((c) => {
                const s = stateOf(c.state);
                const Main = check ? 'label' : 'div';
                return (
                  <li key={c.id} className={'cc-row' + (rowOn && rowOn(c) ? ' on' : '')}>
                    <Main className="cc-main">
                      {check && check(c)}
                      <span className="cc-id">{c.id}</span>
                      <span className="cc-meta">
                        {[mrnLabel(c.mrn), c.difficulty, c.encounterType, c.patient.age != null && `${c.patient.age} ${c.patient.sex}`].filter(Boolean).join(' · ')}
                      </span>
                    </Main>
                    <span className={'dc-badge ' + s.tone}>{s.label}</span>
                    {action && action(c)}
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination {...list.pagerProps} itemLabel="charts" />
        </>
      )}
    </>
  );
}
