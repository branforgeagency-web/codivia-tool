import { HoverCard, fill } from '../../../../components/index.js';
import { RatesLegend, hasLegend } from './RatesLegend.jsx';

// Payment mechanism of a service line, its rate lines and the contract note; hovering shows the
// legend of the pricing methods and extensions it uses.
export function RatesCell({ line, meta }) {
  const text = meta.text;
  return (
    <HoverCard card={hasLegend(line) ? <RatesLegend line={line} meta={meta} /> : null} width={390}>
      <div className="bl-rates">
        {line.mechanism && <b>{line.mechanism}</b>}
        {(line.rates || []).map((r, i) => (
          <span key={i}>{r}</span>
        ))}
        {line.note && <span className="bl-rates-note">{fill(text.notePrefix, { note: line.note })}</span>}
      </div>
    </HoverCard>
  );
}
