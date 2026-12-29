const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { ALL_DISEASES, DISEASE_LIMITS, NO_DISEASE } = require('../config/diseases');
const { objectId } = require('./custom.validation');

const dept = Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required();
const name = Joi.string().trim().min(1).max(DISEASE_LIMITS.name).required();
const params = Joi.object({ diseaseId: Joi.string().custom(objectId).required() });

// ?disease= on chart lists: all, none (charts without a disease) or a disease id.
const diseaseFilter = Joi.alternatives(Joi.string().valid(ALL_DISEASES, NO_DISEASE), Joi.string().custom(objectId)).default(ALL_DISEASES);

const getDiseases = { query: Joi.object({ dept }) };
const createDisease = { body: Joi.object({ dept, name }) };
const renameDisease = { params, body: Joi.object({ name }) };
const deleteDisease = { params };

module.exports = { diseaseFilter, getDiseases, createDisease, renameDisease, deleteDisease };
