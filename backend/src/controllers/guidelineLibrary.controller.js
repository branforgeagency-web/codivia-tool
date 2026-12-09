const { guidelineLibraryService: s, auditService: audit } = require('../services');
const { GUIDELINE_AUDIT: A } = require('../config/guidelineLibrary');
const { pipeline } = require('stream');
const httpStatus = require('../utils/httpStatus');

const target = (f) => ({ type: 'guidelineFolder', id: f.id, label: `${f.set.toUpperCase()} › ${f.name}` });

// ---- admin ----
const getMeta = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getMeta());
};

const listFolders = async (req, res) => {
  res.status(httpStatus.OK).json(await s.listFolders(req.query.set));
};

const createFolder = async (req, res) => {
  const folder = await s.createFolder(req.body, req.user);
  await audit.record(req.user, A.folderCreate, { target: target(folder) });
  res.status(httpStatus.CREATED).json(folder);
};

const renameFolder = async (req, res) => {
  const { before, folder } = await s.renameFolder(req.params.folderId, req.body.name);
  if (before !== folder.name) await audit.record(req.user, A.folderRename, { target: target(folder), summary: `${before} → ${folder.name}` });
  res.status(httpStatus.OK).json(folder);
};

const deleteFolder = async (req, res) => {
  const folder = await s.deleteFolder(req.params.folderId);
  await audit.record(req.user, A.folderDelete, { target: target(folder), summary: `${folder.fileCount} file(s)` });
  res.status(httpStatus.NO_CONTENT).send();
};

const addFiles = async (req, res) => {
  const out = await s.addFiles(req.params.folderId, req.files, req.user);
  if (out.uploaded) {
    const names = out.results.filter((r) => r.ok).map((r) => r.name);
    await audit.record(req.user, A.filesUpload, { target: target(out.folder), summary: `${names.length} PDF(s): ${names.join(', ')}`.slice(0, 290) });
  }
  res.status(httpStatus.OK).json(out);
};

const removeFile = async (req, res) => {
  const { folder, file } = await s.removeFile(req.params.folderId, req.params.fileId);
  await audit.record(req.user, A.fileRemove, { target: { type: 'guidelineFolder', id: req.params.folderId, label: folder }, summary: file.name });
  res.status(httpStatus.NO_CONTENT).send();
};

const removeFiles = async (req, res) => {
  const { folder, removed } = await s.removeFiles(req.params.folderId, req.body.fileIds);
  await audit.record(req.user, A.filesRemove, { target: target(folder), summary: `${removed.length} PDF(s): ${removed.map((f) => f.name).join(', ')}`.slice(0, 290) });
  res.status(httpStatus.OK).json({ folder, removed: removed.length });
};

// ---- every signed-in role ----
const getLibrarySummary = async (req, res) => {
  res.status(httpStatus.OK).json(await s.librarySummary());
};

const getLibrary = async (req, res) => {
  res.status(httpStatus.OK).json(await s.listFolders(req.params.set, { withEmpty: false }));
};

// The PDF, inline (in-page viewer) or as a download (?download=true).
const getFile = async (req, res) => {
  const file = await s.readFile(req.params.folderId, req.params.fileId);
  const ascii = file.name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  res.set({
    'Content-Type': file.contentType || 'application/pdf',
    'Content-Disposition': `${req.query.download ? 'attachment' : 'inline'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'Cache-Control': 'private, max-age=300',
    ...(file.size ? { 'Content-Length': String(file.size) } : {}),
  });
  // pipeline: a storage error mid-stream ends this response instead of crashing the server.
  pipeline(file.body, res, (err) => {
    if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Guideline PDF stream failed', req.params.fileId, err.message);
  });
};

module.exports = { getMeta, listFolders, createFolder, renameFolder, deleteFolder, addFiles, removeFile, removeFiles, getLibrarySummary, getLibrary, getFile };
