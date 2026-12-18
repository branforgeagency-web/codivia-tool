import { SectionBoundary } from '../../../../components/index.js';
import { HistorySection } from './HistorySection.jsx';

// "Separate By Activity Type": a section per ticked type, in config order, empty ones included.
export function SeparateSections({ rows, types, meta }) {
  const t = meta.acctHistory.text;
  return meta.acctHistoryTypes
    .filter((x) => types.includes(x.key))
    .map((x) => (
      <SectionBoundary key={x.key} resetKey={rows} label={x.label} message={t.sectionError}>
        <HistorySection
          card={{ label: x.title || x.label, icon: x.icon, tone: x.tone }}
          rows={rows.filter((r) => r.type === x.key)}
          notes={x.kind === 'note'}
          meta={meta}
        />
      </SectionBoundary>
    ));
}
