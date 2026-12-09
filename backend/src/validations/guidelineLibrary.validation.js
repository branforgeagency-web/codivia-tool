const Joi = require('joi');
const { GUIDELINE_LIBRARY_LIMITS: L } = require('../config/guidelineLibrary');
const { objectId } = require('./custom.validation');

const set = Joi.string().trim().lowercase().max(40).pattern(/^[a-z0-9_-]+$/).required();
const folderId = Joi.string().custom(objectId).required();
const fileId = Joi.string().custom(objectId).required();
const name = Joi.string()
  .trim()
  .min(1)
  .max(L.folderName)
  .pattern(/^[^<>\\/]+$/)
  .required()
  .messages({ 'string.pattern.base': 'Folder name cannot contain < > / or \\' });

const listFolders = { query: Joi.object({ set }) };
const createFolder = { body: Joi.object({ set, name }) };
const renameFolder = { params: Joi.object({ folderId }), body: Joi.object({ name }) };
const deleteFolder = { params: Joi.object({ folderId }) };
const addFiles = { params: Joi.object({ folderId }), body: Joi.object({}) };
const removeFile = { params: Joi.object({ folderId, fileId }) };
const removeFiles = {
  params: Joi.object({ folderId }),
  body: Joi.object({ fileIds: Joi.array().items(Joi.string().custom(objectId)).min(1).max(L.filesPerFolder).unique().required() }),
};

// Students
const getLibrary = { params: Joi.object({ set }) };
const getFile = {
  params: Joi.object({ folderId, fileId }),
  query: Joi.object({ download: Joi.boolean().default(false) }),
};

module.exports = { listFolders, createFolder, renameFolder, deleteFolder, addFiles, removeFile, removeFiles, getLibrary, getFile };
