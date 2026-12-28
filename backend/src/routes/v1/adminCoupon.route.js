const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { couponValidation: v } = require('../../validations');
const { couponController: c } = require('../../controllers');

const router = express.Router();

// Admin role only: discount codes for packages and charts.
router.use(auth(ROLES.ADMIN));

router.get('/meta', c.getMeta); // types, states, limits, wording
router.route('/').get(validate(v.getCoupons), c.getCoupons).post(validate(v.createCoupon), c.createCoupon);
router.route('/:couponId').patch(validate(v.updateCoupon), c.updateCoupon).delete(validate(v.deleteCoupon), c.deleteCoupon); // soft delete
router.patch('/:couponId/status', validate(v.setCouponStatus), c.setCouponStatus); // { isActive }

module.exports = router;
