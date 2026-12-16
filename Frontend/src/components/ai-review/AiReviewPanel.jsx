/* Student: slide-in panel with every AI analysis of the chart and a "Run again" button (while runs
   are left). Esc / backdrop / × close it. Styles: aiReview.css (.aix-panel). */
import { useEffect, useRef } from 'react';
import { AiRuns } from './AiRuns.jsx';

export function AiReviewPanel({ ai, selectedId, onSelect, onRun, running, error, onClose }) {
  const T = ai.text || {};
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !running && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, running]);
  const st = ai.status || {};

  return (
    <div className="aix-panel-wrap">
      <button type="button" className="aix-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => !running && onClose()} />
      <aside className="aix-panel" role="dialog" aria-modal="true" aria-labelledby="aix-panel-title">
        <header className="aix-panel-h">
          <span className="aix-badge" aria-hidden="true">
            <i className="bi bi-stars" />
          </span>
          <div>
            <h3 id="aix-panel-title">{T.panelTitle}</h3>
            {st.hint && <small>{st.hint}</small>}
          </div>
          <button type="button" ref={closeRef} className="aix-x" aria-label="Close" onClick={onClose} disabled={running}>
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>
        <p className="aix-disclaimer">
          <i className="bi bi-info-circle" aria-hidden="true" /> {T.disclaimer}
        </p>
        {error && (
          <p className="aix-err" role="alert">
            {error}
          </p>
        )}
        <div className="aix-panel-body">
          <AiRuns runs={ai.runs} text={T} view={ai.view} selectedId={selectedId} onSelect={onSelect} />
        </div>
        <footer className="aix-panel-f">
          <span className="aix-muted">{st.enabled ? '' : st.reason}</span>
          <button type="button" className="btn primary" disabled={!st.enabled || running} onClick={onRun}>
            <i className="bi bi-stars" aria-hidden="true" /> {ai.runs.length ? T.runAgain : T.label}
          </button>
        </footer>
      </aside>
    </div>
  );
}
