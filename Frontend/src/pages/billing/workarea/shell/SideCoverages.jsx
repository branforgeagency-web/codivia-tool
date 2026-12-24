import { SideBlock } from './SideBlock.jsx';

// Coverages in filing order.
export function SideCoverages({ coverages = [], title }) {
  if (!coverages.length) return null;
  return (
    <SideBlock title={title}>
      <ol className="bl-side-list">
        {[...coverages]
          .sort((a, b) => a.rank - b.rank)
          .map((c) => (
            <li key={c._id || c.rank} title={[c.payer, c.plan].filter(Boolean).join(' - ')}>
              {[c.payer, c.plan].filter(Boolean).join(' - ')}
            </li>
          ))}
      </ol>
    </SideBlock>
  );
}
