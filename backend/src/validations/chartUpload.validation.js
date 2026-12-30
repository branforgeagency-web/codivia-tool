const Joi = require('joi');
const { diseaseFilter } = require('./disease.validation');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { UPLOAD_LIMITS: L } = require('../config/chartUploads');
const { BULK_UPLOAD } = require('../config/bulkUpload');
const { DIFFICULTIES } = require('../models/chart.model');
const { DEFAULT_CHART_LEVEL } = require('../config/allocations');
const { UPLOAD_STATUS } = require('../models/chartUpload.model');
const { objectId } = require('./custom.validation');
const { answerRow, caseFields, encounterType } = require('./chartCase.validation');
const { DEMOGRAPHICS } = require('../config/demographics');

// Demographic details: { dob: '…', address: '…' } (keys from config/demographics.js).
const details = Joi.object()
  .pattern(Joi.string().valid(...DEMOGRAPHICS.fields.filter((f) => !f.from).map((f) => f.key)), Joi.string().trim().max(DEMOGRAPHICS.limits.value).allow(''))
  .max(DEMOGRAPHICS.limits.keys);

// A file stored by POST /media-upload (charts folder). Only the key is trusted; the URL is rebuilt
// on the server, so a chart can't point at an outside link.
const sourceFile = Joi.object({
  key: Joi.string().trim().max(L.sourceKey).pattern(/^charts\/[A-Za-z0-9/_.-]+$/).required(),
  size: Joi.number().integer().min(0),
  mimeType: Joi.string().trim().max(120),
}).allow(null);

const text = (max) => Joi.string().trim().max(max).allow('');
const status = Joi.string().valid(...Object.values(UPLOAD_STATUS));
const disease = Joi.string().custom(objectId).allow('', null);
const uploadId = Joi.object({ uploadId: Joi.string().custom(objectId).required() });

// Drafts may have incomplete rows; publishing checks the answer key in the service.
const createUpload = {
  body: Joi.object({
    dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required(),
    title: Joi.string().trim().min(1).max(L.title).required(),
    record: Joi.string().trim().min(1).required(),
    answerKey: Joi.array().items(answerRow).max(L.rows).default([]),
    // work queue: work type, documents, encounter banner, original charges, denial, grading extras
    ...caseFields,
    // Every new chart says whether it is outpatient or inpatient (drafts too).
    encounterType: encounterType.required().messages({ 'any.required': 'Choose the encounter type (OP or IP)' }),
    difficulty: Joi.string().valid(...DIFFICULTIES).default(DEFAULT_CHART_LEVEL),
    disease, // chosen by the admin; may be empty on a draft
    patient: Joi.object({
      name: Joi.string().trim().min(1).max(L.patientName),
      sex: Joi.string().valid('M', 'F'),
      age: Joi.number().integer().min(0).max(130),
    details,
    }),
    sourceName: Joi.string().trim().max(L.sourceName).allow(null, ''),
    sourceFile,
    status: status.default(UPLOAD_STATUS.DRAFT),
  }),
};

// Bulk upload: what every chart shares + the charts. Each chart is checked against createUpload by the
// service on its own, so one bad chart is reported and the others are still saved.
const saveBulk = {
  body: Joi.object({
    dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required(),
    disease,
    difficulty: Joi.string().valid(...DIFFICULTIES).default(DEFAULT_CHART_LEVEL),
    encounterType: encounterType.required().messages({ 'any.required': 'Choose the encounter type (OP or IP)' }),
    billingType: caseFields.billingType,
    status: status.default(UPLOAD_STATUS.DRAFT),
    sourceName: Joi.string().trim().max(L.sourceName).allow(null, ''),
    sourceFile,
    charts: Joi.array().items(Joi.object()).min(1).max(BULK_UPLOAD.chartsPerRequest).required(),
  }),
};

// Edit form (an upload or a chart in the pool): the whole chart as the form holds it.
const chartEditFields = {
  title: Joi.string().trim().min(1).max(L.title),
  record: Joi.string().trim().min(1),
  answerKey: Joi.array().items(answerRow).max(L.rows),
  ...caseFields,
  difficulty: Joi.string().valid(...DIFFICULTIES),
  disease,
  patient: Joi.object({
    name: Joi.string().trim().min(1).max(L.patientName),
    sex: Joi.string().valid('M', 'F'),
    age: Joi.number().integer().min(0).max(130),
    details,
  }),
  // Changing the encounter / billing type of a chart students have already worked is refused (409)
  // until the admin confirms they reviewed the impact; the confirmation is written to the audit log.
  confirmEncounterChange: Joi.boolean(),
};

const getUpload = { params: uploadId };
const updateUpload = {
  params: uploadId,
  body: Joi.object({
    dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN),
    sourceName: Joi.string().trim().max(L.sourceName).allow(null, ''),
    sourceFile,
    ...chartEditFields,
  }).min(1),
};

const getUploads = {
  query: Joi.object({
    status: Joi.string().valid('all', ...Object.values(UPLOAD_STATUS)).default('all'),
    dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN),
    disease: diseaseFilter,
    search: Joi.string().trim().max(L.search).allow(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
  }),
};

const setStatus = { params: uploadId, body: Joi.object({ status: status.required() }) };
const deleteUpload = { params: uploadId };
const getSourceFile = { params: uploadId };
// Uploaded charts list: change only the difficulty (the live chart follows).
const setDifficulty = { params: uploadId, body: Joi.object({ difficulty: Joi.string().valid(...DIFFICULTIES).required() }) };

// Uploaded charts list: move the chart to another department.
const setDepartment = { params: uploadId, body: Joi.object({ dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required() }) };

module.exports = { getUploads, createUpload, saveBulk, getUpload, updateUpload, setStatus, setDifficulty, setDepartment, getSourceFile, deleteUpload, chartEditFields };
