import { DataTable, SectionCard, dateTime } from '../../../components/index.js';

// History tab: every claim event, newest first.
export function ClaimHistoryTab({ claim, meta }) {
  const c = meta.claimEdit;
  return (
    <SectionCard tone={c.cards.history.tone} icon={c.cards.history.icon} title={c.cards.history.label}>
      <DataTable
        className="bl-ah-table"
        columns={c.historyColumns}
        rows={claim.events}
        empty={c.text.noHistory}
        renderCell={(col, row) =>
          col.key === 'at' ? (
            dateTime(row.at)
          ) : col.key === 'event' ? (
            <span>
              <i className={`bi ${row.icon}`} aria-hidden /> {row.event}
            </span>
          ) : (
            row[col.key] || ''
          )
        }
      />
    </SectionCard>
  );
}
