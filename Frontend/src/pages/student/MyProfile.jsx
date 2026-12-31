import { organizationTypeOf } from '../../config/organizations.js';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CertificateViewer } from '../../components/certificate/CertificateViewer.jsx';
import { fmtBytes, fmtDate } from '../../components/guidelines/PdfViewer.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Avatar } from '../../components/ui/Modal.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { CERT_THRESHOLD } from '../../config/constants.js';
import { useSession } from '../../context/SessionContext.jsx';
import { useStudent } from '../../context/StudentContext.jsx';
import { PATHS } from '../../routes/paths.js';
import { get } from '../../services/apiHelper.js';
import { ME, MY_CERTIFICATES } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import './MyProfile.css';

const COPIED_MS = 2000;

const longDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

// GET one endpoint for this page: { data, error, reload }.
function useLoad(endpoint, fallback) {
  const [state, setState] = useState({ data: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const ctrl = new AbortController();
    setState({ data: null, error: '' });
    get(endpoint, { signal: ctrl.signal })
      .then((data) => !ctrl.signal.aborted && setState({ data, error: '' }))
      .catch((e) => !ctrl.signal.aborted && setState({ data: null, error: errorText(e, fallback) }));
    return () => ctrl.abort();
  }, [endpoint, fallback, attempt]);

  return { ...state, reload };
}

function StudentId({ value }) {
  const [state, setState] = useState(''); // '' | 'copied' | 'failed'

  useEffect(() => {
    if (!state) return undefined;
    const timer = setTimeout(() => setState(''), COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed'); // blocked by the browser: the ID can still be selected by hand
    }
  };

  return (
    <div className="myprofile-id">
      <div>
        <span>Student ID</span>
        <b>{value || 'Not assigned'}</b>
      </div>
      {value && (
        <button type="button" className="btn btn-ghost" onClick={copy} aria-live="polite">
          {state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy' : 'Copy'}
        </button>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Detail({ icon, label, value }) {
  return (
    <div>
      <i className={'bi ' + icon} aria-hidden="true" />
      <dt>{label}</dt>
      <dd className={value ? undefined : 'empty'}>{value || 'Not added'}</dd>
    </div>
  );
}

// Certificates earned on Codivia: the ones a company can verify.
function IssuedCertificates({ billing }) {
  const { certificates, certificateLoading, certificateError, reloadCertificates } = useStudent();
  return (
    <section className="card">
      <div className="card-h">
        <h3>Codivia certificates</h3>
        {certificates.length > 0 && <Link to={PATHS.certificate}>Open and download</Link>}
      </div>
      {certificateError ? (
        <ErrorState variant="inline" title="Couldn’t load your certificates" message={certificateError} onRetry={reloadCertificates} />
      ) : certificateLoading ? (
        <PageLoader variant="inline" label="Loading certificates" />
      ) : certificates.length === 0 && billing ? (
        <div className="myprofile-empty">No medical billing certificate yet.</div>
      ) : certificates.length === 0 ? (
        <div className="myprofile-empty">
          {'Complete ' + CERT_THRESHOLD + ' charts in one department to earn your first certificate.'}
          <br />
          <Link className="btn btn-teal" to={PATHS.charts}>
            Go to My Charts
          </Link>
        </div>
      ) : (
        <>
          <ul className="myprofile-issued">
            {certificates.map((item) => (
              <li key={item.id}>
                <i className="bi bi-patch-check-fill" aria-hidden="true" />
                <b>{item.deptName}</b>
                <code>{item.certificateNo}</code>
                <span>{'Issued ' + longDate(item.issuedAt)}</span>
              </li>
            ))}
          </ul>
          <p className="myprofile-note">
            A company can check these on the Codivia website with the certificate number, or with your student ID and your
            full name as printed on the certificate.
          </p>
        </>
      )}
    </section>
  );
}

// Files the student added on My Certificates.
function UploadedCertificates() {
  const { data, error, reload } = useLoad(MY_CERTIFICATES, 'Could not load your uploaded certificates.');
  const [viewing, setViewing] = useState(null);
  return (
    <section className="card">
      <div className="card-h">
        <h3>Uploaded certificates</h3>
        {data?.results.length > 0 && <Link to={PATHS.myCertificates}>Add or delete</Link>}
      </div>
      {error ? (
        <ErrorState variant="inline" title="Couldn’t load your uploads" message={error} onRetry={reload} />
      ) : !data ? (
        <PageLoader variant="inline" label="Loading certificates" />
      ) : data.results.length === 0 ? (
        <div className="myprofile-empty">
          Keep your AAPC and educational certificates here. Only you can see them.
          <br />
          <Link className="btn btn-teal" to={PATHS.myCertificates}>
            Upload a certificate
          </Link>
        </div>
      ) : (
        <>
          <ul className="myprofile-files">
            {data.results.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setViewing(item)}>
                  <i
                    className={'file bi ' + (item.mimeType === 'application/pdf' ? 'bi-file-earmark-pdf-fill' : 'bi-file-earmark-image-fill')}
                    aria-hidden="true"
                  />
                  <span className="name">
                    <b>{item.name}</b>
                    <small>{fmtBytes(item.size) + ', uploaded ' + fmtDate(item.createdAt)}</small>
                  </span>
                  <span className="open">View</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="myprofile-note">Only you can see these files. Companies can’t open them from the website.</p>
        </>
      )}
      {viewing && <CertificateViewer certificate={viewing} onClose={() => setViewing(null)} />}
    </section>
  );
}

// route: /profile — the student's own account details and certificates, view only.
// billing: a medical biller's profile, without the coding figures.
export default function MyProfilePage({ billing = false }) {
  const { stu, stats, hasScore, codScore } = useStudent();
  const { logout } = useSession();
  const { data: profile, error, reload } = useLoad(ME, 'Could not load your profile.');

  if (error) return <ErrorState title="Couldn’t load your profile" message={error} onRetry={reload} />;
  if (!profile) return <PageLoader label="Loading your profile" />;

  return (
    <div>
      <section className="myprofile-hero">
        <div className="myprofile-hero-main">
          <div className="myprofile-person">
            <Avatar name={profile.name} />
            <div>
              <h1>{profile.name}</h1>
              <p>{profile.organization || profile.email}</p>
            </div>
          </div>
          <StudentId value={profile.studentId} />
        </div>
        {!billing && (<dl className="myprofile-stats">
          <Stat label="Charts coded" value={stats.totalWorked} />
          <Stat label="Average accuracy" value={hasScore ? stats.overallAvg + '%' : '–'} />
          <Stat label="Codivia score" value={hasScore ? codScore : '–'} />
          <Stat label="Departments" value={Object.keys(stu.depts).length} />
        </dl>)}
      </section>

      <div className="myprofile-grid">
        <section className="card">
          <div className="card-h">
            <h3>Account details</h3>
          </div>
          <dl className="myprofile-details">
            <Detail icon="bi-person" label="Full name" value={profile.name} />
            <Detail icon="bi-envelope" label="Email" value={profile.email} />
            <Detail icon="bi-telephone" label="Phone" value={profile.phone} />
            <Detail icon="bi-building" label={organizationTypeOf(profile.organizationType)?.nameLabel || 'College or company'} value={profile.organization} />
            <Detail icon="bi-calendar3" label="Joined on" value={longDate(profile.createdAt)} />
          </dl>
          <p className="myprofile-note">To correct any of these details, contact your administrator.</p>
          <div className="myprofile-signout">
            <button type="button" className="btn btn-ghost" onClick={logout}>
              <i className="bi bi-box-arrow-right" aria-hidden="true" /> Sign out
            </button>
          </div>
        </section>

        <div>
          <IssuedCertificates billing={billing} />
          <UploadedCertificates />
        </div>
      </div>
    </div>
  );
}
