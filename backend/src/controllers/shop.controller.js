const { shopService, orderService } = require('../services');
const httpStatus = require('../utils/httpStatus');

// Student chart store and orders. Every call is scoped to req.user.

const getCatalog = async (req, res) => {
  res.status(httpStatus.OK).json(await shopService.getCatalog());
};

const listCharts = async (req, res) => {
  res.status(httpStatus.OK).json(await shopService.listCharts(req.user, req.query));
};

const quoteCart = async (req, res) => {
  res.status(httpStatus.OK).json(await shopService.quoteCart(req.user, req.body.charts));
};

const createOrder = async (req, res) => {
  res.status(httpStatus.CREATED).json(await orderService.createOrder(req.user, req.body.charts));
};

const verifyPayment = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.verifyPayment(req.user, req.params.orderId, req.body));
};

const reportEvent = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.reportClientEvent(req.user, req.params.orderId, req.body));
};

const listMyOrders = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.listMyOrders(req.user, req.query));
};

const getMyOrder = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.getMyOrder(req.user, req.params.orderId));
};

const mySummary = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.mySummary(req.user));
};

module.exports = { getCatalog, listCharts, quoteCart, createOrder, verifyPayment, reportEvent, listMyOrders, getMyOrder, mySummary };
