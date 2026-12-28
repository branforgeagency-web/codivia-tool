const { couponService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');

const target = (c) => ({ type: 'coupon', id: c.id, label: c.code });
const offer = (c) => (c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`);

const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(couponService.getMeta());
};

const getCoupons = async (req, res) => {
  res.status(httpStatus.OK).json(await couponService.queryCoupons(req.query));
};

const createCoupon = async (req, res) => {
  const c = await couponService.createCoupon(req.body, req.user);
  await audit.record(req.user, 'coupon.create', { target: target(c), summary: offer(c), details: req.body });
  res.status(httpStatus.CREATED).json(c);
};

const updateCoupon = async (req, res) => {
  const { before, coupon: c } = await couponService.updateCoupon(req.params.couponId, req.body, req.user);
  const changed = Object.keys(req.body);
  await audit.record(req.user, 'coupon.update', {
    target: target(c),
    summary: `Changed ${changed.join(', ')}`,
    details: { before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: req.body },
  });
  res.status(httpStatus.OK).json(c);
};

const setCouponStatus = async (req, res) => {
  const c = await couponService.setStatus(req.params.couponId, req.body.isActive, req.user);
  await audit.record(req.user, c.isActive ? 'coupon.enable' : 'coupon.disable', { target: target(c) });
  res.status(httpStatus.OK).json(c);
};

const deleteCoupon = async (req, res) => {
  const c = await couponService.deleteCoupon(req.params.couponId, req.user);
  await audit.record(req.user, 'coupon.delete', { target: target(c) });
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { getMeta, getCoupons, createCoupon, updateCoupon, setCouponStatus, deleteCoupon };
