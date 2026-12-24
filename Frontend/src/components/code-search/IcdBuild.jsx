/* CODIVIA — Build ICD-10-CM Code: chapter → section → category → each further character → 7th character.
   Every step comes from GET /codes/icd-builder?at=… ; wording from `text.build` (GET /codes/browse).
   In depth: each step says which character it fills and what it decides (laterality, episode of care …),
   the words that differ between choices are marked, the 7 character boxes fill as you go, and the
   finished code gets a report (structure, CC/MCC, MDC + DRGs, Medicare Code Editor flags, every note). */
import React from 'react';
import { get } from '../../services/apiHelper.js';
import { ICD_BUILDER } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { Notes, NoteText } from './IcdBook.jsx';
import { CopyUse } from './CopyUse.jsx';
import { reveal } from './reveal.js';
import './icdBook.css';

const cache = new Map();
const loadStep = (at) => {
  if (!cache.has(at)) cache.set(at, get(ICD_BUILDER, { params: { at } }).catch((e) => (cache.delete(at), Promise.reject(e))));
  return cache.get(at);
};
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (o[k] == null ? '' : o[k]));

// The option title with the words that make it different from its siblings marked.
function Marked({ label, hi }) {
  if (!hi || !hi.length) return label;
  const set = new Set(hi);
  return String(label)
    .split(/(\s+)/)
    .map((w, i) => (set.has(w.toLowerCase().replace(/[^a-z0-9-]/g, '')) ? <mark key={i}>{w}</mark> : w));
}

// 7 boxes: the category (characters 1-3) and one per character after it; click one to choose it again.
function CharBoxes({ chars, next, sectionAt, onGo, t }) {
  const rows = chars || [];
  const boxes = rows.map((r, i) => {
    let target = sectionAt;
    if (i > 0) {
      const prev = rows.slice(0, i).reverse().find((x) => x.axis !== t.placeholderAxis);
      target = prev ? prev.at : sectionAt;
    }
    return { ...r, target, x: r.axis === t.placeholderAxis };
  });
  return (
    <div className="pb-chars bd-chars">
      {boxes.map((b) => (
        <button
          type="button"
          key={b.pos}
          className={'pb-ch set' + (b.pos === '1-3' ? ' wide' : '')}
          disabled={b.x}
          title={`${b.pos}: ${b.axis} — ${b.meaning}`}
          onClick={() => onGo(b.target)}
        >
          <span>{b.ch}</span>
          <small>{b.axis}</small>
        </button>
      ))}
      {next && (
        <div className={'pb-ch cur' + (next.pos === '1-3' ? ' wide' : '')}>
          <span>?</span>
          <small>{next.axis}</small>
        </div>
      )}
    </div>
  );
}

function Report({ step, text, t, onGo }) {
  const r = step.result;
  const f = r.facts;
  const ft = t.facts || {};
  const cols = t.structureCols || {};
  return (
    <div className="bd-report">
      <div className="bd-sec">
        <h4>{t.structure}</h4>
        <table className="pb-head bd-struct">
          <thead>
            <tr>
              <th>{cols.pos}</th>
              <th>{cols.ch}</th>
              <th>{cols.axis}</th>
              <th>{cols.meaning}</th>
            </tr>
          </thead>
          <tbody>
            {(step.chars || []).map((c) => (
              <tr key={c.pos}>
                <td>{c.pos}</td>
                <td className="c">{c.ch}</td>
                <td>{c.axis}</td>
                <td>{c.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bd-sec">
        <h4>{t.report}</h4>
        <div className="bd-facts">
          <span className="bd-chip ok">✓ {ft.billable}</span>
          <span className="bd-chip">{fill(ft.length, { n: r.code.replace('.', '').length })}</span>
          {f && (
            <span className={'bd-chip sev' + f.severity.level}>
              {ft.severity}: <b>{f.severity.label}</b>
            </span>
          )}
        </div>
        {f && f.severity.hac && <div className="bd-line">{fill(ft.hac, { n: f.severity.hac })}</div>}
        {f && (
          <div className="bd-line">
            <b>{ft.principal}:</b>{' '}
            {f.principal.length ? (
              f.principal.map((p) => (
                <div key={p.mdc} className="bd-mdc">
                  <div>{fill(ft.mdc, { mdc: p.mdc, title: p.title })}</div>
                  {p.drgs.length > 0 && (
                    <ul>
                      {p.drgs.map((d) => (
                        <li key={d.drg}>
                          <b>{d.drg}</b> {d.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            ) : (
              <span className="bd-muted">{ft.noMdc}</span>
            )}
          </div>
        )}
        {f && (
          <div className="bd-line">
            <b>{ft.edits}:</b>
            {f.flags.length ? (
              <div className="bd-flags">
                {f.flags.map((x) => (
                  <div key={x.key} className={'bd-flag ' + x.tone}>
                    <b>{x.label}</b> — {x.msg}
                  </div>
                ))}
              </div>
            ) : (
              <span className="bd-muted"> {ft.noEdits}</span>
            )}
          </div>
        )}
        {f && <div className="bd-src">{fill(ft.source, { version: f.version })}</div>}
      </div>

      {r.notes && r.notes.length > 0 && (
        <div className="bd-sec">
          <h4>{t.notesAll}</h4>
          <div className="bd-muted">{t.notesHint}</div>
          {r.notes.map((g) => (
            <div key={g.kind} className={'bd-ng ib-nk-' + g.kind}>
              <div className="bd-ng-h">
                <b>{(text.notes || {})[g.kind] || g.kind}</b>
                <span>{(text.noteMeaning || {})[g.kind]}</span>
              </div>
              {g.items.map((it, i) => (
                <div key={i} className="bd-ni">
                  <NoteText s={it.text} onCode={onGo} />
                  <small>{fill(t.notesFrom, { code: it.from })}</small>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {r.alternatives && r.alternatives.length > 0 && (
        <div className="bd-sec">
          <h4>{t.alternatives}</h4>
          <div className="bd-muted">{t.alternativesHint}</div>
          <div className="pb-opts bd-opts">
            {r.alternatives.map((o) => (
              <button type="button" key={o.at} onClick={() => onGo(o.at)}>
                <b>{o.code}</b>
                <span>
                  <Marked label={o.label} hi={o.hi} />
                </span>
                <small>{o.billable ? '✓ ' + text.billable : o.needs7 ? text.needs7 : o.more ? '▸ ' + t.more : ''}</small>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function IcdBuild({ text, start = '', onUse, onOpenBook }) {
  const t = text.build || {};
  const [at, setAt] = React.useState(start);
  const [step, setStep] = React.useState(null); // { ...response } for `at`
  const [error, setError] = React.useState('');
  const [filter, setFilter] = React.useState('');
  const [from, setFrom] = React.useState('');
  const top = React.useRef(null);

  React.useEffect(() => {
    let live = true;
    setError('');
    setFilter('');
    loadStep(at)
      .then((r) => live && setStep(r))
      .catch((e) => {
        if (!live) return;
        setError(e && e.status === 404 ? t.invalid : errorText(e));
      });
    return () => {
      live = false;
    };
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    reveal(top.current, 'start');
  }, [step]);

  const current = step && step.at === String(at).toUpperCase() ? step : null;
  if (step && !step.available) return <div className="ib-empty">{text.unavailable}</div>;

  const q = filter.toLowerCase().trim();
  const options = current ? current.options.filter((o) => !q || (o.code + ' ' + o.label).toLowerCase().includes(q)) : [];
  const path = (current || step || { path: [] }).path || [];
  const withNotes = path.filter((p) => p.notes);
  const sectionStep = path.find((p) => p.kind === 'section');
  // back one step; from a finished code with a 7th character, back to the 7th-character choice
  const back = () => {
    const last = path[path.length - 1];
    if (current && current.step === 'done' && last && current.result.code !== last.code) return setAt(last.at);
    return setAt(path.length > 1 ? path[path.length - 2].at : '');
  };
  const heading = (c) =>
    c.pos === '1-3' ? t.categoryStep : c.pos ? fill(t.charStep, { pos: c.pos, axis: c.axis }) : (t.steps || {})[c.step];

  return (
    <div className="ib" ref={top}>
      <div className="ib-head">
        <div>
          <div className="ib-title">
            {t.title}
            {step && step.version ? ' · FY ' + step.version : ''}
          </div>
          <div className="ib-crumbs">{t.hint}</div>
        </div>
        <form
          className="ib-find"
          onSubmit={(e) => {
            e.preventDefault();
            if (from.trim()) setAt(from.trim().toUpperCase());
          }}
        >
          <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder={t.start} />
          <button type="submit" className="ib-btn primary">
            {text.go}
          </button>
        </form>
      </div>

      {/* the steps taken so far: click one to go back to it */}
      <div className="bd-path">
        <button type="button" className={'bd-step' + (at ? '' : ' cur')} onClick={() => setAt('')}>
          <span>{text.chapters}</span>
        </button>
        {path.map((p, i) => (
          <button
            key={p.at}
            type="button"
            className={'bd-step' + (i === path.length - 1 ? ' last' : '')}
            onClick={() => setAt(p.at)}
            title={p.label}
          >
            <b>{p.code}</b>
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      {current && (current.chars || current.pos) && (
        <CharBoxes
          chars={current.chars}
          next={current.step !== 'done' && current.pos ? { pos: current.pos, axis: current.axis } : null}
          sectionAt={sectionStep ? sectionStep.at : ''}
          onGo={setAt}
          t={t}
        />
      )}

      {error && (
        <div className="ib-err block">
          {error}{' '}
          <button type="button" className="ib-btn" onClick={() => setAt('')}>
            {t.restart}
          </button>
        </div>
      )}
      {!error && !current && <div className="ib-empty">{text.loading}</div>}

      {current && current.step !== 'done' && withNotes.length > 0 && (
        <div className="bd-notes">
          {withNotes.map((p, i) => (
            <details key={p.at} open={i === withNotes.length - 1}>
              <summary>
                <b>{p.code}</b> {p.label}
              </summary>
              <Notes notes={p.notes} text={text} onCode={(c) => setAt(c)} />
            </details>
          ))}
        </div>
      )}

      {current && current.step === 'done' && (
        <>
          <div className="pb-done">✓ {t.done}</div>
          <CopyUse code={current.result.code} desc={current.result.desc} useLabel={text.useCode} onUse={onUse} />
          {current.result.code.includes('X') && <div className="bd-hint">{t.placeholder}</div>}
          <div className="ib-tools bd-acts">
            <button type="button" className="ib-btn" onClick={back}>
              {t.back}
            </button>
            {onOpenBook && (
              <button type="button" className="ib-btn" onClick={() => onOpenBook(current.result.code)}>
                {t.openInBook}
              </button>
            )}
            <button type="button" className="ib-btn" onClick={() => setAt('')}>
              {t.restart}
            </button>
          </div>
          <Report step={current} text={text} t={t} onGo={setAt} />
        </>
      )}

      {current && current.step !== 'done' && (
        <>
          <div className="pb-pick">
            <b>
              {path.length + 1}. {heading(current)}
            </b>
            {current.options.length > 8 && (
              <input value={filter} placeholder={t.filter} onChange={(e) => setFilter(e.target.value)} />
            )}
            {path.length > 0 && (
              <button type="button" className="ib-btn" onClick={back}>
                {t.back}
              </button>
            )}
          </div>
          {current.step === 'seventh' && current.seventh && (
            <div className="bd-hint">{current.seventh.note.join(' ')}</div>
          )}
          <div className="pb-opts bd-opts">
            {options.map((o) => (
              <button type="button" key={o.at} onClick={() => setAt(o.at)}>
                <b>{o.code}</b>
                <span>
                  <Marked label={o.label} hi={o.hi} />
                </span>
                <small>
                  {o.billable ? '✓ ' + text.billable : o.needs7 ? text.needs7 : o.more ? '▸ ' + t.more : ''}
                </small>
              </button>
            ))}
            {!options.length && <div className="ib-empty">{t.noMatch}</div>}
          </div>
        </>
      )}
    </div>
  );
}
