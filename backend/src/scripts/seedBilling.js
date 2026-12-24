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

// A remittance that denies every line for missing information (CO 16) with remark codes.
const denialLines = (date) =>
  CHARGES.map(([revCode, , hcpcs, , , , billed], i) => ({ revCode, hcpcs, svcDate: d(date), billed, allowed: 0, paid: 0, adjustments: billed ? [{ group: 'CO', code: '16', amount: billed }] : [], remarks: i === 0 ? ['MA130', 'N290'] : ['MA130'] }));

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

// The claim record behind an insurance bucket (Claim Edit screen). All values invented.
const claimRecord = (n, o, x = {}) => ({
  formName: 'CODIVIA HB CEV 837 V5010 INSTITUTIONAL',
  formId: '30890401',
  pos: 'North Campus [440]',
  location: 'North Campus [440]',
  department: 'SURGERY - NORTH [161012]',
  clpId: `${27017700 + n + (x.seq || 0)}`,
  cevId: `${15848990 + n + (x.seq || 0)}`,
  definition: `HB ${x.payer || o.payer || 'SUMMIT HEALTH PLAN'} 5010 CDF [280414]`,
  submittedLines: 'All Lines',
  demand: false,
  queue: x.queue || 'Initial',
  bucketId: `${121673920 + n + (x.seq || 0)}`,
  authNo: `A${173054000 + n}`,
  dx: ['M23.221', 'M25.561'],
  admitHour: '07',
  admitType: '3',
  admitSrc: '1',
  dischargeStatus: '01',
  attending: { npi: '1982736450', last: 'HARPER', first: 'QUINN' },
  claimErrors: x.claimErrors || [],
  events: x.events,
});
const claimEvents = (day, extra) => [
  { at: at(`${day}T21:45:00`), type: 'created', user: 'Background, User' },
  { at: at(`${day}T21:46:00`), type: 'processed', user: 'Background, User' },
  { at: at(`${day}T21:46:00`), type: 'commentAdded', comment: 'Claim Run #809230', user: 'Background, User' },
  ...extra,
];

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
  claim: claimRecord(n, {}, {
    payer: c.payer, seq: c.invoice, queue: 'Closed',
    claimErrors: c.status === 'rejected' ? [{ code: 'A3:33', message: 'Payer rejected the claim: subscriber coverage not active on the date of service', at: at('2026-09-09T08:20:00') }] : [],
    events: claimEvents(c.lastClaim, [
      { at: at(`${c.lastClaim}T22:00:00`), type: 'filedElectronically', user: 'Background, User' },
      c.status === 'replaced'
        ? { at: at('2026-09-18T10:15:00'), type: 'replaced', comment: 'Corrected claim (TOB 137) sent in its place', user: 'Rivera, Dana' }
        : { at: at('2026-09-09T08:20:00'), type: 'rejected', comment: 'Coverage not active on the date of service', user: 'Background, User' },
    ]),
  }),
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
    // A reversal keeps the original's payment references (same check / trace and ICN), not its lines.
    const refs = detail ? Object.fromEntries(['method', 'origin', 'paymentInvoice', 'checkAmount', 'reference', 'icn'].filter((k) => detail[k] != null && detail[k] !== '').map((k) => [k, detail[k]])) : {};
    return { ...same, ...rest, amount: -o.amount, depDate: o.depDate ? rest.postDate : null, reversalOf: o.txNo, detail: { ...refs, ...(rest.detail || { comment: 'Reversal' }) } };
  });
};

// The coverage verification / prior authorization note as the scheduler typed it (invented):
// labelled lines, then the payer portal's confirmation pasted in.
const authNote = (n, o, e, payer) => {
  const md = (days) => {
    const x = new Date(`${e}T12:00:00`);
    x.setDate(x.getDate() + days);
    return `${x.getMonth() + 1}-${x.getDate()}-${String(x.getFullYear()).slice(2)}`;
  };
  const auth = `A${173054000 + n}`;
  return [
    `Referral #: ${5206000 + n}`,
    'Referral Source: Auth/Cert',
    `Insurance: Payor: ${payer} / Plan: SUMMIT PPO /`,
    'Product Type: "No Product type" /',
    'Phone #: payer website',
    'Spoke to: na',
    'Call Reference #: na',
    `Patient Class: ${o.encounter || 'Ambulatory Surgery'}`,
    'Is Telehealth a Covered Benefit?: na',
    'Effective To Date (Telehealth): na',
    `Authorization #: ${auth}`,
    '',
    'CPT Codes: 29881',
    '',
    'Number of visits: 1',
    `Start Date: ${md(0)}`,
    `End Date: ${md(90)}`,
    '',
    '',
    'Confirm Notification/Prior Authorization',
    '',
    'Thank you for your online Notification/Prior Authorization submission.',
    '',
    `The notification/prior authorization case information was transmitted on ${md(0)} at 2:09 PM. The notification/prior authorization reference number is ${auth}. Please print this page for your records.`,
  ].join('\n');
};

// Account History entries kept on the account (all invented). Payments, adjustments and bucket
// events are added by the server from the account itself.
const on = (base, days, hm) => {
  const x = new Date(`${base}T${hm}:00`);
  x.setDate(x.getDate() + days);
  return x;
};
const accountHistory = (n, o) => {
  const e = o.date || '2026-09-03';
  const inv = `17195${19100 + n}`;
  const payer = o.payer || 'SUMMIT HEALTH PLAN';
  const sys = 'Background, User';
  const stsDt = `${e.slice(5, 7)}/${e.slice(8, 10)}/${e.slice(2, 4)}`; // claim status messages use MM/DD/YY
  const iface = 'Interface, General User';
  const note = (type, days, hm, noteType, summary, x = {}) => ({ type, at: on(e, days, hm), noteType, summary, user: sys, ...x });
  const acct = (...a) => note('accountNotes', ...a);
  const guar = (...a) => note('guarantorNotes', ...a);
  return [
    // Account notes (the hospital account's own log)
    acct(0, '09:04', 'Acct Sts', 'Hospital Account Created', { user: 'Reyes, Jordan' }),
    acct(0, '09:52', 'Guarantor', `Guarantor changed from G${50000 + n} to G${60000 + n}`, { user: 'Lin, Morgan' }),
    acct(0, '09:52', 'Coverage', 'Coverage list changed.', { user: 'Interface, Eligibility' }),
    acct(1, '03:29', 'Statement', 'Hospital account skipped from statement for the following reasons:', { detail: 'Insurance balance pending; no self-pay balance.' }),
    acct(1, '11:35', 'Acct Sts', 'Hospital Account Status: Discharged/Not Billed', { user: 'Collins, Taylor' }),
    acct(4, '11:50', 'Workflow Act', 'Workflow Action : Start Coding', { user: 'Okafor, Sam' }),
    acct(4, '11:52', 'Workflow Act', 'Workflow Action : Complete Coding', { user: 'Okafor, Sam' }),
    acct(6, '00:41', 'Acct Sts', 'Hospital Account Status: Billed'),
    acct(6, '00:41', 'Billing', 'Billing process initiated.'),
    acct(7, '07:19', 'Claim', `Primary Claim accepted for ${inv}`, { user: 'Background, Chronicles' }),
    acct(7, '07:19', 'Collection', 'Notification Date Changed', { user: 'Background, Chronicles' }),
    acct(7, '07:19', 'Claim', `Inv#:${inv} Sts Dt:${stsDt} Payer:${payer} Sts Code:9000 Sts Category Code: Message:`, { user: 'Background, Chronicles', detail: 'Claim status response: received by payer, in process.' }),
    acct(7, '22:30', 'Claim', `Inv#:${inv} Sts Dt:${stsDt} Payer:${payer} Sts Code:8000 Sts Category Code: Message:`, { user: 'Background, Chronicles' }),
    acct(8, '05:02', 'Claim', `Inv#:${inv} Sts Dt:${stsDt} Payer:${payer} Sts Code:9000 Sts Category Code: Message:`, { user: iface }),
    acct(9, '05:02', 'Claim', `Inv#:${inv} Sts Dt:${stsDt} Payer:${payer} Sts Code:9000 Sts Category Code: Message:`, { user: iface }),
    acct(14, '04:11', 'Statement', 'Hospital account skipped from statement for the following reasons:', { detail: 'Insurance balance pending; no self-pay balance.' }),
    acct(30, '08:55', 'Statement', 'Hospital account skipped from statement for the following reasons:', { detail: 'Insurance balance pending; no self-pay balance.' }),
    acct(40, '10:15', 'General', 'Called payer: claim in process, underpayment to be reviewed', { user: 'Patel, Riya', priority: true, detail: `Spoke with the payer rep about invoice ${inv}. Paid amount is below the contract rate; rep advised a reconsideration request. Reference #RC-${4400 + n}.` }),
    acct(45, '01:05', 'Collection', 'Account sent to Outsource agency SUMMIT RECOVERY-INSURANCE'),
    acct(50, '06:31', 'Collection', 'Notification Date Changed'),
    acct(55, '16:30', 'Claim', `Informational accepted for ${inv}`, { user: 'Nguyen, Tara' }),
    acct(55, '16:30', 'Collection', 'Notification Date Changed', { user: 'Nguyen, Tara' }),
    acct(60, '20:00', 'Letter', 'Letter: PFS DELAYED BILLING LETTER printed.', { user: 'Ellis, Drew' }),
    acct(62, '09:10', 'General', 'Duplicate note entered in error', { user: 'Patel, Riya', status: 'inactive', detail: 'Deactivated: same call was already documented.' }),
    acct(70, '11:42', 'General', 'Add Account Note', { user: 'Brooks, Jamie', detail: `SUMMIT INS: SPOKE WITH PAYER REP ABOUT THE RECOVERY ROOM CHARGES NOT BEING ALLOWED. REP WILL ADD A NOTE FOR THE CLAIM PROCESSOR; SUBMIT MEDICAL RECORDS THROUGH THE PAYER PORTAL AND ALLOW TIME FOR REPROCESSING OF THE CLAIM\nREF- D${41000000 + n}\nREP - J. MORALES\nTICKET#PIQ-${3100 + n}`, expiresAt: on(e, 160, '23:59') }),
    acct(20, '14:00', 'General', 'Hold billing until itemized bill reviewed', { user: 'Lin, Morgan', expiresAt: on(e, 25, '23:59'), detail: 'Temporary hold note (expired).' }),
    // Guarantor notes (the guarantor's account, shared by the guarantor's visits)
    guar(-40, '02:43', 'Statement', 'Guarantor account skipped from Hospital Billing statement for the following reasons:'),
    guar(14, '02:43', 'Statement', 'Guarantor account skipped from Hospital Billing statement for the following reasons:'),
    guar(23, '04:11', 'Statement', 'Guarantor account skipped from Hospital Billing statement for the following reasons:'),
    ...[30, 60, 90].flatMap((d, i) => [
      guar(d, '08:54', 'Statement', `The statement run ${290616 + i * 2500} was accepted.`),
      guar(d + 4, '04:08', 'Collection', 'Auto Pay Payment Plan Payment successful', { user: 'Background, Portal' }),
    ]),
    guar(75, '04:58', 'Statement', 'Guarantor account skipped from Hospital Billing statement for the following reasons:'),
    guar(95, '10:20', 'General', 'Guarantor asked for a payment plan review', { user: 'Rivera, Dana', priority: true, detail: 'Guarantor called; wants the monthly amount lowered. Sent to financial counseling.' }),
    // Auth/Cert and referral, financial assistance
    note('authCertNotes', 0, '13:11', 'Cvg Verif', `Insurance: Payor: ${payer} / Plan: SUMMIT PPO / Product Type: "No Product type" /`, { user: 'Gilmore, Casey', detail: authNote(n, o, e, payer) }),
    note('finAssistNotes', 96, '15:40', 'Screening', 'Financial assistance screening started', { user: 'Rivera, Dana', detail: 'Household size and income requested from the guarantor.' }),
    // Activities
    note('accountActivities', 40, '10:15', 'Payer Call', 'Payer Call [301]', { user: 'Patel, Riya' }),
    note('accountActivities', 70, '11:42', 'General', 'Add Account Note [297]', { user: 'Brooks, Jamie' }),
    // Workqueues and system actions (not ticked as the tab opens)
    note('accountWq', 38, '06:00', 'Entered', 'Entered workqueue HB UNDERPAYMENT FOLLOW-UP [3120]', { detail: 'Rule: insurance paid below expected by more than $100.' }),
    note('accountWq', 45, '01:05', 'Exited', 'Exited workqueue HB UNDERPAYMENT FOLLOW-UP [3120]'),
    note('chargeReviewWq', 2, '07:30', 'Resolved', 'Charge review completed: no missing charges', { user: 'Okafor, Sam' }),
    note('claimEditWq', 5, '23:10', 'Entered', 'Claim edit: Revenue code 0360 requires a procedure code', { detail: 'Edit ID CE-114 on line 3.' }),
    note('claimEditWq', 6, '00:20', 'Resolved', 'Claim edit resolved: procedure code added to line 3', { user: 'Lin, Morgan' }),
    note('adjustmentReviewWq', 41, '09:00', 'Approved', 'Small balance adjustment approved', { user: 'Brooks, Jamie' }),
    note('accountSysActs', 6, '00:41', 'Billing', 'Account billed by the nightly billing run'),
    note('accountSysActs', 45, '01:05', 'Outsource', 'Account placed with outsource agency by system rule'),
    note('guarantorSysActs', 30, '08:54', 'Statement', 'Guarantor statement cycle set'),
    note('auditTrail', 0, '09:52', 'Edit', 'Guarantor field changed on the hospital account', { user: 'Lin, Morgan' }),
    note('auditTrail', 55, '16:30', 'Edit', 'Notification date changed', { user: 'Nguyen, Tara' }),
    note('userAccesses', 40, '10:02', 'Opened', 'Account opened in the billing workarea', { user: 'Patel, Riya' }),
    note('userAccesses', 55, '16:25', 'Opened', 'Account opened in the billing workarea', { user: 'Nguyen, Tara' }),
    note('userAccesses', 70, '11:40', 'Opened', 'Account opened in the billing workarea', { user: 'Brooks, Jamie' }),
  ];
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
    { rank: 1, payer: o.payer || 'SUMMIT HEALTH PLAN', payerId: '335', planId: '612', address: ['PO BOX 4410', 'MADISON WI 537014410'], phone: '8005550142', finClass: 'Commercial', plan: 'SUMMIT PPO', subscriberId: `SUB${88000 + n}`, memberId: `MEM${44000 + n}`, group: '76413023 - METRO SHEET METAL WORKERS', effectiveFrom: d('2025-01-01'), verifyStatus: 'E-Verified', verifiedAt: d('2026-08-01') },
    { rank: 2, payer: 'BLUE RIDGE PPO', payerId: '412', planId: '418', address: ['PO BOX 22150', 'RICHMOND VA 232220150'], phone: '8005550198', finClass: 'Commercial', plan: 'BLUE RIDGE PPO/NAP', subscriberId: '', memberId: '', group: '', effectiveFrom: d('2025-01-01') },
    { rank: 3, payer: 'STATE MEDICAID', payerId: '120', planId: '120', address: ['PO BOX 8200', 'COLUMBUS OH 432188200'], phone: '8005550171', finClass: 'Medicaid', plan: 'MEDICAID STATE PLAN', subscriberId: '', memberId: '', group: '', effectiveFrom: d('2024-07-01') },
  ],
  guarantor: { name: o.patient || `Test Patient ${n}`, id: `G${60000 + n}` },
  notifDate: d('2026-10-12'),
  openedAt: at(`${o.date || '2026-09-03'}T09:04:00`),
  closedAt: null,
  history: accountHistory(n, o),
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
      claim: claimRecord(n, o, {
        events: claimEvents('2026-09-10', [
          { at: at('2026-09-10T21:48:00'), type: 'errorFound', comment: 'Missing attending provider', user: 'Background, User' },
          { at: at('2026-09-10T21:50:00'), type: 'errorResolved', comment: 'Attending provider added', user: 'Rivera, Dana' },
          { at: at('2026-09-10T22:00:00'), type: 'filedElectronically', user: 'Background, User' },
          { at: at('2026-09-11T05:05:00'), type: 'accepted', user: 'Background, User' },
        ]),
      }),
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
    { type: 'adjustment', svcDate: d('2026-09-09'), postDate: d('2026-09-09'), procCode: '2101', procDesc: 'ADMIN ADJUSTMENT', amount: -25, payer: '', source: '', bucketKind: 'insurance', key: 'admin',
      detail: { reference: `ADJ-${5100 + n}`, comment: 'Small balance write-off requested before the payer paid' } },
    { reverses: 'admin', postDate: d('2026-09-30'), detail: { comment: 'Reversed: write-off was posted too early; the payer still owes this amount' } },
    // Secondary payer adjustment posted too early, then reversed (pair, nets to zero).
    { type: 'adjustment', svcDate: d('2026-09-12'), postDate: d('2026-09-12'), procCode: '2057', procDesc: 'SECONDARY INS ADJ', amount: -150, payer: 'BLUE RIDGE PPO', source: '', bucketKind: 'insurance', key: 'sec',
      detail: { comment: 'Posted before the primary payer paid' } },
    { reverses: 'sec', postDate: d('2026-09-30') },
    // System adjustments: the charges move from the prebilled bucket to the insurance bucket when the claim drops.
    { type: 'adjustment', system: true, svcDate: d(o.date || '2026-09-03'), postDate: d('2026-09-10'), procCode: '9001', procDesc: 'LIABILITY TRANSFER OUT - PREBILLED', amount: -9893.17, payer: '', source: '', bucketKind: 'prebilled',
      detail: { comment: 'Claim dropped to the payer: charges moved out of the prebilled bucket' } },
    { type: 'adjustment', system: true, svcDate: d(o.date || '2026-09-03'), postDate: d('2026-09-10'), procCode: '9002', procDesc: 'LIABILITY TRANSFER IN - INSURANCE', amount: 9893.17, payer: o.payer || 'SUMMIT HEALTH PLAN', source: '', bucketKind: 'insurance',
      detail: { comment: 'Claim dropped to the payer: charges moved into the insurance bucket' } },
    // Copay taken at check-in, refunded once the plan paid the visit in full (nets to zero).
    { type: 'payment', depDate: d(o.date || '2026-09-03'), postDate: d(o.date || '2026-09-03'), procCode: '1010', procDesc: 'PATIENT PAYMENT', amount: -50, payer: '', source: 'Front Desk', bucketKind: 'selfPay',
      detail: { method: 'card', origin: 'manual', paymentInvoice: `PP${5500 + n}`, checkAmount: 50, reference: `VISA-${4417 + n}`, comment: 'Copay collected at check-in' } },
    { type: 'refund', svcDate: d('2026-10-14'), postDate: d('2026-10-14'), procCode: '3010', procDesc: 'PATIENT REFUND', amount: 50, payer: '', source: '', bucketKind: 'selfPay',
      detail: { method: 'check', origin: 'manual', paymentInvoice: `PP${5500 + n}`, checkAmount: 50, reference: `RF${7700 + n}`, comment: 'Copay refunded: the plan paid this visit with no patient share' } },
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
    // First answer from the payer: a $0 remittance denying every line for missing information
    // (CO 16); the claim was corrected and sent again, then paid.
    { type: 'payment', depDate: d('2026-09-20'), postDate: d('2026-09-20'), procCode: '4055', procDesc: 'INSURANCE PAYMENT', amount: 0, payer: o.payer || 'SUMMIT HEALTH PLAN', source: `EFT #TRN${77100 + n}`, bucketKind: 'insurance',
      detail: {
        method: 'eft', origin: 'era', checkAmount: 1840.25, reference: `TRN${77100 + n}509981`, icn: `2309207${6150 + n}`,
        comment: 'Electronic Remittance Run 838402: claim denied, missing information (rendering provider identifier)', amounts: { billed: 9893.17, allowed: 0, denied: 9893.17 },
        lines: denialLines(o.date || '2026-09-03'),
      } },
    // Refund to the payer posted on the wrong account, then reversed (pair, nets to zero).
    { type: 'refund', svcDate: d('2026-10-20'), postDate: d('2026-10-20'), procCode: '3055', procDesc: 'INSURANCE REFUND', amount: 75, payer: o.payer || 'SUMMIT HEALTH PLAN', source: `Check #RI${8800 + n}`, bucketKind: 'insurance', key: 'insRefund',
      detail: { method: 'check', origin: 'manual', checkAmount: 75, reference: `RI${8800 + n}`, icn: `2310127${3150 + n}`, comment: 'Overpayment refund requested by the payer (letter OP-22781)' } },
    { reverses: 'insRefund', postDate: d('2026-10-22'), detail: { comment: 'Reversed: the overpayment belonged to another account of this guarantor' } },
    // Online card payment by the guarantor, refunded because nothing was owed yet (nets to zero).
    { type: 'payment', depDate: d('2026-10-25'), postDate: d('2026-10-25'), procCode: '1020', procDesc: 'PATIENT PORTAL PAYMENT', amount: -120, payer: '', source: 'Patient Portal', bucketKind: 'selfPay',
      detail: { method: 'card', origin: 'portal', paymentInvoice: `PP${5600 + n}`, checkAmount: 120, reference: `MC-${5521 + n}-PORTAL`, comment: 'Paid online before the insurance processed the claim' } },
    { type: 'refund', svcDate: d('2026-11-02'), postDate: d('2026-11-02'), procCode: '3010', procDesc: 'PATIENT REFUND', amount: 120, payer: '', source: '', bucketKind: 'selfPay',
      detail: { method: 'card', origin: 'manual', paymentInvoice: `PP${5600 + n}`, checkAmount: 120, reference: `RF${7800 + n}`, comment: 'Card refund: no patient balance after the payer processed the claim' } },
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
