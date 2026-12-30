const { bulkUploadService, chartMrnService, chartUploadService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');
const ApiError = require('../utils/ApiError');
const { keyDiff } = require('../utils/auditDiff');
const { recordEncounterChange } = require('./adminChart.controller');
const { mrnLabel } = require('../utils/chartMrn');

// "EM-0042 — Chest pain (Emergency Medicine) · MRN0000012"; a draft has no chart ID yet.
const uploadTarget = (u) => ({ type: 'upload', id: u.id, label: `${[u.chart, u.title].filter(Boolean).join(' — ')} (${u.deptName})${u.mrn ? ` · ${mrnLabel(u.mrn)}` : ''}` });

const extractText = async (req, res) => {
  if (!req.file) throw new ApiError(httpStatus.BAD_REQUEST, 'Choose a PDF, DOC/DOCX or TXT file.');
  const result = await chartUploadService.importChartFile(req.file);
  res.status(httpStatus.OK).json(result);
};

// Bulk upload: read a file of many charts (nothing saved), then save the reviewed charts.
const previewBulk = async (req, res) => {
  if (!req.file) throw new ApiError(httpStatus.BAD_REQUEST, 'Choose a PDF, DOC/DOCX or TXT file.');
  res.status(httpStatus.OK).json(await bulkUploadService.previewFile(req.file));
};

const saveBulk = async (req, res) => {
  const out = await bulkUploadService.saveCharts(req.body, req.user);
  if (out.saved) {
    const { dept, status, sourceName } = req.body;
    const done = out.results.filter((r) => r.status === 'saved');
    await audit.record(req.user, 'upload.bulk', {
      target: { type: 'department', id: dept, label: dept },
      summary: `${status === 'published' ? 'Uploaded and published' : 'Saved as drafts'}: ${out.saved} chart(s)${sourceName ? ' from ' + sourceName : ''}`,
      details: { status, sourceName: sourceName || null, uploads: done.map((r) => r.id), charts: done.map((r) => r.chart).filter(Boolean), skipped: out.skipped, failed: out.failed },
    });
  }
  res.status(httpStatus.OK).json(out);
};

const getNextMrn = async (req, res) => {
  res.status(httpStatus.OK).json(await chartMrnService.getNext());
};

const getUploads = async (req, res) => {
  res.status(httpStatus.OK).json(await chartUploadService.listUploads(req.query));
};

const createUpload = async (req, res) => {
  const out = await chartUploadService.createUpload(req.body, req.user);
  await audit.record(req.user, 'upload.create', {
    target: uploadTarget(out),
    summary: out.status === 'published' ? `Uploaded and published as ${out.chart}` : 'Saved as draft',
    details: { status: out.status, chart: out.chart || null, codes: (out.answerKey || []).map((a) => a.code) },
  });
  res.status(httpStatus.CREATED).json(out);
};

const getUpload = async (req, res) => {
  res.status(httpStatus.OK).json(await chartUploadService.getUpload(req.params.uploadId));
};

const updateUpload = async (req, res) => {
  const before = await chartUploadService.getUpload(req.params.uploadId);
  const out = await chartUploadService.updateUpload(req.params.uploadId, req.body, req.user);
  if (out.encounterChange && out.chart) await recordEncounterChange(req.user, out.chart, out);
  const fields = Object.keys(req.body).filter((f) => f !== 'confirmEncounterChange');
  const diff = req.body.answerKey ? keyDiff(before.answerKey, out.answerKey) : null;
  const moved = before.dept !== out.dept ? `moved ${before.dept} → ${out.dept}` : '';
  await audit.record(req.user, 'upload.update', {
    target: uploadTarget(out),
    summary: [diff && diff.text ? 'Answer key: ' + diff.text : `Changed ${fields.join(', ')}`, moved].filter(Boolean).join('; '),
    details: { fields, status: out.status, ...(diff ? { added: diff.added, removed: diff.removed } : {}) },
  });
  res.status(httpStatus.OK).json(out);
};

const setStatus = async (req, res) => {
  const before = await chartUploadService.getUpload(req.params.uploadId);
  const out = await chartUploadService.setStatus(req.params.uploadId, req.body.status);
  if (before.status !== out.status) {
    const published = out.status === 'published';
    await audit.record(req.user, published ? 'upload.publish' : 'upload.unpublish', {
      target: uploadTarget(published ? out : before),
      summary: published ? `Added to the ${out.deptName} chart pool as ${out.chart}` : `Taken out of the chart pool (was ${before.chart})`,
    });
  }
  res.status(httpStatus.OK).json(out);
};

const setDifficulty = async (req, res) => {
  const before = await chartUploadService.getUpload(req.params.uploadId);
  const out = await chartUploadService.setDifficulty(req.params.uploadId, req.body.difficulty);
  if (before.difficulty !== out.difficulty) {
    await audit.record(req.user, 'upload.update', { target: uploadTarget(out), summary: `Difficulty ${before.difficulty} → ${out.difficulty}` });
  }
  res.status(httpStatus.OK).json(out);
};

const setDepartment = async (req, res) => {
  const before = await chartUploadService.getUpload(req.params.uploadId);
  const out = await chartUploadService.setDepartment(req.params.uploadId, req.body.dept);
  if (before.dept !== out.dept) {
    await audit.record(req.user, 'upload.update', { target: uploadTarget(out), summary: `Department ${before.deptName} → ${out.deptName}` });
  }
  res.status(httpStatus.OK).json(out);
};

// Sends the original file as a download (attachment), under the name it was uploaded with.
const getSourceFile = async (req, res) => {
  const file = await chartUploadService.getSourceFile(req.params.uploadId);
  const ascii = file.name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  res.set({
    'Content-Type': file.contentType || 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    ...(file.size ? { 'Content-Length': String(file.size) } : {}),
  });
  file.body.pipe(res);
};

const deleteUpload = async (req, res) => {
  const before = await chartUploadService.getUpload(req.params.uploadId);
  await chartUploadService.deleteUpload(req.params.uploadId);
  await audit.record(req.user, 'upload.delete', { target: uploadTarget(before), summary: `Deleted ${before.status} upload` });
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { extractText, previewBulk, saveBulk, getNextMrn, getUploads, createUpload, getUpload, updateUpload, setStatus, setDifficulty, setDepartment, getSourceFile, deleteUpload };
