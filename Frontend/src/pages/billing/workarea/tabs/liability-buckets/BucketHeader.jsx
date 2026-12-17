// Column header line of a bucket (labels from meta.bucketColumns).
export function BucketHeader({ columns }) {
  return (
    <div className="bl-brow head">
      <span className="bl-rank-gap" />
      {columns.map((c) => (
        <span key={c.key} className={`bl-bcell ${c.type}`}>{c.label}</span>
      ))}
    </div>
  );
}
