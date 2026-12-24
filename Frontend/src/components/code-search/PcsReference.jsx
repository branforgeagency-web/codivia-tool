/* CODIVIA — ICD-10-PCS book parts beside the tables, in book order: Official Guidelines, Alphabetic
   Index, Definitions, Body Part / Device / Substance Keys, Device Aggregation Table.
   Data: GET /codes/pcs-ref/:part (CMS files); wording: `pcsText.ref` from GET /codes/browse. */
import React from 'react';
import { get } from '../../services/apiHelper.js';
import { codePcsRef } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { reveal } from './reveal.js';
import './icdBook.css';

const cache = new Map();
const load = (part, params = {}) => {
  const url = codePcsRef(part);
  const key = url + '?' + new URLSearchParams(params);
  if (!cache.has(key)) cache.set(key, get(url, { params }).catch((e) => (cache.delete(key), Promise.reject(e))));
  return cache.get(key);
};
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));

function useRef_(part, params) {
  const [state, setState] = React.useState({ data: null, error: '' });
  const key = JSON.stringify(params || {});
  React.useEffect(() => {
    let live = true;
    load(part, params)
      .then((data) => live && setState({ data, error: '' }))
      .catch((e) => live && setState({ data: null, error: errorText(e) }));
    return () => {
      live = false;
    };
  }, [part, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

function Status({ state, text, children }) {
  if (state.error) return <div className="ib-err block">{state.error}</div>;
  if (!state.data) return <div className="ib-empty">{text.loading}</div>;
  if (!state.data.available) return <div className="ib-empty">{text.ref.unavailable}</div>;
  return children(state.data);
}

// search box with a clear button
function Search({ value, onChange, placeholder, text }) {
  return (
    <div className="pr-searchwrap">
      <input className="pr-search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" className="ib-btn pr-clear" onClick={() => onChange('')}>
          ✕ {text.clear}
        </button>
      )}
    </div>
  );
}
// tell FindACode where this screen is, so "Back" can return to it
function usePlace(onPlace, place) {
  const key = JSON.stringify(place);
  React.useEffect(() => {
    if (onPlace) onPlace(place);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

function useDebounced(v, ms = 250) {
  const [d, setD] = React.useState(v);
  React.useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

// A code (or partial code) from the index / guidelines: 3-4 characters = the table, longer = the builder.
function CodeLink({ code, text, onTable, onCode }) {
  const toTable = code.length <= 4;
  return (
    <button
      type="button"
      className="pr-code"
      title={fill(toTable ? text.ref.index.table : text.ref.index.code, { code })}
      onClick={() => (toTable ? onTable(code) : onCode(code))}
    >
      {code}
    </button>
  );
}

// ---------------- Alphabetic Index ----------------
function IndexNode({ n, depth, text, go }) {
  const T = text.ref.index;
  return (
    <li className={depth ? 'pr-sub' : 'pr-main'}>
      <div className="pr-line">
        {n.t && <span className={depth ? '' : 'pr-term'}>{n.t}</span>}
        {n.see && (
          <span className="pr-see">
            {' '}
            <i>{T.see}</i> {n.see}
          </span>
        )}
        {n.use && (
          <span className="pr-see">
            {' '}
            <i>{T.use}</i>{' '}
            {n.uk ? (
              <button type="button" className="ib-link" title={T.key} onClick={() => go.key(n.uk, n.t || n.use)}>
                {n.use}
              </button>
            ) : (
              n.use
            )}
          </span>
        )}
        {n.c && (
          <>
            {' '}
            <CodeLink code={n.c} text={text} onTable={go.table} onCode={go.code} />
          </>
        )}
      </div>
      {n.k && (
        <ul className="pr-tree">
          {n.k.map((c, i) => (
            <IndexNode key={i} n={c} depth={depth + 1} text={text} go={go} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function PcsIndex({ text, go, start, onPlace }) {
  const T = text.ref.index;
  const [letter, setLetter] = React.useState((start && start.letter) || 'A');
  const [q, setQ] = React.useState((start && start.q) || '');
  const dq = useDebounced(q.trim());
  usePlace(onPlace, { letter, q: dq });
  const state = useRef_('index', dq.length >= 2 ? { q: dq } : { letter });
  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <div className="ib-title">{T.title}</div>
          <div className="pb-def">{T.hint}</div>
        </div>
      </div>
      <Search value={q} onChange={setQ} placeholder={T.search} text={text} />
      <Status state={state} text={text}>
        {(d) => (
          <>
            {!d.q && (
              <div className="pr-letters" role="tablist">
                {d.letters.map((l) => (
                  <button key={l} type="button" role="tab" aria-selected={l === d.letter} className={'pr-letter' + (l === d.letter ? ' on' : '')} onClick={() => setLetter(l)}>
                    {l}
                  </button>
                ))}
              </div>
            )}
            {d.q && <div className="ib-sub">{d.terms.length ? fill(T.results, { n: d.total, q: d.q }) : fill(T.noResults, { q: d.q })}</div>}
            <ul className="pr-tree pr-index">
              {d.terms.map((t, i) => (
                <IndexNode key={(t.l || '') + i + t.t} n={t} depth={0} text={text} go={go} />
              ))}
            </ul>
            {d.q && d.total > d.terms.length && <div className="pb-def">{fill(T.more, { n: d.total - d.terms.length })}</div>}
            <div className="pr-src">{fill(text.ref.source, { version: d.version })}</div>
          </>
        )}
      </Status>
    </div>
  );
}

// ---------------- Official Guidelines ----------------
const PCS_CODE = /\b((?=[0-9A-Z]*\d)[0-9A-HJ-NP-Z]{7})\b/g;
function GuideText({ s, go, text }) {
  return String(s)
    .split(PCS_CODE)
    .map((p, i) => (i % 2 ? <CodeLink key={i} code={p} text={text} onTable={go.table} onCode={go.code} /> : p));
}

function Rule({ r, text, go }) {
  const T = text.ref.guidelines;
  return (
    <div className="pr-rule" id={'pcs-guide-' + r.id}>
      {r.h && <div className="pr-rule-h">{r.h}</div>}
      <div className="pr-rule-b">
        <span className="pr-rule-id">{r.id}</span>
        <div>
          {r.text.split('\n').map((line, i) =>
            line.startsWith('[[table') ? (
              r.table && line === '[[table:' + r.id + ']]' ? (
                <table key={i} className="pr-tbl">
                  <thead>
                    <tr>
                      {r.table.cols.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {r.table.rows.map((row, j) => (
                      <tr key={j}>
                        {row.map((c, k) => (
                          <td key={k} className={k === 1 ? 'c' : ''}>
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div key={i} className="pr-note">
                  {T.table}
                </div>
              )
            ) : (
              <p key={i} className={/^Examples?:|^Exceptions?:/.test(line) ? 'pr-ex' : line.startsWith('•') ? 'pr-bul' : ''}>
                <GuideText s={line} go={go} text={text} />
              </p>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

export function PcsGuidelines({ text, start = '', go }) {
  const T = text.ref.guidelines;
  const state = useRef_('guidelines');
  const [q, setQ] = React.useState('');
  const dq = useDebounced(q.trim().toLowerCase(), 150);
  React.useEffect(() => {
    if (start && state.data) reveal(document.getElementById('pcs-guide-' + start), 'start');
  }, [start, state.data]);
  const groupOf = (id) => text.ref.groups.find((g) => id.startsWith(g.prefix));
  const subOf = (g, id) => (g && g.subs ? g.subs.find((s) => id.startsWith(s.prefix)) : null);
  return (
    <div className="ib">
      <Status state={state} text={text}>
        {(d) => {
          const rules = dq ? d.rules.filter((r) => (r.id + ' ' + r.h + ' ' + r.text).toLowerCase().includes(dq)) : d.rules;
          let lastG = null;
          let lastS = null;
          return (
            <>
              <div className="ib-head">
                <div>
                  <div className="ib-title">{fill(T.title, { version: d.version })}</div>
                  <div className="pb-def">{T.hint}</div>
                </div>
              </div>
              <Search value={q} onChange={setQ} placeholder={T.search} text={text} />
              {!dq && (
                <div className="pr-toc">
                  <div className="ib-sub">{T.contents}</div>
                  {text.ref.groups.map((g) => (
                    <div key={g.prefix}>
                      <button type="button" className="ib-link" onClick={() => reveal(document.getElementById('pcs-guide-g-' + g.prefix), 'start')}>
                        {g.title}
                      </button>
                      {(g.subs || []).map((s) => (
                        <div key={s.prefix} className="pr-toc-sub">
                          <button type="button" className="ib-link" onClick={() => reveal(document.getElementById('pcs-guide-g-' + s.prefix), 'start')}>
                            {s.title}
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {!rules.length && <div className="ib-empty">{text.ref.none}</div>}
              {rules.map((r) => {
                const g = groupOf(r.id);
                const s = subOf(g, r.id);
                const out = [];
                if (g && g !== lastG) out.push(<h3 key={'g' + g.prefix} id={'pcs-guide-g-' + g.prefix} className="pr-g">{g.title}</h3>);
                if (s && s !== lastS) out.push(<h4 key={'s' + s.prefix} id={'pcs-guide-g-' + s.prefix} className="pr-s">{s.title}</h4>);
                lastG = g;
                lastS = s;
                out.push(<Rule key={r.id} r={r} text={text} go={go} />);
                return out;
              })}
              <div className="pr-src">{fill(T.source, { version: d.version })}</div>
            </>
          );
        }}
      </Status>
    </div>
  );
}

// ---------------- Definitions ----------------
function Includes({ list, text }) {
  const [all, setAll] = React.useState(false);
  if (!list.length) return null;
  const show = all ? list : list.slice(0, 6);
  return (
    <div className="pr-inc">
      <b>{text.ref.definitions.inc}:</b> {show.join(' · ')}
      {list.length > show.length && (
        <>
          {' '}
          <button type="button" className="ib-link" onClick={() => setAll(true)}>
            +{list.length - show.length}
          </button>
        </>
      )}
    </div>
  );
}

export function PcsDefinitions({ text, start, onPlace }) {
  const T = text.ref.definitions;
  const [section, setSection] = React.useState(start || '0');
  usePlace(onPlace, section);
  const [q, setQ] = React.useState('');
  const dq = useDebounced(q.trim().toLowerCase(), 150);
  const state = useRef_('definitions', { section });
  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <div className="ib-title">{T.title}</div>
          <div className="pb-def">{T.hint}</div>
        </div>
      </div>
      <Status state={state} text={text}>
        {(d) => (
          <>
            <div className="pr-letters">
              {d.sections.map((s) => (
                <button key={s.code} type="button" className={'pr-chip' + (s.code === d.section.code ? ' on' : '')} onClick={() => setSection(s.code)}>
                  <b>{s.code}</b> {s.title}
                </button>
              ))}
            </div>
            <Search value={q} onChange={setQ} placeholder={text.ref.filter} text={text} />
            {d.section.axes.map((a) => {
              const terms = dq ? a.terms.filter((t) => [t.t, t.def, t.exp, ...t.inc].join(' ').toLowerCase().includes(dq)) : a.terms;
              if (!terms.length) return null;
              return (
                <div key={a.pos}>
                  <h4 className="ib-sub">
                    {a.title} <small>(char {a.pos})</small>
                  </h4>
                  <table className="pr-tbl wide">
                    <tbody>
                      {terms.map((t) => (
                        <tr key={t.t}>
                          <th>{t.t}</th>
                          <td>
                            {t.def && <div>{t.def}</div>}
                            {t.exp && <div className="pb-def">{t.exp}</div>}
                            <Includes list={t.inc} text={text} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
            <div className="pr-src">{fill(text.ref.source, { version: d.version })}</div>
          </>
        )}
      </Status>
    </div>
  );
}

// ---------------- Body Part / Device / Substance Key ----------------
const LIMIT = 200;
export function PcsKey({ text, kind, start = '', onPlace }) {
  const T = text.ref.keys[kind];
  const [q, setQ] = React.useState(start || '');
  const dq = useDebounced(q.trim().toLowerCase(), 150);
  usePlace(onPlace, q);
  const state = useRef_(kind);
  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <div className="ib-title">{T.title}</div>
          <div className="pb-def">{T.hint}</div>
        </div>
      </div>
      <Search value={q} onChange={setQ} placeholder={text.ref.filter} text={text} />
      <Status state={state} text={text}>
        {(d) => {
          const rows = dq ? d.rows.filter((r) => (r.term + ' ' + r.use.join(' ')).toLowerCase().includes(dq)) : d.rows;
          const show = rows.slice(0, LIMIT);
          return (
            <>
              <div className="ib-sub">{rows.length > LIMIT ? fill(text.ref.shown, { n: LIMIT, total: rows.length }) : fill(text.ref.count, { n: rows.length })}</div>
              {!rows.length ? (
                <div className="ib-empty">{text.ref.none}</div>
              ) : (
                <table className="pr-tbl wide">
                  <thead>
                    <tr>
                      <th>{T.term}</th>
                      <th>{T.use}</th>
                      <th>{text.ref.keys.sections}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {show.map((r) => (
                      <tr key={r.term}>
                        <td>{r.term}</td>
                        <td>
                          {r.use.map((u) => (
                            <div key={u}>
                              <b>{u}</b>
                            </div>
                          ))}
                        </td>
                        <td className="c">{r.sec.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="pr-src">{fill(text.ref.source, { version: d.version })}</div>
            </>
          );
        }}
      </Status>
    </div>
  );
}

// ---------------- Device Aggregation Table ----------------
export function PcsAggregation({ text }) {
  const T = text.ref.aggregation;
  const [q, setQ] = React.useState('');
  const dq = useDebounced(q.trim().toLowerCase(), 150);
  const state = useRef_('aggregation');
  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <div className="ib-title">{T.title}</div>
          <div className="pb-def">{T.hint}</div>
        </div>
      </div>
      <Search value={q} onChange={setQ} placeholder={text.ref.filter} text={text} />
      <Status state={state} text={text}>
        {(d) => {
          const rows = dq ? d.rows.filter((r) => JSON.stringify(r).toLowerCase().includes(dq)) : d.rows;
          return (
            <>
              <table className="pr-tbl wide">
                <thead>
                  <tr>
                    {['device', 'op', 'sys', 'parent'].map((k) => (
                      <th key={k}>{T.cols[k]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <b>{r.device}</b>
                      </td>
                      <td>{r.op}</td>
                      <td>{r.sys.join(', ')}</td>
                      <td>
                        <span className="pr-code static">{r.parent.v}</span> {r.parent.t}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <div className="ib-empty">{text.ref.none}</div>}
              <div className="pr-src">{fill(text.ref.source, { version: d.version })}</div>
            </>
          );
        }}
      </Status>
    </div>
  );
}
