import { useCallback, useEffect, useState } from 'react';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Modal } from '../ui/Modal.jsx';
import { PageLoader } from '../ui/PageLoader.jsx';
import { get } from '../../services/apiHelper.js';
import { GUIDELINE_FILE } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

// Shared by the student Reference PDFs and the admin Guideline Library.
// Files stream through the API (signed-in users only), so they are fetched as blobs.

export const fmtBytes = (n) => {
  if (!n && n !== 0) return '';
  if (n < 1024) return n + ' B';
  if (n < 1048576) return Math.round(n / 1024) + ' KB';
  return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB';
};

export const fmtDate = (d) => {
  const t = d ? new Date(d) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '';
};

const isAbort = (e) => e && e.name === 'AbortError';

const fetchPdf = (folderId, file, download, signal) =>
  get(GUIDELINE_FILE(folderId, file.id), { params: download ? { download: true } : undefined, responseType: 'blob', signal });

// Saves the PDF under its own name. Throws an Error with a readable message.
export async function downloadPdf(folderId, file, signal) {
  let blob;
  try {
    blob = await fetchPdf(folderId, file, true, signal);
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new Error(errorText(e, 'Could not download ' + file.name + '.'));
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// In-page viewer (the browser's PDF reader) with Download and Open in new tab.
// Closing it cancels a load still in progress.
export function PdfViewer({ folderId, file, subtitle, onClose }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    let made = '';
    setUrl('');
    setError('');
    fetchPdf(folderId, file, false, ctrl.signal)
      .then((blob) => {
        if (!blob || !blob.size) throw new Error('This PDF is empty or no longer stored.');
        made = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (ctrl.signal.aborted) URL.revokeObjectURL(made);
        else setUrl(made);
      })
      .catch((e) => !isAbort(e) && !ctrl.signal.aborted && setError(errorText(e, 'Could not open this PDF.')));
    return () => {
      ctrl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [folderId, file, attempt]);

  const save = useCallback(async () => {
    setSaving(true);
    setSaveError('');
    try {
      await downloadPdf(folderId, file);
    } catch (e) {
      if (!isAbort(e)) setSaveError(e.message);
    } finally {
      setSaving(false);
    }
  }, [folderId, file]);

  return (
    <Modal
      size="xl"
      title={file.name}
      subtitle={subtitle || fmtBytes(file.size)}
      icon={
        <span className="gl-pdf-ico lg">
          <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
        </span>
      }
      onClose={onClose}
      footer={
        <>
          {saveError ? (
            <span className="gl-foot-err" role="alert">
              <i className="bi bi-exclamation-circle" aria-hidden="true" /> {saveError}
            </span>
          ) : (
            url && <span className="gl-foot-hint">PDF not showing? Use Open in new tab or Download.</span>
          )}
          {url && (
            <a className="gl-btn ghost" href={url} target="_blank" rel="noreferrer">
              <i className="bi bi-box-arrow-up-right" aria-hidden="true" /> Open in new tab
            </a>
          )}
          <button type="button" className="gl-btn primary" onClick={save} disabled={saving}>
            {saving ? <span className="gl-spin sm light" aria-hidden="true" /> : <i className="bi bi-download" aria-hidden="true" />}
            {saving ? 'Downloading…' : 'Download'}
          </button>
        </>
      }
    >
      <div className="gl-viewer">
        {error ? (
          <ErrorState variant="inline" title="Couldn’t open this PDF" message={error} onRetry={() => setAttempt((n) => n + 1)} />
        ) : url ? (
          <iframe title={file.name} src={url} />
        ) : (
          <div className="gl-viewer-load">
            <PageLoader variant="inline" label={'Loading PDF' + (file.size ? ' (' + fmtBytes(file.size) + ')' : '')} />
          </div>
        )}
      </div>
    </Modal>
  );
}
