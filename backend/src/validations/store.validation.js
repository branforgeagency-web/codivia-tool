const Joi = require('joi');
const { COUPON_CODE_PATTERN } = require('../config/coupons');
const { objectId } = require('./custom.validation');

const razorpayId = (prefix) => Joi.string().trim().pattern(new RegExp(`^${prefix}_[A-Za-z0-9]{6,40}$`)).required();
const orderId = razorpayId('order');
const reported = Joi.string().trim().max(200).allow('', null);

const buy = {
  body: Joi.object({
    packageId: Joi.string().custom(objectId).required(),
    couponCode: Joi.string().trim().uppercase().pattern(COUPON_CODE_PATTERN).allow('', null).messages({ 'string.pattern.base': 'This coupon code is not valid.' }),
  }),
};
const getOrder = { params: Joi.object({ orderId }) };
const recordAttempt = {
  params: Joi.object({ orderId }),
  body: Joi.object({ outcome: Joi.string().valid('dismissed', 'failed').required(), code: reported, reason: reported }),
};
const verify = {
  body: Joi.object({ orderId, paymentId: razorpayId('pay'), signature: Joi.string().trim().hex().length(64).required() }),
};

module.exports = { buy, getOrder, recordAttempt, verify };
