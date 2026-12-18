import { SectionCard, time } from '../../../components/index.js';
import { dayHeading } from '../../../workarea/tabs/history/accountHistoryModel.js';

// Recent History: the claim's events by day, newest first (time, icon, event, comment).
export function RecentHistoryCard({ events, meta }) {
  const c = meta.claimEdit;
  const days = [];
  events.forEach((e) => {
    const label = dayHeading(e.at);
    const last = days[days.length - 1];
    if (last && last.label === label) last.items.push(e);
    else days.push({ label, items: [e] });
  });
  return (
    <SectionCard tone={c.cards.recent.tone} icon={c.cards.recent.icon} title={c.cards.recent.label}>
      {!events.length && <p className="bl-muted">{c.text.noHistory}</p>}
      {days.map((d) => (
        <div key={d.label} className="bl-ce-day">
          <div className="bl-ce-day-head">{d.label}</div>
          {d.items.map((e) => (
            <div key={e._id} className="bl-ce-event">
              <span className="bl-ce-time">{time(e.at)}</span>
              <i className={`bi ${e.icon}`} aria-hidden />
              <span className="bl-link static">{e.event}</span>
              {e.comment && <span className="bl-muted">{e.comment}</span>}
            </div>
          ))}
        </div>
      ))}
    </SectionCard>
  );
}
