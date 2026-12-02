const express = require('express');
const { webhookLimiter } = require('../../middlewares/rateLimiter');
const { SHOP } = require('../../config/payments');
const { paymentController: c } = require('../../controllers');

const router = express.Router();

// Razorpay webhook: no user auth (Razorpay calls it); trusted only through its HMAC signature over
// the raw body, so this router is mounted in app.js BEFORE the JSON body parser.
router.post('/webhook', webhookLimiter, express.raw({ type: 'application/json', limit: SHOP.webhookBodyLimit }), c.webhook);

module.exports = router;
