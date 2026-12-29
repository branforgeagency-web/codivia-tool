const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { uploadUpTo } = require('../../middlewares/uploadMedia');
const { certificateUploadLimiter } = require('../../middlewares/rateLimiter');
const { ROLES } = require('../../config/roles');
const { MEDIA_FOLDERS } = require('../../config/media');
const { STUDENT_CERTIFICATE_FOLDER } = require('../../config/studentCertificates');
const { studentCertificateValidation: v } = require('../../validations');
const { studentCertificateController: c } = require('../../controllers');

const router = express.Router();

// Files a student uploaded, only ever their own.
router.use(auth(ROLES.STUDENT));

router
  .route('/')
  .get(c.getCertificates)
  .post(certificateUploadLimiter, uploadUpTo(MEDIA_FOLDERS[STUDENT_CERTIFICATE_FOLDER].maxBytes), c.addCertificate); // multipart, field "file"

router.get('/:certificateId/file', validate(v.certificateId), c.getFile);
router.delete('/:certificateId', validate(v.certificateId), c.deleteCertificate);

module.exports = router;
