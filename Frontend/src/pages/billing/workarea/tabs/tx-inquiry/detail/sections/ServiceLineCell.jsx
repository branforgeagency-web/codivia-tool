import { Money, date } from '../../../../../components/index.js';

// One cell of Service Line Details, by column type (meta.txLineColumns).
export function ServiceLineCell({ col, line }) {
  const v = line[col.key];
  switch (col.type) {
    case 'money':
      return v === null || v === undefined ? '' : <Money value={v} />;
    case 'date':
      return date(v);
    case 'codes':
      return (v || []).join(', ');
    default:
      return Array.isArray(v) ? v.join(', ') : v ?? '';
  }
}
