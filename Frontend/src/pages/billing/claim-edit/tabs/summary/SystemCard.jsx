import { SectionCard } from '../../../components/index.js';
import { SystemGroup } from './SystemGroup.jsx';

// System card: the claim's context, processing records and account / bucket, by config group.
export function SystemCard({ system, meta }) {
  const c = meta.claimEdit;
  return (
    <SectionCard tone={c.cards.system.tone} icon={c.cards.system.icon} title={c.cards.system.label}>
      {c.systemGroups.map((g) => (
        <SystemGroup key={g.key} group={g} values={system} dash={meta.text.dash} />
      ))}
    </SectionCard>
  );
}
