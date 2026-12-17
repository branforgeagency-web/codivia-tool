// Back + Previous / Next Sequence line above an opened bucket.
export function BucketNav({ text, onBack, prev, next, onOpen }) {
  return (
    <div className="bl-bnav">
      <button type="button" className="bl-btn small" onClick={onBack}>
        <i className="bi bi-arrow-return-left" aria-hidden /> {text.back}
      </button>
      <span className="bl-bnav-seq">
        <button type="button" className="bl-plain" disabled={!prev} onClick={() => onOpen(prev._id)}>
          <i className="bi bi-arrow-left" aria-hidden /> {text.prevSequence}
        </button>
        <button type="button" className="bl-plain" disabled={!next} onClick={() => onOpen(next._id)}>
          {text.nextSequence} <i className="bi bi-arrow-right" aria-hidden />
        </button>
      </span>
    </div>
  );
}
