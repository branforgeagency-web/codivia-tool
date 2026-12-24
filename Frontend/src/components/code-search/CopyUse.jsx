/* Finished code: Copy, and Use code when Code Search was opened from a chart (onUse). */
import React from 'react';

export function CopyUse({ code, desc, useLabel = 'Use code', onUse, small }) {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div className={'ib-use' + (small ? ' sm' : '')} onClick={(e) => e.stopPropagation()}>
      <b className="ib-code">{code}</b>
      <span className="ib-use-d">{desc}</span>
      <button
        type="button"
        className="ib-btn"
        onClick={() => {
          navigator.clipboard?.writeText(code)?.catch?.(() => {});
          setCopied(true);
        }}
      >
        {copied ? '✓ Copied' : 'Copy'}
      </button>
      {onUse && (
        <button type="button" className="ib-btn primary" onClick={() => onUse(code, desc)}>
          {useLabel}
        </button>
      )}
    </div>
  );
}
