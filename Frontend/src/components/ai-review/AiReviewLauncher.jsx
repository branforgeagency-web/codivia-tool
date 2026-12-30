/* "Validate using AI" for a submitted chart: the button, the analysing overlay and the history panel.
   variant 'result' (score screen): the button runs an analysis straight away, with a "history" link.
   variant 'bar' (workspace audit status bar): one button that opens the panel (shown once AI is usable
   or there are runs). onScore({ accuracy, scoredBy }): the analysis scored a submission that had no score
   yet (chart without an answer key). Everything runs on the server (POST …/ai-reviews); wording from config/aiReview.js. */
import { useState } from 'react';
import { useSingleFlight } from '../../hooks/useSingleFlight.js';
import { AiAnalysing } from './AiAnalysing.jsx';
import { AiReviewPanel } from './AiReviewPanel.jsx';
import { useAiReview } from './useAiReview.js';
import './aiReview.css';

export function AiReviewLauncher({ dept, chartId, variant = 'result', onScore }) {
  const ai = useAiReview(dept, chartId);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [run, running] = useSingleFlight();
  const T = ai.text || {};
  const st = ai.status || {};
  const count = ai.runs.filter((r) => r.status === 'done').length;

  const analyse = () =>
    run(async () => {
      setError('');
      try {
        const r = await ai.run();
        setSelected(r.id);
        if (r.score && onScore) onScore(r.score);
      } catch (e) {
        setError(e.message);
      }
      setOpen(true);
    });

  const panel = open && (
    <AiReviewPanel ai={ai} selectedId={selected} onSelect={setSelected} onRun={analyse} running={running} error={error} onClose={() => setOpen(false)} />
  );
  const overlay = running && <AiAnalysing text={T} />;

  if (ai.loading || (ai.error && !ai.text)) {
    if (variant === 'bar') return null;
    return (
      <button type="button" className="btn" disabled title={ai.error}>
        <i className="bi bi-stars" aria-hidden="true" /> {ai.loading ? '…' : 'AI'}
      </button>
    );
  }

  if (variant === 'bar') {
    if (!st.enabled && !ai.runs.length) return null;
    return (
      <>
        <button type="button" className="btn" title={st.hint || st.reason} onClick={() => setOpen(true)}>
          <i className="bi bi-stars" aria-hidden="true" /> {T.panelTitle}
          {count > 0 && <span className="asb-count">{count}</span>}
        </button>
        {panel}
        {overlay}
      </>
    );
  }

  return (
    <span className="aix-launch">
      <button type="button" className="btn aix-btn" disabled={!st.enabled || running} title={st.reason || st.hint} onClick={analyse}>
        <i className="bi bi-stars" aria-hidden="true" /> {T.label}
      </button>
      <small className="aix-launch-hint">
        {st.reason || st.hint}
        {ai.runs.length > 0 && (
          <>
            {' · '}
            <button type="button" className="aix-link" onClick={() => setOpen(true)}>
              {T.historyTitle} ({ai.runs.length})
            </button>
          </>
        )}
      </small>
      {error && !open && (
        <small className="aix-err" role="alert">
          {error}
        </small>
      )}
      {panel}
      {overlay}
    </span>
  );
}
