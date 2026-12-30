/* Biller's My Purchases (route /my-purchases for billers): medical billing packages only; the server
   filters them (GET /my-purchases). No Buy tab: the packages on sale are coding chart packs. */
import { useEffect, useState } from 'react';
import { PurchaseTable } from '../../../components/purchases/PurchaseTable.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { get } from '../../../services/apiHelper.js';
import { MY_PURCHASES } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

export default function BillingPurchases() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    get(MY_PURCHASES, { signal: ctrl.signal })
      .then((d) => !ctrl.signal.aborted && setData(d))
      .catch((e) => !ctrl.signal.aborted && setError(e));
    return () => ctrl.abort();
  }, [attempt]);

  if (error) return <ErrorState message={errorText(error)} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data) return <PageLoader />;
  const { text, results, states, currency } = data;

  return (
    <div className="pu-page">
      <div className="page-head">
        <h1>{text.title}</h1>
        <p>{text.subtitle}</p>
      </div>
      <div className="charts-section-head">
        <div>
          <h2>{text.myTitle}</h2>
          <p>{text.mySubtitle}</p>
        </div>
      </div>
      <div className="pu-section">
        <PurchaseTable rows={results} withCharts={false} states={states} currency={currency} text={text} />
      </div>
    </div>
  );
}
