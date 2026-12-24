import { BillingModal, FieldGrid, dateTime, fill, localDate } from '../../../../components/index.js';

// One history entry in its own window: the facts, then the full text.
export function HistoryEntryWindow({ row, meta, onClose }) {
  const t = meta.acctHistory.text;
  const type = meta.acctHistoryTypes.find((x) => x.key === row.type);
  const section = type?.title || type?.label || '';
  const values = { ...row, when: dateTime(row.at), expiresAt: row.expiresAt ? localDate(row.expiresAt) : '' };
  return (
    <BillingModal title={row.noteType ? fill(t.windowTitle, { section, type: row.noteType }) : section} onClose={onClose} closeLabel={t.close} width={760}>
      <FieldGrid fields={meta.acctHistoryWindow} values={values} columns={4} dash={meta.text.dash} />
      <h4 className="bl-ah-heading">{t.fullText}</h4>
      {row.detail ? <p className="bl-ah-note">{row.detail}</p> : <p className="bl-muted">{t.noDetail}</p>}
    </BillingModal>
  );
}
