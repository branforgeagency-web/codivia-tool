import { SectionCard } from '../../../../../components/index.js';

// Frame of every bucket card: title, icon and colour from the config entry; collapsible.
export function OverviewCard({ card, title, aside, meta, children }) {
  return (
    <SectionCard tone={card.tone} icon={card.icon} title={title || card.label} aside={aside} collapsible labels={meta.text.aria} className="bl-ov-card">
      {children}
    </SectionCard>
  );
}
