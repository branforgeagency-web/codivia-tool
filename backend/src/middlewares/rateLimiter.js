const { rateLimit } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { SHOP } = require('../config/payments');

const limiter = (windowMs, limit, message, extra = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(httpStatus.TOO_MANY_REQUESTS, message)),
    ...extra,
  });

const loginLimiter = limiter(15 * 60 * 1000, 10, 'Too many failed login attempts. Try again in 15 minutes.', {
  skipSuccessfulRequests: true,
});
const refreshLimiter = limiter(15 * 60 * 1000, 60, 'Too many token refresh requests. Try again later.');
const registerLimiter = limiter(60 * 60 * 1000, 10, 'Too many sign-ups from this network. Try again in an hour.');

const verifyLimiter = limiter(15 * 60 * 1000, 30, 'Too many certificate checks. Try again later.');

// Chart store: counted per signed-in student (these run after auth()), the webhook per IP.
const byUser = { keyGenerator: (req) => `user:${req.user._id}` };
const minutes = (m) => m * 60 * 1000;
const { createOrder, verify, webhook } = SHOP.rateLimits;
const orderLimiter = limiter(minutes(createOrder.windowMinutes), createOrder.max, 'Too many checkout attempts. Please wait a few minutes.', byUser);
const paymentVerifyLimiter = limiter(minutes(verify.windowMinutes), verify.max, 'Too many payment checks. Please wait a few minutes.', byUser);
const webhookLimiter = limiter(minutes(webhook.windowMinutes), webhook.max, 'Too many webhook calls.');

module.exports = { loginLimiter, refreshLimiter, registerLimiter, verifyLimiter, orderLimiter, paymentVerifyLimiter, webhookLimiter };
