/* CODIVIA workspace — the auditor's review of the student's submitted chart (chart.result.audit):
   official (audited) score vs the automatic one, findings and feedback. Shown above the workspace
   while the chart is open and the student hasn't just re-submitted it. The student may appeal
   findings once (tick + reason each); the auditor's decision and reply then show under each finding.
   Wording, rules and decisions: chart.auditFlow.appeal (backend config/auditors.js).
   Styles: .au-fb-* in refinements.css */
import { useState } from 'react';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { errorText } from '../../../utils/apiError.js';

const DAY = 24 * 60 * 60 * 1000;

export function AuditFeedback({ audit, flow, onAppeal }) {
  const [open, setOpen] = useState(true);
  const [form, setForm] = useState(null); // { [findingIndex]: reason } while appealing
  const [run, busy] = useSingleFlight();
  const [err, setErr] = useState('');
  if (!audit) return null;
  const adjusted = audit.verdict === 'adjusted' && audit.finalAccuracy !== audit.autoAccuracy;
  const findings = audit.findings || [];
  const cfg = (flow && flow.appeal) || null;
  const text = (cfg && cfg.text) || {};
  const appeal = audit.appeal || null;
  // The whole conversation per finding: earlier appeals first, then the latest one.
  const threadOf = new Map();
  [...(audit.appeals || []), ...(appeal ? [appeal] : [])].forEach((ap) =>
    (ap.items || []).forEach((it) => threadOf.set(it.finding, [...(threadOf.get(it.finding) || []), it])),
  );
  const lastOf = (i) => (threadOf.get(i) || []).slice(-1)[0];
  const decisionOf = new Map(((cfg && cfg.decisions) || []).map((d) => [d.key, d]));
  const statusOf = new Map(((cfg && cfg.statuses) || []).map((s) => [s.key, s]));
  // The server decides (open appeal, completed chart …): chart.auditFlow.can.canAppeal.
  const windowOpen = !cfg || !cfg.rules.windowDays || !audit.at || Date.now() - audit.at <= cfg.rules.windowDays * DAY;
  const canAppeal = Boolean(cfg && onAppeal && findings.length && windowOpen && flow.can && flow.can.canAppeal);

  const toggle = (i) =>
    setForm((f) => {
      const next = { ...f };
      if (i in next) delete next[i];
      else next[i] = '';
      return next;
    });
  const send = () =>
    run(async () => {
      const items = Object.entries(form || {}).map(([finding, reason]) => ({ finding: Number(finding), reason: reason.trim() }));
      if (!items.length) return setErr(text.none);
      if (items.some((i) => i.reason.length < cfg.rules.minReason)) return setErr(text.short.replace('{n}', cfg.rules.minReason));
      setErr('');
      try {
        await onAppeal(items);
        setForm(null);
      } catch (e) {
        // onAppeal reloads the audit on a conflict (e.g. already appealed from another tab): close the form then.
        if (e && e.status === 409) setForm(null);
        setErr(errorText(e, 'Could not send the appeal. Please try again.'));
      }
    });
  const status = appeal && statusOf.get(appeal.status);

  return (
    <section className="au-fb" aria-label="Auditor review">
      <button type="button" className="au-fb-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <i className="bi bi-clipboard-check" aria-hidden="true" />
        <b>Audited by {audit.auditorName}</b>
        <span>
          {audit.autoAccuracy == null ? (
            <>
              Score <b>{audit.finalAccuracy}%</b>
            </>
          ) : adjusted ? (
            <>
              Score adjusted <s>{audit.autoAccuracy}%</s> → <b>{audit.finalAccuracy}%</b>
            </>
          ) : (
            <>Auditor agreed with your score of {audit.finalAccuracy}%</>
          )}
          {audit.at ? ' · ' + new Date(audit.at).toLocaleDateString() : ''}
        </span>
        {status && <span className={'dc-badge ' + status.tone}>{status.label}</span>}
        <i className={'bi ' + (open ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />
      </button>
      {open && (
        <div className="au-fb-body">
          {audit.feedback && <p className="au-fb-text">{audit.feedback}</p>}
          {form && <p className="au-fb-note">{text.hint}</p>}
          {findings.length > 0 && (
            <ul className="au-fb-list">
              {findings.map((f, i) => {
                const last = lastOf(i);
                return (
                  <li key={i} className={last && last.decision === 'accepted' ? 'withdrawn' : ''}>
                    {form && (
                      <input
                        type="checkbox"
                        checked={i in form}
                        onChange={() => toggle(i)}
                        aria-label={`${text.button} ${f.code || f.label || ''}`}
                      />
                    )}
                    {f.code && <b className="as-mono">{f.code}</b>} <span className="dc-badge warn">{f.label || f.type}</span>
                    {f.comment && <p>{f.comment}</p>}
                    {form && i in form && (
                      <textarea
                        className="au-fb-reason"
                        rows={3}
                        maxLength={cfg.rules.maxReason}
                        placeholder={text.reason}
                        value={form[i]}
                        onChange={(e) => setForm((x) => ({ ...x, [i]: e.target.value }))}
                      />
                    )}
                    {(threadOf.get(i) || []).map((it, n) => {
                      const d = it.decision && decisionOf.get(it.decision);
                      return (
                        <div key={n} className="au-fb-appeal">
                          <p>
                            <small>{text.yourReason}</small> {it.reason}
                          </p>
                          {d ? (
                            <p>
                              <span className={'dc-badge ' + d.tone}>{d.short || d.label}</span> {it.reply && <><small>{text.reply}</small> {it.reply}</>}
                            </p>
                          ) : (
                            <p className="muted">{text.pending}</p>
                          )}
                        </div>
                      );
                    })}
                  </li>
                );
              })}
            </ul>
          )}
          {!audit.feedback && !findings.length && <p className="au-fb-text">No findings — well coded.</p>}
          {appeal && appeal.status === 'answered' && appeal.accuracyAfter !== appeal.accuracyBefore && (
            <p className="au-fb-text">
              {text.scoreChanged}: <s>{appeal.accuracyBefore}%</s> → <b>{appeal.accuracyAfter}%</b>
            </p>
          )}
          {err && (
            <p className="wsx-res-err" role="alert">
              {err}
            </p>
          )}
          {canAppeal && (
            <div className="au-fb-actions">
              {form ? (
                <>
                  <button type="button" className="btn primary" disabled={busy} onClick={send}>
                    {busy ? 'Sending…' : text.send}
                  </button>
                  <button type="button" className="btn" disabled={busy} onClick={() => (setForm(null), setErr(''))}>
                    {text.cancel}
                  </button>
                </>
              ) : (
                <button type="button" className="btn" onClick={() => setForm({})}>
                  <i className="bi bi-chat-left-quote" aria-hidden="true" /> {appeal ? text.again || text.button : text.button}
                </button>
              )}
            </div>
          )}
          {cfg && findings.length > 0 && !windowOpen && (
            <p className="au-fb-note">{text.closed.replace('{days}', cfg.rules.windowDays)}</p>
          )}
          {audit.finalizedAt && text.finalized && <p className="au-fb-note">{text.finalized}</p>}
        </div>
      )}
    </section>
  );
}
