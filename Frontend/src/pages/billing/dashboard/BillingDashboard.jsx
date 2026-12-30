/* Biller's dashboard (route /dashboard for billers). Figures: GET /billing/dashboard, worked out on
   the server; tiles, columns and wording: meta.dashboard. */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { useSession } from '../../../context/SessionContext.jsx';
import { PATHS, billingAccountPath } from '../../../routes/paths.js';
import { get } from '../../../services/apiHelper.js';
import { BILLING_DASHBOARD } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { DataTable, SectionCard, fill, useBillingMeta } from '../components/index.js';
import { BucketBalances } from './BucketBalances.jsx';
import { DashboardCell } from './DashboardCell.jsx';
import { DashboardTiles } from './DashboardTiles.jsx';
import '../billing.css';
import './billingDashboard.css';

export default function BillingDashboard() {
  const { meta, error: metaError } = useBillingMeta();
  const { session } = useSession();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    get(BILLING_DASHBOARD, { signal: ctrl.signal })
      .then((d) => !ctrl.signal.aborted && setData(d))
      .catch((e) => !ctrl.signal.aborted && setError(e));
    return () => ctrl.abort();
  }, [attempt]);

  if (metaError) return <div className="bl-page"><p className="bl-error">{errorText(metaError)}</p></div>;
  if (error) return <ErrorState message={errorText(error)} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!meta || !data) return <PageLoader />;

  const d = meta.dashboard;
  const t = d.text;
  const cell = (c, r) => <DashboardCell col={c} row={r} text={t} />;

  return (
    <div className="bl-page">
      <div className="page-head bl-dash-head">
        <div>
          <h1>{fill(t.welcome, { name: session.user.name.split(' ')[0] })}</h1>
          <p className="bl-muted">{t.intro}</p>
        </div>
        <Link className="btn btn-teal" to={PATHS.billingClaims}>{t.openClaims}</Link>
      </div>
      <DashboardTiles tiles={d.tiles} totals={data.totals} />
      <div className="bl-dash-grid">
        <SectionCard tone="red" icon="bi-flag" title={t.attention} className="wide">
          <div className="bl-dash-scroll">
            <DataTable className="bl-table" columns={d.attentionColumns} rows={data.attention} renderCell={cell} onRowClick={(r) => navigate(billingAccountPath(r.accountId))} empty={t.attentionEmpty} />
          </div>
        </SectionCard>
        <SectionCard tone="green" icon="bi-list-check" title={t.status}>
          <DataTable className="bl-table" columns={d.statusColumns} rows={data.statuses} rowKey={(r) => r.key} renderCell={cell} empty={t.empty} />
        </SectionCard>
        <SectionCard tone="violet" icon="bi-umbrella" title={t.payer}>
          <DataTable className="bl-table" columns={d.payerColumns} rows={data.payers} rowKey={(r) => r.payer} renderCell={cell} empty={t.empty} />
        </SectionCard>
        <SectionCard tone="purple" icon="bi-wallet2" title={t.balances} className="wide">
          <BucketBalances balances={data.balances} />
        </SectionCard>
      </div>
    </div>
  );
}
