/* Student chart list › "Report": the audit report the auditor sent, as a document, with Print.
   Wording: queue `reportText` (config/auditors.js AUDIT_REPORT.student) + the report's own `labels`. */
import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal.jsx';
import { get } from '../../services/apiHelper.js';
import { MY_CHART_AUDIT_REPORT } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { AuditReportDoc, printAuditReport } from './AuditReportDoc.jsx';

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export function StudentReportModal({ dept, chartId, text, onClose }) {
  const T = text || {};
  const [rep, setRep] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    get(MY_CHART_AUDIT_REPORT(dept, chartId))
      .then(setRep)
      .catch((e) => setErr(errorText(e, 'Could not load the audit report.')));
  }, [dept, chartId]);

  const footer = (
    <>
      <span className="arp-sent">{rep ? (T.received || '').replace('{date}', when(rep.sentAt)) : ''}</span>
      <button type="button" className="btn btn-ghost" disabled={!rep} onClick={printAuditReport}>
        <i className="bi bi-printer" aria-hidden="true" /> {T.print}
      </button>
    </>
  );

  return (
    <Modal title={T.title} subtitle={chartId} size="xl" onClose={onClose} footer={footer}>
      {err && (
        <p className="cvx-msg err" role="alert">
          {err}
        </p>
      )}
      {!rep && !err && <p className="muted">Loading…</p>}
      {rep && (
        <div className="ard-desk">
          <AuditReportDoc doc={rep.doc} labels={rep.labels} />
        </div>
      )}
    </Modal>
  );
}
