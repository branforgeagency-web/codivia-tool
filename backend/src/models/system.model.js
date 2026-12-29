const mongoose = require('mongoose');
const { SYSTEM_LIMITS } = require('../config/diseases');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// A system inside one department (Cardiology → Coronary, Valves …). It groups diseases: Disease.system
// points to it, charts don't, so moving a disease or renaming a system changes no chart.
const systemSchema = new mongoose.Schema(
  {
    dept: { type: String, ref: 'Department', required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: SYSTEM_LIMITS.name },
    nameKey: { type: String, required: true, private: true }, // lower case name: one of each per department
    createdBy: { type: ObjectId, ref: 'User', default: null },
    updatedBy: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

systemSchema.index({ dept: 1, nameKey: 1 }, { unique: true });
systemSchema.plugin(toJSON);

module.exports = mongoose.model('System', systemSchema);
