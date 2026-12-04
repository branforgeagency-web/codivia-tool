const { packageService, auditService: audit } = require('../services');
const { PACKAGE_STATUS } = require('../config/packages');
const httpStatus = require('../utils/httpStatus');

const target = (p) => ({ type: 'package', id: p.id || String(p._id), label: p.name });

const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(packageService.getMeta());
};

const getPackages = async (req, res) => {
  res.status(httpStatus.OK).json(await packageService.queryPackages(req.query));
};

const getPackage = async (req, res) => {
  res.status(httpStatus.OK).json(await packageService.getPackage(req.params.packageId));
};

const createPackage = async (req, res) => {
  const p = await packageService.createPackage(req.body, req.user);
  await audit.record(req.user, 'package.create', { target: target(p), summary: `${p.chartCount} charts · ₹${p.price}`, details: req.body });
  res.status(httpStatus.CREATED).json(p);
};

const updatePackage = async (req, res) => {
  const { before, package: p } = await packageService.updatePackage(req.params.packageId, req.body, req.user);
  const changed = Object.keys(req.body);
  await audit.record(req.user, 'package.update', {
    target: target(p),
    summary: `Changed ${changed.join(', ')}`,
    details: { before: Object.fromEntries(changed.map((k) => [k, before[k]])), after: req.body },
  });
  res.status(httpStatus.OK).json(p);
};

const setPackageStatus = async (req, res) => {
  const p = await packageService.setStatus(req.params.packageId, req.body.status, req.user);
  await audit.record(req.user, p.status === PACKAGE_STATUS.DISABLED ? 'package.disable' : 'package.enable', { target: target(p) });
  res.status(httpStatus.OK).json(p);
};

const deletePackage = async (req, res) => {
  const p = await packageService.deletePackage(req.params.packageId, req.user);
  await audit.record(req.user, 'package.delete', { target: target(p) });
  res.status(httpStatus.NO_CONTENT).send();
};

const getPublicPackages = async (req, res) => {
  res.status(httpStatus.OK).json(await packageService.getPublicPackages(req.query));
};

const getPublicPackageDepartments = async (req, res) => {
  res.status(httpStatus.OK).json(await packageService.getPublicPackageDepartments());
};

const getPublicDepartmentPackages = async (req, res) => {
  res.status(httpStatus.OK).json(await packageService.getPublicDepartmentPackages(req.params.deptId));
};

module.exports = {
  getMeta,
  getPackages,
  getPackage,
  createPackage,
  updatePackage,
  setPackageStatus,
  deletePackage,
  getPublicPackages,
  getPublicPackageDepartments,
  getPublicDepartmentPackages,
};
