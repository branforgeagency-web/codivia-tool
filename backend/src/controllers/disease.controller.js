const { diseaseService, auditService: audit } = require('../services');
const httpStatus = require('../utils/httpStatus');

const target = (d) => ({ type: 'disease', id: d.id, label: `${d.name} (${d.deptName || d.dept})` });

const getDiseases = async (req, res) => {
  res.status(httpStatus.OK).json(await diseaseService.listDiseases(req.query.dept));
};

const createDisease = async (req, res) => {
  const out = await diseaseService.createDisease(req.body, req.user);
  await audit.record(req.user, 'disease.create', { target: target(out) });
  res.status(httpStatus.CREATED).json(out);
};

const renameDisease = async (req, res) => {
  const { before, ...out } = await diseaseService.renameDisease(req.params.diseaseId, req.body.name, req.user);
  if (before !== out.name) await audit.record(req.user, 'disease.update', { target: target(out), summary: `${before} → ${out.name}` });
  res.status(httpStatus.OK).json(out);
};

const deleteDisease = async (req, res) => {
  const out = await diseaseService.deleteDisease(req.params.diseaseId);
  await audit.record(req.user, 'disease.delete', { target: target(out) });
  res.status(httpStatus.NO_CONTENT).send();
};

module.exports = { getDiseases, createDisease, renameDisease, deleteDisease };
