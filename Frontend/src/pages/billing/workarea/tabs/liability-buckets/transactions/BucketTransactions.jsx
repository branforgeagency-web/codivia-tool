import { TxSections } from '../../tx-inquiry/TxSections.jsx';

// Transactions tab of a bucket: Tx Inquiry limited to the transactions this bucket holds
// (bucket.txIds, worked out by the server so they add up to the bucket's row).
export function BucketTransactions({ account, bucket, meta }) {
  const ids = new Set(bucket.txIds || []);
  const transactions = (account.transactions || []).filter((t) => ids.has(t._id));
  const name = [account.accountNo, bucket.rows?.[0]?.invoice || bucket.kind].join('-');
  return <TxSections transactions={transactions} meta={meta} exportName={name} inBucket />;
}
