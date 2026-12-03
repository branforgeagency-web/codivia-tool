/* CODIVIA workspace — scored result: accuracy ring + every check with the reason. */
import { fmtTime } from './model.js';

const rw = (w) => (w == null ? '—' : Number(w).toFixed(4));

// Inpatient: the MS-DRG coded vs audited (relative weights and the difference) and the weighted parts.
function InpatientScore({ ip }) {
  const d = ip.drg || {};
  const diff = d.mineWeight != null && d.keyWeight != null ? d.mineWeight - d.keyWeight : null;
  return (
    <div className="wsx-ipres">
      <div className="drgs">
        <div className={d.mine && d.mine === d.key ? 'ok' : 'bad'}>
          <small>Your MS-DRG</small>
          <b>{d.mine || '—'}</b>
          <span>{d.mineTitle}</span>
          <em>RW {rw(d.mineWeight)}</em>
        </div>
        <div>
          <small>Audited MS-DRG</small>
          <b>{d.key || '—'}</b>
          <span>{d.keyTitle}</span>
          <em>RW {rw(d.keyWeight)}</em>
        </div>
        {diff != null && (
          <div className={Math.abs(diff) < 0.00005 ? 'ok' : 'bad'}>
            <small>Weight difference</small>
            <b>{(diff > 0 ? '+' : '') + diff.toFixed(4)}</b>
            <span>
              {diff > 0
                ? 'Over-coded: the claim would be paid more than documented'
                : diff < 0
                  ? 'Under-coded: revenue the documentation supports was missed'
                  : 'Same payment weight'}
            </span>
          </div>
        )}
      </div>
      {d.grouped && d.grouped !== d.mine && (
        <p className="muted">Your codes group to MS-DRG {d.grouped}.</p>
      )}
      <table className="wsx-lines">
        <thead>
          <tr>
            <th>Scored part</th>
            <th>Points</th>
          </tr>
        </thead>
        <tbody>
          {(ip.rubric || []).map((p) => (
            <tr key={p.key} className={p.earned == null ? 'muted' : ''}>
              <td>{p.label}</td>
              <td>{p.earned == null ? 'Not scored on this chart' : `${p.earned} / ${p.weight}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResultView({ result, title, time, certificate, onReview, onBack, onNext }) {
  const cls = result.accuracy >= 90 ? 'hi' : result.accuracy >= 70 ? 'mid' : 'lo';
  return (
    <div className="wsx-res">
      <div className="card">
        <div className="rhead">
          <div className={'wsx-ring ' + cls}>{result.accuracy}%</div>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>{title}</h1>
            <div className="muted">
              {result.correct} of {result.total} checks correct · Time on chart {fmtTime(time)}
              {result.drgKey
                ? ` · Audited MS-DRG ${result.drgKey.code}${result.drgOk ? ' ✓' : ''}`
                : ''}
            </div>
            {certificate && (
              <div className="pill ok" style={{ marginTop: 8 }}>
                🎓 Certificate earned — {certificate.deptName || certificate.dept}
              </div>
            )}
          </div>
        </div>
        {result.ip && <InpatientScore ip={result.ip} />}
        {(result.checks || []).map((c, i) => (
          <div key={i} className="wsx-chk">
            <span className={'i ' + (c.ok ? 'y' : 'n')}>{c.ok ? '✓' : '✕'}</span>
            <div>
              <b>{c.title}</b>
              {c.why && <p>{c.why}</p>}
            </div>
          </div>
        ))}
        <div className="mf">
          <button type="button" className="btn" onClick={onReview}>
            Review my work
          </button>
          <button type="button" className="btn" onClick={onBack}>
            Back to queue
          </button>
          {onNext && (
            <button type="button" className="btn primary" onClick={onNext}>
              Next chart ▸
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
