// DEV ONLY. Turns on billing access (Claims in the sidebar) for a student, creating the student
// when the email is new, and, with --demo, adds a few made-up hospital accounts so the billing
// workarea has something to open until the admin upload for billing exists. Every name, number
// and payer below is invented.
//   npm run seed:billing -- student@example.com "Str0ng!Pass" [--demo]
// (the password is only used when the student is created)
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { ROLES } = require('../config/roles');
const { PASSWORD_POLICY, isStrongPassword } = require('../config/passwordPolicy');
const { User, BillingAccount } = require('../models');
const { userService } = require('../services');

const d = (s) => new Date(`${s}T12:00:00Z`);
const at = (s) => new Date(s);

const seedBiller = async (email, password) => {
  if (!email) return console.log('No email given: no student changed.');
  const found = await User.findOne({ email: email.toLowerCase(), deletedAt: null });
  if (found) {
    if (found.role !== ROLES.STUDENT) throw new Error(`${email} is not a student (${found.role})`);
    found.billingAccess = true;
    await found.save();
    return console.log(`Billing access on: ${email}`);
  }
  if (!isStrongPassword(password || '')) throw new Error(`Password: ${PASSWORD_POLICY.message}`);
  await userService.createUser({ name: 'Demo Biller', email, password, role: ROLES.STUDENT, billingAccess: true });
  console.log(`Student created with billing access: ${email}`);
};

// Charges of the demo visit: revenue code (standard NUBC description), CPT/HCPCS, how many
// charge transactions, total quantity, total amount. Totals 9,893.17 over 19 charges.
const CHARGES = [
  ['0300', 'LABORATORY - GENERAL', '89051', 'CELL COUNT MISC BODY FLUID', 1, 1, 404],
  ['0301', 'LABORATORY - CHEMISTRY', '82784', 'ASSAY IGA/IGD/IGG/IGM EACH', 2, 2, 286],
  ['0302', 'LABORATORY - IMMUNOLOGY', '86356', 'MONONUCLEAR CELL ANTIGEN', 1, 1, 322],
  ['0311', 'LABORATORY PATHOLOGICAL - CYTOLOGY', '88112', 'CYTOPATH CELL ENHANCE TECH', 1, 1, 84],
  ['0331', 'RADIOLOGY - THERAPEUTIC - CHEMOTHERAPY - INJECTED', '96413', 'CHEMO IV INFUSION 1 HR', 1, 1, 2192],
  ['0360', 'OPERATING ROOM SERVICES - GENERAL', '29881', 'KNEE ARTHROSCOPY/SURGERY', 2, 2, 4834],
  ['0370', 'ANESTHESIA - GENERAL', '01400', 'ANESTH OPEN/ARTHRS KNEE JNT', 2, 2, 434],
  ['0510', 'CLINIC - GENERAL', 'G0463', 'HOSPITAL OUTPT CLINIC VISIT', 1, 1, 0],
  ['0636', 'DRUGS REQUIRING SPECIFIC IDENTIFICATION - DRUGS REQUIRING DETAILED CODING', 'J2405', 'ONDANSETRON HCL INJECTION', 5, 21, 292.17],
  ['0710', 'RECOVERY ROOM - GENERAL', '', 'RECOVERY ROOM PER 15 MIN', 3, 35, 1045],
];
const EXPECTED_ALLOWED = 6432.67;
const round2 = (n) => Math.round(n * 100) / 100;

// One transaction per charge: quantity and amount split evenly, the last one takes the cents left.
const chargeTx = (date) =>
  CHARGES.flatMap(([revCode, revDesc, hcpcs, procDesc, count, qty, amount], i) =>
    Array.from({ length: count }, (_, k) => {
      const last = k === count - 1;
      const q = last ? qty - Math.floor(qty / count) * (count - 1) : Math.floor(qty / count);
      const a = last ? round2(amount - round2(amount / count) * (count - 1)) : round2(amount / count);
      return { type: 'charge', svcDate: d(date), postDate: d(date), revCode, revDesc, hcpcs, codeSystem: hcpcs ? (/^[A-Z]/.test(hcpcs) ? 'HCPCS' : 'CPT®') : '', procCode: `${3000 + i * 10 + k}`, procDesc, qty: q, amount: a, bucketKind: 'insurance' };
    })
  );

// Claim lines (one per revenue code) with the contract's expected allowed, spread by billed amount.
const expectedLines = (date) => {
  const billed = CHARGES.reduce((s, c) => s + c[6], 0);
  let left = EXPECTED_ALLOWED;
  return CHARGES.map(([revCode, , hcpcs, , , qty, amount], i) => {
    const allowed = i === CHARGES.length - 1 ? round2(left) : round2((amount / billed) * EXPECTED_ALLOWED);
    left -= allowed;
    return {
      line: i + 1, revCode, hcpcs, codeSystem: hcpcs ? (/^[A-Z]/.test(hcpcs) ? 'HCPCS' : 'CPT®') : '', svcDate: d(date), qty, billed: amount, allowed, mechanism: 'Outpatient',
      ...(amount ? { rates: ['67% Billed, and', 'Prc Ext - HB XR PRC - Lesser Of Terms Or Total Billed Amount'], methods: ['pctBilled', 'prcExt'], extensions: ['41374'] } : { rates: ['Not Paid (packaged into the visit)'], methods: ['notPaid'] }),
      note: i === 0 ? 'Paid at contractual rate, which is the lesser of contractual and 100% of charges. Total pmt for all lines paid so far is less than 100% of claim billed amount.' : '',
    };
  });
};

// The payer's remittance (835) lines for the demo payment: drugs (0636) not covered, the rest
// allowed at one rate; every line's not-allowed part is a CO-45 contractual adjustment.
const PAYER_ALLOWED = 5035.64;
const remitLines = (date) => {
  const paidLines = CHARGES.filter((c) => c[0] !== '0636');
  const base = paidLines.reduce((s, c) => s + c[6], 0);
  let left = PAYER_ALLOWED;
  return CHARGES.map(([revCode, , hcpcs, , , , billed]) => {
    const paid = revCode !== '0636';
    const isLast = paid && paidLines[paidLines.length - 1][0] === revCode;
    const allowed = !paid ? 0 : isLast ? round2(left) : round2((billed / base) * PAYER_ALLOWED);
    if (paid) left -= allowed;
    const notAllowed = round2(billed - allowed);
    return { revCode, hcpcs, svcDate: d(date), billed, allowed, paid: allowed, adjustments: notAllowed ? [{ group: 'CO', code: '45', amount: notAllowed }] : [] };
  });
};

// The payer's first remittance, later reversed when the claim was reprocessed: deductible and
// coinsurance on the arthroscopy line (PR 1 / PR 2) and the drug bundled into it (CO 97).
const DEDUCTIBLE = 250;
const firstRemitLines = (date) =>
  remitLines(date).map((l) => {
    if (l.revCode === '0636') return { ...l, adjustments: [{ group: 'CO', code: '97', amount: l.billed }], remarks: ['M15'] };
    if (l.revCode !== '0360') return l;
    const coins = round2((l.allowed - DEDUCTIBLE) * 0.2);
    return { ...l, paid: round2(l.allowed - DEDUCTIBLE - coins), adjustments: [...l.adjustments, { group: 'PR', code: '1', amount: DEDUCTIBLE }, { group: 'PR', code: '2', amount: coins }], remarks: ['N130'] };
  });
const firstRemit = (date) => {
  const lines = firstRemitLines(date);
  const pr = (code) => lines.flatMap((l) => l.adjustments).filter((a) => a.group === 'PR' && a.code === code).reduce((s, a) => s + a.amount, 0);
  return { lines, paid: round2(lines.reduce((s, l) => s + l.paid, 0)), deductible: pr('1'), coinsurance: round2(pr('2')) };
};

// An earlier claim of the same visit that no longer carries the money (amounts moved to the live
// claim): rejected by the payer (wrong coverage on file) or replaced by a corrected claim.
const oldClaim = (n, c, date) => ({
  kind: 'insurance',
  claimType: 'UB Claim',
  tob: c.tob || '131',
  fromDate: d(date),
  toDate: d(date),
  claimClass: 'Ambulatory Surgery',
  rows: [{ status: c.status, form: 'E-UB', lastClaim: d(c.lastClaim), invoice: `17195${c.invoice + n}`, payer: c.payer, charges: 0, payments: 0, adjustments: 0, balance: 0 }],
  overview: { title: `Claim [${c.status === 'replaced' ? 'Replaced' : 'Rejected'}]`, channel: 'E-UB', payerLine: c.payer },
  history: [
    { at: at(`${c.lastClaim}T22:00:00`), type: 'claimSent', detail: `E-UB to ${c.payer}`, user: 'Background, User' },
    c.status === 'replaced'
      ? { at: at('2026-09-18T10:15:00'), type: 'claimReplaced', detail: 'Corrected claim (TOB 137) sent in its place', user: 'Rivera, Dana', balanceAfter: 0, statusAfter: 'replaced' }
      : { at: at('2026-09-09T08:20:00'), type: 'claimRejected', detail: 'Coverage not active on the date of service', user: 'Background, User', balanceAfter: 0, statusAfter: 'rejected' },
  ],
});

// What happened to the insurance claim, in step with the transactions below. The balance after each
// payment is worked back from today's balance.
const insuranceHistory = (n, o) => {
  const inv = `Inv #: 17195${19100 + n}`;
  const balance = o.insBalance ?? 1397.03;
  const beforePayment = round2(balance + PAYER_ALLOWED);
  const first = firstRemit(o.date || '2026-09-03').paid;
  const bg = 'Background, User';
  const biller = 'Rivera, Dana';
  return [
    { at: at('2026-09-10T21:40:00'), type: 'transferIn', detail: 'From the prebilled bucket', user: bg, amount: 9893.17, statusAfter: 'ready' },
    { at: at('2026-09-10T21:50:00'), type: 'claimEdit', detail: 'Edit cleared: missing attending provider', user: biller },
    { at: at('2026-09-10T22:00:00'), type: 'claimSent', detail: `E-UB, ${inv}`, user: bg, statusAfter: 'outstanding' },
    { at: at('2026-09-10T22:10:00'), type: 'adjustment', detail: 'SYSTEM INSURANCE ADJUSTMENT: -3,460.50', user: bg, amount: -3460.5 },
    { at: at('2026-09-10T22:30:00'), type: 'messageReceived', detail: inv, user: bg, link: true },
    { at: at('2026-09-11T05:00:00'), type: 'messageReceived', detail: inv, user: bg, link: true },
    { at: at('2026-09-11T05:05:00'), type: 'claimAccepted', detail: inv, user: bg },
    { at: at('2026-09-12T05:00:00'), type: 'messageReceived', detail: inv, user: bg, link: true },
    { at: at('2026-10-04T06:10:00'), type: 'payment', detail: 'INSURANCE PAYMENT (later reversed)', user: bg, link: true, amount: -first, balanceAfter: round2(beforePayment - first), statusAfter: 'outstanding' },
    { at: at('2026-10-11T09:30:00'), type: 'reversal', detail: 'INSURANCE PAYMENT: payer reprocessed the claim', user: bg, amount: first, balanceAfter: beforePayment, statusAfter: 'outstanding' },
    { at: at('2026-10-11T09:41:00'), type: 'payment', detail: 'INSURANCE PAYMENT: -5,035.64', user: biller, link: true, amount: -PAYER_ALLOWED, balanceAfter: balance, statusAfter: o.status || 'outstanding' },
    { at: at('2026-10-11T09:42:00'), type: 'variance', event: 'Underpayment - Created', user: biller, amount: balance },
    { at: at('2026-10-12T05:00:00'), type: 'systemUpdate', detail: 'Expected reimbursement recalculated', user: bg },
    { at: at('2026-10-12T05:10:00'), type: 'workqueue', detail: 'Added to Underpayment Follow-up', user: bg },
    { at: at('2026-10-13T14:25:00'), type: 'followUpNote', detail: 'Compared the remittance with the contract: payer allowed 5,035.64, expected 6,432.67.', user: biller },
    { at: at('2026-11-18T11:05:00'), type: 'accountNote', detail: 'Called the payer: claim is with their contract team, call back in 30 days.', user: biller },
  ];
};

// Transaction numbers in posting-list order; { reverses: key } rows become reversals of the row with
// that key: same transaction, opposite amount, later post date; the original is marked reversed.
const numbered = (n, list) => {
  const base = 400000 + n * 1000;
  const byKey = {};
  list.forEach((t, i) => {
    t.txNo = base + i + 1;
    if (t.key) byKey[t.key] = t;
  });
  list.forEach((t) => t.reverses && (byKey[t.reverses].reversed = true));
  return list.map((t) => {
    const { key, reverses, ...rest } = t;
    if (!reverses) return rest;
    const o = byKey[reverses];
    const { key: _k, txNo, reversed, detail, ...same } = o;
    return { ...same, ...rest, amount: -o.amount, depDate: o.depDate ? rest.postDate : null, reversalOf: o.txNo, detail: rest.detail || { comment: 'Reversal' } };
  });
};

// One account shaped like a paid-short ambulatory surgery claim, with a variance to work.
const account = (n, o = {}) => ({
  accountNo: `HAR-${String(7000100 + n)}`,
  patient: { name: o.patient || `Test Patient ${n}`, mrn: `MRN-${10500 + n}`, sex: n % 2 ? 'Female' : 'Male', dob: d(o.dob || '1984-03-11') },
  finClass: o.finClass || 'Contract',
  accountClass: 'Outpatient',
  accountStatus: o.accountStatus || 'BILLED [Outsrc]',
  encounter: { type: o.encounter || 'Ambulatory Surgery', date: d(o.date || '2026-09-03'), location: 'North Campus', dischargeDept: 'SURGERY - NORTH [161012]' },
  balances: { prebilled: 0, insurance: o.insBalance ?? 1397.03, selfPay: 0 },
  coverages: [
    { rank: 1, payer: o.payer || 'SUMMIT HEALTH PLAN', payerId: '335', finClass: 'Commercial', plan: 'SUMMIT PPO', subscriberId: `SUB${88000 + n}`, memberId: `MEM${44000 + n}`, group: '76413023 - METRO SHEET METAL WORKERS', effectiveFrom: d('2025-01-01'), verifyStatus: 'E-Verified', verifiedAt: d('2026-08-01') },
    { rank: 2, payer: 'BLUE RIDGE PPO', payerId: '412', finClass: 'Commercial', plan: 'BLUE RIDGE PPO/NAP', subscriberId: '', memberId: '', group: '', effectiveFrom: d('2025-01-01') },
    { rank: 3, payer: 'STATE MEDICAID', payerId: '120', finClass: 'Medicaid', plan: 'MEDICAID STATE PLAN', subscriberId: '', memberId: '', group: '', effectiveFrom: d('2024-07-01') },
  ],
  guarantor: { name: o.patient || `Test Patient ${n}`, id: `G${60000 + n}` },
  notifDate: d('2026-10-12'),
  flags: [{ label: 'Delinquent Pmt Plan', value: 'No', tone: 'warn' }],
  buckets: [
    {
      kind: 'prebilled',
      rows: [{ status: 'closed', charges: 9893.17, transferOut: -9893.17, balance: 0 }],
      history: [
        { at: at(`${o.date || '2026-09-03'}T18:00:00`), type: 'bucketCreated', user: 'Background, User', statusAfter: 'created' },
        { at: at('2026-09-10T21:40:00'), type: 'transferOut', detail: 'To the insurance bucket', user: 'Background, User', amount: -9893.17, balanceAfter: 0, statusAfter: 'closed' },
      ],
    },
    ...(o.oldClaims || []).map((c) => oldClaim(n, c, o.date || '2026-09-03')),
    {
      kind: 'insurance',
      claimType: 'UB Claim',
      tob: o.tob || '131',
      fromDate: d(o.date || '2026-09-03'),
      toDate: d(o.date || '2026-09-03'),
      claimClass: o.encounter || 'Ambulatory Surgery',
      rows: [
        { status: o.status || 'outstanding', form: 'E-UB', lastClaim: d('2026-09-10'), invoice: `17195${19100 + n}`, payer: o.payer || 'SUMMIT HEALTH PLAN', charges: 9893.17, payments: -5035.64, adjustments: -3460.5, balance: o.insBalance ?? 1397.03 },
        { status: 'closed', payer: o.payer || 'SUMMIT HEALTH PLAN' },
      ],
      overview: { title: 'Primary Claim [Outstanding]', variance: 'Open Variance', accepted: d('2026-09-10'), received: d('2026-09-11'), channel: 'E-UB', payerLine: `${o.payer || 'SUMMIT HEALTH PLAN'} | SUMMIT MEDICAL RESOURCE`, appealDeadline: d('2027-06-30') },
      followUps: [
        {
          kind: 'Underpayment', status: 'created', amount: o.insBalance ?? 1397.03, created: d('2026-10-11'), appealDeadline: d('2027-06-30'),
          invoice: `17195${19100 + n}`, source: 'Payment Received', icn: `2310127${3150 + n}`, dateReceived: d('2026-10-11'),
          hasPayment: true, hasRemitImage: true,
          summary: { expectedBilled: 9893.17, expectedAllowed: 6432.67, payerBilled: 9893.17, payerAllowed: 5035.64, denied: null, patResp: null },
          payments: [{ at: d('2026-10-11'), payer: o.payer || 'SUMMIT HEALTH PLAN', amount: -5035.64, detail: 'INSURANCE PAYMENT' }],
        },
        { kind: 'Late Charge', status: 'resolved', amount: 0, created: d('2026-09-20'), owningArea: 'PB Follow-up', invoice: `17195${19100 + n}`, source: 'Claim Edit' },
      ],
      balances: { charges: 9893.17, priorCredits: 0, payments: -5035.64, refunds: 0, contractual: -3460.5, otherAdj: 0 },
      expected: { allowed: 6432.67, billed: 9893.17, notAllowed: 3460.5, contract: '17-HB CT-SUMMIT HEALTH PLAN/OUTREACH [04/01/2026]',
        form: 'UB',
        asOf: d('2026-10-12'),
        lines: expectedLines(o.date || '2026-09-03'),
      },
      remit: { billed: 9893.17, allowed: 5035.64, denied: null, patResp: null, writeOffFrom: 'expected' },
      associatedInvoices: [`17195${19100 + n}`],
      history: insuranceHistory(n, o),
    },
    {
      kind: 'selfPay',
      rows: [{ status: 'created' }],
      history: [
        { at: at(`${o.date || '2026-09-03'}T08:15:00`), type: 'payment', detail: 'Copay collected at check-in', user: 'Front Desk', amount: -50, balanceAfter: -50 },
        { at: at('2026-10-14T13:00:00'), type: 'refund', detail: 'Copay refunded', user: 'Rivera, Dana', amount: 50, balanceAfter: 0 },
      ],
    },
  ],
  transactions: numbered(n, [
    ...chargeTx(o.date || '2026-09-03'),
    { type: 'payment', depDate: d('2026-10-11'), postDate: d('2026-10-11'), procCode: '4055', procDesc: 'INSURANCE PAYMENT', amount: -5035.64, payer: o.payer || 'SUMMIT HEALTH PLAN', source: `Check #CF${121140080244 + n}`, bucketKind: 'insurance',
      detail: {
        method: 'check', origin: 'era', checkAmount: 5981.25, reference: `CF${121140080244 + n}843104067586`, icn: `2310127${3150 + n}`,
        comment: 'Electronic Remittance Run 839586', amounts: { billed: 9893.17, allowed: PAYER_ALLOWED },
        lines: remitLines(o.date || '2026-09-03'),
      } },
    { type: 'adjustment', svcDate: d('2026-09-10'), postDate: d('2026-09-10'), procCode: '2222', procDesc: 'SYSTEM INSURANCE ADJUSTMENT', amount: -3460.5, payer: o.payer || 'SUMMIT HEALTH PLAN', source: '', bucketKind: 'insurance', detail: { comment: 'Contractual write-off posted from expected reimbursement' } },
    { type: 'adjustment', svcDate: d('2026-09-09'), postDate: d('2026-09-09'), procCode: '2101', procDesc: 'ADMIN ADJUSTMENT', amount: -25, payer: '', source: '', bucketKind: 'insurance', key: 'admin' },
    { reverses: 'admin', postDate: d('2026-09-30') },
    // Secondary payer adjustment posted too early, then reversed (pair, nets to zero).
    { type: 'adjustment', svcDate: d('2026-09-12'), postDate: d('2026-09-12'), procCode: '2057', procDesc: 'SECONDARY INS ADJ', amount: -150, payer: 'BLUE RIDGE PPO', source: '', bucketKind: 'insurance', key: 'sec',
      detail: { comment: 'Posted before the primary payer paid' } },
    { reverses: 'sec', postDate: d('2026-09-30') },
    // System adjustments: the charges move from the prebilled bucket to the insurance bucket when the claim drops.
    { type: 'adjustment', system: true, svcDate: d(o.date || '2026-09-03'), postDate: d('2026-09-10'), procCode: '9001', procDesc: 'LIABILITY TRANSFER OUT - PREBILLED', amount: -9893.17, payer: '', source: '', bucketKind: 'prebilled' },
    { type: 'adjustment', system: true, svcDate: d(o.date || '2026-09-03'), postDate: d('2026-09-10'), procCode: '9002', procDesc: 'LIABILITY TRANSFER IN - INSURANCE', amount: 9893.17, payer: o.payer || 'SUMMIT HEALTH PLAN', source: '', bucketKind: 'insurance' },
    // Copay taken at check-in, refunded once the plan paid the visit in full (nets to zero).
    { type: 'payment', depDate: d(o.date || '2026-09-03'), postDate: d(o.date || '2026-09-03'), procCode: '1010', procDesc: 'PATIENT PAYMENT', amount: -50, payer: '', source: 'Front Desk', bucketKind: 'selfPay',
      detail: { method: 'card', origin: 'manual', paymentInvoice: `PP${5500 + n}`, reference: `VISA-${4417 + n}`, comment: 'Copay collected at check-in' } },
    { type: 'refund', svcDate: d('2026-10-14'), postDate: d('2026-10-14'), procCode: '3010', procDesc: 'PATIENT REFUND', amount: 50, payer: '', source: '', bucketKind: 'selfPay',
      detail: { method: 'check', origin: 'manual', reference: `RF${7700 + n}`, comment: 'Copay refunded: the plan paid this visit with no patient share' } },
    // First remittance, reversed when the payer reprocessed the claim (View All Transactions).
    (() => {
      const r = firstRemit(o.date || '2026-09-03');
      return { type: 'payment', depDate: d('2026-10-04'), postDate: d('2026-10-04'), procCode: '4055', procDesc: 'INSURANCE PAYMENT', amount: -r.paid, payer: o.payer || 'SUMMIT HEALTH PLAN', source: `Check #CF${121140080100 + n}`, bucketKind: 'insurance', key: 'era1',
        detail: {
          method: 'eft', origin: 'era', checkAmount: round2(r.paid + 812.4), reference: `CF${121140080100 + n}843100211907`, icn: `2309277${8150 + n}`,
          comment: 'Electronic Remittance Run 838911 (reversed: payer reprocessed the claim)', amounts: { billed: 9893.17, allowed: PAYER_ALLOWED, deductible: r.deductible, coinsurance: r.coinsurance },
          lines: r.lines,
        } };
    })(),
    { reverses: 'era1', postDate: d('2026-10-11'), detail: { method: 'eft', origin: 'era', comment: 'Payer take-back: claim reprocessed (Electronic Remittance Run 839586)' } },
  ]),
});

const DEMO = [
  account(1, {
    patient: 'Test Patient Avery',
    oldClaims: [
      { status: 'rejected', payer: 'NORTHSTAR BCBS', invoice: 19000, lastClaim: '2026-09-05' },
      { status: 'rejected', payer: 'STATE MEDICAID', invoice: 19010, lastClaim: '2026-09-08' },
    ],
  }),
  account(2, {
    patient: 'Test Patient Blake', payer: 'BLUE RIDGE PPO', date: '2026-09-14', insBalance: 820.4, tob: '137',
    oldClaims: [{ status: 'replaced', payer: 'BLUE RIDGE PPO', invoice: 19020, lastClaim: '2026-09-16' }],
  }),
  account(3, { patient: 'Test Patient Casey', encounter: 'Outpatient Imaging', date: '2026-10-02', status: 'denied', insBalance: 2310 }),
];

const run = async () => {
  let exitCode = 0;
  const [email, password] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  try {
    await connectDB();
    await seedBiller(email, password);
    if (process.argv.includes('--demo')) {
      for (const a of DEMO) {
        await BillingAccount.updateOne({ accountNo: a.accountNo }, { $set: a }, { upsert: true });
      }
      console.log(`Demo billing accounts: ${DEMO.length}`);
    }
  } catch (err) {
    console.error(`Seeding failed:\n${err.message}`);
    exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
  process.exit(exitCode);
};

if (require.main === module) run();
