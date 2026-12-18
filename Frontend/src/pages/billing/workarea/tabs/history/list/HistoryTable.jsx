import { DataTable } from '../../../../components/index.js';
import { dayHeading } from '../accountHistoryModel.js';
import { HistoryCell } from './HistoryCell.jsx';
import { HistoryRowDetail } from './HistoryRowDetail.jsx';

// The rows of one section; a click on the row (or its chevron, or Enter) opens / closes the full entry.
export function HistoryTable({ rows, columns, grouped, open, onView, sort, meta }) {
  const t = meta.acctHistory.text;
  return (
    <DataTable
      className="bl-ah-table"
      columns={columns}
      rows={rows}
      rowKey={(r) => r._id}
      renderCell={(col, row) => <HistoryCell column={col} row={row} text={t} />}
      sort={{ key: 'at', dir: sort.dir, onSort: sort.onSort, label: () => t.sortDate }}
      expand={{ ids: open.ids, onToggle: open.toggle, render: (row) => <HistoryRowDetail row={row} onView={onView} meta={meta} />, label: t.rowDetails }}
      onRowClick={(row) => open.toggle(row._id)}
      groupOf={grouped ? (row) => dayHeading(row.at) : undefined}
    />
  );
}
