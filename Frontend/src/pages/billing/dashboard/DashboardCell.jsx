import { fill, money } from '../components/index.js';

const daysText = (n, text) => (n == null ? '' : n === 0 ? text.due : n === 1 ? text.dayLeft : fill(text.daysLeft, { n }));

// One cell of a dashboard table, by column type (columns from meta.dashboard).
export function DashboardCell({ col, row, text }) {
  const v = row[col.key];
  if (col.type === 'money') return <span className="bl-money">{money(v)}</span>;
  if (col.type === 'days') return daysText(v, text);
  if (col.key === 'accountNo') return <strong>{v}</strong>;
  if (col.key === 'payer') return v || text.noPayer;
  return v ?? '';
}
