const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const uploadGuidelineFiles = require('../../middlewares/uploadGuidelineFiles');
const { ROLES } = require('../../config/roles');
const { guidelineLibraryValidation: v } = require('../../validations');
const { guidelineLibraryController: c } = require('../../controllers');

const router = express.Router();

// Admin role only: folders of reference PDFs per code set (Coding Guidelines page).
router.use(auth(ROLES.ADMIN));

router.get('/meta', c.getMeta); // code sets, limits, file types, wording

router.route('/folders').get(validate(v.listFolders), c.listFolders).post(validate(v.createFolder), c.createFolder);

router.route('/folders/:folderId').patch(validate(v.renameFolder), c.renameFolder).delete(validate(v.deleteFolder), c.deleteFolder);

// multipart/form-data: files=<pdf> (repeat). Returns a result per file.
router.post('/folders/:folderId/files', uploadGuidelineFiles, validate(v.addFiles), c.addFiles);
router.post('/folders/:folderId/files/bulk-delete', validate(v.removeFiles), c.removeFiles); // { fileIds: [] }
router.delete('/folders/:folderId/files/:fileId', validate(v.removeFile), c.removeFile);

module.exports = router;
