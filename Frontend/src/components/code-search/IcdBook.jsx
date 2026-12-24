/* CODIVIA — browsable ICD-10-CM book (CMS Tabular List): contents → chapter → section → nested codes.
   All wording comes from GET /codes/browse (`text`); chapters / sections are loaded on demand. */
import React from 'react';
import { get } from '../../services/apiHelper.js';
import { ICD_BOOK_CHAPTER, ICD_BOOK_FIND, ICD_BOOK_SECTION } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { reveal } from './reveal.js';
import './icdBook.css';

const cache = new Map();
const load = (url) => {
  if (!cache.has(url)) cache.set(url, get(url).catch((e) => (cache.delete(url), Promise.reject(e))));
  return cache.get(url);
};
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));
// Code + 7th character, with placeholder X up to 6 characters: S70.00 + A → S70.00XA
const build7 = (code, ch) => {
  let f = code.replace('.', '');
  while (f.length < 6) f += 'X';
  f += ch;
  return f.slice(0, 3) + '.' + f.slice(3);
};
const CODE_RE = /([A-Z][0-9][0-9A-Z](?:\.[0-9A-Z]{1,4})?)/g;
const NOTE_ORDER = ['nt', 'inc', 'it', 'ex1', 'ex2', 'cf', 'uac', 'ca'];

// Note text with every code in it as a link into the book.
export function NoteText({ s, onCode }) {
  const parts = String(s).split(CODE_RE);
  return parts.map((p, i) =>
    i % 2 ? (
      <button key={i} type="button" className="ib-link" onClick={() => onCode(p)}>
        {p}
      </button>
    ) : (
      <React.Fragment key={i}>{p}</React.Fragment>
    ),
  );
}

export function Notes({ notes, text, onCode }) {
  if (!notes) return null;
  const kinds = NOTE_ORDER.filter((k) => notes[k] && notes[k].length);
  if (!kinds.length) return null;
  return (
    <table className="ib-notes">
      <tbody>
        {kinds.map((k) => (
          <tr key={k} className={'ib-nk-' + k}>
            <th>{(text.notes && text.notes[k]) || k}</th>
            <td>
              {notes[k].map((s, i) => (
                <div key={i}>
                  <NoteText s={s} onCode={onCode} />
                </div>
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Seven({ s7, text }) {
  if (!s7 || !s7.def || !s7.def.length) return null;
  return (
    <div className="ib-s7">
      {s7.note.map((n, i) => (
        <div key={i} className="ib-s7-note">
          {n}
        </div>
      ))}
      <div className="ib-s7-defs">
        <span className="ib-s7-t">{text.sevenTitle}</span>
        {s7.def.map(([c, l]) => (
          <span key={c}>
            <b>{c}</b> {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function CodeNode({ n, s7, depth, ctx }) {
  const rule = n.s7 && n.s7.def.length ? n.s7 : s7;
  const open = !!ctx.open[n.c];
  const sel = ctx.sel === n.c;
  const { text } = ctx;
  const badge = n.b ? (
    <span className="ib-badge ok">✓ {text.billable}</span>
  ) : n.x7 ? (
    <span className="ib-badge s7">{text.needs7}</span>
  ) : null;
  return (
    <div className={'ib-node' + (depth === 0 ? ' top' : '')}>
      <div
        className={'ib-row' + (sel ? ' sel' : '') + (ctx.focus === n.c ? ' focus' : '')}
        data-code={n.c}
        onClick={() => {
          ctx.select(sel ? '' : n.c);
          if (n.k && !open) ctx.toggle(n.c);
        }}
      >
        <button
          type="button"
          className={'ib-caret' + (n.k ? '' : ' leaf') + (open ? ' open' : '')}
          aria-label={open ? 'Collapse' : 'Expand'}
          disabled={!n.k}
          onClick={(e) => {
            e.stopPropagation();
            ctx.toggle(n.c);
          }}
        >
          {n.k ? '▸' : '•'}
        </button>
        <span className="ib-code">{n.c}</span>
        <span className="ib-desc">{n.d}</span>
        {(n.n || n.s7) && !ctx.details && !sel && <span className="ib-has" title="Has notes">ⓘ</span>}
        {badge}
      </div>
      {(ctx.details || sel) && (n.n || n.s7) && (
        <div className="ib-detail">
          <Notes notes={n.n} text={text} onCode={ctx.goCode} />
          <Seven s7={n.s7} text={text} />
        </div>
      )}
      {sel && n.b && <UseBar code={n.c} desc={n.d} ctx={ctx} />}
      {sel && n.x7 && rule && (
        <div className="ib-build">
          <span className="ib-build-t">{text.sevenTitle}:</span>
          {rule.def.map(([c, l]) => (
            <UseBar key={c} code={build7(n.c, c)} desc={n.d + ', ' + l} ctx={ctx} small />
          ))}
        </div>
      )}
      {open && n.k && (
        <div className="ib-kids">
          {n.k.map((k) => (
            <CodeNode key={k.c} n={k} s7={rule} depth={depth + 1} ctx={ctx} />
          ))}
        </div>
      )}
    </div>
  );
}

function UseBar({ code, desc, ctx, small }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className={'ib-use' + (small ? ' sm' : '')} onClick={(e) => e.stopPropagation()}>
      <b className="ib-code">{code}</b>
      <span className="ib-use-d">{desc}</span>
      <button
        type="button"
        className="ib-btn"
        onClick={() => {
          navigator.clipboard?.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
      >
        {copied ? '✓ Copied' : 'Copy'}
      </button>
      {ctx.onUse && (
        <button type="button" className="ib-btn primary" onClick={() => ctx.onUse(code, desc)}>
          {ctx.text.useCode}
        </button>
      )}
    </div>
  );
}

const viewKey = (v) => v.type + ':' + (v.n || v.id || '') + ':' + (v.focus || '');

// codes with children, and the path of codes down to `target`
const walk = (list, fn, path = []) =>
  list.forEach((n) => {
    fn(n, path);
    if (n.k) walk(n.k, fn, path.concat(n.c));
  });

// startCode: open the book at this code (e.g. from the builder's "Open in the book").
export function IcdBook({ book, text, onUse, startCode = '' }) {
  const [view, setView] = React.useState({ type: 'contents' }); // contents | chapter {n} | section {id, focus}
  // loaded page + the view it belongs to (the previous page is never drawn with the new view)
  const [loaded, setLoaded] = React.useState({ key: '', data: null });
  const [error, setError] = React.useState('');
  const [open, setOpen] = React.useState({});
  const [details, setDetails] = React.useState(false);
  const [sel, setSel] = React.useState('');
  const [find, setFind] = React.useState('');
  const [findErr, setFindErr] = React.useState('');
  const top = React.useRef(null);

  React.useEffect(() => {
    if (view.type === 'contents') return undefined;
    let live = true;
    setError('');
    load(view.type === 'chapter' ? ICD_BOOK_CHAPTER(view.n) : ICD_BOOK_SECTION(view.id))
      .then((d) => {
        if (!live) return;
        setLoaded({ key: viewKey(view), data: d });
        if (view.type !== 'section') return;
        const o = {};
        if (view.focus)
          walk(d.codes, (n, path) => {
            if (n.c === view.focus) path.forEach((c) => (o[c] = true));
          });
        setOpen(o);
        setSel(view.focus || '');
      })
      .catch((e) => live && setError(errorText(e)));
    return () => {
      live = false;
    };
  }, [view]);

  const data = view.type !== 'contents' && loaded.key === viewKey(view) ? loaded.data : null;

  // bring the focused code (or the page top) into view, only when it is out of sight
  React.useEffect(() => {
    if (!data) return;
    const el = view.focus && top.current?.querySelector(`[data-code="${view.focus}"]`);
    if (el) reveal(el, 'center');
    else reveal(top.current, 'start');
  }, [data, view]);

  const goCode = (raw) => {
    setFindErr('');
    load(ICD_BOOK_FIND(raw))
      .then((r) => setView({ type: 'section', id: r.section, focus: r.code }))
      .catch(() => setFindErr(text.notFound));
  };

  React.useEffect(() => {
    if (startCode) goCode(startCode);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!book || !book.available) return <div className="ib-empty">{text.unavailable}</div>;

  const ctx = {
    open,
    details,
    sel,
    text,
    focus: view.focus,
    onUse,
    goCode,
    select: setSel,
    toggle: (c) => setOpen((o) => ({ ...o, [c]: !o[c] })),
  };
  const allOpen = data && data.codes && Object.values(open).some(Boolean);

  const crumbs = [
    <button key="c" type="button" className="ib-link" onClick={() => setView({ type: 'contents' })}>
      {text.chapters}
    </button>,
  ];
  if (view.type === 'chapter') crumbs.push(<span key="n">{fill(text.chapter, { n: view.n })}</span>);
  if (view.type === 'section' && data)
    crumbs.push(
      <button key="n" type="button" className="ib-link" onClick={() => setView({ type: 'chapter', n: data.chapter.n })}>
        {fill(text.chapter, { n: data.chapter.n })}
      </button>,
      <span key="s">{data.id}</span>,
    );

  return (
    <div className="ib" ref={top}>
      <div className="ib-head">
        <div>
          <div className="ib-title">{fill(text.title, { version: book.version })}</div>
          <div className="ib-crumbs">
            {crumbs.map((c, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="ib-sep">/</span>}
                {c}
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
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder={text.findPlaceholder} />
          <button type="submit" className="ib-btn primary">
            {text.go}
          </button>
          {findErr && <span className="ib-err">{findErr}</span>}
        </form>
      </div>

      {error && <div className="ib-err block">{error}</div>}

      {view.type === 'contents' && (
        <>
          <h3 className="ib-h">{text.subtitle}</h3>
          <h4 className="ib-sub">{text.contents}</h4>
          <table className="ib-toc">
            <tbody>
              {book.chapters.map((c) => (
                <tr key={c.n} onClick={() => setView({ type: 'chapter', n: c.n })}>
                  <td className="n">{c.n}</td>
                  <td className="r">{c.range}</td>
                  <td>
                    <button type="button" className="ib-link">
                      {c.desc}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ib-intro">
            {book.intro
              .filter((s) => s.type !== 'title')
              .map((s, i) =>
                s.type === 'subtitle' ? (
                  <h4 key={i} className="ib-sub">
                    {s.title}
                  </h4>
                ) : (
                  <div key={i} className="ib-intro-i">
                    <b>{s.title}</b>
                    {s.notes.map((n, j) => (
                      <p key={j}>{n}</p>
                    ))}
                  </div>
                ),
              )}
          </div>
        </>
      )}

      {view.type !== 'contents' && !data && !error && <div className="ib-empty">{text.loading}</div>}

      {view.type === 'chapter' && data && (
        <>
          <h3 className="ib-h">
            {fill(text.chapter, { n: data.n })} · {data.desc} ({data.range})
          </h3>
          <Notes notes={data.notes} text={text} onCode={goCode} />
          <table className="ib-toc">
            <tbody>
              {data.sections.map((s) => (
                <tr key={s.id} onClick={() => setView({ type: 'section', id: s.id })}>
                  <td className="r">{s.id}</td>
                  <td>
                    <button type="button" className="ib-link">
                      {s.desc}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {view.type === 'section' && data && (
        <>
          <h3 className="ib-h">
            {data.desc} ({data.id})
          </h3>
          <Notes notes={data.notes} text={text} onCode={goCode} />
          <div className="ib-tools">
            <button
              type="button"
              className="ib-btn"
              onClick={() => {
                if (allOpen) return setOpen({});
                const o = {};
                walk(data.codes, (n) => n.k && (o[n.c] = true));
                setOpen(o);
              }}
            >
              {allOpen ? text.hideChildren : text.showChildren}
            </button>
            <button type="button" className={'ib-btn' + (details ? ' on' : '')} onClick={() => setDetails(!details)}>
              {details ? text.hideDetails : text.showDetails}
            </button>
          </div>
          <div className="ib-tree">
            {data.codes.map((n) => (
              <CodeNode key={n.c} n={n} depth={0} ctx={ctx} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
