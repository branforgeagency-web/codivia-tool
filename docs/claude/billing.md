# Medical billing workarea (moved from CLAUDE.md §5 — read only when working on billing)

Hospital billing screens (real software = Epic Resolute HB), built tab by tab from the user's screenshots since 2026-12-17.

## Status

| Area | Built | Not built yet (waiting for the user's screenshots) |
|---|---|---|
| Account tabs (`BILLING_TABS`) | Liability Buckets, Tx Inquiry | Acct Summary, Guar Summary, Coverages, Claim Info, Coding, Abstracting, Code Integration, History, System Actions, Correspondence List |
| Bucket tabs (`BUCKET_TABS`) | Overview, Follow-up, Reimbursement, Transactions, History | — |
| Actions | Transaction "Detail" window | Reverse, Transfer, Refund, Patient Refund, Remit Image, Bucket Activities, column rearranging |

`ready: false` in config = the tab shows "not built yet"; set it to `true` when the tab is registered.

## Rules (user's, always apply)

- **Separate from the coding workspace**: never import or reuse workspace code.
- **One folder per tab**; every row / cell / table / card / modal section is its own component file. Reuse `pages/billing/components/` first.
- **Nothing hard-coded in JSX**: wording in `BILLING_TEXT`, lists / columns / icons / options in `backend/src/config/billing.js` → `GET /billing/meta`.
- **Sticky left list, scrolling right detail** (`StickySplit`) wherever a list drives a detail.
- **A screenshot is only a guide**: first list everything in it (icons, brackets, tick boxes and half-ticks, sort arrows, corner icons, empty sections), web-search how the real software works, then build all of it. Report with a screenshot-vs-ours table and say which parts are our own design.
- Never use Epic's name, logo or icons in the UI; never copy names or patient data from screenshots. Demo data is invented and lives only in the seed.
- Derived figures are worked out on the server (`utils/billing*.js`), never in React.

## Access

No own role. A student with `User.billingAccess` (switch in admin Edit student, `PATCH /admin/students/:id`) keeps the normal
student sidebar plus **Claims** (`BILLING_NAV_ITEM` in StudentLayout, routes in StudentRoutes).
API: `auth(ROLES.STUDENT)` + `middlewares/billingAccess.js`.

## Backend

- `config/billing.js` — all lists and wording. Grep the constant; don't read it whole.
- `models/billingAccount.model.js` — one hospital account: patient banner, coverages, `buckets[]` (first row = bucket, rest = claim sequence; overview, followUps, balances, expected, remit, history), `transactions[]`.
- `services/billing.service.js` → `GET /billing/meta`, `/billing/accounts` (paged), `/billing/accounts/:id` (+ position / prev / next).
- `utils/billingMath.js` — variance = expected allowed − payer allowed; expected allowed = sum of lines; appeal days from `appealDeadline`; `reimbursementOf` (expected from lines, payer from `bucket.remit` (835), posted from balances).
- `utils/billingTx.js` — `txDetail` (sent as `transactions[].detail`), `bucketTransactions` (sent as `bucket.txIds`: live bucket only, no $0 charges; prebilled gets every charge), `liveBucket`.
- `utils/billingHistory.js` — `historyOf(bucket)`: newest first, label / icon from `HISTORY_TYPES`.
- Tests: `test/billingMath.test.js`, `test/billingTx.test.js`, `test/billingHistory.test.js`.
- Demo data (dev only): `npm run seed:billing -- student@x pass --demo` turns access on / creates the student and reloads the 3 demo accounts; `--demo` alone only reloads the accounts. It writes to the database in `backend/.env`.

### Data rules

- **Live bucket**: statuses with `hidden: true` (rejected / replaced) are old claims. They show only with "Show Rejected/Replaced" (`BUCKET_LIST_OPTIONS`) and never own transactions.
- **Reversal** = its own transaction: `reversalOf` = the original's `txNo`, and the original has `reversed: true`. Shown bracketed under its original, own icon, no tick box, both counted in Total.
- **System adjustment** (`system: true`) moves liability between buckets; it is not a write-off. Own section, export only.

## Frontend (`Frontend/src/pages/billing/`)

| Part | Files |
|---|---|
| Claims list | `claims/ClaimsList.jsx` (`/billing/claims`) |
| Workarea | `workarea/BillingWorkarea.jsx` (`/billing/claims/:accountId`, full screen), `workarea/shell/` (TopBar, AccountSidebar), tabs registered in `workarea/tabs/registry.js` |
| Shared pieces | `components/`: SectionCard, TabStrip, Toolbar, DataTable (select, sort, expand, pair bracket, corner, footer), StickySplit, CardStack (config cards → registry), BillingModal, ContextMenu, HoverCard, FieldGrid, MiniTable, CheckOption (`mixed` = half-tick), SegmentedButtons, SearchBox, Expander, Money, useBillingMeta, format |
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

`shared/` = pieces used by several bucket tabs: `ExpectedDetailsCard`, `ServiceLineTable` (`SERVICE_LINE_GROUPS`), `RatesCell` + `RatesLegend`
(hover card on "Payment Mechanism and Rates", from line `methods` / `extensions` → `PRICING_METHODS` / `PRICING_EXTENSIONS` / `RATE_LEGEND`).

## After building a screen

Build the frontend, run `node --test test/`, reload the demo data if the seed changed, and update the Status table above.
If a page crashes with an "undefined component" error while Vite is running, check for an empty served module:
`curl http://localhost:8080/src/...`; save the file again to fix it.
