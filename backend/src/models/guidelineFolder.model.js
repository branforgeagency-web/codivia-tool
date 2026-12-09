const mongoose = require('mongoose');
const { toJSON } = require('./plugins');

// One PDF in a folder. key = S3 object key (never sent to students; files stream through the API).
const guidelineFileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    mimeType: { type: String, required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

// A folder of reference PDFs for one code set (set = CodingGuideline _id, e.g. "cpt").
const guidelineFolderSchema = new mongoose.Schema(
  {
    set: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    files: { type: [guidelineFileSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'guideline_folders' }
);

// Folder names are unique per code set, ignoring case.
guidelineFolderSchema.index({ set: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
guidelineFolderSchema.plugin(toJSON);

module.exports = mongoose.model('GuidelineFolder', guidelineFolderSchema);
