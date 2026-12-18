import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { billingClaimPath } from '../../../../../routes/paths.js';
import { ContextMenu, LinkText, fill } from '../../../components/index.js';

// Invoice # in the bucket list. A click opens its menu (meta.invoiceMenu): copy the number, or
// View Claim (the Claim Edit screen of that claim).
export function InvoiceLink({ invoice, meta }) {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(null);
  const [copied, setCopied] = useState(false);
  const t = meta.claimEdit.text;
  const items = (meta.invoiceMenu || []).map((m) => ({ key: m.key, icon: m.icon, label: fill(m.label, { invoice }), disabled: !m.enabled }));
  const pick = (key) => {
    setMenu(null);
    if (key === 'copy') {
      navigator.clipboard?.writeText(String(invoice)).then(
        () => setCopied(true),
        () => setCopied(false)
      );
      setTimeout(() => setCopied(false), 1500);
    }
    if (key === 'viewClaim') navigate(billingClaimPath(accountId, invoice));
  };
  return (
    <>
      <LinkText
        title={copied ? t.copied : undefined}
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          setMenu({ x: r.left + 40, y: r.bottom + 2 });
        }}
      >
        {invoice}
        {copied && <i className="bi bi-check2 bl-copied" aria-label={t.copied} />}
      </LinkText>
      {menu && <ContextMenu x={menu.x} y={menu.y} items={items} onPick={pick} onClose={() => setMenu(null)} />}
    </>
  );
}
