/* Auditor queue › "Report" (verified & completed charts): the audit report exactly as the student will
   receive it by email (built on the server, shown in a sandboxed frame), with Print and Send to student.
   Wording: GET /audits/meta → report (backend config/auditors.js AUDIT_REPORT). */
import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/ui/Modal.jsx';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { get, post } from '../../services/apiHelper.js';
import { AUDIT_REPORT } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { AuditReportDoc, printAuditReport } from '../../components/audit/AuditReportDoc.jsx';

const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
export const sentWhen = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export function AuditReportModal({ row, text, onClose, onSent }) {
  const T = text || {};
  const [rep, setRep] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [send, sending] = useSingleFlight();
  const [view, setView] = useState('doc'); // 'doc' | 'email'
  const frame = useRef(null);

  useEffect(() => {
    get(AUDIT_REPORT(row.student.uid, row.chart))
      .then(setRep)
      .catch((e) => setErr(errorText(e, 'Could not load the report.')));
  }, [row.student.uid, row.chart]);

  const onSend = () =>
    send(async () => {
      setErr('');
      setMsg('');
      try {
        const out = await post(AUDIT_REPORT(row.student.uid, row.chart));
        setRep((r) => ({ ...r, sentAt: out.sentAt, sends: out.sends }));
        setMsg(fill(T.sent, { email: out.to }));
        onSent && onSent(out);
      } catch (e) {
        // 502 / 503 carry the server's own wording (email failed / switched off).
        setErr(e && (e.status === 502 || e.status === 503) && e.message ? e.message : errorText(e, T.failed));
      }
    });

  const footer = (
    <>
      <span className="arp-sent">{rep ? (rep.sentAt ? fill(T.lastSent, { date: sentWhen(rep.sentAt) }) + (rep.sends > 1 ? ' · ' + fill(T.sentCount, { n: rep.sends }) : '') : T.never) : ''}</span>
      <button type="button" className="sc-ghost" disabled={!rep} onClick={() => (view === 'email' ? frame.current && frame.current.contentWindow.print() : printAuditReport())}>
        <i className="bi bi-printer" aria-hidden="true" /> {T.print}
      </button>
      <button type="button" className="dc-action" disabled={!rep || !rep.canSend || sending} title={rep && rep.reason} onClick={onSend}>
        <i className="bi bi-send" aria-hidden="true" /> {sending ? T.sending : rep && rep.sentAt ? T.resend : T.send}
      </button>
    </>
  );

  return (
    <Modal title={T.title} subtitle={`${row.chart} · ${row.student.name}`} size="xl" onClose={onClose} footer={footer}>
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
      {!rep && !err && <p className="muted">Loading…</p>}
      {rep && (
        <>
          <dl className="arp-meta">
            <div>
              <dt>{T.to}</dt>
              <dd>{rep.to || '—'}</dd>
            </div>
            <div>
              <dt>{T.subject}</dt>
              <dd>{rep.subject}</dd>
            </div>
          </dl>
          {rep.reason && <p className="cvx-msg warn">{rep.reason}</p>}
          {/* Document = how the report reads in the app (and prints); Email = what the student's inbox gets. */}
          {T.views && (
            <div className="ard-switch" role="group">
              {['doc', 'email'].map((k) => (
                <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>
                  <i className={'bi ' + (k === 'doc' ? 'bi-file-earmark-text' : 'bi-envelope')} aria-hidden="true" /> {T.views[k]}
                </button>
              ))}
            </div>
          )}
          {view === 'doc' ? (
            <div className="ard-desk">
              <AuditReportDoc doc={rep.doc} labels={rep.labels} />
            </div>
          ) : (
            /* Server-built, escaped email HTML; no scripts allowed in the frame. */
            <iframe ref={frame} className="arp-frame" title={T.title} srcDoc={rep.html} sandbox="allow-same-origin allow-modals" />
          )}
        </>
      )}
    </Modal>
  );
}
