const { storeService } = require('../services');
const httpStatus = require('../utils/httpStatus');

const getStore = async (req, res) => {
  res.status(httpStatus.OK).json(await storeService.getStore(req.user));
};

const getQuote = async (req, res) => {
  res.status(httpStatus.OK).json(await storeService.quote(req.user, req.body));
};

const createOrder = async (req, res) => {
  res.status(httpStatus.CREATED).json(await storeService.createOrder(req.user, req.body));
};

const getOrder = async (req, res) => {
  res.status(httpStatus.OK).json(await storeService.getOrder(req.user, req.params.orderId));
};

const recordAttempt = async (req, res) => {
  res.status(httpStatus.OK).json(await storeService.recordAttempt(req.user, req.params.orderId, req.body));
};

const verify = async (req, res) => {
  res.status(httpStatus.OK).json(await storeService.verify(req.user, req.body));
};

module.exports = { getStore, getQuote, createOrder, getOrder, recordAttempt, verify };
