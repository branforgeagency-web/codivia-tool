// Claim Edit view of one claim (an insurance bucket, found by its invoice number): header, state,
// events, System card values, errors and everything the UB-04 paper image prints.
// The claim's lines are the account's charges (not $0 ones) (revenue code + HCPCS + date), as the claim sent them.
const B = require('../config/billing');

const fill = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const round2 = (n) => Math.round(n * 100) / 100;
const withId = (name, id) => (name ? `${name}${id ? ` [${id}]` : ''}` : '');
const pad = (n) => String(n).padStart(2, '0');
// UB-04 dates: MMDDYY (birthdate MMDDYYYY). Calendar days are stored at UTC noon.
const ubDate = (v, long = false) => {
  if (!v) return '';
  const d = new Date(v);
  return `${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${long ? d.getUTCFullYear() : String(d.getUTCFullYear()).slice(2)}`;
};

const claimBucket = (account, invoice) =>
  (account.buckets || []).find((b) => b.kind === 'insurance' && String(b.rows?.[0]?.invoice || '') === String(invoice));

const stateOf = (bucket, events) => {
  const status = bucket.rows?.[0]?.status;
  if (status === 'rejected' || status === 'replaced') return status;
  return events.some((e) => e.type === 'accepted') ? 'accepted' : 'open';
};

// One claim line per revenue code + HCPCS + service date, from the posted charges.
const claimLines = (account) => {
  const map = new Map();
  (account.transactions || [])
    .filter((t) => t.type === 'charge' && t.revCode && Number(t.amount)) // $0 (packaged) charges are not sent
    .forEach((t) => {
      const day = t.svcDate ? new Date(t.svcDate).toISOString().slice(0, 10) : '';
      const k = `${t.revCode}|${t.hcpcs || ''}|${day}`;
      const l = map.get(k) || { revCode: t.revCode, desc: t.revDesc || t.procDesc || '', hcpcs: t.hcpcs || '', svcDate: t.svcDate || null, units: 0, charges: 0, nonCovered: 0 };
      l.units += Number(t.qty) || 0;
      l.charges = round2(l.charges + (Number(t.amount) || 0));
      map.set(k, l);
    });
  return [...map.values()].sort((a, b) => a.revCode.localeCompare(b.revCode) || a.hcpcs.localeCompare(b.hcpcs));
};

const claimOf = (account, invoice) => {
  const bucket = claimBucket(account, invoice);
  if (!bucket) return null;
  const row = bucket.rows[0];
  const c = bucket.claim || {};
  const T = B.CLAIM_EDIT.text;
  const coverage = (account.coverages || []).find((x) => x.payer === row.payer) || {};
  const rank = B.BILLING_TEXT.primaryRank[coverage.rank] || '';
  const events = (c.events || [])
    .filter((e) => B.CLAIM_EVENT_TYPES[e.type])
    .map((e) => ({ _id: String(e._id || `${e.type}-${e.at}`), at: e.at, type: e.type, event: B.CLAIM_EVENT_TYPES[e.type].label, icon: B.CLAIM_EVENT_TYPES[e.type].icon, comment: e.comment || '', user: e.user || '' }))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
  const stateKey = stateOf(bucket, events);
  const lines = claimLines(account);
  const total = round2(lines.reduce((s, l) => s + l.charges, 0));
  const bucketType = rank ? fill(T.bucketType, { rank }) : '';
  const [groupNo = '', groupName = ''] = String(coverage.group || '').split(' - ');
  const name = String(account.patient?.name || '').toUpperCase();
  const F = B.BILLING_FACILITY;
  return {
    accountId: String(account._id),
    accountNo: account.accountNo || '',
    patient: account.patient?.name || '',
    invoice: String(invoice),
    payer: row.payer || '',
    formName: c.formName || '',
    formCode: row.form || '',
    paper: !/^E-/.test(row.form || ''), // E-UB = sent electronically
    tob: bucket.tob || '',
    claimClass: bucket.claimClass || '',
    plan: coverage.plan || '',
    bucketType,
    stateKey,
    state: B.CLAIM_STATES[stateKey],
    totalCharges: total,
    mailing: [row.payer, ...(coverage.address || [])].filter(Boolean),
    events,
    errors: (c.claimErrors || []).map((e, i) => ({ _id: String(e._id || i), code: e.code || '', message: e.message || '', at: e.at || null })),
    system: {
      form: withId(c.formName, c.formId),
      payer: withId(row.payer, coverage.payerId),
      plan: withId(coverage.plan, coverage.planId),
      pos: c.pos || '',
      location: c.location || '',
      department: c.department || account.encounter?.dischargeDept || '',
      clpId: c.clpId || '',
      cevId: c.cevId || '',
      definition: c.definition || '',
      submittedLines: c.submittedLines || '',
      demand: c.demand ? T.yes : T.no,
      queue: c.queue || '',
      accountNo: account.accountNo || '',
      bucketId: c.bucketId || '',
      bucketType,
    },
    ub: {
      provider: [F.name, F.street, F.cityLine],
      payTo: [F.payTo.name, F.payTo.street, F.payTo.cityLine],
      patCntl: account.accountNo || '',
      medRec: account.patient?.mrn || '',
      tob: `0${bucket.tob || ''}`,
      taxId: F.taxId,
      from: ubDate(bucket.fromDate),
      through: ubDate(bucket.toDate),
      patientName: name,
      birthdate: ubDate(account.patient?.dob, true),
      sex: String(account.patient?.sex || '').slice(0, 1).toUpperCase(),
      admDate: ubDate(bucket.fromDate),
      admHour: c.admitHour || '',
      admType: c.admitType || '',
      admSrc: c.admitSrc || '',
      status: c.dischargeStatus || '',
      payerAddress: [row.payer, ...(coverage.address || []), coverage.phone || ''].filter(Boolean),
      lines: lines.map((l) => ({ ...l, svcDate: ubDate(l.svcDate), desc: l.desc.toUpperCase() })),
      pages: Math.max(1, Math.ceil(lines.length / B.UB04.lines)),
      creation: ubDate(events.find((e) => e.type === 'created')?.at || row.lastClaim),
      total,
      nonCovered: 0,
      payers: [{ name: row.payer || '', planId: coverage.planId || '', rel: 'Y', asg: 'Y', prior: 0, due: total, npi: F.npi }],
      insured: [{ name, rel: '18', id: coverage.subscriberId || coverage.memberId || '', groupName, groupNo }],
      auth: c.authNo || '',
      dxVersion: '0',
      dx: (c.dx || []).map((x) => x.replace('.', '')),
      attending: c.attending || {},
    },
  };
};

module.exports = { claimOf, claimLines, ubDate };
