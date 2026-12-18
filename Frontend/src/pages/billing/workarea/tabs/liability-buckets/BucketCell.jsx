import { LinkText, Money, date } from '../../../components/index.js';
import { FollowUpFlag } from './FollowUpFlag.jsx';
import { InvoiceLink } from './InvoiceLink.jsx';

// One cell of a claim row, drawn by the column type from meta.bucketColumns.
export function BucketCell({ col, row, status, flagged, meta, onOpen }) {
  const v = row[col.key];
  switch (col.type) {
    case 'status':
      return (
        <>
          <LinkText tone={flagged ? 'alert' : ''} onClick={onOpen}>
            {status.label}
          </LinkText>
          {flagged && <FollowUpFlag meta={meta} />}
        </>
      );
    case 'money':
      return <Money value={v} />;
    case 'date':
      return date(v);
    case 'link':
      if (!v) return '';
      return col.key === 'invoice' ? <InvoiceLink invoice={v} meta={meta} /> : <LinkText>{v}</LinkText>;
    default:
      return v || '';
  }
}
