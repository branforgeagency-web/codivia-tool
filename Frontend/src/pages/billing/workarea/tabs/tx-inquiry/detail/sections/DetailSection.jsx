import { SectionCard } from '../../../../../components/index.js';

// Frame of every Transaction Detail section: config title / icon / colour; open state comes
// from the window (so Expand All can open every section).
export function DetailSection({ card, meta, openIds, onToggle, aside, children }) {
  return (
    <SectionCard
      tone={card.tone}
      icon={card.icon}
      title={card.label}
      aside={aside}
      collapsible
      labels={meta.text.aria}
      open={openIds.has(card.key)}
      onToggle={() => onToggle(card.key)}
      className="bl-txd-sec"
    >
      {children}
    </SectionCard>
  );
}
