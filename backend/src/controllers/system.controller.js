const { systemService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');

const target = (s) => ({ type: 'system', id: s.id, label: `${s.name} (${s.deptName || s.dept})` });

const createSystem = async (req, res) => {
  const out = await systemService.createSystem(req.body, req.user);
  await audit.record(req.user, 'system.create', { target: target(out) });
  res.status(httpStatus.CREATED).json(out);
};

const renameSystem = async (req, res) => {
  const { before, ...out } = await systemService.renameSystem(req.params.systemId, req.body.name, req.user);
  if (before !== out.name) await audit.record(req.user, 'system.update', { target: target(out), summary: `${before} → ${out.name}` });
  res.status(httpStatus.OK).json(out);
};

const deleteSystem = async (req, res) => {
  const out = await systemService.deleteSystem(req.params.systemId);
  await audit.record(req.user, 'system.delete', { target: target(out) });
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { createSystem, renameSystem, deleteSystem };
