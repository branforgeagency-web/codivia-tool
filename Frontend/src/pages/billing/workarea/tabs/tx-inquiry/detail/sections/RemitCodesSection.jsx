import { DataTable, useIdSet } from '../../../../../components/index.js';
import { DetailSection } from './DetailSection.jsx';
import { RemitCodeCell } from './RemitCodeCell.jsx';
import { RemitCodeDetail } from './RemitCodeDetail.jsx';
import { ExpandDetailsButton } from './ExpandDetailsButton.jsx';

// 835 adjustment codes on the payment, added up from the service lines, with the posting action
// each one drives. Rows open to show the lines behind the code.
export function RemitCodesSection({ tx, meta, ...frame }) {
  const t = meta.text;
  const codes = tx.detail?.remitCodes || [];
  const lines = tx.detail?.lines || [];
  const rowId = (r) => `${r.group}${r.code}`;
  const open = useIdSet();
  const columns = [
    { key: 'code', label: t.remitCode },
    { key: 'action', label: t.actionsCol, type: 'num' },
    { key: 'amount', label: t.amountCol, type: 'money' },
  ];
  return (
    <DetailSection meta={meta} {...frame}>
      <ExpandDetailsButton allOpen={codes.length > 0 && open.ids.size === codes.length} disabled={!codes.length} onClick={(all) => (all ? open.clear() : open.setAll(codes.map(rowId)))} text={t} />
      <DataTable
        className="bl-txd-table"
        columns={columns}
        rows={codes}
        rowKey={rowId}
        renderCell={(c, r) => <RemitCodeCell col={c} row={r} />}
        expand={{ ids: open.ids, onToggle: open.toggle, label: t.expandDetails, render: (r) => <RemitCodeDetail code={r} lines={lines} meta={meta} /> }}
        empty={t.noRemitCodes}
      />
    </DetailSection>
  );
}
