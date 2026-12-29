// POST /media-upload: files stored in the S3 bucket (config.s3).
// Each folder lists the file types it accepts and its size limit, so a new use (e.g. images)
// is one more entry here.
const MEDIA_FOLDERS = Object.freeze({
  charts: Object.freeze({
    label: 'Chart record files',
    maxBytes: 10 * 1024 * 1024,
    types: Object.freeze({
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.txt': 'text/plain',
    }),
  }),
  // Scans and photos attached to a chart's Media items (Chart Review › Media): shown to students.
  chartMedia: Object.freeze({
    label: 'Chart media (scans, photos)',
    maxBytes: 10 * 1024 * 1024,
    types: Object.freeze({
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
    }),
  }),
  // Optional picture on a department (admin form; shown on the home page department cards).
  departmentImages: Object.freeze({
    label: 'Department images',
    maxBytes: 2 * 1024 * 1024,
    types: Object.freeze({
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    }),
  }),
  // Resume Builder photo (POST /resumes/photo): private, only sent through GET /resumes/:id/photo.
  resumePhotos: Object.freeze({
    label: 'Resume photos',
    maxBytes: 2 * 1024 * 1024,
    types: Object.freeze({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }),
  }),
  // My Certificates: a student's own files, private, only sent through GET /my-certificates/:id/file.
  studentCertificates: Object.freeze({
    label: 'Student certificates',
    maxBytes: 10 * 1024 * 1024,
    types: Object.freeze({
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    }),
  }),
  // Reference PDFs in the Coding Guidelines library (admin uploads, students view / download).
  guidelineFiles: Object.freeze({
    label: 'Coding guideline PDFs',
    maxBytes: 25 * 1024 * 1024,
    types: Object.freeze({ '.pdf': 'application/pdf' }),
  }),
});

const MEDIA_FOLDER_LIST = Object.freeze(Object.keys(MEDIA_FOLDERS));
const DEFAULT_MEDIA_FOLDER = 'charts';
// Largest limit of any folder: multer's hard cap before the per-folder check.
const MEDIA_MAX_BYTES = Math.max(...Object.values(MEDIA_FOLDERS).map((f) => f.maxBytes));

module.exports = { MEDIA_FOLDERS, MEDIA_FOLDER_LIST, DEFAULT_MEDIA_FOLDER, MEDIA_MAX_BYTES };
