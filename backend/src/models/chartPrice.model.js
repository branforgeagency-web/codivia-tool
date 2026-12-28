const mongoose = require('mongoose');
const { PRICE_LEVEL_KEYS, CHART_PRICE_LIMITS: L, CHART_PRICE_DEFAULTS } = require('../config/chartPrices');

const price = { type: Number, default: null, min: 1, max: L.price }; // rupees; null = not sold one by one

// One document for the whole app (_id 'default').
const chartPriceSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'default' },
    prices: Object.fromEntries(PRICE_LEVEL_KEYS.map((k) => [k, price])),
    accessDays: { type: Number, min: 1, max: L.accessDays, default: CHART_PRICE_DEFAULTS.accessDays },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChartPrice', chartPriceSchema);
