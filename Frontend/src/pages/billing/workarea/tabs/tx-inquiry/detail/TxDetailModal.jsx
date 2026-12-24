import { useState } from 'react';
import { BillingModal, CardStack, useIdSet } from '../../../../components/index.js';
import { DETAIL_SECTIONS } from './sections/index.js';
import { TxDetailHeader } from './TxDetailHeader.jsx';
import { TxDetailNav } from './TxDetailNav.jsx';

const openKeys = (cards) => cards.filter((c) => !c.collapsed).map((c) => c.key);
// Sections of the type that have data (needs = a detail list, e.g. remittance lines).
const cardsOf = (meta, tx) => (meta.txDetailSections[tx.type] || []).filter((c) => !c.needs || tx.detail?.[c.needs]?.length);

// "Details for Transaction" window: header band, navigation through the list it was opened from,
// then the sections of meta.txDetailSections for the transaction type (one component each).
export function TxDetailModal({ list, start, meta, onClose }) {
  const t = meta.text;
  const [index, setIndex] = useState(start);
  const tx = list[index];
  const cards = cardsOf(meta, tx);
  const open = useIdSet(openKeys(cards));
  const allOpen = cards.every((c) => open.ids.has(c.key));
  const go = (i) => {
    setIndex(i);
    open.setAll(openKeys(cardsOf(meta, list[i])));
  };
  return (
    <BillingModal title={t.detailTitle} onClose={onClose} closeLabel={t.close} width={920}>
      <TxDetailHeader tx={tx} meta={meta} />
      <TxDetailNav
        index={index}
        count={list.length}
        onGo={go}
        showRemit={!!tx.detail?.lines}
        allOpen={allOpen}
        onExpandAll={() => (allOpen ? open.clear() : open.setAll(cards.map((c) => c.key)))}
        text={t}
      />
      <div className="bl-txd-body">
        <CardStack key={tx._id} cards={cards} registry={DETAIL_SECTIONS} tx={tx} meta={meta} openIds={open.ids} onToggle={open.toggle} />
      </div>
    </BillingModal>
  );
}
