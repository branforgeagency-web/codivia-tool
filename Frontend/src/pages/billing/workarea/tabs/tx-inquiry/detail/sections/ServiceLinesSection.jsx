import { DataTable, useIdSet } from '../../../../../components/index.js';
import { DetailSection } from './DetailSection.jsx';
import { ExpandDetailsButton } from './ExpandDetailsButton.jsx';
import { LineAdjustments } from './LineAdjustments.jsx';
import { ServiceLineCell } from './ServiceLineCell.jsx';

// The remittance's service lines (columns from meta.txLineColumns) with a Posted Total row;
// each line opens to show its adjustments.
export function ServiceLinesSection({ tx, meta, ...frame }) {
  const t = meta.text;
  const lines = (tx.detail?.lines || []).map((l, i) => ({ ...l, id: `l${i}` }));
  const totals = tx.detail?.lineTotals;
  const open = useIdSet();
  const cols = meta.txLineColumns;
  const footer = totals && { ...totals, [cols[0].key]: t.postedTotal };
  return (
    <DetailSection meta={meta} {...frame}>
      <ExpandDetailsButton allOpen={lines.length > 0 && open.ids.size === lines.length} disabled={!lines.length} onClick={(all) => (all ? open.clear() : open.setAll(lines.map((l) => l.id)))} text={t} />
      <div className="bl-txd-scroll">
        <DataTable
          className="bl-txd-table"
          columns={cols}
          rows={lines}
          rowKey={(l) => l.id}
          renderCell={(c, l) => <ServiceLineCell col={c} line={l} />}
          expand={{ ids: open.ids, onToggle: open.toggle, label: t.expandDetails, render: (l) => <LineAdjustments line={l} meta={meta} /> }}
          footer={footer}
          empty={t.none}
        />
      </div>
    </DetailSection>
  );
}
