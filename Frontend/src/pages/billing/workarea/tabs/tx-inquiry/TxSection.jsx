import { useState } from 'react';
import { ColumnsHandle, DataTable, SectionCard, SegmentedButtons, TotalBadge, exportCsv, fill } from '../../../components/index.js';
import { TxCell } from './TxCell.jsx';
import { txText } from './txText.js';
import { TxFilterBar } from './TxFilterBar.jsx';
import { TxSectionTools } from './TxSectionTools.jsx';
import { TxRowMenu } from './TxRowMenu.jsx';
import { TxDetailModal } from './detail/TxDetailModal.jsx';
import { canSelect, filterTx, groupCharges, pairRows, payersOf, sectionTx, sortRows, totalOf } from './txModel.js';

const DEFAULT_TOOLS = ['select', 'filters', 'export'];
const firstSort = (group) => ({ key: group.columns[0].key, dir: 'asc' }); // charges start sorted by their group

// One section of Tx Inquiry (Charges, Payments and Refunds, Adjustments, System Adjustments …) from
// meta.txSections: total badge, group-by bar (charges), tools, optional filters and the table.
// Rows sort by their headers; a reversal stays bracketed under its original.
export function TxSection({ section, transactions, meta, accountNo }) {
  const t = meta.text;
  const groups = meta.txChargeGroups;
  const tools = section.tools || DEFAULT_TOOLS;
  const selectable = tools.includes('select');
  const [groupKey, setGroupKey] = useState(groups[0]?.key);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filter, setFilter] = useState({ text: '', payer: '' });
  const [picked, setPicked] = useState(() => new Set());
  const [sort, setSort] = useState(section.groupable ? firstSort(groups[0]) : section.sort || null); // { key, dir }
  const [menu, setMenu] = useState(null); // { x, y, row }
  const [detailAt, setDetailAt] = useState(null); // index in `rows`

  const mine = sectionTx(section, transactions);
  const shown = filterTx(mine, filter);
  const group = groups.find((g) => g.key === groupKey) || groups[0];
  const rows = section.groupable ? sortRows(groupCharges(shown, group.key), sort) : pairRows(shown, sort);
  const columns = section.groupable ? group.columns : section.columns;
  const total = totalOf(shown);

  const toggle = (id) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const sortBy = (key) => setSort((s) => ({ key, dir: s?.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
  const openMenu = (e, row) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: r.left, y: r.bottom + 2, row });
  };
  const onMenuPick = (key, row) => {
    setMenu(null);
    if (key === 'detail') setDetailAt(rows.findIndex((r) => r.id === row.id));
  };
  const pickGroup = (k) => {
    setGroupKey(k);
    setSort(firstSort(groups.find((g) => g.key === k)));
    setPicked(new Set()); // row ids change with the grouping
  };

  return (
    <SectionCard
      tone={section.tone}
      icon={section.icon}
      title={section.label}
      aside={rows.length ? <TotalBadge label={fill(t.totalCount, { n: total.n })} amount={total.amount} /> : null}
      className="bl-tx-sec"
    >
      {section.groupable && <SegmentedButtons label={t.groupBy} items={groups} value={group.key} onChange={pickGroup} moreLabel={t.groupMore} />}
      <TxSectionTools
        actions={section.actions}
        tools={tools}
        meta={meta}
        hasRows={rows.length > 0}
        picked={picked.size > 0}
        onSelectAll={() => setPicked(new Set(rows.filter(canSelect).map((r) => r.id)))}
        onDeselectAll={() => setPicked(new Set())}
        filtersOpen={filtersOpen}
        onFilters={() => setFiltersOpen((o) => !o)}
        onExport={() => exportCsv(`${accountNo}-${section.key}.csv`, columns, rows, txText)}
      />
      {filtersOpen && <TxFilterBar filter={filter} onChange={setFilter} payers={payersOf(mine)} text={t} />}
      {(rows.length > 0 || !section.system) && (
        <div className="bl-tx-table">
          <DataTable
            className="bl-txt"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            selection={selectable ? { ids: picked, onToggle: toggle, canSelect } : undefined}
            corner={<ColumnsHandle title={t.rearrangeColumns} />}
            sort={{ ...sort, onSort: sortBy, label: (c) => fill(t.sortBy, { col: c.label }) }}
            rowClass={(r) => [r.reversed && 'reversed', r.reversalOf && 'reversal'].filter(Boolean).join(' ')}
            renderCell={(c, r) => <TxCell col={c} row={r} meta={meta} onMenu={openMenu} />}
            empty={t.noTransactions}
          />
        </div>
      )}
      {menu && <TxRowMenu menu={menu} meta={meta} onPick={onMenuPick} onClose={() => setMenu(null)} />}
      {detailAt !== null && detailAt >= 0 && <TxDetailModal list={rows} start={detailAt} meta={meta} onClose={() => setDetailAt(null)} />}
    </SectionCard>
  );
}
