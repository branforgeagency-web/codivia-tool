import { useState } from 'react';
import { CheckOption } from '../../../components/index.js';
import { TxSection } from './TxSection.jsx';
import { sectionsFor, visibleTx } from './txModel.js';

// Transactions by section with the options above them (meta.txOptions): adjustments in their own
// section or not, reversal pairs shown or not. Used by the account's Tx Inquiry and by a bucket's
// Transactions tab (inBucket = start from each option's bucketDefault).
export function TxSections({ transactions, meta, exportName, inBucket = false }) {
  const [opts, setOpts] = useState(() => Object.fromEntries(meta.txOptions.map((o) => [o.key, (inBucket ? o.bucketDefault : undefined) ?? o.default])));
  const shown = visibleTx(transactions, opts.viewAll);
  const sections = sectionsFor(meta.txSections, opts.separateAdjustments);
  return (
    <div className="bl-tx">
      <div className="bl-tx-opts">
        {meta.txOptions.map((o) => (
          <CheckOption key={o.key} label={o.label} checked={Boolean(opts[o.key])} onChange={(v) => setOpts((s) => ({ ...s, [o.key]: v }))} />
        ))}
      </div>
      {sections.map((s) => (
        <TxSection key={s.key} section={s} transactions={shown} meta={meta} accountNo={exportName} />
      ))}
    </div>
  );
}
