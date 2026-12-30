/* Biller's Certificate page (route /certificate for billers). GET /certificates returns only the
   billing ones to a biller. Wording: meta.certificate. */
import { useState } from 'react';
import { Certificate } from '../../../components/certificate/Certificate.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { useStudent } from '../../../context/StudentContext.jsx';
import { errorText } from '../../../utils/apiError.js';
import { useBillingMeta } from '../components/index.js';
import '../billing.css';

// Development only: shows how an issued certificate looks. The figures are samples.
const sample = (studentName) => ({
  id: 'test-preview', kind: 'billing', certificateNo: 'NOT ISSUED', studentName, worked: 100, avg: 94, issuedAt: new Date().toISOString(), isPreview: true,
});

export default function BillingCertificate() {
  const { meta, error: metaError } = useBillingMeta();
  const { stu, certificates, certificateLoading, certificateError, reloadCertificates } = useStudent();
  const [preview, setPreview] = useState(false);

  if (metaError) return <div className="bl-page"><p className="bl-error">{errorText(metaError)}</p></div>;
  if (certificateError) return <ErrorState message={certificateError} onRetry={reloadCertificates} />;
  if (!meta || certificateLoading) return <PageLoader />;

  const t = meta.certificate;
  const shown = preview ? [...certificates, sample(stu.name)] : certificates;

  return (
    <div className="bl-page">
      <div className="page-head">
        <h1>{t.title}</h1>
        <p>{certificates.length ? t.issuedIntro : t.lockedIntro}</p>
      </div>
      {shown.map((c) => <Certificate key={c.id} certificate={c} />)}
      {!shown.length && (
        <div className="card">
          <div className="bl-notbuilt">
            <i className="bi bi-lock" aria-hidden />
            <strong>{t.lockedTitle}</strong>
            <span>{t.lockedText}</span>
          </div>
        </div>
      )}
      {import.meta.env.DEV && (
        <button type="button" className="btn btn-ghost" style={{ marginTop: 14 }} onClick={() => setPreview((v) => !v)}>
          {preview ? 'Hide test certificate' : 'Preview test certificate'}
        </button>
      )}
    </div>
  );
}
