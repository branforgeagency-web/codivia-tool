// ICD-10-PCS builder: the valid values of the next character, given the characters chosen so far,
// from the CMS PCS tables (data built by scripts/buildPcsTables.js). Characters 1-3 pick the table;
// 4-7 come from the table's rows, so a value is offered only when a row allows it with every
// character already chosen.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { PCS_VERSIONS } = require('../config/pcs');

const cache = new Map();
const fileOf = (v) => path.join(__dirname, '..', 'data', 'pcs', `${v}.json.gz`);
const load = (version) => {
  if (!cache.has(version)) cache.set(version, JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(version)))));
  return cache.get(version);
};
const versionFor = (date) => {
  const list = PCS_VERSIONS.filter((v) => fs.existsSync(fileOf(v.version)));
  if (!list.length) return null;
  const d = new Date(date);
  const iso = Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  return (iso && list.find((v) => iso >= v.from && iso <= v.to)) || list[list.length - 1];
};

const uniq = (pairs) => [...new Map(pairs.map((p) => [p[0], p])).values()].sort((a, b) => a[0].localeCompare(b[0]));

// prefix: 0-7 characters. Returns { available, version, prefix, path, pos, axis, options, code?, desc? }.
const pcsStep = (prefix = '', date = '') => {
  const v = versionFor(date);
  if (!v) return { available: false };
  const d = load(v.version);
  const p = String(prefix || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 7);
  const sec = p[0];
  const def = (pos, label) => (sec && d.defs[sec] && d.defs[sec][pos] && d.defs[sec][pos][label]) || '';
  const tables = Object.entries(d.tables);
  const path_ = [];
  let options = [];
  const pos = p.length + 1;

  if (p.length < 3) {
    // Section, body system, operation: from the table keys.
    const match = tables.filter(([k]) => k.startsWith(p));
    if (p.length && !match.length) return { available: true, version: v.version, prefix: p, invalid: true };
    const first = match[0] && match[0][1];
    for (let i = 0; i < p.length; i++) path_.push({ pos: i + 1, title: first.a[i][0], code: first.a[i][1], label: first.a[i][2], def: def(i + 1, first.a[i][2]) });
    options = uniq(match.map(([, t]) => [t.a[p.length][1], t.a[p.length][2]])).map(([c, l]) => ({
      code: c,
      label: l,
      def: p.length === 2 ? (match.find(([, t]) => t.a[2][1] === c)[1].def || def(3, l)) : '',
    }));
    const axis = (match[0] && match[0][1].a[p.length][0]) || '';
    return { available: true, version: v.version, prefix: p, path: path_, pos, axis, options };
  }

  const t = d.tables[p.slice(0, 3)];
  if (!t) return { available: true, version: v.version, prefix: p, invalid: true };
  t.a.forEach((a, i) => path_.push({ pos: i + 1, title: a[0], code: a[1], label: a[2], def: i === 2 ? t.def : def(i + 1, a[2]) }));
  const chosen = p.slice(3).split('');
  // Rows that allow every chosen character (positions 4..).
  const rows = t.rows.filter((r) => chosen.every((ch, i) => r[i] && r[i].some(([c]) => c === ch)));
  if (!rows.length) return { available: true, version: v.version, prefix: p, path: path_, invalid: true };
  const titles = (d.axes[sec] || {});
  chosen.forEach((ch, i) => {
    const label = rows[0][i].find(([c]) => c === ch)[1];
    path_.push({ pos: i + 4, title: titles[i + 4] || '', code: ch, label, def: def(i + 4, label) });
  });
  if (p.length === 7) {
    return { available: true, version: v.version, prefix: p, path: path_, pos: 8, code: p, desc: descOf(path_) };
  }
  options = uniq(rows.flatMap((r) => r[chosen.length])).map(([c, l]) => ({ code: c, label: l, def: def(pos, l) }));
  return { available: true, version: v.version, prefix: p, path: path_, pos, axis: titles[pos] || '', options };
};

// Readable description from the axis labels (not the CMS long title, which uses its own wording).
const descOf = (path_) => {
  const by = Object.fromEntries(path_.map((x) => [x.pos, x.label]));
  const parts = [`${by[3]} of ${by[4]}`, by[5] && `${by[5]} Approach`];
  if (by[6] && !/^No Device$/i.test(by[6])) parts.push(`with ${by[6]}`);
  if (by[7] && !/^No Qualifier$/i.test(by[7])) parts.push(by[7]);
  return parts.filter(Boolean).join(', ');
};

// Browsable PCS book (current edition), by prefix: '' → sections, 1 char → body systems,
// 2 chars → operation tables, 3 chars → one table (rows of valid characters 4-7).
const pcsBook = (prefix = '') => {
  const v = versionFor('');
  if (!v) return { available: false };
  const d = load(v.version);
  const p = String(prefix || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 3);
  const base = { available: true, version: v.version, prefix: p };
  const level = p.length; // axis index listed at this level (0 section, 1 body system, 2 operation)
  const match = Object.entries(d.tables).filter(([k]) => k.startsWith(p));
  if (!match.length) return null;
  const head = match[0][1].a.slice(0, level).map(([title, code, label]) => ({ title, code, label }));
  if (level === 3) {
    const t = match[0][1];
    const titles = d.axes[p[0]] || {};
    return {
      ...base,
      path: head,
      def: t.def,
      guides: require('./pcsReference').guidesFor(p[0], head[2].label),
      columns: [4, 5, 6, 7].map((pos) => titles[pos] || ''),
      rows: t.rows.map((r) => r.map((vals) => vals.map(([code, label]) => ({ code, label })))),
    };
  }
  const items = new Map();
  match.forEach(([k, t]) => {
    const [, code, label] = t.a[level];
    const it = items.get(code) || { code, label, tables: 0, def: level === 2 ? t.def : '' };
    it.tables++;
    items.set(code, it);
  });
  return {
    ...base,
    path: head,
    axis: match[0][1].a[level][0],
    items: [...items.values()].sort((a, b) => a.code.localeCompare(b.code)),
  };
};

module.exports = { pcsStep, pcsBook };
