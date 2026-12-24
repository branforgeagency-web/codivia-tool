import { date } from '../../components/index.js';
import { SideBlock } from './SideBlock.jsx';

// Encounter type, date and location.
export function SideEncounter({ encounter: e }) {
  if (!e?.type) return null;
  return (
    <SideBlock title={e.type}>
      <div className="bl-side-line">
        <i className="bi bi-box-arrow-in-right" aria-hidden /> {date(e.date)}
      </div>
      {e.location && <div className="bl-side-line">{e.location}</div>}
    </SideBlock>
  );
}
