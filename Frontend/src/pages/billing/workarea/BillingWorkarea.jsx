/* Medical billing workarea (route /billing/claims/:accountId): one hospital account.
   Layout: top bar · account sidebar (left) · tabs + title + toolbar + the tab's screen.
   Tabs, toolbar and wording come from GET /billing/meta; the account from GET /billing/accounts/:id.
   Each tab is its own folder under tabs/ (see tabs/registry.js). */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { SectionBoundary } from '../../../components/ui/SectionBoundary.jsx';
import { useSession } from '../../../context/SessionContext.jsx';
import { PATHS, billingAccountPath } from '../../../routes/paths.js';
import { get } from '../../../services/apiHelper.js';
import { BILLING_ACCOUNT } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { NotBuilt, TabStrip, Toolbar, fill, useBillingMeta } from '../components/index.js';
import { AccountSidebar } from './shell/AccountSidebar.jsx';
import { TopBar } from './shell/TopBar.jsx';
import { TAB_SCREENS } from './tabs/registry.js';
import '../billing.css';

export default function BillingWorkarea() {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const { meta, error: metaError } = useBillingMeta();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    setError(null);
    get(BILLING_ACCOUNT(accountId))
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [accountId]);
  useEffect(load, [load, reloadKey]);

  const err = metaError || error;
  if (err && !data) {
    return (
      <div className="bl-root bl-center">
        <p className="bl-error">{errorText(err)}</p>
        <button type="button" className="bl-btn" onClick={() => navigate(PATHS.billingClaims)}>
          <i className="bi bi-arrow-left" aria-hidden /> {meta?.text?.claimsTitle}
        </button>
      </div>
    );
  }
  if (!meta || !data) return <PageLoader />;

  const { account, position } = data;
  const t = meta.text;
  const current = tab || meta.defaultTab;
  const tabInfo = meta.tabs.find((x) => x.key === current) || meta.tabs[0];
  const Screen = tabInfo.ready && TAB_SCREENS[tabInfo.key];
  const handlers = {
    refresh: () => setReloadKey((k) => k + 1),
    prev: position.prev ? () => navigate(billingAccountPath(position.prev)) : null,
    next: position.next ? () => navigate(billingAccountPath(position.next)) : null,
    list: () => navigate(PATHS.billingClaims),
  };

  return (
    <div className="bl-root">
      <TopBar accountNo={account.accountNo} userName={session.user.name} text={t} />
      <div className="bl-body">
        <AccountSidebar account={account} meta={meta} />
        <main className={`bl-main ${loading ? 'is-loading' : ''}`}>
          <TabStrip items={meta.tabs} value={tabInfo.key} onChange={setTab} label={t.aria.accountTabs} />
          <div className="bl-stage">
            <h2 className="bl-title">
              {tabInfo.title || tabInfo.label} - {fill(t.accountsOf, { n: position.index, total: position.total })}
            </h2>
            <Toolbar items={meta.toolbar} handlers={handlers} />
            <SectionBoundary resetKey={tabInfo.key} label={tabInfo.label}>
              {Screen ? (
                <Screen key={account.id} account={account} meta={meta} />
              ) : (
                <NotBuilt title={tabInfo.label} text={t.notBuilt} />
              )}
            </SectionBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
