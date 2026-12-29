const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { ALL_LEVELS, ALLOCATION_LEVEL_KEYS } = require('../config/allocations');
const { diseaseFilter } = require('./disease.validation');
const { INTEGRATION } = require('../config/integration');
const { strongPassword } = require('./custom.validation');

const externalId = Joi.string().trim().max(64).pattern(/^[A-Za-z0-9_-]+$/);
const externalParam = Joi.object({ externalId: externalId.required() });
const chart = Joi.number().integer().min(1);
const range = Joi.object({
  start: chart.required(),
  end: chart.min(Joi.ref('start')).required().messages({ 'number.min': 'end must be the same as or after start' }),
  level: Joi.string().valid(...ALLOCATION_LEVEL_KEYS).default(ALL_LEVELS),
  disease: diseaseFilter, // count only this disease's charts (all | none | id)
});

const linkStudent = {
  body: Joi.object({
    externalId: externalId.required(),
    name: Joi.string().trim().max(100).allow(''),
    email: Joi.string().trim().lowercase().email().max(254).allow('', null),
    phone: Joi.string().trim().max(20).allow('', null),
  }),
};

const byExternalId = { params: externalParam };

const batchProgress = {
  body: Joi.object({ ids: Joi.array().items(externalId).min(1).max(INTEGRATION.batchMax).required() }),
};

const setAllocations = {
  params: externalParam,
  body: Joi.object({ depts: Joi.object().pattern(Joi.string().pattern(DEPARTMENT_KEY_PATTERN), range).max(200).required() }),
};

const exchangeSso = { body: Joi.object({ ticket: Joi.string().trim().min(20).max(100).required() }) };

const setPassword = { params: externalParam, body: Joi.object({ password: Joi.string().required().custom(strongPassword) }) };

const syncPassword = {
  params: externalParam,
  body: Joi.object({ password: Joi.string().min(1).max(72).required().custom((v, h) => (Buffer.byteLength(v, 'utf8') <= 72 ? v : h.message('Password is too long'))) }),
};

module.exports = { syncPassword, setPassword, linkStudent, byExternalId, batchProgress, setAllocations, exchangeSso };
