const { purchaseService } = require('../services');
const httpStatus = require('../utils/httpStatus');

const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(await purchaseService.getMeta());
};

const getPurchases = async (req, res) => {
  res.status(httpStatus.OK).json(await purchaseService.queryPurchases(req.query));
};

const getUserPurchases = async (req, res) => {
  res.status(httpStatus.OK).json(await purchaseService.userPurchases(req.params.userId));
};

const getMyPurchases = async (req, res) => {
  res.status(httpStatus.OK).json(await purchaseService.userPurchases(req.user._id));
};

module.exports = { getMeta, getPurchases, getUserPurchases, getMyPurchases };
