const { chartPriceService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');

const saved = ({ prices, accessDays }) => ({ ...prices, accessDays });

const getChartPrices = async (req, res) => {
  res.status(httpStatus.OK).json(await chartPriceService.getChartPrices());
};

const setChartPrices = async (req, res) => {
  const { before, after } = await chartPriceService.setChartPrices(req.body, req.user);
  await audit.record(req.user, 'chartPrice.update', {
    target: { type: 'chartPrice', id: 'default', label: 'Price per chart' },
    summary: after.levels.map((l) => `${l.label} ${after.prices[l.key] ? '₹' + after.prices[l.key] : 'not sold'}`).join(' · '),
    details: { before: saved(before), after: saved(after) },
  });
  res.status(httpStatus.OK).json(after);
};

module.exports = { getChartPrices, setChartPrices };
