/* CODIVIA platform — auditor: audit one student's submitted chart (route: /auditor/review/:studentId/:chartId).
   Left: the chart, read-only, in the same EHR screens the student coded from (AuditChart.jsx).
   Right: the worksheet — everything the student did, step by step in workspace order (E/M → CPT →
   HCPCS → ICD-10-CM → Modifiers & Dx link; inpatient facility: ICD-10-CM → PCS → Abstract → MS-DRG),
   next to the answer key. Every row is marked Agree or flagged with a finding; the audit can be
   completed only when no row is left. Then the grading checklist, the student's queries, comments
   and activity, and the audit form (findings, verdict, feedback).
     GET /audits/:studentId/:chartId   chart (with answer key) + worksheet `sections` + checks + audit so far
     PUT /audits/:studentId/:chartId   { resultAt, verdict, finalAccuracy, findings, reviewed, feedback, complete }
   Worksheet rows, states and rules come from the server (utils/auditItems.js, GET /audits/meta).
   Styles: .au-* in styles/auditor.css */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { PATHS, auditReviewPath } from '../../routes/paths.js';
import { get, put } from '../../services/apiHelper.js';
import { AUDIT, AUDIT_QUEUE } from '../../services/endpoints.js';
import { accTone } from '../../utils/progress.js';
import { useAuditMeta } from '../../hooks/useAuditMeta.js';
import { StatusBadge, fmtDate, useWorkTypeLabel } from './auditUi.jsx';
import { AuditChart } from './AuditChart.jsx';

// "visitType" -> "Visit type", "mrn" -> "MRN" (short keys are acronyms).
const fieldLabel = (k) => (k.length <= 3 ? k.toUpperCase() : k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()));
const fmtTime = (sec) => {
  const s = Number(sec) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};
// Short name of a worksheet row, for its finding: "E/M level · 99213".
const itemName = (section, item) => [section.label, (item.student || item.answer || {}).code || (item.student || item.answer || {}).label].filter(Boolean).join(' · ');

// ---------- worksheet: one table per coding step ----------
function Cell({ v }) {
  if (!v) return <span className="muted">—</span>;
  return (
    <>
      {v.code ? <b className="as-mono">{v.code}</b> : v.label && <small className="au-lbl">{v.label}</small>}
      {v.text && <span className="au-txt">{v.text}</span>}
      {v.desc && <small>{v.desc}</small>}
      {v.detail && <small>{v.detail}</small>}
      {v.why && <small className="au-why">{v.why}</small>}
    </>
  );
}

function Worksheet({ sections, states, reviewed, findings, findingLabel, onAgree, onFlag, onAgreeMatching }) {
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
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Answer key</th>
                <th>Status</th>
                <th>Audit</th>
              </tr>
            </thead>
            <tbody>
              {s.items.map((i) => {
                const st = states[i.state] || { label: i.state, tone: 'info' };
                const f = flagged.get(i.key);
                const agreed = reviewed.includes(i.key);
                return (
                  <tr key={i.key} className={'st-' + i.state + (agreed || f ? ' done' : '')}>
                    <td>
                      <Cell v={i.student} />
                    </td>
                    <td>
                      <Cell v={i.answer} />
                    </td>
                    <td>
                      <span className={'au-pill ' + st.tone}>{st.label}</span>
                      {i.notes.map((n) => (
                        <small key={n} className="au-why">
                          {n}
                        </small>
                      ))}
                    </td>
                    <td className="au-acts">
                      {f ? (
                        <span className="au-pill bad" title={f.comment || ''}>
                          <i className="bi bi-flag-fill" aria-hidden="true" /> {findingLabel(f.type)}
                        </span>
                      ) : (
                        <>
                          <button type="button" className={'au-mini' + (agreed ? ' on' : '')} onClick={() => onAgree(i.key)} aria-pressed={agreed}>
                            <i className="bi bi-check-lg" aria-hidden="true" /> Agree
                          </button>
                          <button type="button" className="au-mini flag" onClick={() => onFlag(s, i)}>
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
        )}
        {s.items.some((i) => (i.state === 'ok' || i.state === 'none') && !reviewed.includes(i.key) && !flagged.has(i.key)) && (
          <button type="button" className="sc-ghost au-bulk" onClick={() => onAgreeMatching(s)}>
            <i className="bi bi-check2-all" aria-hidden="true" /> Agree with every row that matches the key
          </button>
        )}
      </div>
    );
  });
}

// ---------- audit form ----------
function AuditForm({ data, meta, total, left, findings, setFindings, reviewed, itemNames, onSaved }) {
  const L = meta.limits;
  const { result, audit, findingTypes, chart } = data;
  const completed = audit.status === 'completed';
  const [verdict, setVerdict] = useState(audit.verdict || '');
  const [score, setScore] = useState(audit.finalAccuracy != null && audit.verdict === 'adjusted' ? String(audit.finalAccuracy) : '');
  const [feedback, setFeedback] = useState(audit.feedback || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [conflict, setConflict] = useState(false);

  // Codes offered in the finding's code box: the student's and the answer key's.
  const codes = useMemo(() => {
    const s = result.submission || {};
    return [...new Set([...(s.dx || []).map((d) => d.code), ...(s.lines || []).map((l) => l.code), ...(s.pcs || []), ...(chart.answerKey || []).map((k) => k.code)].filter(Boolean).map((c) => String(c).toUpperCase()))];
  }, [result, chart]);

  const setFinding = (i, patch) => setFindings((list) => list.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const finalScore = verdict === 'agree' ? result.autoAccuracy : verdict === 'adjusted' && score !== '' ? Number(score) : null;

  const save = async (complete) => {
    setError('');
    setFieldErrors({});
    const errs = {};
    if (complete && meta.rules.reviewAll && left > 0) errs.reviewed = meta.rules.reviewAllMessage.replace('{n}', left);
    if (complete && !verdict) errs.verdict = 'Choose whether you agree with the automatic score or adjust it.';
    if (verdict === 'adjusted' && complete && (score === '' || Number(score) < 0 || Number(score) > 100)) errs.finalAccuracy = 'Enter the audited score (0–100).';
    if (verdict === 'adjusted' && complete && !feedback.trim()) errs.feedback = 'Explain the score adjustment to the student.';
    if (Object.keys(errs).length) return setFieldErrors(errs);
    setBusy(complete ? 'complete' : 'draft');
    try {
      await put(AUDIT(data.student.uid, chart.id), {
        resultAt: result.at,
        verdict: verdict || null,
        finalAccuracy: verdict === 'adjusted' && score !== '' ? Math.round(Number(score)) : null,
        findings: findings.filter((f) => f.type).map((f) => ({ code: (f.code || '').trim(), type: f.type, comment: (f.comment || '').trim(), item: f.item || '' })),
        reviewed,
        feedback: feedback.trim(),
        complete,
      });
      onSaved(complete);
    } catch (e) {
      if (e.status === 409) setConflict(true);
      const details = (e.data && e.data.details) || [];
      if (details.length) setFieldErrors(Object.fromEntries(details.map((d) => [d.field.replace(/^body\./, ''), d.message])));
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
      {audit.reaudit && <p className="ma-note">The student submitted this chart again after an earlier audit. Audit the new submission.</p>}
      <div className={'au-progress' + (left ? '' : ' ok')}>
        <span style={{ width: (total ? ((total - left) / total) * 100 : 100) + '%' }} />
        <b>
          {total - left} of {total} worksheet rows reviewed
        </b>
      </div>
      {fieldErrors.reviewed && <em className="au-err">{fieldErrors.reviewed}</em>}

      <div className="au-sec">
        <h4>Findings</h4>
        {findings.length === 0 && <p className="sc-none">No findings yet. Use “Flag” on a worksheet row, or add one for the whole chart.</p>}
        {findings.map((f, i) => (
          <div key={i} className="au-finding">
            {f.item && <small className="au-item">{itemNames[f.item] || f.item}</small>}
            <input list="au-codes" value={f.code || ''} onChange={(e) => setFinding(i, { code: e.target.value.toUpperCase() })} placeholder="Code" aria-label="Code" maxLength={L.code} />
            <select value={f.type} onChange={(e) => setFinding(i, { type: e.target.value })} aria-label="Finding type">
              {findingTypes.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
            <button type="button" className="sc-icon" onClick={() => setFindings((l) => l.filter((_, j) => j !== i))} aria-label="Remove finding" title="Remove">
              <i className="bi bi-trash" aria-hidden="true" />
            </button>
            <textarea value={f.comment || ''} onChange={(e) => setFinding(i, { comment: e.target.value })} placeholder="What is wrong, and what the documentation supports…" rows={2} maxLength={L.findingComment} />
          </div>
        ))}
        <datalist id="au-codes">
          {codes.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button type="button" className="sc-ghost" onClick={() => setFindings((l) => [...l, { code: '', type: findingTypes[0].key, comment: '', item: '' }])} disabled={findings.length >= L.findings}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Add finding for the whole chart
        </button>
      </div>

      <div className="au-sec">
        <h4>Score</h4>
        <div className="au-verdict" role="radiogroup" aria-label="Verdict">
          {meta.verdicts.map((v) => (
            <label key={v.key} className={verdict === v.key ? 'on' : ''}>
              <input type="radio" name="verdict" checked={verdict === v.key} onChange={() => setVerdict(v.key)} />
              <span>
                <b>{v.label}</b> — {v.hint}
                {v.key === 'agree' ? ` (${result.autoAccuracy}%)` : ''}
              </span>
              {v.key === 'adjusted' && verdict === 'adjusted' && (
                <span className="au-score-in">
                  <input type="number" min={0} max={100} value={score} onChange={(e) => setScore(e.target.value)} aria-label="Audited score" /> %
                </span>
              )}
            </label>
          ))}
        </div>
        {fieldErrors.verdict && <em className="au-err">{fieldErrors.verdict}</em>}
        {fieldErrors.finalAccuracy && <em className="au-err">{fieldErrors.finalAccuracy}</em>}
        {finalScore != null && (
          <p className="ma-note">
            Official score after this audit: <b className={'acc-' + accTone(finalScore)}>{finalScore}%</b>
            {finalScore !== result.autoAccuracy ? ` (auto ${result.autoAccuracy}%)` : ''}. The student sees the score, your findings and feedback.
          </p>
        )}
      </div>

      <div className="au-sec">
        <h4>Feedback to the student</h4>
        <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={4} maxLength={L.feedback} placeholder="Summary of the audit: what was coded well, what to fix, which guideline applies…" />
        {fieldErrors.feedback && <em className="au-err">{fieldErrors.feedback}</em>}
      </div>

      {error && (
        <div className="cvx-msg err" role="alert">
          {error}
          {conflict && (
            <button type="button" className="sc-ghost" style={{ marginLeft: 8 }} onClick={() => window.location.reload()}>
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
      {completed && audit.completedAt && <p className="au-foot-note">Completed {fmtDate(audit.completedAt)}. Updating it changes the student’s score at once.</p>}
    </section>
  );
}

function Checklist({ checks }) {
  const [open, setOpen] = useState(false);
  if (!checks || !checks.length) return null;
  const failed = checks.filter((c) => !c.ok).length;
  return (
    <section className="card au-checks">
      <button type="button" className="au-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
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
          <button type="button" className="au-toggle" onClick={() => setShowLog((o) => !o)} aria-expanded={showLog}>
            <small>Activity log</small>
            <span>{activity.length} entries</span>
            <i className={'bi ' + (showLog ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />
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
function AuditPanel({ data, meta, onSaved }) {
  const { audit, result, sections } = data;
  const [findings, setFindings] = useState(audit.findings || []);
  const [reviewed, setReviewed] = useState(audit.reviewed || []);
  const findingLabel = (k) => (data.findingTypes.find((t) => t.key === k) || { label: k }).label.split(' — ')[0];
  const itemNames = useMemo(() => Object.fromEntries(sections.flatMap((s) => s.items.map((i) => [i.key, itemName(s, i)]))), [sections]);
  const keys = sections.flatMap((s) => s.items.map((i) => i.key));
  const flagged = new Set(findings.map((f) => f.item).filter(Boolean));
  const left = keys.filter((k) => !reviewed.includes(k) && !flagged.has(k)).length;

  const onAgree = (key) => setReviewed((r) => (r.includes(key) ? r.filter((x) => x !== key) : [...r, key]));
  const onAgreeMatching = (s) =>
    setReviewed((r) => [...new Set([...r, ...s.items.filter((i) => (i.state === 'ok' || i.state === 'none') && !flagged.has(i.key)).map((i) => i.key)])]);
  const onFlag = (s, i) => {
    if (findings.length >= meta.limits.findings) return;
    const code = (i.student && i.student.code) || (i.answer && i.answer.code) || '';
    setReviewed((r) => r.filter((x) => x !== i.key));
    setFindings((l) => [...l, { code: String(code).toUpperCase(), type: i.finding || data.findingTypes[0].key, comment: '', item: i.key }]);
    setTimeout(() => document.getElementById('au-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  return (
    <>
      <section className="card">
        <h3>Student’s work vs answer key</h3>
        {!result.submission && <p className="ma-note">This chart was submitted before audits kept the full submission; showing the student’s last saved work.</p>}
        <Worksheet
          sections={sections}
          states={meta.itemStates}
          reviewed={reviewed}
          findings={findings}
          findingLabel={findingLabel}
          onAgree={onAgree}
          onFlag={onFlag}
          onAgreeMatching={onAgreeMatching}
        />
      </section>
      <Checklist checks={result.checks} />
      <WorkNotes work={data.work} />
      <AuditForm data={data} meta={meta} total={keys.length} left={left} findings={findings} setFindings={setFindings} reviewed={reviewed} itemNames={itemNames} onSaved={onSaved} />
    </>
  );
}

export default function AuditReview() {
  const meta = useAuditMeta();
  const workTypeLabel = useWorkTypeLabel();
  const { studentId, chartId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError('');
    get(AUDIT(studentId, chartId))
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e.message || 'Could not load the chart'));
    return () => {
      cancelled = true;
    };
  }, [studentId, chartId, tick]);

  const onSaved = async (complete) => {
    setDone(complete ? 'Audit completed. The student’s score is updated.' : 'Draft saved.');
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
            <b>{student.name}</b> ({student.id}) · {chart.deptName} · {workTypeLabel(chart.workType)} ·{' '}
            {chart.encounterType === 'IP' ? 'Inpatient' + (chart.billingType ? ' ' + chart.billingType : '') : 'Outpatient'} · Submitted {fmtDate(result.at)}
            {work ? ' · Time on chart ' + fmtTime(work.timeSpent) : ''}
          </p>
        </div>
        <div className={'wsx-ring ' + (result.autoAccuracy >= 90 ? 'hi' : result.autoAccuracy >= 70 ? 'mid' : 'lo')} title="Automatic score">
          {result.autoAccuracy}%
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
          <b>Patient</b> {chart.patient ? `${chart.patient.name}, ${chart.patient.age}${chart.patient.sex}` : '—'}
        </span>
        {Object.keys(enc)
          .filter((k) => enc[k] != null && enc[k] !== '' && typeof enc[k] !== 'object')
          .map((k) => (
            <span key={k}>
              <b>{fieldLabel(k)}</b> {String(enc[k])}
            </span>
          ))}
        <span>
          <b>Difficulty</b> {chart.difficulty}
        </span>
      </div>

      <div className="au-split">
        <AuditChart chart={chart} work={work} sheet={sheet} workLabel={workTypeLabel(chart.workType)} />
        <div className="au-side">
          <AuditPanel key={data.audit.status + (data.audit.updatedAt || '') + result.at} data={data} meta={meta} onSaved={onSaved} />
        </div>
      </div>
    </div>
  );
}
