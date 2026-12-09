import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState } from '../ui/ErrorState.jsx';
import { SectionBoundary } from '../ui/SectionBoundary.jsx';
import { get } from '../../services/apiHelper.js';
import { GUIDELINE_LIBRARY_SET } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { PdfViewer, downloadPdf, fmtBytes, fmtDate } from './PdfViewer.jsx';
import './guidelineLibrary.css';

// Placeholder rows while the folders load.
export function FolderSkeleton({ rows = 3 }) {
  return (
    <div className="gl-ref-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="gl-skel-card">
          <span className="gl-skel box" />
          <span className="gl-skel-lines">
            <span className="gl-skel" style={{ width: 160 + ((i * 47) % 90) }} />
            <span className="gl-skel sm" style={{ width: 90 }} />
          </span>
        </div>
      ))}
    </div>
  );
}

// Coding Guidelines › Reference PDFs: the folders the admin shared for one code set (GET /guidelines/library/:set).
// text = { intro, empty } from GET /guidelines/library.
export function ReferenceLibrary({ set, setLabel, text = {} }) {
  const [folders, setFolders] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState({});
  const [q, setQ] = useState('');
  const [viewing, setViewing] = useState(null); // { folder, file }
  const [saving, setSaving] = useState({}); // fileId -> true while downloading
  const [saveError, setSaveError] = useState('');
  const live = useRef(true);
  useEffect(() => () => (live.current = false), []);

  useEffect(() => {
    const ctrl = new AbortController();
    setFolders(null);
    setError('');
    setQ('');
    get(GUIDELINE_LIBRARY_SET(set), { signal: ctrl.signal })
      .then((rows) => {
        const list = Array.isArray(rows) ? rows.filter((f) => f && f.id && Array.isArray(f.files)) : [];
        setFolders(list);
        setOpen(list[0] ? { [list[0].id]: true } : {}); // the first folder starts open
      })
      .catch((e) => e.name !== 'AbortError' && setError(errorText(e, 'Could not load the study material PDFs.')));
    return () => ctrl.abort();
  }, [set, attempt]);

  const ql = q.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!folders) return [];
    if (!ql) return folders;
    return folders
      .map((f) => (f.name.toLowerCase().includes(ql) ? f : { ...f, files: f.files.filter((x) => x.name.toLowerCase().includes(ql)) }))
      .filter((f) => f.files.length);
  }, [folders, ql]);

  const download = async (folder, file) => {
    if (saving[file.id]) return;
    setSaving((s) => ({ ...s, [file.id]: true }));
    setSaveError('');
    try {
      await downloadPdf(folder.id, file);
    } catch (e) {
      if (live.current && e.name !== 'AbortError') setSaveError(e.message);
    } finally {
      if (live.current) setSaving(({ [file.id]: _, ...rest }) => rest);
    }
  };

  if (error) {
    return (
      <ErrorState
        variant="inline"
        title="Couldn’t load the study material PDFs"
        message={error}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }
  if (!folders) return <FolderSkeleton />;

  const fileTotal = folders.reduce((n, f) => n + (f.fileCount || f.files.length), 0);

  return (
    <div className="gl-ref">
      <div className="gl-ref-bar">
        {text.intro && <p>{text.intro}</p>}
        {fileTotal > 0 && (
          <label className="gl-search">
            <i className="bi bi-search" aria-hidden="true" />
            <input value={q} placeholder={'Search ' + setLabel + ' PDFs'} onChange={(ev) => setQ(ev.target.value)} aria-label="Search PDFs" />
            {q && (
              <button type="button" className="gl-icon-btn" onClick={() => setQ('')} aria-label="Clear search">
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            )}
          </label>
        )}
      </div>
      {saveError && (
        <div className="gl-alert err" role="alert">
          <i className="bi bi-exclamation-circle" aria-hidden="true" />
          <span>{saveError}</span>
          <button type="button" className="gl-icon-btn" onClick={() => setSaveError('')} aria-label="Dismiss">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
      )}

      {folders.length === 0 ? (
        <div className="gl-empty">
          <i className="bi bi-folder2" aria-hidden="true" />
          <b>Nothing here yet</b>
          <p>{text.empty || 'No study material PDFs have been shared for this code set yet.'}</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="gl-empty">
          <i className="bi bi-search" aria-hidden="true" />
          <b>No matches</b>
          <p>No folder or PDF matches “{q}”.</p>
          <button type="button" className="gl-btn ghost sm" onClick={() => setQ('')}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="gl-ref-list">
          {shown.map((folder) => {
            const isOpen = ql ? true : !!open[folder.id];
            return (
              <article key={folder.id} className={'gl-ref-folder' + (isOpen ? ' open' : '')}>
                <button
                  type="button"
                  className="gl-ref-head"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [folder.id]: !o[folder.id] }))}
                >
                  <span className="gl-ref-ico">
                    <i className={'bi ' + (isOpen ? 'bi-folder2-open' : 'bi-folder-fill')} aria-hidden="true" />
                  </span>
                  <span className="gl-ref-title">
                    <b>{folder.name}</b>
                    <small>
                      {folder.fileCount} {folder.fileCount === 1 ? 'PDF' : 'PDFs'} · {fmtBytes(folder.totalBytes)}
                    </small>
                  </span>
                  <i className="bi bi-chevron-down gl-chev" aria-hidden="true" />
                </button>
                {isOpen && (
                  <ul className="gl-file-list">
                    {folder.files.map((file) => (
                      <li key={file.id} className="gl-file">
                        <span className="gl-pdf-ico">
                          <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
                        </span>
                        <button type="button" className="gl-file-name" onClick={() => setViewing({ folder, file })} title={file.name}>
                          {file.name}
                        </button>
                        <span className="gl-file-meta">
                          {fmtBytes(file.size)}
                          {fmtDate(file.uploadedAt) && ' · ' + fmtDate(file.uploadedAt)}
                        </span>
                        <div className="gl-file-acts">
                          <button type="button" className="gl-btn ghost sm" onClick={() => setViewing({ folder, file })}>
                            <i className="bi bi-eye" aria-hidden="true" /> View
                          </button>
                          <button type="button" className="gl-btn primary sm" onClick={() => download(folder, file)} disabled={!!saving[file.id]}>
                            {saving[file.id] ? <span className="gl-spin sm light" aria-hidden="true" /> : <i className="bi bi-download" aria-hidden="true" />}
                            {saving[file.id] ? 'Downloading…' : 'Download'}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}

      {viewing && (
        <SectionBoundary
          resetKey={viewing.file.id}
          label="The PDF viewer"
          message="Something went wrong while showing this PDF. Try again, or download it instead."
          actions={[{ label: 'Close', onClick: () => setViewing(null) }]}
          frame={(note) => <div className="md-overlay">{note}</div>}
        >
          <PdfViewer
            folderId={viewing.folder.id}
            file={viewing.file}
            subtitle={setLabel + ' › ' + viewing.folder.name + ' · ' + fmtBytes(viewing.file.size)}
            onClose={() => setViewing(null)}
          />
        </SectionBoundary>
      )}
    </div>
  );
}
