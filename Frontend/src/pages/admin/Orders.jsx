/* CODIVIA platform — admin Orders & Sales. Sales figures (GET /admin/shop/orders/stats), orders with
   status tabs + search (GET /admin/shop/orders), and an order dialog with its event timeline and
   "Re-check with Razorpay" (POST …/recheck: asks Razorpay and grants the charts if it was paid). */
import { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { DifficultyBadge, OrderCard, OrderStatusBadge, SalesSummary, ShopEmpty } from '../../components/shop/index.js';
import { useApiList } from '../../hooks/useApiList.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { get, post } from '../../services/apiHelper.js';
import { ADMIN_ORDER, ADMIN_ORDERS, ADMIN_ORDER_RECHECK, ADMIN_ORDER_STATS } from '../../services/endpoints.js';
import { formatMoney } from '../../utils/money.js';

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' }) : '');

function OrderDialog({ orderId, money, onClose, onChanged }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get(ADMIN_ORDER(orderId))
      .then(setOrder)
      .catch((e) => setError(e.message));
  }, [orderId]);
  const recheck = async () => {
    setBusy(true);
    setError('');
    try {
      setOrder(await post(ADMIN_ORDER_RECHECK(orderId)));
      onChanged();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  const settled = order && order.status === 'paid' && order.granted;
  return (
    <Modal
      title={order ? order.receipt : 'Order'}
      subtitle={order ? order.student.name + ' · ' + order.student.email : ''}
      size="lg"
      onClose={onClose}
      footer={
        <div className="shop-actions">
          <button type="button" className="shop-btn" onClick={recheck} disabled={!order || busy || settled} title={settled ? 'Paid and charts granted' : 'Ask Razorpay for this order’s payments'}>
            {busy ? <span className="shop-spin sm" aria-hidden="true" /> : <i className="bi bi-arrow-repeat" aria-hidden="true" />} Re-check with Razorpay
          </button>
          <button type="button" className="shop-btn ghost" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      {error && (
        <div className="cvx-msg err" role="alert">
          {error}
        </div>
      )}
      {!order ? (
        <PageLoader variant="inline" label="Loading order" />
      ) : (
        <div className="shop-admin-order">
          <dl className="shop-kv">
            <div>
              <dt>Status</dt>
              <dd>
                <OrderStatusBadge order={order} /> {order.status === 'paid' && !order.granted && <span className="shop-status err">Charts not granted</span>}
              </dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>{money(order.amount)}</dd>
            </div>
            <div>
              <dt>Razorpay order</dt>
              <dd className="mono">{order.razorpayOrderId}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd className="mono">{order.payment ? order.payment.id + (order.payment.method ? ' · ' + order.payment.method : '') : '—'}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{when(order.createdAt)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{when(order.paidAt) || '—'}</dd>
            </div>
          </dl>
          {order.failure && <div className="cvx-msg err">{order.failure.description}</div>}
          <h4>Charts</h4>
          <ul className="shop-order-items">
            {order.items.map((i) => (
              <li key={i.chart}>
                <span>{i.chart}</span>
                <span>{i.deptName}</span>
                <DifficultyBadge value={i.difficulty} />
                <span className="shop-order-item-amt">{money(i.amount)}</span>
              </li>
            ))}
          </ul>
          <h4>Timeline</h4>
          <ol className="shop-timeline">
            {order.events.map((e, i) => (
              <li key={i} className={e.type}>
                <span className="t">{when(e.at)}</span>
                <b>{e.type.replace(/_/g, ' ')}</b>
                <span className="src">{e.source}</span>
                {e.note && <span className="note">{e.note}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Modal>
  );
}

export default function AdminOrders() {
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [stats, setStats] = useState(null);
  const [version, setVersion] = useState(0);
  const search = useDebounced(query.trim());
  const list = useApiList(ADMIN_ORDERS, { params: { status, search }, reloadKey: version });
  useEffect(() => {
    get(ADMIN_ORDER_STATS)
      .then(setStats)
      .catch(() => setStats(null));
  }, [version]);
  const money = (v) => formatMoney(v, stats);
  const filters = (list.data && list.data.filters) || [];

  return (
    <div className="shop-page">
      <div className="page-head">
        <h1>Orders &amp; Sales</h1>
        <p>Chart store payments. Orders stuck as unpaid can be re-checked with Razorpay.</p>
      </div>
      {stats ? <SalesSummary stats={stats} /> : <PageLoader variant="inline" label="Loading sales" />}

      <section className="card shop-admin-list">
        <div className="card-h shop-admin-tools">
          <div className="shop-seg" role="tablist" aria-label="Order status">
            {filters.map((f) => (
              <button key={f.key} type="button" role="tab" aria-selected={status === f.key} className={status === f.key ? 'on' : ''} onClick={() => setStatus(f.key)}>
                {f.label}
                <small>{f.count}</small>
              </button>
            ))}
          </div>
          <input className="shop-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Receipt, payment ID, student…" aria-label="Search orders" />
        </div>
        <div style={{ padding: 16 }}>
          {list.error && !list.data ? (
            <div className="cvx-msg err" role="alert">
              {list.error}
            </div>
          ) : !list.data || !stats ? (
            <PageLoader variant="inline" label="Loading orders" />
          ) : !list.results.length ? (
            <ShopEmpty icon="bi-receipt" title="No orders" text={search ? 'Nothing matches your search.' : 'Orders appear here when students buy charts.'} />
          ) : (
            <div>
              <div className="shop-orders">
                {list.results.map((o) => (
                  <OrderCard key={o.id} order={o} money={money} onOpen={() => setOpen(o.id)} />
                ))}
              </div>
              <Pagination {...list.pagerProps} itemLabel="orders" />
            </div>
          )}
        </div>
      </section>
      {open && <OrderDialog orderId={open} money={money} onClose={() => setOpen(null)} onChanged={() => setVersion((v) => v + 1)} />}
    </div>
  );
}
