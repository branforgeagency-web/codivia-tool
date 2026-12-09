// Coding Guidelines › Study Material PDFs: folders of PDFs per code set (ICD-10-CM, CPT, HCPCS, ICD-10-PCS …).
// Admin manages them on /admin/guideline-library; students view / download on /guidelines.
// The code sets are the active CodingGuideline rows, so a new set needs no change here.
const { MEDIA_FOLDERS } = require('./media');

const GUIDELINE_MEDIA_FOLDER = 'guidelineFiles';
const rules = MEDIA_FOLDERS[GUIDELINE_MEDIA_FOLDER];

const GUIDELINE_LIBRARY_LIMITS = Object.freeze({
  folderName: 80,
  foldersPerSet: 100,
  filesPerFolder: 200,
  filesPerUpload: 20, // files in one upload request (the client splits a bigger pick into batches)
  batchBytes: 100 * 1024 * 1024, // the client starts a new request past this many bytes
  fileBytes: rules.maxBytes,
  parallelStore: 4, // files sent to S3 at the same time per request
});

const GUIDELINE_FILE_TYPES = Object.freeze(Object.keys(rules.types)); // ['.pdf']
const PDF_SIGNATURE = '%PDF-'; // first bytes of every PDF: a renamed file is refused

// Every message the admin page and the student page show.
const GUIDELINE_LIBRARY_TEXT = Object.freeze({
  adminTitle: 'Guideline Library',
  adminIntro: 'Study material PDFs students see on the Coding Guidelines page, in folders for each code set.',
  studentTab: 'Study Material PDFs',
  studentIntro: 'Official references and study material shared by your instructor. Open a folder to view or download a PDF.',
  noFolders: 'No folders yet for this code set.',
  noFoldersStudent: 'No study material PDFs have been shared for this code set yet.',
  emptyFolder: 'This folder is empty. Add PDFs to share them with students.',
  dropHint: 'Drag PDFs here or click to choose',
  folderExists: 'A folder with this name already exists in this code set.',
  folderLimit: 'This code set already has the most folders allowed.',
  folderFull: 'This folder can hold {max} files; it has {count}. Remove some or use another folder.',
  notPdf: 'Not a PDF file.',
  tooBig: 'Larger than the {mb} MB limit.',
  wrongType: 'Only PDF files can be uploaded.',
  storeFailed: 'Could not store the file. Try again.',
  folderGone: 'The folder was deleted while the files were uploading.',
  deleteFolder: 'The folder and its {count} file(s) will be removed for students. This cannot be undone.',
  removeFile: 'Students will no longer see this file. This cannot be undone.',
  removeFiles: '{count} PDF(s) will be removed from this folder and students will no longer see them. This cannot be undone.',
});

const GUIDELINE_AUDIT = Object.freeze({
  folderCreate: 'guideline.folder.create',
  folderRename: 'guideline.folder.rename',
  folderDelete: 'guideline.folder.delete',
  filesUpload: 'guideline.files.upload',
  fileRemove: 'guideline.file.remove',
  filesRemove: 'guideline.files.remove',
});

module.exports = {
  GUIDELINE_MEDIA_FOLDER,
  GUIDELINE_LIBRARY_LIMITS,
  GUIDELINE_FILE_TYPES,
  PDF_SIGNATURE,
  GUIDELINE_LIBRARY_TEXT,
  GUIDELINE_AUDIT,
};
