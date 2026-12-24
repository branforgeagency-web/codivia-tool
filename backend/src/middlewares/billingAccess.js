const httpStatus = require('../utils/httpStatus');
const ApiError = require('../utils/ApiError');
const { BILLING_TEXT } = require('../config/billing');

// After auth(): only students with billingAccess (set by admin) reach the billing workarea.
const billingAccess = (req, res, next) =>
  req.user && req.user.billingAccess ? next() : next(new ApiError(httpStatus.FORBIDDEN, BILLING_TEXT.noAccess));

module.exports = billingAccess;
