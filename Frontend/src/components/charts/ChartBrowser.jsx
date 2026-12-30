import { mrnLabel } from '../../utils/mrn.js';
import { useEffect, useState } from 'react';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { DiseaseSelect } from '../diseases/DiseaseSelect.jsx';
import { SystemSelect } from '../diseases/SystemSelect.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { ListLoading } from '../ui/ListLoading.jsx';
import { PageLoader } from '../ui/PageLoader.jsx';
import { Pagination } from '../ui/Pagination.jsx';
import './chart-browser.css';

// ---- Browse charts by department, system, disease, difficulty and MRN or chart ID (Choose Charts).
// endpoint: GET ?dept=&disease=&level=&state=&search=&page=&limit= → { results, filters, … }
// info:     { departments (each with diseases [{ key, name }], "all" first), levels, states, limits } from the page's own API
// version:  change it to load the list again · expiredNote: shown on the "you had before" filter
// tools({ dept, disease, level, available }) (available = charts left to add there; undefined while unknown), header(rows), check(chart), action(chart), rowOn(chart): the page's own parts ----

export function ChartBrowser({ endpoint, info, version, busy = false, expiredNote, tools, header, check, action, rowOn }) {
  const { departments, levels, states, limits } = info;
  const [dept, setDept] = useState(departments[0] ? departments[0].key : '');
  // '' = the first choice of each list (the server's "all").
  const [diseasePick, setDisease] = useState('');
  const [level, setLevel] = useState('');
  const [state, setState] = useState('');
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim());

  const diseases = departments.find((d) => d.key === dept)?.diseases || [];
  const disease = diseases.some((d) => d.key === diseasePick) ? diseasePick : ''; // a pick from another department does not count

  // The chosen department was closed while the page was open.
  useEffect(() => {
    if (departments.length && !departments.some((d) => d.key === dept)) setDept(departments[0].key);
  }, [departments, dept]);

  const list = useApiList(endpoint, { params: { dept, disease, level, state, search }, limit: limits.defaultLimit, enabled: Boolean(dept), reloadKey: version });
  const available = !search && !list.loading && !list.stale ? list.data?.newCount : undefined; // the counts follow the search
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
        {diseases.length > 1 && (
          <label className="cc-field">
            System
            <SystemSelect diseases={diseases} value={disease} onChange={setDisease} />
          </label>
        )}
        {diseases.length > 1 && (
          <label className="cc-field">
            Disease
            <DiseaseSelect diseases={diseases} value={disease} onChange={setDisease} />
          </label>
        )}
        <label className="cc-field">
          Difficulty
          <select value={level || (levels[0] || {}).key} onChange={(e) => setLevel(e.target.value)}>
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
        {tools && tools({ dept, disease, level, available })}
      </div>

      {list.error && !list.data ? (
        <ErrorState variant="inline" title="Couldn't load the charts" message={list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <PageLoader variant="inline" label="Loading charts" />
      ) : (
        <>
          <div className="charts-filters" role="group" aria-label="Filter charts">
            {list.data.filters.map((f, i) => (
              <button key={f.key} type="button" aria-pressed={state ? state === f.key : i === 0} onClick={() => setState(f.key)}>
                {f.label}
                <span>{f.count}</span>
              </button>
            ))}
          </div>
          {state === 'expired' && expiredNote && <p className="cc-note">{expiredNote}</p>}
          <ListLoading list={list} label="Loading charts…">
            {list.total === 0 ? (
              <div className="charts-empty">
                <h3>No charts found</h3>
                <p>Try another department, system, disease, difficulty or filter.</p>
              </div>
            ) : (
              <ul className={'cc-list' + (busy ? ' fading' : '')} aria-busy={busy}>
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
                          {[mrnLabel(c.mrn), c.disease, c.difficulty, c.encounterType, c.patient.age != null && `${c.patient.age} ${c.patient.sex}`].filter(Boolean).join(' · ')}
                        </span>
                      </Main>
                      {s.note && <span className="cc-meta">{s.note}</span>}
                      <span className={'dc-badge ' + s.tone}>{s.label}</span>
                      {action && action(c)}
                    </li>
                  );
                })}
              </ul>
            )}
            <Pagination {...list.pagerProps} itemLabel="charts" />
          </ListLoading>
        </>
      )}
    </>
  );
}
