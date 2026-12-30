import { StatCard } from '../../../components/ui/StatCard.jsx';
import { fill, money } from '../components/index.js';

const show = (value, type) => (type === 'money' ? money(value) : value);

// Headline figures (tiles = meta.dashboard.tiles, totals from GET /billing/dashboard).
export function DashboardTiles({ tiles, totals }) {
  return (
    <div className="stat-row">
      {tiles.map((tile, i) => {
        const inCaption = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, show(v, tile.captionType)]));
        return <StatCard key={tile.key} k={tile.label} v={show(totals[tile.key], tile.type)} s={fill(tile.caption, inCaption)} teal={i === 0} />;
      })}
    </div>
  );
}
