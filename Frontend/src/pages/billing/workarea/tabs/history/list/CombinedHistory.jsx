import { SectionBoundary } from '../../../../components/index.js';
import { HistorySection } from './HistorySection.jsx';

// "Combine All Activity Types": one History list of every ticked type, by day.
export function CombinedHistory({ rows, meta }) {
  const c = meta.acctHistory;
  return (
    <SectionBoundary resetKey={rows} label={c.combined.label} message={c.text.sectionError}>
      <HistorySection card={c.combined} rows={rows} notes grouped empty={c.text.nothingCombined} meta={meta} />
    </SectionBoundary>
  );
}
