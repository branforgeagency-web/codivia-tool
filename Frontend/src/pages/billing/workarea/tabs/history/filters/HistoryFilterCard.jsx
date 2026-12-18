import { SectionCard } from '../../../../components/index.js';
import { summaryText } from '../accountHistoryModel.js';
import { ActivityTypeGrid } from './ActivityTypeGrid.jsx';
import { EntryDateRange } from './EntryDateRange.jsx';
import { FilterActions } from './FilterActions.jsx';
import { NoteFilterLookups } from './NoteFilterLookups.jsx';
import { NoteOptions } from './NoteOptions.jsx';

// Filters section. Collapsed it sums up what is applied; open it says that closing it applies
// the changes, and holds the Combine / Separate switch.
export function HistoryFilterCard({ draft, applied, onChange, open, onToggle, combined, onCombine, onApply, onRestore, options, meta }) {
  const c = meta.acctHistory;
  const t = c.text;
  const note = open ? t.pendingNote : summaryText(applied, meta);
  return (
    <SectionCard
      tone={c.filters.tone}
      icon={c.filters.icon}
      title={
        <>
          {c.filters.label}
          <span className="bl-pill-note"> - {note}</span>
        </>
      }
      collapsible
      open={open}
      onToggle={onToggle}
      labels={meta.text.aria}
      className="bl-ah-filters"
    >
      <div className="bl-ah-top">
        <EntryDateRange draft={draft} onChange={onChange} text={t} />
        <button type="button" className={`bl-btn small ${combined ? 'on' : ''}`} onClick={onCombine} aria-pressed={combined}>
          {combined ? t.separate : t.combine}
        </button>
      </div>
      <ActivityTypeGrid draft={draft} onChange={onChange} meta={meta} />
      <h4 className="bl-ah-heading">{t.noteFilter}</h4>
      <NoteFilterLookups draft={draft} onChange={onChange} options={options} meta={meta} />
      <NoteOptions draft={draft} onChange={onChange} meta={meta} />
      <FilterActions draft={draft} onApply={onApply} onRestore={onRestore} text={t} />
    </SectionCard>
  );
}
