const fs = require('fs');
const os = require('os');
const path = require('path');
const multer = require('multer');
const { GUIDELINE_LIBRARY_LIMITS: L } = require('../config/guidelineLibrary');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

// multipart/form-data with up to L.filesPerUpload PDFs in the "files" field.
// Disk storage (temp folder), so a batch of large PDFs never sits in memory; each file is streamed
// to S3 by the service. The temp files are deleted when the response ends, whatever happened.
const parser = multer({
  dest: path.join(os.tmpdir(), 'codivia-guideline-uploads'),
  limits: { fileSize: L.fileBytes, files: L.filesPerUpload, fields: 5 },
}).array('files', L.filesPerUpload);

const cleanup = (req) => () => {
  (req.files || []).forEach((f) => f.path && fs.unlink(f.path, () => {}));
};

const MESSAGES = {
  LIMIT_FILE_SIZE: () => [httpStatus.PAYLOAD_TOO_LARGE, `A file is larger than the ${Math.round(L.fileBytes / 1048576)} MB limit.`],
  LIMIT_FILE_COUNT: () => [httpStatus.BAD_REQUEST, `Upload at most ${L.filesPerUpload} files at a time.`],
  LIMIT_UNEXPECTED_FILE: () => [httpStatus.BAD_REQUEST, `Send the PDFs in the "files" field (at most ${L.filesPerUpload}).`],
};

const uploadGuidelineFiles = (req, res, next) => {
  res.on('close', cleanup(req));
  parser(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const [status, message] = (MESSAGES[error.code] || (() => [httpStatus.BAD_REQUEST, error.message]))();
      return next(new ApiError(status, message));
    }
    return next(error);
  });
};

module.exports = uploadGuidelineFiles;
