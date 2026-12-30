const mongoose = require('mongoose');
const httpStatus = require('../utils/httpStatus');
const ApiError = require('../utils/ApiError');
const { escapeRegex } = require('../utils/codeText');
const { BillingAccount } = require('../models');
const B = require('../config/billing');
const { linesAllowed, varianceOf, varianceKind, daysLeft, reimbursementOf } = require('../utils/billingMath');
const { txDetail, bucketTransactions, liveBucket } = require('../utils/billingTx');
const { historyOf } = require('../utils/billingHistory');
const { accountHistoryOf } = require('../utils/billingAccountHistory');
const { claimOf } = require('../utils/billingClaim');
const { dashboardOf } = require('../utils/billingDashboard');

const ACTIVE = Object.freeze({ status: 'active' });
const ORDER = Object.freeze({ createdAt: -1, _id: -1 });
const DASHBOARD_FIELDS = 'accountNo patient.name balances buckets.kind buckets.rows buckets.followUps';
const LIST_FIELDS = 'accountNo patient.name encounter coverages buckets.kind buckets.rows.status buckets.rows.payer balances accountStatus';

const getMeta = () => ({
  tabs: B.BILLING_TABS,
  defaultTab: B.BILLING_DEFAULT_TAB,
  toolbar: B.BILLING_TOOLBAR,
  bucketKinds: B.BUCKET_KINDS,
  bucketColumns: B.BUCKET_COLUMNS,
  bucketStatuses: B.BUCKET_STATUSES,
  bucketTabs: B.BUCKET_TABS,
  overview: B.BUCKET_OVERVIEW,
  followUp: B.BUCKET_FOLLOWUP,
  followUpStatuses: B.FOLLOWUP_STATUSES,
  serviceLineGroups: B.SERVICE_LINE_GROUPS,
  bucketListOptions: B.BUCKET_LIST_OPTIONS,
  historyCategories: B.HISTORY_CATEGORIES,
  historyTypes: B.HISTORY_TYPES,
  historyPeriods: B.HISTORY_PERIODS,
  historyFacts: B.HISTORY_FACTS,
  bucketHistory: B.BUCKET_HISTORY,
  acctHistoryTypes: B.ACCT_HISTORY_TYPES,
  acctHistoryColumns: B.ACCT_HISTORY_COLUMNS,
  acctNoteStatuses: B.ACCT_NOTE_STATUSES,
  acctNoteExclusions: B.ACCT_NOTE_EXCLUSIONS,
  acctNoteLookups: B.ACCT_NOTE_LOOKUPS,
  acctHistoryDetail: B.ACCT_HISTORY_DETAIL,
  invoiceMenu: B.INVOICE_MENU,
  claimStates: B.CLAIM_STATES,
  claimEdit: B.CLAIM_EDIT,
  ub04: B.UB04,
  carc: B.CARC,
  rarc: B.RARC,
  acctHistoryRowActions: B.ACCT_HISTORY_ROW_ACTIONS,
  acctHistoryWindow: B.ACCT_HISTORY_WINDOW,
  acctHistory: B.ACCT_HISTORY,
  pricingMethods: B.PRICING_METHODS,
  pricingExtensions: B.PRICING_EXTENSIONS,
  rateLegend: B.RATE_LEGEND,
  sideBalances: B.SIDE_BALANCES,
  coverageFields: B.COVERAGE_FIELDS,
  balanceGroups: B.BALANCE_GROUPS,
  summaryGroups: B.SUMMARY_GROUPS,
  txOptions: B.TX_OPTIONS,
  txActions: B.TX_ACTIONS,
  txTypeIcons: B.TX_TYPE_ICONS,
  txSections: B.TX_SECTIONS,
  txChargeGroups: B.TX_CHARGE_GROUPS,
  reimbursement: B.BUCKET_REIMBURSEMENT,
  reimbursementGroups: B.REIMBURSEMENT_GROUPS,
  writeOffSources: B.WRITE_OFF_SOURCES,
  txMenuItems: B.TX_MENU_ITEMS,
  txRowMenu: B.TX_ROW_MENU,
  txDetailSections: B.TX_DETAIL_SECTIONS,
  txSummaryFields: B.TX_SUMMARY_FIELDS,
  paymentAmountFields: B.PAYMENT_AMOUNT_FIELDS,
  paymentActions: B.PAYMENT_ACTIONS,
  txLineColumns: B.TX_LINE_COLUMNS,
  contractualCalc: B.CONTRACTUAL_CALC,
  finClassFields: B.FIN_CLASS_FIELDS,
  remitGroups: B.REMIT_GROUPS,
  dashboard: B.BILLING_DASHBOARD,
  certificate: B.BILLING_CERTIFICATE,
  purchases: B.BILLING_PURCHASES,
  text: B.BILLING_TEXT,
  currency: B.BILLING_CURRENCY,
  limits: B.BILLING_LIMITS,
});

const totalBalance = (a) => Object.values(a.balances || {}).reduce((s, v) => s + (Number(v) || 0), 0);

// The live insurance claim (not a rejected / replaced one) tells the list what the account is waiting on.
const listRow = (a) => {
  const ins = liveBucket(a, 'insurance');
  const first = ins && ins.rows && ins.rows[0];
  return {
    id: String(a._id),
    accountNo: a.accountNo,
    patient: a.patient?.name || '',
    encounter: a.encounter?.type || '',
    serviceDate: a.encounter?.date || null,
    payer: first?.payer || a.coverages?.[0]?.payer || '',
    status: first?.status || 'created',
    accountStatus: a.accountStatus || '',
    balance: totalBalance(a),
  };
};

const searchFilter = (search) => {
  if (!search) return { ...ACTIVE };
  const rx = new RegExp(escapeRegex(search), 'i');
  return {
    ...ACTIVE,
    $or: [{ accountNo: rx }, { 'patient.name': rx }, { 'buckets.rows.invoice': rx }, { 'buckets.rows.payer': rx }, { 'coverages.payer': rx }],
  };
};

const queryAccounts = async ({ search = '', page = 1, limit = B.BILLING_LIMITS.defaultLimit }) => {
  const filter = searchFilter(search);
  const [docs, totalResults] = await Promise.all([
    BillingAccount.find(filter).select(LIST_FIELDS).sort(ORDER).skip((page - 1) * limit).limit(limit).lean(),
    BillingAccount.countDocuments(filter),
  ]);
  return {
    results: docs.map(listRow),
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(totalResults / limit)),
    totalResults,
  };
};

// Derived figures, as a real billing system shows them: expected allowed from the claim lines,
// each variance from expected vs payer allowed (and its kind from the sign), appeal days left.
const withFigures = (bucket, now) => {
  const lineTotal = linesAllowed(bucket.expected?.lines);
  const expected = { ...(bucket.expected || {}), allowed: lineTotal ?? bucket.expected?.allowed ?? null };
  if (expected.allowed != null && expected.billed != null) expected.notAllowed = Math.round((expected.billed - expected.allowed) * 100) / 100;
  const followUps = (bucket.followUps || []).map((f) => {
    const v = varianceOf(f.summary);
    const amount = v ?? f.amount;
    return { ...f, amount, kind: f.kind || varianceKind(amount, B.VARIANCE_KINDS), appealDays: daysLeft(f.appealDeadline, now) };
  });
  return { ...bucket, expected, followUps, history: historyOf(bucket), reimbursement: reimbursementOf(bucket), overview: { ...(bucket.overview || {}), appealDays: daysLeft(bucket.overview?.appealDeadline, now) } };
};

// One account for the workarea, with its place in the list ("4 of 9 Accounts") and the
// neighbours the toolbar arrows open.
const getAccount = async (accountId) => {
  if (!mongoose.isValidObjectId(accountId)) throw new ApiError(httpStatus.NOT_FOUND, 'Account not found');
  const account = await BillingAccount.findOne({ _id: accountId, ...ACTIVE }).lean();
  if (!account) throw new ApiError(httpStatus.NOT_FOUND, 'Account not found');
  const ids = (await BillingAccount.find(ACTIVE).select('_id').sort(ORDER).lean()).map((d) => String(d._id));
  const at = ids.indexOf(String(account._id));
  const { __v, ...rest } = account;
  return {
    account: {
      ...rest,
      buckets: (rest.buckets || []).map((b) => ({ ...withFigures(b, new Date()), txIds: bucketTransactions(b, account).map((t) => String(t._id)) })),
      transactions: (rest.transactions || []).map((t) => ({ ...t, detail: txDetail(t, account) })),
      history: accountHistoryOf(account),
      id: String(account._id), totalBalance: totalBalance(account) },
    position: { index: at + 1, total: ids.length, prev: ids[at - 1] || null, next: ids[at + 1] || null },
  };
};

// One claim of an account for the Claim Edit screen, found by its invoice number.
const getClaim = async (accountId, invoice) => {
  if (!mongoose.isValidObjectId(accountId)) throw new ApiError(httpStatus.NOT_FOUND, 'Account not found');
  const account = await BillingAccount.findOne({ _id: accountId, ...ACTIVE }).lean();
  if (!account) throw new ApiError(httpStatus.NOT_FOUND, 'Account not found');
  const claim = claimOf(account, invoice);
  if (!claim) throw new ApiError(httpStatus.NOT_FOUND, B.CLAIM_EDIT.text.notFound);
  return { claim };
};

// Figures of the biller's dashboard, over every account in My Claims.
const getDashboard = async () => dashboardOf(await BillingAccount.find(ACTIVE).select(DASHBOARD_FIELDS).sort(ORDER).lean(), new Date());

module.exports = { getMeta, getDashboard, queryAccounts, getAccount, getClaim };
