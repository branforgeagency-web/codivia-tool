import { FieldGrid, localDate } from '../../../../components/index.js';
import { RowActions } from './RowActions.jsx';

// An opened history row: the full text as written (line breaks kept), the facts it has
// (status, expiry, bucket, amount) and the row icons on the right.
export function HistoryRowDetail({ row, onView, meta }) {
  const t = meta.acctHistory.text;
  const values = { ...row, expiresAt: row.expiresAt ? localDate(row.expiresAt) : '' };
  return (
    <div className="bl-ah-detail">
      <div className="bl-ah-detail-body">
        {row.detail ? <p className="bl-ah-note">{row.detail}</p> : <p className="bl-muted">{t.noDetail}</p>}
        <FieldGrid fields={meta.acctHistoryDetail} values={values} columns={4} />
      </div>
      <RowActions actions={meta.acctHistoryRowActions} onView={() => onView(row)} />
    </div>
  );
}
