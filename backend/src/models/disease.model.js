const mongoose = require('mongoose');
const { DISEASE_LIMITS } = require('../config/diseases');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// A disease group inside one department (config/diseases.js). Charts and uploads point to it by _id, so
// renaming it needs no change on them.
const diseaseSchema = new mongoose.Schema(
  {
    dept: { type: String, ref: 'Department', required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: DISEASE_LIMITS.name },
    nameKey: { type: String, required: true, private: true }, // lower case name: one of each per department
    system: { type: ObjectId, ref: 'System', default: null }, // null = General
    createdBy: { type: ObjectId, ref: 'User', default: null },
    updatedBy: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

diseaseSchema.index({ dept: 1, nameKey: 1 }, { unique: true });
diseaseSchema.index({ system: 1 });
diseaseSchema.plugin(toJSON);

module.exports = mongoose.model('Disease', diseaseSchema);
