# Packages, picking, Buy Charts, coupons (2026-12-28)

Read before any work on packages, purchases, chart picking, coupons or the link with the website (codivia-home).

## The flow

1. Admin sells packs by **chart count** only (`/admin/packages`, no department or difficulty).
2. A student buys a pack, on the website or on `/buy-charts` in this app (the Buy charts tab of Choose Charts; My Purchases has the same tab at `/my-purchases/buy`. Tabs with addresses: `components/ui/PageTabs.jsx`). A **coupon** is optional in both.
3. A pack becomes a **balance**; the student picks charts on `/choose-charts` from any department and level.
4. Welcome and purchase emails go out once each. A failed payment is emailed too, once per order.

## Decisions (user, 2026-12-28; don't undo)

- **5 free charts per student account, once** (2026-12-29): `FREE_CHARTS` in `config/chartPicks.js`; a `PurchaseGrant` with `free: true` whose `payment` is the student's own id (unique index), made by `giveFreeCharts` in `syncGrants` (student visit) and `syncNewPurchases` (admin pages), existing accounts too. Chosen on Choose Charts like a bought balance, no expiry, not a purchase (no email, not in Purchases). `balance.free` = the free part of `total`; free charts alone don't count as allocated (admin status, bulk allocate).
- **Only packages are sold.** Single charts, the cart and prices per chart were built, then switched off at the user's request. Kept but not wired: `CartPanel.jsx`, `cart.css`, `hooks/useCart.js`, `ChartPriceForm.jsx`, `chartPrice.*`, `adminChartPrice.route.js`, `config/chartPrices.js`.
- The welcome email holds the **login email, the password as typed at sign-up** and the sign-in link (changed by the user the same day; before: no password). It is only passed through from the sign-up request, never stored or logged; the website sends it to `/website/users/:userId/welcome`, so use https between the servers.
- **Failed payment email**: only for a failure Razorpay confirms, one per order however many tries. Closing the window without trying sends nothing. The website claims it (`home_payments.failureNotice`) and calls `/website/users/:userId/payment-failed`.
- **An added chart is final** (changed by the user the same day; before: it could be swapped until opened). The page asks first (`ConfirmDialog`); `PICKS_REMOVABLE` in `config/chartPicks.js` switches it. The page sends the balance it showed (`left`), so a repeated or outdated request adds nothing.
- Every time charts are added, the student gets an email that lists them (`chartsAddedEmail`).
- Access days start **at payment**. Buyers from before keep their charts and dates (`mode: range`).
- Admin allocation stays free and separate from the balance.
- **One payment engine**: the website's server. This backend only passes on the package and coupon; the price comes from the `packages` collection. It never talks to Razorpay and never writes `home_payments`.
- Signed-out students are sent to sign in, then back to the page they wanted (`location.state.from`).
- The gateway cannot take less than ₹1, so a 100% coupon still charges ₹1.

## When a pack ends (user, 2026-12-30; don't undo)

- Only that pack's charts lock, unless another open pack or the admin allocation also covers them. Two buys of the same package are two packs, each with its own end date. Refunded packs lock the same way.
- **My Charts** shows them as locked: `Locked` tab in the department queue (`LOCKED_TAB`, opened first when nothing else is open), count on the card; a department with only locked charts stays (`status: locked`). They count in no total.
- **Choose Charts** shows them as **Available** with "You had this before" (internal state `expired`); own filter. "Add next N" never takes them (`newCount`).
- **Unlock = choosing the chart again**: 1 chart of the balance each, never automatic after a new purchase. One: `POST /my-picks`; all of a department: `POST /my-picks/unlock` { dept, left }. Work and scores are kept. No balance → Buy charts.
- Score and audit report stay readable (`findChart(…, { allowLocked: true })`, only in `getMyReport`); coding, redo and appeals are refused.
- Charts not chosen before the end are lost (said on Choose Charts, Buy Charts, the website's purchase dialog and in the emails).
- **Reminder emails 7 days and 1 day before** (`ACCOUNT_EMAILS.packEnding`): `packReminder.service.js`, checked hourly by the running server (`index.js`), claimed in `PurchaseGrant.reminded`, so each goes out once. A pack no longer than a step skips it. On hosting that sleeps the email waits for the next wake-up.
- Tests: `test/packExpiry.test.js`.

## Where

| Part | Backend | Frontend |
|---|---|---|
| Picking + balance | `config/chartPicks.js`, `chartPick.*`, `/my-picks`; grants in `purchaseGrant.service.js` (`mode` picks / range, `charts[]`, `balanceOf`, `planGrants`) | `pages/student/ChooseCharts.jsx`, shared list `components/charts/ChartBrowser.jsx` |
| Buy Charts | `config/store.js`, `store.*`, `/store`; calls the website through `homePayment.service.js` | `pages/student/store/`, `hooks/useCheckout.js`, `services/razorpay.js` |
| Coupons (admin only) | `config/coupons.js`, `coupon.*`, `/admin/coupons` (create / edit / on-off / soft delete; uses are counted from payments). **Checked and applied only in codivia-home** `services/couponService.js` | `pages/admin/coupons/` (**hidden for now**, 2026-12-29: menu item and route commented out in `config/navigation.js`, `routes/AppRoutes.jsx`) |
| Emails | `email/account.js` (each claimed in the database first: `User.welcomeEmailedAt`, `PurchaseGrant.emailedAt`; only accounts / payments up to `ACCOUNT_EMAILS.recentDays` old) | |
| Calls from the website | `website.*`: `POST /website/users/:userId/welcome`, `/purchases`, `/payment-failed` (`websiteAuth`) | |

Tests: `chartPick`, `purchaseGrant`, `purchase`, `coupon`, `accountEmail` in `backend/test/`.

## Settings

| This backend | codivia-home server | |
|---|---|---|
| `HOME_API_URL` | | website API, e.g. `https://…/api/v1` |
| `HOME_API_KEY` | `CODIVIA_TOOL_API_KEY` | the same secret, 32+ characters. Never the partner's `INTEGRATION_API_KEY`: the holder can buy on behalf of any student |
| | `CODIVIA_TOOL_API_URL` | this backend's API |
| `APP_URL` | `CODIVIA_TOOL_URL` | this app in the browser |
| `SES_*` | | emails are off while `SES_FROM_EMAIL` is empty |

codivia-home answers are flat (`{success, message, ...data}`), not inside `data`.
