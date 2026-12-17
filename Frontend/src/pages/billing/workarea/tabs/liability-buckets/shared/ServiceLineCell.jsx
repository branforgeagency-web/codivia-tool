import { Money, date } from '../../../../components/index.js';
import { RatesCell } from './RatesCell.jsx';

// One cell of the service line table, by column type (meta.serviceLineGroups).
export function ServiceLineCell({ col, line, meta }) {
  const v = line[col.key];
  switch (col.type) {
    case 'money':
      return <Money value={v} strong={col.strong} />;
    case 'date':
      return date(v);
    case 'rates':
      return <RatesCell line={line} meta={meta} />;
    default:
      if (col.key === 'hcpcs') return v ? `${v}${line.codeSystem ? ` (${line.codeSystem})` : ''}` : '';
      if (col.key === 'mods') return (v || []).join(', ');
      return v ?? '';
  }
}
