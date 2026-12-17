import { Money } from '../../components/index.js';
import { SideBlock } from './SideBlock.jsx';

// Account total and its parts (parts and labels from meta.sideBalances).
export function SideBalances({ account, parts, text }) {
  const b = account.balances || {};
  return (
    <SideBlock title={text.balances}>
      <div className="bl-side-bal">
        <div>
          <span className="bl-muted">{text.total}</span>
          <Money value={account.totalBalance} strong className="big" />
        </div>
        <div className="bl-side-bal-parts">
          {parts.map((p) => (
            <SidePart key={p.key} label={p.label} value={b[p.key]} />
          ))}
        </div>
      </div>
    </SideBlock>
  );
}

function SidePart({ label, value }) {
  return (
    <>
      <span>{label}</span>
      <Money value={value} />
    </>
  );
}
