const crypto = require('crypto');
const { AiReview, AuditAssignment, Chart, ChartResult, ChartWork, Department } = require('../models');
const { AI_REVIEW, AI_REVIEW_PROMPTS, AI_REVIEW_STATUS, AI_REVIEW_TEXT, AI_REVIEW_VIEW } = require('../config/aiReview');
const { settingOf } = require('../config/codingSettings');
const { WORK_LIMITS } = require('../config/workQueue');
const ai = require('../ai');
const { findChart } = require('./chartWork.service');
const certificateService = require('./certificate.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- "Validate using AI": the student runs an AI analysis of a submitted chart ----------
// Server side only: the browser sends nothing but the chart id. The chart text + the submitted coding
// (no answer key, ai/chartInput.js) go to Gemini with the prompt from config/aiReview.js; every run is
// kept (AiReview) so the student and the auditor see the whole history.

const DUPLICATE_KEY = 11000;
// position + difficulty + disease are needed by findChart's access check (allocation / pack ranges).
const CHART_SETTING_FIELDS = '_id dept deptName position difficulty disease workType encounterType billingType';
const CHART_FIELDS = '_id dept deptName position difficulty disease workType encounterType billingType patient.age patient.sex record documents original denial';
const RUN_FIELDS = 'status model text data attempt round slot limitKey resultAt createdAt finishedAt durationMs';
const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const promptVersion = (prompt) => (prompt ? crypto.createHash('sha256').update(prompt).digest('hex').slice(0, 10) : '');

// Tests swap these (no Google calls, no real prompt needed).
// The chart's coding setting (OP / IP) picks the prompt. Legacy charts without encounterType need the dept's elements.
const chartSetting = async (chart) => {
  if (chart.encounterType) return settingOf(chart);
  const dept = await Department.findById(chart.dept).select('elements').lean();
  return settingOf(chart, dept?.elements || []);
};

const deps = { generate: ai.generate, configured: ai.aiConfigured, prompt: (setting) => AI_REVIEW_PROMPTS[setting] || '', chartSetting, findChart, issueCertificate: certificateService.issueIfEarned };

const promptFor = async (chart) => String(deps.prompt(await deps.chartSetting(chart)) || '').trim();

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
// Which runs count towards the limit (config limitPer). Older runs have no limitKey, so match by fields.
const limitKeyOf = (result) =>
  AI_REVIEW.limitPer === 'submission' ? 's:' + result.at : AI_REVIEW.limitPer === 'attempt' ? 'a:' + (result.attempt || 1) : 'chart';
const inLimit = (r, result) =>
  AI_REVIEW.limitPer === 'submission' ? r.resultAt === result.at : AI_REVIEW.limitPer === 'attempt' ? (r.attempt || 1) === (result.attempt || 1) : true;

const statusOf = (result, runs, prompt) => {
  const max = AI_REVIEW.maxRuns;
  const forThis = result ? runs.filter((r) => inLimit(r, result)) : [];
  const used = forThis.filter((r) => r.slot != null).length;
  const legacy = forThis.filter((r) => r.slot != null && !r.limitKey).length;
  // Any run still going on this chart blocks a new one (no parallel runs, whatever the limit counts over).
  const running = runs.some((r) => r.status === AI_REVIEW_STATUS.RUNNING);
  const left = Math.max(0, max - used);
  let reason = '';
  if (!deps.configured()) reason = AI_REVIEW_TEXT.notConfigured;
  else if (!prompt) reason = AI_REVIEW_TEXT.noPrompt;
  else if (!result) reason = AI_REVIEW_TEXT.notSubmitted;
  else if (running) reason = AI_REVIEW_TEXT.running;
  else if (!left) reason = fill(AI_REVIEW_TEXT.noRunsLeft, { max });
  return { enabled: !reason, reason, used, legacy, max, left, running, hint: result && left ? fill(AI_REVIEW_TEXT.runsLeft, { left, max }) : '' };
};

const meta = () => ({ text: AI_REVIEW_TEXT, statuses: AI_REVIEW_STATUS, view: AI_REVIEW_VIEW });

const historyOf = (studentId, chartId) =>
  AiReview.find({ student: studentId, chart: chartId }).select(RUN_FIELDS).sort({ createdAt: -1 }).limit(AI_REVIEW.historyLimit).lean();

/** GET …/ai-reviews: wording, whether the button works now, and every run of this chart (newest first). */
const getMyReviews = async (student, deptKey, chartId) => {
  const chart = await deps.findChart(student, deptKey, chartId, CHART_SETTING_FIELDS);
  await expireStale(student._id, chartId);
  const [result, runs] = await Promise.all([ChartResult.findOne({ student: student._id, chart: chartId }).select('at attempt').lean(), historyOf(student._id, chartId)]);
  return { ...meta(), status: statusOf(result, runs, await promptFor(chart)), results: runs.map(view) };
};

// Takes a free slot (first..max) under this limitKey, or null when all are used. first = 1 + the older counted
// runs that have no limitKey (they hold the low slot numbers), so those stay inside the limit too.
const takeSlot = async (base, first = 1) => {
  for (let slot = first; slot <= AI_REVIEW.maxRuns; slot += 1) {
    try {
      return await AiReview.create({ ...base, slot });
    } catch (e) {
      if (e.code !== DUPLICATE_KEY) throw e;
    }
  }
  return null;
};

// The score in the AI's answer (config AI_REVIEW_VIEW.summary.score), 0 to 100, or null when it has none.
const aiScoreOf = (data) => {
  const v = AI_REVIEW_VIEW.summary.score.split('.').reduce((o, k) => (o == null ? o : o[k]), data);
  const n = v == null || v === '' || typeof v === 'boolean' ? NaN : Number(v);
  return n >= 0 && n <= 100 ? Math.round(n) : null;
};

// A chart without an answer key is not scored on submit (accuracy null): the first AI analysis of that
// submission scores it. Charts with a key, audited charts and newer submissions are never touched.
// Returns { accuracy, scoredBy } when it set the score, else null.
const scoreFromAi = async (student, chart, result, data) => {
  if (result.accuracy !== null) return null;
  const accuracy = aiScoreOf(data);
  if (accuracy === null) return null;
  const { modifiedCount } = await ChartResult.updateOne({ student: student._id, chart: chart._id, at: result.at, accuracy: null }, { $set: { accuracy, scoredBy: 'ai' } });
  if (!modifiedCount) return null;
  await deps.issueCertificate(student, chart.dept, chart.deptName);
  return { accuracy, scoredBy: 'ai' };
};

/** POST …/ai-reviews: run one analysis of the latest submission; returns the run + the new status. */
const runMyReview = async (student, deptKey, chartId) => {
  const chart = await deps.findChart(student, deptKey, chartId, CHART_FIELDS);
  await expireStale(student._id, chartId);
  const result = await ChartResult.findOne({ student: student._id, chart: chartId }).select('at attempt round submission accuracy').lean();
  const prompt = await promptFor(chart);
  const before = statusOf(result, await historyOf(student._id, chartId), prompt);
  if (!before.enabled) throw new ApiError(before.running || !before.left ? httpStatus.CONFLICT : httpStatus.BAD_REQUEST, before.reason);

  const run = await takeSlot({
    student: student._id,
    chart: chartId,
    dept: chart.dept,
    resultAt: result.at,
    attempt: result.attempt || 1,
    round: result.round,
    promptVersion: promptVersion(prompt),
    limitKey: limitKeyOf(result),
  }, before.legacy + 1);
  if (!run) throw new ApiError(httpStatus.CONFLICT, fill(AI_REVIEW_TEXT.noRunsLeft, { max: AI_REVIEW.maxRuns }));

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
    // The analysis is saved either way: a problem while scoring must not turn it into a failed run.
    const score = await scoreFromAi(student, chart, result, done.data).catch((e) => {
      console.error('[ai-review] could not save the AI score:', e.message);
      return null;
    });
    return { run: view(done), status: statusOf(result, runs, prompt), score };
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
