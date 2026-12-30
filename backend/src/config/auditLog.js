// Audit log: every change an admin makes (students, allocations, charts, uploads, departments,
// chart work). Entries are written once and never edited or deleted from the app.

// Groups shown as tabs on the Audit Log page.
const AUDIT_CATEGORIES = Object.freeze([
  { key: 'students', label: 'Students' },
  { key: 'allocations', label: 'Allocations' },
  { key: 'charts', label: 'Charts' },
  { key: 'departments', label: 'Departments' },
  { key: 'work', label: 'Chart work' },
  { key: 'auditors', label: 'Auditors & audits' },
  { key: 'packages', label: 'Packages & prices' },
  { key: 'coupons', label: 'Coupons' },
  { key: 'guidelines', label: 'Guideline library' },
]);
const AUDIT_CATEGORY_KEYS = Object.freeze(AUDIT_CATEGORIES.map((c) => c.key));

// action key -> { category, label }. The key is what is stored on each entry.
const AUDIT_ACTIONS = Object.freeze({
  'student.create': { category: 'students', label: 'Added student' },
  'student.update': { category: 'students', label: 'Edited student' },
  'student.disable': { category: 'students', label: 'Disabled student' },
  'student.enable': { category: 'students', label: 'Enabled student' },
  'student.delete': { category: 'students', label: 'Deleted student' },

  'allocation.student': { category: 'allocations', label: 'Set student allocations' },
  'allocation.bulk': { category: 'allocations', label: 'Bulk allocated' },
  'allocation.department': { category: 'allocations', label: 'Saved department allocations' },
  'allocation.set': { category: 'allocations', label: 'Set allocation' },
  'allocation.remove': { category: 'allocations', label: 'Removed allocation' },

  'chart.edit': { category: 'charts', label: 'Edited chart' },
  'chart.delete': { category: 'charts', label: 'Deleted chart' },
  'chart.encounterType': { category: 'charts', label: 'Changed encounter type' },
  'upload.create': { category: 'charts', label: 'Uploaded chart' },
  'upload.bulk': { category: 'charts', label: 'Bulk uploaded charts' },
  'upload.update': { category: 'charts', label: 'Edited upload' },
  'upload.publish': { category: 'charts', label: 'Published chart' },
  'upload.unpublish': { category: 'charts', label: 'Moved chart to draft' },
  'upload.delete': { category: 'charts', label: 'Deleted upload' },

  'department.create': { category: 'departments', label: 'Created department' },
  'department.update': { category: 'departments', label: 'Edited department' },
  'department.delete': { category: 'departments', label: 'Deleted department' },
  'system.create': { category: 'departments', label: 'Created system' },
  'system.update': { category: 'departments', label: 'Renamed system' },
  'system.delete': { category: 'departments', label: 'Deleted system' },
  'disease.create': { category: 'departments', label: 'Created disease' },
  'disease.update': { category: 'departments', label: 'Edited disease' },
  'disease.delete': { category: 'departments', label: 'Deleted disease' },

  'query.answer': { category: 'work', label: 'Answered physician query' },
  'work.return': { category: 'work', label: 'Returned chart to student' },
  'work.resolve': { category: 'work', label: 'Resolved transfer' },
  'work.note': { category: 'work', label: 'Added note' },

  'auditor.create': { category: 'auditors', label: 'Added auditor' },
  'auditor.update': { category: 'auditors', label: 'Edited auditor' },
  'auditor.disable': { category: 'auditors', label: 'Disabled auditor' },
  'auditor.enable': { category: 'auditors', label: 'Enabled auditor' },
  'auditor.delete': { category: 'auditors', label: 'Deleted auditor' },
  'auditor.assign': { category: 'auditors', label: 'Assigned students to auditor' },
  'audit.complete': { category: 'auditors', label: 'Completed chart audit' },
  'audit.appeal': { category: 'auditors', label: 'Answered student appeal' },
  'audit.finalize': { category: 'auditors', label: 'Verified and completed an audit' },
  'audit.report': { category: 'auditors', label: 'Sent audit report to student' },

  'package.create': { category: 'packages', label: 'Created package' },
  'package.update': { category: 'packages', label: 'Edited package' },
  'package.disable': { category: 'packages', label: 'Disabled package' },
  'package.enable': { category: 'packages', label: 'Enabled package' },
  'package.delete': { category: 'packages', label: 'Deleted package' },

  'coupon.create': { category: 'coupons', label: 'Created coupon' },
  'coupon.update': { category: 'coupons', label: 'Edited coupon' },
  'coupon.disable': { category: 'coupons', label: 'Disabled coupon' },
  'coupon.enable': { category: 'coupons', label: 'Enabled coupon' },
  'coupon.delete': { category: 'coupons', label: 'Deleted coupon' },

  'guideline.folder.create': { category: 'guidelines', label: 'Created guideline folder' },
  'guideline.folder.rename': { category: 'guidelines', label: 'Renamed guideline folder' },
  'guideline.folder.delete': { category: 'guidelines', label: 'Deleted guideline folder' },
  'guideline.files.upload': { category: 'guidelines', label: 'Uploaded guideline PDFs' },
  'guideline.file.remove': { category: 'guidelines', label: 'Removed guideline PDF' },
  'guideline.files.remove': { category: 'guidelines', label: 'Removed guideline PDFs (bulk)' },
});
const AUDIT_ACTION_KEYS = Object.freeze(Object.keys(AUDIT_ACTIONS));

const AUDIT_LIMITS = Object.freeze({ summary: 300, search: 100, defaultLimit: 20, maxLimit: 100 });

module.exports = { AUDIT_CATEGORIES, AUDIT_CATEGORY_KEYS, AUDIT_ACTIONS, AUDIT_ACTION_KEYS, AUDIT_LIMITS };
