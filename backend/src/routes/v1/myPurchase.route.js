const express = require('express');
const auth = require('../../middlewares/auth');
const { ROLES } = require('../../config/roles');
const { purchaseController: c } = require('../../controllers');

const router = express.Router();

// A student's own package purchases.
router.get('/', auth(ROLES.STUDENT), c.getMyPurchases);

module.exports = router;
