// Account History logic, kept apart from the screens: the starting filters, what they leave,
// the header summary and the lookup choices.
import { fill, localDate } from '../../../components/index.js';

const statusAll = (meta) => meta.acctNoteStatuses.find((s) => s.all)?.key;

export const startFilter = (meta) => ({
  types: meta.acctHistoryTypes.filter((t) => t.on).map((t) => t.key),
  from: '',
  to: '',
  lookups: Object.fromEntries(meta.acctNoteLookups.map((l) => [l.key, []])),
  status: (meta.acctNoteStatuses.find((s) => s.default) || meta.acctNoteStatuses[0]).key,
  exclusions: meta.acctNoteExclusions.filter((x) => x.on).map((x) => x.key),
});

export const badRange = (f) => Boolean(f.from && f.to && f.from > f.to);

const time = (v) => (v ? new Date(v).getTime() : NaN);

// Note Exclusions, by config key. An unknown key excludes nothing.
const EXCLUDE = {
  guarBeforeOpen: (e, acc) => e.type === 'guarantorNotes' && acc?.openedAt && time(e.at) < time(acc.openedAt),
  guarAfterClose: (e, acc) => e.type === 'guarantorNotes' && acc?.closedAt && time(e.at) > time(acc.closedAt),
  system: (e) => e.system,
  expired: (e, _acc, now) => e.expiresAt && time(e.expiresAt) < now,
  nonPriority: (e) => !e.priority,
};

const notePasses = (e, f, meta, acc, now) => {
  if (f.status !== statusAll(meta) && e.status !== f.status) return false;
  const lookupsOk = meta.acctNoteLookups.every((l) => {
    const values = f.lookups[l.key] || [];
    if (!values.length || (l.types.length && !l.types.includes(e.type))) return true;
    return values.includes(e[l.field]);
  });
  return lookupsOk && !f.exclusions.some((k) => EXCLUDE[k]?.(e, acc, now));
};

export const filterEntries = (entries, f, meta, account, now = Date.now()) => {
  const types = new Set(f.types);
  const from = f.from ? time(`${f.from}T00:00:00`) : -Infinity;
  const to = f.to ? time(`${f.to}T23:59:59.999`) : Infinity;
  return entries.filter((e) => {
    if (!types.has(e.type)) return false;
    const at = time(e.at);
    if ((f.from || f.to) && !(at >= from && at <= to)) return false;
    return e.kind !== 'note' || notePasses(e, f, meta, account, now);
  });
};

export const noteFiltersOn = (f, meta) =>
  f.exclusions.length > 0 || f.status !== statusAll(meta) || Object.values(f.lookups).some((v) => v.length);

// "Showing 8 of 19 types; Note filters applied" (the collapsed Filters header).
export const summaryText = (f, meta) => {
  const t = meta.acctHistory.text;
  const parts = [fill(t.typesShown, { n: f.types.length, total: meta.acctHistoryTypes.length })];
  if (noteFiltersOn(f, meta)) parts.push(t.noteFiltersApplied);
  if (f.from || f.to) parts.push(fill(t.datesApplied, { from: f.from ? localDate(`${f.from}T12:00:00`) : t.anyDate, to: f.to ? localDate(`${f.to}T12:00:00`) : t.anyDate }));
  return parts.join('; ');
};

// Choices of each Note Filter lookup: the values found on the notes it narrows.
export const lookupOptions = (entries, meta) =>
  Object.fromEntries(
    meta.acctNoteLookups.map((l) => {
      const fits = (e) => e.kind === 'note' && (!l.types.length || l.types.includes(e.type));
      return [l.key, [...new Set(entries.filter(fits).map((e) => e[l.field]).filter(Boolean))].sort()];
    })
  );

// A row has more to show when it has its own text or any of the detail facts.
export const hasDetails = (row, meta) =>
  Boolean(row.detail) || meta.acctHistoryDetail.some((f) => !f.context && row[f.key] !== null && row[f.key] !== undefined && row[f.key] !== '');

export const sortByDate = (rows, dir) =>
  [...rows].sort((a, b) => {
    const d = (time(a.at) || 0) - (time(b.at) || 0);
    return dir === 'asc' ? d : -d;
  });

// Day heading of the combined list: "August 15", with the year when it is not this year.
export const dayHeading = (v, now = new Date()) => {
  if (!v) return '';
  const d = new Date(v);
  const opts = { month: 'long', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) };
  return d.toLocaleDateString('en-US', opts);
};
