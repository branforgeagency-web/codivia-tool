import { useState } from 'react';
import { ContextMenu, Toolbar } from '../../components/index.js';

// Claim toolbar from config: Claim Actions opens its menu, Claim Errors shows / hides the panel.
export function ClaimToolbar({ items, actions, onErrors }) {
  const [menu, setMenu] = useState(null);
  const handlers = {
    claimErrors: onErrors,
    claimActions: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      setMenu({ x: r.left, y: r.bottom + 2 });
    },
  };
  return (
    <>
      <Toolbar items={items} handlers={handlers} />
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={actions.map((a) => ({ key: a.key, label: a.label, disabled: !a.enabled }))}
          onPick={() => setMenu(null)}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}
