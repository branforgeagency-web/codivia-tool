const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { ALL_DISEASES, DISEASE_LIMITS, GENERAL_SYSTEM, NO_DISEASE, NO_SYSTEM, SYSTEM_PREFIX } = require('../config/diseases');
const { objectId } = require('./custom.validation');

const dept = Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required();
const name = Joi.string().trim().min(1).max(DISEASE_LIMITS.name).required();
const params = Joi.object({ diseaseId: Joi.string().custom(objectId).required() });

const system = Joi.alternatives(Joi.string().valid(NO_SYSTEM), Joi.string().custom(objectId)); // none = General

// ?disease= on chart lists: all, none (charts without a disease), a disease id, or a whole system (sys:<id> | sys:none).
const diseaseFilter = Joi.alternatives(Joi.string().valid(ALL_DISEASES, NO_DISEASE, GENERAL_SYSTEM.key), Joi.string().pattern(new RegExp(`^${SYSTEM_PREFIX}[0-9a-fA-F]{24}$`)), Joi.string().custom(objectId)).default(ALL_DISEASES);

const getDiseases = { query: Joi.object({ dept }) };
const createDisease = { body: Joi.object({ dept, name, system: system.default(NO_SYSTEM) }) };
const updateDisease = { params, body: Joi.object({ name: name.optional(), system }).min(1) };
const deleteDisease = { params };

module.exports = { diseaseFilter, getDiseases, createDisease, updateDisease, deleteDisease };
