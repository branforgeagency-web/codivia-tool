const fs = require('fs');
const path = require('path');
const { CodingGuideline, GuidelineFolder } = require('../models');
const {
  GUIDELINE_MEDIA_FOLDER,
  GUIDELINE_LIBRARY_LIMITS: L,
  GUIDELINE_FILE_TYPES,
  PDF_SIGNATURE,
  GUIDELINE_LIBRARY_TEXT: T,
} = require('../config/guidelineLibrary');
const { uploadFile, getFile, deleteFile } = require('./media.service');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

const fileView = (f) => ({ id: String(f._id), name: f.name, size: f.size, mimeType: f.mimeType, uploadedAt: f.uploadedAt });
const folderView = (d) => ({
  id: String(d._id),
  set: d.set,
  name: d.name,
  files: [...(d.files || [])].sort(byName).map(fileView),
  fileCount: (d.files || []).length,
  totalBytes: (d.files || []).reduce((n, f) => n + (f.size || 0), 0),
  updatedAt: d.updatedAt,
});

const codeSets = async () =>
  (await CodingGuideline.find({ isActive: true }, { label: 1, sub: 1, color: 1, order: 1 }).sort({ order: 1, _id: 1 }).lean()).map(
    (g) => ({ id: g._id, label: g.label, sub: g.sub, color: g.color })
  );

const checkSet = async (set) => {
  if (!(await CodingGuideline.exists({ _id: set, isActive: true }))) throw new ApiError(httpStatus.NOT_FOUND, 'Code set not found');
};

const findFolder = async (id) => {
  const folder = await GuidelineFolder.findById(id);
  if (!folder) throw new ApiError(httpStatus.NOT_FOUND, 'Folder not found');
  return folder;
};

const duplicate = (e) => e && e.code === 11000;

const getMeta = async () => ({
  sets: await codeSets(),
  limits: L,
  fileTypes: GUIDELINE_FILE_TYPES,
  text: T,
});

// Admin: every folder of a set (empty ones too). Students: only folders with files.
const listFolders = async (set, { withEmpty = true } = {}) => {
  await checkSet(set);
  const rows = await GuidelineFolder.find({ set }).lean();
  return rows
    .filter((d) => withEmpty || (d.files || []).length)
    .sort(byName)
    .map(folderView);
};

// Students: folder and file counts per set, for the code set tabs.
const librarySummary = async () => {
  const rows = await GuidelineFolder.aggregate([
    { $project: { set: 1, n: { $size: '$files' } } },
    { $match: { n: { $gt: 0 } } },
    { $group: { _id: '$set', folders: { $sum: 1 }, files: { $sum: '$n' } } },
  ]);
  return {
    counts: Object.fromEntries(rows.map((r) => [r._id, { folders: r.folders, files: r.files }])),
    text: { tab: T.studentTab, intro: T.studentIntro, empty: T.noFoldersStudent },
  };
};

const createFolder = async ({ set, name }, user) => {
  await checkSet(set);
  if ((await GuidelineFolder.countDocuments({ set })) >= L.foldersPerSet) throw new ApiError(httpStatus.CONFLICT, T.folderLimit);
  try {
    const folder = await GuidelineFolder.create({ set, name, createdBy: user && user.id });
    return folderView(folder.toObject());
  } catch (e) {
    if (duplicate(e)) throw new ApiError(httpStatus.CONFLICT, T.folderExists);
    throw e;
  }
};

const renameFolder = async (id, name) => {
  const folder = await findFolder(id);
  const before = folder.name;
  folder.name = name;
  try {
    await folder.save();
  } catch (e) {
    if (duplicate(e)) throw new ApiError(httpStatus.CONFLICT, T.folderExists);
    throw e;
  }
  return { before, folder: folderView(folder.toObject()) };
};

// Removes the folder, then its files from storage (best effort: a stray S3 object is harmless).
const deleteFolder = async (id) => {
  const folder = await findFolder(id);
  await folder.deleteOne();
  await Promise.all(folder.files.map((f) => deleteFile(f.key)));
  return folderView(folder.toObject());
};

// A real PDF starts with "%PDF-" (a renamed .exe / .docx is refused).
const isPdf = async (file) => {
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const buf = Buffer.alloc(PDF_SIGNATURE.length);
    await handle.read(buf, 0, buf.length, 0);
    return buf.toString('latin1') === PDF_SIGNATURE;
  } finally {
    await handle.close();
  }
};

// Runs fn over items, at most `limit` at a time, keeping the order of the results.
const mapLimit = async (items, limit, fn) => {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
};

// One file -> { ok, file } or { ok: false, error }. Never throws, so one bad file doesn't stop the rest.
const storeOne = async (file) => {
  const name = file.originalname;
  if (!GUIDELINE_FILE_TYPES.includes(path.extname(name || '').toLowerCase())) return { name, ok: false, error: T.wrongType };
  if (file.size > L.fileBytes) return { name, ok: false, error: fill(T.tooBig, { mb: Math.round(L.fileBytes / 1048576) }) };
  if (!(await isPdf(file).catch(() => false))) return { name, ok: false, error: T.notPdf };
  try {
    const stored = await uploadFile(file, GUIDELINE_MEDIA_FOLDER);
    return { name, ok: true, stored };
  } catch (e) {
    return { name, ok: false, error: (e && e.message) || T.storeFailed };
  }
};

// Multi-file upload (multer disk storage). Every file gets its own result; the good ones are saved
// even when others fail. Temp files are removed by the upload middleware.
const addFiles = async (id, files, user) => {
  const folder = await findFolder(id);
  if (!files || !files.length) throw new ApiError(httpStatus.BAD_REQUEST, 'Choose at least one PDF.');
  if (folder.files.length + files.length > L.filesPerFolder) {
    throw new ApiError(httpStatus.CONFLICT, fill(T.folderFull, { max: L.filesPerFolder, count: folder.files.length }));
  }

  const results = await mapLimit(files, L.parallelStore, storeOne);
  const saved = results.filter((r) => r.ok);
  if (saved.length) {
    const docs = saved.map((r) => ({
      name: r.name,
      key: r.stored.key,
      size: r.stored.size,
      mimeType: r.stored.mimeType,
      uploadedBy: (user && user.id) || null,
      uploadedAt: new Date(),
    }));
    const updated = await GuidelineFolder.findByIdAndUpdate(id, { $push: { files: { $each: docs } } }, { new: true }).lean();
    if (!updated) {
      await Promise.all(docs.map((d) => deleteFile(d.key)));
      throw new ApiError(httpStatus.NOT_FOUND, T.folderGone);
    }
    // Ids of the new rows, matched by S3 key.
    const ids = new Map(updated.files.map((f) => [f.key, f]));
    saved.forEach((r) => {
      r.file = fileView(ids.get(r.stored.key));
    });
    return {
      folder: folderView(updated),
      results: results.map(({ name, ok, error, file }) => ({ name, ok, ...(ok ? { file } : { error }) })),
      uploaded: saved.length,
      failed: results.length - saved.length,
    };
  }
  return {
    folder: folderView(folder.toObject()),
    results: results.map(({ name, ok, error }) => ({ name, ok, error })),
    uploaded: 0,
    failed: results.length,
  };
};

const removeFile = async (folderId, fileId) => {
  const folder = await findFolder(folderId);
  const file = folder.files.id(fileId);
  if (!file) throw new ApiError(httpStatus.NOT_FOUND, 'File not found');
  await GuidelineFolder.updateOne({ _id: folderId }, { $pull: { files: { _id: fileId } } });
  await deleteFile(file.key);
  return { folder: folder.name, file: fileView(file) };
};

// Bulk delete: the listed files of one folder. Ids already gone are skipped (another admin removed them).
const removeFiles = async (folderId, fileIds) => {
  const folder = await findFolder(folderId);
  const wanted = new Set(fileIds.map(String));
  const gone = folder.files.filter((f) => wanted.has(String(f._id)));
  if (!gone.length) throw new ApiError(httpStatus.NOT_FOUND, 'None of the selected files are in this folder any more');
  const updated = await GuidelineFolder.findByIdAndUpdate(folderId, { $pull: { files: { _id: { $in: gone.map((f) => f._id) } } } }, { new: true }).lean();
  await Promise.all(gone.map((f) => deleteFile(f.key)));
  return { folder: folderView(updated || folder.toObject()), removed: gone.map(fileView) };
};

// The PDF itself, streamed from storage (view inline or download).
const readFile = async (folderId, fileId) => {
  const folder = await findFolder(folderId);
  const file = folder.files.id(fileId);
  if (!file) throw new ApiError(httpStatus.NOT_FOUND, 'File not found');
  const stored = await getFile(file.key);
  return { ...stored, name: file.name, contentType: stored.contentType || file.mimeType };
};

module.exports = { getMeta, listFolders, librarySummary, createFolder, renameFolder, deleteFolder, addFiles, removeFile, removeFiles, readFile };
