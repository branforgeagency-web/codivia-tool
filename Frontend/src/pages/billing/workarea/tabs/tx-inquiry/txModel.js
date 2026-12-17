// Tx Inquiry logic, kept apart from the screens: which transactions show, how charges group,
// filters and totals. Plain functions on the account's transactions.

const dayKey = (v) => (v ? new Date(v).toISOString().slice(0, 10) : '');

// Reversal pairs (the reversed transaction + the reversal that cancels it) only with "View All Transactions".
export const visibleTx = (transactions = [], viewAll) => transactions.filter((t) => viewAll || !(t.reversed || t.reversalOf));

// Transactions of one section: its types, and system adjustments only in the system section.
export const sectionTx = (section, list) => list.filter((t) => section.types.includes(t.type) && Boolean(t.system) === Boolean(section.system));

// Which row menu (meta.txRowMenu) a transaction gets: reversal pairs and system adjustments can
// only be viewed, not transferred or reversed again.
export const menuKey = (t) => (t.system ? 'system' : t.reversalOf ? 'reversal' : t.reversed ? 'reversed' : t.type);

// Only live transactions can be ticked for Reverse / Transfer / Refund.
export const canSelect = (t) => !t.reversed && !t.reversalOf && !t.system;

const SORT_VALUE = {
  procedure: (t) => `${t.procCode || ''}-${t.procDesc || ''}`,
};
const sortValue = (t, key) => {
  if (SORT_VALUE[key]) return SORT_VALUE[key](t);
  const v = t[key];
  if (typeof v === 'number') return v;
  if (/date$/i.test(key)) return v ? new Date(v).getTime() : 0;
  return String(v ?? '').toLowerCase();
};

const compareBy = (sort, txOf = (r) => r) => (a, b) => {
  const x = sortValue(txOf(a), sort.key);
  const y = sortValue(txOf(b), sort.key);
  return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === 'desc' ? -1 : 1);
};

// Grouped charge rows sorted by { key, dir }.
export const sortRows = (rows, sort) => (sort?.key ? [...rows].sort(compareBy(sort)) : rows);

// Rows of a payments / adjustments table, sorted by { key, dir }. A reversal stays right under the
// transaction it reverses (the pair sorts by the original); pair = 'start' | 'end' draws the bracket.
export const pairRows = (list, sort) => {
  const reversals = new Map(list.filter((t) => t.reversalOf).map((t) => [t.reversalOf, t]));
  const units = list.filter((t) => !t.reversalOf || !list.some((o) => o.txNo === t.reversalOf)).map((t) => [t, reversals.get(t.txNo)].filter(Boolean));
  if (sort?.key) units.sort(compareBy(sort, (u) => u[0]));
  return units.flatMap((u) => u.map((t, i) => ({ ...t, id: t._id, pair: u.length > 1 ? (i === 0 ? 'start' : 'end') : null })));
};

// Sections shown for the "Show Adjustments Separately" choice.
export const sectionsFor = (sections, separate) => sections.filter((s) => (separate ? !s.combined : !s.separate));

// How each grouping builds its key (detail = one row per charge).
const GROUP_KEYS = {
  revCode: (t) => t.revCode,
  hcpcs: (t) => t.hcpcs || t.procCode,
  svcDate: (t) => dayKey(t.svcDate),
  svcDatePx: (t) => `${dayKey(t.svcDate)}|${t.procCode}`,
};

// Charges grouped for the chosen "Group by": quantity and amount added up, `count` = charges in
// the group, `txIds` = the transactions behind the row. Sorted by the group key.
export const groupCharges = (charges, groupKey) => {
  const keyOf = GROUP_KEYS[groupKey];
  if (!keyOf) return charges.map((t) => ({ ...t, id: t._id, count: 1, txIds: [t._id] }));
  const map = new Map();
  charges.forEach((t) => {
    const k = keyOf(t) || '';
    const row = map.get(k) || { ...t, id: `${groupKey}:${k}`, qty: 0, amount: 0, count: 0, txIds: [], reversed: false };
    row.qty += Number(t.qty) || 0;
    row.amount = Math.round((row.amount + (Number(t.amount) || 0)) * 100) / 100;
    row.count += 1;
    row.txIds.push(t._id);
    map.set(k, row);
  });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, r]) => r);
};

// Text filter over procedure, payer and source; payer filter exact.
export const filterTx = (list, { text = '', payer = '' } = {}) => {
  const q = text.trim().toLowerCase();
  return list.filter(
    (t) =>
      (!payer || t.payer === payer) &&
      (!q || [t.procCode, t.procDesc, t.payer, t.source, t.revCode, t.revDesc, t.hcpcs].some((v) => String(v || '').toLowerCase().includes(q)))
  );
};

// "Total (n)" of a section: every transaction listed (a reversal pair counts 2 and adds up to 0).
export const totalOf = (list) => ({ n: list.length, amount: Math.round(list.reduce((s, t) => s + (Number(t.amount) || 0), 0) * 100) / 100 });

export const payersOf = (list) => [...new Set(list.map((t) => t.payer).filter(Boolean))].sort();
