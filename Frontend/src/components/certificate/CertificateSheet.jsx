import './certificate.css';

const PETALS = Array.from({ length: 18 }, (_, i) => i * 10);

// Fine-line rosette, as on banknotes and diplomas.
function Rosette({ className }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.6" aria-hidden="true">
      {PETALS.map((angle) => (
        <ellipse key={angle} cx="100" cy="100" rx="98" ry="42" transform={`rotate(${angle} 100 100)`} />
      ))}
    </svg>
  );
}

function Seal() {
  return (
    <svg className="cvcert-seal" viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true">
      {PETALS.map((angle) => (
        <ellipse key={angle} cx="100" cy="100" rx="97" ry="70" strokeWidth="1" transform={`rotate(${angle} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="68" fill="#fffdf8" strokeWidth="2.5" />
      <circle cx="100" cy="100" r="61" strokeWidth="1" />
      <path d="M70 102l21 21 41-45" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Corner({ at }) {
  return (
    <svg className={'cvcert-corner ' + at} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M0 0h64v5L5 64H0z" fill="#1c1815" />
      <path d="M64 11v7L18 64h-7z" fill="#d2571a" />
    </svg>
  );
}

const nameSize = (name) => (name.length > 44 ? ' longest' : name.length > 26 ? ' long' : '');

const listText = (items) => (items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items[0]);

const longDate = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

// Wording per certificate kind (a medical biller's certificate has kind 'billing').
const TITLE = { billing: 'Certificate of Medical Billing Proficiency' };

function Achievement({ certificate, codeSets }) {
  const { kind, worked, deptName, avg } = certificate;
  const billing = kind === 'billing';
  return (
    <p className="cvcert-text">
      has successfully {billing ? 'completed' : 'coded'}{' '}
      <strong>
        {worked} {billing ? 'medical billing claims' : `${deptName} charts`}
      </strong>{' '}
      on the Codivia platform with an average accuracy of <strong>{avg}%</strong>, demonstrating proficiency in{' '}
      {billing ? 'medical billing' : codeSets.length ? listText(codeSets) : 'medical coding'}.
    </p>
  );
}

// The certificate itself. `codeSets` are ready-to-print labels, `note` is the line at the bottom.
export function CertificateSheet({ certificate, codeSets, logo, note }) {
  const { certificateNo, studentName, studentCode, kind, issuedAt, isPreview } = certificate;
  return (
    <div className="cvcert-wrap">
      <article className="cvcert">
        <Rosette className="cvcert-rosette" />
        {['tl', 'tr', 'br', 'bl'].map((at) => (
          <Corner key={at} at={at} />
        ))}
        <img className="cvcert-logo" src={logo} alt="Codivia" />
        {isPreview && <p className="cvcert-preview">Test preview. Not an issued certificate.</p>}
        <h2 className="cvcert-title">{TITLE[kind] || 'Certificate of Coding Proficiency'}</h2>
        <p className="cvcert-lead">This is to certify that</p>
        <p className={'cvcert-name' + nameSize(studentName)}>{studentName}</p>
        <Achievement certificate={certificate} codeSets={codeSets} />
        <div className="cvcert-foot">
          <dl>
            <div>
              <dt>Date of issue</dt>
              <dd>{longDate(issuedAt)}</dd>
            </div>
            {studentCode && (
              <div>
                <dt>Student ID</dt>
                <dd>{studentCode}</dd>
              </div>
            )}
          </dl>
          <Seal />
          <dl>
            <div>
              <dt>Certificate number</dt>
              <dd>{certificateNo}</dd>
            </div>
          </dl>
        </div>
        <p className="cvcert-note">{note}</p>
      </article>
    </div>
  );
}
