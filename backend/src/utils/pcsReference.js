// ICD-10-PCS book parts beside the tables: Alphabetic Index, Official Guidelines, Definitions,
// Body Part / Device / Substance Keys, Device Aggregation Table. Data: src/data/pcs/book-<version>.json.gz
// (scripts/buildPcsBook.js, CMS files); the newest installed edition is served.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { PCS_VERSIONS, PCS_GUIDE_GROUPS } = require('../config/pcs');

const fileOf = (v) => path.join(__dirname, '..', 'data', 'pcs', `book-${v}.json.gz`);
let cached = null;
const book = () => {
  if (cached) return cached;
  const v = [...PCS_VERSIONS].reverse().find((x) => fs.existsSync(fileOf(x.version)));
  if (!v) return null;
  cached = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(v.version))));
  // "use" entries of the index are key entries: tag each with its key (uk) so the screen can open it
  const kinds = Object.entries(cached.keys).map(([k, rows]) => [k, new Set(rows.map((r) => r.term.toLowerCase()))]);
  const tag = (n, kind) => {
    if (n.use && kind) n.uk = kind;
    (n.k || []).forEach((c) => tag(c, kind));
  };
  cached.index.forEach((l) =>
    l.terms.forEach((t) => tag(t, (kinds.find(([, s]) => s.has(t.t.toLowerCase())) || [])[0])),
  );
  return cached;
};

const has = (n, q) => [n.t, n.see, n.use, n.c].some((s) => s && s.toLowerCase().includes(q)) || (n.k || []).some((k) => has(k, q));

// Index: one letter, or every main term that mentions q (title first, then sub-terms / see / use).
const index = ({ letter = '', q = '' } = {}) => {
  const b = book();
  const letters = b.index.map((l) => l.l);
  const s = String(q || '').trim().toLowerCase();
  if (s) {
    const all = b.index.flatMap((l) => l.terms.map((t) => ({ ...t, l: l.l })));
    const title = all.filter((t) => t.t.toLowerCase().includes(s));
    const deep = all.filter((t) => !t.t.toLowerCase().includes(s) && has(t, s));
    const terms = [...title.sort((a, b2) => a.t.toLowerCase().indexOf(s) - b2.t.toLowerCase().indexOf(s)), ...deep].slice(0, 60);
    return { letters, q: s, total: title.length + deep.length, terms };
  }
  const L = String(letter || '').toUpperCase();
  const hit = b.index.find((l) => l.l === L) || b.index.find((l) => l.l === 'A') || b.index[0];
  return { letters, letter: hit.l, terms: hit.terms };
};

// Guidelines of the table's section that name its root operation ("Excision" → B3.4a, B3.8 …).
const guidesFor = (section, operation) => {
  const b = book();
  if (!b) return [];
  const g = PCS_GUIDE_GROUPS.find((x) => (x.sections || []).includes(section));
  if (!g) return [];
  const rules = b.guide.filter((r) => r.id.startsWith(g.prefix));
  if (section !== '0') return rules.map((r) => r.id);
  const word = new RegExp(`\\b${String(operation).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
  return rules.filter((r) => word.test(r.h) || word.test(r.text)).map((r) => r.id);
};

const PARTS = {
  index,
  guidelines: () => ({ rules: book().guide }),
  definitions: ({ section = '0' } = {}) => {
    const b = book();
    const sec = b.defs.find((s) => s.code === String(section).toUpperCase()) || b.defs[0];
    return { sections: b.defs.map((s) => ({ code: s.code, title: s.title })), section: sec };
  },
  bodyPart: () => ({ rows: book().keys.bodyPart }),
  device: () => ({ rows: book().keys.device }),
  substance: () => ({ rows: book().keys.substance }),
  aggregation: () => ({ rows: book().agg }),
};

const pcsReference = (part, query = {}) => {
  const b = book();
  if (!b) return { available: false, part };
  return { available: true, version: b.version, part, ...PARTS[part](query) };
};

module.exports = { pcsReference, guidesFor, PCS_REF_PARTS: Object.keys(PARTS) };
