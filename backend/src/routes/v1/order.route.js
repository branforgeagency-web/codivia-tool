const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { orderLimiter, paymentVerifyLimiter } = require('../../middlewares/rateLimiter');
const { ROLES } = require('../../config/roles');
const { shopValidation: v } = require('../../validations');
const { shopController: c } = require('../../controllers');

const router = express.Router();

// Student orders. A student only ever sees and verifies their own orders.
router.use(auth(ROLES.STUDENT));

router
  .route('/')
  .get(validate(v.listMyOrders), c.listMyOrders) // paged, ?status=
  .post(orderLimiter, validate(v.createOrder), c.createOrder); // { charts } -> { order, checkout }
router.get('/summary', c.mySummary); // student dashboard: bought charts, spent, recent orders
router.get('/:orderId', validate(v.getMyOrder), c.getMyOrder);
router.post('/:orderId/verify', paymentVerifyLimiter, validate(v.verifyPayment), c.verifyPayment); // Checkout response
router.post('/:orderId/events', paymentVerifyLimiter, validate(v.reportEvent), c.reportEvent); // dismissed / failed (recorded only)

module.exports = router;
