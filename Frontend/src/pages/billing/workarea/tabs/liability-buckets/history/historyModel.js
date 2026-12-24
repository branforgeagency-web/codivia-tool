// Bucket History logic, kept apart from the screens: filters and what they leave.

const typeKeys = (meta) => Object.keys(meta.historyTypes);
export const typesOf = (meta, category) => typeKeys(meta).filter((k) => meta.historyTypes[k].category === category);

// Filters as the tab opens: every type on except the ones marked off, the default period.
export const startFilter = (meta) => ({
  types: new Set(typeKeys(meta).filter((k) => !meta.historyTypes[k].off)),
  period: (meta.historyPeriods.find((p) => p.default) || meta.historyPeriods[0]).key,
  user: '',
  text: '',
});

// A category box is 'on', 'off' or 'mixed' (only some of its event types are on).
export const categoryState = (meta, category, types) => {
  const keys = typesOf(meta, category);
  const on = keys.filter((k) => types.has(k)).length;
  return on === 0 ? 'off' : on === keys.length ? 'on' : 'mixed';
};

export const withTypes = (types, keys, on) => {
  const next = new Set(types);
  keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
  return next;
};

export const filterHistory = (events, filter, meta, now = new Date()) => {
  const months = meta.historyPeriods.find((p) => p.key === filter.period)?.months;
  const from = months ? new Date(now.getFullYear(), now.getMonth() - months, now.getDate()) : null;
  const q = filter.text.trim().toLowerCase();
  return events.filter(
    (e) =>
      filter.types.has(e.type) &&
      (!from || new Date(e.at) >= from) &&
      (!filter.user || e.user === filter.user) &&
      (!q || [e.event, e.detail, e.user].some((v) => String(v || '').toLowerCase().includes(q)))
  );
};

export const usersOf = (events) => [...new Set(events.map((e) => e.user).filter(Boolean))].sort();
