const crypto = require('crypto');
const { AiReview, AuditAssignment, Chart, ChartResult, ChartWork } = require('../models');
const { AI_REVIEW, AI_REVIEW_PROMPT, AI_REVIEW_STATUS, AI_REVIEW_TEXT } = require('../config/aiReview');
const { WORK_LIMITS } = require('../config/workQueue');
const ai = require('../ai');
const { findChart } = require('./chartWork.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- "Validate using AI": the student runs an AI analysis of a submitted chart ----------
// Server side only: the browser sends nothing but the chart id. The chart text + the submitted coding
// (no answer key, ai/chartInput.js) go to Gemini with the prompt from config/aiReview.js; every run is
// kept (AiReview) so the student and the auditor see the whole history.

const DUPLICATE_KEY = 11000;
const CHART_FIELDS = '_id dept deptName position difficulty workType encounterType billingType patient.age patient.sex record documents original denial';
const RUN_FIELDS = 'status model text data attempt round slot resultAt createdAt finishedAt durationMs';
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const promptVersion = (prompt) => (prompt ? crypto.createHash('sha256').update(prompt).digest('hex').slice(0, 10) : '');

// Tests swap these (no Google calls, no real prompt needed).
const deps = { generate: ai.generate, configured: ai.aiConfigured, prompt: () => AI_REVIEW_PROMPT, findChart };

const view = (r) => ({
  id: String(r._id),
  status: r.status,
  model: r.model || '',
  text: r.status === AI_REVIEW_STATUS.DONE ? r.text : '',
  data: r.status === AI_REVIEW_STATUS.DONE ? r.data || null : null,
  attempt: r.attempt || 1,
  round: r.round || null,
  resultAt: r.resultAt,
  counted: r.slot != null,
  createdAt: r.createdAt,
  finishedAt: r.finishedAt || null,
  durationMs: r.durationMs || null,
});

// A run left "running" by a crash / restart: failed, and its slot is free again.
const expireStale = (studentId, chartId) =>
  AiReview.updateMany(
    { student: studentId, chart: chartId, status: AI_REVIEW_STATUS.RUNNING, createdAt: { $lt: new Date(Date.now() - AI_REVIEW.staleAfterMs) } },
    { $set: { status: AI_REVIEW_STATUS.FAILED, error: 'stale', finishedAt: new Date() }, $unset: { slot: 1 } }
  );

// Can the button be used now, and why not: { enabled, reason, used, max, left, running }.
const statusOf = (result, runs) => {
  const max = AI_REVIEW.maxRunsPerSubmission;
  const forThis = result ? runs.filter((r) => r.resultAt === result.at) : [];
  const used = forThis.filter((r) => r.slot != null).length;
  const running = forThis.some((r) => r.status === AI_REVIEW_STATUS.RUNNING);
  const left = Math.max(0, max - used);
  let reason = '';
  if (!deps.configured()) reason = AI_REVIEW_TEXT.notConfigured;
  else if (!String(deps.prompt() || '').trim()) reason = AI_REVIEW_TEXT.noPrompt;
  else if (!result) reason = AI_REVIEW_TEXT.notSubmitted;
  else if (running) reason = AI_REVIEW_TEXT.running;
  else if (!left) reason = fill(AI_REVIEW_TEXT.noRunsLeft, { max });
  return { enabled: !reason, reason, used, max, left, running, hint: result && left ? fill(AI_REVIEW_TEXT.runsLeft, { left, max }) : '' };
};

const meta = () => ({ text: AI_REVIEW_TEXT, statuses: AI_REVIEW_STATUS });

const historyOf = (studentId, chartId) =>
  AiReview.find({ student: studentId, chart: chartId }).select(RUN_FIELDS).sort({ createdAt: -1 }).limit(AI_REVIEW.historyLimit).lean();

/** GET …/ai-reviews: wording, whether the button works now, and every run of this chart (newest first). */
const getMyReviews = async (student, deptKey, chartId) => {
  await deps.findChart(student, deptKey, chartId);
  await expireStale(student._id, chartId);
  const [result, runs] = await Promise.all([ChartResult.findOne({ student: student._id, chart: chartId }).select('at').lean(), historyOf(student._id, chartId)]);
  return { ...meta(), status: statusOf(result, runs), results: runs.map(view) };
};

// Takes a free slot (1..max) of this submission, or null when all are used.
const takeSlot = async (base) => {
  for (let slot = 1; slot <= AI_REVIEW.maxRunsPerSubmission; slot += 1) {
    try {
      return await AiReview.create({ ...base, slot });
    } catch (e) {
      if (e.code !== DUPLICATE_KEY) throw e;
    }
  }
  return null;
};

/** POST …/ai-reviews: run one analysis of the latest submission; returns the run + the new status. */
const runMyReview = async (student, deptKey, chartId) => {
  const chart = await deps.findChart(student, deptKey, chartId, CHART_FIELDS);
  await expireStale(student._id, chartId);
  const result = await ChartResult.findOne({ student: student._id, chart: chartId }).select('at attempt round submission').lean();
  const before = statusOf(result, await historyOf(student._id, chartId));
  if (!before.enabled) throw new ApiError(before.running || !before.left ? httpStatus.CONFLICT : httpStatus.BAD_REQUEST, before.reason);

  const prompt = String(deps.prompt()).trim();
  const run = await takeSlot({
    student: student._id,
    chart: chartId,
    dept: chart.dept,
    resultAt: result.at,
    attempt: result.attempt || 1,
    round: result.round,
    promptVersion: promptVersion(prompt),
  });
  if (!run) throw new ApiError(httpStatus.CONFLICT, fill(AI_REVIEW_TEXT.noRunsLeft, { max: AI_REVIEW.maxRunsPerSubmission }));

  const started = Date.now();
  try {
    const out = await deps.generate({
      system: prompt,
      prompt: ai.buildChartInput(chart, result.submission || {}, { maxChars: AI_REVIEW.maxChartChars }),
      json: AI_REVIEW.responseFormat === 'json',
      temperature: AI_REVIEW.temperature,
      maxOutputTokens: AI_REVIEW.maxOutputTokens,
      timeoutMs: AI_REVIEW.timeoutMs,
    });
    const done = await AiReview.findByIdAndUpdate(
      run._id,
      {
        $set: {
          status: AI_REVIEW_STATUS.DONE,
          provider: (ai.aiSetup() || {}).provider || '',
          model: out.model,
          text: out.text,
          data: ai.parseOutput(out.text) || undefined,
          usage: out.usage,
          durationMs: Date.now() - started,
          finishedAt: new Date(),
        },
      },
      { new: true }
    ).lean();
    await ChartWork.updateOne(
      { student: student._id, chart: chartId },
      { $push: { activity: { $each: [{ at: new Date(), kind: 'ai', text: 'AI analysis run ' + run.slot }], $slice: -WORK_LIMITS.activity } } }
    );
    const runs = await historyOf(student._id, chartId);
    return { run: view(done), status: statusOf(result, runs) };
  } catch (e) {
    // Not counted: the slot is given back; the failure stays in the history.
    await AiReview.updateOne({ _id: run._id }, { $set: { status: AI_REVIEW_STATUS.FAILED, error: String(e.message).slice(0, 500), durationMs: Date.now() - started, finishedAt: new Date() }, $unset: { slot: 1 } });
    console.error('[ai-review] run failed:', e.message);
    throw new ApiError(httpStatus.SERVICE_UNAVAILABLE || 503, AI_REVIEW_TEXT.failed);
  }
};

/** Auditor: the student's AI runs on a chart (only for an assigned student + department). */
const getReviewsForAuditor = async (auditor, studentId, chartId) => {
  const chart = await Chart.findById(chartId).select('dept').lean();
  if (!chart || !(await AuditAssignment.exists({ auditor: auditor._id, student: studentId, dept: chart.dept }))) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Chart not found in your audit assignments');
  }
  const runs = await historyOf(studentId, chartId);
  return { ...meta(), results: runs.filter((r) => r.status === AI_REVIEW_STATUS.DONE).map(view) };
};

module.exports = { getMyReviews, runMyReview, getReviewsForAuditor, statusOf, deps };
