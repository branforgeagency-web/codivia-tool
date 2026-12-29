const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { systemValidation: v } = require('../../validations');
const { systemController: c } = require('../../controllers');

const router = express.Router();

router.use(auth(ROLES.ADMIN));

// Systems of a department; they are listed by GET /admin/diseases?dept=. Delete only while it has no diseases.
router.post('/', validate(v.createSystem), c.createSystem);
router.route('/:systemId').patch(validate(v.renameSystem), c.renameSystem).delete(validate(v.deleteSystem), c.deleteSystem);

module.exports = router;
