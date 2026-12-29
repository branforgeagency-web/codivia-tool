// My Certificates: files a student uploads (AAPC, educational …), private to that student.
// Not the certificates Codivia issues (config/certificates.js), which employers can verify.
const STUDENT_CERTIFICATE_FOLDER = 'studentCertificates'; // config/media.js

const STUDENT_CERTIFICATE_LIMITS = Object.freeze({
  perStudent: 20,
  uploadsPerHour: 40, // per student
  name: 200, // characters kept of the file name
});

// First bytes of each accepted type: a renamed file is refused.
const FILE_SIGNATURES = Object.freeze({
  'application/pdf': (b) => b.subarray(0, 1024).includes('%PDF-'),
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  'image/jpeg': (b) => b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')),
  'image/webp': (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
});

module.exports = { STUDENT_CERTIFICATE_FOLDER, STUDENT_CERTIFICATE_LIMITS, FILE_SIGNATURES };
