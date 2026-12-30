/* CODIVIA platform — auditor: audit one student's submitted chart (route: /auditor/review/:studentId/:chartId).
   Left: the chart, read-only, in the same EHR screens the student coded from (AuditChart.jsx).
   Right: the worksheet — everything the student did, step by step in workspace order (E/M → CPT →
   HCPCS → ICD-10-CM → Modifiers & Dx link; inpatient facility: ICD-10-CM → PCS → Abstract → MS-DRG),
   next to the answer key. Every row is marked Agree or flagged with a finding; the audit can be
   completed only when no row is left. Then the grading checklist, the student's queries, comments
   and activity, and the audit form (findings, verdict, feedback).
     GET /audits/:studentId/:chartId   chart (with answer key) + worksheet `sections` + checks + audit so far
     PUT /audits/:studentId/:chartId   { resultAt, verdict, finalAccuracy, findings, reviewed, feedback, complete }
     PUT /audits/:studentId/:chartId/appeal   { decisions: [{ finding, decision, reply }], finalAccuracy } (student appeal)
   Worksheet rows, states and rules come from the server (utils/auditItems.js, GET /audits/meta).
   Styles: .au-* in styles/auditor.css */
import { useEffect, useMemo, useState } from 'react';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { errorText, isConflict } from '../../utils/apiError.js';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { PATHS, auditReportPath, auditReviewPath } from '../../routes/paths.js';
import { get, post, put } from '../../services/apiHelper.js';
import { AUDIT, AUDIT_APPEAL, AUDIT_FINALIZE, AUDIT_QUEUE } from '../../services/endpoints.js';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { AuditHistory } from '../../components/audit/AuditHistory.jsx';
import { AiAuditorReviews } from '../../components/ai-review/AiAuditorReviews.jsx';
import { sentWhen } from './AuditReportModal.jsx';
import { accTone } from '../../utils/progress.js';
import { useAuditMeta } from '../../hooks/useAuditMeta.js';
import { StatusBadge, fmtDate, useWorkTypeLabel } from './auditUi.jsx';
import { AuditChart } from './AuditChart.jsx';

// "visitType" -> "Visit type", "mrn" -> "MRN" (short keys are acronyms).
const fieldLabel = (k) =>
  k.length <= 3
    ? k.toUpperCase()
    : k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const fmtTime = (sec) => {
  const s = Number(sec) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};
// Short name of a worksheet row, for its finding: "E/M level · 99213".
const itemName = (section, item) =>
  [
    section.label,
    (item.student || item.answer || {}).code || (item.student || item.answer || {}).label,
  ]
    .filter(Boolean)
    .join(' · ');

// ---------- worksheet: one table per coding step ----------
// Worksheet columns (also the card labels on a narrow panel).
const CMP_COLS = ['Student', 'Answer key', 'Status', 'Audit'];

function Cell({ v }) {
  if (!v) return <span className="muted">—</span>;
  return (
    <>
      {v.code ? (
        <b className="as-mono">{v.code}</b>
      ) : (
        v.label && <small className="au-lbl">{v.label}</small>
      )}
      {v.text && <span className="au-txt">{v.text}</span>}
      {v.desc && <small className="au-desc" title={v.desc}>{v.desc}</small>}
      {v.detail && <small>{v.detail}</small>}
      {v.why && <small className="au-why">{v.why}</small>}
    </>
  );
}

function Worksheet({
  sections,
  states,
  reviewed,
  findings,
  findingLabel,
  onAgree,
  onFlag,
  onAgreeMatching,
  readOnly, // an earlier attempt the student redid: decisions shown, no buttons
}) {
  const flagged = new Map(findings.filter((f) => f.item).map((f) => [f.item, f]));
  return sections.map((s) => {
    const done = s.items.filter((i) => reviewed.includes(i.key) || flagged.has(i.key)).length;
    return (
      <div key={s.key} className="au-cmp">
        <h4>
          {s.label}
          {s.none && <span className="au-tag">Student: none at this visit</span>}
          {s.items.length > 0 && (
            <span className={'au-count' + (done === s.items.length ? ' ok' : '')}>
              {done}/{s.items.length} reviewed
            </span>
          )}
        </h4>
        {s.items.length === 0 ? (
          <p className="sc-none">Nothing entered by the student, and nothing in the answer key.</p>
        ) : (
          <div className="au-cmp-scroll">
            <table>
              <thead>
                <tr>{CMP_COLS.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {s.items.map((i) => {
                  const st = states[i.state] || { label: i.state, tone: 'info' };
                  const f = flagged.get(i.key);
                  const agreed = reviewed.includes(i.key);
                  return (
                    <tr key={i.key} className={'st-' + i.state + (agreed || f ? ' done' : '')}>
                      <td data-label={CMP_COLS[0]}>
                        <Cell v={i.student} />
                      </td>
                      <td data-label={CMP_COLS[1]}>
                        <Cell v={i.answer} />
                      </td>
                      <td data-label={CMP_COLS[2]}>
                        <span className={'au-pill ' + st.tone}>{st.label}</span>
                        {i.notes.map((n) => (
                          <small key={n} className="au-why">
                            {n}
                          </small>
                        ))}
                      </td>
                      <td className="au-acts" data-label={CMP_COLS[3]}>
                        {f ? (
                          <span className="au-pill bad" title={f.comment || ''}>
                            <i className="bi bi-flag-fill" aria-hidden="true" />{' '}
                            {findingLabel(f.type)}
                          </span>
                        ) : readOnly ? (
                          agreed && <span className="au-pill ok"><i className="bi bi-check-lg" aria-hidden="true" /> Agree</span>
                        ) : (
                          <>
                            <button
                              type="button"
                              className={'au-act' + (agreed ? ' on' : '')}
                              onClick={() => onAgree(i.key)}
                              aria-pressed={agreed}
                            >
                              <i className="bi bi-check-lg" aria-hidden="true" /> Agree
                            </button>
                            <button
                              type="button"
                              className="au-act flag"
                              onClick={() => onFlag(s, i)}
                            >
                              <i className="bi bi-flag" aria-hidden="true" /> Flag
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!readOnly && s.items.some(
          (i) =>
            (i.state === 'ok' || i.state === 'none') &&
            !reviewed.includes(i.key) &&
            !flagged.has(i.key),
        ) && (
          <button type="button" className="sc-ghost au-bulk" onClick={() => onAgreeMatching(s)}>
            <i className="bi bi-check2-all" aria-hidden="true" /> Agree with every row that matches
            the key
          </button>
        )}
      </div>
    );
  });
}

// ---------- audit form ----------
function AuditForm({
  data,
  meta,
  total,
  left,
  findings,
  setFindings,
  reviewed,
  itemNames,
  onSaved,
}) {
  const L = meta.limits;
  const { result, audit, findingTypes, chart } = data;
  const completed = audit.status === 'completed';
  const noAuto = result.autoAccuracy == null; // no answer key and no AI score: the auditor sets the score
  const [verdict, setVerdict] = useState(audit.verdict && !(noAuto && audit.verdict === 'agree') ? audit.verdict : noAuto ? 'adjusted' : '');
  const [score, setScore] = useState(
    audit.finalAccuracy != null && audit.verdict === 'adjusted' ? String(audit.finalAccuracy) : '',
  );
  const [feedback, setFeedback] = useState(audit.feedback || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [conflict, setConflict] = useState(false);

  // Codes offered in the finding's code box: the student's and the answer key's.
  const codes = useMemo(() => {
    const s = result.submission || {};
    return [
      ...new Set(
        [
          ...(s.dx || []).map((d) => d.code),
          ...(s.lines || []).map((l) => l.code),
          ...(s.pcs || []),
          ...(chart.answerKey || []).map((k) => k.code),
        ]
          .filter(Boolean)
          .map((c) => String(c).toUpperCase()),
      ),
    ];
  }, [result, chart]);

  const setFinding = (i, patch) =>
    setFindings((list) => list.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const finalScore =
    verdict === 'agree'
      ? result.autoAccuracy
      : verdict === 'adjusted' && score !== ''
        ? Number(score)
        : null;

  const save = async (complete) => {
    setError('');
    setFieldErrors({});
    const errs = {};
    if (complete && meta.rules.reviewAll && left > 0)
      errs.reviewed = meta.rules.reviewAllMessage.replace('{n}', left);
    if (complete && !verdict)
      errs.verdict = 'Choose whether you agree with the automatic score or adjust it.';
    if (
      verdict === 'adjusted' &&
      complete &&
      (score === '' || Number(score) < 0 || Number(score) > 100)
    )
      errs.finalAccuracy = 'Enter the audited score (0–100).';
    if (verdict === 'adjusted' && complete && !noAuto && !feedback.trim())
      errs.feedback = 'Explain the score adjustment to the student.';
    if (Object.keys(errs).length) return setFieldErrors(errs);
    setBusy(complete ? 'complete' : 'draft');
    try {
      await put(AUDIT(data.student.uid, chart.id), {
        resultAt: result.at,
        verdict: verdict || null,
        finalAccuracy: verdict === 'adjusted' && score !== '' ? Math.round(Number(score)) : null,
        findings: findings
          .filter((f) => f.type)
          .map((f) => ({
            code: (f.code || '').trim(),
            type: f.type,
            comment: (f.comment || '').trim(),
            item: f.item || '',
          })),
        reviewed,
        feedback: feedback.trim(),
        complete,
      });
      onSaved(complete);
    } catch (e) {
      if (e.status === 409) setConflict(true);
      const details = (e.data && e.data.details) || [];
      if (details.length)
        setFieldErrors(
          Object.fromEntries(details.map((d) => [d.field.replace(/^body\./, ''), d.message])),
        );
      setError(e.message || 'Could not save the audit.');
    }
    setBusy('');
  };

  return (
    <section className="card au-form" id="au-form">
      <header>
        <h3>Audit</h3>
        <StatusBadge status={audit.status} priority={result.priority} />
      </header>
      {audit.reaudit && (
        <p className="ma-note">
          The student submitted this chart again after an earlier audit. Audit the new submission.
        </p>
      )}
      <div className={'au-progress' + (left ? '' : ' ok')}>
        <span style={{ width: (total ? ((total - left) / total) * 100 : 100) + '%' }} />
        <b>
          {total - left} of {total} worksheet rows reviewed
        </b>
      </div>
      {fieldErrors.reviewed && <em className="au-err">{fieldErrors.reviewed}</em>}

      <div className="au-sec">
        <h4>Findings</h4>
        {findings.length === 0 && (
          <p className="sc-none">
            No findings yet. Use “Flag” on a worksheet row, or add one for the whole chart.
          </p>
        )}
        {findings.map((f, i) => (
          <div key={i} className="au-finding">
            {f.item && <small className="au-item">{itemNames[f.item] || f.item}</small>}
            <input
              list="au-codes"
              value={f.code || ''}
              onChange={(e) => setFinding(i, { code: e.target.value.toUpperCase() })}
              placeholder="Code"
              aria-label="Code"
              maxLength={L.code}
            />
            <select
              value={f.type}
              onChange={(e) => setFinding(i, { type: e.target.value })}
              aria-label="Finding type"
            >
              {findingTypes.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="sc-icon"
              onClick={() => setFindings((l) => l.filter((_, j) => j !== i))}
              aria-label="Remove finding"
              title="Remove"
            >
              <i className="bi bi-trash" aria-hidden="true" />
            </button>
            <textarea
              value={f.comment || ''}
              onChange={(e) => setFinding(i, { comment: e.target.value })}
              placeholder="What is wrong, and what the documentation supports…"
              rows={2}
              maxLength={L.findingComment}
            />
          </div>
        ))}
        <datalist id="au-codes">
          {codes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button
          type="button"
          className="sc-ghost"
          onClick={() =>
            setFindings((l) => [
              ...l,
              { code: '', type: findingTypes[0].key, comment: '', item: '' },
            ])
          }
          disabled={findings.length >= L.findings}
        >
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add finding for the whole chart
        </button>
      </div>

      <div className="au-sec">
        <h4>Score</h4>
        {noAuto && <p className="ma-note">This chart has no answer key and no automatic score. Enter the score yourself.</p>}
        <div className="au-verdict" role="radiogroup" aria-label="Verdict">
          {meta.verdicts.filter((v) => !(noAuto && v.key === 'agree')).map((v) => (
            <label key={v.key} className={verdict === v.key ? 'on' : ''}>
              <input
                type="radio"
                name="verdict"
                checked={verdict === v.key}
                onChange={() => setVerdict(v.key)}
              />
              <span>
                <b>{v.label}</b> — {v.hint}
                {v.key === 'agree' ? ` (${result.autoAccuracy}%)` : ''}
              </span>
              {v.key === 'adjusted' && verdict === 'adjusted' && (
                <span className="au-score-in">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    aria-label="Audited score"
                  />{' '}
                  %
                </span>
              )}
            </label>
          ))}
        </div>
        {fieldErrors.verdict && <em className="au-err">{fieldErrors.verdict}</em>}
        {fieldErrors.finalAccuracy && <em className="au-err">{fieldErrors.finalAccuracy}</em>}
        {finalScore != null && (
          <p className="ma-note">
            Official score after this audit:{' '}
            <b className={'acc-' + accTone(finalScore)}>{finalScore}%</b>
            {!noAuto && finalScore !== result.autoAccuracy ? ` (auto ${result.autoAccuracy}%)` : ''}. The
            student sees the score, your findings and feedback.
          </p>
        )}
      </div>

      <div className="au-sec">
        <h4>Feedback to the student</h4>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={4}
          maxLength={L.feedback}
          placeholder="Summary of the audit: what was coded well, what to fix, which guideline applies…"
        />
        {fieldErrors.feedback && <em className="au-err">{fieldErrors.feedback}</em>}
      </div>

      {error && (
        <div className="cvx-msg err" role="alert">
          {error}
          {conflict && (
            <button
              type="button"
              className="sc-ghost"
              style={{ marginLeft: 8 }}
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          )}
        </div>
      )}
      <div className="au-actions">
        {!completed && (
          <button type="button" className="sc-ghost" onClick={() => save(false)} disabled={!!busy}>
            {busy === 'draft' ? 'Saving…' : 'Save draft'}
          </button>
        )}
        <button type="button" className="dc-action" onClick={() => save(true)} disabled={!!busy}>
          {busy === 'complete' ? 'Saving…' : completed ? 'Update audit' : 'Complete audit'}
        </button>
      </div>
      {completed && audit.completedAt && (
        <p className="au-foot-note">
          Completed {fmtDate(audit.completedAt)}. Updating it changes the student’s score at once.
        </p>
      )}
    </section>
  );
}

function Checklist({ checks }) {
  const [open, setOpen] = useState(false);
  if (!checks || !checks.length) return null;
  const failed = checks.filter((c) => !c.ok).length;
  return (
    <section className="card au-checks">
      <button
        type="button"
        className="au-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <b>Automatic grading checklist</b>
        <span>
          {checks.length - failed} of {checks.length} checks passed
        </span>
        <i className={'bi ' + (open ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />
      </button>
      {open &&
        checks.map((c, i) => (
          <div key={i} className="wsx-chk">
            <span className={'i ' + (c.ok ? 'y' : 'n')}>{c.ok ? '✓' : '✕'}</span>
            <div>
              <b>{c.title}</b>
              {c.why && <p>{c.why}</p>}
            </div>
          </div>
        ))}
    </section>
  );
}

// The student's physician queries, comments, defer / transfer and the chart's activity log.
function WorkNotes({ work }) {
  const [showLog, setShowLog] = useState(false);
  if (!work) return null;
  const { queries = [], comments = [], activity = [], defer, transfer } = work;
  if (!queries.length && !comments.length && !activity.length && !defer && !transfer) return null;
  return (
    <section className="card au-notes">
      <h3>Student’s queries, comments & activity</h3>
      {queries.map((q, i) => (
        <div key={'q' + i} className="au-note">
          <small>
            Physician query to {q.to} · {fmtDate(q.sentAt)}
            {q.answered ? ' · answered ' + fmtDate(q.answeredAt) : ' · not answered'}
          </small>
          <p>{q.question}</p>
          {q.answer && <p className="au-why">Answer: {q.answer}</p>}
        </div>
      ))}
      {comments.map((c, i) => (
        <div key={'c' + i} className="au-note">
          <small>Comment · {fmtDate(c.at)}</small>
          <p>{c.text}</p>
        </div>
      ))}
      {defer && (
        <div className="au-note">
          <small>Deferred</small>
          <p>
            {defer.reason}
            {defer.comment ? ' — ' + defer.comment : ''}
          </p>
        </div>
      )}
      {transfer && (
        <div className="au-note">
          <small>Transferred</small>
          <p>
            {transfer.queue}
            {transfer.comment ? ' — ' + transfer.comment : ''}
          </p>
        </div>
      )}
      {activity.length > 0 && (
        <div className="au-note">
          <button
            type="button"
            className="au-toggle"
            onClick={() => setShowLog((o) => !o)}
            aria-expanded={showLog}
          >
            <small>Activity log</small>
            <span>{activity.length} entries</span>
            <i
              className={'bi ' + (showLog ? 'bi-chevron-up' : 'bi-chevron-down')}
              aria-hidden="true"
            />
          </button>
          {showLog &&
            [...activity].reverse().map((a, i) => (
              <p key={i} className="au-log">
                <small>{fmtDate(a.at)}</small> {a.text}
              </p>
            ))}
        </div>
      )}
    </section>
  );
}

// The right-hand column: worksheet + checklist + notes + form, sharing the rows the auditor marked.
// The student's appeal of this audit: accept (finding withdrawn) or uphold each appealed finding,
// with a reply, and optionally move the score. Read-only once answered. Wording: meta.appeal.
function AppealPanel({ data, cfg, onSaved }) {
  const { audit, student, chart } = data;
  const appeal = audit.appeal;
  const T = cfg.text;
  const open = appeal.status === 'open';
  const [dec, setDec] = useState(() =>
    Object.fromEntries(
      appeal.items.map((i) => [i.finding, { decision: i.decision || '', reply: i.reply || '' }]),
    ),
  );
  const [score, setScore] = useState(
    audit.finalAccuracy != null ? String(audit.finalAccuracy) : '',
  );
  const [run, busy] = useSingleFlight();
  const [sent, setSent] = useState(false); // stays locked after success until the page reloads the audit
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const status = cfg.statuses.find((x) => x.key === appeal.status);
  const decisionOf = (k) => cfg.decisions.find((d) => d.key === k);
  const typeLabel = (k) =>
    (data.findingTypes.find((t) => t.key === k) || { label: k }).label.split(' — ')[0];
  const set = (finding, patch) => setDec((d) => ({ ...d, [finding]: { ...d[finding], ...patch } }));

  const send = () =>
    run(async () => {
      if (sent) return;
      const decisions = appeal.items.map((i) => ({
        finding: i.finding,
        decision: (dec[i.finding] || {}).decision || '',
        reply: ((dec[i.finding] || {}).reply || '').trim(),
      }));
      if (decisions.some((d) => !d.decision))
        return setError('Accept or uphold every appealed finding.');
      if (decisions.some((d) => (decisionOf(d.decision) || {}).replyRequired && !d.reply))
        return setError(T.replyRequired);
      const n = Number(score);
      if (score === '' || !Number.isInteger(n) || n < 0 || n > 100)
        return setError('Enter the score (0–100).');
      setError('');
      setConflict(false);
      try {
        await put(AUDIT_APPEAL(student.uid, chart.id), { decisions, finalAccuracy: n });
        setSent(true);
        onSaved('appeal');
      } catch (e) {
        setConflict(isConflict(e)); // answered in another tab, or the student resubmitted
        setError(errorText(e, 'Could not save the answer. Please try again.'));
      }
    });

  return (
    <section className="card au-appeal">
      <h3>
        {T.auditorTitle}{' '}
        {status && <span className={'dc-badge ' + status.tone}>{status.label}</span>}
      </h3>
      <p className="ma-note">
        Sent {fmtDate(appeal.at)}.{' '}
        {open
          ? T.auditorHint
          : appeal.answeredAt
            ? 'Answered ' + fmtDate(appeal.answeredAt) + '.'
            : ''}
      </p>
      {/* Earlier answered appeals of this round, oldest first: the conversation so far. */}
      {(audit.appeals || []).length > 0 && (
        <div className="ah-appeal">
          <small>{T.earlier}</small>
          {audit.appeals.map((ap, n) =>
            (ap.items || []).map((it, i) => {
              const d = decisionOf(it.decision);
              return (
                <div key={n + '-' + i} className="ah-msg">
                  {it.code && <b className="as-mono">{it.code}</b>} Student: {it.reason}
                  <div>
                    {d && <span className={'dc-badge ' + d.tone}>{d.short}</span>} {it.reply}
                  </div>
                </div>
              );
            }),
          )}
        </div>
      )}
      {appeal.items.map((it) => {
        const f = audit.findings[it.finding] || {};
        const d = dec[it.finding];
        const shown = decisionOf(it.decision);
        return (
          <div key={it.finding} className="au-appeal-item">
            <div>
              {(f.code || it.code) && <b className="as-mono">{f.code || it.code}</b>}{' '}
              <span className="dc-badge warn">{typeLabel(f.type || it.type)}</span>
              {f.comment && <p className="muted">{f.comment}</p>}
            </div>
            <p className="au-appeal-reason">
              <small>Student</small> {it.reason}
            </p>
            {open ? (
              <>
                <div className="au-verdict" role="radiogroup" aria-label="Decision">
                  {cfg.decisions.map((o) => (
                    <label key={o.key} className={d.decision === o.key ? 'on' : ''}>
                      <input
                        type="radio"
                        name={'appeal-' + it.finding}
                        checked={d.decision === o.key}
                        onChange={() => set(it.finding, { decision: o.key })}
                      />
                      <span>
                        <b>{o.label}</b>
                      </span>
                    </label>
                  ))}
                </div>
                <textarea
                  rows={2}
                  maxLength={cfg.rules.maxReply}
                  value={d.reply}
                  onChange={(e) => set(it.finding, { reply: e.target.value })}
                  placeholder={T.reply}
                />
              </>
            ) : (
              <p>
                {shown && <span className={'dc-badge ' + shown.tone}>{shown.short}</span>}{' '}
                {it.reply}
              </p>
            )}
          </div>
        );
      })}
      {open ? (
        <>
          <p className="au-score-in">
            {T.scoreChanged}:{' '}
            <input
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              aria-label={T.scoreChanged}
            />{' '}
            %{' '}
            <small className="muted">
              (now {audit.finalAccuracy}%{data.result.autoAccuracy == null ? '' : `, auto ${data.result.autoAccuracy}%`})
            </small>
          </p>
          {error && (
            <div className="cvx-msg err" role="alert">
              {error}
              {conflict && (
                <button
                  type="button"
                  className="sc-ghost"
                  style={{ marginLeft: 8 }}
                  onClick={() => window.location.reload()}
                >
                  Reload
                </button>
              )}
            </div>
          )}
          <div className="au-actions">
            <button
              type="button"
              className="dc-action"
              onClick={send}
              disabled={busy || sent || conflict}
              aria-busy={busy}
            >
              {busy || sent ? 'Saving…' : T.answer}
            </button>
          </div>
        </>
      ) : (
        appeal.accuracyAfter !== appeal.accuracyBefore && (
          <p className="ma-note">
            {T.scoreChanged}: {appeal.accuracyBefore}% → <b>{appeal.accuracyAfter}%</b>
          </p>
        )
      )}
    </section>
  );
}

// Where this chart stands once audited: the student is correcting it, it is completed, or the
// auditor can close it with "Verify & complete" (refused while an appeal waits). Wording: meta.finalize.
function FinalizeBar({ data, F, R, onSaved }) {
  const [ask, setAsk] = useState(false);
  const { audit, student, chart } = data;
  const navigate = useNavigate();
  const sentAt = audit.reportSentAt || null;
  if (!F) return null;
  const pausedNote = data.paused && (
    <div className="cvx-msg warn" role="status">
      <span className="dc-badge warn">{F.pausedBadge}</span> {audit.status === 'completed' ? F.pausedNote || F.paused : F.paused}
    </div>
  );
  if (audit.status !== 'completed') return pausedNote || null;
  if (audit.finalizedAt)
    return (
      <div className="cvx-msg ok au-final-row" role="status">
        <span>
          <span className="dc-badge ok">{F.completedBadge}</span> {fmtDate(audit.finalizedAt)}
        </span>
        {/* Verified & completed: the audit report (same popup as the queue's Report). Not on redone attempts. */}
        {!data.redone && R && R.label && (
          <span className="au-report">
            <button type="button" className="sc-ghost" onClick={() => navigate(auditReportPath(student.uid, chart.id))}>
              <i className="bi bi-envelope-paper" aria-hidden="true" /> {R.label}
            </button>
            <small>{sentAt ? (R.lastSent || '').replace('{date}', sentWhen(sentAt)) : R.never}</small>
          </span>
        )}
      </div>
    );
  const appealOpen = audit.appeal && audit.appeal.status === 'open';
  return (
    <section className="card au-finalize">
      {pausedNote}
      <div className="au-actions" style={{ borderTop: 0, paddingTop: 0 }}>
        {appealOpen && <span className="muted">{F.appealOpen}</span>}
        <button type="button" className="dc-action" disabled={appealOpen} title={appealOpen ? F.appealOpen : ''} onClick={() => setAsk(true)}>
          <i className="bi bi-patch-check" aria-hidden="true" /> {F.label}
        </button>
      </div>
      {ask && (
        <ConfirmDialog
          title={F.label}
          subtitle={chart.id}
          tone="ok"
          warning={F.confirm}
          confirmLabel={F.label}
          busyLabel="Saving…"
          onConfirm={async () => {
            try {
              await post(AUDIT_FINALIZE(student.uid, chart.id));
            } catch (e) {
              throw new Error(errorText(e, 'Could not complete the chart. Please try again.'));
            }
          }}
          onDone={() => onSaved('finalize')}
          onClose={() => setAsk(false)}
        />
      )}
    </section>
  );
}

function AuditPanel({ data, meta, onSaved }) {
  const { audit, result, sections } = data;
  const { studentId, chartId } = useParams();
  const readOnly = Boolean(data.redone);
  const R = meta.redone || {};
  const [findings, setFindings] = useState(audit.findings || []);
  const [reviewed, setReviewed] = useState(audit.reviewed || []);
  const findingLabel = (k) =>
    (data.findingTypes.find((t) => t.key === k) || { label: k }).label.split(' — ')[0];
  const itemNames = useMemo(
    () => Object.fromEntries(sections.flatMap((s) => s.items.map((i) => [i.key, itemName(s, i)]))),
    [sections],
  );
  const keys = sections.flatMap((s) => s.items.map((i) => i.key));
  const flagged = new Set(findings.map((f) => f.item).filter(Boolean));
  const left = keys.filter((k) => !reviewed.includes(k) && !flagged.has(k)).length;

  const onAgree = (key) =>
    setReviewed((r) => (r.includes(key) ? r.filter((x) => x !== key) : [...r, key]));
  const onAgreeMatching = (s) =>
    setReviewed((r) => [
      ...new Set([
        ...r,
        ...s.items
          .filter((i) => (i.state === 'ok' || i.state === 'none') && !flagged.has(i.key))
          .map((i) => i.key),
      ]),
    ]);
  const onFlag = (s, i) => {
    if (findings.length >= meta.limits.findings) return;
    const code = (i.student && i.student.code) || (i.answer && i.answer.code) || '';
    setReviewed((r) => r.filter((x) => x !== i.key));
    setFindings((l) => [
      ...l,
      {
        code: String(code).toUpperCase(),
        type: i.finding || data.findingTypes[0].key,
        comment: '',
        item: i.key,
      },
    ]);
    setTimeout(
      () =>
        document.getElementById('au-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      0,
    );
  };

  return (
    <>
      {readOnly ? (
        <div className="cvx-msg warn" role="status">
          <span className="dc-badge warn">{R.tag} · {(R.attempt || '').replace('{n}', data.redone.attempt)}</span> {R.readOnly}
        </div>
      ) : (
        <FinalizeBar key={String(audit.finalizedAt)} data={data} F={meta.finalize} R={meta.report} onSaved={onSaved} />
      )}
      {audit.appeal && meta.appeal && !(readOnly && audit.appeal.status === 'open') && (
        <AppealPanel key={String(audit.appeal.at)} data={data} cfg={meta.appeal} onSaved={onSaved} />
      )}
      <AuditHistory history={data.history} labels={meta.history} decisions={meta.appeal && meta.appeal.decisions} />
      <AiAuditorReviews studentId={studentId} chartId={chartId} />
      <section className="card">
        <h3>Student’s work vs answer key</h3>
        {!(chart.answerKey || []).length && (
          <p className="ma-note">This chart has no answer key. Check each row against the documentation.</p>
        )}
        {!result.submission && (
          <p className="ma-note">
            This chart was submitted before audits kept the full submission; showing the student’s
            last saved work.
          </p>
        )}
        <Worksheet
          sections={sections}
          states={meta.itemStates}
          reviewed={reviewed}
          findings={findings}
          findingLabel={findingLabel}
          onAgree={onAgree}
          onFlag={onFlag}
          onAgreeMatching={onAgreeMatching}
          readOnly={readOnly}
        />
      </section>
      <Checklist checks={result.checks} />
      <WorkNotes work={data.work} />
      {/* Completed charts and charts the student is correcting cannot be changed. */}
      {!readOnly && !audit.finalizedAt && !data.paused && <AuditForm
        data={data}
        meta={meta}
        total={keys.length}
        left={left}
        findings={findings}
        setFindings={setFindings}
        reviewed={reviewed}
        itemNames={itemNames}
        onSaved={onSaved}
      />}
    </>
  );
}

export default function AuditReview() {
  const meta = useAuditMeta();
  const workTypeLabel = useWorkTypeLabel();
  const { studentId, chartId } = useParams();
  const attempt = useSearchParams()[0].get('attempt') || '';
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    get(AUDIT(studentId, chartId), attempt ? { params: { attempt } } : undefined)
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e.message || 'Could not load the chart'));
    return () => {
      cancelled = true;
    };
  }, [studentId, chartId, attempt, tick]);

  const onSaved = async (complete) => {
    setDone(
      complete === 'finalize'
        ? (meta && meta.finalize && meta.finalize.done) || 'Chart completed.'
        : complete === 'appeal'
        ? 'Appeal answered. The student sees your decisions.'
        : complete
          ? 'Audit completed. The student’s score is updated.'
          : 'Draft saved.',
    );
    setTick((t) => t + 1);
  };

  const nextChart = async () => {
    try {
      const r = await get(AUDIT_QUEUE, { params: { status: 'pending', limit: 2 } });
      const next = r.results.find((x) => !(x.student.uid === studentId && x.chart === chartId));
      if (next) navigate(auditReviewPath(next.student.uid, next.chart));
      else navigate(PATHS.auditorQueue);
    } catch {
      navigate(PATHS.auditorQueue);
    }
  };

  if (error)
    return (
      <div className="ad">
        <button type="button" className="backbtn" onClick={() => navigate(-1)}>
          ← Back
        </button>
        <div className="cvx-msg err" role="alert">
          {error}
        </div>
      </div>
    );
  if (!data || !meta) return <PageLoader variant="inline" label="Loading chart" />;

  const { chart, student, result, work } = data;
  const sheet = (result.submission && result.submission.draft) || (work && work.draft) || null;
  const enc = chart.encounter || {};

  return (
    <div className="ad au-review">
      <div className="au-top">
        <button type="button" className="backbtn" onClick={() => navigate(-1)}>
          ← Back
        </button>
        <div className="au-title">
          <h1>
            {chart.id} <span>· {chart.title}</span>
          </h1>
          <p>
            <b>{student.name}</b> ({student.id}) · {chart.deptName} ·{' '}
            {workTypeLabel(chart.workType)} ·{' '}
            {chart.encounterType === 'IP'
              ? 'Inpatient' + (chart.billingType ? ' ' + chart.billingType : '')
              : 'Outpatient'}{' '}
            · Submitted {fmtDate(result.at)}
            {work ? ' · Time on chart ' + fmtTime(work.timeSpent) : ''}
          </p>
        </div>
        <div
          className={
            'wsx-ring ' +
            (result.autoAccuracy == null ? '' : result.autoAccuracy >= 90 ? 'hi' : result.autoAccuracy >= 70 ? 'mid' : 'lo')
          }
          title={result.autoAccuracy == null ? 'Not scored yet' : result.scoredBy === 'ai' ? 'Score from the AI analysis' : 'Automatic score'}
        >
          {result.autoAccuracy == null ? '—' : result.autoAccuracy + '%'}
        </div>
      </div>
      {done && (
        <div className="cvx-msg ok au-done" role="status">
          {done}
          <button type="button" className="dc-action" onClick={nextChart}>
            Next chart to audit →
          </button>
        </div>
      )}

      <div className="au-patient">
        <span>
          <b>Patient</b>{' '}
          {chart.patient ? `${chart.patient.name}, ${chart.patient.age}${chart.patient.sex}` : '—'}
        </span>
        {Object.keys(enc)
          .filter((k) => enc[k] != null && enc[k] !== '' && typeof enc[k] !== 'object')
          .map((k) => (
            <span key={k}>
              <b>{fieldLabel(k)}</b> {String(enc[k])}
            </span>
          ))}
        {chart.diseaseName && (
          <span>
            <b>System / disease</b> {chart.diseaseName}
          </span>
        )}
        <span>
          <b>Difficulty</b> {chart.difficulty}
        </span>
      </div>

      <div className="au-split">
        <AuditChart
          chart={chart}
          work={work}
          sheet={sheet}
          workLabel={workTypeLabel(chart.workType)}
        />
        <div className="au-side">
          <AuditPanel
            key={data.audit.status + (data.audit.updatedAt || '') + result.at}
            data={data}
            meta={meta}
            onSaved={onSaved}
          />
        </div>
      </div>
    </div>
  );
}
