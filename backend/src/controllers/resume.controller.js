const { pipeline } = require('stream');
const { resumeService } = require('../services');
const httpStatus = require('../utils/httpStatus');
const ApiError = require('../utils/ApiError');

const getResumeTemplates = async (req, res) => {
  res.status(httpStatus.OK).json(await resumeService.queryResumeTemplates());
};

const uploadPhoto = async (req, res) => {
  if (!req.file) throw new ApiError(httpStatus.BAD_REQUEST, 'Choose a photo to upload (form field "file").');
  res.status(httpStatus.CREATED).json(await resumeService.uploadPhoto(req.file, req.user));
};

const getPhoto = async (req, res) => {
  const file = await resumeService.readPhoto(req.params.resumeId, req.user);
  res.set({
    'Content-Type': file.contentType || 'image/jpeg',
    'Cache-Control': 'private, no-store',
    ...(file.size ? { 'Content-Length': String(file.size) } : {}),
  });
  // pipeline: a storage error mid-stream ends this response instead of crashing the server.
  pipeline(file.body, res, (err) => {
    if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Resume photo stream failed', req.params.resumeId, err.message);
  });
};

const createResume = async (req, res) => {
  res.status(httpStatus.CREATED).json(await resumeService.createResume(req.body, req.user));
};

const getResumes = async (req, res) => {
  res.status(httpStatus.OK).json(await resumeService.queryResumes(req.query, req.user));
};

const getResume = async (req, res) => {
  res.status(httpStatus.OK).json(await resumeService.getResume(req.params.resumeId, req.user));
};

const replaceResume = async (req, res) => {
  res.status(httpStatus.OK).json(await resumeService.replaceResume(req.params.resumeId, req.body, req.user));
};

const updateResume = async (req, res) => {
  res.status(httpStatus.OK).json(await resumeService.updateResume(req.params.resumeId, req.body, req.user));
};

const deleteResume = async (req, res) => {
  await resumeService.deleteResume(req.params.resumeId, req.user);
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = {
  uploadPhoto,
  getPhoto,
  getResumeTemplates,
  createResume,
  getResumes,
  getResume,
  replaceResume,
  updateResume,
  deleteResume,
};
