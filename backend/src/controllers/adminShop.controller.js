const { orderService, pricingService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');

// Admin: orders, sales figures and chart prices.

const listOrders = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.listOrders(req.query));
};

const getOrder = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.getOrder(req.params.orderId));
};

const salesStats = async (req, res) => {
  res.status(httpStatus.OK).json(await orderService.salesStats(req.query));
};

const recheckOrder = async (req, res) => {
  const out = await orderService.recheckOrder(req.params.orderId);
  await audit.record(req.user, 'order.recheck', { target: { type: 'order', id: out.id, label: `${out.receipt} · ${out.student.name || ''}` }, summary: `Status: ${out.statusLabel}` });
  res.status(httpStatus.OK).json(out);
};

const getPrices = async (req, res) => {
  res.status(httpStatus.OK).json(await pricingService.getPricingGrid());
};

const savePrices = async (req, res) => {
  const { grid, changes } = await pricingService.savePrices(req.body.prices);
  if (changes.length) {
    const money = (v) => (v === null ? 'none' : (v / grid.minorUnits).toFixed(2));
    await audit.record(req.user, 'pricing.update', {
      summary: changes.map((c) => `${c.dept || 'Default'} ${c.difficulty}: ${money(c.from)} → ${money(c.amount)}`).join('; '),
      details: { changes },
    });
  }
  res.status(httpStatus.OK).json(grid);
};

module.exports = { listOrders, getOrder, salesStats, recheckOrder, getPrices, savePrices };
