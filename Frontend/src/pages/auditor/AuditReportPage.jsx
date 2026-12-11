/* Auditor: the audit report of a verified & completed chart on its own page (/auditor/report/:studentId/:chartId).
   Document | Email switch (the email is what the student's inbox gets), Print, Send to student / Send again.
   Wording: GET /audits/meta → report (backend config/auditors.js AUDIT_REPORT). */
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuditReportDoc, printAuditReport } from '../../components/audit/AuditReportDoc.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { useAuditMeta } from '../../hooks/useAuditMeta.js';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { PATHS, auditReviewPath } from '../../routes/paths.js';
import { get, post } from '../../services/apiHelper.js';
import { AUDIT_REPORT } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function AuditReportPage() {
  const { studentId, chartId } = useParams();
  const navigate = useNavigate();
  const T = (useAuditMeta() || {}).report || {};
  const [rep, setRep] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [view, setView] = useState('doc'); // 'doc' | 'email'
  const [tick, setTick] = useState(0);
  const [send, sending] = useSingleFlight();
  const frame = useRef(null);

  useEffect(() => {
    setLoadErr('');
    get(AUDIT_REPORT(studentId, chartId))
      .then(setRep)
      .catch((e) => setLoadErr(errorText(e, 'Could not load the report.')));
  }, [studentId, chartId, tick]);

  const onSend = () =>
    send(async () => {
      setErr('');
      setMsg('');
      try {
        const out = await post(AUDIT_REPORT(studentId, chartId));
        setRep((r) => ({ ...r, sentAt: out.sentAt, sends: out.sends }));
        setMsg(fill(T.sent, { email: out.to }));
      } catch (e) {
        // 502 / 503 carry the server's own wording (email failed / switched off).
        setErr(e && (e.status === 502 || e.status === 503) && e.message ? e.message : errorText(e, T.failed));
      }
    });

  // Back to where the auditor came from (queue or review page); a direct link goes to the queue.
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate(PATHS.auditorQueue));
  if (loadErr && !rep)
    return (
      <div className="arpg">
        <button type="button" className="backbtn" onClick={back}>
          ← Back
        </button>
        <ErrorState title={T.title || 'Audit report'} message={loadErr} onRetry={() => setTick((n) => n + 1)} />
      </div>
    );
  if (!rep) return <PageLoader label="Loading the audit report" />;

  return (
    <div className="arpg">
      <div className="arpg-bar">
        <button type="button" className="backbtn" onClick={back}>
          ← Back
        </button>
        {T.views && (
          <div className="ard-switch" role="group">
            {['doc', 'email'].map((k) => (
              <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>
                <i className={'bi ' + (k === 'doc' ? 'bi-file-earmark-text' : 'bi-envelope')} aria-hidden="true" /> {T.views[k]}
              </button>
            ))}
          </div>
        )}
        <span className="arpg-sent">
          {rep.sentAt ? fill(T.lastSent, { date: when(rep.sentAt) }) + (rep.sends > 1 ? ' · ' + fill(T.sentCount, { n: rep.sends }) : '') : T.never}
        </span>
        <button type="button" className="sc-ghost" onClick={() => navigate(auditReviewPath(studentId, chartId))}>
          <i className="bi bi-clipboard-check" aria-hidden="true" /> Open audit
        </button>
        <button type="button" className="sc-ghost" onClick={() => (view === 'email' ? frame.current && frame.current.contentWindow.print() : printAuditReport())}>
          <i className="bi bi-printer" aria-hidden="true" /> {T.print}
        </button>
        <button type="button" className="dc-action" disabled={!rep.canSend || sending} title={rep.reason} onClick={onSend}>
          <i className="bi bi-send" aria-hidden="true" /> {sending ? T.sending : rep.sentAt ? T.resend : T.send}
        </button>
      </div>

      <p className="arpg-to">
        <span>{T.to}:</span> <b>{rep.to || '—'}</b> <span className="arpg-dot">·</span> <span>{T.subject}:</span> <b>{rep.subject}</b>
      </p>
      {rep.reason && <p className="cvx-msg warn">{rep.reason}</p>}
      {err && (
        <p className="cvx-msg err" role="alert">
          {err}
        </p>
      )}
      {msg && (
        <p className="cvx-msg ok" role="status">
          {msg}
        </p>
      )}

      {view === 'doc' ? (
        <div className="ard-desk">
          <AuditReportDoc doc={rep.doc} labels={rep.labels} />
        </div>
      ) : (
        /* Server-built, escaped email HTML; no scripts allowed in the frame. */
        <iframe ref={frame} className="arpg-frame" title={T.title} srcDoc={rep.html} sandbox="allow-same-origin allow-modals" />
      )}
    </div>
  );
}
