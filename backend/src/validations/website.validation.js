const Joi = require('joi');
const { PASSWORD_POLICY } = require('../config/passwordPolicy');
const { objectId } = require('./custom.validation');

const byUser = { params: Joi.object({ userId: Joi.string().custom(objectId).required() }) };
const welcome = { ...byUser, body: Joi.object({ password: Joi.string().max(PASSWORD_POLICY.maxLength) }).default({}) };
const paymentFailed = { ...byUser, body: Joi.object({ orderId: Joi.string().pattern(/^order_[A-Za-z0-9]{6,32}$/).required() }) };

module.exports = { byUser, welcome, paymentFailed };
