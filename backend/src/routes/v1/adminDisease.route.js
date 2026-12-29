const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { diseaseValidation: v } = require('../../validations');
const { diseaseController: c } = require('../../controllers');

const router = express.Router();

router.use(auth(ROLES.ADMIN));

// Diseases inside a department (?dept=CARDIO), each with its chart counts per level.
router.route('/').get(validate(v.getDiseases), c.getDiseases).post(validate(v.createDisease), c.createDisease);

// Rename or move to another system; delete (only while it has no charts or drafts).
router.route('/:diseaseId').patch(validate(v.updateDisease), c.updateDisease).delete(validate(v.deleteDisease), c.deleteDisease);

module.exports = router;
