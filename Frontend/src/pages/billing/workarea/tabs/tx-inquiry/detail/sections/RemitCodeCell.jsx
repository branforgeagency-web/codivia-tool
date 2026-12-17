import { Money } from '../../../../../components/index.js';

// One cell of the Remit Codes table.
export function RemitCodeCell({ col, row }) {
  if (col.key === 'code') return `${row.group} ${row.code} - ${row.desc}`.toUpperCase();
  if (col.key === 'action') return row.action ?? '';
  if (col.key === 'amount') return <Money value={row.amount} />;
  return '';
}
