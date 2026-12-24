/* CODIVIA — "Browse CPT" / "Browse HCPCS II": the Code Search code list (codeDB, already loaded) grouped
   by the ranges / letters in `codeBooks` from GET /codes/browse (BE config/codeBooks.js). */
import React from 'react';
import { isAddOn } from '../../utils/codes.js';
import './icdBook.css';
import { reveal } from './reveal.js';

const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));
const matcher = (g) => {
  if (g.pattern) {
    const re = new RegExp(g.pattern);
    return (c) => re.test(c);
  }
  return (c) => c.length === g.from.length && /^\d+$/.test(c) && c >= g.from && c <= g.to;
};
const rangeOf = (g) => (g.from ? (g.from === g.to ? g.from : g.from + '–' + g.to) : g.code || '');

// Tree { id, label, range, codes, kids }; lists over `splitOver` codes are cut into blocks of 100 (same leading characters).
function buildTree(rows, conf, text) {
  const mk = (g, id) => ({
    id,
    label: g.label,
    range: rangeOf(g),
    test: matcher(g),
    codes: [],
    kids: (g.kids || []).map((k, i) => mk(k, id + '.' + i)),
  });
  const top = conf.groups.map((g, i) => mk(g, String(i)));
  const other = { id: 'other', label: conf.otherLabel, range: '', codes: [], kids: [] };
  rows.forEach((r) => {
    const g = top.find((n) => n.test(r[1]));
    if (!g) return other.codes.push(r);
    const k = g.kids.find((n) => n.test(r[1]));
    (k || g).codes.push(r);
  });
  if (other.codes.length) top.push(other);
  const byId = {};
  const finish = (n) => {
    n.kids = n.kids.filter((k) => finish(k) > 0);
    n.blocks = null;
    if (n.codes.length > (text.splitOver || 150)) {
      const map = new Map();
      n.codes.forEach((r) => {
        const key = r[1].length >= 5 ? r[1].slice(0, r[1].length - 2) : r[1][0];
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(r);
      });
      n.blocks = [...map.entries()].map(([key, list], i) => ({
        id: n.id + '#' + i,
        key,
        label: fill(text.block, { from: list[0][1], to: list[list.length - 1][1] }),
        codes: list,
      }));
      n.blocks.forEach((b) => (byId[b.id] = { ...b, kids: [], parent: n.id })); // a block is a leaf
    }
    byId[n.id] = n;
    n.count = n.codes.length + n.kids.reduce((a, k) => a + k.count, 0);
    return n.count;
  };
  const list = top.filter((n) => finish(n) > 0);
  // parent links for the breadcrumb
  const link = (n, parent) => {
    n.parent = parent;
    n.kids.forEach((k) => link(k, n.id));
  };
  list.forEach((n) => link(n, null));
  return { list, byId };
}

function CodeRow({ r, sel, onSel, text, onUse }) {
  const [copied, setCopied] = React.useState(false);
  const addOn = r[0] === 2 && isAddOn(r);
  return (
    <div className={'ib-node top'}>
      <div className={'ib-row' + (sel ? ' sel' : '')} data-code={r[1]} onClick={() => onSel(sel ? '' : r[1])}>
        <span className="ib-code">{r[2]}</span>
        <span className={'ib-desc' + (sel ? '' : ' cb-clamp')}>{r[3]}</span>
        {addOn && <span className="ib-badge s7">{text.addOn}</span>}
      </div>
      {sel && (
        <div className="ib-use" onClick={(e) => e.stopPropagation()}>
          <b className="ib-code">{r[2]}</b>
          <span className="ib-use-d">{addOn ? text.addOnHint : ''}</span>
          <button
            type="button"
            className="ib-btn"
            onClick={() => {
              navigator.clipboard?.writeText(r[2]);
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
          {onUse && (
            <button type="button" className="ib-btn primary" onClick={() => onUse(r)}>
              {text.useCode}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function CodeSetBook({ setKey, conf, text, codeDB, dbStatus, onUse }) {
  const rows = React.useMemo(() => (codeDB || []).filter((r) => r[0] === conf.sys), [codeDB, conf.sys]);
  const tree = React.useMemo(() => buildTree(rows, conf, text), [rows, conf, text]);
  const [at, setAt] = React.useState(null); // node or block id; null = contents
  const [sel, setSel] = React.useState('');
  const [find, setFind] = React.useState('');
  const [findErr, setFindErr] = React.useState('');
  const top = React.useRef(null);

  React.useEffect(() => {
    const el = sel && top.current?.querySelector(`[data-code="${sel}"]`);
    if (el) reveal(el, 'center');
    else reveal(top.current, 'start');
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  if (dbStatus !== 'ready' || !codeDB) return <div className="ib-empty">{text.loading}</div>;

  const go = (id) => {
    setSel('');
    setAt(id);
  };
  const goCode = (raw) => {
    const c = raw.toUpperCase().replace(/[^0-9A-Z]/g, '');
    const r = rows.find((x) => x[1] === c);
    if (!r) return setFindErr(text.notFound);
    setFindErr('');
    const all = Object.values(tree.byId);
    const where = all.find((n) => n.key && n.codes.includes(r)) || all.find((n) => !n.blocks && n.codes.includes(r));
    setSel(c);
    setAt(where.id);
  };

  const node = at ? tree.byId[at] : null;
  const crumbs = [];
  for (let id = at; id; id = tree.byId[id].parent) crumbs.unshift(tree.byId[id]);
  const codes = node && (node.key ? node.codes : !node.blocks ? node.codes : null);

  return (
    <div className="ib" ref={top}>
      <div className="ib-head">
        <div>
          <div className="ib-title">{conf.title}</div>
          <div className="ib-crumbs">
            <button type="button" className="ib-link" onClick={() => go(null)}>
              {text.contents}
            </button>
            {crumbs.map((n, i) => (
              <React.Fragment key={n.id}>
                <span className="ib-sep">/</span>
                {i < crumbs.length - 1 ? (
                  <button type="button" className="ib-link" onClick={() => go(n.id)}>
                    {n.label}
                  </button>
                ) : (
                  <span>{n.label}</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
        <form
          className="ib-find"
          onSubmit={(e) => {
            e.preventDefault();
            if (find.trim()) goCode(find.trim());
          }}
        >
          <input
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={fill(text.findPlaceholder, { example: (text.examples || {})[setKey] || '' })}
          />
          <button type="submit" className="ib-btn primary">
            {text.go}
          </button>
          {findErr && <span className="ib-err">{findErr}</span>}
        </form>
      </div>
      {conf.notice && <div className="cb-notice">{conf.notice}</div>}

      {(!node || node.kids.length > 0 || node.blocks) && (
        <table className="ib-toc">
          <tbody>
            {(node ? node.kids : tree.list).map((n) => (
              <tr key={n.id} onClick={() => go(n.id)}>
                <td className="r">{n.range}</td>
                <td>
                  <button type="button" className="ib-link">
                    {n.label}
                  </button>
                </td>
                <td className="pb-n">{fill(text.codes, { n: n.count })}</td>
              </tr>
            ))}
            {node &&
              node.blocks &&
              node.blocks.map((b) => (
                <tr key={b.id} onClick={() => go(b.id)}>
                  <td className="r">{b.key + '…'}</td>
                  <td>
                    <button type="button" className="ib-link">
                      {b.label}
                    </button>
                  </td>
                  <td className="pb-n">{fill(text.codes, { n: b.codes.length })}</td>
                </tr>
              ))}
          </tbody>
        </table>
      )}

      {node && node.kids.length > 0 && !node.blocks && node.codes.length > 0 && (
        <h4 className="ib-sub">{conf.otherLabel}</h4>
      )}
      {codes && codes.length > 0 && (
        <div className="ib-tree">
          {codes.map((r) => (
            <CodeRow key={r[1]} r={r} sel={sel === r[1]} onSel={setSel} text={text} onUse={onUse} />
          ))}
        </div>
      )}
    </div>
  );
}
