/* CODIVIA platform — one order: receipt, date, status, total, and (expanded) its charts and payment.
   Used by My Orders and the dashboards. `money` formats amounts; `admin` adds the student. */
import { useState } from 'react';
import { DifficultyBadge, OrderStatusBadge } from './ShopBits.jsx';

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

export function OrderCard({ order, money, difficultyLabel = (k) => k, compact = false, onOpen }) {
  const [open, setOpen] = useState(false);
  const toggle = onOpen ? () => onOpen(order) : () => setOpen((o) => !o);
  return (
    <div className={'shop-order' + (compact ? ' compact' : '')}>
      <button type="button" className="shop-order-head" onClick={toggle} aria-expanded={onOpen ? undefined : open}>
        <span className="shop-order-main">
          <b>{order.receipt}</b>
          <small>
            {when(order.createdAt)}
            {order.student ? ' · ' + order.student.name : ''}
          </small>
        </span>
        <span className="shop-order-count">{order.count + ' chart' + (order.count === 1 ? '' : 's')}</span>
        <b className="shop-order-amount">{money(order.amount)}</b>
        <OrderStatusBadge order={order} />
        {!compact && <i className={'bi ' + (onOpen ? 'bi-chevron-right' : open ? 'bi-chevron-up' : 'bi-chevron-down')} aria-hidden="true" />}
      </button>
      {open && !onOpen && (
        <div className="shop-order-body">
          <ul className="shop-order-items">
            {order.items.map((i) => (
              <li key={i.chart}>
                <span>{i.chart}</span>
                <span>{i.deptName}</span>
                <DifficultyBadge value={i.difficulty} label={difficultyLabel(i.difficulty)} />
                <span className="shop-order-item-amt">{money(i.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="shop-order-foot">
            {order.payment && <span>{'Payment ' + order.payment.id + (order.payment.method ? ' · ' + order.payment.method.toUpperCase() : '')}</span>}
            {order.paidAt && <span>{'Paid ' + when(order.paidAt)}</span>}
            {order.failure && <span className="err">{order.failure.description}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
