const crypto = require('crypto');
const { ChartUpload } = require('../models');
const { BULK_UPLOAD: B } = require('../config/bulkUpload');
const { splitCharts } = require('../utils/splitCharts');
const { createUpload: createUploadSchema } = require('../validations/chartUpload.validation');
const chartUploadService = require('./chartUpload.service');
const { assertInDepartment } = require('./disease.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// ---------- Admin Bulk Upload: one file with many charts → one department ----------

const hashOf = (record) => crypto.createHash('sha256').update(String(record).trim()).digest('hex');
const check = (body) => createUploadSchema.body.validate(body, { abortEarly: false, stripUnknown: true, errors: { label: 'key', wrap: { label: false } } });

// Details the save would refuse (e.g. a value that is too long) are left out here and named in a warning,
// so one odd value never stops a chart. title, record and patient are kept: the admin sees and edits those.
const usable = ({ record, fields, warnings, ...chart }) => {
  const { error } = check({ dept: 'X', title: 'x', encounterType: 'OP', ...fields, record });
  const bad = [...new Set((error ? error.details : []).map((d) => d.path[0]))].filter((k) => k in fields && k !== 'title');
  const kept = Object.fromEntries(Object.entries(fields).filter(([k]) => !bad.includes(k)));
  return { ...chart, record, fields: kept, warnings: bad.length ? [...warnings, B.warnings.invalid + bad.join(', ')] : warnings };
};

/** Reads the file and returns its charts for review. Nothing is saved. */
const previewFile = async (file) => {
  const { fileName, text, pages } = await chartUploadService.extractFileText(file);
  const { charts, skipped } = splitCharts(pages || [text]);
  if (!charts.length) throw new ApiError(httpStatus.BAD_REQUEST, 'No chart text was found in this file.');
  if (charts.length > B.chartsPerFile) throw new ApiError(httpStatus.PAYLOAD_TOO_LARGE, `This file has ${charts.length} charts. Upload at most ${B.chartsPerFile} at a time.`);
  return { fileName, pages: pages ? pages.length : null, total: charts.length, charts: charts.map(usable), skipped, note: charts.length === 1 ? B.text.single : '', batch: B.batch };
};

/**
 * Saves the charts one by one, in order. Each is saved fully or not at all, and a chart that fails does not
 * stop the others. A chart whose text is already in this department is skipped, so sending the same batch
 * again (lost connection, "Try again", the same file twice) never makes a second copy.
 * → { results: [{ index, status: saved | skipped | failed, id, chart, mrn, title, message }], saved, skipped, failed }
 */
const saveCharts = async ({ charts, ...common }, actor) => {
  await chartUploadService.findDepartment(common.dept);
  await assertInDepartment(common.disease, common.dept);
  const results = [];
  for (const [index, chart] of charts.entries()) {
    const title = String(chart.title || '');
    try {
      const { value, error } = check({ ...chart, encounterType: chart.encounterType || common.encounterType, billingType: chart.encounterType ? chart.billingType : common.billingType, ...pickCommon(common) });
      if (error) throw new ApiError(httpStatus.BAD_REQUEST, error.details[0].message);
      const importHash = hashOf(value.record);
      const same = await ChartUpload.findOne({ dept: common.dept, importHash }).select('chart mrn').lean();
      if (same) results.push({ index, status: 'skipped', id: String(same._id), chart: same.chart, mrn: same.mrn, title, message: B.text.same });
      else {
        const out = await chartUploadService.createUpload({ ...value, importHash }, actor);
        results.push({ index, status: 'saved', id: out.id, chart: out.chart, mrn: out.mrn, title: out.title, message: '' });
      }
    } catch (e) {
      if (!(e instanceof ApiError)) console.error('[bulk-upload] chart failed:', e.message);
      results.push({ index, status: 'failed', title, message: e instanceof ApiError ? e.message : B.text.failed });
    }
  }
  const count = (s) => results.filter((r) => r.status === s).length;
  return { results, saved: count('saved'), skipped: count('skipped'), failed: count('failed') };
};

// The same for every chart of the batch; a chart cannot override these.
const pickCommon = ({ dept, disease, difficulty, status, sourceName, sourceFile }) => ({ dept, disease, difficulty, status, sourceName, sourceFile });

module.exports = { previewFile, saveCharts };
