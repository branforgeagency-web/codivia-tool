/* CODIVIA — audit history of one chart, for the student (workspace) and the auditor (review page).
   history = { rounds: [...], attempts: [...] } from the server (utils/auditHistory.js): earlier audit
   rounds of this attempt (kept when the student corrects the chart and continues the audit) and
   earlier attempts (kept on Redo), each with its findings, feedback and appeal conversation.
   Labels come from the server (config/auditors.js STUDENT_AUDIT_ACTIONS.history, APPEAL_DECISIONS).
   Styles: .ah-* in styles/auditor.css */
import { useState } from 'react';

const fmt = (v) =>
  v
    ? new Date(v).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const pct = (v) => (v == null ? '—' : v + '%');

function Appeals({ list, decisions }) {
  const decisionOf = (k) => (decisions || []).find((d) => d.key === k);
  if (!list.length) return null;
  return list.map((ap, n) => (
    <div key={n} className="ah-appeal">
      <small>
        Appeal {n + 1} · {fmt(ap.at)}
        {ap.accuracyAfter != null && ap.accuracyAfter !== ap.accuracyBefore
          ? ` · score ${ap.accuracyBefore}% → ${ap.accuracyAfter}%`
          : ''}
      </small>
      {(ap.items || []).map((it, i) => {
        const d = decisionOf(it.decision);
        return (
          <div key={i} className="ah-msg">
            {it.code && <b className="as-mono">{it.code}</b>} <span>Student: {it.reason}</span>
            {d ? (
              <div>
                <span className={'dc-badge ' + d.tone}>{d.short || d.label}</span> {it.reply}
              </div>
            ) : (
              <div className="muted">No answer</div>
            )}
          </div>
        );
      })}
    </div>
  ));
}

function Round({ title, r, decisions }) {
  const appeals = [...(r.appeals || []), ...(r.appeal ? [r.appeal] : [])];
  return (
    <div className="ah-round">
      <div className="ah-round-h">
        <b>{title}</b>
        <span>
          Score {pct(r.finalAccuracy ?? r.accuracy)}
          {r.autoAccuracy != null && (r.finalAccuracy ?? r.accuracy) !== r.autoAccuracy
            ? ` (auto ${r.autoAccuracy}%)`
            : ''}
          {r.auditorName ? ' · ' + r.auditorName : ''}
          {r.completedAt || r.at ? ' · ' + fmt(r.completedAt || r.at) : ''}
        </span>
      </div>
      {r.feedback && <p className="ah-feedback">{r.feedback}</p>}
      {(r.findings || []).length > 0 ? (
        <ul className="ah-findings">
          {r.findings.map((f, i) => (
            <li key={i}>
              {f.code && <b className="as-mono">{f.code}</b>}{' '}
              <span className="dc-badge warn">{(f.label || f.type || '').split(' — ')[0]}</span>
              {f.comment && <span> {f.comment}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted ah-none">No findings.</p>
      )}
      <Appeals list={appeals} decisions={decisions} />
    </div>
  );
}

export function AuditHistory({ history, labels, decisions, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const L = labels || {
    label: 'History',
    attempt: 'Attempt',
    round: 'Audit round',
    empty: 'No earlier attempts or rounds.',
  };
  const rounds = (history && history.rounds) || [];
  const attempts = (history && history.attempts) || [];
  const count = rounds.length + attempts.length;
  if (!count) return null;
  return (
    <section className="ah">
      <button
        type="button"
        className="ah-head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <i className="bi bi-clock-history" aria-hidden="true" /> <b>{L.label}</b>{' '}
        <span className="ah-count">{count}</span>
        <i className={'bi ' + (open ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />
      </button>
      {open && (
        <div className="ah-body">
          {rounds.map((r) => (
            <Round
              key={'r' + r.round + r.resultAt}
              title={`${L.round} ${r.round}`}
              r={r}
              decisions={decisions}
            />
          ))}
          {attempts.map((a) => (
            <div key={'a' + a.attempt} className="ah-attempt">
              <div className="ah-attempt-h">
                <b>
                  {L.attempt} {a.attempt}
                </b>
                <span>
                  {pct(a.accuracy)} · ended {fmt(a.endedAt)}
                  {a.finalizedAt ? ' · completed' : ''}
                </span>
              </div>
              {(a.rounds || []).map((r) => (
                <Round
                  key={'ar' + r.round + r.resultAt}
                  title={`${L.round} ${r.round}`}
                  r={r}
                  decisions={decisions}
                />
              ))}
              {a.audit ? (
                <Round
                  title={`${L.round} ${(a.rounds || []).length + 1}`}
                  r={{ ...a.audit, autoAccuracy: a.autoAccuracy }}
                  decisions={decisions}
                />
              ) : (
                <p className="muted ah-none">Not audited.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
