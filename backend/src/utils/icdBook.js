// ICD-10-CM book (CMS Tabular List) read from src/data/icdcm/<version>.json.gz (scripts/buildIcdBook.js).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { ICD_BOOK_VERSIONS } = require('../config/icdBook');

let cached = null;
const fileOf = (v) => path.join(__dirname, '..', 'data', 'icdcm', `${v}.json.gz`);

// Newest installed version (the book shows the current edition).
const book = () => {
  if (cached) return cached;
  const v = [...ICD_BOOK_VERSIONS].reverse().find((x) => fs.existsSync(fileOf(x.version)));
  if (!v) return null;
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileOf(v.version))));
  // category (3 characters) → section id, for "go to code" and note links
  data.where = {};
  Object.entries(data.sections).forEach(([id, s]) => s.codes.forEach((c) => (data.where[c.c] = id)));
  cached = data;
  return data;
};

const chapterHead = (c) => ({ n: c.n, desc: c.desc, range: c.range });

const contents = () => {
  const b = book();
  if (!b) return { available: false };
  return { available: true, version: b.version, intro: b.intro, chapters: b.chapters.map(chapterHead) };
};

const chapter = (n) => {
  const b = book();
  const c = b && b.chapters.find((x) => x.n === String(n));
  return c ? { version: b.version, ...c } : null;
};

const section = (id) => {
  const b = book();
  const s = b && b.sections[id];
  if (!s) return null;
  const c = b.chapters.find((x) => x.n === s.ch);
  return { version: b.version, id, desc: s.desc, notes: s.notes, chapter: chapterHead(c), codes: s.codes };
};

// "S72.001A", "s72001", "S72.-" → { section, chapter, code } (code = the deepest book code that matches).
const find = (raw) => {
  const b = book();
  if (!b) return null;
  const flat = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const id = b.where[flat.slice(0, 3)];
  if (!id) return null;
  let best = null;
  const walk = (list) =>
    list.forEach((n) => {
      const nf = n.c.replace('.', '');
      if (flat.startsWith(nf)) {
        best = n.c;
        if (n.k) walk(n.k);
      }
    });
  walk(b.sections[id].codes);
  return { section: id, chapter: b.sections[id].ch, code: best };
};

// Code + 7th character with placeholder X up to 6 characters: S70.00 + A → S70.00XA
const build7 = (code, ch) => {
  let f = code.replace('.', '');
  while (f.length < 6) f += 'X';
  f += ch;
  return `${f.slice(0, 3)}.${f.slice(3)}`;
};

// Guided ICD-10-CM builder, one step at a time. `at`:
//   ''            → choose a chapter          'ch:19'        → choose a section
//   'sec:S70-S79' → choose a category         'S70.0' (code) → choose the next character (child codes)
//   leaf code needing a 7th character → choose it;  billable code or code + 7th character → done
// Returns { available, version, at, step, path: [{ kind, at, code, label, notes? }], options, seventh?, result? }
// or null when `at` is not in the book.
const buildStep = (at = '') => {
  const b = book();
  if (!b) return { available: false };
  const a = String(at || '').trim().toUpperCase();
  const base = { available: true, version: b.version, at: a };
  const chOf = (n) => b.chapters.find((c) => c.n === String(n));
  const chPath = (c) => ({ kind: 'chapter', at: `CH:${c.n}`, code: c.range, label: c.desc, notes: c.notes });
  const secPath = (id) => ({ kind: 'section', at: `SEC:${id}`, code: id, label: b.sections[id].desc, notes: b.sections[id].notes });
  const opt = (n) => ({ at: n.c, code: n.c, label: n.d, billable: !!n.b, needs7: !!n.x7, more: !!n.k });

  if (!a)
    return { ...base, step: 'chapter', path: [], options: b.chapters.map((c) => ({ at: `CH:${c.n}`, code: c.range, label: c.desc, more: true })) };
  if (a.startsWith('CH:')) {
    const c = chOf(a.slice(3));
    if (!c) return null;
    return { ...base, step: 'section', path: [chPath(c)], options: c.sections.map((s) => ({ at: `SEC:${s.id}`, code: s.id, label: s.desc, more: true })) };
  }
  if (a.startsWith('SEC:')) {
    const id = a.slice(4);
    if (!b.sections[id]) return null;
    const c = chOf(b.sections[id].ch);
    return { ...base, step: 'category', path: [chPath(c), secPath(id)], options: b.sections[id].codes.map(opt) };
  }

  // a code: walk down from its category, keeping the 7th-character rule in force
  const flat = a.replace(/[^0-9A-Z]/g, '');
  const id = b.where[flat.slice(0, 3)];
  if (!id) return null;
  const path = [chPath(chOf(b.sections[id].ch)), secPath(id)];
  let list = b.sections[id].codes;
  let node = null;
  let s7 = null;
  for (;;) {
    const next = (list || []).find((n) => flat.startsWith(n.c.replace('.', '')));
    if (!next) break;
    node = next;
    if (node.s7 && node.s7.def.length) s7 = node.s7;
    path.push({ kind: 'code', at: node.c, code: node.c, label: node.d, notes: node.n });
    list = node.k;
  }
  if (!node) return null;
  const nf = node.c.replace('.', '');
  if (flat === nf) {
    if (node.k) return { ...base, step: 'code', path, options: node.k.map(opt) };
    if (node.b) return { ...base, step: 'done', path, options: [], result: { code: node.c, desc: node.d } };
    const options = s7.def.map(([ch, label]) => ({ at: build7(node.c, ch), code: build7(node.c, ch), label, billable: true }));
    return { ...base, step: 'seventh', path, options, seventh: s7 };
  }
  // code + placeholder X + 7th character on a leaf that needs one
  if (node.x7 && s7) {
    const hit = s7.def.find(([ch]) => build7(node.c, ch).replace('.', '') === flat);
    if (hit) {
      const code = build7(node.c, hit[0]);
      return { ...base, step: 'done', path, options: [], seventh: s7, result: { code, desc: `${node.d}, ${hit[1]}` } };
    }
  }
  return null;
};

module.exports = { contents, chapter, section, find, buildStep };
