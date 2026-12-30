const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { chartUploadValidation: v } = require('../../validations');
const { chartUploadController: c } = require('../../controllers');
const uploadChartFile = require('../../middlewares/uploadChartFile');

const router = express.Router();

// Admin role only: uploads carry their answer keys.
router.use(auth(ROLES.ADMIN));

router.post('/extract', uploadChartFile, c.extractText);
router.post('/bulk/extract', uploadChartFile, c.previewBulk); // one file, many charts: split for review, nothing saved
router.post('/bulk', validate(v.saveBulk), c.saveBulk); // save reviewed charts into one department; a result per chart
router.get('/next-mrn', c.getNextMrn); // { mrn } the next saved chart will get (declared before /:uploadId)

router
  .route('/')
  .get(validate(v.getUploads), c.getUploads) // newest first, paged (10), ?status=draft|published&search=
  .post(validate(v.createUpload), c.createUpload); // status 'published' also adds it to the chart pool

router.patch('/:uploadId/status', validate(v.setStatus), c.setStatus); // publish / back to draft
router.patch('/:uploadId/difficulty', validate(v.setDifficulty), c.setDifficulty); // the list's level dropdown
router.patch('/:uploadId/department', validate(v.setDepartment), c.setDepartment); // the list's department dropdown
router.get('/:uploadId/file', validate(v.getSourceFile), c.getSourceFile); // the original file, as a download

// One upload (the Edit form); edit it (a published one updates its chart too); delete it.
router
  .route('/:uploadId')
  .get(validate(v.getUpload), c.getUpload)
  .patch(validate(v.updateUpload), c.updateUpload)
  .delete(validate(v.deleteUpload), c.deleteUpload);

module.exports = router;
