/* CODIVIA platform — sidebar menus (student + admin) */
import { PATHS } from '../routes/paths.js';
import { theme } from '../theme/theme.js';

const { tiles } = theme;

// also: other addresses of the same page (its tabs).
export const STUDENT_NAV = [
  { id: 'dashboard', path: PATHS.dashboard, ic: '🏠', lbl: 'Dashboard', ...tiles.dashboard },
  { id: 'charts', path: PATHS.charts, ic: '📋', lbl: 'My Charts', ...tiles.charts },
  { id: 'choose', path: PATHS.chooseCharts, also: [PATHS.buyCharts], ic: '☑️', lbl: 'Choose Charts', ...tiles.upload },
  { id: 'progress', path: PATHS.progress, ic: '📊', lbl: 'My Progress', ...tiles.progress },
  { id: 'findcode', path: PATHS.codeSearch, ic: '🔍', lbl: 'CODIVIA Code Search', ...tiles.codeSearch },
  { id: 'guide', path: PATHS.guidelines, ic: '📘', lbl: 'Coding Guidelines', ...tiles.guidelines },
  { id: 'drugref', path: PATHS.drugReference, ic: '💊', lbl: 'Drug Reference', ...tiles.drugReference },
  { id: 'purchases', path: PATHS.myPurchases, ic: '🛒', lbl: 'My Purchases', ...tiles.upload },
  { id: 'certificate', path: PATHS.certificate, ic: '🎓', lbl: 'Certificate', ...tiles.certificate },
  { id: 'mycerts', path: PATHS.myCertificates, ic: '📎', lbl: 'My Certificates', ...tiles.myCertificates },
  { id: 'resume', path: PATHS.resume, ic: '📄', lbl: 'Resume Builder', ...tiles.resume },
];

export const ADMIN_NAV = [
  { id: 'overview', path: PATHS.adminOverview, ic: '🏠', lbl: 'Overview', ...tiles.dashboard },
  { id: 'departments', path: PATHS.adminDepartments, ic: '🗂️', lbl: 'Departments', ...tiles.charts },
  { id: 'charts', path: PATHS.adminCharts, ic: '📄', lbl: 'Browse Charts', ...tiles.myCertificates },
  { id: 'students', path: PATHS.adminStudents, ic: '👥', lbl: 'Users', ...tiles.progress },
  { id: 'activity', path: PATHS.adminActivity, ic: '🧾', lbl: 'Chart Activity', ...tiles.resume },
  { id: 'upload', path: PATHS.adminUpload, ic: '📤', lbl: 'Upload Charts', ...tiles.upload },
  { id: 'bulk-upload', path: PATHS.adminBulkUpload, ic: '🗃️', lbl: 'Bulk Upload', ...tiles.upload },
  { id: 'queries', path: PATHS.adminQueries, ic: '💬', lbl: 'Physician Queries', ...tiles.guidelines },
  { id: 'packages', path: PATHS.adminPackages, ic: '📦', lbl: 'Packages', ...tiles.certificate },
  // Coupons hidden for now (user, 2026-12-29): uncomment here and in routes/AppRoutes.jsx to bring the page back.
  // { id: 'coupons', path: PATHS.adminCoupons, ic: '🏷️', lbl: 'Coupons', ...tiles.certificate },
  { id: 'purchases', path: PATHS.adminPurchases, ic: '🛒', lbl: 'Purchases', ...tiles.upload },
  { id: 'guidelib', path: PATHS.adminGuidelineLibrary, ic: '📚', lbl: 'Guideline Library', ...tiles.guidelines },
  { id: 'audit', path: PATHS.adminAudit, ic: '📜', lbl: 'Audit Log', ...tiles.codeSearch },
];

export const AUDITOR_NAV = [
  { id: 'dashboard', path: PATHS.auditorDashboard, ic: '🏠', lbl: 'Dashboard', ...tiles.dashboard },
  { id: 'queue', path: PATHS.auditorQueue, ic: '🧾', lbl: 'Audit Queue', ...tiles.charts },
  { id: 'students', path: PATHS.auditorStudents, ic: '👥', lbl: 'My Students', ...tiles.progress },
  { id: 'findcode', path: PATHS.codeSearch, ic: '🔍', lbl: 'CODIVIA Code Search', ...tiles.codeSearch },
  { id: 'guide', path: PATHS.guidelines, ic: '📘', lbl: 'Coding Guidelines', ...tiles.guidelines },
  { id: 'drugref', path: PATHS.drugReference, ic: '💊', lbl: 'Drug Reference', ...tiles.drugReference },
];

// Medical biller (a student with billing access): this menu replaces the student one.
export const BILLER_NAV = [
  { id: 'dashboard', path: PATHS.dashboard, ic: '🏠', lbl: 'Dashboard', ...tiles.dashboard },
  { id: 'claims', path: PATHS.billingClaims, ic: '🧾', lbl: 'My Claims', ...tiles.charts },
  { id: 'purchases', path: PATHS.myPurchases, ic: '🛒', lbl: 'My Purchases', ...tiles.upload },
  { id: 'certificate', path: PATHS.certificate, ic: '🎓', lbl: 'Certificate', ...tiles.certificate },
  { id: 'mycerts', path: PATHS.myCertificates, ic: '📎', lbl: 'My Certificates', ...tiles.myCertificates },
];
