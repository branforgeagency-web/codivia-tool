const mongoose = require('mongoose');
const { BUCKET_KIND_KEYS, BUCKET_STATUS_KEYS, FOLLOWUP_STATUS_KEYS, TX_TYPES, CLAIM_EVENT_KEYS, ACCT_HISTORY_TYPE_KEYS, ACCT_HISTORY_LEVELS, ACCT_NOTE_STATUSES } = require('../config/billing');

// One hospital account (HAR) worked by a biller. The account carries its patient banner,
// coverages and liability buckets (prebilled / insurance / self-pay), each with its claims and
// history. Amounts are stored as numbers in dollars; credits are negative, as on the account.

const money = { type: Number, default: 0 };

const amounts = {
  charges: money,
  priorCredits: money,
  payments: money,
  adjustments: money,
  transferOut: money,
  balance: money,
};

const claimRowSchema = new mongoose.Schema(
  {
    status: { type: String, enum: BUCKET_STATUS_KEYS, default: 'created' },
    form: { type: String, default: '' }, // E-UB, E-1500, Paper UB …
    lastClaim: { type: Date, default: null },
    invoice: { type: String, default: '' },
    payer: { type: String, default: '' },
    ...amounts,
  },
  { _id: true }
);

const historySchema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    type: { type: String, default: '' }, // HISTORY_TYPES key
    event: { type: String, default: '' }, // own name; empty = the type's label
    detail: { type: String, default: '' },
    user: { type: String, default: '' },
    icon: { type: String, default: '' }, // bootstrap icon name
    link: { type: Boolean, default: false }, // event name shown as a link
    amount: { type: Number, default: null },
    balanceAfter: { type: Number, default: null }, // bucket balance once the action was done
    statusAfter: { type: String, enum: [...BUCKET_STATUS_KEYS, ''], default: '' },
  },
  { _id: true }
);

// A variance to work (underpayment, denial …) with the payer's figures behind it.
const followUpSchema = new mongoose.Schema(
  {
    kind: { type: String, default: '' }, // Underpayment, Denial …
    status: { type: String, enum: FOLLOWUP_STATUS_KEYS, default: 'created' },
    amount: money, // variance amount when the payer figures are missing; else worked out on read
    created: { type: Date, default: null },
    appealDeadline: { type: Date, default: null },
    owningArea: { type: String, default: '' },
    owningUser: { type: String, default: '' },
    invoice: { type: String, default: '' },
    source: { type: String, default: '' }, // Payment Received
    icn: { type: String, default: '' }, // payer's internal control number
    dateReceived: { type: Date, default: null },
    hasPayment: { type: Boolean, default: false },
    hasRemitImage: { type: Boolean, default: false },
    summary: {
      expectedBilled: { type: Number, default: null },
      expectedAllowed: { type: Number, default: null },
      payerBilled: { type: Number, default: null },
      payerAllowed: { type: Number, default: null },
      denied: { type: Number, default: null },
      patResp: { type: Number, default: null },
    },
    payments: {
      type: [{ at: Date, payer: { type: String, default: '' }, amount: money, detail: { type: String, default: '' } }],
      default: [],
    },
  },
  { _id: true }
);

// One claim line with what the contract expects for it.
const serviceLineSchema = new mongoose.Schema(
  {
    line: { type: Number, default: 1 },
    revCode: { type: String, default: '' },
    hcpcs: { type: String, default: '' },
    codeSystem: { type: String, default: '' }, // CPT®, HCPCS
    mods: { type: [String], default: [] },
    svcDate: { type: Date, default: null },
    qty: { type: Number, default: 1 },
    billed: money,
    allowed: { type: Number, default: null }, // expected allowed
    mechanism: { type: String, default: '' }, // Outpatient
    rates: { type: [String], default: [] }, // rate lines under the mechanism
    methods: { type: [String], default: [] }, // PRICING_METHODS keys (hover legend)
    extensions: { type: [String], default: [] }, // PRICING_EXTENSIONS numbers
    note: { type: String, default: '' },
  },
  { _id: true }
);

// What the payer's remittance (835) said about one payment: header facts, claim-level amounts
// and the service lines with their adjustments (group code + reason code). Not allowed, patient
// responsibility, remit code totals and posting actions are worked out on read.
const remitAdjustmentSchema = new mongoose.Schema(
  { group: { type: String, default: 'CO' }, code: { type: String, default: '' }, amount: money },
  { _id: false }
);
const paymentDetailSchema = new mongoose.Schema(
  {
    method: { type: String, default: '' }, // check, eft, card, cash
    origin: { type: String, default: '' }, // era, manual, lockbox
    paymentInvoice: { type: String, default: '' },
    checkAmount: { type: Number, default: null }, // whole check (may cover other claims)
    reference: { type: String, default: '' }, // check / trace number
    icn: { type: String, default: '' },
    comment: { type: String, default: '' },
    amounts: {
      billed: { type: Number, default: null },
      allowed: { type: Number, default: null },
      denied: { type: Number, default: null },
      insWriteOff: { type: Number, default: null },
      deductible: { type: Number, default: null },
      coinsurance: { type: Number, default: null },
      copay: { type: Number, default: null },
      nonCovered: { type: Number, default: null },
    },
    lines: {
      type: [
        {
          revCode: { type: String, default: '' },
          hcpcs: { type: String, default: '' },
          mods: { type: [String], default: [] },
          svcDate: { type: Date, default: null },
          billed: money,
          allowed: money,
          eobAmt: { type: Number, default: null },
          paid: money,
          adjustments: { type: [remitAdjustmentSchema], default: [] },
          remarks: { type: [String], default: [] }, // RARC remark codes
        },
      ],
      default: [],
    },
    repostedFrom: { type: String, default: '' }, // original transaction when reposted
  },
  { _id: false }
);

// One transaction posted to the hospital account (Tx Inquiry): a charge, payment, refund or
// adjustment. Credits are negative. A reversal keeps the original (reversed: true).
const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: TX_TYPES, required: true },
    svcDate: { type: Date, default: null },
    postDate: { type: Date, default: null },
    depDate: { type: Date, default: null }, // deposit date (payments)
    revCode: { type: String, default: '' }, // UB-04 revenue code
    revDesc: { type: String, default: '' }, // its standard (NUBC) description
    hcpcs: { type: String, default: '' },
    codeSystem: { type: String, default: '' }, // CPT®, HCPCS
    procCode: { type: String, default: '' }, // charge / payment / adjustment procedure code
    procDesc: { type: String, default: '' },
    qty: { type: Number, default: 1 },
    amount: money,
    payer: { type: String, default: '' },
    source: { type: String, default: '' }, // e.g. check / EFT number
    bucketKind: { type: String, enum: [...BUCKET_KIND_KEYS, ''], default: '' },
    txNo: { type: Number, default: null }, // transaction number shown and linked by reversals
    reversed: { type: Boolean, default: false }, // an original that a reversal cancelled
    reversalOf: { type: Number, default: null }, // on a reversal: txNo of the transaction it cancels
    system: { type: Boolean, default: false }, // system adjustment: moves liability between buckets
    detail: { type: paymentDetailSchema, default: undefined }, // payments / refunds / adjustments
  },
  { _id: true }
);

// The claim behind an insurance bucket as the claim system keeps it (Claim Edit screen).
const claimSchema = new mongoose.Schema(
  {
    formName: { type: String, default: '' }, // claim form (837I / UB) definition
    formId: { type: String, default: '' },
    pos: { type: String, default: '' }, // place of service
    location: { type: String, default: '' },
    department: { type: String, default: '' },
    clpId: { type: String, default: '' }, // claim processing record
    cevId: { type: String, default: '' }, // claim edit (scrubber) record
    definition: { type: String, default: '' }, // payer's claim definition (CDF)
    submittedLines: { type: String, default: '' },
    demand: { type: Boolean, default: false }, // sent on demand instead of in the nightly run
    queue: { type: String, default: '' },
    bucketId: { type: String, default: '' },
    authNo: { type: String, default: '' }, // UB-04 FL 63
    dx: { type: [String], default: [] }, // ICD-10-CM, principal first (FL 67)
    admitHour: { type: String, default: '' },
    admitType: { type: String, default: '' }, // FL 14
    admitSrc: { type: String, default: '' }, // FL 15
    dischargeStatus: { type: String, default: '' }, // FL 17
    attending: { npi: { type: String, default: '' }, last: { type: String, default: '' }, first: { type: String, default: '' } },
    claimErrors: { type: [{ code: String, message: String, at: Date }], default: [] }, // open claim errors
    events: {
      type: [{ at: { type: Date, required: true }, type: { type: String, enum: CLAIM_EVENT_KEYS, required: true }, comment: { type: String, default: '' }, user: { type: String, default: '' } }],
      default: [],
    },
  },
  { _id: false }
);

const bucketSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: BUCKET_KIND_KEYS, required: true },
    claimType: { type: String, default: '' }, // "UB Claim"
    tob: { type: String, default: '' }, // type of bill, e.g. 131
    fromDate: { type: Date, default: null },
    toDate: { type: Date, default: null },
    claimClass: { type: String, default: '' },
    rows: { type: [claimRowSchema], default: [] }, // first row = this bucket; then the claim sequence
    overview: {
      title: { type: String, default: '' }, // "Primary Claim [Outstanding]"
      variance: { type: String, default: '' }, // "Open Variance" → shows the warning mark
      accepted: { type: Date, default: null },
      received: { type: Date, default: null },
      channel: { type: String, default: '' }, // E-UB
      payerLine: { type: String, default: '' },
      appealDeadline: { type: Date, default: null }, // payer's last day to appeal; days left are counted on read
    },
    followUps: { type: [followUpSchema], default: [] },
    balances: {
      charges: money,
      priorCredits: money,
      payments: money,
      refunds: money,
      contractual: money,
      otherAdj: money,
    },
    expected: {
      allowed: { type: Number, default: null },
      billed: { type: Number, default: null },
      notAllowed: { type: Number, default: null },
      contract: { type: String, default: '' },
      form: { type: String, default: '' }, // UB / 1500, shown as "Invoice #… (UB)"
      asOf: { type: Date, default: null },
      lines: { type: [serviceLineSchema], default: [] },
    },
    associatedInvoices: { type: [String], default: [] },
    // What the payer's remittance (835) said for this claim; the rest of Reimbursement Summary is worked out.
    remit: {
      billed: { type: Number, default: null },
      allowed: { type: Number, default: null },
      denied: { type: Number, default: null },
      patResp: { type: Number, default: null },
      writeOffFrom: { type: String, enum: ['expected', 'payer', 'manual', ''], default: '' },
    },
    history: { type: [historySchema], default: [] },
    claim: { type: claimSchema, default: undefined },
  },
  { _id: true }
);

const coverageSchema = new mongoose.Schema(
  {
    rank: { type: Number, default: 1 },
    payer: { type: String, required: true },
    payerId: { type: String, default: '' }, // payer number shown as [335]
    planId: { type: String, default: '' }, // health plan id (UB-04 FL 51)
    address: { type: [String], default: [] }, // claim mailing address lines
    phone: { type: String, default: '' },
    finClass: { type: String, default: '' }, // Commercial, Medicare, Medicaid …
    plan: { type: String, default: '' },
    subscriberId: { type: String, default: '' },
    memberId: { type: String, default: '' },
    group: { type: String, default: '' },
    effectiveFrom: { type: Date, default: null },
    effectiveTo: { type: Date, default: null },
    verifyStatus: { type: String, default: '' }, // E-Verified
    verifiedAt: { type: Date, default: null },
  },
  { _id: true }
);

// One Account History entry kept on the account (notes, account / guarantor activities, workqueue
// and system actions). Payments, adjustments and bucket events are worked out from the account.
const accountHistorySchema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    type: { type: String, enum: ACCT_HISTORY_TYPE_KEYS, required: true },
    noteType: { type: String, default: '' }, // General, Letter, Collection, Claim …
    summary: { type: String, default: '' },
    detail: { type: String, default: '' }, // full note text, shown when the row is opened
    user: { type: String, default: '' },
    level: { type: String, enum: [...Object.keys(ACCT_HISTORY_LEVELS), ''], default: '' }, // empty = the type's level
    priority: { type: Boolean, default: false },
    status: { type: String, enum: ACCT_NOTE_STATUSES.filter((x) => x.key !== 'both').map((x) => x.key), default: 'active' },
    expiresAt: { type: Date, default: null },
  },
  { _id: true }
);

const billingAccountSchema = new mongoose.Schema(
  {
    accountNo: { type: String, required: true, unique: true, trim: true },
    patient: {
      name: { type: String, default: '' },
      mrn: { type: String, default: '' },
      sex: { type: String, default: '' },
      dob: { type: Date, default: null },
    },
    finClass: { type: String, default: '' }, // Contract, Medicare …
    accountClass: { type: String, default: '' }, // Outpatient, Inpatient …
    accountStatus: { type: String, default: '' }, // "BILLED [Outsrc]"
    encounter: {
      type: { type: String, default: '' }, // Ambulatory Surgery
      date: { type: Date, default: null },
      location: { type: String, default: '' },
      dischargeDept: { type: String, default: '' },
    },
    balances: { prebilled: money, insurance: money, selfPay: money },
    coverages: { type: [coverageSchema], default: [] },
    guarantor: { name: { type: String, default: '' }, id: { type: String, default: '' } },
    notifDate: { type: Date, default: null },
    openedAt: { type: Date, default: null }, // hospital account created (guarantor note filters)
    closedAt: { type: Date, default: null }, // hospital account closed; null = still open
    flags: { type: [{ label: String, value: String, tone: String }], default: [] },
    buckets: { type: [bucketSchema], default: [] },
    transactions: { type: [transactionSchema], default: [] },
    history: { type: [accountHistorySchema], default: [] },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  },
  { timestamps: true }
);

billingAccountSchema.index({ createdAt: -1 });

module.exports = mongoose.model('BillingAccount', billingAccountSchema);
