const Joi = require('joi');
const { PURCHASE_FILTER_KEYS, PURCHASE_LIMITS: L } = require('../config/purchases');
const { objectId } = require('./custom.validation');

const getPurchases = {
  query: Joi.object({
    search: Joi.string().trim().max(L.search).allow(''),
    packageId: Joi.string().custom(objectId).allow(''),
    state: Joi.string().valid(...PURCHASE_FILTER_KEYS),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(L.maxLimit),
  }),
};

const getUserPurchases = { params: Joi.object({ userId: Joi.string().custom(objectId).required() }) };

module.exports = { getPurchases, getUserPurchases };
