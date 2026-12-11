// "Validate using AI" (AI analysis of a submitted chart). Engine: Google Gemini (src/ai/), keys in .env.
// Everything the student / auditor sees and every limit lives here; the frontend reads it via the API.

// The instruction the AI follows. Empty = AI analysis is switched off (button shows `text.noPrompt`).
// The server sends, with this prompt, the chart documentation and the student's submitted coding
// (never the answer key). With responseFormat 'json' describe the JSON you want in the prompt; the
// screen renders any JSON (text, lists, nested sections) without code changes.
const AI_REVIEW_PROMPT = '';

const AI_REVIEW = Object.freeze({
  maxRunsPerSubmission: 2, // per submission; Redo + a new submit gives a fresh set. Raise here when needed.
  responseFormat: 'json', // 'json' | 'text'
  temperature: 0.2,
  maxOutputTokens: 8192,
  timeoutMs: 90 * 1000, // per model try; the next fallback model is tried after a timeout / error
  staleAfterMs: 5 * 60 * 1000, // a run still "running" after this is treated as failed (server restart)
  maxChartChars: 120000, // chart text sent to the AI is cut to this length
  historyLimit: 50, // runs returned in the history list
});

const AI_REVIEW_STATUS = Object.freeze({ RUNNING: 'running', DONE: 'done', FAILED: 'failed' });
const AI_REVIEW_STATUS_LIST = Object.freeze(Object.values(AI_REVIEW_STATUS));

// Wording for the button, the "analysing" overlay, the result panel and the errors.
const AI_REVIEW_TEXT = Object.freeze({
  label: 'Validate using AI',
  panelTitle: 'AI analysis',
  historyTitle: 'Analysis history',
  runAgain: 'Run again',
  runsLeft: '{left} of {max} AI analyses left for this submission',
  noRunsLeft: 'You have used all {max} AI analyses for this submission.',
  notConfigured: 'AI analysis is not available right now.',
  noPrompt: 'AI analysis is not set up yet.',
  notSubmitted: 'Submit the chart first, then validate it with AI.',
  running: 'An AI analysis of this chart is already running. Please wait for it to finish.',
  failed: 'The AI could not analyse this chart right now. This try was not counted; please try again.',
  empty: 'No AI analyses yet for this chart.',
  disclaimer: 'AI analysis is a study aid and can be wrong. Your auditor’s review is the final word.',
  run: 'Run {n}',
  attempt: 'Attempt {n}',
  auditorTitle: 'Student’s AI analyses',
  auditorEmpty: 'The student has not used AI analysis on this chart.',
  // The overlay cycles through these while the AI works.
  steps: ['Reading the chart documentation', 'Checking your diagnosis codes', 'Checking procedures and charge lines', 'Reviewing coding guidelines', 'Writing your analysis'],
});

module.exports = { AI_REVIEW_PROMPT, AI_REVIEW, AI_REVIEW_STATUS, AI_REVIEW_STATUS_LIST, AI_REVIEW_TEXT };
