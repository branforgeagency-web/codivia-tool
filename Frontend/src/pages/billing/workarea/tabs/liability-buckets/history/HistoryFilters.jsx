import { Expander, SectionCard, SegmentedButtons } from '../../../../components/index.js';
import { AdvancedFilters } from './AdvancedFilters.jsx';
import { CategoryCheck } from './CategoryCheck.jsx';

// Filters card: a box per event category, how far back to look, and the advanced filters.
export function HistoryFilters({ filter, onChange, users, meta }) {
  const t = meta.text;
  const card = meta.bucketHistory.filters;
  return (
    <SectionCard tone={card.tone} icon={card.icon} title={card.label} collapsible labels={t.aria}>
      <div className="bl-hf-main">
        {meta.historyCategories.map((c) => (
          <CategoryCheck key={c.key} category={c} filter={filter} onChange={onChange} meta={meta} />
        ))}
        <SegmentedButtons label={t.showLast} items={meta.historyPeriods} value={filter.period} onChange={(period) => onChange({ ...filter, period })} />
      </div>
      <Expander title={t.advancedFilters}>
        <AdvancedFilters filter={filter} onChange={onChange} users={users} meta={meta} />
      </Expander>
    </SectionCard>
  );
}
