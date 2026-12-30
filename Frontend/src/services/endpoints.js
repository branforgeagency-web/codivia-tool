// Routes are relative to VITE_API_BASE_URL, which includes /api/v1.
export const LOGIN = '/auth/login';
export const REGISTER = '/auth/register';
export const REFRESH_TOKENS = '/auth/refresh-tokens';
export const LOGOUT = '/auth/logout';
export const LOGOUT_ALL = '/auth/logout-all';
export const ME = '/auth/me';
export const SSO = '/auth/sso'; // one-click sign-in ticket from the ThoughtFlows portal
export const HEALTH = '/health';
export const USERS = '/users';
export const USER_BY_ID = (id) => `${USERS}/${encodeURIComponent(id)}`;
export const ACCESS = '/access';
export const ACCESS_PERMISSION = (role, module) =>
  `${ACCESS}/${encodeURIComponent(role)}/${encodeURIComponent(module)}`;
export const CODING_GUIDELINES = '/guidelines';
// Reference PDFs (folders per code set), every signed-in role.
export const GUIDELINE_LIBRARY = `${CODING_GUIDELINES}/library`; // GET { counts: { [set]: { folders, files } }, text }
export const GUIDELINE_LIBRARY_SET = (set) => `${GUIDELINE_LIBRARY}/${encodeURIComponent(set)}`; // GET folders with files
export const GUIDELINE_FILE = (folderId, fileId) =>
  `${CODING_GUIDELINES}/files/${encodeURIComponent(folderId)}/${encodeURIComponent(fileId)}`; // GET pdf, ?download=true
// Admin: Guideline Library
export const ADMIN_GUIDELINE_LIBRARY = '/admin/guideline-library';
export const ADMIN_GUIDELINE_META = `${ADMIN_GUIDELINE_LIBRARY}/meta`; // GET sets, limits, fileTypes, text
export const ADMIN_GUIDELINE_FOLDERS = `${ADMIN_GUIDELINE_LIBRARY}/folders`; // GET ?set= · POST { set, name }
export const ADMIN_GUIDELINE_FOLDER = (id) => `${ADMIN_GUIDELINE_FOLDERS}/${encodeURIComponent(id)}`; // PATCH { name } · DELETE
export const ADMIN_GUIDELINE_FILES = (id) => `${ADMIN_GUIDELINE_FOLDER(id)}/files`; // POST multipart files[]
export const ADMIN_GUIDELINE_FILES_BULK_DELETE = (id) => `${ADMIN_GUIDELINE_FILES(id)}/bulk-delete`; // POST { fileIds: [] }
export const ADMIN_GUIDELINE_FILE = (id, fileId) => `${ADMIN_GUIDELINE_FILES(id)}/${encodeURIComponent(fileId)}`; // DELETE
export const DEPARTMENT_POOLS = '/department-pools';
export const RESUMES = '/resumes';
export const RESUME = (resumeId) => `${RESUMES}/${encodeURIComponent(resumeId)}`;
export const RESUME_PHOTO_UPLOAD = `${RESUMES}/photo`;
export const RESUME_PHOTO = (resumeId) => `${RESUME(resumeId)}/photo`;
export const RESUME_TEMPLATE_CATALOG = `${RESUMES}/templates`;
// Department records (name, icon, group, code sets, chartCount). Not paged: a few dozen rows.
export const DEPARTMENTS = '/departments';
export const DEPARTMENT = (key) => `${DEPARTMENTS}/${encodeURIComponent(key)}`;
// Department form options: groups and code sets ({ groups: [{key,label}], elements: [{key,label}] })
export const DEPARTMENTS_META = `${DEPARTMENTS}/meta`;
// Student My Charts: the signed-in student's allocated departments + stat tiles (student only)
export const MY_CHARTS = '/my-charts';
// Choose Charts: spend a bought chart balance (student only)
export const STORE = '/store'; // Buy Charts: GET packages, balance, wording
export const STORE_QUOTE = `${STORE}/quote`; // POST { packageId, couponCode? } → { quote }
export const STORE_ORDERS = `${STORE}/orders`; // POST same body → { checkout, payment }
export const STORE_ORDER = (orderId) => `${STORE_ORDERS}/${encodeURIComponent(orderId)}`; // GET → { payment }
export const STORE_ORDER_ATTEMPTS = (orderId) => `${STORE_ORDER(orderId)}/attempts`; // POST { outcome, code?, reason? }
export const STORE_VERIFY = `${STORE}/verify`; // POST Razorpay's signed answer → { payment }
export const MY_PICKS = '/my-picks'; // GET balance, packs, departments, limits; POST { charts }
export const MY_PICK_CHARTS = `${MY_PICKS}/charts`; // GET ?dept=&disease=&level=&state=&search=&page=&limit=
export const MY_PICK_NEXT = `${MY_PICKS}/next`; // POST { dept, disease, level, count }
export const MY_PICK_UNLOCK = `${MY_PICKS}/unlock`; // POST { dept, left }: every locked chart of a department
export const MY_PICK = (chartId) => `${MY_PICKS}/${encodeURIComponent(chartId)}`; // DELETE an unopened chart
export const MY_PROGRESS = '/my-progress';
// A student's saved chart scores: { results: { chartId: {...} } }
export const CHART_RESULTS = '/chart-results';
export const CHART_RESULT = (chartId) => `${CHART_RESULTS}/${encodeURIComponent(chartId)}`; // PUT: submit a coded chart (server scores it)
export const CERTIFICATES = '/certificates';
// Files the student uploads (AAPC, educational): GET list + limits, POST multipart "file".
export const MY_CERTIFICATES = '/my-certificates';
export const MY_CERTIFICATE = (id) => `${MY_CERTIFICATES}/${encodeURIComponent(id)}`; // DELETE
export const MY_CERTIFICATE_FILE = (id) => `${MY_CERTIFICATE(id)}/file`; // GET the file (blob)
// Student chart queue + one chart to code (no answer keys)
export const MY_DEPT_CHARTS = (deptKey) => `/my-charts/${encodeURIComponent(deptKey)}/charts`;
export const MY_CHART = (deptKey, chartId) => `${MY_DEPT_CHARTS(deptKey)}/${encodeURIComponent(chartId)}`;
// The signed-in student's work on one chart: GET/PUT (autosave), defer, transfer, physician query, comment
export const MY_CHART_WORK = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/work`;
export const MY_CHART_DEFER = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/defer`;
export const MY_CHART_TRANSFER = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/transfer`;
export const MY_CHART_QUERIES = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/queries`;
export const MY_CHART_COMMENTS = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/comments`;
export const MY_CHART_REQUEST_AUDIT = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/request-audit`; // POST: Submit to Audit
export const MY_CHART_AUDIT_REPORT = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/audit-report`; // GET { subject, html, sentAt } once the auditor sent it
export const MY_CHART_AI_REVIEWS =(deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/ai-reviews`; // GET history + button state · POST run one AI analysis
export const MY_CHART_APPEAL = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/appeal`; // POST { items: [{ finding, reason }] }
export const MY_CHART_PAUSE_AUDIT = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/pause-audit`; // POST: take it back from the audit to correct it
export const MY_CHART_REDO = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/redo`; // POST: new attempt (old one kept in history)
export const MY_CHART_QUERY_CLOSE = (deptKey, chartId, queryId) => `${MY_CHART_QUERIES(deptKey, chartId)}/${encodeURIComponent(queryId)}/close`;
export const MY_CHART_GROUP = (deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/group`; // inpatient MS-DRG grouper
export const MY_CHART_SESSION =(deptKey, chartId) => `${MY_CHART(deptKey, chartId)}/session`; // denial: accept correction
// Reference lists for the workspace and admin upload (dispositions, POA, MS-DRGs, remit codes …)
export const REFERENCE_WORK_QUEUE = '/reference/work-queue';
// ICD-10-CM tabular notes for a code and its parents (Excludes1, Use additional code …)
export const CODE_PCS_BUILDER = '/codes/pcs-builder'; // guided ICD-10-PCS: next valid character
export const codePcsRef = (part) => `/codes/pcs-ref/${encodeURIComponent(part)}`; // PCS index | guidelines | definitions | bodyPart | device | substance | aggregation
export const CODE_PCS_BOOK = '/codes/pcs-book'; // GET ?prefix= '' | 1-3 chars → sections, body systems, operations, or one table
export const CODE_BROWSE = '/codes/browse'; // Code Search menu (code sets → tools) + ICD-10-CM book chapters
export const ICD_BOOK_CHAPTER = (n) => `/codes/icd-book/chapters/${encodeURIComponent(n)}`;
export const ICD_BOOK_SECTION = (id) => `/codes/icd-book/sections/${encodeURIComponent(id)}`;
export const ICD_BUILDER = '/codes/icd-builder'; // GET ?at= '' | ch:N | sec:ID | code → next step of the guided ICD-10-CM builder
export const ICD_BOOK_FIND = (code) => `/codes/icd-book/find/${encodeURIComponent(code)}`; // → { section, chapter, code }
export const CODE_NOTES = (code) => `/codes/notes/${encodeURIComponent(code)}`;
export const FEE_RVU = '/fees/rvu'; // GET ?codes=99214,20610 — Medicare fee schedule (active CMS release)
// Public (no sign-in): active departments with charts, for the sign-in page
export const PUBLIC_DEPARTMENTS = '/departments/public';
// Admin Departments page + Manage allocation (admin only)
export const ADMIN_DEPARTMENTS = '/admin/departments';
export const DEPARTMENT_ALLOCATIONS = (deptKey) => `${ADMIN_DEPARTMENTS}/${encodeURIComponent(deptKey)}/allocations`;
export const DEPARTMENT_ALLOCATION = (deptKey, userId) =>
  `${DEPARTMENT_ALLOCATIONS(deptKey)}/${encodeURIComponent(userId)}`;
// Systems + diseases inside a department: GET ?dept= (both) · POST { dept, name, system } · PATCH { name, system } · DELETE (admin only)
export const ADMIN_DISEASES = '/admin/diseases';
export const ADMIN_SYSTEMS = '/admin/systems'; // POST { dept, name }
export const ADMIN_SYSTEM = (systemId) => `${ADMIN_SYSTEMS}/${encodeURIComponent(systemId)}`; // PATCH { name } · DELETE
export const ADMIN_DISEASE = (diseaseId) => `${ADMIN_DISEASES}/${encodeURIComponent(diseaseId)}`;
// Admin Browse Charts (admin only)
export const ADMIN_CHARTS = '/admin/charts';
export const ADMIN_CHART_DEPARTMENTS = `${ADMIN_CHARTS}/departments`;
export const ADMIN_CHART = (chartId) => `${ADMIN_CHARTS}/${encodeURIComponent(chartId)}`;
// Admin Students page + Manage Access (admin only)
export const ADMIN_STUDENTS = '/admin/students';
export const ADMIN_STUDENT = (userId) => `${ADMIN_STUDENTS}/${encodeURIComponent(userId)}`;
export const ADMIN_STUDENT_ALLOCATIONS = (userId) => `${ADMIN_STUDENT(userId)}/allocations`;
export const ADMIN_STUDENT_STATUS = (userId) => `${ADMIN_STUDENT(userId)}/status`; // PATCH { status: 'active' | 'disabled' }
export const ADMIN_STUDENTS_BULK = `${ADMIN_STUDENTS}/bulk-allocate`;
// Admin Upload page: uploaded charts, draft → published (admin only)
// Admin Physician Queries: students' CDI queries, answered by the admin (no automatic reply)
export const ADMIN_QUERIES = '/admin/queries'; // GET ?status=pending|answered|all&search=&page=
export const ADMIN_QUERIES_PENDING = `${ADMIN_QUERIES}/pending-count`; // GET { pending } — sidebar badge
export const ADMIN_QUERY_ANSWER = (workId, queryId) => `${ADMIN_QUERIES}/${encodeURIComponent(workId)}/${encodeURIComponent(queryId)}/answer`; // POST { answer }
// Admin Chart Activity: what students do inside charts (deferred, transferred, in progress, done)
export const ADMIN_WORK = '/admin/work'; // GET ?status=attention|deferred|transferred|in_progress|done|all&dept=&queue=&search=&page=
export const ADMIN_WORK_SUMMARY = `${ADMIN_WORK}/summary`; // GET { deferred, transferred, attention } — sidebar badge
export const ADMIN_AUDIT = '/admin/audit'; // GET ?category=&actor=&action=&from=&to=&search=&page= — Audit Log page
export const ADMIN_WORK_RETURN = (workId) => `${ADMIN_WORK}/${encodeURIComponent(workId)}/return`; // POST { note? }
export const ADMIN_WORK_RESOLVE = (workId) => `${ADMIN_WORK}/${encodeURIComponent(workId)}/resolve`; // POST { verdict: 'correct'|'incorrect', note? }
export const ADMIN_WORK_NOTES =(workId) => `${ADMIN_WORK}/${encodeURIComponent(workId)}/notes`; // POST { text }
export const ADMIN_UPLOADS = '/admin/uploads';
export const ADMIN_UPLOADS_NEXT_MRN = `${ADMIN_UPLOADS}/next-mrn`; // GET { mrn } the next saved chart will get
export const ADMIN_UPLOADS_EXTRACT = `${ADMIN_UPLOADS}/extract`;
export const ADMIN_UPLOADS_BULK = `${ADMIN_UPLOADS}/bulk`; // POST reviewed charts into one department; a result per chart
export const ADMIN_UPLOADS_BULK_EXTRACT = `${ADMIN_UPLOADS_BULK}/extract`; // POST one file → its charts (nothing saved)
export const ADMIN_UPLOAD = (uploadId) => `${ADMIN_UPLOADS}/${encodeURIComponent(uploadId)}`;
export const ADMIN_UPLOAD_STATUS = (uploadId) => `${ADMIN_UPLOAD(uploadId)}/status`;
export const ADMIN_UPLOAD_DIFFICULTY = (uploadId) => `${ADMIN_UPLOAD(uploadId)}/difficulty`;
export const ADMIN_UPLOAD_DEPARTMENT = (uploadId) => `${ADMIN_UPLOAD(uploadId)}/department`;
// The upload's original file as a download (Blob): get(..., { responseType: 'blob' }).
export const ADMIN_UPLOAD_FILE = (uploadId) => `${ADMIN_UPLOAD(uploadId)}/file`;

// S3 media storage. POST multipart/form-data: file=<file>, folder=charts
// -> { key, url, name, size, mimeType, folder }. Use uploadMedia() in services/media.service.js.
export const MEDIA_UPLOAD = '/media-upload';

// Admin Users → Auditors tab (admin only): auditor accounts + which students they audit, per department
export const ADMIN_AUDITORS = '/admin/auditors'; // GET ?status=all|assigned|unassigned|disabled&search=&page= · POST { name, email, password }
export const ADMIN_AUDITOR = (userId) => `${ADMIN_AUDITORS}/${encodeURIComponent(userId)}`; // PATCH { name?, email?, password? } · DELETE
export const ADMIN_AUDITOR_STATUS = (userId) => `${ADMIN_AUDITOR(userId)}/status`; // PATCH { status }
export const ADMIN_AUDITOR_ASSIGNMENTS = (userId) => `${ADMIN_AUDITOR(userId)}/assignments`; // GET ?dept= · PUT { dept, students: [uid] }

// Chart packages (home-page pricing cards). Admin: list / create / edit / enable-disable / soft delete.
export const ADMIN_PACKAGES = '/admin/packages'; // GET ?status=all|active|disabled&search=&sortBy=&order=&page= · POST
export const ADMIN_PACKAGES_META = `${ADMIN_PACKAGES}/meta`; // GET form options: filters, sorts, limits, defaults, badges, currency
export const ADMIN_PACKAGE = (id) => `${ADMIN_PACKAGES}/${encodeURIComponent(id)}`; // GET · PATCH (changed fields) · DELETE (soft)
export const ADMIN_PACKAGE_STATUS = (id) => `${ADMIN_PACKAGE(id)}/status`; // PATCH { status: active|disabled }
export const ADMIN_CHART_PRICES = '/admin/chart-prices'; // Off since 2026-12-28 (route not mounted). GET · PUT { prices: { beginner, moderate, advanced }, accessDays }
export const ADMIN_COUPONS = '/admin/coupons'; // GET ?state=&search=&page=&limit= · POST
export const ADMIN_COUPONS_META = `${ADMIN_COUPONS}/meta`; // GET types, states, limits, wording
export const ADMIN_COUPON = (id) => `${ADMIN_COUPONS}/${encodeURIComponent(id)}`; // PATCH (changed fields) · DELETE (soft)
export const ADMIN_COUPON_STATUS = (id) => `${ADMIN_COUPON(id)}/status`; // PATCH { isActive }
export const PUBLIC_PACKAGES = '/packages'; // GET (no sign-in) active packages for the home page

// Coding audit (auditor only): assigned students' submitted charts
export const AUDITS = '/audits';
export const AUDIT_META = `${AUDITS}/meta`; // GET labels, options, thresholds and limits (statuses, findingTypes, keyGroups …)
export const AUDIT_SUMMARY = `${AUDITS}/summary`; // GET dashboard tiles
export const AUDIT_STUDENTS = `${AUDITS}/students`; // GET ?search=&dept=&page=
export const AUDIT_QUEUE = `${AUDITS}/queue`; // GET ?status=pending|draft|completed|all&student=&dept=&priority=&search=&page=
export const AUDIT = (studentId, chartId) => `${AUDITS}/${encodeURIComponent(studentId)}/${encodeURIComponent(chartId)}`; // GET · PUT { resultAt, verdict, finalAccuracy, findings, feedback, complete }
export const AUDIT_APPEAL = (studentId, chartId) => `${AUDIT(studentId, chartId)}/appeal`; // PUT { decisions: [{ finding, decision, reply }], finalAccuracy }
export const AUDIT_FINALIZE = (studentId, chartId) => `${AUDIT(studentId, chartId)}/finalize`; // POST: Verify & complete
export const AUDIT_REPORT = (studentId, chartId) => `${AUDIT(studentId, chartId)}/report`; // GET preview { to, subject, html, sentAt, sends, canSend, reason } · POST email it to the student
export const AUDIT_AI_REVIEWS =(studentId, chartId) => `${AUDIT(studentId, chartId)}/ai-reviews`; // GET the student's AI analyses (read only)

// Package purchases made on the home site (read-only; the home app records the Razorpay payments).
export const ADMIN_PURCHASES = '/admin/purchases'; // GET ?search=&packageId=&state=all|active|expired|refunded&page=&limit=
export const ADMIN_PURCHASES_META = `${ADMIN_PURCHASES}/meta`; // GET states, filters, purchased packages, wording
export const ADMIN_STUDENT_PURCHASES = (userId) => `${ADMIN_STUDENT(userId)}/purchases`; // GET one user's purchases
export const MY_PURCHASES = '/my-purchases'; // GET the signed-in student's purchases

// ---- Medical billing (biller role) ----
export const BILLING_META = '/billing/meta'; // GET tabs, toolbar, bucket kinds/columns/statuses, wording
export const BILLING_DASHBOARD = '/billing/dashboard'; // GET { totals, balances, statuses, payers, attention }
export const BILLING_ACCOUNTS = '/billing/accounts'; // GET ?search=&page=&limit= (My Claims list)
export const BILLING_CLAIM = (accountId, invoice) => `/billing/accounts/${encodeURIComponent(accountId)}/claims/${encodeURIComponent(invoice)}`; // GET Claim Edit view
export const BILLING_ACCOUNT = (accountId) => `${BILLING_ACCOUNTS}/${encodeURIComponent(accountId)}`; // GET { account, position }
