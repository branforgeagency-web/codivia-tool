// Builds the ICD-10-PCS "book" parts that are not the tables — Alphabetic Index, Definitions,
// Body Part / Device / Substance Keys, Device Aggregation Table and the Official Guidelines —
// from the free CMS files (cms.gov → ICD-10 → ICD-10-PCS, "Code Tables and Index" zip + guidelines PDF).
//   pdftotext <YYYY-official-icd-10-pcs-coding-guidelines.pdf> guidelines.txt
//   node src/scripts/buildPcsBook.js <icd10pcs_index_YYYY.xml> <icd10pcs_definitions_YYYY.xml> <guidelines.txt> <version>
// → src/data/pcs/book-<version>.json.gz
//   index:  [{ l: letter, terms: [node] }]  node = { t, c?: code|table, see?: text, use?: text, k?: [node] }
//   defs:   [{ code, title, axes: [{ pos, title, terms: [{ t, def, exp, inc: [] }] }] }]
//   keys:   { bodyPart|device|substance: [{ term, use: [value], sec }] }  (from the definitions' "includes")
//   agg:    [{ device, op, sys: [], parent: { v, t } }]
//   guide:  [{ id, h, text }]  rule text with "Example:" paragraphs kept as written
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [, , indexFile, defsFile, guideFile, version] = process.argv;
if (!indexFile || !defsFile || !guideFile || !version) {
  console.error('Usage: node src/scripts/buildPcsBook.js <index.xml> <definitions.xml> <guidelines.txt> <version>');
  process.exit(1);
}

const unescape = (s) =>
  String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

// Tiny XML reader: { tag, attrs, kids: [], text } — enough for the CMS files (no CDATA / comments).
const parse = (xml) => {
  const root = { tag: '#root', kids: [], text: '' };
  const stack = [root];
  const re = /<(\/?)([\w.]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) {
      top.text += m[5];
      continue;
    }
    if (m[2].startsWith('?') || m[0].startsWith('<?')) continue;
    if (m[1]) {
      stack.pop();
      continue;
    }
    const attrs = {};
    m[3].replace(/(\w+)="([^"]*)"/g, (_, k, v) => (attrs[k] = v));
    const node = { tag: m[2], attrs, kids: [], text: '' };
    top.kids.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
};
const kid = (n, tag) => n.kids.find((k) => k.tag === tag);
const kids = (n, tag) => n.kids.filter((k) => k.tag === tag);
const txt = (n) => (n ? unescape(n.text) : '');

// ---- Alphabetic Index ----
const indexNode = (n) => {
  const out = { t: txt(kid(n, 'title')) };
  const code = kid(n, 'code') || kid(n, 'codes') || kid(n, 'tab');
  if (code) out.c = txt(code);
  const see = kid(n, 'see');
  if (see) {
    out.see = txt(see);
    const sc = kid(see, 'codes') || kid(see, 'code') || kid(see, 'tab');
    if (sc) out.c = txt(sc);
  }
  const use = kid(n, 'use');
  if (use) out.use = txt(use);
  const sub = kids(n, 'term');
  if (sub.length) out.k = sub.map(indexNode);
  return out;
};
const idx = kid(parse(fs.readFileSync(indexFile, 'utf8')), 'ICD10PCS.index');
const index = kids(idx, 'letter').map((l) => ({ l: txt(kid(l, 'title')), terms: kids(l, 'mainTerm').map(indexNode) }));

// ---- Definitions, keys, device aggregation ----
const defRoot = kid(parse(fs.readFileSync(defsFile, 'utf8')), 'ICD10PCS.definitions');
const defs = kids(defRoot, 'section').map((s) => ({
  code: s.attrs.code,
  title: txt(kid(s, 'title')),
  axes: kids(s, 'axis').map((a) => ({
    pos: Number(a.attrs.pos),
    title: txt(kid(a, 'title')),
    terms: kids(a, 'terms').map((t) => ({
      t: txt(kid(t, 'title')),
      def: txt(kid(t, 'definition')),
      exp: txt(kid(t, 'explanation')),
      inc: kids(t, 'includes').map(txt),
    })),
  })),
}));
// key = which axis title the "includes" lists belong to
const KEY_OF = { 'Body Part': 'bodyPart', Device: 'device', Substance: 'substance' };
const keyMaps = { bodyPart: new Map(), device: new Map(), substance: new Map() };
defs.forEach((s) =>
  s.axes.forEach((a) => {
    const k = KEY_OF[a.title];
    if (!k) return;
    a.terms.forEach((t) =>
      t.inc.forEach((term) => {
        const e = keyMaps[k].get(term.toLowerCase()) || { term, use: [], sec: [] };
        if (!e.use.includes(t.t)) e.use.push(t.t);
        if (!e.sec.includes(s.code)) e.sec.push(s.code);
        keyMaps[k].set(term.toLowerCase(), e);
      }),
    );
  }),
);
const keys = Object.fromEntries(
  Object.entries(keyMaps).map(([k, m]) => [k, [...m.values()].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }))]),
);
const aggNode = kid(defRoot, 'deviceAggregation');
const agg = (aggNode ? kids(aggNode, 'aggregate') : []).map((a) => {
  const p = kid(a, 'parent');
  return {
    device: txt(kid(a, 'device')),
    op: txt(kid(a, 'operation')),
    sys: kids(a, 'bodySys').map(txt),
    parent: { v: (p && p.attrs.value) || '', t: txt(p) },
  };
});

// ---- Official Guidelines (pdftotext output, without -layout) ----
const raw = fs
  .readFileSync(guideFile, 'utf8')
  .replace(/\r/g, '')
  .replace(/\f/g, '\n')
  .replace(/\uFFFD|\u2022|\uF0B7/g, '•');
let lines = raw.split('\n').map((l) => l.trim());
const start = lines.findIndex((l) => l === 'Conventions');
lines = lines.slice(start + 1).filter((l) => l && !/^\d{1,2}$/.test(l)); // page numbers
// tables pasted into the PDF come out as runs of short lines: replace each run with a marker
const TABLE = '[[table]]';
const packed = [];
for (let i = 0; i < lines.length; ) {
  let j = i;
  while (j < lines.length && lines[j].length < 70 && !/^(A\d|B\d|C\d|D\d|E\d|F\.)/.test(lines[j])) j++;
  if (j - i >= 4) {
    packed.push(TABLE);
    i = j;
  } else packed.push(lines[i++]);
}
// section / group headings are shown from config (PCS_GUIDE_GROUPS), not from the text
const HEADINGS = [
  /Medical and Surgical Section Guidelines \(section 0\)/g,
  /Obstetrics? Section Guidelines \(section 1\)/g,
  /Radiation Therapy Section Guidelines \(section D\)/g,
  /New Technology Section Guidelines \(section X\)/g,
  /\b[CDE]\. (Obstetrics|Radiation Therapy|New Technology) Section\b/g,
  /\bB[2-6]\. (Body System|Root Operation|Body Part|Approach|Device)\b/g,
];
let body = packed.join('\n');
HEADINGS.forEach((re) => (body = body.replace(re, '')));
// spots the PDF text runs together (checked for the 2027 edition; re-check them on a new edition)
const TEXT_FIXES = [
  [/ vs\. /g, ' vs.\u00a0'], // "Excision vs. Resection" is a heading, not a sentence end
  [/Foot Fingers and toes(?=\s+B4\.7)/, 'Foot.\nFingers and toes'],
];
TEXT_FIXES.forEach(([re, to]) => {
  if (!re.test(body)) console.warn('text fix not applied:', re);
  body = body.replace(re, to);
});
// B3.19 prints the Detachment qualifier definitions as a table; the PDF text scrambles it, so it is
// rebuilt here from the same guideline (body part · qualifier · definition).
const DETACH_FROM = 'The following definitions were developed for the Detachment qualifiers';
const DETACH_TO = '*When coding amputation of Hand and Foot';
const DETACHMENT = {
  cols: ['Body Part', 'Qualifier', 'Definition'],
  rows: [
    ['Upper arm and upper leg', '1', 'High: Amputation at the proximal portion of the shaft of the humerus or femur'],
    ['Upper arm and upper leg', '2', 'Mid: Amputation at the middle portion of the shaft of the humerus or femur'],
    ['Upper arm and upper leg', '3', 'Low: Amputation at the distal portion of the shaft of the humerus or femur'],
    ['Lower arm and lower leg', '1', 'High: Amputation at the proximal portion of the shaft of the radius/ulna or tibia/fibula'],
    ['Lower arm and lower leg', '2', 'Mid: Amputation at the middle portion of the shaft of the radius/ulna or tibia/fibula'],
    ['Lower arm and lower leg', '3', 'Low: Amputation at the distal portion of the shaft of the radius/ulna or tibia/fibula'],
    ['Hand and Foot', '0', 'Complete*'],
    ['Hand and Foot', '4', 'Complete 1st Ray'],
    ['Hand and Foot', '5', 'Complete 2nd Ray'],
    ['Hand and Foot', '6', 'Complete 3rd Ray'],
    ['Hand and Foot', '7', 'Complete 4th Ray'],
    ['Hand and Foot', '8', 'Complete 5th Ray'],
    ['Hand and Foot', '9', 'Partial 1st Ray'],
    ['Hand and Foot', 'B', 'Partial 2nd Ray'],
    ['Hand and Foot', 'C', 'Partial 3rd Ray'],
    ['Hand and Foot', 'D', 'Partial 4th Ray'],
    ['Hand and Foot', 'F', 'Partial 5th Ray'],
    ['Thumb, finger, or toe', '0', 'Complete: Amputation at the metacarpophalangeal/metatarsal-phalangeal joint'],
    ['Thumb, finger, or toe', '1', 'High: Amputation anywhere along the proximal phalanx'],
    ['Thumb, finger, or toe', '2', 'Mid: Amputation through the proximal interphalangeal joint or anywhere along the middle phalanx'],
    ['Thumb, finger, or toe', '3', 'Low: Amputation through the distal interphalangeal joint or anywhere along the distal phalanx'],
  ],
};
const d1 = body.indexOf(DETACH_FROM);
const d2 = body.indexOf(DETACH_TO);
if (d1 > 0 && d2 > d1) body = body.slice(0, d1) + DETACH_FROM + '.\n[[table:B3.19]]\n' + body.slice(d2);
else console.warn('Detachment table not found in the guidelines text');
const GUIDE_TABLES = { 'B3.19': DETACHMENT };
const fAt = body.indexOf('F. Selection of Principal Procedure');
const fText = fAt >= 0 ? body.slice(fAt + 'F. Selection of Principal Procedure'.length) : '';
if (fAt >= 0) body = body.slice(0, fAt);
const ID = /(?<![\w.])(A\d{1,2}|B\d\.\d{1,2}[a-z]?|C\d|D\d\.[a-z]|E\d\.[a-z])(?=\s+["A-Z(])/g;
const hits = [...body.matchAll(ID)];
const clean = (s) =>
  s
    .replace(/[ \t]+/g, ' ')
    .replace(/\n(?!•|\[\[|Examples?:|Exceptions?:)/g, ' ')
    .replace(/\s*(Examples?:|Exceptions?:)/g, '\n$1')
    .replace(/\s*•\s*/g, '\n• ')
    .replace(/\s*(\[\[table(?::[\w.]+)?\]\])\s*/g, '\n$1\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .replace(/\s+\d{1,2}\s*$/, '') // page number left at the end of a rule
    .trim();
// heading = the short phrase just before a rule number ("Biopsy procedures B3.4a")
const splitHead = (s) => {
  const t = s.trimEnd();
  const cut = Math.max(t.lastIndexOf('. '), t.lastIndexOf('\n'), t.lastIndexOf(': '), t.lastIndexOf(') '));
  const head = t.slice(cut + 1).trim();
  if (!head || head.split(/\s+/).length > 10 || !/^[A-Z]/.test(head) || /[.:]$/.test(head)) return [t, ''];
  return [t.slice(0, cut + 1), head];
};
const guide = [];
let nextHead = '';
hits.forEach((h, i) => {
  const end = i + 1 < hits.length ? hits[i + 1].index : body.length;
  let seg = body.slice(h.index + h[0].length, end);
  let head = '';
  if (i + 1 < hits.length) [seg, head] = splitHead(seg.trimEnd());
  guide.push({ id: h[1], h: nextHead.replace(/\u00a0/g, ' '), text: clean(seg), ...(GUIDE_TABLES[h[1]] ? { table: GUIDE_TABLES[h[1]] } : {}) });
  nextHead = head;
});
if (fText) guide.push({ id: 'F', h: 'Selection of Principal Procedure', text: fText.trim().replace(/[ \t]+/g, ' ').replace(/\n(?=\d\.|[a-z]\.)/g, '\n').replace(/\n(?!\d\.|[a-z]\.)/g, ' ').replace(/ (?=\d\. [A-Z]|[a-d]\. [A-Z])/g, '\n') });

const data = { version, index, defs, keys, agg, guide };
const out = path.join(__dirname, '..', 'data', 'pcs', `book-${version}.json.gz`);
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(data), { level: 9 }));
const n = (a) => a.length;
console.log(
  `index ${index.reduce((s, l) => s + n(l.terms), 0)} main terms · defs ${n(defs)} sections · keys body ${n(keys.bodyPart)} device ${n(keys.device)} substance ${n(keys.substance)} · agg ${n(agg)} · guidelines ${n(guide)} rules → ${out} (${(fs.statSync(out).size / 1e3).toFixed(0)} kB)`,
);
