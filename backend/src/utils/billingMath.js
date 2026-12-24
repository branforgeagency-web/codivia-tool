// Figures the billing workarea derives instead of storing, the way real hospital billing
// systems do: the expected allowed of a claim is the sum of its lines' contract amounts; a
// variance is expected allowed minus what the payer allowed (positive = underpayment,
// negative = overpayment); appeal days count down to the payer's deadline.

const round2 = (n) => Math.round(n * 100) / 100;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const DAY = 24 * 60 * 60 * 1000;

const linesAllowed = (lines = []) => {
  const known = lines.filter((l) => isNum(l.allowed));
  return known.length ? round2(known.reduce((s, l) => s + l.allowed, 0)) : null;
};

const varianceOf = (summary = {}) =>
  isNum(summary.expectedAllowed) && isNum(summary.payerAllowed) ? round2(summary.expectedAllowed - summary.payerAllowed) : null;

const varianceKind = (amount, kinds) => (!isNum(amount) || amount === 0 ? '' : amount > 0 ? kinds.under : kinds.over);

// Whole days from today to the deadline (0 once passed); null without a deadline.
const daysLeft = (deadline, now = new Date()) => (deadline ? Math.max(0, Math.ceil((new Date(deadline) - now) / DAY)) : null);

// Reimbursement Summary of a bucket: Expected (from the contract lines), Payer (from the 835)
// and Posted (from the bucket's posted balances; credits are stored negative, shown positive).
const notAllowed = (billed, allowed) => (isNum(billed) && isNum(allowed) ? round2(billed - allowed) : null);
const positive = (v) => (isNum(v) ? round2(-v) : null);

const reimbursementOf = (bucket = {}) => {
  const e = bucket.expected || {};
  const r = bucket.remit || {};
  const b = bucket.balances || {};
  const expAllowed = linesAllowed(e.lines) ?? (isNum(e.allowed) ? e.allowed : null);
  return {
    expected: { billed: isNum(e.billed) ? e.billed : null, allowed: expAllowed, notAllowed: notAllowed(e.billed, expAllowed) },
    payer: { billed: r.billed ?? null, allowed: r.allowed ?? null, notAllowed: notAllowed(r.billed, r.allowed), denied: r.denied ?? null, patResp: r.patResp ?? null },
    posted: { paid: positive(b.payments), writeOff: positive(b.contractual) },
    writeOffFrom: r.writeOffFrom || '',
  };
};

module.exports = { round2, linesAllowed, varianceOf, varianceKind, daysLeft, reimbursementOf };
