import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../../services/apiHelper.js';
import { AUDIT_AI_REVIEWS, MY_CHART_AI_REVIEWS } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';

// Student: AI analysis history of one chart + whether "Validate using AI" can run now.
// Wording (text), limits and the button state all come from the server (config/aiReview.js).
export function useAiReview(dept, chartId) {
  const [s, setS] = useState({ loading: true, error: '', text: null, status: null, runs: [] });
  const load = useCallback(
    () =>
      get(MY_CHART_AI_REVIEWS(dept, chartId))
        .then((r) => setS({ loading: false, error: '', text: r.text, view: r.view || null, status: r.status, runs: r.results || [] }))
        .catch((e) => setS((p) => ({ ...p, loading: false, error: errorText(e, 'Could not load the AI analyses.') }))),
    [dept, chartId],
  );
  useEffect(() => {
    if (dept && chartId) load();
  }, [dept, chartId, load]);

  // Runs one analysis (the request waits for the AI). Returns the new run; throws a readable message.
  const run = useCallback(async () => {
    try {
      const r = await post(MY_CHART_AI_REVIEWS(dept, chartId));
      setS((p) => ({ ...p, status: r.status, runs: [r.run, ...p.runs.filter((x) => x.id !== r.run.id)] }));
      return { ...r.run, score: r.score || null }; // score: set when this run scored the submission
    } catch (e) {
      load(); // the failed try shows in the history, the counter is refreshed
      // 503 = the AI failed: the server's own wording (not counted) is clearer than "server problem".
      const msg = e && e.status === 503 && e.message ? e.message : errorText(e, 'The AI analysis could not run. Please try again.');
      throw new Error(msg);
    }
  }, [dept, chartId, load]);

  return { ...s, reload: load, run };
}

// Auditor: the student's finished AI analyses of a chart (read only).
export function useAuditorAiReviews(studentId, chartId) {
  const [s, setS] = useState({ loading: true, error: '', text: null, runs: [] });
  useEffect(() => {
    let live = true;
    get(AUDIT_AI_REVIEWS(studentId, chartId))
      .then((r) => live && setS({ loading: false, error: '', text: r.text, view: r.view || null, runs: r.results || [] }))
      .catch((e) => live && setS({ loading: false, error: errorText(e, 'Could not load the AI analyses.'), text: null, runs: [] }));
    return () => {
      live = false;
    };
  }, [studentId, chartId]);
  return s;
}
