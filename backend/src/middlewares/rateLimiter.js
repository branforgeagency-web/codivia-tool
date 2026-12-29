const { rateLimit } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { RESUME_LIMITS } = require('../config/resumes');
const { STUDENT_CERTIFICATE_LIMITS } = require('../config/studentCertificates');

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

// Per user, not per network: a classroom shares one address. Use after auth().
const photoLimiter = limiter(60 * 60 * 1000, RESUME_LIMITS.photoUploadsPerHour, 'Too many photo uploads. Try again in an hour.', {
  keyGenerator: (req) => String(req.user._id),
});

const certificateUploadLimiter = limiter(60 * 60 * 1000, STUDENT_CERTIFICATE_LIMITS.uploadsPerHour, 'Too many uploads. Try again in an hour.', {
  keyGenerator: (req) => String(req.user._id),
});

module.exports = { loginLimiter, refreshLimiter, registerLimiter, verifyLimiter, photoLimiter, certificateUploadLimiter };
