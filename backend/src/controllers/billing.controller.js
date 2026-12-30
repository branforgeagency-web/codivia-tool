const { billingService } = require('../services');
const httpStatus = require('../utils/httpStatus');

const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(billingService.getMeta());
};

const getDashboard = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.getDashboard());
};

const getAccounts = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.queryAccounts(req.query));
};

const getAccount = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.getAccount(req.params.accountId));
};

const getClaim = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.getClaim(req.params.accountId, req.params.invoice));
};

module.exports = { getMeta, getDashboard, getAccounts, getAccount, getClaim };
