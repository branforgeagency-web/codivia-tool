import { useEffect, useState } from 'react';
import { PurchaseTable } from '../../../components/purchases/PurchaseTable.jsx';
import { get } from '../../../services/apiHelper.js';
import { errorText } from '../../../utils/apiError.js';
import { ADMIN_STUDENT_PURCHASES } from '../../../services/endpoints.js';

// Performance popup: packages this student bought on the home site (GET /admin/students/:id/purchases).
export function StudentPurchases({ userId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    get(ADMIN_STUDENT_PURCHASES(userId))
      .then((r) => live && setData(r))
      .catch((e) => live && setError(errorText(e, 'Could not load purchases.')));
    return () => {
      live = false;
    };
  }, [userId]);

  return (
    <section className="pf-section">
      <h3>
        Purchased packages
        {data && data.statistics.all > 0 && ` · ${data.statistics.active} active of ${data.statistics.all}`}
      </h3>
      {error ? (
        <p className="cvx-msg err">{error}</p>
      ) : !data ? (
        <p className="pf-muted">Loading…</p>
      ) : (
        <PurchaseTable rows={data.results} states={data.states} currency={data.currency} text={data.text} pagination={data.results.length > 10} />
      )}
    </section>
  );
}
