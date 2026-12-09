const express = require('express');
const auth = require('../../middlewares/auth');
const permit = require('../../middlewares/permission');
const validate = require('../../middlewares/validate');
const { MODULES, ACTIONS } = require('../../config/modules');
const { codingGuidelineController: c, guidelineLibraryController: lib } = require('../../controllers');
const { guidelineLibraryValidation: v } = require('../../validations');

const router = express.Router();
const view = [auth(), permit(MODULES.CODING_GUIDELINES, ACTIONS.VIEW)];

router.get('/', ...view, c.listCodingGuidelines);

// Reference PDFs (folders per code set; managed on /admin/guideline-library).
router.get('/library', ...view, lib.getLibrarySummary); // { counts: { [set]: { folders, files } }, text }
router.get('/library/:set', ...view, validate(v.getLibrary), lib.getLibrary);
router.get('/files/:folderId/:fileId', ...view, validate(v.getFile), lib.getFile); // ?download=true

module.exports = router;
