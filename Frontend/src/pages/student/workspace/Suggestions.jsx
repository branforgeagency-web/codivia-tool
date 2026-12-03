/* Computer-assisted coding practice: the codes the chart's "engine" suggests (chart.clinical.suggestions,
   written by the admin, right and wrong). As in a CAC encoder, the student reads the supporting text and
   accepts a code (it moves onto the claim) or rejects it. Practice charts only. */
import { useState } from 'react';
import { norm } from './model.js';

export function Suggestions({ list = [], draft, onAccept, onReject, onUndo }) {
  const [open, setOpen] = useState(true);
  const [msg, setMsg] = useState('');
  const state = draft.suggest || {};
  const coded = new Set([...draft.dx, ...draft.pcs, ...draft.lines].map((x) => norm(x.code)));
  const waiting = list.filter((s) => !state[norm(s.code)] && !coded.has(norm(s.code)));
  if (!list.length) return null;
  return (
    <div className="sec cac">
      <div className="sh">
        <h3>Suggested codes ({waiting.length} to review)</h3>
        <span className="hint">
          Suggestions can be wrong. Check the supporting text against the documentation before you
          accept.
        </span>
        <span className="r">
          <button type="button" className="btn sm" onClick={() => setOpen((x) => !x)}>
            {open ? 'Hide' : 'Show'}
          </button>
        </span>
      </div>
      {open && (
        <table className="wsx-lines">
          <thead>
            <tr>
              <th>Type</th>
              <th>Code</th>
              <th>Supporting text</th>
              <th className="act">Decision</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s, i) => {
              const k = norm(s.code);
              const done = state[k] || (coded.has(k) ? 'accepted' : '');
              return (
                <tr key={i} className={done ? 'muted' : ''}>
                  <td>{s.type}</td>
                  <td className="code">
                    {s.code}
                    <div className="dsx">{s.desc}</div>
                  </td>
                  <td>
                    {s.text ? <q>{s.text}</q> : '—'}
                    {s.source && <div className="muted">{s.source}</div>}
                  </td>
                  <td className="act">
                    {done ? (
                      <>
                        <span className={'pill ' + (done === 'accepted' ? 'ok' : 'gray')}>
                          {done === 'accepted' ? 'Accepted' : 'Rejected'}
                        </span>
                        {state[k] === 'rejected' && (
                          <button
                            type="button"
                            className="ibtn"
                            title="Review again"
                            onClick={() => onUndo(s)}
                          >
                            ↺
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn sm primary"
                          onClick={() => setMsg(onAccept(s) || '')}
                        >
                          Accept
                        </button>
                        <button type="button" className="btn sm" onClick={() => onReject(s)}>
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {msg && <div className="wsx-err">{msg}</div>}
    </div>
  );
}
