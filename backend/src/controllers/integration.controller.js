const { integrationService } = require('../services');
const httpStatus = require('../utils/httpStatus');
const requestMeta = require('../utils/requestMeta');

const linkStudent = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.linkStudent(req.body));
};

const createSsoTicket = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.createSsoTicket(req.params.externalId));
};

const exchangeSso = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.exchangeSsoTicket(req.body.ticket, requestMeta(req)));
};

const getStudentProgress = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.getStudentProgress(req.params.externalId));
};

const getBatchProgress = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.getBatchProgress(req.body.ids));
};

const getAllocations = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.getAllocations(req.params.externalId));
};

const setAllocations = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.setAllocations(req.params.externalId, req.body.depts));
};

const setPassword = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.setPassword(req.params.externalId, req.body.password));
};

const syncPassword = async (req, res) => {
  res.status(httpStatus.OK).json(await integrationService.syncPassword(req.params.externalId, req.body.password));
};

module.exports = { syncPassword, setPassword, linkStudent, createSsoTicket, exchangeSso, getStudentProgress, getBatchProgress, getAllocations, setAllocations };
