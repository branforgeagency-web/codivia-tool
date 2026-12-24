import { date } from '../../../components/index.js';

// Plain text of a Tx Inquiry cell, for Export (same columns as the table).
export const txText = (col, row) => {
  const v = row[col.key];
  if (col.type === 'date') return date(v);
  if (col.type === 'procedure') return [row.procCode, row.procDesc].filter(Boolean).join('-');
  if (col.type === 'icon') return row.type;
  return v ?? '';
};
