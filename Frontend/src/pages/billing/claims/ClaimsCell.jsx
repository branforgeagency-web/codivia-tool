import { date, money } from '../components/index.js';

// One cell of the Claims list, by column key / type (columns from meta.text.listColumns).
export function ClaimsCell({ col, row, statusOf }) {
  const v = row[col.key];
  if (col.key === 'status') {
    const s = statusOf(v);
    return <span className={`bl-status-tag ${s.open ? 'open' : ''}`}>{s.label}</span>;
  }
  if (col.type === 'money') return <span className="bl-money">{money(v)}</span>;
  if (col.type === 'date') return date(v);
  if (col.key === 'accountNo') return <strong>{v}</strong>;
  return v || '';
}
