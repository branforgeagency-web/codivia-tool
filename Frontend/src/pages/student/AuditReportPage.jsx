/* Student: the audit report of one chart, on its own page (/charts/:dept/:chartId/report), once the auditor
   has sent it. Document + Print; Back returns to the chart queue. Data/wording: GET …/audit-report. */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AuditReportDoc, printAuditReport } from '../../components/audit/AuditReportDoc.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { deptQueuePath } from '../../routes/paths.js';
import { get } from '../../services/apiHelper.js';
import { MY_CHART_AUDIT_REPORT } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export default function AuditReportPage() {
  const { dept, chartId } = useParams();
  const navigate = useNavigate();
  const [rep, setRep] = useState(null);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setErr('');
    get(MY_CHART_AUDIT_REPORT(dept, chartId))
      .then(setRep)
      .catch((e) => setErr(errorText(e, 'Could not load the audit report.')));
  }, [dept, chartId, tick]);

  const back = () => navigate(deptQueuePath(dept));
  if (err && !rep)
    return (
      <div className="arpg">
        <button type="button" className="backbtn" onClick={back}>
          ← Back to chart queue
        </button>
        <ErrorState title="Audit report" message={err} onRetry={() => setTick((n) => n + 1)} />
      </div>
    );
  if (!rep) return <PageLoader label="Loading the audit report" />;
  const T = rep.text || {};

  return (
    <div className="arpg">
      <div className="arpg-bar">
        <button type="button" className="backbtn" onClick={back}>
          ← Back to chart queue
        </button>
        <span className="arpg-sent">{(T.received || '').replace('{date}', when(rep.sentAt))}</span>
        <button type="button" className="btn btn-ghost" onClick={printAuditReport}>
          <i className="bi bi-printer" aria-hidden="true" /> {T.print}
        </button>
      </div>
      <div className="ard-desk">
        <AuditReportDoc doc={rep.doc} labels={rep.labels} />
      </div>
    </div>
  );
}
