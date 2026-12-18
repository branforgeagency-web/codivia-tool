/* Claim Edit (route /billing/claims/:accountId/claim/:invoice): one claim of a hospital account,
   opened from the bucket list's Invoice # → View Claim. Layout: app bar · "Claim Edit" activity tab ·
   left rail (open claim) · header + toolbar + tabs + the tab's screen · Claim Errors panel (right).
   Wording, tabs and lists come from GET /billing/meta (claimEdit, ub04); the claim from
   GET /billing/accounts/:id/claims/:invoice. Each tab is its own folder under tabs/. */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { useSession } from '../../../context/SessionContext.jsx';
import { billingAccountPath } from '../../../routes/paths.js';
import { get } from '../../../services/apiHelper.js';
import { BILLING_CLAIM } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { NotBuilt, SectionBoundary, TabStrip, useBillingMeta } from '../components/index.js';
import { TopBar } from '../workarea/shell/TopBar.jsx';
import { ClaimErrorsPanel } from './shell/ClaimErrorsPanel.jsx';
import { ClaimHeader } from './shell/ClaimHeader.jsx';
import { ClaimRail } from './shell/ClaimRail.jsx';
import { ClaimToolbar } from './shell/ClaimToolbar.jsx';
import { ClaimSearch } from './shell/ClaimSearch.jsx';
import { ActivityTab } from './shell/ActivityTab.jsx';
import { CLAIM_TABS } from './tabs/registry.js';
import '../billing.css';
import './claimEdit.css';

export default function ClaimEdit() {
  const { accountId, invoice } = useParams();
  const navigate = useNavigate();
  const { session } = useSession();
  const { meta, error: metaError } = useBillingMeta();
  const [claim, setClaim] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('summary');
  const [errorsOpen, setErrorsOpen] = useState(true);
  const [maximized, setMaximized] = useState(false);
  const [focus, setFocus] = useState(null); // claim value picked in Search Claim Values

  useEffect(() => {
    let live = true;
    setClaim(null);
    setError(null);
    get(BILLING_CLAIM(accountId, invoice))
      .then((d) => live && setClaim(d.claim))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [accountId, invoice]);

  const close = () => navigate(billingAccountPath(accountId));
  const err = metaError || error;
  if (err) {
    return (
      <div className="bl-root bl-center">
        <p className="bl-error">{errorText(err)}</p>
        <button type="button" className="bl-btn" onClick={close}>
          <i className="bi bi-arrow-left" aria-hidden /> {meta?.claimEdit?.text?.back}
        </button>
      </div>
    );
  }
  if (!meta || !claim) return <PageLoader />;

  const c = meta.claimEdit;
  const tabInfo = c.tabs.find((x) => x.key === tab) || c.tabs[0];
  const Screen = tabInfo.ready && CLAIM_TABS[tabInfo.key];
  const goTo = (hit) => {
    setTab(hit.tab);
    setFocus({ key: hit.key, at: Date.now() });
  };

  return (
    <div className="bl-root bl-ce">
      <TopBar accountNo={claim.accountNo} userName={session.user.name} text={meta.text} />
      <ActivityTab label={c.text.tab} closeLabel={c.text.close} onClose={close} />
      <div className={`bl-ce-body ${maximized ? 'max' : ''}`}>
        {!maximized && <ClaimRail invoice={claim.invoice} text={c.text} />}
        <main className="bl-ce-main">
          <ClaimHeader claim={claim} text={c.text} maximized={maximized} onMaximize={() => setMaximized((m) => !m)} onClose={close} />
          <ClaimToolbar items={c.toolbar} actions={c.actions} onErrors={() => setErrorsOpen((o) => !o)} />
          <div className="bl-ce-tabsrow">
            <TabStrip items={c.tabs} value={tabInfo.key} onChange={setTab} label={c.text.tab} />
            <ClaimSearch claim={claim} meta={meta} onPick={goTo} />
          </div>
          <div className="bl-ce-stage">
            <SectionBoundary resetKey={tabInfo.key} label={tabInfo.label}>
              {Screen ? <Screen claim={claim} meta={meta} focus={focus} /> : <NotBuilt title={tabInfo.label} text={c.text.notBuilt} />}
            </SectionBoundary>
          </div>
        </main>
        {!maximized && <ClaimErrorsPanel claim={claim} open={errorsOpen} onToggle={() => setErrorsOpen((o) => !o)} text={c.text} />}
      </div>
    </div>
  );
}
