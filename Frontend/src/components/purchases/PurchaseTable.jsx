import { DataTable } from '../ui/DataTable.jsx';
import './purchases.css';

// ---- Package purchases table (admin Purchases page, admin student panel, student My Purchases).
// Rows come from the API (state already worked out there); state labels / tones come from the API too. ----

const DATE = { day: '2-digit', month: 'short', year: 'numeric' };

export const formatDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', DATE) : '—');

export const formatMoney = (amount, currency) => {
  const c = currency || { code: 'INR', locale: 'en-IN' };
  try {
    return new Intl.NumberFormat(c.locale, { style: 'currency', currency: c.code, maximumFractionDigits: 0 }).format(amount || 0);
  } catch {
    return `${c.symbol || ''}${amount || 0}`;
  }
};

export function PurchaseState({ state, states }) {
  const s = (states || []).find((x) => x.key === state) || { label: state, tone: 'muted' };
  return <span className={'pu-state ' + (s.tone || 'muted')}>{s.label}</span>;
}

// What the purchase unlocked: a balance ("12 of 50 chosen") or an older pack's fixed set ("CARDIO 1–50").
function Unlocked({ charts, levelLabel }) {
  const picks = charts.total != null;
  const more = picks ? charts.depts.map((d) => `${d.dept} ${d.count}`).join(' · ') : levelLabel && `${levelLabel} charts`;
  return (
    <div className="pu-user">
      <span className="pu-plain">{picks ? `${charts.picked} of ${charts.total} chosen` : `${charts.dept} ${charts.start}–${charts.end}`}</span>
      {more && <span>{more}</span>}
    </div>
  );
}

function Amount({ r, currency }) {
  if (!r.coupon) return formatMoney(r.amount, currency);
  return (
    <div className="pu-user">
      <span className="pu-plain">{formatMoney(r.amount, currency)}</span>
      <span>
        {r.coupon.code} −{formatMoney(r.coupon.discount, currency)}
      </span>
    </div>
  );
}

function columns({ withUser, withCharts, states, currency, text }) {
  const cols = [];
  if (withUser) {
    cols.push({
      key: 'user',
      header: 'User',
      sortable: true,
      sortValue: (r) => r.user.name,
      render: (r) => (
        <div className="pu-user">
          <b>{r.user.name}</b>
          <span>{r.user.email || r.user.studentId}</span>
        </div>
      ),
    });
  }
  cols.push(
    {
      key: 'package',
      header: 'Package',
      sortable: true,
      sortValue: (r) => r.package.name,
      render: (r) => (
        <div className="pu-user">
          <b>{r.package.name}</b>
          <span>{[r.package.dept, r.package.chartCount != null && `${r.package.chartCount} charts`, r.package.levelLabel].filter(Boolean).join(' · ')}</span>
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortable: true, sortValue: (r) => r.amount, render: (r) => <Amount r={r} currency={currency} /> },
    { key: 'method', header: 'Method', render: (r) => r.method || '—' },
    { key: 'paidAt', header: 'Paid on', sortable: true, sortValue: (r) => r.paidAt || '', render: (r) => formatDate(r.paidAt) },
    {
      key: 'accessExpiresAt',
      header: 'Expires',
      sortable: true,
      sortValue: (r) => r.accessExpiresAt || '9999',
      render: (r) => (
        <div className="pu-user">
          <span className="pu-plain">{r.accessExpiresAt ? formatDate(r.accessExpiresAt) : (text && text.neverExpires) || '—'}</span>
          {r.daysLeft != null && <span>{r.daysLeft} day{r.daysLeft === 1 ? '' : 's'} left</span>}
          {r.refundedAt && <span>Refunded {formatDate(r.refundedAt)}</span>}
        </div>
      ),
    },
    withCharts && {
      key: 'charts',
      header: 'Charts unlocked',
      render: (r) =>
        r.charts ? (
          <Unlocked charts={r.charts} levelLabel={r.package.levelLabel} />
        ) : (
          <span className="pu-user">
            <span>{r.state === 'refunded' ? '—' : (text && text.notUnlocked) || 'Pending'}</span>
          </span>
        ),
    },
    { key: 'state', header: 'Status', render: (r) => <PurchaseState state={r.state} states={states} /> },
  );
  return cols.filter(Boolean);
}

/** rows: API purchase rows. `pagination` false when the page pages on the server. `withCharts` false hides the coding charts unlocked (billers). */
export function PurchaseTable({ rows, withUser = false, withCharts = true, states, currency, text, pagination = true, loading = false }) {
  return (
    <DataTable
      className={'pu-table' + (loading ? ' fading' : '')}
      columns={columns({ withUser, withCharts, states, currency, text })}
      data={rows}
      rowKey="id"
      itemLabel="purchases"
      pagination={pagination}
      emptyMessage={(text && text.empty) || 'No purchases yet.'}
    />
  );
}
