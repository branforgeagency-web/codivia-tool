// Transaction Detail of one payment / refund / adjustment, worked out the way real payment
// posting does it: amounts and service lines come from the payer's remittance (835); not
// allowed, patient responsibility, remit code totals, posting actions, the contractual
// adjustment calculation and the financial classification are derived here.
const B = require('../config/billing');
const { round2, linesAllowed, varianceKind } = require('./billingMath');

const HIDDEN_STATUSES = new Set(B.BUCKET_STATUSES.filter((x) => x.hidden).map((x) => x.key));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const sum = (list, key) => round2(list.reduce((s, x) => s + (Number(x[key]) || 0), 0));
const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const withId = (payer, id) => (payer ? `${payer}${id ? ` [${id}]` : ''}` : '');

const linesOf = (d) =>
  (d.lines || []).map((l) => ({
    ...l,
    notAllowed: round2((l.billed || 0) - (l.allowed || 0)),
    reasons: [...new Set((l.adjustments || []).map((a) => a.code))],
  }));

// Remit codes: every line adjustment added up per group + reason code, with the action it drives.
const remitCodesOf = (lines) => {
  const map = new Map();
  lines.forEach((l, i) =>
    (l.adjustments || []).forEach((a) => {
      const k = `${a.group}|${a.code}`;
      const r = map.get(k) || { group: a.group, code: a.code, groupLabel: B.REMIT_GROUPS[a.group] || '', desc: B.CARC[a.code] || '', amount: 0, lines: [], action: B.REMIT_GROUP_ACTION[a.group] || null };
      r.amount = round2(r.amount + (Number(a.amount) || 0));
      r.lines.push(i);
      map.set(k, r);
    })
  );
  return [...map.values()];
};

const groupTotal = (lines, group) =>
  round2(lines.reduce((s, l) => s + (l.adjustments || []).filter((a) => a.group === group).reduce((t, a) => t + (Number(a.amount) || 0), 0), 0));

const paymentDetail = (tx, account, bucket, coverage) => {
  const d = tx.detail || {};
  const a = d.amounts || {};
  const lines = linesOf(d);
  const billed = isNum(a.billed) ? a.billed : sum(lines, 'billed');
  const allowed = isNum(a.allowed) ? a.allowed : sum(lines, 'allowed');
  const prFromLines = groupTotal(lines, 'PR');
  const patResp = lines.length ? prFromLines : round2((a.deductible || 0) + (a.coinsurance || 0) + (a.copay || 0));
  const amounts = { ...a, billed, allowed, notAllowed: round2(billed - allowed), patResp };

  const expectedAllowed = linesAllowed(bucket.expected?.lines) ?? (isNum(bucket.expected?.allowed) ? bucket.expected.allowed : null);
  const writeOffFrom = bucket.remit?.writeOffFrom || '';
  const alreadyPosted = isNum(bucket.balances?.contractual) ? round2(-bucket.balances.contractual) : 0;
  const newAdjustment = writeOffFrom === 'expected' ? 0 : round2(Math.max(0, amounts.notAllowed - alreadyPosted));
  const variance = isNum(expectedAllowed) ? round2(expectedAllowed - allowed) : null;

  const R = B.PAYMENT_ACTION_RESULTS;
  const actions = [];
  if (amounts.notAllowed > 0)
    actions.push({ code: 1, result: newAdjustment > 0 ? fill(R.adjustmentPosted, { amount: money(newAdjustment) }) : R.noNewAdjustment });
  if (patResp > 0) actions.push({ code: 2, result: fill(R.nextParty, { amount: money(patResp) }) });
  if ((a.denied || 0) > 0) actions.push({ code: 3, result: fill(R.denied, { amount: money(a.denied) }) });
  // A full denial (nothing allowed) is worked as a denial, not as an underpayment variance.
  const fullDenial = allowed === 0 && (a.denied || 0) > 0;
  if (!fullDenial && isNum(variance) && Math.abs(variance) >= 0.01)
    actions.push({ code: 7, result: fill(R.variance, { kind: varianceKind(variance, B.VARIANCE_KINDS), amount: money(Math.abs(variance)) }) });
  actions.sort((x, y) => x.code - y.code).forEach((x) => (x.label = B.PAYMENT_ACTIONS[x.code] || ''));

  return {
    amounts,
    lines,
    lineTotals: { billed: sum(lines, 'billed'), allowed: sum(lines, 'allowed'), notAllowed: sum(lines, 'notAllowed'), eobAmt: lines.some((l) => l.eobAmt != null) ? sum(lines, 'eobAmt') : null, paid: sum(lines, 'paid') },
    remitCodes: remitCodesOf(lines),
    actions,
    contractual: {
      billed,
      payerAllowed: allowed,
      payerNotAllowed: amounts.notAllowed,
      expectedAllowed,
      contractual: isNum(expectedAllowed) ? round2(billed - expectedAllowed) : null,
      alreadyPosted,
      newAdjustment,
      variance,
      basis: B.WRITE_OFF_BASIS[writeOffFrom] || '',
    },
  };
};

// A payment's financial class comes from the payer named at posting (self-pay when none); an
// adjustment's from its payer, else from the bucket.
const finClassOf = (tx, account, coverage) => {
  const primary = [...(account.coverages || [])].sort((x, y) => x.rank - y.rank)[0];
  const fromPayer = Boolean(tx.payer);
  const source = fromPayer ? 'payer' : tx.type === 'adjustment' ? 'bucket' : 'selfPay';
  return {
    txFinClass: fromPayer ? coverage?.finClass || '' : source === 'selfPay' ? 'Self-pay' : account.finClass || '',
    source: B.FIN_CLASS_SOURCES[source],
    payer: withId(tx.payer, coverage?.payerId),
    plan: coverage?.plan || '',
    accountFinClass: account.finClass || '',
    accountClass: account.accountClass || '',
    primaryPayer: primary ? withId(primary.payer, primary.payerId) : '',
    repostedFrom: tx.detail?.repostedFrom || '',
  };
};

// "Reverses transaction #n" on a reversal, "Reversed by #n" on the transaction it cancelled.
const dateText = (v) => (v ? new Date(v).toISOString().slice(0, 10).replace(/(\d+)-(\d+)-(\d+)/, '$2/$3/$1') : '');
const reversalText = (tx, account, T) => {
  const all = account.transactions || [];
  if (tx.reversalOf) {
    const o = all.find((x) => x.txNo === tx.reversalOf);
    return fill(T.reversesTx, { n: tx.reversalOf, date: dateText(o?.postDate) });
  }
  const r = tx.txNo && all.find((x) => x.reversalOf === tx.txNo);
  return r ? fill(T.reversedByTx, { n: r.txNo, date: dateText(r.postDate) }) : '';
};

// The live bucket of a kind (rejected / replaced claims no longer carry the money).
const isLive = (b) => !HIDDEN_STATUSES.has(b.rows?.[0]?.status);
const liveBucket = (account, kind) => {
  const ofKind = (account.buckets || []).filter((b) => b.kind === kind);
  return ofKind.find(isLive) || ofKind[0];
};

// Transactions of one bucket (its Transactions tab), so they add up to the bucket's own row. A
// rejected / replaced claim has none. $0 charges have no liability to bill, so no bucket holds them.
// The prebilled bucket held every charge until the claim dropped.
const bucketTransactions = (bucket, account) => {
  if (!isLive(bucket) || liveBucket(account, bucket.kind) !== bucket) return [];
  return (account.transactions || []).filter((t) => {
    if (t.type === 'charge') return Boolean(t.amount) && (bucket.kind === 'prebilled' || t.bucketKind === bucket.kind);
    return t.bucketKind === bucket.kind;
  });
};

const txDetail = (tx, account) => {
  if (tx.type === 'charge') return undefined;
  const bucket = liveBucket(account, tx.bucketKind) || {};
  const row = bucket.rows?.[0] || {};
  // No payer on the transaction: an insurance bucket's own payer; self-pay = the guarantor.
  const payer = tx.payer || (tx.bucketKind === 'insurance' ? row.payer || '' : '');
  const coverage = (account.coverages || []).find((c) => c.payer === payer);
  const d = tx.detail || {};
  const T = B.BILLING_TEXT;
  const rank = coverage && (T.primaryRank[coverage.rank] || String(coverage.rank));
  const g = account.guarantor || {};
  const bucketLabel = B.BUCKET_KINDS.find((k) => k.key === tx.bucketKind)?.label || '';
  const summary = {
    payerOnPayment: payer ? withId(payer, coverage?.payerId) : g.name && tx.bucketKind === 'selfPay' ? fill(T.guarantorOnPayment, { name: g.name, id: g.id }) : '',
    postedTo: coverage
      ? fill(T.postedToInsurance, { rank, payer: withId(coverage.payer, coverage.payerId) })
      : bucketLabel && fill(T.postedToBucket, { bucket: bucketLabel, name: tx.bucketKind === 'selfPay' ? g.name || '' : account.accountNo || '' }),
    paymentInvoice: d.paymentInvoice || row.invoice || '',
    bucketInvoice: row.invoice || '',
    checkAmount: d.checkAmount ?? null,
    reference: d.reference || '',
    icn: d.icn || '',
    account: account.accountNo || '',
    comment: d.comment || '',
    reversal: reversalText(tx, account, T),
    kind: tx.type === 'adjustment' ? (tx.system ? T.systemAdjKind : T.normalAdjKind) : '',
  };
  const subtitle = [B.PAYMENT_METHODS[d.method], B.PAYMENT_ORIGINS[d.origin]].filter(Boolean).join(' ');
  return {
    tone: B.TX_DETAIL_TONES[tx.type] || 'slate',
    subtitle,
    summary,
    finClass: finClassOf(tx, account, coverage),
    ...(tx.type === 'payment' && d.lines?.length ? paymentDetail(tx, account, bucket, coverage) : {}),
  };
};

module.exports = { liveBucket, txDetail, remitCodesOf, bucketTransactions };
