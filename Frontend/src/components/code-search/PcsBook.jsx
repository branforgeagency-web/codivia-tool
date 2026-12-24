/* CODIVIA — ICD-10-PCS in Code Search: the book (section → body system → operation table) and the
   stand-alone builder (one character at a time). Data: GET /codes/pcs-book, GET /codes/pcs-builder;
   wording: `pcsText` from GET /codes/browse. */
import React from 'react';
import { get } from '../../services/apiHelper.js';
import { CODE_PCS_BOOK, CODE_PCS_BUILDER } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { reveal } from './reveal.js';
import './icdBook.css';
import { CopyUse } from './CopyUse.jsx';

const cache = new Map();
const load = (url, params) => {
  const key = url + '?' + new URLSearchParams(params);
  if (!cache.has(key)) cache.set(key, get(url, { params }).catch((e) => (cache.delete(key), Promise.reject(e))));
  return cache.get(key);
};
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));

function useStep(url, prefix) {
  const [state, setState] = React.useState({ data: null, error: '' });
  React.useEffect(() => {
    let live = true;
    setState((s) => ({ data: s.data, error: '' }));
    load(url, { prefix })
      .then((data) => live && setState({ data, error: '' }))
      .catch((e) => live && setState({ data: null, error: errorText(e) }));
    return () => {
      live = false;
    };
  }, [url, prefix]);
  return state;
}

// start: up to 3 characters = the place in the book; a 4th (from the index, e.g. 0FT4) marks that body part
export function PcsBook({ text, start = '', onBuild, onGuide, onPlace }) {
  const [prefix, setPrefix] = React.useState(start.slice(0, 3));
  const mark = start.length === 4 && prefix === start.slice(0, 3) ? start[3] : '';
  React.useEffect(() => {
    setPrefix(start.slice(0, 3));
  }, [start]);
  React.useEffect(() => {
    if (onPlace) onPlace(mark ? prefix + mark : prefix);
  }, [prefix]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error } = useStep(CODE_PCS_BOOK, prefix);
  const top = React.useRef(null);
  React.useEffect(() => {
    reveal(top.current, 'start');
  }, [data]);

  if (error) return <div className="ib-err block">{error}</div>;
  if (!data) return <div className="ib-empty">{text.loading}</div>;
  if (!data.available) return <div className="ib-empty">{text.unavailable}</div>;
  const stale = data.prefix !== prefix;

  return (
    <div className="ib" ref={top} style={stale ? { opacity: 0.6 } : null}>
      <div className="ib-head">
        <div>
          {prefix && (
            <button type="button" className="ib-btn pr-up" onClick={() => setPrefix(prefix.slice(0, -1))}>
              {text.up}
            </button>
          )}
          <div className="ib-title">{fill(text.title, { version: data.version })}</div>
          <div className="ib-crumbs">
            <button type="button" className="ib-link" onClick={() => setPrefix('')}>
              {text.sections}
            </button>
            {data.path.map((p, i) => (
              <React.Fragment key={i}>
                <span className="ib-sep">/</span>
                {i < data.path.length - 1 ? (
                  <button type="button" className="ib-link" onClick={() => setPrefix(prefix.slice(0, i + 1))}>
                    {p.code} {p.label}
                  </button>
                ) : (
                  <span>
                    {p.code} {p.label}
                  </span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {data.items ? (
        <>
          <h4 className="ib-sub">{data.path.length ? data.axis : text.contents}</h4>
          <table className="ib-toc">
            <tbody>
              {data.items.map((it) => (
                <tr key={it.code} onClick={() => setPrefix(prefix + it.code)}>
                  <td className="r">{prefix + it.code}</td>
                  <td>
                    <button type="button" className="ib-link">
                      {it.label}
                    </button>
                    {it.def && <div className="pb-def">{it.def}</div>}
                  </td>
                  <td className="pb-n">{data.path.length < 2 && fill(text.tables, { n: it.tables })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <>
          <table className="pb-head">
            <tbody>
              {data.path.map((p) => (
                <tr key={p.title}>
                  <th>{p.title}</th>
                  <td className="c">{p.code}</td>
                  <td>
                    {p.label}
                    {p.title === data.path[2].title && data.def && <div className="pb-def">{data.def}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.guides && data.guides.length > 0 && onGuide && (
            <div className="pr-guides" title={text.guidesHint}>
              <b>{fill(text.guidesFor, { op: data.path[2].label })}:</b>
              {data.guides.map((id) => (
                <button key={id} type="button" className="pr-chip" onClick={() => onGuide(id)}>
                  {id}
                </button>
              ))}
            </div>
          )}
          <div className="ib-tools">
            <button type="button" className="ib-btn primary" onClick={() => onBuild(prefix)}>
              {text.build}
            </button>
          </div>
          {data.rows.map((row, i) => (
            <div key={i} className="pb-rowwrap">
              {data.rows.length > 1 && <div className="pb-rown">{fill(text.row, { n: i + 1 })}</div>}
              <table className="pb-grid">
                <thead>
                  <tr>
                    {data.columns.map((c, j) => (
                      <th key={j}>
                        {c} <small>(char {j + 4})</small>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {row.map((vals, j) => (
                      <td key={j}>
                        {vals.map((v) =>
                          j === 0 ? (
                            <button
                              key={v.code}
                              type="button"
                              className={'pb-val link' + (v.code === mark ? ' mark' : '')}
                              title={text.build}
                              onClick={() => onBuild(prefix + v.code)}
                            >
                              <b>{v.code}</b> {v.label}
                            </button>
                          ) : (
                            <div key={v.code} className="pb-val">
                              <b>{v.code}</b> {v.label}
                            </div>
                          ),
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export function PcsBuild({ text, start = '', onUse, onOpenTable, onPlace }) {
  const [prefix, setPrefix] = React.useState(start);
  const [filter, setFilter] = React.useState('');
  React.useEffect(() => {
    setPrefix(start);
  }, [start]);
  React.useEffect(() => {
    if (onPlace) onPlace(prefix);
  }, [prefix]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    setFilter('');
  }, [prefix]);
  const { data: step, error } = useStep(CODE_PCS_BUILDER, prefix);

  if (error) return <div className="ib-err block">{error}</div>;
  if (!step) return <div className="ib-empty">{text.loading}</div>;
  if (!step.available) return <div className="ib-empty">{text.unavailable}</div>;
  const t = filter.toLowerCase().trim();
  const options = (step.options || []).filter((o) => !t || (o.code + ' ' + o.label).toLowerCase().includes(t));

  return (
    <div className="ib">
      <div className="ib-head">
        <div>
          <div className="ib-title">
            {text.buildTitle} · FY {step.version}
          </div>
          <div className="ib-crumbs">{text.buildHint}</div>
        </div>
        {prefix && (
          <div className="ib-tools">
            <button type="button" className="ib-btn" onClick={() => setPrefix(prefix.slice(0, -1))}>
              {text.backChar}
            </button>
            <button type="button" className="ib-btn" onClick={() => setPrefix('')}>
              {text.restart}
            </button>
          </div>
        )}
      </div>
      <div className="pb-chars">
        {Array.from({ length: 7 }, (_, i) => {
          const p = (step.path || [])[i];
          return (
            <button
              type="button"
              key={i}
              className={'pb-ch' + (p ? ' set' : '') + (i === prefix.length ? ' cur' : '')}
              disabled={!p}
              title={p ? `${p.title}: ${p.label}` : ''}
              onClick={() => setPrefix(prefix.slice(0, i))}
            >
              <span>{p ? p.code : '·'}</span>
              <small>{p ? p.title : i + 1}</small>
            </button>
          );
        })}
      </div>
      {(step.path || []).length > 0 && (
        <table className="pb-head">
          <tbody>
            {step.path.map((p) => (
              <tr key={p.pos} title={p.def || ''}>
                <th>{p.title}</th>
                <td className="c">{p.code}</td>
                <td>{p.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {step.invalid ? (
        <div className="ib-err block">
          {text.invalid}{' '}
          <button type="button" className="ib-btn" onClick={() => setPrefix(prefix.slice(0, -1))}>
            {text.back}
          </button>
        </div>
      ) : step.code ? (
        <>
          <div className="pb-done">{text.done}</div>
          <CopyUse code={step.code} desc={step.desc} useLabel={text.useCode} onUse={onUse} />
          <button type="button" className="ib-link" onClick={() => onOpenTable(step.code.slice(0, 3))}>
            {text.openTable} ({step.code.slice(0, 3)})
          </button>
        </>
      ) : (
        <>
          <div className="pb-pick">
            <b>
              {step.pos}. {step.axis}
            </b>
            {(step.options || []).length > 8 && (
              <input value={filter} placeholder={text.filter} onChange={(e) => setFilter(e.target.value)} />
            )}
          </div>
          <div className="pb-opts">
            {options.map((o) => (
              <button type="button" key={o.code} onClick={() => setPrefix(prefix + o.code)} title={o.def || ''}>
                <b>{o.code}</b>
                <span>{o.label}</span>
                {o.def && <small>{o.def}</small>}
              </button>
            ))}
            {!options.length && <div className="ib-empty">{text.noMatch}</div>}
          </div>
        </>
      )}
    </div>
  );
}
