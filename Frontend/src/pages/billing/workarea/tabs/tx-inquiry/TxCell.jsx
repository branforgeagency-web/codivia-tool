import { LinkText, Money, date } from '../../../components/index.js';
import { menuKey } from './txModel.js';

// One cell of a Tx Inquiry table, by the column from the config (type / link / upper).
// A linked date of a row with a menu (meta.txRowMenu) opens it: onMenu(event, row).
export function TxCell({ col, row, meta, onMenu }) {
  const v = row[col.key];
  const menu = col.type === 'date' && onMenu && meta.txRowMenu[menuKey(row)] ? (e) => onMenu(e, row) : undefined;
  const link = (content) => (col.link && content !== '' ? <LinkText onClick={menu}>{content}</LinkText> : content);
  switch (col.type) {
    case 'icon':
      return <i className={`bi ${meta.txTypeIcons[row.reversalOf ? 'reversal' : row.type] || 'bi-dot'} bl-tx-ic ${row.reversalOf ? 'rev' : ''}`} aria-hidden />;
    case 'money':
      return link(<Money value={v} />);
    case 'num':
      return v ?? '';
    case 'date':
      return link(date(v));
    case 'procedure':
      return (
        <>
          {[row.procCode, row.procDesc].filter(Boolean).join('-')}
        </>
      );
    case 'payer':
      return <span className="bl-tx-payer">{v}</span>;
    case 'source':
      return v ? (
        <span className="bl-tx-source" title={v}>
          <i className="bi bi-envelope-paper" aria-hidden /> {v}
        </span>
      ) : (
        meta.text.dash
      );
    default:
      return link(col.upper ? String(v || '').toUpperCase() : v || '');
  }
}
