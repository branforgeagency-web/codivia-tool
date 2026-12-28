const Joi = require('joi');
const { PRICE_LEVEL_KEYS, CHART_PRICE_LIMITS: L } = require('../config/chartPrices');

const price = Joi.number().integer().min(1).max(L.price).allow(null).required();

const setChartPrices = {
  body: Joi.object({
    prices: Joi.object(Object.fromEntries(PRICE_LEVEL_KEYS.map((k) => [k, price]))).required(),
    accessDays: Joi.number().integer().min(1).max(L.accessDays).required(),
  }),
};

module.exports = { setChartPrices };
