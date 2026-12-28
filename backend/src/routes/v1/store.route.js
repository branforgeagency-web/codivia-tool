const express = require('express');
const auth = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const { ROLES } = require('../../config/roles');
const { storeValidation: v } = require('../../validations');
const { storeController: c } = require('../../controllers');

const router = express.Router();

// Buy Charts: chart packages, paid through the website's Razorpay checkout.
router.use(auth(ROLES.STUDENT));

router.get('/', c.getStore); // packages, balance, wording
router.post('/quote', validate(v.buy), c.getQuote); // { packageId, couponCode? }
router.post('/orders', validate(v.buy), c.createOrder); // same body → Razorpay checkout data
router.get('/orders/:orderId', validate(v.getOrder), c.getOrder);
router.post('/orders/:orderId/attempts', validate(v.recordAttempt), c.recordAttempt); // window closed or attempt failed
router.post('/verify', validate(v.verify), c.verify); // Razorpay's signed answer

module.exports = router;
