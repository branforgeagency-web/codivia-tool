import { MiniTable } from '../../../../components/index.js';

// Legend of a line's payment mechanism: the pricing methods it uses and its pricing extensions
// (lists and column names from meta.pricingMethods / pricingExtensions / rateLegend).
export function RatesLegend({ line, meta }) {
  const methods = (line.methods || []).map((k) => meta.pricingMethods[k]).filter(Boolean);
  const exts = (line.extensions || []).map((id) => ({ id, desc: meta.pricingExtensions[id] || '' }));
  return (
    <div className="bl-legend">
      {!!methods.length && <MiniTable columns={meta.rateLegend.methodColumns} rows={methods} rowKey={(r) => r.abbr} />}
      {!!exts.length && <MiniTable columns={meta.rateLegend.extensionColumns} rows={exts} rowKey={(r) => r.id} />}
    </div>
  );
}

export const hasLegend = (line) => Boolean(line.methods?.length || line.extensions?.length);
