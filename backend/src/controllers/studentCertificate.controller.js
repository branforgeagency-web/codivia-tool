const { pipeline } = require('stream');
const { studentCertificateService } = require('../services');
const httpStatus = require('../utils/httpStatus');
const ApiError = require('../utils/ApiError');

const getCertificates = async (req, res) => {
  res.status(httpStatus.OK).json(await studentCertificateService.listCertificates(req.user));
};

const addCertificate = async (req, res) => {
  if (!req.file) throw new ApiError(httpStatus.BAD_REQUEST, 'Choose a file to upload (form field "file").');
  res.status(httpStatus.CREATED).json(await studentCertificateService.addCertificate(req.file, req.user));
};

const getFile = async (req, res) => {
  const file = await studentCertificateService.readCertificate(req.params.certificateId, req.user);
  res.set({
    'Content-Type': file.contentType,
    'Cache-Control': 'private, no-store',
    ...(file.size ? { 'Content-Length': String(file.size) } : {}),
  });
  // pipeline: a storage error mid-stream ends this response instead of crashing the server.
  pipeline(file.body, res, (err) => {
    if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Certificate file stream failed', req.params.certificateId, err.message);
  });
};

const deleteCertificate = async (req, res) => {
  await studentCertificateService.deleteCertificate(req.params.certificateId, req.user);
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { getCertificates, addCertificate, getFile, deleteCertificate };
