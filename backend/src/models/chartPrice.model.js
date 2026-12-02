const mongoose = require('mongoose');
const { toJSON } = require('./plugins');
const { DIFFICULTIES } = require('./chart.model');

// Store price of one chart of a difficulty. dept = null → the default for every department;
// a department row overrides it. amount is in the smallest currency unit (paise).
const chartPriceSchema = new mongoose.Schema(
  {
    dept: { type: String, uppercase: true, trim: true, default: null },
    difficulty: { type: String, enum: DIFFICULTIES, required: true },
    amount: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { timestamps: true }
);

chartPriceSchema.index({ dept: 1, difficulty: 1 }, { unique: true });
chartPriceSchema.plugin(toJSON);

module.exports = mongoose.model('ChartPrice', chartPriceSchema);
