const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { purchaseValidation: v } = require('../../validations');
const { purchaseController: c } = require('../../controllers');

const router = express.Router();

// Admin only: packages bought on the home site (read-only).
router.use(auth(ROLES.ADMIN));

router.get('/meta', c.getMeta); // states, filters, purchased packages, wording
router.get('/', validate(v.getPurchases), c.getPurchases);

module.exports = router;
