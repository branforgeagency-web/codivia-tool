/* Guided ICD-10-PCS builder (inpatient step 4): pick the code one character at a time from the CMS
   PCS tables. The server offers only values valid with the characters already chosen, with the PCS
   definition of each operation / approach / device (GET /codes/pcs-builder). */
import { useEffect, useState } from 'react';
import { get } from '../../../services/apiHelper.js';
import { CODE_PCS_BUILDER } from '../../../services/endpoints.js';

const fill = (s, vars) =>
  String(s || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

export function PcsBuilder({ date, onAdd, onClose }) {
  const [prefix, setPrefix] = useState('');
  const [step, setStep] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  useEffect(() => {
    let live = true;
    setError('');
    get(CODE_PCS_BUILDER, { params: { prefix, date: date || '' } })
      .then((r) => live && (setStep(r), setFilter('')))
      .catch((e) => live && setError(e.message || 'Could not load the PCS tables'));
    return () => {
      live = false;
    };
  }, [prefix, date]);

  const text = (step && step.text) || {};
  if (error) return <div className="grp-note">{error}</div>;
  if (!step) return <div className="grp-note">Loading the PCS tables…</div>;
  if (!step.available) return <div className="grp-note">{text.unavailable}</div>;
  const t = filter.toLowerCase().trim();
  const options = (step.options || []).filter(
    (o) => !t || (o.code + ' ' + o.label).toLowerCase().includes(t),
  );
  return (
    <div className="pcsb">
      <div className="pcsb-h">
        <b>{text.title}</b>
        <span className="hint">
          {text.hint} · FY {step.version}
        </span>
        <button type="button" className="ibtn x" title="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="pcsb-code" aria-label="Code so far">
        {Array.from({ length: 7 }, (_, i) => {
          const p = (step.path || [])[i];
          return (
            <button
              type="button"
              key={i}
              className={'ch' + (p ? ' set' : '') + (i === prefix.length ? ' cur' : '')}
              disabled={!p}
              title={p ? `${p.title}: ${p.label} — click to change from here` : ''}
              onClick={() => setPrefix(prefix.slice(0, i))}
            >
              <span>{p ? p.code : '·'}</span>
              <small>{p ? p.title : ''}</small>
            </button>
          );
        })}
      </div>
      {(step.path || []).length > 0 && (
        <ol className="pcsb-path">
          {step.path.map((p) => (
            <li key={p.pos} title={p.def || ''}>
              <span>{p.title}</span> <b>{p.code}</b> {p.label}
            </li>
          ))}
        </ol>
      )}
      {step.invalid ? (
        <div className="ehr-validate err">
          <span>That combination is not in the PCS tables.</span>
          <button type="button" className="btn sm" onClick={() => setPrefix(prefix.slice(0, -1))}>
            Back one character
          </button>
        </div>
      ) : step.code ? (
        <div className="ehr-validate ok">
          <span>
            {text.done}: <b>{step.code}</b> — {step.desc}
          </span>
          <button
            type="button"
            className="btn sm primary"
            onClick={() => {
              const err = onAdd(step.code, step.desc);
              if (!err) setPrefix('');
              else setError(err);
            }}
          >
            {text.add}
          </button>
        </div>
      ) : (
        <>
          <div className="pcsb-pick">
            <b>
              {step.pos}. {fill(text.pick, { axis: step.axis })}
            </b>
            {(step.options || []).length > 8 && (
              <input
                className="inp"
                value={filter}
                placeholder="Filter…"
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter values"
              />
            )}
          </div>
          <div className="pcsb-opts">
            {options.map((o) => (
              <button
                type="button"
                key={o.code}
                onClick={() => setPrefix(prefix + o.code)}
                title={o.def || ''}
              >
                <b>{o.code}</b>
                <span>{o.label}</span>
                {o.def && <small>{o.def}</small>}
              </button>
            ))}
            {!options.length && <div className="muted">No value matches the filter.</div>}
          </div>
        </>
      )}
    </div>
  );
}
