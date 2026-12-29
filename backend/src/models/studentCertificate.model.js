const mongoose = require('mongoose');
const { STUDENT_CERTIFICATE_LIMITS: L } = require('../config/studentCertificates');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// One file a student uploaded on My Certificates. Only that student ever reads it.
const studentCertificateSchema = new mongoose.Schema(
  {
    student: { type: ObjectId, ref: 'User', required: true, private: true },
    key: { type: String, required: true, private: true }, // S3 key: studentCertificates/<student>/…
    name: { type: String, required: true, maxlength: L.name },
    size: { type: Number, required: true },
    mimeType: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

studentCertificateSchema.index({ student: 1, createdAt: -1 });
studentCertificateSchema.plugin(toJSON);

module.exports = mongoose.model('StudentCertificate', studentCertificateSchema);
