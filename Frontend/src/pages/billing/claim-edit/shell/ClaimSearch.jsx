import { useMemo, useState } from 'react';
import { claimValues, searchValues } from '../claimSearch.js';

// Search Claim Values: type to find any value on the claim; picking one opens its tab and marks it.
export function ClaimSearch({ claim, meta, onPick }) {
  const t = meta.claimEdit.text;
  const values = useMemo(() => claimValues(claim, meta), [claim, meta]);
  const [q, setQ] = useState('');
  const hits = searchValues(values, q);
  return (
    <div className="bl-ce-search">
      <input className="bl-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search} onKeyDown={(e) => e.key === 'Escape' && setQ('')} />
      <i className="bi bi-search" aria-hidden />
      {q.trim() && (
        <ul className="bl-ce-hits" role="listbox">
          {!hits.length && <li className="bl-muted">{t.searchNone}</li>}
          {hits.map((h, i) => (
            <li key={`${h.key}-${i}`}>
              <button
                type="button"
                onClick={() => {
                  onPick(h);
                  setQ('');
                }}
              >
                <span className="bl-muted">{h.label}</span> {h.value}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
