import { ContextMenu } from '../../../components/index.js';
import { menuKey } from './txModel.js';

// Menu opened from a payment / refund / adjustment date: items per type (meta.txRowMenu) with
// labels from meta.txMenuItems; items not built yet are disabled with a hint.
export function TxRowMenu({ menu, meta, onPick, onClose }) {
  const keys = meta.txRowMenu[menuKey(menu.row)] || [];
  const items = keys.map((k) => {
    if (k === '|') return k;
    const it = meta.txMenuItems[k] || {};
    return { key: k, label: it.label || k, disabled: !it.enabled, title: it.enabled ? undefined : meta.text.actionNotBuilt };
  });
  return <ContextMenu x={menu.x} y={menu.y} items={items} onPick={(k) => onPick(k, menu.row)} onClose={onClose} />;
}
