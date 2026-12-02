const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { shopValidation: v } = require('../../validations');
const { adminShopController: c } = require('../../controllers');

const router = express.Router();

// Admin: chart store orders, sales figures and prices.
router.use(auth(ROLES.ADMIN));

router.get('/orders', validate(v.listOrders), c.listOrders); // paged, ?status=&search=&dept=
router.get('/orders/stats', validate(v.salesStats), c.salesStats); // dashboards: revenue, by dept, by day
router.get('/orders/:orderId', validate(v.getOrder), c.getOrder); // with the event timeline
router.post('/orders/:orderId/recheck', validate(v.getOrder), c.recheckOrder); // ask Razorpay, settle if paid
router.route('/pricing').get(c.getPrices).put(validate(v.savePrices), c.savePrices);

module.exports = router;
