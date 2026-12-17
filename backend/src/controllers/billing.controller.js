const { billingService } = require('../services');
const httpStatus = require('../utils/httpStatus');

const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(billingService.getMeta());
};

const getAccounts = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.queryAccounts(req.query));
};

const getAccount = async (req, res) => {
  res.status(httpStatus.OK).json(await billingService.getAccount(req.params.accountId));
};

module.exports = { getMeta, getAccounts, getAccount };
