/* CODIVIA — Build ICD-10-CM Code: chapter → section → category → each further character → 7th character.
   Every step comes from GET /codes/icd-builder?at=… ; wording from `text.build` (GET /codes/browse). */
import React from 'react';
import { get } from '../../services/apiHelper.js';
import { ICD_BUILDER } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { Notes } from './IcdBook.jsx';
import { CopyUse } from './CopyUse.jsx';
import { reveal } from './reveal.js';
import './icdBook.css';

const cache = new Map();
const loadStep = (at) => {
  if (!cache.has(at)) cache.set(at, get(ICD_BUILDER, { params: { at } }).catch((e) => (cache.delete(at), Promise.reject(e))));
  return cache.get(at);
};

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
  // back one step; from a finished code with a 7th character, back to the 7th-character choice
  const back = () => {
    const last = path[path.length - 1];
    if (current && current.step === 'done' && last && current.result.code !== last.code) return setAt(last.at);
    return setAt(path.length > 1 ? path[path.length - 2].at : '');
  };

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

      {error && (
        <div className="ib-err block">
          {error}{' '}
          <button type="button" className="ib-btn" onClick={() => setAt('')}>
            {t.restart}
          </button>
        </div>
      )}
      {!error && !current && <div className="ib-empty">{text.loading}</div>}

      {current && withNotes.length > 0 && (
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
        </>
      )}

      {current && current.step !== 'done' && (
        <>
          <div className="pb-pick">
            <b>
              {path.length + 1}. {(t.steps || {})[current.step]}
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
                <span>{o.label}</span>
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
