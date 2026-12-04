# CLAUDE.md — CODIVIA (medical-coding practice platform)

Claude: this file is the project map. **Read it before exploring.** Go straight to the files named
here instead of scanning the repo, and read only the part of a big file you need (the workspace
files are 300–1000 lines). Keep this file up to date when structure or rules change (see the end).

---

## 1. What the product is

Students code real-format medical charts (ICD-10-CM, CPT, HCPCS, ICD-10-PCS, modifiers, MS-DRG) in an
Epic-like workspace, get scored with a reason per check, track progress and build a certificate and
resume. Admins upload charts, allocate them to students by department, answer physician queries and
review performance.

- **Roles: `admin`, `student`, `auditor`** (auditor re-added 2026-11-26). Admin creates auditors
  (Users page → Auditors tab) and assigns students to them **per department**; the auditor reviews
  those students' submitted charts and agrees with or adjusts the score.
- Students **self-register** at public `/auth/register`; admin "Add student" is optional.
- **Charts come only from admin upload** (`/admin/uploads`). Seed scripts are dev-only.
- Firebase was removed (2026-11-12); auth is the backend JWT API.

## 2. Repo layout

```
Frontend/   React 18 + Vite 7 SPA (plain JS/JSX, ES modules). Dev server :8080
backend/    Node 20 + Express 5 + Mongoose 9 (CommonJS). API :3000 under /api/v1
prototypes/ coder-phase1.html — old static prototype, reference only
amplify.yml AWS Amplify build of Frontend/ only (Frontend/dist)
```

## 3. Commands

| Task | Command (run inside the folder) |
|---|---|
| Frontend dev / build | `cd Frontend && npm run dev` · `npm run build` · `npm run format` (prettier) |
| Backend dev / start | `cd backend && npm run dev` (nodemon) · `npm start` |
| Backend tests | `cd backend && node --test test/` (node:test, models stubbed — no DB needed) |
| Seeds (dev) | `npm run seed:admin | seed:departments | seed:codes | seed:fees | seed:guidelines | seed:reference | seed:resume-templates | seed:charts` |
| Migration | `npm run migrate:encounter-types` (opt-in backfill) · `npm run cleanup:orphan-charts [-- --apply]` (uploaded charts with no upload; dry run by default) |
| Rebuild code data (new fiscal year) | `npm run build:msdrg -- <CMS definitions folder> <Table 5 .txt> v45` → `src/data/msdrg/` · `npm run build:pcs -- <icd10pcs_tables_YYYY.xml> <icd10pcs_definitions_YYYY.xml> 2028` → `src/data/pcs/` · `npm run build:mce -- "<Definitions of Medicare Code Edits_v_45_0.txt>" v45` → `src/data/msdrg/mce-v45.json.gz`; then add the version row (dates, source URL) in `config/msdrg.js` / `config/pcs.js` |

Env: copy `backend/.env.example` → `backend/.env`, `Frontend/.env.example` → `Frontend/.env`
(`VITE_API_BASE_URL=http://localhost:3000/api/v1`). Never commit `.env`.

## 4. Coding conventions (the full rules live in two docs — follow them exactly)

- Backend patterns: [backend/BACKEND_BOILERPLATE_PROMPT.md](backend/BACKEND_BOILERPLATE_PROMPT.md)
  (§10 = "Adding a new module" checklist).
- Frontend API patterns: [Frontend/FRONTEND_API_PROMPT.md](Frontend/FRONTEND_API_PROMPT.md)
  (ends with an "Adding a new API call" checklist).

Short version:

**Backend** — layer per feature: `config/<f>.js` (enums, limits) → `models/<f>.model.js` →
`validations/<f>.validation.js` (Joi `{params,query,body}`) → `services/<f>.service.js` (all logic,
throws `ApiError`) → `controllers/<f>.controller.js` (thin) → `routes/v1/<f>.route.js` (mounted in
`routes/v1/index.js`). Register each new file in that folder's `index.js`. No TypeScript, no classes,
no `try/catch`/`catchAsync` (Express 5 forwards async errors). Guard routes with
`auth()` / `auth(ROLES.STUDENT)` from `middlewares/auth.js`. Paged lists return
`{ results, page, limit, totalPages, totalResults }`; errors `{ code, message, details? }`.

**Frontend** — never call `fetch` or write URLs in components. Use `get/post/put/patch/del` from
`src/services/apiHelper.js` + a constant/builder from `src/services/endpoints.js` (ids through
`encodeURIComponent`, query strings in `options.params`). Page URLs live in `src/routes/paths.js`;
routes in `src/routes/AppRoutes.jsx` (lazy pages, per role). Shared data: `SessionContext`,
`StudentContext`, `AdminContext`; reference lists via `useReference()`; paged lists via `useApiList` (caches seen pages, prefetches next/prev, `pagerProps.loading` → pager spinner + rows fade; spread `{...list.pagerProps}` into `<Pagination>` to get it).
Styling: plain CSS (`src/styles/app.css`, `refinements.css` — large, grep it; workspace has
`workspace.css`), colours from `src/theme/theme.js` → CSS variables. Bootstrap Icons for icons.

**General** — keep code short, comment only the "why", match the surrounding style.

## 5. Where things are (task → files)

| Task | Look here first |
|---|---|
| Sign-in / sign-up / tokens | FE `pages/auth/Login.jsx`, `services/auth.service.js`, `tokenCookies.js`, `context/SessionContext.jsx` · BE `auth.*`, `token.service.js`, `middlewares/auth.js`, `config/users.js`, `validations/custom.validation.js` |
| **Workspace EHR shell** (2026-11-27 layout) | `workspace/ehr/` — import everything from `ehr/index.js`. `shell/` (SystemBar, PatientTabs, Storyboard, ActivityTabs, BottomBar) · `activities/` (one file per tab; **`registry.js` = tab list/order**, `when(chart)` hides a tab; WorkspacePage maps keys → screens in `views`) · `chart-review/` (`CR_TABS`, `CR_FILTERS`, `chartReviewRows`; `PreviewPane` opens below the list, or beside it when the tab sets `preview: 'right'` (Rad, Media; toolbar switch below/beside), with a drag bar; rows with `detail` show a structured form (referrals, letters, episodes, ED visits, structured results); a tab can set `tools` (own disabled toolbar buttons) and `compactFilters` (text filter behind "Filters"), e.g. Rad with modality boxes in `CR_FILTERS.rad`; a filter with `default: true` starts ticked; Rad rows carry `imaging` → `ImagingReport.jsx`; Media rows carry `file` → `MediaViewer.jsx`; only the selected tab shows its colour line); encounter rows show a wide **visit report** (`lib/visitModel.js` + `sidebar/VisitReport.jsx`), and "Display in Chart Sidebar" pins it as its own closable Visit Report tab in the right panel (`pinnedIds` in WorkspacePage, keys `pin:<row id>`) · Notes activity = `activities/NotesActivity.jsx` (note-type tabs, list by date, read-only note toolbar; shows real notes only, never `structured` rows (results, ED visits) or `copy` rows; the old `Documents.jsx` panel is no longer used there) · `sidebar/` (`SidePanel` = **Coding** · Reports · (pinned Visit Report tabs) · To Do; tab state `sideTab` in WorkspacePage; `REPORTS` list) · `ui/` (ActivityHeader, Card, KvTable, EhrTable, Note, QueryList, ReportView) · `lib/chartText.js` (names, `visitSections`, vitals, meds, dates), `lib/useDragWidth.js` (drag-resize width of the right panel, saved in localStorage). Narrow right-panel rules (E/M form stacks, entry boxes wrap, wide coding tables scroll sideways) are at the end of `ehr.css` (container query on `.ehr-sidecoding`). Old flat files in `ehr/` (Activities, MoreActivities, EhrShell, SidePanel, ChartReview, chartReviewData, ReportView) are unused leftovers |
| Workspace performance & error guards | `WorkspacePage.jsx`: the header clock is `LiveTimer` (only it ticks — never put a per-second state in the page); `docs` / `reviewRows` are `useMemo` on `chart` + `work.queries` (keep builders pure); autosave `enabled` is the `loaded` state. Sections are wrapped in `components/ui/SectionBoundary.jsx` (activity stage, side panel, Coding, Edits, Storyboard, dialogs) so one crash shows an inline message there only |
| Where the student codes | Right panel › **Coding** tab (`codingPanel` in WorkspacePage), beside Chart Review / Notes etc.; no separate Coding activity (denial charts keep a "Denial Work" activity for the claim + remit, with `DenialRight` in the panel). ADD DX, Fix, Go to fix and Alt+1–5 open it (`goCoding`). Edits/scrubber panel (acknowledge, notes, comments) sits under **To Do**. The E/M level is saved as charge line 1; its modifiers (25 / 57 / 24 / 95 …, only when needed) are typed in step 5 with every other line. NCCI: only the "E/M + procedure without 25/57" warning in `edits.js`; no PTP pair / modifier-indicator / MUE tables yet |
| Patient demographics (DOB, address, employer, contacts, code status …) | BE `config/demographics.js` (tabs, sections, labels, upload aliases) → `chart.patient.details` (Mixed, chart + chartUpload models) → sent as `chart.demographics` by `getMyChart`; read from upload files by `readChartText` |
| **Coding workspace** (student codes a chart) | `Frontend/src/pages/student/workspace/`: `WorkspacePage.jsx` (state, autosave, submit), `Sections.jsx` (tabs/steps UI), `model.js` (chart setting, steps, helpers), `edits.js` (live claim-scrubber edits), `Denial.jsx`, `Documents.jsx`, `Encoder.jsx`, `CodeEntry.jsx`, `Modals.jsx`, `Result.jsx`, `constants.js` |
| Student chart work API (autosave, defer, transfer, query, comment) | BE `routes/v1/myChart.route.js` → `myChart.controller.js` → `myChart.service.js` + `chartWork.service.js`, model `chartWork.model.js` |
| Workspace autosave / **offline safety** | FE `src/offline/` (`useDraftSync` = IndexedDB device copy + server sync + retry + keepalive on close; `RecoveryPrompt`, `SyncStatus`, `OfflineBanner`, `useUnsavedGuard`) · settings & wording BE `config/drafts.js` → `chart.draftSync` · sign-out clears device copies (`SessionContext`) |
| Submitting + **grading** | `PUT /chart-results/:chartId` → `chartResult.service.js` → `utils/gradeWork.js` (one point per check) |
| Chart data shape | `models/chart.model.js` (answerKey, keyMeta, documents, encounterType, billingType, workType, previousRecords, episodes, clinical) |
| OP/IP, billing type, Dx classes | `backend/src/config/encounter.js` · FE `workspace/model.js` (`settingOf`) |
| Work types / statuses / option lists | `config/workQueue.js`, `data/workQueueReference.data.js`, `reference.service.js` (`GET /reference/work-queue`) |
| Admin upload of charts | FE `pages/admin/Upload.jsx`, `UploadCase.jsx` · BE `chartUpload.*`, `middlewares/uploadChartFile.js` (pdf/docx/doc extraction). Publish = `publishAndSave` (validate → create chart → save upload; chart removed if the save fails). "Original file" downloads via `GET /admin/uploads/:id/file` (S3 stream, attachment; FE `get(..., { responseType: 'blob' })`) |
| Admin Charts page (browse / view / edit / delete) | FE `pages/admin/Charts.jsx` · BE `adminChart.*`; `DELETE /admin/charts/:chartId` deletes **uploaded** charts only (with upload + file, via `deleteUpload`), refused once a student submitted it |
| Upload auto-fill (file → form fields) | BE `utils/readChartText.js` (blocks `===== CHART SETUP / CHART / ORIGINAL CODING / DENIAL / ANSWER KEY =====`, repeatable `PREVIOUS RECORD` (earlier visits + their code rows, `Note Type:`), `EPISODE` and `NOTE` blocks, structured `LAB|MED|ORDER|LDA|PROC|ANES|CARD|TREATMENT|ADMIN|MEDIA` rows (config `clinicalRows` → `chart.clinical`, in CHART or a `CLINICAL DATA` block), `Label: value`, `TYPE \| CODE \| desc \| why` rows), words in `config/chartImport.js`; `importChartFile` in `chartUpload.service.js`; test `test/readChartText.test.js` |
| Admin students / departments / allocation | FE `pages/admin/*`, `pages/admin/components/*` (`AllocateForm` = per student, `DeptAllocateForm` = per dept; both have a level dropdown) · BE `adminStudent.*`, `adminDepartment.*`, `allocation.service.js`, `departmentPool.*` |
| **Coding setting (OP / IPDRG)** on the dept page | BE `config/codingSettings.js` (`settingOf`: IP = inpatient facility, everything else OP incl. IP pro-fee; labels, code sets, queue `columns` per setting) → `getMyQueue` `?setting=` (filters charts, summary, `settings` counts; picks the first setting with charts) · FE `DeptQueue.jsx` (`SettingPicker`, cells by column key, `?setting=` in URL, last pick in localStorage `cv.setting.<dept>`) ; stat `tiles` per setting (IP: DRG match rate, CMI yours vs audited from `ChartResult.ip.drg`); rows carry `queryPending` · test `test/codingSettings.test.js`. Spec "IPDRG Inpatient Mode v1.0" P1–P5 done 2026-12-03 |
| **CODIVIA Grouper (MS-DRG)** | BE `utils/msdrgGrouper.js` (`group`, `groupChart`, `drgInfo`; educational, CMS v44 logic) + data `data/msdrg/v44.json.gz` (`scripts/buildMsDrg.js`), versions / rules / wording `config/msdrg.js` → `POST /my-charts/:dept/charts/:id/group` (`groupMyChart`; assessment charts (`keyMeta.ip.mode`) return `hidden` until submitted; `getMyChart` sends `grouper`) · FE `workspace/useGrouper.js` (debounced regroup, sets `draft.drg` = grouper DRG), `Grouper.jsx` (`GrouperPanel` step 5: DRG, MDC, RW, GMLOS, impact meter, what-if PDX; `WorkingDrg` storyboard card; `SevBadge` CC/MCC on dx rows); manual DRG picker only when hidden / no data · test `test/msdrgGrouper.test.js` |
| **Inpatient score (IP rubric)** | `config/ipGrading.js` (weights DRG 25 (10 partial = same family) · PDX 20 · CC/MCC 15 · other SDx 10 · POA 10 · PCS 10 · abstract 5 · query 5) → `utils/gradeInpatient.js` (called by `gradeWork` for facility IP; checks carry `part`); answer key `keyMeta.ip` {admitType, admitSrc, queryExpected, queryWhy, mode} from upload labels in `config/chartImport.js`; saved as `ChartResult.ip` {rubric, drg: mine/key/weights/grouped}; FE `Result.jsx` `InpatientScore` · test `test/gradeInpatient.test.js` |
| **Medicare Code Editor (MCE)** | CMS lists `data/msdrg/mce-v44.json.gz` (`scripts/buildMce.js`), wording / severity `config/mce.js` → `utils/mce.js` `mceEdits` (age conflict, manifestation / unacceptable / questionable principal dx, requires secondary, delivery without outcome, wrong procedure, non-covered / limited coverage, MV >96 h vs LOS, unspecified laterality; CMS sex edit is deactivated since 10/2024) → returned as `mce` by `POST …/group` (also on assessment charts) → merged into the workspace edits in WorkspacePage · test `test/mce.test.js` |
| **Inpatient extras (real encoder parity, 2026-12-03)** | Admitting dx (`draft.abs.admitDx`, UB-04 FL 69; key `Admitting Diagnosis:` → `keyMeta.ip.admitDx`, graded in the abstract part) · `CodeSummary.jsx` (step 5, print) · `Suggestions.jsx` (CAC practice: `SUGGEST | type | code | desc | text | source` rows → `chart.clinical.suggestions`, accept / reject kept in `draft.suggest`, hidden on assessment charts) · per-code comment `dx[].note` / `pcs[].note` (`CodeNote` in Sections) · bottom bar "Cancel changes" (back to the sheet as opened) |
| **Physician query upgrades** | `config/queries.js` (number `Q-000001` via counter, templates, states pending → responded → closed) · `sendQuery` stores `number, template, drgBefore`; `POST …/queries/:queryId/close` (`closeQuery`, `drgAfter`) · FE `QueryModal` template picker, `QueryList` (Primitives) number / status / DRG impact / Close; templates + states sent with `getMyChart` |
| Queue sort / priority / productivity | `QUEUE_SORTS` in `config/codingSettings.js` (`?sort=`), columns `acct`, `priority` (upload `Priority:` → `encounter.priority`) · My Progress productivity tiles from `ChartWork.timeSpent` (`config/productivity.js`, `productivityOf` in `myProgress.service.js`) |
| **Guided ICD-10-PCS builder** | `config/pcs.js` + data `data/pcs/2027.json.gz` (`scripts/buildPcsTables.js`) → `utils/pcsTables.js` `pcsStep(prefix, date)` → `GET /codes/pcs-builder?prefix=&date=` · FE `workspace/PcsBuilder.jsx` in `PcsSection` (step 4, also date within the stay, operating physician `pcs[].surgeon`, make principal); edits in `edits.js` (date missing / outside stay, physician missing) · test `test/pcsTables.test.js` |
| **Allocation by difficulty** | `Allocation.level` (`all` default \| beginner \| moderate \| advanced, config `config/allocations.js`): range start..end counts only that level's charts in pool order. Always resolve charts via `allocationScope` / `inAllocation` / `countLevels` in `allocation.service.js` (used by `myChart.service`, `chartWork.service` findChart, `adminStudent.service`) — never a raw `position` range |
| Change a chart's difficulty | Admin Upload › Uploaded charts row dropdown → `PATCH /admin/uploads/:id/difficulty` (`setDifficulty`, chart follows). Shifts which charts level allocations cover |
| Admin Users page (Students + Auditors tabs) | FE `pages/admin/Students.jsx` (tabs, `?tab=auditors`), `pages/admin/Auditors.jsx`, `components/admin/AuditorCard.jsx`, `components/AssignStudentsForm.jsx`; Add/Edit/Status forms take `role` · BE `adminAuditor.*` (`/admin/auditors`), model `auditAssignment.model.js` (one auditor per student+dept) |
| **Auditor role** (coding audit) | FE `pages/auditor/` (`AuditStation.jsx` = dashboard, `AuditQueue.jsx`, `AuditorStudents.jsx`, `AuditReview.jsx` = worksheet + form, `AuditChart.jsx` = the student's EHR screens read-only), `layouts/AuditorLayout.jsx`, `styles/auditor.css` · BE `chartAudit.*` (`/audits`), model `chartAudit.model.js` (`reviewed`, `findings[].item`), `config/auditors.js` (finding types, priority < 80%, `AUDIT_SECTIONS` / item states / `AUDIT_RULES`), worksheet builder `utils/auditItems.js` (test `test/auditItems.test.js`) |
| Student sees audit | FE `workspace/AuditFeedback.jsx`, "Audited" tag in `DeptQueue.jsx` · data = `ChartResult.audit` |
| Physician queries (admin answers) | FE `pages/admin/Queries.jsx` · BE `adminQuery.*` |
| Code search / ICD index & notes | FE `components/code-search/FindACode.jsx`, `services/codeDb.js`, `public/data/codes/*.js` · BE `code.*`, `icd*.model.js` |
| Medicare fees (RVU) | BE `fee.*`, `scripts/seedFees.js`, data `backend/src/data/RVU26A|B|C/` |
| Student Dashboard (stat tiles, Accuracy by Department, dept cards) | FE `pages/student/Dashboard.jsx` (`DeptAccuracy`, styles `.da-*` end of `refinements.css`) · BE `getMyDepartments` in `myChart.service.js` (`statistics.deptAccuracy` = every allocated dept). The E/M · ED · inpatient quick reference (`GuidelinesPanel`) lives on the Coding Guidelines page, not the Dashboard (2026-12-02) |
| Progress / certificates / resume | `myProgress.*`, `certificate.*`, `resume.*` · FE `pages/student/Progress.jsx`, `CertificatePage.jsx`, `resume/` |
| Audit log | BE `audit.*`, `utils/auditDiff.js`, `config/auditLog.js` · FE `pages/admin/AuditLog.jsx` |
| Media (S3) | BE `media.*`, `middlewares/uploadMedia.js`, folders in `config/media.js` (`charts` = chart files, `chartMedia` = scans / photos shown to students) · FE `services/media.service.js` (`MEDIA_FOLDERS` client check) · URL added on read: `utils/chartMedia.js` |
| Outside website links (Drug Reference → Drugs.com A–Z banner) | BE `config/externalLinks.js` → sent as `externalLinks` with `GET /reference/work-queue` · FE `DrugsAzBanner` in `pages/student/DrugReference.jsx`, styles `.dr-banner` (end of `refinements.css`) |
| Role permissions (Access Control) | BE `config/modules.js` (modules, actions, `restricted` / `adminOnly` / `ownRecords` flags), `config/access.js` (`defaultPermissions`; `RolePermission` rows store overrides only), `middlewares/permission.js` (`permit(module, action)` after `auth()`), `access.*` (`GET /access`, `PATCH /access/:role/:module`) |
| Admin Activity (deferred / transferred / stuck student work) | FE `pages/admin/Activity.jsx`, sidebar badge from `ADMIN_WORK_SUMMARY` in `AdminContext` · BE `adminWork.*` (`/admin/work`: list, summary, return to student, resolve transfer, notes) |
| Admin Overview dashboard | FE `pages/admin/Overview.jsx` |
| Student Code Search / Coding Guidelines / My Charts / My Certificates pages | FE `pages/student/CodeSearch.jsx`, `CodingGuidelines.jsx` (BE `codingGuideline.*`, `GET /guidelines`), `MyCharts.jsx`, `MyCertificates.jsx` |
| Pagination speed | FE `components/ui/Pagination.jsx` + `hooks/useApiList.js` (see §4) · BE DB pool `MONGODB_MIN_POOL` / `MONGODB_MAX_POOL` in `config/env.js` → `config/db.js` (keeps Atlas connections open so parallel queries don't wait) |
| **Chart packages** (home-page pricing cards, 2026-12-04) | BE `config/packages.js` (limits, defaults, badges, sorts, currency) → `package.model.js` (soft delete `deletedAt`, `status` active/disabled, `dept` = real department) → `package.*`; admin `routes/v1/adminPackage.route.js` `/admin/packages` (+ `/meta`, `/:id/status`), public `package.route.js` `GET /packages[?dept=]`, `/packages/departments` (depts with active packs), `/packages/departments/:deptId` (no sign-in, active only; read by the separate home-page project); `dept` stores the Department id, the `department` virtual populates name / icon · FE `pages/admin/packages/` (`Packages.jsx` list of compact `PackageAdminCard.jsx` cards, sorted cheapest first; `PackageForm.jsx` with live preview; `PackageCard.jsx` = the home-page card, used by the preview popup; `packages.css`). Catalog only: buying does not unlock charts yet |
| Navigation / sidebar | FE `config/navigation.js`, `components/layout/Sidebar.jsx`. Hamburger open/close (all roles): button in `Header.jsx`, state in `DashboardLayout.jsx` (desktop slides closed, saved in localStorage `cv.sidebarOpen`; ≤820px = drawer, closes on navigate / backdrop / Esc), CSS end of `refinements.css` |

## 6. Domain rules already decided (don't re-ask, don't undo)

- Workspace must feel like **Epic charge review + denial flow**. The reference PDF contains PHI — never
  copy patient data from it. The EHR shell follows Epic's layout and workflow closely but never uses
  Epic's name, logo or icons (trade dress). Evidence linking is back (2026-12-03) in the Notes activity: select note text → "Link to code" → 📎 chips on dx / PCS rows jump to the note with the text highlighted (via Find).
- Workspace (EHR shell) colours are **mild orange** (2026-11-30), set by the `--w-*` / `--e-*` variables at the top of `ehr/ehr.css`, which also warms the app theme's text / line / background variables (`--navy`, `--ink`, `--muted`, `--line`, `--bg`) inside the workspace. No blue or slate colours in the workspace (2026-12-01): Rad / Meds tab lines are orange too; other tab colour lines (ED red, Labs green …) stay.
- Work types: `code`, `review` (charge review), `denial`, `drg` (DRG validation).
- Coding steps order (OP / professional): **E/M → CPT → HCPCS → ICD-10-CM → Modifiers & Dx link**
  (E/M first, user's choice). E/M step on **every chart with charge lines** (2026-11-30, all departments; students tick "None at this visit"); not on IP facility charts (no CPT lines).
- OP → first diagnosis is **primary** (OCG IV). IP → **principal** (OCG II). IP facility = ICD-10-PCS,
  POA, abstract, MS-DRG; IP professional = CPT/HCPCS lines, no POA. Legacy charts without
  `encounterType` derive it from the department — never write to them silently.
- **Submit is always enabled**; open edits cost marks; only a **pending physician query** blocks submit.
- Coding steps are **stacked vertically and unlock in order** (2026-11-27): E/M, CPT, HCPCS are done with a
  code or a "None at this visit" tick (`draft.noneSteps`); ICD-10-CM needs ≥1 diagnosis; Modifiers is last.
  Rules + wording: BE `config/codingSteps.js` → `chart.codingSteps`; UI `ehr/ui/StepStack.jsx`. Locks never block Submit.
  **Inpatient facility (IPDRG) uses the same stack** (2026-12-03): Abstract (admit type, point of origin, disposition) → Principal Dx (+POA) → Secondary Dx + POA (or "none") → ICD-10-PCS (or "none") → Group & Validate (MS-DRG + open edits). Step keys `abs, pdx, sdx, pcs, drg` (`IP_STEPS` in WorkspacePage); diagnosis edits (`tab: 'dx'`) open step 2 until a principal exists, then step 3; bottom bar has ADD PROC.
- Physician queries: **no auto-reply**; admin answers on `/admin/queries`; `cdiResponse` is a suggestion only.
- `chart.previousRecords` drives the workspace "Previous records" panel (admin form editor not built yet).
- **Notes follow the real EHR** (2026-11-28): each `NOTE` block = one `chart.documents` entry with `type, author, specialty, date, status` (missing ones from the visit; CHART narrative = first Progress Note `n0`); the note **type** decides the tab (`noteTabOf`): clinical notes → Notes/Trans, results / letters → their tab. Letters (letter, certificate, clearance, approval, authorization) have `recipient` (`To:`), columns Date · Letter Type · Description · From · To · Status (default Sent) and a letter-header preview. Charts without NOTE blocks work as before.
- **ED Visits follow the real EHR** (2026-11-28): one row per emergency **visit** (not documents): this visit when dept starts `ED`, POS 23, visit type "Emergency", or it has `arrival`/`acuity`; earlier visits whose title says ED/ER/Emergency or that have `arrival`/`acuity`. Fields `arrival, departure, acuity (ESI), disposition` on `encounter` and `previousRecords[]`. Columns Arrival · Departure · Chief Complaint · Acuity · ED Diagnoses · Disposition · Provider · Dept; preview = ED details + triage vitals + discharge instructions above the visit report; filters by disposition.
- **Results & orders follow the real EHR** (2026-11-28): `chart.clinical` { labs, meds, orders, ldas, procedures, anesthesia, media } → one row each in Labs (value, units, ref range, flag), Meds (dose, route, frequency, Active/Discontinued), Other Orders ("an order is not proof it was done"), LDAs (site, inserted/removed), Proc (performed by, links the op note), Anes (type, ASA, start/stop, duration), Treatments activity (`TREATMENT |` plans with sessions done/planned, status, diagnosis, approval; `ADMIN |` medicines given with start / stop / duration; current meds from `MED |` rows, else the note text), Card (study, interpretation, measurements "HR 112; EF 35%" → one row each in the preview, filters by study type), Media (each item can carry a real scan / photo: admin "Attach file" on the upload form → `POST /media-upload` folder `chartMedia` (PDF / PNG / JPG / WEBP / GIF) → `clinical.media[].file` {key …}; URL added on read by `utils/chartMedia.js`; students see it in `MediaViewer.jsx` with zoom / rotate). Rows are `structured` (not in the Notes activity); op / anesthesia notes are also listed in Proc / Anes as `copy` rows. The uploaded source file is never shown to students (it holds the answer key).
- **Episodes follow the real EHR** (2026-11-28): `chart.episodes` [{ key, name, type, status, start, end, provider, dx, note }]; a visit joins one by name (`encounter.episode`, `previousRecords[].episode`, case-insensitive). Chart Review › Episodes lists them with their linked encounters; the Episode activity opens on the episode holding this visit. Charts without episodes show one episode of all visits.
- Fee schedule: CMS RVU files → `npm run seed:fees` → `fee*` collections; the `codes` collection is untouched.
- **Auditor audits everything the student did** (2026-12-01): the worksheet (`utils/auditItems.js`) lists every code, None tick, abstract field, accepted claim edit and note, in workspace step order, next to the key; each row must be marked Agree or flagged with a finding before Complete (server-enforced, `AUDIT_RULES.reviewAll`). `ChartResult.submission.draft` keeps the workspace sheet at submit (older results fall back to `ChartWork.draft`). Shared EHR screens hide route / use-codes / new-query when those callbacks are not passed.
- Student APIs **never return answer keys** (the auditor's `/audits/:studentId/:chartId` does).
- Audits: completing one sets `ChartResult.accuracy` to the audited score (`autoAccuracy` keeps the
  automatic one); issued certificates are never revoked. An audit belongs to one submission
  (`ChartAudit.resultAt === ChartResult.at`): a resubmission drops the audit and the chart returns to
  the queue. `ChartResult.submission` / `checks` are saved on submit for the auditor and excluded from
  list reads via `ChartResult.RESULT_LIST_FIELDS`.

- **Treatments import** appends optional `instructions | orderRef` after approval on `TREATMENT` rows and optional `dx | orderRef` after the administering provider on `ADMIN` rows. Order references display as documented text.

- **Patient Outcomes** uses `chart.episodes` and documented clinical rows. Import `OUTCOME FORM | name | date | status | episode | responses`, `OUTCOME SCORE | measure | domain | date | score | scale | milestone | episode`, `OUTCOME TASK | name | due | status | assignedTo | episode | detail`, and `OUTCOME MESSAGE | subject | date | from | to | episode | body`. Add one score row per assessment date and measure to show recovery history.

- **Patient Message** reads `PATIENT MESSAGE | thread | subject | sentAt | from | to | category | body` in conversation order and `DIGITAL E/M | thread | initiatedBy | patientRelationship | period | clinician | minutes | assessment | relatedCare`. Repeat the thread identifier to group replies and associate the digital visit. Physician queries remain a separate workflow.

- **Flowsheets** reads `FLOWSHEET | group | measure | recordedAt | value | unit | recordedBy | note`. Use timestamps such as `2026-03-10T08:00` and one row per reading. Groups can include Vitals, Pain, Intake and Output, Nursing, Wounds, and Screening. Existing note-derived vitals display separately by encounter.

- **Synopsis** combines note vitals, `LAB` and `FLOWSHEET` readings with dated `MED`, `ADMIN`, `PROC`, and `TREATMENT` events. The optional `start | end` cells follow the order reference on `TREATMENT` rows. Compare a measure against a documented medication start and filter history by date.

## 7. How to work with this user (saves credits and rework)

- The user is **not a medical coder**: Claude decides the correct coding behaviour, but **states the
  plan briefly and confirms before editing** non-trivial changes.
- **Don't delete files** — disconnect/unwire features instead (remove the route/import, keep the file).
- **Keep everything dynamic**: labels, option lists, statuses, thresholds and limits come from the backend
  (`config/*.js` / reference DB via an API such as `GET /reference/work-queue`, `GET /audits/meta`), never
  hard-coded in React. Render record fields from the data, not from a fixed field list.
- Don't explore the whole repo: use §5, then `Grep` for the symbol, then read only that range.
- Don't re-read files just edited; don't run broad `ls -R`/`find` over `node_modules` or `public/data`
  (huge generated code-data files — grep them, never read whole).
- Large files: `refinements.css` (~5k lines), `WorkspacePage.jsx`, `Sections.jsx` (~1k each),
  `public/data/codes/*.js`, `backend/src/data/RVU*` — always targeted reads.
- After a backend change touching tested areas, run `node --test test/` in `backend/`.
  After a frontend change, `npm run build` in `Frontend/` catches import/syntax errors.
- Commit only when asked. Current working branch is `redesign-corrections` (earlier: `modify`, `redesign`); the
  Razorpay chart store lives on `redesign-corrections-ecom` and is not on this branch yet; main branch is `master`.
- **Chart Review tabs must match the real EHR.** When the user pastes a tab description and asks "correct? do we follow it?": answer with a short real-vs-ours table, then the plan; they then ask to implement it. Pattern: upload file line/block (`config/chartImport.js`) → chart field (Joi + both models + upload service) → rows in `chartReviewRows` (own columns, filters, preview) → test in `test/readChartText.test.js`. Show only data from the uploaded chart (derived values like anesthesia duration are fine); never invent clinical data. Test charts are made by the user; don't add sample data to the repo.

## 8. Keep this file current

When a task adds a module, route, page, rule or decision that a future session would otherwise have to
rediscover, add one line to the right section above (task map in §5, decisions in §6). Remove lines
that become wrong. Keep it short — this file is loaded on every prompt.
