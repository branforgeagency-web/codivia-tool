/* CODIVIA platform — admin sales figures: revenue, paid orders, charts sold, buyers, open / failed
   orders, revenue per department and per day. Data: GET /admin/shop/orders/stats (pass `stats`).
   Used on the admin Overview and the Orders page. */
import { Link } from 'react-router-dom';
import { StatCard } from '../ui/StatCard.jsx';
import { PATHS } from '../../routes/paths.js';
import { formatMoney } from '../../utils/money.js';

export function SalesSummary({ stats, showLink = false, title = 'Chart Store Sales' }) {
  if (!stats) return null;
  const money = (v) => formatMoney(v, stats);
  const topDept = Math.max(1, ...stats.byDept.map((d) => d.revenue));
  const topDay = Math.max(1, ...stats.daily.map((d) => d.revenue));
  return (
    <section className="card shop-sales">
      <div className="card-h">
        <h3>{title}</h3>
        {showLink && (
          <Link to={PATHS.adminOrders} className="shop-btn ghost sm">
            Orders <i className="bi bi-arrow-right" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="stat-row shop-sales-stats">
        <StatCard k="Revenue" v={money(stats.revenue)} s="all paid orders" teal={true} />
        <StatCard k="Paid Orders" v={stats.paidOrders} s={stats.buyers + ' buyers'} />
        <StatCard k="Charts Sold" v={stats.chartsSold} s="granted to students" />
        <StatCard k="Needs Attention" v={stats.openOrders + stats.failedOrders} s={stats.openOrders + ' open · ' + stats.failedOrders + ' failed'} />
      </div>
      <div className="shop-sales-grid">
        <div>
          <h4>Revenue by department</h4>
          {stats.byDept.length ? (
            <ul className="shop-bars">
              {stats.byDept.map((d) => (
                <li key={d.dept}>
                  <span className="shop-bars-name" title={d.name}>
                    {d.name}
                  </span>
                  <span className="shop-bars-track" aria-hidden="true">
                    <span style={{ width: (d.revenue / topDept) * 100 + '%' }} />
                  </span>
                  <b>{money(d.revenue)}</b>
                  <small>{d.charts + ' charts'}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="shop-dash-empty">No paid orders yet.</p>
          )}
        </div>
        <div>
          <h4>{'Last ' + stats.daily.length + ' days'}</h4>
          <div className="shop-days" role="img" aria-label={'Daily revenue for the last ' + stats.daily.length + ' days'}>
            {stats.daily.map((d) => (
              <span key={d.date} title={d.date + ': ' + money(d.revenue) + ' · ' + d.orders + ' orders'}>
                <span style={{ height: Math.max(2, (d.revenue / topDay) * 100) + '%' }} className={d.revenue ? '' : 'zero'} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
