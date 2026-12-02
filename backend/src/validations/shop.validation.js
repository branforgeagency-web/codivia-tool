const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { DIFFICULTIES } = require('../models/chart.model');
const { WORK_TYPE_LIST } = require('../config/workQueue');
const { SHOP } = require('../config/payments');
const { objectId } = require('./custom.validation');

// Chart store, orders, payments and admin pricing. Every id and signature is format-checked
// before it reaches a service or Razorpay.

const CHART_ID = /^[A-Za-z0-9_-]{1,40}$/;
const RAZORPAY_ID = (prefix) => new RegExp(`^${prefix}_[A-Za-z0-9]{6,40}$`);

const dept = Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN);
const chartIds = Joi.array().items(Joi.string().trim().pattern(CHART_ID)).unique().max(SHOP.maxCartItems).required();
const paging = (cfg) => ({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(cfg.maxLimit).default(cfg.defaultLimit),
});
const orderId = Joi.object({ orderId: Joi.string().custom(objectId).required() });

// ---- student: store ----
const listCharts = {
  query: Joi.object({
    dept,
    difficulty: Joi.string().valid(...DIFFICULTIES),
    workType: Joi.string().valid(...WORK_TYPE_LIST),
    available: Joi.boolean().default(false),
    ...paging(SHOP.catalog),
  }),
};
const quoteCart = { body: Joi.object({ charts: chartIds }) };

// ---- student: orders ----
const statusFilter = Joi.string().valid('all', 'created', 'expired', 'paid', 'failed').default('all');
const createOrder = { body: Joi.object({ charts: chartIds.min(1) }) };
const verifyPayment = {
  params: orderId,
  body: Joi.object({
    razorpayOrderId: Joi.string().pattern(RAZORPAY_ID('order')).required(),
    razorpayPaymentId: Joi.string().pattern(RAZORPAY_ID('pay')).required(),
    razorpaySignature: Joi.string().hex().length(64).required(),
  }),
};
// The browser's own report of a dismissed / failed Checkout (recorded, never trusted for status).
const reportEvent = {
  params: orderId,
  body: Joi.object({ type: Joi.string().valid('dismissed', 'client_failed').required(), reason: Joi.string().trim().max(300).allow('').default('') }),
};
const listMyOrders = { query: Joi.object({ status: statusFilter, ...paging(SHOP.orders) }) };
const getMyOrder = { params: orderId };

// ---- admin ----
const listOrders = { query: Joi.object({ status: statusFilter, search: Joi.string().trim().max(100).allow(''), dept, ...paging(SHOP.orders) }) };
const getOrder = { params: orderId };
const salesStats = { query: Joi.object({ days: Joi.number().integer().min(7).max(90).default(14) }) };
const savePrices = {
  body: Joi.object({
    prices: Joi.array()
      .items(
        Joi.object({
          dept: dept.allow(null).default(null),
          difficulty: Joi.string().valid(...DIFFICULTIES).required(),
          amount: Joi.number().integer().min(0).max(SHOP.maxPrice).allow(null).required(),
        })
      )
      .min(1)
      .max(1000)
      .required(),
  }),
};

module.exports = { listCharts, quoteCart, createOrder, verifyPayment, reportEvent, listMyOrders, getMyOrder, listOrders, getOrder, salesStats, savePrices };
