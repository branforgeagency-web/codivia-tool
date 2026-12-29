import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { fmtBytes, fmtDate } from '../../components/guidelines/PdfViewer.jsx';
import { del, get, upload } from '../../services/apiHelper.js';
import { MY_CERTIFICATE, MY_CERTIFICATE_FILE, MY_CERTIFICATES } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

const isImage = (certificate) => certificate.mimeType.startsWith('image/');

// The file is private: it is fetched with the sign-in and shown from memory.
function CertificateViewer({ certificate, onClose }) {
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

// route: /my-certificates — the student's own AAPC and educational certificates.
export default function MyCertificatesPage() {
  const [data, setData] = useState(null); // { results, limits }
  const [loadError, setLoadError] = useState('');
  const [progress, setProgress] = useState(null); // 0-100 while uploading
  const [message, setMessage] = useState(null); // { ok, text }
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const fileRef = useRef(null);

  const load = useCallback(async (signal) => {
    setLoadError('');
    try {
      const next = await get(MY_CERTIFICATES, { signal });
      if (!signal?.aborted) setData(next);
    } catch (e) {
      if (!signal?.aborted) setLoadError(errorText(e, 'Could not load your certificates.'));
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const limits = data?.limits;
  const isFull = Boolean(data && data.results.length >= limits.files);
  const uploading = progress !== null;

  const problemWith = (file) => {
    const name = file.name.toLowerCase();
    if (!limits.extensions.some((ext) => name.endsWith(ext))) return 'Please choose a PDF, JPG, PNG or WEBP file.';
    if (!file.size) return 'This file is empty. Choose another file.';
    if (file.size > limits.maxBytes) return 'This file is too large. The maximum size is ' + fmtBytes(limits.maxBytes) + '.';
    return '';
  };

  const onPick = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = ''; // the same file can be picked again
    if (!file || uploading) return;
    const problem = problemWith(file);
    if (problem) {
      setMessage({ ok: false, text: problem });
      return;
    }
    setMessage(null);
    setProgress(0);
    try {
      const form = new FormData();
      form.append('file', file);
      const added = await upload(MY_CERTIFICATES, form, {
        onProgress: (loaded, total) => setProgress(Math.round((loaded / total) * 100)),
      });
      setData((current) => ({ ...current, results: [added, ...current.results] }));
      setMessage({ ok: true, text: added.name + ' was uploaded.' });
    } catch (e) {
      // 503: file storage did not accept it; the server's message says so.
      setMessage({ ok: false, text: e.status === 503 ? e.message : errorText(e, 'Upload failed. Please try again.') });
    }
    setProgress(null);
  };

  const remove = async () => {
    await del(MY_CERTIFICATE(deleting.id));
    setData((current) => ({ ...current, results: current.results.filter((item) => item.id !== deleting.id) }));
    setMessage(null);
  };

  return (
    <div>
      <div className="page-head">
        <h1>My Certificates</h1>
        <p>Upload your AAPC certification and any educational certificates. Only you can see these.</p>
      </div>

      {loadError ? (
        <ErrorState title="Couldn’t load your certificates" message={loadError} onRetry={() => load()} />
      ) : !data ? (
        <PageLoader label="Loading certificates" />
      ) : (
        <>
          <div className="card">
            <div style={{ padding: 22, textAlign: 'center', border: '2px dashed var(--line)', borderRadius: 12, margin: 6 }}>
              <div style={{ fontSize: 30, marginBottom: 8 }} aria-hidden="true">
                📎
              </div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Upload a certificate</div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 14 }}>
                {'PDF, JPG, PNG or WEBP · up to ' + Math.round(limits.maxBytes / 1048576) + ' MB'}
              </div>
              <input ref={fileRef} type="file" accept={limits.extensions.join(',')} style={{ display: 'none' }} onChange={onPick} />
              <button type="button" className="btn btn-teal" disabled={uploading || isFull} onClick={() => fileRef.current?.click()}>
                {!uploading ? '+ Choose file' : progress < 100 ? 'Uploading ' + progress + '%' : 'Saving…'}
              </button>
              {isFull && (
                <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 10 }}>
                  {'You have reached the limit of ' + limits.files + ' files. Delete one to add another.'}
                </div>
              )}
              <div role="status" style={{ fontSize: 13, marginTop: message ? 12 : 0, color: message?.ok ? 'var(--green, #15803d)' : 'var(--tone-d33)' }}>
                {message?.text}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <div className="card-h">
              <h3>Uploaded certificates</h3>
            </div>
            {data.results.length === 0 ? (
              <div style={{ padding: 20, color: 'var(--muted)', fontSize: 13 }}>No certificates uploaded yet.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Size</th>
                      <th>Uploaded</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.results.map((item) => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{item.name}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{fmtBytes(item.size)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(item.createdAt)}</td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button type="button" className="btn btn-ghost" onClick={() => setViewing(item)} style={{ fontSize: 12, marginRight: 8 }}>
                            View
                          </button>
                          <button type="button" className="btn btn-ghost" onClick={() => setDeleting(item)} style={{ fontSize: 12 }}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {viewing && <CertificateViewer certificate={viewing} onClose={() => setViewing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete certificate"
          subtitle={deleting.name}
          warning="This file will be removed for good. You can upload it again later."
          confirmLabel="Delete"
          busyLabel="Deleting…"
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
