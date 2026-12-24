import { FieldGrid } from '../../../../../components/index.js';

// Amount of a history event and the bucket's balance / status right after it (meta.historyFacts).
export function HistoryFacts({ event, meta }) {
  return <FieldGrid fields={meta.historyFacts} values={event} columns={meta.historyFacts.length} />;
}
