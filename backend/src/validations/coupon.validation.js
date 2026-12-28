const Joi = require('joi');
const { COUPON_CODE_PATTERN, COUPON_FILTER_KEYS, COUPON_LIMITS: L, COUPON_TEXT, COUPON_TYPE_KEYS } = require('../config/coupons');
const { objectId } = require('./custom.validation');

const params = Joi.object({ couponId: Joi.string().custom(objectId).required() });
const whole = (max) => Joi.number().integer().min(1).max(max);
const date = Joi.date().iso().allow(null);

// Rules between fields (percent up to 100, end after start) are checked in the service, on the merged coupon.
const fields = {
  code: Joi.string().trim().uppercase().pattern(COUPON_CODE_PATTERN).messages({ 'string.pattern.base': COUPON_TEXT.codeHint }),
  note: Joi.string().trim().max(L.note).allow(''),
  type: Joi.string().valid(...COUPON_TYPE_KEYS),
  value: whole(L.amount),
  minAmount: whole(L.amount).allow(null),
  startsAt: date,
  endsAt: date,
  maxUses: whole(L.uses).allow(null),
  maxUsesPerStudent: whole(L.uses).allow(null),
  isActive: Joi.boolean(),
};

const getCoupons = {
  query: Joi.object({
    state: Joi.string().valid(...COUPON_FILTER_KEYS).default('all'),
    search: Joi.string().trim().max(L.search).allow(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(L.maxLimit).default(L.defaultLimit),
  }),
};
const createCoupon = { body: Joi.object({ ...fields, code: fields.code.required(), type: fields.type.required(), value: fields.value.required() }) };
const updateCoupon = { params, body: Joi.object(fields).min(1) };
const setCouponStatus = { params, body: Joi.object({ isActive: Joi.boolean().required() }) };
const deleteCoupon = { params };

module.exports = { getCoupons, createCoupon, updateCoupon, setCouponStatus, deleteCoupon };
