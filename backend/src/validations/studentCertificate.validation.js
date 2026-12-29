const Joi = require('joi');
const { objectId } = require('./custom.validation');

const certificateId = { params: Joi.object({ certificateId: Joi.string().custom(objectId).required() }) };

module.exports = { certificateId };
