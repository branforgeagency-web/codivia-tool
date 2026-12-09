import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { SectionBoundary } from '../../../components/ui/SectionBoundary.jsx';
import { PdfViewer, fmtBytes, fmtDate } from '../../../components/guidelines/PdfViewer.jsx';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { del, get, patch, post } from '../../../services/apiHelper.js';
import {
  ADMIN_GUIDELINE_FILE,
  ADMIN_GUIDELINE_FILES_BULK_DELETE,
  ADMIN_GUIDELINE_FOLDER,
  ADMIN_GUIDELINE_FOLDERS,
  ADMIN_GUIDELINE_META,
} from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { useUploadQueue } from './useUploadQueue.js';
import '../../../components/guidelines/guidelineLibrary.css';

// ---- Admin: Guideline Library (route /admin/guideline-library) ----
// Folders of reference PDFs per code set, shown to students on the Coding Guidelines page.
// Code sets, limits and wording come from GET /admin/guideline-library/meta.

const fill = (text, values) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
const STATUS_LABEL = { queued: 'Waiting', uploading: 'Uploading', processing: 'Saving', done: 'Uploaded', error: 'Failed', cancelled: 'Cancelled' };

function FolderNameForm({ initial = '', max, placeholder, submitLabel, onSubmit, onCancel }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  const [run, busy] = useSingleFlight();
  const submit = (ev) => {
    ev.preventDefault();
    const value = name.trim();
    if (!value) return setError('Enter a folder name.');
    if (value === initial) return onCancel();
    return run(async () => {
      try {
        await onSubmit(value);
      } catch (e) {
        setError(errorText(e, 'Could not save the folder.'));
      }
    });
  };
  return (
    <form className="gl-name-form" onSubmit={submit}>
      <input
        autoFocus
        value={name}
        maxLength={max}
        placeholder={placeholder}
        aria-label="Folder name"
        onChange={(ev) => {
          setName(ev.target.value);
          setError('');
        }}
        onKeyDown={(ev) => ev.key === 'Escape' && onCancel()}
      />
      <button type="submit" className="gl-btn primary sm" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </button>
      <button type="button" className="gl-btn ghost sm" onClick={onCancel} disabled={busy}>
        Cancel
      </button>
      {error && <div className="gl-field-err">{error}</div>}
    </form>
  );
}

function UploadList({ items, onCancel, onRetry, canRetry, onClear }) {
  if (!items.length) return null;
  const done = items.filter((it) => it.status === 'done').length;
  const failed = items.filter((it) => it.status === 'error').length;
  const active = items.some((it) => ['queued', 'uploading', 'processing'].includes(it.status));
  const retryable = items.filter(canRetry).length;
  return (
    <div className="gl-queue">
      <div className="gl-queue-head">
        <b>Uploads</b>
        <span>
          {done} of {items.length} uploaded{failed ? ` · ${failed} failed` : ''}
        </span>
        {retryable > 0 && (
          <button type="button" className="gl-link" onClick={() => onRetry()}>
            <i className="bi bi-arrow-clockwise" aria-hidden="true" /> Retry failed ({retryable})
          </button>
        )}
        {!active && (
          <button type="button" className="gl-link" onClick={onClear}>
            Clear list
          </button>
        )}
      </div>
      <ul>
        {items.map((it) => (
          <li key={it.id} className={'gl-q ' + it.status}>
            <span className="gl-pdf-ico">
              <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
            </span>
            <div className="gl-q-main">
              <div className="gl-q-top">
                <span className="gl-q-name" title={it.name}>
                  {it.name}
                </span>
                <span className="gl-q-size">{fmtBytes(it.size)}</span>
              </div>
              {['uploading', 'processing', 'queued'].includes(it.status) ? (
                <div className="gl-bar" role="progressbar" aria-valuenow={it.pct} aria-valuemin={0} aria-valuemax={100} aria-label={it.name}>
                  <span style={{ width: (it.status === 'processing' ? 100 : it.pct) + '%' }} />
                </div>
              ) : (
                it.error && <div className="gl-q-err">{it.error}</div>
              )}
            </div>
            <span className="gl-q-state">
              {it.status === 'uploading' ? it.pct + '%' : STATUS_LABEL[it.status]}
              {it.status === 'done' && <i className="bi bi-check-circle-fill" aria-hidden="true" />}
              {it.status === 'error' && <i className="bi bi-exclamation-circle-fill" aria-hidden="true" />}
            </span>
            {canRetry(it) && (
              <button type="button" className="gl-icon-btn" onClick={() => onRetry(it.id)} aria-label={'Retry ' + it.name} title="Retry">
                <i className="bi bi-arrow-clockwise" aria-hidden="true" />
              </button>
            )}
            {(it.status === 'queued' || it.status === 'uploading') && (
              <button type="button" className="gl-icon-btn" onClick={() => onCancel(it.id)} aria-label={'Cancel ' + it.name} title="Cancel">
                <i className="bi bi-x-lg" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function GuidelineLibraryPage() {
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [set, setSet] = useState('');
  const [folders, setFolders] = useState(null); // folders of the selected set
  const [listError, setListError] = useState('');
  const [folderId, setFolderId] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [modal, setModal] = useState(null); // { type: 'deleteFolder' | 'removeFile' | 'view', file? }
  const [dragOver, setDragOver] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set()); // file ids ticked for bulk delete
  const [metaAttempt, setMetaAttempt] = useState(0);
  const [listAttempt, setListAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false); // reloading the folders of the set already shown
  const [notice, setNotice] = useState(''); // page message, e.g. something was changed by another admin
  const fileInput = useRef(null);
  const loadedSet = useRef('');

  useEffect(() => {
    const ctrl = new AbortController();
    setMetaError('');
    get(ADMIN_GUIDELINE_META, { signal: ctrl.signal })
      .then((m) => {
        if (!m || !Array.isArray(m.sets) || !m.limits || !m.text) throw new Error('The guideline library settings are incomplete.');
        setMeta(m);
        setSet((s) => (m.sets.some((x) => x.id === s) ? s : (m.sets[0] && m.sets[0].id) || ''));
      })
      .catch((e) => e.name !== 'AbortError' && setMetaError(errorText(e, 'Could not load the guideline library.')));
    return () => ctrl.abort();
  }, [metaAttempt]);

  // Folders of the set. Another set: the list is replaced by a skeleton. Same set (refresh): the list
  // stays on screen with a small spinner, so a failed refresh never empties the page.
  useEffect(() => {
    if (!set) return undefined;
    const ctrl = new AbortController();
    const sameSet = loadedSet.current === set;
    if (sameSet) setRefreshing(true);
    else setFolders(null);
    setListError('');
    get(ADMIN_GUIDELINE_FOLDERS, { params: { set }, signal: ctrl.signal })
      .then((rows) => {
        const list = Array.isArray(rows) ? rows.filter((f) => f && f.id && Array.isArray(f.files)) : [];
        loadedSet.current = set;
        setFolders(list);
        setFolderId((id) => (list.some((f) => f.id === id) ? id : (list[0] && list[0].id) || ''));
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        const msg = errorText(e, 'Could not load the folders.');
        if (sameSet) setNotice(msg + ' The list below may be out of date.');
        else setListError(msg);
      })
      .finally(() => !ctrl.signal.aborted && setRefreshing(false));
    return () => ctrl.abort();
  }, [set, listAttempt]);
  const reload = useCallback(() => setListAttempt((n) => n + 1), []);

  // 404 on a change = the folder or file was already removed (another admin, another tab):
  // refresh the list and say so instead of showing a raw error.
  const stale = useCallback(
    (e) => {
      if (!e || e.status !== 404) return false;
      setNotice((e.message || 'That item no longer exists') + '. The list has been refreshed.');
      reload();
      return true;
    },
    [reload]
  );
  const guard = (fn) => async () => {
    try {
      return await fn();
    } catch (e) {
      if (stale(e)) return undefined;
      throw e;
    }
  };

  // A folder changed on the server (upload result, rename): replace it in the list.
  const putFolder = useCallback((folder) => {
    if (!folder || !folder.id) return;
    setFolders((rows) => (rows ? rows.map((f) => (f.id === folder.id ? folder : f)) : rows));
  }, []);
  const queue = useUploadQueue(meta, putFolder, stale);

  // Warn before closing the tab while files are uploading.
  useEffect(() => {
    if (!queue.busy) return undefined;
    const warn = (ev) => {
      ev.preventDefault();
      ev.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [queue.busy]);

  // A new folder or code set starts with nothing ticked.
  useEffect(() => setSelected(new Set()), [folderId, set]);

  const current = useMemo(() => (folders || []).find((f) => f.id === folderId) || null, [folders, folderId]);
  const setInfo = meta && meta.sets.find((s) => s.id === set);
  const L = meta && meta.limits;
  const T = (meta && meta.text) || {};
  const folderItems = queue.items.filter((it) => it.folderId === folderId);
  const shownFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = current ? current.files : [];
    return q ? list.filter((f) => f.name.toLowerCase().includes(q)) : list;
  }, [current, search]);

  // Bulk delete: ticked files of the open folder (ids no longer in the folder drop out).
  const picked = useMemo(() => (current ? current.files.filter((f) => selected.has(f.id)) : []), [current, selected]);
  const allShownPicked = shownFiles.length > 0 && shownFiles.every((f) => selected.has(f.id));
  const togglePick = (id) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const togglePickAll = (on) =>
    setSelected((s) => {
      const next = new Set(s);
      shownFiles.forEach((f) => (on ? next.add(f.id) : next.delete(f.id)));
      return next;
    });

  const addFiles = (list) => {
    if (!current || !list || !list.length) return;
    queue.add(current.id, current.fileCount, list);
  };

  const createFolder = async (name) => {
    const folder = await post(ADMIN_GUIDELINE_FOLDERS, { set, name });
    setFolders((rows) => [...(rows || []), folder].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
    setFolderId(folder.id);
    setCreating(false);
  };

  const renameFolder = async (name) => {
    let folder;
    try {
      folder = await patch(ADMIN_GUIDELINE_FOLDER(current.id), { name });
    } catch (e) {
      if (!stale(e)) throw e;
      setRenaming(false);
      return;
    }
    setFolders((rows) => rows.map((f) => (f.id === folder.id ? folder : f)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
    setRenaming(false);
  };

  if (metaError) {
    return (
      <div className="page gl">
        <ErrorState title="Couldn’t load the guideline library" message={metaError} onRetry={() => setMetaAttempt((n) => n + 1)} />
      </div>
    );
  }
  if (!meta) return <PageLoader label="Loading guideline library" />;
  if (!meta.sets.length) {
    return (
      <div className="page gl">
        <ErrorState
          icon="📚"
          title="No code sets yet"
          message="The coding guideline code sets (ICD-10-CM, CPT, HCPCS, ICD-10-PCS) are not set up in the database. Run the guideline seed, then reload."
          onRetry={() => setMetaAttempt((n) => n + 1)}
          retryLabel="Reload"
        />
      </div>
    );
  }

  const totalFiles = (folders || []).reduce((n, f) => n + f.fileCount, 0);

  return (
    <div className="page gl" style={{ '--gc': (setInfo && setInfo.color) || '#f26722' }}>
      <header className="gl-head">
        <span className="gl-head-ico">
          <i className="bi bi-folder2-open" aria-hidden="true" />
        </span>
        <div>
          <h1>{T.adminTitle}</h1>
          <p>{T.adminIntro}</p>
        </div>
        <button type="button" className="gl-btn ghost sm gl-head-refresh" onClick={reload} disabled={refreshing || !folders} title="Reload folders">
          {refreshing ? <span className="gl-spin sm" aria-hidden="true" /> : <i className="bi bi-arrow-clockwise" aria-hidden="true" />}
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {notice && (
        <div className="gl-alert warn" role="status">
          <i className="bi bi-info-circle" aria-hidden="true" />
          <span>{notice}</span>
          <button type="button" className="gl-icon-btn" onClick={() => setNotice('')} aria-label="Dismiss">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* code set tabs */}
      <div className="gl-sets" role="tablist" aria-label="Code set">
        {meta.sets.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === set}
            className={'gl-set' + (s.id === set ? ' on' : '')}
            style={{ '--sc': s.color }}
            onClick={() => {
              setSet(s.id);
              setCreating(false);
              setRenaming(false);
              setSearch('');
            }}
          >
            <b>{s.label}</b>
            <small>{s.sub}</small>
          </button>
        ))}
      </div>

      {listError ? (
        <ErrorState variant="inline" title={'Couldn’t load the ' + ((setInfo && setInfo.label) || '') + ' folders'} message={listError} onRetry={reload} />
      ) : !folders ? (
        <div className="gl-layout" aria-busy="true">
          <aside className="gl-folders">
            <div className="gl-folders-head">
              <b>Folders</b>
            </div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="gl-skel-row">
                <span className="gl-skel box sm" />
                <span className="gl-skel" style={{ width: 110 + ((i * 37) % 70) }} />
              </div>
            ))}
          </aside>
          <section className="gl-detail">
            <PageLoader variant="inline" label="Loading folders" />
          </section>
        </div>
      ) : (
        <div className={'gl-layout' + (refreshing ? ' refreshing' : '')}>
          {/* folders */}
          <SectionBoundary resetKey={set + listAttempt} label="The folder list" message="Something went wrong while showing the folders. Try again, or reload the page.">
          <aside className="gl-folders">
            <div className="gl-folders-head">
              <div>
                <b>Folders</b>
                <span>
                  {folders.length} folders · {totalFiles} PDFs
                </span>
              </div>
              {!creating && folders.length < L.foldersPerSet && (
                <button type="button" className="gl-btn primary sm" onClick={() => setCreating(true)}>
                  <i className="bi bi-folder-plus" aria-hidden="true" /> New folder
                </button>
              )}
            </div>
            {creating && (
              <FolderNameForm max={L.folderName} placeholder="e.g. Modifiers 2026" submitLabel="Create" onSubmit={createFolder} onCancel={() => setCreating(false)} />
            )}
            {folders.length === 0 && !creating ? (
              <div className="gl-empty sm">
                <i className="bi bi-folder2" aria-hidden="true" />
                <p>{T.noFolders}</p>
              </div>
            ) : (
              <ul className="gl-folder-list">
                {folders.map((f) => {
                  const uploading = queue.items.some((it) => it.folderId === f.id && ['queued', 'uploading', 'processing'].includes(it.status));
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        className={'gl-folder' + (f.id === folderId ? ' on' : '')}
                        onClick={() => {
                          setFolderId(f.id);
                          setRenaming(false);
                          setSearch('');
                        }}
                      >
                        <i className={'bi ' + (f.id === folderId ? 'bi-folder2-open' : 'bi-folder-fill')} aria-hidden="true" />
                        <span className="gl-folder-name">{f.name}</span>
                        {uploading ? <span className="gl-spin sm" aria-label="Uploading" /> : <span className="gl-count">{f.fileCount}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
          </SectionBoundary>

          {/* selected folder */}
          <SectionBoundary resetKey={folderId + listAttempt} label="This folder" message="Something went wrong while showing this folder. Try again, or pick another folder.">
          <section className="gl-detail">
            {!current ? (
              <div className="gl-empty">
                <i className="bi bi-folder-plus" aria-hidden="true" />
                <b>Create a folder to start</b>
                <p>{T.noFolders}</p>
              </div>
            ) : (
              <>
                <div className="gl-detail-head">
                  {renaming ? (
                    <FolderNameForm initial={current.name} max={L.folderName} submitLabel="Save" onSubmit={renameFolder} onCancel={() => setRenaming(false)} />
                  ) : (
                    <>
                      <div className="gl-detail-title">
                        <i className="bi bi-folder2-open" aria-hidden="true" />
                        <div>
                          <h2>{current.name}</h2>
                          <span>
                            {setInfo && setInfo.label} · {current.fileCount} of {L.filesPerFolder} files · {fmtBytes(current.totalBytes)}
                          </span>
                        </div>
                      </div>
                      <div className="gl-detail-acts">
                        <button type="button" className="gl-btn ghost sm" onClick={() => setRenaming(true)}>
                          <i className="bi bi-pencil" aria-hidden="true" /> Rename
                        </button>
                        <button type="button" className="gl-btn danger sm" onClick={() => setModal({ type: 'deleteFolder' })}>
                          <i className="bi bi-trash" aria-hidden="true" /> Delete folder
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* drop zone */}
                <div
                  className={'gl-drop' + (dragOver ? ' over' : '')}
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInput.current && fileInput.current.click()}
                  onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && fileInput.current && fileInput.current.click()}
                  onDragOver={(ev) => {
                    ev.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    setDragOver(false);
                    addFiles(ev.dataTransfer.files);
                  }}
                >
                  <i className="bi bi-cloud-arrow-up" aria-hidden="true" />
                  <b>{T.dropHint}</b>
                  <span>
                    {meta.fileTypes.join(', ').replace(/\./g, '').toUpperCase()} · up to {Math.round(L.fileBytes / 1048576)} MB each · select many at once
                  </span>
                  <input
                    ref={fileInput}
                    type="file"
                    multiple
                    accept={meta.fileTypes.join(',')}
                    hidden
                    onChange={(ev) => {
                      addFiles(ev.target.files);
                      ev.target.value = '';
                    }}
                  />
                </div>

                <UploadList items={folderItems} onCancel={queue.cancel} onRetry={queue.retry} canRetry={queue.canRetry} onClear={queue.clearFinished} />

                {/* files */}
                <div className="gl-files">
                  <div className={'gl-files-head' + (picked.length ? ' picking' : '')}>
                    {shownFiles.length > 0 && (
                      <input
                        type="checkbox"
                        className="gl-check"
                        checked={allShownPicked}
                        ref={(el) => el && (el.indeterminate = picked.length > 0 && !allShownPicked)}
                        onChange={() => togglePickAll(!allShownPicked)}
                        aria-label="Select all files"
                      />
                    )}
                    {picked.length ? (
                      <div className="gl-bulk">
                        <b>{picked.length} selected</b>
                        <button type="button" className="gl-link" onClick={() => setSelected(new Set())}>
                          Clear
                        </button>
                        <button type="button" className="gl-btn danger sm" onClick={() => setModal({ type: 'removeFiles' })}>
                          <i className="bi bi-trash" aria-hidden="true" /> Delete selected ({picked.length})
                        </button>
                      </div>
                    ) : (
                      <b className="gl-files-title">Files in this folder</b>
                    )}
                    {current.files.length > 5 && (
                      <label className="gl-search">
                        <i className="bi bi-search" aria-hidden="true" />
                        <input value={search} placeholder="Search files" onChange={(ev) => setSearch(ev.target.value)} aria-label="Search files" />
                      </label>
                    )}
                  </div>
                  {current.files.length === 0 ? (
                    <div className="gl-empty sm">
                      <i className="bi bi-file-earmark-pdf" aria-hidden="true" />
                      <p>{T.emptyFolder}</p>
                    </div>
                  ) : (
                    <ul className="gl-file-list">
                      {shownFiles.map((file) => (
                        <li key={file.id} className={'gl-file' + (selected.has(file.id) ? ' picked' : '')}>
                          <input
                            type="checkbox"
                            className="gl-check"
                            checked={selected.has(file.id)}
                            onChange={() => togglePick(file.id)}
                            aria-label={'Select ' + file.name}
                          />
                          <span className="gl-pdf-ico">
                            <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
                          </span>
                          <button type="button" className="gl-file-name" onClick={() => setModal({ type: 'view', file })} title={file.name}>
                            {file.name}
                          </button>
                          <span className="gl-file-meta">
                            {fmtBytes(file.size)} · {fmtDate(file.uploadedAt)}
                          </span>
                          <div className="gl-file-acts">
                            <button type="button" className="gl-icon-btn" onClick={() => setModal({ type: 'view', file })} title="View" aria-label={'View ' + file.name}>
                              <i className="bi bi-eye" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="gl-icon-btn danger"
                              onClick={() => setModal({ type: 'removeFile', file })}
                              title="Remove"
                              aria-label={'Remove ' + file.name}
                            >
                              <i className="bi bi-trash" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                      {shownFiles.length === 0 && <li className="gl-none">No file matches “{search}”.</li>}
                    </ul>
                  )}
                </div>
              </>
            )}
          </section>
          </SectionBoundary>
        </div>
      )}

      <SectionBoundary
        resetKey={modal ? modal.type + (modal.file ? modal.file.id : '') : ''}
        label="This dialog"
        message="Something went wrong while showing this dialog. Close it and try again."
        actions={[{ label: 'Close', onClick: () => setModal(null) }]}
        frame={(note) => <div className="md-overlay">{note}</div>}
      >
      {modal && modal.type === 'view' && current && (
        <PdfViewer folderId={current.id} file={modal.file} subtitle={current.name + ' · ' + fmtBytes(modal.file.size)} onClose={() => setModal(null)} />
      )}
      {modal && modal.type === 'deleteFolder' && current && (
        <ConfirmDialog
          title="Delete folder"
          subtitle={current.name}
          tone="danger"
          warning={fill(T.deleteFolder, { count: current.fileCount })}
          confirmLabel="Delete folder"
          busyLabel="Deleting…"
          typeToConfirm={current.fileCount ? current.name : undefined}
          onConfirm={guard(() => del(ADMIN_GUIDELINE_FOLDER(current.id)))}
          onDone={() => {
            const rest = folders.filter((f) => f.id !== current.id);
            setFolders(rest);
            setFolderId((rest[0] && rest[0].id) || '');
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal && modal.type === 'removeFiles' && current && picked.length > 0 && (
        <ConfirmDialog
          title="Delete selected PDFs"
          subtitle={current.name}
          tone="danger"
          warning={fill(T.removeFiles, { count: picked.length })}
          confirmLabel={'Delete ' + picked.length + ' PDF' + (picked.length === 1 ? '' : 's')}
          busyLabel="Deleting…"
          onConfirm={guard(async () => {
            const out = await post(ADMIN_GUIDELINE_FILES_BULK_DELETE(current.id), { fileIds: picked.map((f) => f.id) });
            putFolder(out && out.folder);
            setSelected(new Set());
          })}
          onClose={() => setModal(null)}
        >
          <ul className="gl-bulk-list">
            {picked.slice(0, 8).map((f) => (
              <li key={f.id}>
                <i className="bi bi-file-earmark-pdf" aria-hidden="true" /> {f.name}
              </li>
            ))}
            {picked.length > 8 && <li className="more">+ {picked.length - 8} more</li>}
          </ul>
        </ConfirmDialog>
      )}
      {modal && modal.type === 'removeFile' && current && (
        <ConfirmDialog
          title="Remove PDF"
          subtitle={modal.file.name}
          tone="danger"
          warning={T.removeFile}
          confirmLabel="Remove"
          busyLabel="Removing…"
          onConfirm={guard(() => del(ADMIN_GUIDELINE_FILE(current.id, modal.file.id)))}
          onDone={() => {
            const gone = modal.file;
            putFolder({
              ...current,
              files: current.files.filter((f) => f.id !== gone.id),
              fileCount: current.fileCount - 1,
              totalBytes: current.totalBytes - gone.size,
            });
          }}
          onClose={() => setModal(null)}
        />
      )}
      </SectionBoundary>
    </div>
  );
}
