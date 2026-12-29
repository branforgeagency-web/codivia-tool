import { useEffect, useState } from 'react';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Modal } from '../ui/Modal.jsx';
import { PageLoader } from '../ui/PageLoader.jsx';
import { fmtBytes } from '../guidelines/PdfViewer.jsx';
import { get } from '../../services/apiHelper.js';
import { MY_CERTIFICATE_FILE } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

const isImage = (certificate) => certificate.mimeType.startsWith('image/');

// A certificate file the student uploaded (My Certificates, My Profile).
// The file is private: it is fetched with the sign-in and shown from memory.
export function CertificateViewer({ certificate, onClose }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    let made = '';
    setUrl('');
    setError('');
    get(MY_CERTIFICATE_FILE(certificate.id), { responseType: 'blob', signal: ctrl.signal })
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        made = URL.createObjectURL(new Blob([blob], { type: certificate.mimeType }));
        setUrl(made);
      })
      .catch((e) => !ctrl.signal.aborted && setError(errorText(e, 'Could not open this file.')));
    return () => {
      ctrl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [certificate, attempt]);

  return (
    <Modal
      size="xl"
      title={certificate.name}
      subtitle={fmtBytes(certificate.size)}
      onClose={onClose}
      footer={
        url && (
          <a className="btn btn-teal" style={{ textDecoration: 'none' }} href={url} download={certificate.name}>
            Download
          </a>
        )
      }
    >
      {error ? (
        <ErrorState variant="inline" title="Couldn’t open this file" message={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : !url ? (
        <PageLoader variant="inline" label="Opening certificate" />
      ) : isImage(certificate) ? (
        <img src={url} alt={certificate.name} style={{ display: 'block', maxWidth: '100%', margin: '0 auto' }} />
      ) : (
        <iframe title={certificate.name} src={url} style={{ width: '100%', height: '68vh', border: 0 }} />
      )}
    </Modal>
  );
}
