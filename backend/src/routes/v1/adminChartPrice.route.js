const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { chartPriceValidation: v } = require('../../validations');
const { chartPriceController: c } = require('../../controllers');

const router = express.Router();

// Not mounted since 2026-12-28 (single charts are not sold; see docs/claude/store.md).
// Admin role only: price of one chart per difficulty (the cart on Buy Charts).
router.use(auth(ROLES.ADMIN));
router.route('/').get(c.getChartPrices).put(validate(v.setChartPrices), c.setChartPrices);

module.exports = router;
