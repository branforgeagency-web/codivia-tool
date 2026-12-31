# Medical billing workarea (moved from CLAUDE.md §5 — read only when working on billing)

Hospital billing screens (real software = Epic Resolute HB), built tab by tab from the user's screenshots since 2026-12-17.

## Status

| Area | Built | Not built yet (waiting for the user's screenshots) |
|---|---|---|
| Account tabs (`BILLING_TABS`) | Liability Buckets, Tx Inquiry, History (Account History) | Acct Summary, Guar Summary, Coverages, Claim Info, Coding, Abstracting, Code Integration, System Actions, Correspondence List |
| Bucket tabs (`BUCKET_TABS`) | Overview, Follow-up, Reimbursement, Transactions, History | — |
| Claim Edit tabs (`CLAIM_EDIT.tabs`) | Summary, Paper Image (UB-04), History | Electronic Image (837); Edit Claim Lines, Claim Actions items, Help |
| Actions | Transaction "Detail" window; Invoice # menu (Copy Invoice, View Claim → Claim Edit) | Reverse, Transfer, Refund, Patient Refund, Remit Image, Bucket Activities, column rearranging |

`ready: false` in config = the tab shows "not built yet"; set it to `true` when the tab is registered. A tab's `title` (e.g. "Account History") replaces its label in the heading.

## Rules (user's, always apply)

- **Separate from the coding workspace**: never import or reuse workspace code.
- **One folder per tab**; every row / cell / table / card / modal section is its own component file. Reuse `pages/billing/components/` first.
- **Nothing hard-coded in JSX**: wording in `BILLING_TEXT`, lists / columns / icons / options in `backend/src/config/billing.js` → `GET /billing/meta`.
- **Sticky left list, scrolling right detail** (`StickySplit`) wherever a list drives a detail.
- **A screenshot is only a guide**: first list everything in it (icons, brackets, tick boxes and half-ticks, sort arrows, corner icons, empty sections), web-search how the real software works, then build all of it. Report with a screenshot-vs-ours table and say which parts are our own design.
- Never use Epic's name, logo or icons in the UI; never copy names or patient data from screenshots. Demo data is invented and lives only in the seed.
- Derived figures are worked out on the server (`utils/billing*.js`), never in React.

## Access and the biller's own menu (user, 2026-12-30)

No own role. A student with `User.billingAccess` (switch in admin Edit student, `PATCH /admin/students/:id`) is a **biller**
and gets **only** billing screens: Dashboard, My Claims, My Purchases, Certificate, My Certificates (own uploads, the coders' page `pages/student/MyCertificates.jsx`; also on the profile) (`BILLER_NAV`, `layouts/BillerLayout.jsx`, `BillerRoutes`)
plus My Profile. Never show coding data here: SessionContext loads no departments, charts, scores or code lists for a biller, and any coding
address opens the billing dashboard. Coding data is kept and comes back when the switch is turned off.

| Page | Files | Notes |
|---|---|---|
| Dashboard | `dashboard/` · `GET /billing/dashboard` → `utils/billingDashboard.js` · config `BILLING_DASHBOARD` | live insurance claims only; open follow-ups by nearest appeal deadline · test `billingDashboard.test.js` |
| My Purchases | `purchases/` · `GET /my-purchases` → `purchaseService.myPurchases` | only payments with `packageSnapshot.dept` = `BILLING_DEPT`. No Buy tab: every package on sale is a coding chart pack. **Waiting: how billing packages are sold** |
| Certificate | `certificate/` · `GET /certificates` | `Certificate.kind` coding / billing: billers see only billing, coders only coding. Sample: sidebar "Preview test certificate" (`CertificatePreviewButton`, development only, shared with coders). The website's `/verify-certificate` is one page for both kinds. **Nothing issues a billing certificate yet**: waits for the AI audit |

**Next: AI audit of billing work** (the user will send the prompt); it needs the student's work on a claim to be saved first (the API is read only).
API: `auth(ROLES.STUDENT)` + `middlewares/billingAccess.js`.

## Backend

- `config/billing.js` — all lists and wording. Grep the constant; don't read it whole.
- `models/billingAccount.model.js` — one hospital account: patient banner, coverages, `buckets[]` (first row = bucket, rest = claim sequence; overview, followUps, balances, expected, remit, history), `transactions[]`.
- `services/billing.service.js` → `GET /billing/meta`, `/billing/accounts` (paged), `/billing/accounts/:id` (+ position / prev / next).
- `utils/billingMath.js` — variance = expected allowed − payer allowed; expected allowed = sum of lines; appeal days from `appealDeadline`; `reimbursementOf` (expected from lines, payer from `bucket.remit` (835), posted from balances).
- `utils/billingTx.js` — `txDetail` (sent as `transactions[].detail`), `bucketTransactions` (sent as `bucket.txIds`: live bucket only, no $0 charges; prebilled gets every charge), `liveBucket`.
- `utils/billingHistory.js` — `historyOf(bucket)`: newest first, label / icon from `HISTORY_TYPES`.
- `utils/billingAccountHistory.js` — `accountHistoryOf(account)` (sent as `account.history`): stored `account.history` entries (notes, activities, WQ, system, audit, accesses) + payments / adjustments (Pmt and Adjs, user from `ACCT_HISTORY.txUsers`) + every bucket event (followUpNote → Follow-up Activities, user category → Bucket Activities, rest → Bucket Sys Acts). Entries carry kind, level label, priority / status / expiry (notes only), `system` (user starts with `ACCT_HISTORY_SYSTEM_USERS`).
- Tests: `test/billingMath.test.js`, `test/billingTx.test.js`, `test/billingHistory.test.js`, `test/billingAccountHistory.test.js`.
- Demo data (dev only): `npm run seed:billing -- student@x pass --demo` turns access on / creates the student and reloads the 3 demo accounts; `--demo` alone only reloads the accounts. It writes to the database in `backend/.env`.

### Data rules

- **Live bucket**: statuses with `hidden: true` (rejected / replaced) are old claims. They show only with "Show Rejected/Replaced" (`BUCKET_LIST_OPTIONS`) and never own transactions.
- **Reversal** = its own transaction: `reversalOf` = the original's `txNo`, and the original has `reversed: true`. Shown bracketed under its original, own icon, no tick box, both counted in Total.
- **System adjustment** (`system: true`) moves liability between buckets; it is not a write-off. Own section, export only.
- **Transaction detail fields**: no payer on the transaction → an insurance bucket's own payer; self-pay → the guarantor (`guarantorOnPayment`), Posted To = bucket (`postedToBucket`). A full denial (allowed 0, denied > 0) gets no underpayment action. Remark / reason meanings: `RARC`, `CARC` (sent as `meta.rarc` / `meta.carc`). Demo transactions cover: ERA payment, reversed ERA, $0 denial ERA, insurance refund + reversal, patient copay + refund, portal card payment + refund, admin / secondary / system adjustments.

## Frontend (`Frontend/src/pages/billing/`)

| Part | Files |
|---|---|
| Claims list | `claims/ClaimsList.jsx` (`/billing/claims`) |
| Workarea | `workarea/BillingWorkarea.jsx` (`/billing/claims/:accountId`, full screen), `workarea/shell/` (TopBar, AccountSidebar), tabs registered in `workarea/tabs/registry.js` |
| Shared pieces | `components/`: SectionCard, TabStrip, Toolbar, DataTable (select, sort, expand, pair bracket, corner, footer), StickySplit, CardStack (config cards → registry), BillingModal, ContextMenu, HoverCard, FieldGrid, MiniTable, CheckOption (`mixed` = half-tick), SegmentedButtons, SearchBox, Expander, Money, useBillingMeta, format |
| Shared form pieces | `LookupList` (numbered picked values + lookup row), `RadioGroup`, `SectionBoundary` (re-export of the app error guard); DataTable `groupOf` = heading row when the value changes (days) |
| Styles | `billing.css`, prefix `bl-`. The app's global `input` rule is reset there for check boxes |

**Tx Inquiry** (`tabs/tx-inquiry/`): `TxSections.jsx` is shared with the bucket Transactions tab; logic in `txModel.js`.
Sections `TX_SECTIONS` ("Show Adjustments Separately" swaps separate / combined), charge Group by `TX_CHARGE_GROUPS`, select, filters, CSV export.
Clicking a payment / refund / adjustment date opens `TxRowMenu` (`TX_ROW_MENU`, `TX_MENU_ITEMS`) → `detail/TxDetailModal` ("Details for Transaction":
header band, first / prev / next / last, Expand All; sections per type `TX_DETAIL_SECTIONS` → one file each in `detail/sections/`).

**Liability Buckets** (`tabs/liability-buckets/`): list = `BucketKindCard` → `BucketGroup` (claim line) → `BucketEntry`; an open follow-up colours the row and adds `FollowUpFlag`.
Opening one shows `BucketDetail`, screens registered in `bucketScreens.js` (`BucketCard.jsx` is unused):

| Bucket tab | Folder | Notes |
|---|---|---|
| Overview | `overview/cards/` | one file per card, keyed by `meta.overview`; Recent History = `recent` types, "View Full History" opens History |
| Follow-up | `follow-up/` | variance list (Show All adds resolved, `FOLLOWUP_STATUSES`) + cards keyed by `meta.followUp` |
| Reimbursement | `reimbursement/` | summary from `bucket.reimbursement` + expected details |
| Transactions | `transactions/` | `TxSections` limited to `bucket.txIds`; option start state `bucketDefault` |
| History | `history/` | `historyModel.js`; filters from `HISTORY_CATEGORIES` / `HISTORY_TYPES` (`off` = unticked at start; the grouping is our own choice) / `HISTORY_PERIODS` |

**Account History** (`tabs/history/`, config `ACCT_HISTORY*` / `ACCT_NOTE_*`): `AccountHistory.jsx` (applied filter + draft; the draft is applied by Apply or by collapsing Filters; Restore = starting filters; Combine / Separate works at once), logic in `accountHistoryModel.js` (note filters touch notes only; exclusions by key). `filters/`: HistoryFilterCard (collapsed header = "Showing n of 19 types; Note filters applied"), EntryDateRange (bad range blocks Apply), ActivityTypeGrid (19 types, Select All / Deselect All / Notes Only), NoteFilterLookups, NoteOptions (status + exclusions), FilterActions. `list/`: SeparateSections (a section per ticked type, empty ones say so), CombinedHistory (one "History" list with day headings), HistorySection ("n of m loaded", Show Details, Load More past `pageSize`, date sort), HistoryTable / HistoryCell / HistoryRowDetail (opened row = the full text with line breaks kept, facts from `ACCT_HISTORY_DETAIL`, icons `RowActions` from `ACCT_HISTORY_ROW_ACTIONS`: note icon → `HistoryEntryWindow` (`ACCT_HISTORY_WINDOW`), arrow = not built). Show / Hide Details opens only rows with more to show (`hasDetails`; fields marked `context` such as status don't count). Each section sits in its own `SectionBoundary`. The real tab's dropdown arrow ("His..▾") is not built: what it lists was not visible.

`shared/` = pieces used by several bucket tabs: `ExpectedDetailsCard`, `ServiceLineTable` (`SERVICE_LINE_GROUPS`), `RatesCell` + `RatesLegend`
(hover card on "Payment Mechanism and Rates", from line `methods` / `extensions` → `PRICING_METHODS` / `PRICING_EXTENSIONS` / `RATE_LEGEND`).

## Claim Edit (`pages/billing/claim-edit/`)

Route `/billing/claims/:accountId/claim/:invoice` (`billingClaimPath`, own full-screen page like the workarea), opened from the bucket list's Invoice # (`liability-buckets/InvoiceLink.jsx`, menu `INVOICE_MENU`). API `GET /billing/accounts/:id/claims/:invoice` → `utils/billingClaim.js` `claimOf` (finds the insurance bucket by invoice; state from bucket status / events → `CLAIM_STATES`; events `CLAIM_EVENT_TYPES`; System values; `ub` = every UB-04 value; lines = posted charges grouped by rev code + HCPCS + date, $0 charges left out). Data: `bucket.claim` (claimSchema: form, CLP / CEV ids, definition, queue, bucket id, auth #, dx, admit fields, attending, `claimErrors` (not `errors`: reserved in Mongoose), events), coverage `planId` / `address` / `phone`, facility `BILLING_FACILITY` (invented). FE: `ClaimEdit.jsx` (state: tab, errors panel, maximize, search focus), `shell/` (ActivityTab, ClaimRail, ClaimHeader, ClaimToolbar, ClaimSearch = Search Claim Values over `claimSearch.js`, picks open the tab and mark the value via `useFocusMark`, ClaimErrorsPanel), `tabs/` (registry; `summary/` ClaimSummaryCard, RecentHistoryCard, SystemCard + SystemGroup; `paper-image/` PaperToolbar (pages, zoom, fit) + `ub04/` one file per form block, captions `UB04.fl`; `history/`). Styles `claimEdit.css` (`bl-ce-`, form `ub-`). Test `test/billingClaim.test.js`.

## After building a screen

Build the frontend, run `node --test test/`, reload the demo data if the seed changed, and update the Status table above.
If a page crashes with an "undefined component" error while Vite is running, check for an empty served module:
`curl http://localhost:8080/src/...`; save the file again to fix it.
