// Admin Upload page: charts uploaded by admins.
const CHART_UPLOAD = Object.freeze({
  counter: 'chartUploads', // Counter document that numbers published uploads
  idBase: 900000, // published IDs are DEPT-900001, DEPT-900002…, clear of built-in DEPT-0001…
});

// The chart's text (record, note bodies) has no character limit. MongoDB stores at most 16 MB per
// document, so the save request is capped just under that.
const CHART_BODY_LIMIT = '15mb';

const UPLOAD_LIMITS = Object.freeze({
  fileBytes: 10 * 1024 * 1024,
  pdfPages: 300,
  title: 200,
  rows: 100, // answer key rows
  code: 30,
  type: 10,
  desc: 500,
  why: 2000,
  patientName: 100,
  sourceName: 255,
  sourceKey: 400,
  search: 100,
});

// Work-queue fields an uploaded chart can carry (documents, encounter, original charges, denial …).
const CASE_LIMITS = Object.freeze({
  documents: 60, // inpatient stays carry many notes (H&P, daily progress notes, consults, op notes, DS …)
  previousRecords: 20,
  previousCodes: 50,
  episodes: 10,
  clinicalRows: 100, // per kind (labs, meds, orders …)
  docTitle: 120,
  short: 200,
  code: 30,
  desc: 500,
  why: 2000,
});

module.exports = { CHART_BODY_LIMIT, CHART_UPLOAD, UPLOAD_LIMITS, CASE_LIMITS };
