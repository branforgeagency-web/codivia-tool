/* CODIVIA platform — every URL in the app, in one place */
export const PATHS = {
  signIn: '/sign-in',
  // student
  dashboard: '/dashboard',
  charts: '/charts',
  chooseCharts: '/choose-charts',
  buyCharts: '/buy-charts', // the Buy charts tab of the Choose Charts page
  progress: '/progress',
  codeSearch: '/code-search',
  guidelines: '/guidelines',
  drugReference: '/drug-reference',
  certificate: '/certificate',
  myCertificates: '/my-certificates',
  myPurchases: '/my-purchases', // what the student bought
  myPurchasesBuy: '/my-purchases/buy', // its Buy charts tab
  resume: '/resume',
  profile: '/profile',
  // admin
  adminOverview: '/admin/overview',
  adminDepartments: '/admin/departments',
  adminCharts: '/admin/charts',
  adminStudents: '/admin/students',
  adminUpload: '/admin/upload',
  adminBulkUpload: '/admin/bulk-upload',
  adminQueries: '/admin/queries',
  adminActivity: '/admin/activity',
  adminAudit: '/admin/audit',
  adminPackages: '/admin/packages',
  adminCoupons: '/admin/coupons',
  adminPurchases: '/admin/purchases',
  adminGuidelineLibrary: '/admin/guideline-library',
  // auditor
  auditorDashboard: '/auditor/dashboard',
  auditorStudents: '/auditor/students',
  auditorQueue: '/auditor/queue',
  // medical biller
  billingClaims: '/billing/claims',
};

// Code Search: one code set per page, e.g. /code-search/icd/book (tool optional → the set's default)
export const codeSearchPath = (set, tool) =>
  set ? `${PATHS.codeSearch}/${encodeURIComponent(set)}${tool ? '/' + encodeURIComponent(tool) : ''}` : PATHS.codeSearch;
// Browse Charts of one department; disease: a disease id or 'sys:<system id>' (optional).
export const adminChartsPath = (deptKey, disease) => `${PATHS.adminCharts}?${new URLSearchParams({ dept: deptKey, ...(disease && { disease }) })}`;
export const deptQueuePath = (deptKey) => `${PATHS.charts}/${deptKey}`;
export const coderPath = (deptKey, chartId) =>
  `${PATHS.charts}/${deptKey}/${encodeURIComponent(chartId)}`;
// Audit report pages (verified & completed charts): the student's own, and the auditor's (with Send).
export const studentReportPath = (deptKey, chartId) => `${coderPath(deptKey, chartId)}/report`;
export const auditReportPath = (studentId, chartId) => `/auditor/report/${encodeURIComponent(studentId)}/${encodeURIComponent(chartId)}`;
// Auditor: one student's submitted chart to audit (attempt = an earlier attempt the student redid, read only).
export const auditReviewPath = (studentId, chartId, attempt) =>
  `/auditor/review/${encodeURIComponent(studentId)}/${encodeURIComponent(chartId)}` +
  (attempt ? `?attempt=${encodeURIComponent(attempt)}` : '');

// Medical billing workarea for one hospital account.
export const billingAccountPath = (accountId) => `/billing/claims/${encodeURIComponent(accountId)}`;
// Claim Edit of one claim (invoice) of a hospital account.
export const billingClaimPath = (accountId, invoice) => `${billingAccountPath(accountId)}/claim/${encodeURIComponent(invoice)}`;
