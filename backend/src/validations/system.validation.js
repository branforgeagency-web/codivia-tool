const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { SYSTEM_LIMITS } = require('../config/diseases');
const { objectId } = require('./custom.validation');

const name = Joi.string().trim().min(1).max(SYSTEM_LIMITS.name).required();
const params = Joi.object({ systemId: Joi.string().custom(objectId).required() });

const createSystem = { body: Joi.object({ dept: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required(), name }) };
const renameSystem = { params, body: Joi.object({ name }) };
const deleteSystem = { params };

module.exports = { createSystem, renameSystem, deleteSystem };
