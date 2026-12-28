const express = require('express');
const validate = require('../../middlewares/validate');
const { websiteAuth } = require('../../middlewares/integrationAuth');
const { websiteValidation: v } = require('../../validations');
const { websiteController: c } = require('../../controllers');

// Server-to-server only (codivia-home server, x-api-key = HOME_API_KEY). Never called from a browser.
const router = express.Router();

router.use(websiteAuth);
router.post('/users/:userId/welcome', validate(v.welcome), c.welcome); // { password? } shown in the email, not stored
router.post('/users/:userId/purchases', validate(v.byUser), c.purchases);
router.post('/users/:userId/payment-failed', validate(v.paymentFailed), c.paymentFailed); // { orderId }

module.exports = router;
