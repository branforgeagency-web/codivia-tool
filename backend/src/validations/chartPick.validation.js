const Joi = require('joi');
const { ALL_LEVELS, ALLOCATION_LEVEL_KEYS } = require('../config/allocations');
const { CHART_ID_PATTERN } = require('../config/certificates');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { PICK_FILTER_KEYS, PICK_LIMITS: L } = require('../config/chartPicks');

const { diseaseFilter: disease } = require('./disease.validation');

const dept = Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required();
const level = Joi.string().valid(...ALLOCATION_LEVEL_KEYS).default(ALL_LEVELS);
const chartId = Joi.string().trim().uppercase().pattern(CHART_ID_PATTERN);

const left = Joi.number().integer().min(0); // the balance on the student's screen when they confirmed

const getCharts = {
  query: Joi.object({
    dept,
    level,
    disease,
    state: Joi.string().valid(...PICK_FILTER_KEYS).default('all'),
    search: Joi.string().trim().max(L.search).allow(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(L.maxLimit).default(L.defaultLimit),
  }),
};
const pickCharts = { body: Joi.object({ charts: Joi.array().items(chartId).min(1).max(L.perRequest).required(), left }) };
const pickNext = { body: Joi.object({ dept, disease, level, count: Joi.number().integer().min(1).max(L.perRequest).required(), left }) };
const unlockCharts = { body: Joi.object({ dept, left }) };
const removePick = { params: Joi.object({ chartId: chartId.required() }) };

module.exports = { getCharts, pickCharts, pickNext, unlockCharts, removePick };
