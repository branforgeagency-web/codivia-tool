const path = require('path');
const { StudentCertificate } = require('../models');
const { MEDIA_FOLDERS } = require('../config/media');
const { STUDENT_CERTIFICATE_FOLDER, STUDENT_CERTIFICATE_LIMITS: L, FILE_SIGNATURES } = require('../config/studentCertificates');
const { uploadFile, getFile, deleteFile } = require('./media.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

const { types: TYPES, maxBytes } = MEDIA_FOLDERS[STUDENT_CERTIFICATE_FOLDER];

// Browsers send the file name as UTF-8, multer reads it as latin1 (Tamil or accented names come out garbled).
const readName = (name) => {
  const utf8 = Buffer.from(name || '', 'latin1').toString('utf8');
  return utf8.includes('\uFFFD') || /[^\u0000-\u00ff]/.test(name || '') ? name : utf8;
};

const shortName = (name) => {
  if (name.length <= L.name) return name;
  const ext = path.extname(name);
  return name.slice(0, L.name - ext.length) + ext;
};

// Someone else's file answers 404, so its existence isn't revealed.
const findOwn = async (id, student) => {
  const certificate = await StudentCertificate.findOne({ _id: id, student: student._id });
  if (!certificate) throw new ApiError(httpStatus.NOT_FOUND, 'Certificate not found');
  return certificate;
};

const listCertificates = async (student) => ({
  results: await StudentCertificate.find({ student: student._id }).sort({ createdAt: -1, _id: -1 }),
  limits: { files: L.perStudent, maxBytes, extensions: Object.keys(TYPES) },
});

const addCertificate = async (file, student) => {
  const name = readName(file.originalname);
  const mimeType = TYPES[path.extname(name).toLowerCase()];
  if (mimeType && !FILE_SIGNATURES[mimeType](file.buffer)) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'This file is damaged or is not a real PDF or image. Choose another file.');
  }
  if ((await StudentCertificate.countDocuments({ student: student._id })) >= L.perStudent) {
    throw new ApiError(httpStatus.CONFLICT, `You can keep up to ${L.perStudent} certificates. Delete one to add another.`);
  }
  // uploadFile checks the type and size.
  const stored = await uploadFile({ ...file, originalname: name }, STUDENT_CERTIFICATE_FOLDER, { owner: student._id });
  try {
    return await StudentCertificate.create({
      student: student._id,
      key: stored.key,
      name: shortName(name),
      size: stored.size,
      mimeType: stored.mimeType,
    });
  } catch (err) {
    await deleteFile(stored.key); // not saved: don't leave the file behind
    throw err;
  }
};

const readCertificate = async (id, student) => {
  const certificate = await findOwn(id, student);
  return { ...(await getFile(certificate.key)), contentType: certificate.mimeType };
};

const deleteCertificate = async (id, student) => {
  const certificate = await findOwn(id, student);
  await certificate.deleteOne();
  await deleteFile(certificate.key);
};

module.exports = { listCertificates, addCertificate, readCertificate, deleteCertificate };
