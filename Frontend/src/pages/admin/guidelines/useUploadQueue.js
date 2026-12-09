import { useCallback, useEffect, useRef, useState } from 'react';
import { upload } from '../../../services/apiHelper.js';
import { ADMIN_GUIDELINE_FILES } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// Upload queue for the Guideline Library. Files are checked here first (type, size, folder room),
// then sent in batches: one multipart request carries up to limits.filesPerUpload files and about
// limits.batchBytes bytes; the server stores them and answers with a result per file.
// Per-file progress comes from the request's byte count: the files go out in order, so the bytes
// sent so far say which file is on the wire and how much of it is done.
// item: { id, folderId, name, size, status: queued|uploading|processing|done|error|cancelled, pct, error }

let seq = 0;
const extOf = (name) => (/\.[^.]+$/.exec(name || '') || [''])[0].toLowerCase();
const fill = (text, values) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
const ACTIVE = ['queued', 'uploading', 'processing'];

// onFolder(folder): the server's updated folder after a batch. onStale(error): the folder is gone (404).
export function useUploadQueue(meta, onFolder, onStale) {
  const [items, setItems] = useState([]);
  const files = useRef(new Map()); // id -> File
  const itemsRef = useRef(items);
  const running = useRef(false);
  const abort = useRef(null);
  const onFolderRef = useRef(onFolder);
  const onStaleRef = useRef(onStale);
  onStaleRef.current = onStale;
  itemsRef.current = items;
  onFolderRef.current = onFolder;

  const patchItems = (ids, change) =>
    setItems((list) => {
      const next = list.map((it) => (ids.includes(it.id) ? { ...it, ...(typeof change === 'function' ? change(it) : change) } : it));
      itemsRef.current = next;
      return next;
    });

  const run = useCallback(async () => {
    if (running.current || !meta) return;
    running.current = true;
    const L = meta.limits;
    try {
      for (;;) {
        const queued = itemsRef.current.filter((it) => it.status === 'queued');
        if (!queued.length) break;
        // One batch: same folder, within the count and byte limits (always at least one file).
        const folderId = queued[0].folderId;
        const batch = [];
        let bytes = 0;
        for (const it of queued) {
          if (it.folderId !== folderId) continue;
          if (batch.length && (batch.length >= L.filesPerUpload || bytes + it.size > L.batchBytes)) break;
          batch.push(it);
          bytes += it.size;
        }
        const ids = batch.map((it) => it.id);
        const form = new FormData();
        batch.forEach((it) => form.append('files', files.current.get(it.id), it.name));
        // Byte range of each file inside the request body.
        let cum = 0;
        const ranges = batch.map((it) => {
          const r = [cum, cum + it.size];
          cum += it.size;
          return r;
        });
        patchItems(ids, { status: 'uploading', pct: 0 });
        const ctrl = new AbortController();
        let retryable = false; // network / server failure of the whole request: keep the files for Retry
        abort.current = { ctrl, ids };
        try {
          const out = await upload(ADMIN_GUIDELINE_FILES(folderId), form, {
            signal: ctrl.signal,
            onProgress: (loaded, total) => {
              const sent = (loaded / total) * cum;
              setItems((list) => {
                const next = list.map((it) => {
                  const i = ids.indexOf(it.id);
                  if (i < 0) return it;
                  const [a, b] = ranges[i];
                  const pct = Math.max(0, Math.min(100, Math.round(((sent - a) / Math.max(1, b - a)) * 100)));
                  return { ...it, pct, status: loaded >= total ? 'processing' : 'uploading' };
                });
                itemsRef.current = next;
                return next;
              });
            },
          });
          if (!out || !Array.isArray(out.results)) throw Object.assign(new Error('The server sent an unexpected answer. Refresh to see which files were saved.'), { noRetry: true });
          // Results come back in the order the files were sent.
          setItems((list) => {
            const next = list.map((it) => {
              const i = ids.indexOf(it.id);
              if (i < 0) return it;
              const r = out.results[i] || {};
              return r.ok ? { ...it, status: 'done', pct: 100 } : { ...it, status: 'error', error: r.error || 'Upload failed' }; // refused by the server: retrying won't help
            });
            itemsRef.current = next;
            return next;
          });
          if (out.folder && onFolderRef.current) onFolderRef.current(out.folder);
        } catch (e) {
          const cancelled = e && e.name === 'AbortError';
          // Only failures where the files may never have arrived (offline, timeout, 5xx). 4xx = refused, the same again.
          retryable = !cancelled && !(e && (e.noRetry || (e.status >= 400 && e.status < 500)));
          patchItems(ids, cancelled ? { status: 'cancelled', error: 'Cancelled' } : { status: 'error', error: errorText(e, 'Upload failed') });
          // The folder is gone or full: the rest of its queue would fail the same way.
          if (e && (e.status === 404 || e.status === 409)) {
            const rest = itemsRef.current.filter((it) => it.folderId === folderId && it.status === 'queued').map((it) => it.id);
            patchItems(rest, { status: 'error', error: errorText(e, 'Upload failed') });
            if (e.status === 404 && onStaleRef.current) onStaleRef.current(e);
          }
        } finally {
          abort.current = null;
          // Keep the File of a failed upload so Retry can send it again without picking it anew.
          if (!retryable) ids.forEach((id) => files.current.delete(id));
        }
      }
    } finally {
      running.current = false;
    }
  }, [meta]);

  // folderCount: files already in the folder, so the folder limit is checked before sending.
  const add = useCallback(
    (folderId, folderCount, fileList) => {
      if (!meta) return;
      const L = meta.limits;
      const T = meta.text;
      const pending = itemsRef.current.filter((it) => it.folderId === folderId && ACTIVE.includes(it.status)).length;
      let room = L.filesPerFolder - folderCount - pending;
      const added = Array.from(fileList).map((file) => {
        const it = { id: 'u' + ++seq, folderId, name: file.name, size: file.size, status: 'queued', pct: 0, error: '' };
        if (!meta.fileTypes.includes(extOf(file.name))) return { ...it, status: 'error', error: T.wrongType };
        if (file.size > L.fileBytes) return { ...it, status: 'error', error: fill(T.tooBig, { mb: Math.round(L.fileBytes / 1048576) }) };
        if (!file.size) return { ...it, status: 'error', error: 'Empty file.' };
        if (room <= 0) return { ...it, status: 'error', error: fill(T.folderFull, { max: L.filesPerFolder, count: folderCount }) };
        room -= 1;
        files.current.set(it.id, file);
        return it;
      });
      setItems((list) => {
        const next = [...list, ...added];
        itemsRef.current = next;
        return next;
      });
      setTimeout(run, 0);
    },
    [meta, run]
  );

  // Queued: dropped from the queue. Being sent: the whole request is cancelled (nothing of it is saved).
  const cancel = useCallback((id) => {
    const it = itemsRef.current.find((x) => x.id === id);
    if (!it) return;
    if (it.status === 'queued') {
      files.current.delete(id);
      patchItems([id], { status: 'cancelled', error: 'Cancelled' });
    } else if (abort.current && abort.current.ids.includes(id)) abort.current.ctrl.abort();
  }, []);

  // Failed uploads whose file is still in memory (network / server errors) can be sent again.
  const retry = useCallback(
    (id) => {
      const ids = itemsRef.current.filter((it) => it.status === 'error' && files.current.has(it.id) && (!id || it.id === id)).map((it) => it.id);
      if (!ids.length) return;
      patchItems(ids, { status: 'queued', pct: 0, error: '' });
      setTimeout(run, 0);
    },
    [run]
  );
  const canRetry = (it) => it.status === 'error' && files.current.has(it.id);

  const clearFinished = useCallback(() => {
    setItems((list) => {
      const next = list.filter((it) => ACTIVE.includes(it.status));
      list.forEach((it) => !ACTIVE.includes(it.status) && files.current.delete(it.id));
      itemsRef.current = next;
      return next;
    });
  }, []);

  // Leaving the page cancels the request on the wire.
  useEffect(() => () => abort.current && abort.current.ctrl.abort(), []);

  const busy = items.some((it) => ACTIVE.includes(it.status));
  return { items, add, cancel, retry, canRetry, clearFinished, busy };
}
