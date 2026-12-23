/* Auditor review page: the student's AI analyses of this chart (read only, collapsed by default). */
import { useState } from 'react';
import { AiRuns } from './AiRuns.jsx';
import { useAuditorAiReviews } from './useAiReview.js';
import './aiReview.css';

export function AiAuditorReviews({ studentId, chartId }) {
  const ai = useAuditorAiReviews(studentId, chartId);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  if (ai.loading || ai.error || !ai.text) return null;
  const T = ai.text;
  return (
    <section className="card aix-audit">
      <button type="button" className="aix-audit-h" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="aix-badge" aria-hidden="true">
          <i className="bi bi-stars" />
        </span>
        <strong>{T.auditorTitle}</strong>
        <span className="aix-count">{ai.runs.length}</span>
        <i className={'bi ' + (open ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />
      </button>
      {open && (
        <div className="aix-audit-b">
          <p className="aix-disclaimer">{T.disclaimer}</p>
          <AiRuns runs={ai.runs} text={T} view={ai.view} selectedId={selected} onSelect={setSelected} emptyText={T.auditorEmpty} />
        </div>
      )}
    </section>
  );
}
