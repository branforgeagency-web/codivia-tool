const { chartPickService } = require('../services');
const httpStatus = require('../utils/httpStatus');

const getOverview = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.getOverview(req.user));
};

const getCharts = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.listCharts(req.user, req.query));
};

const pickCharts = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.pickCharts(req.user, req.body.charts, req.body.left));
};

const pickNext = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.pickNext(req.user, req.body));
};

const unlockCharts = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.unlockCharts(req.user, req.body));
};

const removePick = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPickService.removePick(req.user, req.params.chartId));
};

module.exports = { getOverview, getCharts, pickCharts, pickNext, unlockCharts, removePick };
