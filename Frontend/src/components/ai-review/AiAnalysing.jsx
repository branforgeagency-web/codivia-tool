/* Full-screen "AI is analysing" overlay shown while POST …/ai-reviews runs. Steps text comes from the
   server (config/aiReview.js AI_REVIEW_TEXT.steps). Styles: aiReview.css (.aix-*). */
import { useEffect, useState } from 'react';
import './aiReview.css';

const STEP_MS = 2600;

export function AiAnalysing({ text }) {
  const steps = (text && text.steps) || [];
  const [i, setI] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t1 = setInterval(() => setI((n) => Math.min(n + 1, Math.max(0, steps.length - 1))), STEP_MS);
    const t2 = setInterval(() => setSecs((n) => n + 1), 1000);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, [steps.length]);

  return (
    <div className="aix-overlay" role="alertdialog" aria-modal="true" aria-labelledby="aix-run-title" aria-describedby="aix-run-step">
      <div className="aix-run">
        <div className="aix-orb" aria-hidden="true">
          <span className="aix-ring r1" />
          <span className="aix-ring r2" />
          <span className="aix-core">
            <i className="bi bi-stars" />
          </span>
        </div>
        <div className="aix-doc" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
          <i className="aix-scan" />
        </div>
        <h2 id="aix-run-title">{(text && text.panelTitle) || 'AI analysis'}</h2>
        <ol className="aix-steps">
          {steps.map((s, n) => (
            <li key={s} className={n < i ? 'done' : n === i ? 'now' : ''}>
              <i className={'bi ' + (n < i ? 'bi-check-circle-fill' : n === i ? 'bi-arrow-repeat' : 'bi-circle')} aria-hidden="true" />
              {s}
            </li>
          ))}
        </ol>
        <p id="aix-run-step" className="sr-only" aria-live="polite">
          {steps[i] || ''}
        </p>
        <p className="aix-time">{secs}s</p>
      </div>
    </div>
  );
}
