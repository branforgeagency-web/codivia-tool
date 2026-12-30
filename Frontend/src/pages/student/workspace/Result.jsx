/* CODIVIA workspace — scored result: accuracy ring, Validate using AI and Submit to Audit. */
import { useState } from 'react';
import { AiReviewLauncher } from '../../../components/ai-review/AiReviewLauncher.jsx';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { errorText } from '../../../utils/apiError.js';
import { fmtTime } from './model.js';

const rw = (w) => (w == null ? '—' : Number(w).toFixed(4));

// Not shown to students since 2026-12-07 (issues come from the audit); kept for a later post-audit view.
// Inpatient: the MS-DRG coded vs audited (relative weights and the difference) and the weighted parts.
export function InpatientScore({ ip }) {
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

// Score screen after a submit: the score only. Which checks failed is not shown (the student would
// just rework them); the auditor's findings show the issues once the chart is audited. Wording and
// buttons come from chart.auditFlow (backend config/auditors.js RESULT_ACTIONS).
// aiChart { dept, chartId }: turns on "Validate using AI" (components/ai-review, runs on the server).
export function ResultView({ result, title, time, certificate, flow, aiChart, onAiScore, onRequestAudit, onReview, onBack, onNext }) {
  const unscored = result.accuracy == null; // chart without an answer key: the AI analysis or the auditor scores it
  const byAi = result.scoredBy === 'ai';
  const cls = unscored ? '' : result.accuracy >= 90 ? 'hi' : result.accuracy >= 70 ? 'mid' : 'lo';
  const actions = (flow && flow.actions) || null;
  const sent = result.auditRequestedAt != null;
  const [run, busy] = useSingleFlight();
  const [err, setErr] = useState('');
  const requestAudit = () =>
    run(async () => {
      setErr('');
      try {
        await onRequestAudit();
      } catch (e) {
        setErr(errorText(e, 'Could not send the chart to audit. Please try again.'));
      }
    });
  return (
    <div className="wsx-res">
      <div className="card">
        <div className="rhead">
          <div className={'wsx-ring ' + cls}>{unscored ? '—' : result.accuracy + '%'}</div>
          <div>
            <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>{title}</h1>
            <div className="muted">
              {unscored ? 'Not scored yet' : byAi ? 'AI score' : `${result.correct} of ${result.total} checks correct`} · Time on chart {fmtTime(time)}
            </div>
            {certificate && (
              <div className="pill ok" style={{ marginTop: 8 }}>
                🎓 Certificate earned — {certificate.deptName || certificate.dept}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="wsx-res-next">
            <p className="muted">{sent ? actions.audit.sentHint : unscored ? actions.unscoredNote : byAi ? actions.aiScoredNote : actions.note}</p>
            <div className="btns">
              {aiChart ? (
                <AiReviewLauncher dept={aiChart.dept} chartId={aiChart.chartId} onScore={onAiScore} />
              ) : (
                <button type="button" className="btn" disabled title={actions.ai.hint}>
                  <i className="bi bi-stars" aria-hidden="true" /> {actions.ai.label}
                </button>
              )}
              {sent ? (
                <span className="pill ok">
                  <i className="bi bi-check2-circle" aria-hidden="true" /> {actions.audit.sent}
                </span>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || !flow.hasAuditor}
                  title={flow.hasAuditor ? '' : actions.audit.noAuditor}
                  onClick={requestAudit}
                >
                  <i className="bi bi-clipboard-check" aria-hidden="true" /> {busy ? 'Sending…' : actions.audit.label}
                </button>
              )}
            </div>
            {!flow.hasAuditor && !sent && <p className="wsx-res-err">{actions.audit.noAuditor}</p>}
            {err && <p className="wsx-res-err" role="alert">{err}</p>}
          </div>
        )}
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
