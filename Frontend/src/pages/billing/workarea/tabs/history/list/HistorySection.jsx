import { useState } from 'react';
import { SectionCard, useIdSet } from '../../../../components/index.js';
import { hasDetails, sortByDate } from '../accountHistoryModel.js';
import { HistoryEntryWindow } from './HistoryEntryWindow.jsx';
import { HistoryTable } from './HistoryTable.jsx';
import { SectionTools } from './SectionTools.jsx';

// One history section: "n of m loaded", Show / Hide Details (opens the rows that have more to show), the rows (newest first, Load More past a
// page) or the empty note. notes = note columns (P); grouped = day headings (combined list).
export function HistorySection({ card, rows, notes = false, grouped = false, empty, meta }) {
  const c = meta.acctHistory;
  const [dir, setDir] = useState('desc');
  const [limit, setLimit] = useState(c.pageSize);
  const open = useIdSet();
  const [viewing, setViewing] = useState(null);
  const sorted = sortByDate(rows, dir);
  const loaded = sorted.slice(0, limit);
  const withMore = loaded.filter((r) => hasDetails(r, meta)).map((r) => r._id);
  const allOpen = withMore.length > 0 && withMore.every((id) => open.ids.has(id));
  const columns = meta.acctHistoryColumns.filter((col) => notes || !col.notesOnly);
  return (
    <SectionCard
      tone={card.tone}
      icon={card.icon}
      title={card.label}
      className="bl-ah-section"
      aside={
        rows.length > 0 && (
          <SectionTools loaded={loaded.length} total={rows.length} allOpen={allOpen} canDetail={withMore.length > 0} onDetails={() => (allOpen ? open.clear() : open.setAll(withMore))} text={c.text} />
        )
      }
    >
      {rows.length ? (
        <>
          <HistoryTable rows={loaded} columns={columns} grouped={grouped} open={open} onView={setViewing} sort={{ dir, onSort: () => setDir((d) => (d === 'desc' ? 'asc' : 'desc')) }} meta={meta} />
          {loaded.length < rows.length && (
            <button type="button" className="bl-btn small bl-ah-more" onClick={() => setLimit((l) => l + c.pageSize)}>
              {c.text.loadMore}
            </button>
          )}
        </>
      ) : (
        <p className="bl-muted">{empty || c.text.noHistory}</p>
      )}
      {viewing && <HistoryEntryWindow row={viewing} meta={meta} onClose={() => setViewing(null)} />}
    </SectionCard>
  );
}
