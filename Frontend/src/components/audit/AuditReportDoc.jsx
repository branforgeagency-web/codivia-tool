/* The audit report as a document (A4-style sheet): header, details, scores, findings, remarks, appeals,
   signature. Data and wording come from the server (backend utils/auditReportDoc.js, config/auditors.js
   AUDIT_REPORT.doc). Used by the auditor's report popup and the student's. printAuditReport() prints only
   the sheet. Styles: auditReport.css (.ard-*). */
import './auditReport.css';

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const tone = (n) => (n == null ? '' : n >= 90 ? 'hi' : n >= 70 ? 'mid' : 'lo');

// Prints the report sheet alone (the page around it is hidden while printing).
export function printAuditReport() {
  document.body.classList.add('ard-printing');
  const done = () => {
    document.body.classList.remove('ard-printing');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

export function AuditReportDoc({ doc, labels }) {
  if (!doc || !labels) return null;
  const L = labels;
  const s = doc.scores || {};
  return (
    <article className="ard-sheet" aria-label={L.title}>
      <header className="ard-head">
        <div className="ard-brand">
          <span className="ard-logo" aria-hidden="true">
            <i className="bi bi-clipboard2-check" />
          </span>
          <div>
            <strong>{L.brand}</strong>
            <h1>{L.title}</h1>
          </div>
        </div>
        <dl className="ard-ref">
          <div>
            <dt>{L.reference}</dt>
            <dd>{doc.reference}</dd>
          </div>
          {doc.issuedAt && (
            <div>
              <dt>{L.issued}</dt>
              <dd>{fmtDay(doc.issuedAt)}</dd>
            </div>
          )}
        </dl>
      </header>

      <section className="ard-sec">
        <h2>{L.sections.details}</h2>
        <dl className="ard-grid">
          {doc.details.map((d) => (
            <div key={d.key}>
              <dt>{d.label}</dt>
              <dd>{d.kind === 'date' ? fmtDate(d.value) : d.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="ard-sec">
        <h2>{L.sections.scores}</h2>
        <div className="ard-scores">
          <div className="ard-score">
            <span>{L.scores.auto}</span>
            <b className={tone(s.auto)}>{s.auto == null ? '—' : s.auto + '%'}</b>
          </div>
          <div className="ard-score main">
            <span>{L.scores.final}</span>
            <b className={tone(s.final)}>{s.final == null ? '—' : s.final + '%'}</b>
          </div>
          <div className="ard-score">
            <span>{L.scores.findings}</span>
            <b>{s.findings}</b>
          </div>
        </div>
        {s.verdict && (
          <p className="ard-verdict">
            <span>{L.scores.verdict}:</span> {s.verdict}
          </p>
        )}
      </section>

      <section className="ard-sec">
        <h2>{L.sections.findings}</h2>
        {doc.findings.length ? (
          <table className="ard-table">
            <thead>
              <tr>
                <th className="n">{L.findingCols.n}</th>
                <th>{L.findingCols.code}</th>
                <th>{L.findingCols.type}</th>
                <th>{L.findingCols.comment}</th>
              </tr>
            </thead>
            <tbody>
              {doc.findings.map((f) => (
                <tr key={f.n}>
                  <td className="n">{f.n}</td>
                  <td className="code">{f.code}</td>
                  <td title={f.typeFull}>{f.type}</td>
                  <td>{f.comment || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ard-empty">{L.noFindings}</p>
        )}
      </section>

      <section className="ard-sec">
        <h2>{L.sections.remarks}</h2>
        <blockquote className="ard-remarks">{doc.remarks || L.noRemarks}</blockquote>
      </section>

      {doc.appeals.length > 0 && (
        <section className="ard-sec">
          <h2>{L.sections.appeals}</h2>
          <table className="ard-table">
            <thead>
              <tr>
                <th>{L.appealCols.code}</th>
                <th>{L.appealCols.reason}</th>
                <th>{L.appealCols.decision}</th>
                <th>{L.appealCols.reply}</th>
              </tr>
            </thead>
            <tbody>
              {doc.appeals.map((a, i) => (
                <tr key={i}>
                  <td className="code">{a.code}</td>
                  <td>{a.reason || '—'}</td>
                  <td>
                    <span className={'ard-tag ' + a.tone}>{a.decision}</span>
                  </td>
                  <td>{a.reply || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="ard-foot">
        <p className="ard-sign">{L.signed.replace('{auditor}', doc.auditor || '—').replace('{date}', fmtDay(doc.issuedAt))}</p>
        <p>{L.footer}</p>
      </footer>
    </article>
  );
}
