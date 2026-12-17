import { CardStack } from '../../../../components/index.js';
import { OVERVIEW_CARDS } from './cards/index.js';

// Bucket Overview: two columns of cards; which cards, their order, titles, icons and colours
// come from meta.overview.
export function BucketOverview({ account, bucket, meta, onTab }) {
  return (
    <div className="bl-overview">
      <div className="bl-ov-col">
        <CardStack cards={meta.overview.left} registry={OVERVIEW_CARDS} account={account} bucket={bucket} meta={meta} onTab={onTab} />
      </div>
      <div className="bl-ov-col">
        <CardStack cards={meta.overview.right} registry={OVERVIEW_CARDS} account={account} bucket={bucket} meta={meta} onTab={onTab} />
      </div>
    </div>
  );
}
