import { useMemo, useState } from 'react';
import { HistoryFilterCard } from './filters/HistoryFilterCard.jsx';
import { CombinedHistory } from './list/CombinedHistory.jsx';
import { SeparateSections } from './list/SeparateSections.jsx';
import { badRange, filterEntries, lookupOptions, startFilter } from './accountHistoryModel.js';

// Account History tab: every note, activity and system action on the hospital account.
// Filter changes are a draft until Apply, or until the Filters section is collapsed; the
// Combine / Separate switch works at once.
export function AccountHistory({ account, meta }) {
  const entries = useMemo(() => (Array.isArray(account?.history) ? account.history : []), [account]);
  const [applied, setApplied] = useState(() => startFilter(meta));
  const [draft, setDraft] = useState(applied);
  const [open, setOpen] = useState(false);
  const [combined, setCombined] = useState(false);
  const shown = useMemo(() => filterEntries(entries, applied, meta, account), [entries, applied, meta, account]);
  const options = useMemo(() => lookupOptions(entries, meta), [entries, meta]);

  const apply = () => !badRange(draft) && setApplied(draft);
  const toggleOpen = () => {
    if (open) {
      if (badRange(draft)) setDraft(applied); // an impossible range is dropped, not applied
      else setApplied(draft);
    }
    setOpen((o) => !o);
  };

  return (
    <div className="bl-ah">
      <HistoryFilterCard
        draft={draft}
        applied={applied}
        onChange={setDraft}
        open={open}
        onToggle={toggleOpen}
        combined={combined}
        onCombine={() => setCombined((c) => !c)}
        onApply={apply}
        onRestore={() => setDraft(startFilter(meta))}
        options={options}
        meta={meta}
      />
      {!applied.types.length ? (
        <p className="bl-empty-box">{meta.acctHistory.text.noTypes}</p>
      ) : combined ? (
        <CombinedHistory rows={shown} meta={meta} />
      ) : (
        <SeparateSections rows={shown} types={applied.types} meta={meta} />
      )}
    </div>
  );
}
