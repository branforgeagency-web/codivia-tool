const Joi = require('joi');
const { BILLING_LIMITS: L } = require('../config/billing');
const { objectId } = require('./custom.validation');

const getAccounts = {
  query: Joi.object({
    search: Joi.string().trim().max(L.search).allow(''),
    page: Joi.number().integer().min(1),
    limit: Joi.number().integer().min(1).max(L.maxLimit),
  }),
};

const getAccount = { params: Joi.object({ accountId: Joi.string().custom(objectId).required() }) };

const getClaim = {
  params: Joi.object({ accountId: Joi.string().custom(objectId).required(), invoice: Joi.string().trim().max(L.search).required() }),
};

module.exports = { getAccounts, getAccount, getClaim };
