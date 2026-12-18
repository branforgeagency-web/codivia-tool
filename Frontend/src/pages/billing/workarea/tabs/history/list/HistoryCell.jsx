import { dateTime } from '../../../../components/index.js';

// One cell of a history row, by column key; a missing value shows blank.
export function HistoryCell({ column, row, text }) {
  switch (column.key) {
    case 'priority':
      return row.priority ? <i className="bi bi-exclamation-circle-fill bl-ah-prio" title={text.priority} aria-label={text.priority} /> : null;
    case 'at':
      return <span className="bl-nowrap">{dateTime(row.at)}</span>;
    case 'summary':
      return (
        <span className="bl-ah-summary" title={row.summary}>
          {row.summary}
        </span>
      );
    default:
      return row[column.key] ?? '';
  }
}
