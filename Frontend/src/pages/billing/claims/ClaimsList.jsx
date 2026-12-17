/* Claims page (route /billing/claims): the hospital accounts to work. Click a row to open the
   billing workarea. Columns and wording come from GET /billing/meta. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { Pagination } from '../../../components/ui/Pagination.jsx';
import { useApiList } from '../../../hooks/useApiList.js';
import { useDebounced } from '../../../hooks/useDebounced.js';
import { billingAccountPath } from '../../../routes/paths.js';
import { BILLING_ACCOUNTS } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';
import { DataTable, SearchBox, fill, useBillingMeta } from '../components/index.js';
import { statusOf } from '../workarea/tabs/liability-buckets/bucketModel.js';
import { ClaimsCell } from './ClaimsCell.jsx';
import '../billing.css';

export default function ClaimsList() {
  const { meta, error: metaError } = useBillingMeta();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim(), 300);
  const list = useApiList(BILLING_ACCOUNTS, { params: { search: q }, limit: meta?.limits?.defaultLimit, enabled: Boolean(meta) });

  if (metaError) return <div className="bl-page"><p className="bl-error">{errorText(metaError)}</p></div>;
  if (!meta) return <PageLoader />;
  const t = meta.text;

  return (
    <div className="bl-page">
      <div className="page-head">
        <div>
          <h1>{t.claimsTitle}</h1>
          <p className="bl-muted">{t.claimsIntro}</p>
        </div>
      </div>
      <div className="bl-list-tools">
        <SearchBox value={search} onChange={setSearch} placeholder={t.searchPlaceholder} maxLength={meta.limits.search} clearLabel={t.aria.clearSearch} />
        {!list.loading && <span className="bl-count">{fill(t.resultCount, { n: list.data?.totalResults ?? 0 })}</span>}
      </div>
      {list.error && <p className="bl-error">{errorText(list.error)}</p>}
      <div className={`bl-table-wrap ${list.pagerProps?.loading ? 'is-loading' : ''}`}>
        <DataTable
          className="bl-table"
          columns={t.listColumns}
          rows={list.results}
          renderCell={(c, r) => <ClaimsCell col={c} row={r} statusOf={(k) => statusOf(meta, k)} />}
          onRowClick={(r) => navigate(billingAccountPath(r.id))}
          empty={!list.loading && t.empty}
        />
      </div>
      <Pagination {...list.pagerProps} itemLabel={t.itemLabel} />
    </div>
  );
}
